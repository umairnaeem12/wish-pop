// Runs supabase/migrations against an in-memory Postgres (PGlite) with Supabase stubs, then checks the money and credit rules.
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = join(root, "supabase", "migrations");

const STUBS = `
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  raw_app_meta_data jsonb not null default '{}'::jsonb
);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('test.uid', true), '')::uuid
$$;
create schema storage;
create table storage.buckets (
  id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
$$;
`;

const db = new PGlite({ extensions: { pgcrypto } });
let passed = 0;
const failures = [];

async function test(name, fn) {
  try {
    await db.exec("begin");
    await fn();
    passed += 1;
    console.log(`  ok  ${name}`);
  } catch (err) {
    failures.push(name);
    console.error(`  FAIL ${name}\n       ${err.message}`);
  } finally {
    await db.exec("rollback");
  }
}

async function one(sql, params = []) {
  const res = await db.query(sql, params);
  return res.rows[0];
}

async function newUser(meta = { display_name: "Ada", country: "US" }) {
  const row = await one("insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id", [
    `${Math.random().toString(36).slice(2)}@test.dev`,
    JSON.stringify(meta),
  ]);
  return row.id;
}

async function credits(userId) {
  return (await one("select credits from public.profiles where id = $1", [userId])).credits;
}

async function addMethod(userId, kind = "jazzcash", details = "0300 1234567") {
  const row = await one(
    "insert into public.payout_methods (user_id, kind, label, details) values ($1, $2, 'My account', $3) returning id",
    [userId, kind, details],
  );
  return row.id;
}

// Posting needs a payout method (Spec 001 amendment), so add one unless the test is about that rule.
async function postWish(userId, amountCents = 5000, { withMethod = true } = {}) {
  if (withMethod) {
    const has = await one("select count(*)::int as n from public.payout_methods where user_id = $1", [userId]);
    if (has.n === 0) await addMethod(userId);
  }
  const row = await one(
    "select public.post_wish($1, 'A laptop for school', $2, 'education', $3, 'US', 'Austin', null) as id",
    [userId, "I need a laptop to finish my nursing course this year, thank you.", amountCents],
  );
  return row.id;
}

async function expectError(promise, fragment) {
  let error = null;
  try {
    await promise;
  } catch (err) {
    error = err;
  }
  assert.ok(error, `expected an error containing "${fragment}"`);
  assert.match(error.message, new RegExp(fragment));
}

await db.exec(STUBS);
let backfillUser = null;
for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort()) {
  // A notification from before email delivery existed, to check 0005 never emails it.
  if (file.startsWith("0005_")) {
    backfillUser = await newUser();
    await db.query(
      "insert into public.notifications (user_id, title, body, link) values ($1, 'A gift is on its way', 'Old news', '/dashboard#gifts')",
      [backfillUser],
    );
  }
  await db.exec(readFileSync(join(migrationsDir, file), "utf8"));
  console.log(`migrated ${file}`);
}
const backfilled = backfillUser
  ? await one("select email_state from public.notifications where user_id = $1", [backfillUser])
  : null;
if (backfillUser) await db.query("delete from auth.users where id = $1", [backfillUser]);

await test("new user gets a profile, 1 credit and a signup_bonus ledger row", async () => {
  const id = await newUser();
  const profile = await one("select display_name, country, credits from public.profiles where id = $1", [id]);
  assert.equal(profile.display_name, "Ada");
  assert.equal(profile.country, "US");
  assert.equal(profile.credits, 1);
  const ledger = await db.query("select delta, reason from public.credit_ledger where user_id = $1", [id]);
  assert.deepEqual(ledger.rows, [{ delta: 1, reason: "signup_bonus" }]);
});

await test("display name falls back to the email local part", async () => {
  const row = await one("insert into auth.users (email) values ('sam.lee@test.dev') returning id");
  const profile = await one("select display_name, country from public.profiles where id = $1", [row.id]);
  assert.equal(profile.display_name, "sam.lee");
  assert.equal(profile.country, null);
});

await test("post_wish with 0 credits raises no_credits and creates no wish", async () => {
  const id = await newUser();
  await db.query("update public.profiles set credits = 0 where id = $1", [id]);
  await db.exec("savepoint s");
  await addMethod(id);
  await expectError(postWish(id), "no_credits");
  await db.exec("rollback to savepoint s");
  const count = await one("select count(*)::int as n from public.wishes where user_id = $1", [id]);
  assert.equal(count.n, 0);
});

await test("post_wish spends one credit and writes a post_wish ledger row", async () => {
  const id = await newUser();
  const wishId = await postWish(id);
  assert.equal(await credits(id), 0);
  const wish = await one("select status, country, raised_cents from public.wishes where id = $1", [wishId]);
  assert.deepEqual(wish, { status: "live", country: "US", raised_cents: 0 });
  const ledger = await one("select delta from public.credit_ledger where reason = 'post_wish' and ref_id = $1", [wishId]);
  assert.equal(ledger.delta, -1);
});

await test("banned users cannot post", async () => {
  const id = await newUser();
  await db.query("update public.profiles set is_banned = true where id = $1", [id]);
  await addMethod(id);
  await db.exec("savepoint s");
  await expectError(postWish(id), "banned");
  await db.exec("rollback to savepoint s");
});

await test("post_wish without a payout method raises no_payout_method, from any country", async () => {
  const id = await newUser({ display_name: "Umair", country: "PK" });
  await db.exec("savepoint s");
  await expectError(postWish(id, 5000, { withMethod: false }), "no_payout_method");
  await db.exec("rollback to savepoint s");
  assert.equal(await credits(id), 1);
  await addMethod(id);
  const wishId = await postWish(id);
  assert.ok(wishId);
});

await test("a user can hold at most 5 payout methods", async () => {
  const id = await newUser();
  for (let i = 0; i < 5; i += 1) await addMethod(id, "other", `account ${i}`);
  await db.exec("savepoint s");
  await expectError(addMethod(id), "too_many_payout_methods");
  await db.exec("rollback to savepoint s");
});

await test("every payout kind the app offers exists in the database enum", async () => {
  const config = readFileSync(new URL("../src/lib/config.ts", import.meta.url), "utf8");
  const block = config.slice(config.indexOf("export const PAYOUT_KINDS"), config.indexOf("] as const satisfies"));
  const appKinds = [...block.matchAll(/\bid: "([a-z_]+)"/g)].map((m) => m[1]);
  assert.ok(appKinds.length >= 40, `found ${appKinds.length} kinds in config.ts`);
  const dbKinds = (await one("select enum_range(null::public.payout_kind)::text[] as k")).k;
  assert.deepEqual(appKinds.filter((k) => !dbKinds.includes(k)), []);
  const id = await newUser();
  await addMethod(id, "pix", "chave aleatoria 123");
  await addMethod(id, "western_union", "Ana Souza, Recife, Brazil");
});

async function purchase(userId, ref, packCredits = 10, cents = 300) {
  await db.query(
    "insert into public.credit_purchases (user_id, pack_id, credits, amount_cents, provider_ref) values ($1, 'popular', $2, $3, $4)",
    [userId, packCredits, cents, ref],
  );
}

await test("complete_credit_purchase twice adds credits once", async () => {
  const id = await newUser();
  await purchase(id, "txn_1");
  const first = await one("select public.complete_credit_purchase('txn_1') as ok");
  const second = await one("select public.complete_credit_purchase('txn_1') as ok");
  assert.equal(first.ok, true);
  assert.equal(second.ok, false);
  assert.equal(await credits(id), 11);
  const row = await one("select provider, status from public.credit_purchases where provider_ref = 'txn_1'");
  assert.deepEqual(row, { provider: "paddle", status: "paid" });
  const notes = await one("select count(*)::int as n from public.notifications where user_id = $1", [id]);
  assert.equal(notes.n, 1);
  // Names the pack, never a number that could be read as the balance.
  const note = await one("select title, body, link from public.notifications where user_id = $1", [id]);
  assert.deepEqual(note, {
    title: "Credit pack bought",
    body: "Your 10-credit pack is in. Each wish you post uses 1 credit. See every change on your Credits page.",
    link: "/credits#history",
  });
});

await test("complete_credit_purchase for an unknown transaction is a no-op", async () => {
  const res = await one("select public.complete_credit_purchase('txn_missing') as ok");
  assert.equal(res.ok, false);
});

await test("fail_credit_purchase fails pending purchases and leaves paid ones alone", async () => {
  const id = await newUser();
  await purchase(id, "txn_f1");
  await purchase(id, "txn_f2");
  await db.query("select public.complete_credit_purchase('txn_f2')");
  await db.query("select public.fail_credit_purchase('txn_f1')");
  await db.query("select public.fail_credit_purchase('txn_f2')");
  const rows = (await db.query("select provider_ref, status from public.credit_purchases where user_id = $1 order by provider_ref", [id])).rows;
  assert.deepEqual(rows, [{ provider_ref: "txn_f1", status: "failed" }, { provider_ref: "txn_f2", status: "paid" }]);
  // A failed (cancelled or refunded) purchase can never be credited again.
  assert.equal((await one("select public.complete_credit_purchase('txn_f1') as ok")).ok, false);
});

async function pledge(wishId, granterId, amount, { anonymous = false, message = "Good luck!", min = 100 } = {}) {
  const row = await one("select public.pledge_gift($1, $2, $3, $4, $5, $6) as id", [wishId, granterId, amount, anonymous, message, min]);
  return row.id;
}

async function expectPledgeError(wishId, granterId, amount, code, opts) {
  await db.exec("savepoint p");
  await expectError(pledge(wishId, granterId, amount, opts), code);
  await db.exec("rollback to savepoint p");
}

async function receive(grantId, wisherId) {
  await db.query("select public.confirm_gift($1, $2, true)", [grantId, wisherId]);
}

async function wishRow(wishId) {
  return one("select status, raised_cents, supporter_count from public.wishes where id = $1", [wishId]);
}

await test("full gift lifecycle: pledge, sent, received makes the wish granted", async () => {
  const wisher = await newUser({ display_name: "Wisher", country: "PK" });
  const granter = await newUser({ display_name: "Bea", country: "GB" });
  const wishId = await postWish(wisher, 5000);

  const g = await pledge(wishId, granter, 5000);
  let gift = await one("select status, expires_at > now() + interval '47 hours' as long_hold from public.grants where id = $1", [g]);
  assert.deepEqual(gift, { status: "pledged", long_hold: true });
  assert.deepEqual(await wishRow(wishId), { status: "live", raised_cents: 0, supporter_count: 0 });

  const other = await newUser();
  await expectPledgeError(wishId, other, 100, "fully_reserved");

  await db.query("select public.mark_gift_sent($1, $2, 'TXN-42')", [g, granter]);
  gift = await one("select status, reference, sent_at is not null as has_sent from public.grants where id = $1", [g]);
  assert.deepEqual(gift, { status: "sent", reference: "TXN-42", has_sent: true });

  const status = (await one("select public.confirm_gift($1, $2, true) as s", [g, wisher])).s;
  assert.equal(status, "granted");
  assert.deepEqual(await wishRow(wishId), { status: "granted", raised_cents: 5000, supporter_count: 1 });

  const titles = (await db.query("select title from public.notifications where user_id = $1 order by created_at", [wisher])).rows.map((r) => r.title);
  assert.deepEqual(titles, ["Someone is granting your wish!", "A gift is on its way", "Your wish was granted!"]);
  const granterTitles = (await db.query("select title from public.notifications where user_id = $1", [granter])).rows.map((r) => r.title);
  assert.deepEqual(granterTitles, ["Your gift arrived! 🎉"]);

  // Confirming twice cannot count the money twice.
  await db.exec("savepoint s");
  await expectError(receive(g, wisher), "gift_not_open");
  await db.exec("rollback to savepoint s");
  assert.equal((await wishRow(wishId)).raised_cents, 5000);
});

await test("pledge_gift guards: own wish, duplicates, hidden wishes, banned granters, missing methods", async () => {
  const wisher = await newUser();
  const granter = await newUser();
  const wishId = await postWish(wisher, 5000);
  await expectPledgeError(wishId, wisher, 1000, "own_wish");
  await pledge(wishId, granter, 1000);
  await expectPledgeError(wishId, granter, 1000, "already_pledged");

  const banned = await newUser();
  await db.query("update public.profiles set is_banned = true where id = $1", [banned]);
  await expectPledgeError(wishId, banned, 1000, "banned");

  const fresh = await newUser();
  await db.query("delete from public.payout_methods where user_id = $1", [wisher]);
  await expectPledgeError(wishId, fresh, 1000, "no_payout_method");
  await addMethod(wisher);

  await db.query("update public.wishes set status = 'hidden' where id = $1", [wishId]);
  await expectPledgeError(wishId, fresh, 1000, "wish_not_live");
});

await test("pledge_gift enforces the minimum and the remainder rule", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 500);
  const [a, b, c] = [await newUser(), await newUser(), await newUser()];
  await expectPledgeError(wishId, a, 50, "amount_too_low");
  await expectPledgeError(wishId, a, 490, "bad_remainder");
  await expectPledgeError(wishId, a, 600, "amount_too_high");
  await pledge(wishId, a, 400);
  await pledge(wishId, b, 100);
  await expectPledgeError(wishId, c, 100, "fully_reserved");
});

await test("an expired pledge frees its share and can still be marked sent", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 2000);
  const [a, b] = [await newUser(), await newUser()];
  const g = await pledge(wishId, a, 2000);
  await db.query("update public.grants set expires_at = now() - interval '1 minute' where id = $1", [g]);
  const g2 = await pledge(wishId, b, 2000);
  assert.equal((await one("select status from public.grants where id = $1", [g])).status, "expired");
  assert.equal((await one("select status from public.grants where id = $1", [g2])).status, "pledged");

  // The first granter had already paid, so they can still say so and the wisher can confirm it.
  await db.query("select public.mark_gift_sent($1, $2, '')", [g, a]);
  await receive(g, wisher);
  assert.equal((await wishRow(wishId)).raised_cents, 2000);
});

await test("granter limits: 5 open pledges and 10 pledges an hour", async () => {
  const granter = await newUser();
  const wishes = [];
  for (let i = 0; i < 6; i += 1) wishes.push(await postWish(await newUser(), 5000));
  for (let i = 0; i < 5; i += 1) await pledge(wishes[i], granter, 100);
  await expectPledgeError(wishes[5], granter, 100, "too_many_open");

  await db.query("update public.grants set status = 'cancelled' where granter_id = $1", [granter]);
  const more = [];
  for (let i = 0; i < 5; i += 1) more.push(await postWish(await newUser(), 5000));
  for (let i = 0; i < 5; i += 1) await pledge(more[i], granter, 100);
  await db.query("update public.grants set status = 'cancelled' where granter_id = $1", [granter]);
  await expectPledgeError(wishes[5], granter, 100, "rate_limited");
});

await test("payout details are only shown to the granter of an open gift", async () => {
  const wisher = await newUser();
  await addMethod(wisher, "paypal", "wisher@paypal.test");
  const wishId = await postWish(wisher, 5000);
  const [granter, stranger] = [await newUser(), await newUser()];
  const g = await pledge(wishId, granter, 1000);

  const mine = (await db.query("select details from public.gift_payout_methods($1, $2)", [g, granter])).rows;
  assert.deepEqual(mine.map((r) => r.details), ["wisher@paypal.test"]);
  assert.equal((await db.query("select 1 from public.gift_payout_methods($1, $2)", [g, stranger])).rows.length, 0);

  await db.query("select public.cancel_gift($1, $2)", [g, granter]);
  assert.equal((await db.query("select 1 from public.gift_payout_methods($1, $2)", [g, granter])).rows.length, 0);
});

await test("only the granter can mark sent or cancel, and only open gifts", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 5000);
  const [granter, other] = [await newUser(), await newUser()];
  const g = await pledge(wishId, granter, 1000);
  await db.exec("savepoint s");
  await expectError(db.query("select public.mark_gift_sent($1, $2, '')", [g, other]), "gift_not_open");
  await db.exec("rollback to savepoint s");
  await db.exec("savepoint s2");
  await expectError(db.query("select public.cancel_gift($1, $2)", [g, other]), "gift_not_open");
  await db.exec("rollback to savepoint s2");
  await db.query("select public.mark_gift_sent($1, $2, '')", [g, granter]);
  await db.exec("savepoint s3");
  await expectError(db.query("select public.cancel_gift($1, $2)", [g, granter]), "gift_not_open");
  await db.exec("rollback to savepoint s3");
});

await test("only the wisher can confirm, and not received goes to admins until resolved once", async () => {
  const admin = await newUser({ display_name: "Admin", country: "US" });
  await db.query("update public.profiles set is_admin = true where id = $1", [admin]);
  const wisher = await newUser();
  const wishId = await postWish(wisher, 5000);
  const granter = await newUser();
  const g = await pledge(wishId, granter, 2000);

  await db.exec("savepoint s");
  await expectError(db.query("select public.confirm_gift($1, $2, true)", [g, granter]), "gift_not_found");
  await db.exec("rollback to savepoint s");
  // Not received is only for gifts the granter says were sent.
  await db.exec("savepoint s2");
  await expectError(db.query("select public.confirm_gift($1, $2, false)", [g, wisher]), "gift_not_open");
  await db.exec("rollback to savepoint s2");

  await db.query("select public.mark_gift_sent($1, $2, 'ref')", [g, granter]);
  await db.query("select public.confirm_gift($1, $2, false)", [g, wisher]);
  assert.equal((await one("select status from public.grants where id = $1", [g])).status, "not_received");
  assert.equal((await one("select title from public.notifications where user_id = $1", [admin])).title, "Gift marked not received");
  assert.equal((await one("select title from public.notifications where user_id = $1 order by created_at desc limit 1", [granter])).title, "Your gift has not arrived yet");

  // A disputed gift no longer holds its share.
  const other = await newUser();
  await pledge(wishId, other, 5000);
  await db.query("update public.grants set status = 'cancelled' where granter_id = $1", [other]);

  await db.query("select public.admin_resolve_gift($1, 'received')", [g]);
  assert.deepEqual(await wishRow(wishId), { status: "live", raised_cents: 2000, supporter_count: 1 });
  await db.exec("savepoint s3");
  await expectError(db.query("select public.admin_resolve_gift($1, 'received')", [g]), "gift_not_open");
  await db.exec("rollback to savepoint s3");
  await db.exec("savepoint s4");
  await expectError(db.query("select public.admin_resolve_gift($1, 'refund')", [g]), "bad_outcome");
  await db.exec("rollback to savepoint s4");
});

await test("admin can cancel a disputed gift without counting it", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 5000);
  const granter = await newUser();
  const g = await pledge(wishId, granter, 2000);
  await db.query("select public.mark_gift_sent($1, $2, '')", [g, granter]);
  await db.query("select public.confirm_gift($1, $2, false)", [g, wisher]);
  await db.query("select public.admin_resolve_gift($1, 'cancelled')", [g]);
  assert.equal((await one("select status from public.grants where id = $1", [g])).status, "cancelled");
  assert.equal((await wishRow(wishId)).raised_cents, 0);
});

await test("submit_thank_you gives +1 credit once and only for granted wishes", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 1000);
  await db.exec("savepoint s");
  await expectError(db.query("select public.submit_thank_you($1, $2, 'Thanks!')", [wisher, wishId]), "thank_you_not_allowed");
  await db.exec("rollback to savepoint s");

  const g = await pledge(wishId, await newUser(), 1000);
  await receive(g, wisher);
  await db.query("select public.submit_thank_you($1, $2, 'Thank you so much!')", [wisher, wishId]);
  assert.equal(await credits(wisher), 1);

  await db.exec("savepoint s2");
  await expectError(db.query("select public.submit_thank_you($1, $2, 'Again')", [wisher, wishId]), "thank_you_not_allowed");
  await db.exec("rollback to savepoint s2");
  assert.equal(await credits(wisher), 1);
});

await test("wish_supporters masks anonymous givers and hides unconfirmed gifts", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 9000);
  const [a, b, c] = [
    await newUser({ display_name: "Cleo", country: "FR" }),
    await newUser({ display_name: "Dev", country: "IN" }),
    await newUser({ display_name: "Eli", country: "NG" }),
  ];
  const g1 = await pledge(wishId, a, 1000);
  const g2 = await pledge(wishId, b, 1000, { anonymous: true });
  await pledge(wishId, c, 1000);
  await receive(g1, wisher);
  await receive(g2, wisher);
  const rows = (await db.query("select display_name from public.wish_supporters where wish_id = $1 order by display_name nulls last", [wishId])).rows;
  assert.deepEqual(rows.map((r) => r.display_name), ["Cleo", null]);
});

await test("report_wish: duplicate reporter ignored, third distinct report hides the wish", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher);
  const [a, b, c] = [await newUser(), await newUser(), await newUser()];
  assert.equal((await one("select public.report_wish($1, $2, 'scam', null) as n", [a, wishId])).n, 1);
  assert.equal((await one("select public.report_wish($1, $2, 'scam', null) as n", [a, wishId])).n, 1);
  assert.equal((await one("select public.report_wish($1, $2, 'spam', 'same text') as n", [b, wishId])).n, 2);
  assert.equal((await one("select status from public.wishes where id = $1", [wishId])).status, "live");
  assert.equal((await one("select public.report_wish($1, $2, 'other', null) as n", [c, wishId])).n, 3);
  assert.equal((await one("select status from public.wishes where id = $1", [wishId])).status, "hidden");
});

await test("admin_adjust_credits changes the balance with a ledger row and cannot go negative", async () => {
  const id = await newUser();
  await db.query("select public.admin_adjust_credits($1, 5, 'admin:test-1')", [id]);
  assert.equal(await credits(id), 6);
  const ledger = await one("select delta from public.credit_ledger where reason = 'admin_adjust' and ref_id = 'admin:test-1'");
  assert.equal(ledger.delta, 5);
  await db.exec("savepoint s");
  await expectError(db.query("select public.admin_adjust_credits($1, -50, 'admin:test-2')", [id]), "credits");
  await db.exec("rollback to savepoint s");
  assert.equal(await credits(id), 6);
});

await test("admin_stats counts confirmed gifts and paid credit packs only", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 5000);
  const [a, b, c] = [await newUser(), await newUser(), await newUser()];
  const g1 = await pledge(wishId, a, 2000);
  await receive(g1, wisher);
  const g2 = await pledge(wishId, b, 1000);
  await db.query("select public.mark_gift_sent($1, $2, '')", [g2, b]);
  await db.query("select public.confirm_gift($1, $2, false)", [g2, wisher]);
  await pledge(wishId, c, 1000);
  await purchase(wisher, "txn_s1", 3, 100);
  await purchase(wisher, "txn_s2", 20, 500);
  await db.query("select public.complete_credit_purchase('txn_s2')");
  const s = (await one("select public.admin_stats() as s")).s;
  assert.equal(s.live, 1);
  assert.equal(s.gifts_received, 1);
  assert.equal(s.gift_volume_cents, 2000);
  assert.equal(s.gifts_pending, 1);
  assert.equal(s.gifts_disputed, 1);
  assert.equal(s.payout_ready, 1);
  assert.equal(s.credits_sold, 20);
  assert.equal(s.credit_revenue_cents, 500);
});

await test("confirming past the goal tells admins the wish is over-funded", async () => {
  const admin = await newUser({ display_name: "Admin", country: "US" });
  await db.query("update public.profiles set is_admin = true where id = $1", [admin]);
  const wisher = await newUser();
  const wishId = await postWish(wisher, 1000);
  const [a, b] = [await newUser(), await newUser()];
  const g1 = await pledge(wishId, a, 1000);
  await db.query("update public.grants set expires_at = now() - interval '1 minute' where id = $1", [g1]);
  const g2 = await pledge(wishId, b, 1000);
  await receive(g2, wisher);
  assert.equal((await one("select count(*)::int as n from public.notifications where user_id = $1", [admin])).n, 0);
  // The lapsed pledge was paid after all.
  await receive(g1, wisher);
  const note = await one("select title, body from public.notifications where user_id = $1", [admin]);
  assert.equal(note.title, "Wish over-funded");
  assert.match(note.body, /20\.00 USD confirmed against a goal of 10\.00 USD/);
});

await test("avatar_url is only copied for Google sign-ins", async () => {
  const email = await one(
    "insert into auth.users (email, raw_user_meta_data) values ('e@test.dev', '{\"avatar_url\":\"https://evil.example/x.png\"}') returning id",
  );
  assert.equal((await one("select avatar_url from public.profiles where id = $1", [email.id])).avatar_url, null);
  const google = await one(
    "insert into auth.users (email, raw_user_meta_data, raw_app_meta_data) values ('g@test.dev', '{\"avatar_url\":\"https://lh3.googleusercontent.com/a\"}', '{\"provider\":\"google\"}') returning id",
  );
  assert.equal((await one("select avatar_url from public.profiles where id = $1", [google.id])).avatar_url, "https://lh3.googleusercontent.com/a");
});

await test("browser roles cannot call any money, gift or admin function", async () => {
  const fns = [
    "public.pledge_gift(uuid, uuid, integer, boolean, text, integer)",
    "public.gift_payout_methods(uuid, uuid)",
    "public.mark_gift_sent(uuid, uuid, text)",
    "public.cancel_gift(uuid, uuid)",
    "public.confirm_gift(uuid, uuid, boolean)",
    "public.apply_gift_received(uuid)",
    "public.admin_resolve_gift(uuid, text)",
    "public.complete_credit_purchase(text)",
    "public.fail_credit_purchase(text)",
    "public.expire_pledges(uuid)",
    "public.post_wish(uuid, text, text, public.wish_category, integer, char, text, text)",
    "public.admin_stats()",
  ];
  for (const fn of fns) {
    const res = await one(
      `select has_function_privilege('anon', $1, 'execute') as anon_can,
              has_function_privilege('authenticated', $1, 'execute') as auth_can,
              has_function_privilege('service_role', $1, 'execute') as service_can`,
      [fn],
    );
    assert.deepEqual(res, { anon_can: false, auth_can: false, service_can: true }, fn);
  }
});

await test("browsers cannot read gifts, credits or other people's payout methods", async () => {
  const checks = await one(
    `select has_table_privilege('anon', 'public.grants', 'select') as anon_grants,
            has_table_privilege('authenticated', 'public.grants', 'select') as auth_grants,
            has_table_privilege('anon', 'public.payout_methods', 'select') as anon_methods,
            has_column_privilege('anon', 'public.profiles', 'credits', 'select') as anon_credits,
            has_table_privilege('authenticated', 'public.payout_methods', 'insert') as auth_insert_methods`,
  );
  assert.deepEqual(checks, { anon_grants: false, auth_grants: false, anon_methods: false, anon_credits: false, auth_insert_methods: false });

  const owner = await newUser();
  const other = await newUser();
  await addMethod(owner, "paypal", "secret@paypal.test");
  await db.exec("grant usage on schema public to authenticated");
  await db.query("select set_config('test.uid', $1, true)", [other]);
  await db.exec("set local role authenticated");
  const seen = (await db.query("select details from public.payout_methods")).rows;
  await db.exec("reset role");
  assert.deepEqual(seen, []);
});

await test("payout details close 7 days after a lapse, on hidden wishes, and for banned granters", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 5000);
  const granter = await newUser();
  const g = await pledge(wishId, granter, 1000);
  const seen = async () => (await db.query("select 1 from public.gift_payout_methods($1, $2)", [g, granter])).rows.length;
  assert.equal(await seen(), 1);

  await db.query("update public.grants set expires_at = now() - interval '2 days' where id = $1", [g]);
  assert.equal(await seen(), 1);
  await db.query("update public.grants set expires_at = now() - interval '8 days' where id = $1", [g]);
  assert.equal(await seen(), 0);

  await db.query("update public.grants set expires_at = now() + interval '1 day' where id = $1", [g]);
  await db.query("update public.wishes set status = 'hidden' where id = $1", [wishId]);
  assert.equal(await seen(), 0);
  await db.query("update public.wishes set status = 'live' where id = $1", [wishId]);
  await db.query("update public.profiles set is_banned = true where id = $1", [granter]);
  assert.equal(await seen(), 0);
});

await test("decline_pledge lets the wisher release an unsent promise and frees the share", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 1000);
  const [a, b] = [await newUser(), await newUser()];
  const g = await pledge(wishId, a, 1000);
  await db.exec("savepoint s");
  await expectError(db.query("select public.decline_pledge($1, $2)", [g, b]), "gift_not_open");
  await db.exec("rollback to savepoint s");
  await db.query("select public.decline_pledge($1, $2)", [g, wisher]);
  assert.equal((await one("select status from public.grants where id = $1", [g])).status, "cancelled");
  assert.equal((await one("select title from public.notifications where user_id = $1 order by created_at desc limit 1", [a])).title, "Your promise was released");
  await pledge(wishId, b, 1000);

  const g2 = (await one("select id from public.grants where granter_id = $1", [b])).id;
  await db.query("select public.mark_gift_sent($1, $2, '')", [g2, b]);
  await db.exec("savepoint s2");
  await expectError(db.query("select public.decline_pledge($1, $2)", [g2, wisher]), "gift_not_open");
  await db.exec("rollback to savepoint s2");
});

await test("delete_payout_method keeps the last method while a gift is open", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 5000);
  const first = (await one("select id from public.payout_methods where user_id = $1", [wisher])).id;
  const second = await addMethod(wisher, "paypal", "me@paypal.test");
  const g = await pledge(wishId, await newUser(), 1000);

  await db.query("select public.delete_payout_method($1, $2)", [second, wisher]);
  await db.exec("savepoint s");
  await expectError(db.query("select public.delete_payout_method($1, $2)", [first, wisher]), "last_method_open_gifts");
  await db.exec("rollback to savepoint s");
  await db.exec("savepoint s2");
  await expectError(db.query("select public.delete_payout_method($1, $2)", [first, await newUser()]), "method_not_found");
  await db.exec("rollback to savepoint s2");

  await db.query("update public.grants set status = 'cancelled' where id = $1", [g]);
  await db.query("select public.delete_payout_method($1, $2)", [first, wisher]);
  assert.equal((await one("select count(*)::int as n from public.payout_methods where user_id = $1", [wisher])).n, 0);
});

await test("hiding a wish warns granters with open gifts only", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 5000);
  const [open, sent, cancelled] = [await newUser(), await newUser(), await newUser()];
  await pledge(wishId, open, 1000);
  const gs = await pledge(wishId, sent, 1000);
  await db.query("select public.mark_gift_sent($1, $2, '')", [gs, sent]);
  const gc = await pledge(wishId, cancelled, 1000);
  await db.query("select public.cancel_gift($1, $2)", [gc, cancelled]);

  await db.query("update public.wishes set status = 'hidden' where id = $1", [wishId]);
  const warned = async (id) =>
    (await one("select count(*)::int as n from public.notifications where user_id = $1 and title = 'A wish you promised to is under review'", [id])).n;
  assert.deepEqual([await warned(open), await warned(sent), await warned(cancelled)], [1, 1, 0]);
  // Restoring and hiding again warns again; unrelated updates do not.
  await db.query("update public.wishes set report_count = 3 where id = $1", [wishId]);
  assert.equal(await warned(open), 1);
});

await test("refund_credit_purchase takes back credits once, never below zero, and tells admins", async () => {
  const admin = await newUser({ display_name: "Admin", country: "US" });
  await db.query("update public.profiles set is_admin = true where id = $1", [admin]);
  const id = await newUser();
  await purchase(id, "txn_r1", 10, 300);
  await db.query("select public.complete_credit_purchase('txn_r1')");
  assert.equal(await credits(id), 11);
  await db.query("update public.profiles set credits = 4 where id = $1", [id]);

  assert.equal((await one("select public.refund_credit_purchase('txn_r1') as ok")).ok, true);
  assert.equal((await one("select public.refund_credit_purchase('txn_r1') as ok")).ok, false);
  assert.equal(await credits(id), 0);
  const ledger = await one("select delta from public.credit_ledger where ref_id = 'refund:txn_r1'");
  assert.equal(ledger.delta, -4);
  assert.match((await one("select body from public.notifications where user_id = $1 and title = 'Credit purchase refunded'", [admin])).body, /4 of 10/);
  assert.equal((await one("select public.refund_credit_purchase('txn_missing') as ok")).ok, false);
  // Confirming the refunded purchase again must not bring the credits back.
  assert.equal((await one("select public.complete_credit_purchase('txn_r1') as ok")).ok, false);
  assert.equal(await credits(id), 0);
});

await test("touch_credit_check throttles per purchase and owner", async () => {
  const id = await newUser();
  await purchase(id, "txn_c1");
  assert.equal((await one("select public.touch_credit_check('txn_c1', $1, 3) as ok", [id])).ok, true);
  assert.equal((await one("select public.touch_credit_check('txn_c1', $1, 3) as ok", [id])).ok, false);
  assert.equal((await one("select public.touch_credit_check('txn_c1', $1, 3) as ok", [await newUser()])).ok, false);
  await db.query("update public.credit_purchases set last_checked_at = now() - interval '5 seconds' where provider_ref = 'txn_c1'");
  assert.equal((await one("select public.touch_credit_check('txn_c1', $1, 3) as ok", [id])).ok, true);
});

await test("browser roles cannot call the safety functions", async () => {
  for (const fn of [
    "public.decline_pledge(uuid, uuid)",
    "public.delete_payout_method(uuid, uuid)",
    "public.refund_credit_purchase(text)",
    "public.flag_credit_purchase(text, text)",
    "public.touch_credit_check(text, uuid, integer)",
  ]) {
    const res = await one(
      `select has_function_privilege('anon', $1, 'execute') as anon_can,
              has_function_privilege('authenticated', $1, 'execute') as auth_can,
              has_function_privilege('service_role', $1, 'execute') as service_can`,
      [fn],
    );
    assert.deepEqual(res, { anon_can: false, auth_can: false, service_can: true }, fn);
  }
});

// Spec 002: gift emails. The titles come from the app's map, so a renamed notification fails here.
const GIFT_TITLES = [
  ...readFileSync(join(root, "src", "lib", "email", "gift-emails.ts"), "utf8").matchAll(/^\s*"([^"]+)": \{ emoji:/gm),
].map((m) => m[1]);

async function claim(limit = 50) {
  const res = await db.query("select * from public.claim_notification_emails($1, $2)", [GIFT_TITLES, limit]);
  return res.rows;
}

async function emailState(id) {
  return one("select email_state, email_attempts, emailed_at is not null as emailed from public.notifications where id = $1", [id]);
}

async function notify(userId, title = "A gift is on its way") {
  return (await one("insert into public.notifications (user_id, title) values ($1, $2) returning id", [userId, title])).id;
}

await test("0005 marks notifications that existed before it as skipped", async () => {
  assert.deepEqual(backfilled, { email_state: "skipped" });
});

await test("every gift event title is in the email map, and the map has exactly the seven events", async () => {
  assert.equal(GIFT_TITLES.length, 7);
  const admin = await newUser();
  await db.query("update public.profiles set is_admin = true where id = $1", [admin]);
  const wisher = await newUser();
  const wishId = await postWish(wisher, 2000);
  const [a, b, c] = [await newUser(), await newUser(), await newUser()];
  const ga = await pledge(wishId, a, 1000);
  await db.query("select public.mark_gift_sent($1, $2, '')", [ga, a]);
  await db.query("select public.confirm_gift($1, $2, false)", [ga, wisher]);
  const gb = await pledge(wishId, b, 1000);
  await db.query("select public.decline_pledge($1, $2)", [gb, wisher]);
  await pledge(wishId, c, 1000);
  await db.query("update public.wishes set status = 'hidden' where id = $1", [wishId]);
  await db.query("update public.wishes set status = 'live' where id = $1", [wishId]);
  await db.query("select public.admin_resolve_gift($1, 'received')", [ga]);
  const gc = (await one("select id from public.grants where granter_id = $1", [c])).id;
  await receive(gc, wisher);

  const titles = (await db.query("select distinct title from public.notifications where user_id <> $1", [admin])).rows.map((r) => r.title);
  assert.deepEqual(titles.sort(), [...GIFT_TITLES].sort());
});

await test("claim returns each pending gift email once, with the recipient's address and name", async () => {
  const wisher = await newUser({ display_name: "Wendy", country: "PK" });
  const wishId = await postWish(wisher);
  await pledge(wishId, await newUser(), 1000);
  const first = await claim();
  assert.equal(first.length, 1);
  assert.equal(first[0].user_id, wisher);
  assert.equal(first[0].title, "Someone is granting your wish!");
  assert.equal(first[0].display_name, "Wendy");
  assert.equal(first[0].link, "/dashboard#gifts");
  assert.match(first[0].email, /@test\.dev$/);
  assert.deepEqual(await emailState(first[0].id), { email_state: "sending", email_attempts: 1, emailed: false });
  assert.equal((await claim()).length, 0);
});

await test("claim respects the limit and leaves the rest pending", async () => {
  const id = await newUser();
  const ids = [await notify(id), await notify(id), await notify(id)];
  assert.equal((await claim(2)).length, 2);
  const states = await db.query("select email_state from public.notifications where id = any($1) order by email_state", [ids]);
  assert.deepEqual(states.rows.map((r) => r.email_state), ["pending", "sending", "sending"]);
  assert.equal((await claim(2)).length, 1);
});

await test("opted-out and banned users get no email, and their notifications stay in the app", async () => {
  const optedOut = await newUser();
  const banned = await newUser();
  await db.query("update public.profiles set email_gift_notifications = false where id = $1", [optedOut]);
  await db.query("update public.profiles set is_banned = true where id = $1", [banned]);
  const n1 = await notify(optedOut);
  const n2 = await notify(banned);
  assert.equal((await claim()).length, 0);
  assert.equal((await emailState(n1)).email_state, "skipped");
  assert.equal((await emailState(n2)).email_state, "skipped");
  assert.equal((await one("select count(*)::int as n from public.notifications where id = any($1)", [[n1, n2]])).n, 2);
});

await test("credit, admin and unknown notifications are skipped", async () => {
  const id = await newUser();
  await purchase(id, "txn_email_1");
  await db.query("select public.complete_credit_purchase('txn_email_1')");
  const n1 = (await one("select id from public.notifications where user_id = $1 and title = 'Credit pack bought'", [id])).id;
  const n2 = await notify(id, "Gift marked not received");
  const n3 = await notify(id, "Wish over-funded");
  assert.equal((await claim()).length, 0);
  for (const n of [n1, n2, n3]) assert.equal((await emailState(n)).email_state, "skipped");
});

await test("finish marks a claimed email sent once, with the time it went out", async () => {
  const n = await notify(await newUser());
  await claim();
  await db.query("select public.finish_notification_email($1, true)", [n]);
  assert.deepEqual(await emailState(n), { email_state: "sent", email_attempts: 1, emailed: true });
  await db.query("select public.finish_notification_email($1, false)", [n]);
  assert.equal((await emailState(n)).email_state, "sent");
  assert.equal((await claim()).length, 0);
});

await test("a failed email is retried until it has been tried 3 times", async () => {
  const n = await notify(await newUser());
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const rows = await claim();
    assert.deepEqual(rows.map((r) => r.id), [n], `attempt ${attempt}`);
    await db.query("select public.finish_notification_email($1, false)", [n]);
  }
  assert.equal((await claim()).length, 0);
  assert.deepEqual(await emailState(n), { email_state: "failed", email_attempts: 3, emailed: false });
});

await test("browser roles cannot claim or finish emails, or read the email setting", async () => {
  for (const fn of ["public.claim_notification_emails(text[], integer)", "public.finish_notification_email(uuid, boolean)"]) {
    const res = await one(
      `select has_function_privilege('anon', $1, 'execute') as anon_can,
              has_function_privilege('authenticated', $1, 'execute') as auth_can,
              has_function_privilege('service_role', $1, 'execute') as service_can`,
      [fn],
    );
    assert.deepEqual(res, { anon_can: false, auth_can: false, service_can: true }, fn);
  }
  const col = await one("select has_column_privilege('anon', 'public.profiles', 'email_gift_notifications', 'select') as can");
  assert.equal(col.can, false);
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);

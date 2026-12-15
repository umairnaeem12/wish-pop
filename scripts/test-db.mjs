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

async function postWish(userId, amountCents = 5000) {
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
for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort()) {
  await db.exec(readFileSync(join(migrationsDir, file), "utf8"));
  console.log(`migrated ${file}`);
}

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
  await db.exec("savepoint s");
  await expectError(postWish(id), "banned");
  await db.exec("rollback to savepoint s");
});

await test("complete_credit_purchase twice adds credits once", async () => {
  const id = await newUser();
  await db.query(
    "insert into public.credit_purchases (user_id, pack_id, credits, amount_cents, stripe_checkout_session_id) values ($1, 'popular', 10, 300, 'cs_test_1')",
    [id],
  );
  const first = await one("select public.complete_credit_purchase('cs_test_1') as ok");
  const second = await one("select public.complete_credit_purchase('cs_test_1') as ok");
  assert.equal(first.ok, true);
  assert.equal(second.ok, false);
  assert.equal(await credits(id), 11);
  const notes = await one("select count(*)::int as n from public.notifications where user_id = $1", [id]);
  assert.equal(notes.n, 1);
});

await test("complete_credit_purchase for an unknown session is a no-op", async () => {
  const res = await one("select public.complete_credit_purchase('cs_missing') as ok");
  assert.equal(res.ok, false);
});

async function pendingGrant(wishId, granterId, amount, session, anonymous = false) {
  await db.query(
    `insert into public.grants (wish_id, granter_id, amount_cents, fee_cents, processing_cents, anonymous, message, stripe_checkout_session_id)
     values ($1, $2, $3, 0, 0, $4, 'Good luck!', $5)`,
    [wishId, granterId, amount, anonymous, session],
  );
}

await test("complete_grant raises the total, flips to granted when funded, and repeats are no-ops", async () => {
  const wisher = await newUser();
  const granter = await newUser({ display_name: "Bea", country: "GB" });
  const wishId = await postWish(wisher, 5000);

  await pendingGrant(wishId, granter, 2000, "cs_g1");
  assert.equal((await one("select public.complete_grant('cs_g1', 'pi_1') as ok")).ok, true);
  let wish = await one("select status, raised_cents, supporter_count from public.wishes where id = $1", [wishId]);
  assert.deepEqual(wish, { status: "live", raised_cents: 2000, supporter_count: 1 });

  await pendingGrant(wishId, null, 3000, "cs_g2");
  assert.equal((await one("select public.complete_grant('cs_g2', 'pi_2') as ok")).ok, true);
  assert.equal((await one("select public.complete_grant('cs_g2', 'pi_2') as ok")).ok, false);
  wish = await one("select status, raised_cents, supporter_count, granted_at is not null as has_date from public.wishes where id = $1", [wishId]);
  assert.deepEqual(wish, { status: "granted", raised_cents: 5000, supporter_count: 2, has_date: true });

  const pi = await one("select status, stripe_payment_intent_id from public.grants where stripe_checkout_session_id = 'cs_g2'");
  assert.deepEqual(pi, { status: "paid", stripe_payment_intent_id: "pi_2" });
  const wisherNotes = await one("select count(*)::int as n from public.notifications where user_id = $1", [wisher]);
  assert.equal(wisherNotes.n, 2);
  const granterNotes = await one("select count(*)::int as n from public.notifications where user_id = $1", [granter]);
  assert.equal(granterNotes.n, 1);
});

await test("fail_checkout marks pending rows failed and leaves paid rows alone", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher);
  await pendingGrant(wishId, null, 1000, "cs_f1");
  await db.query("select public.fail_checkout('cs_f1')");
  assert.equal((await one("select status from public.grants where stripe_checkout_session_id = 'cs_f1'")).status, "failed");
  await pendingGrant(wishId, null, 1000, "cs_f2");
  await db.query("select public.complete_grant('cs_f2', 'pi')");
  await db.query("select public.fail_checkout('cs_f2')");
  assert.equal((await one("select status from public.grants where stripe_checkout_session_id = 'cs_f2'")).status, "paid");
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

await test("submit_thank_you gives +1 credit once and only for granted wishes", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 1000);
  await db.exec("savepoint s");
  await expectError(db.query("select public.submit_thank_you($1, $2, 'Thanks!')", [wisher, wishId]), "thank_you_not_allowed");
  await db.exec("rollback to savepoint s");

  await pendingGrant(wishId, null, 1000, "cs_t1");
  await db.query("select public.complete_grant('cs_t1', 'pi')");
  await db.query("select public.submit_thank_you($1, $2, 'Thank you so much!')", [wisher, wishId]);
  assert.equal(await credits(wisher), 1);

  await db.exec("savepoint s2");
  await expectError(db.query("select public.submit_thank_you($1, $2, 'Again')", [wisher, wishId]), "thank_you_not_allowed");
  await db.exec("rollback to savepoint s2");
  assert.equal(await credits(wisher), 1);
});

await test("wish_supporters masks anonymous givers and hides unpaid grants", async () => {
  const wisher = await newUser();
  const granter = await newUser({ display_name: "Cleo", country: "FR" });
  const wishId = await postWish(wisher, 9000);
  await pendingGrant(wishId, granter, 1000, "cs_s1", false);
  await pendingGrant(wishId, granter, 1000, "cs_s2", true);
  await pendingGrant(wishId, granter, 1000, "cs_s3", false);
  await db.query("select public.complete_grant('cs_s1', 'pi')");
  await db.query("select public.complete_grant('cs_s2', 'pi')");
  const rows = (await db.query("select display_name from public.wish_supporters where wish_id = $1 order by display_name nulls last", [wishId])).rows;
  assert.deepEqual(rows.map((r) => r.display_name), ["Cleo", null]);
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

await test("admin_stats totals paid money only", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 5000);
  await db.query(
    `insert into public.grants (wish_id, amount_cents, fee_cents, processing_cents, stripe_checkout_session_id)
     values ($1, 2000, 100, 92, 'cs_a1'), ($1, 1000, 50, 61, 'cs_a2')`,
    [wishId],
  );
  await db.query("select public.complete_grant('cs_a1', 'pi')");
  await db.query(
    "insert into public.credit_purchases (user_id, pack_id, credits, amount_cents, stripe_checkout_session_id) values ($1, 'mini', 3, 100, 'cs_c1'), ($1, 'super', 20, 500, 'cs_c2')",
    [wisher],
  );
  await db.query("select public.complete_credit_purchase('cs_c2')");
  const s = (await one("select public.admin_stats() as s")).s;
  assert.equal(s.live, 1);
  assert.equal(s.paid_grants, 1);
  assert.equal(s.grant_volume_cents, 2000);
  assert.equal(s.fee_cents, 100);
  assert.equal(s.processing_cents, 92);
  assert.equal(s.credits_sold, 20);
  assert.equal(s.credit_revenue_cents, 500);
});

await test("browser roles cannot call the money functions", async () => {
  const res = await one(
    "select has_function_privilege('authenticated', 'public.complete_grant(text, text)', 'execute') as auth_can, has_function_privilege('service_role', 'public.complete_grant(text, text)', 'execute') as service_can",
  );
  assert.deepEqual(res, { auth_can: false, service_can: true });
  const col = await one("select has_column_privilege('anon', 'public.profiles', 'credits', 'select') as can");
  assert.equal(col.can, false);
});

async function reserve(wishId, amount, { ip = null, granter = null, min = 100 } = {}) {
  const row = await one(
    "select public.reserve_grant($1, $2, $3, 0, 0, false, '', $4, $5) as id",
    [wishId, granter, amount, ip, min],
  );
  return row.id;
}

async function expectReserveError(wishId, amount, code, opts) {
  await db.exec("savepoint r");
  await expectError(reserve(wishId, amount, opts), code);
  await db.exec("rollback to savepoint r");
}

await test("reserve_grant holds open checkouts so a wish cannot be over-funded", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 10000);
  const id = await reserve(wishId, 10000);
  const row = await one("select status, stripe_checkout_session_id like 'reserved_%' as reserved from public.grants where id = $1", [id]);
  assert.deepEqual(row, { status: "pending", reserved: true });
  await expectReserveError(wishId, 100, "fully_reserved");

  // An abandoned checkout older than the hold window frees the amount again.
  await db.query("update public.grants set created_at = now() - interval '40 minutes' where id = $1", [id]);
  await reserve(wishId, 10000);
});

await test("reserve_grant keeps holding delayed bank payments past the window", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 5000);
  const id = await reserve(wishId, 5000);
  await db.query("update public.grants set stripe_checkout_session_id = 'cs_bank' where id = $1", [id]);
  await db.query("select public.mark_grant_awaiting('cs_bank')");
  await db.query("update public.grants set created_at = now() - interval '3 days' where id = $1", [id]);
  assert.equal((await one("select awaiting_payment from public.grants where id = $1", [id])).awaiting_payment, true);
  await expectReserveError(wishId, 100, "fully_reserved");

  // When the debit fails the amount opens up again.
  await db.query("select public.fail_checkout('cs_bank')");
  await reserve(wishId, 5000);
});

await test("reserve_grant enforces the minimum and the remainder rule", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 500);
  await expectReserveError(wishId, 50, "amount_too_low");
  await expectReserveError(wishId, 490, "bad_remainder");
  await expectReserveError(wishId, 600, "amount_too_high");
  await expectReserveError(wishId, 450, "bad_remainder");
  await reserve(wishId, 400);
  await reserve(wishId, 100);
  await expectReserveError(wishId, 100, "fully_reserved");
});

await test("reserve_grant rejects wishes that are not live", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 5000);
  await db.query("update public.wishes set status = 'hidden' where id = $1", [wishId]);
  await expectReserveError(wishId, 1000, "wish_not_live");
  await db.query("update public.wishes set status = 'granted', raised_cents = 5000 where id = $1", [wishId]);
  await expectReserveError(wishId, 1000, "wish_not_live");
});

await test("reserve_grant rate limits by client and by wish", async () => {
  const wisher = await newUser();
  const wishId = await postWish(wisher, 1000000);
  for (let i = 0; i < 5; i += 1) await reserve(wishId, 100, { ip: "hash-a" });
  await expectReserveError(wishId, 100, "rate_limited", { ip: "hash-a" });
  await reserve(wishId, 100, { ip: "hash-b" });
  for (let i = 0; i < 24; i += 1) await reserve(wishId, 100, { ip: `hash-${i + 10}` });
  await expectReserveError(wishId, 100, "rate_limited", { ip: "hash-new" });
});

await test("complete_grant tells admins when a wish ends up over its goal", async () => {
  const admin = await newUser({ display_name: "Admin", country: "US" });
  await db.query("update public.profiles set is_admin = true where id = $1", [admin]);
  const wisher = await newUser();
  const wishId = await postWish(wisher, 1000);
  await pendingGrant(wishId, null, 1000, "cs_o1");
  await pendingGrant(wishId, null, 500, "cs_o2");
  await db.query("select public.complete_grant('cs_o1', 'pi')");
  assert.equal((await one("select count(*)::int as n from public.notifications where user_id = $1", [admin])).n, 0);
  await db.query("select public.complete_grant('cs_o2', 'pi')");
  const note = await one("select title, body from public.notifications where user_id = $1", [admin]);
  assert.equal(note.title, "Wish over-funded");
  assert.match(note.body, /15\.00 USD against a goal of 10\.00 USD/);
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

await test("browser roles cannot call the reservation functions", async () => {
  const res = await one(
    `select has_function_privilege('anon', 'public.reserve_grant(uuid, uuid, integer, integer, integer, boolean, text, text, integer)', 'execute') as anon_can,
            has_function_privilege('authenticated', 'public.mark_grant_awaiting(text)', 'execute') as auth_can,
            has_function_privilege('service_role', 'public.reserve_grant(uuid, uuid, integer, integer, integer, boolean, text, text, integer)', 'execute') as service_can`,
  );
  assert.deepEqual(res, { anon_can: false, auth_can: false, service_can: true });
});

console.log(`\n${passed} passed, ${failures.length} failed`);
await db.close();
process.exit(failures.length ? 1 : 0);

import { randomBytes } from "node:crypto";
import { adminClient, seedDetails, type E2EUser, type Role } from "./supabase-admin";

const ROLES: Role[] = ["wisher", "granter", "admin", "seed"];

export async function deleteUsers(ids: string[]) {
  const admin = adminClient();
  const failed: string[] = [];
  for (const id of ids) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error && !/not.?found/i.test(error.message)) failed.push(id);
  }
  if (failed.length) console.warn(`e2e: could not delete ${failed.length} user(s); run node scripts/cleanup-e2e.mjs`);
}

export default async function globalSetup() {
  const admin = adminClient();
  const runId = `${Date.now().toString(36)}${randomBytes(3).toString("hex")}`;
  const users = {} as Record<Role, E2EUser>;
  const created: string[] = [];

  try {
    for (const role of ROLES) {
      const email = `e2e-${role}-${runId}@example.com`;
      const password = `E2e!${randomBytes(12).toString("hex")}`;
      const name = `E2E ${role[0].toUpperCase()}${role.slice(1)} ${runId.slice(-4)}`;
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        // e2e_run marks leftovers for scripts/cleanup-e2e.mjs.
        user_metadata: { display_name: name, country: "PK", e2e_run: runId },
      });
      if (error || !data.user) throw new Error(`createUser ${role}: ${error?.message}`);
      created.push(data.user.id);
      users[role] = { id: data.user.id, email, password, name };
    }

    const { error: adminErr } = await admin.from("profiles").update({ is_admin: true }).eq("id", users.admin.id);
    if (adminErr) throw new Error(`set is_admin: ${adminErr.message}`);

    // A live wish owned by the seed user, for signed-out and explore tests in both projects.
    const { error: methodErr } = await admin
      .from("payout_methods")
      .insert({ user_id: users.seed.id, kind: "bank", label: "Bank transfer", details: seedDetails() });
    if (methodErr) throw new Error(`seed payout method: ${methodErr.message}`);
    const { data: wishId, error: wishErr } = await admin.rpc("post_wish", {
      p_user_id: users.seed.id,
      p_title: `E2E seed wish ${runId}`,
      p_story: "This wish is created by the end-to-end tests and removed when they finish.",
      p_category: "dream",
      p_amount_cents: 4200,
      p_country: "PK",
      p_city: "Lahore",
      p_image_url: null,
    });
    if (wishErr || !wishId) throw new Error(`seed wish: ${wishErr?.message}`);

    process.env.E2E_RUN_ID = runId;
    process.env.E2E_USERS = JSON.stringify(users);
    process.env.E2E_SEED_WISH_ID = String(wishId);
  } catch (err) {
    await deleteUsers(created);
    throw err;
  }

  // Runs as global teardown, after passing or failing tests alike.
  return async () => {
    await deleteUsers(created);
  };
}

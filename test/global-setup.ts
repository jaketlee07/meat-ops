import { Client } from "pg";
import { createTypedClient } from "../src/lib/supabase.js";
import {
  ownStackFileRefusal,
  ownStackLocalExists,
  ownStackRefusal,
  readOwnStackFile,
  readRootEnv,
  resolveStackEnv,
  stackEnvIsSet,
} from "./env.js";
import { localStackRefusal, realRunner } from "./network.js";
import { NON_OPERATOR_EMAIL, OPERATOR_EMAIL, PASSWORD_OPERATOR_EMAIL, TEST_PASSWORD } from "./users.js";

// Runs once before the suites. The own-stack file checks run first, before
// resolveStackEnv runs the Supabase CLI, whose errors print file text. Then the
// localhost guard in resolveStackEnv, the own-stack check, and the network check
// run, before anything below writes. Then it creates an operator, a non-operator user, and a second
// operator (for the password test) through the admin API (service-role key,
// setup only), and puts both operators on the allowlist through pg. Every step can be repeated: an existing user is found
// and its password reset, and the allowlist insert skips rows already there.
// (`supabase db reset` wipes auth users, so the next run creates them again.)
export default async function setup(): Promise<void> {
  const ownStackFile = readOwnStackFile();
  const fileRefusal = ownStackFileRefusal(ownStackFile, ownStackLocalExists());
  if (fileRefusal) throw new Error(fileRefusal);
  const fromEnvironment = stackEnvIsSet();
  const env = resolveStackEnv();
  const wrongStack = ownStackRefusal(ownStackFile, env, fromEnvironment, readRootEnv());
  if (wrongStack) throw new Error(wrongStack);
  const refusal = localStackRefusal({
    platform: process.platform,
    dbPort: Number(new URL(env.dbUrl).port),
    run: realRunner,
  });
  if (refusal) throw new Error(refusal);
  process.env.API_URL = env.apiUrl;
  process.env.ANON_KEY = env.anonKey;
  process.env.SERVICE_ROLE_KEY = env.serviceRoleKey;
  process.env.DB_URL = env.dbUrl;

  const admin = createTypedClient(env.apiUrl, env.serviceRoleKey).auth.admin;

  async function ensureUser(email: string): Promise<string> {
    const created = await admin.createUser({
      email,
      password: TEST_PASSWORD,
      email_confirm: true,
    });
    if (created.data.user) return created.data.user.id;

    const { data, error } = await admin.listUsers({ perPage: 1000 });
    if (error) throw new Error(`listUsers failed: ${error.message}`);
    const existing = data.users.find((u) => u.email === email);
    if (!existing) {
      throw new Error(`createUser failed for ${email}: ${created.error?.message ?? "unknown error"}`);
    }
    const { error: updateError } = await admin.updateUserById(existing.id, {
      password: TEST_PASSWORD,
      email_confirm: true,
    });
    if (updateError) throw new Error(`updateUserById failed: ${updateError.message}`);
    return existing.id;
  }

  const operatorId = await ensureUser(OPERATOR_EMAIL);
  await ensureUser(NON_OPERATOR_EMAIL);
  const passwordOperatorId = await ensureUser(PASSWORD_OPERATOR_EMAIL);

  const pg = new Client({ connectionString: env.dbUrl });
  await pg.connect();
  try {
    // Heals a run killed inside the AC-0029/AC-0073 browser test or the AC-0047 sales tests or the AC-0111 correction tests, which withdraw these grants.
    // Only when one is missing: a GRANT makes PostgREST reload its schema cache, which slows the next suite.
    const { rows } = await pg.query<{ granted: boolean }>(
      "select has_table_privilege('authenticated', 'public.production_batch_lots', 'select') as granted",
    );
    if (!rows[0]?.granted) await pg.query("grant select on table public.production_batch_lots to authenticated");
    const items = await pg.query<{ granted: boolean }>(
      "select has_table_privilege('authenticated', 'public.sale_items', 'select') as granted",
    );
    if (!items.rows[0]?.granted) await pg.query("grant select on table public.sale_items to authenticated");
    const corrections = await pg.query<{ granted: boolean }>(
      "select has_table_privilege('authenticated', 'public.receipt_corrections', 'select') as granted",
    );
    if (!corrections.rows[0]?.granted) await pg.query("grant select on table public.receipt_corrections to authenticated");
    // The same for the invoice reads the sale-invoice suites withdraw (the browser suite's AC-0029 and AC-0041, and the
    // data suite's invoice read refusal test).
    for (const relation of ["v_sale_invoice", "business_details"]) {
      const invoice = await pg.query<{ granted: boolean }>(
        `select has_table_privilege('authenticated', 'public.${relation}', 'select') as granted`,
      );
      if (!invoice.rows[0]?.granted) await pg.query(`grant select on table public.${relation} to authenticated`);
    }
    // The adjust tests withdraw these two: lot_adjustments in AC-0049's read-after-the-write test, lots in AC-0063's before-write test.
    const lots = await pg.query<{ granted: boolean }>("select has_table_privilege('authenticated', 'public.lots', 'select') as granted");
    if (!lots.rows[0]?.granted) await pg.query("grant select on table public.lots to authenticated");
    const adjustments = await pg.query<{ granted: boolean }>(
      "select has_table_privilege('authenticated', 'public.lot_adjustments', 'select') as granted",
    );
    if (!adjustments.rows[0]?.granted) await pg.query("grant select on table public.lot_adjustments to authenticated");
    // The same for the report call the stock-reports browser suite withdraws (AC-0032 and AC-0037).
    const report = await pg.query<{ granted: boolean }>(
      "select has_function_privilege('authenticated', 'public.raw_cost_report(date, date)', 'EXECUTE') as granted",
    );
    if (!report.rows[0]?.granted) {
      await pg.query("grant execute on function public.raw_cost_report(date, date) to authenticated");
    }
    // The same for the location reads the trace-lot-location suites withdraw (AC-0013 and AC-0014).
    for (const relation of ["locations", "v_lot_locations"]) {
      const location = await pg.query<{ granted: boolean }>(
        `select has_table_privilege('authenticated', 'public.${relation}', 'select') as granted`,
      );
      if (!location.rows[0]?.granted) await pg.query(`grant select on table public.${relation} to authenticated`);
    }
    await pg.query(
      "insert into private.operators(user_id) select unnest($1::uuid[]) on conflict (user_id) do nothing",
      [[operatorId, passwordOperatorId]],
    );
  } finally {
    await pg.end();
  }
}

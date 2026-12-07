import type { SupabaseClient } from "@supabase/supabase-js";
import { Pool, type PoolClient, type QueryResultRow } from "pg";
import type { TypedClient } from "../src/lib/supabase.js";
import { resolveStackEnv } from "./env.js";
import { NON_OPERATOR_EMAIL, OPERATOR_EMAIL } from "./users.js";

// Every name, price, and figure in this file is made up.
//
// Direct Postgres access for TEST SETUP and RAW-TABLE READ ASSERTIONS only.
//
// It resets state between tests and reads back raw tables to check invariants
// (conservation, lot immutability). It NEVER writes to the protected
// transactional tables (lots, inventory_balances, production_batches,
// production_batch_lots, finished_goods, sale_items, sales, lot_adjustments,
// receipt_corrections). Those are populated exclusively through the costing RPCs under test. resetTestData only
// truncates and re-seeds MASTER data (fee_types, vendors, products, fees),
// which mirrors the top of supabase/seed.sql.
//
// Sessions that call the operations (callAsOperator, raceCalls) take
// `set local role authenticated` and operator JWT claims, so they pass the same
// caller check as the app. The only other ledger writes a test may attempt are
// ones a criterion requires to be refused, and the check tests of AC-0068 to
// AC-0079, which each write one violating row through pg inside a transaction
// they roll back.

const env = resolveStackEnv();
const pool = new Pool({ connectionString: env.dbUrl });

// Vitest throws when it is imported outside its own runner, and the browser
// suite imports this file. So the helpers that assert load `expect` when they
// run, which only happens inside Vitest.
async function loadExpect(): Promise<typeof import("vitest").expect> {
  return (await import("vitest")).expect;
}

// Fixed UUIDs, matching supabase/seed.sql so numbers tie out to docs/costing.md.
export const VENDOR_ID = "11111111-1111-1111-1111-111111111111";
export const RAW_TOM_ID = "22222222-2222-2222-2222-222222222222";
export const PROD_502_ID = "33333333-3333-3333-3333-333333333333";
export const CUSTOMER_ID = "44444444-4444-4444-4444-444444444444";

const MASTER_DATA_SQL = `
truncate
  import_draft_lines, import_drafts,
  sale_items, sales, customers,
  lot_moves, locations,
  finished_goods, production_batch_lots, production_batches,
  lot_adjustments, receipt_corrections, lots, inventory_balances,
  product_fees, products, fee_types, vendors, business_details,
  private.list_price_changes, alerts, alert_digests, labor_rate
  restart identity cascade;

insert into fee_types(code, name, kind, sort_order) values
  ('cutting',        'Cutting',                 'processing', 1),
  ('defrosting',     'Defrosting',              'processing', 2),
  ('process',        'Process',                 'processing', 3),
  ('direct_material','Direct cost of material', 'processing', 4),
  ('labor',          'TP cost of labor',        'processing', 5),
  ('freezing',       'Cost of freezing',        'processing', 6),
  ('seasoning',      'Seasoning',               'processing', 7),
  ('overhead',       'Belmont overhead',        'processing', 8),
  ('profit',         'Profit',                  'margin',     9),
  ('broker',         'Broker commission',       'margin',    10);

insert into vendors(id, name) values
  ('${VENDOR_ID}', 'Reyes Meats');

insert into customers(id, name, payment_terms_days) values
  ('${CUSTOMER_ID}', 'Fulton Market Deli', 30);

insert into business_details(business_name, address, phone) values
  ('Prairie Smokehouse', E'1200 Test Road\\nSpringfield, IL 62701', '555-0142');

insert into products(id, code, description, species, kind) values
  ('${RAW_TOM_ID}', 'RAW-TOM', 'Turkey Drums TOM (raw)', 'Turkey', 'raw');

insert into products(id, code, description, brand, species, kind, pack_style, lbs_per_pack, raw_product_id, shrink_pct) values
  ('${PROD_502_ID}', '502', 'Smoked Turkey Drums Tom', 'Prospect Meats',
   'Turkey', 'finished', '56cs/pl', 32.5, '${RAW_TOM_ID}', 0.2300);

insert into product_fees(product_id, fee_type_id, amount_per_lb)
select '${PROD_502_ID}', ft.id, x.amt
from (values ('direct_material',0.05),('freezing',0.03),('overhead',0.37),('profit',0.05)) x(code,amt)
join fee_types ft on ft.code = x.code;
`;

// A page read the last browser test left running can deadlock with the
// truncate. Postgres then ends one side, and if it ended the truncate, the reset
// runs once more.
export async function resetTestData(): Promise<void> {
  try {
    await pool.query(MASTER_DATA_SQL);
  } catch (error) {
    if ((error as { code?: string }).code !== "40P01") throw error;
    await pool.query(MASTER_DATA_SQL);
  }
}

// The invoice fixture: the master data above plus an active raw product, an
// inactive raw product, and a second vendor. No lot exists. Call it after
// resetTestData.
export const RAW_CHK_ID = "55555555-5555-5555-5555-555555555555";
export const RAW_OLD_ID = "66666666-6666-6666-6666-666666666666";
export const BELMONT_ID = "77777777-7777-7777-7777-777777777777";

export async function seedInvoiceFixture(): Promise<void> {
  await pool.query(`
    insert into vendors(id, name) values ('${BELMONT_ID}', 'Belmont Poultry');
    insert into products(id, code, description, species, kind) values
      ('${RAW_CHK_ID}', 'RAW-CHK', 'Chicken Thighs (raw)', 'Chicken', 'raw');
    insert into products(id, code, description, species, kind, active) values
      ('${RAW_OLD_ID}', 'RAW-OLD', 'Old Turkey (raw)', 'Turkey', 'raw', false);
  `);
}

export async function closePool(): Promise<void> {
  await pool.end();
}

// Plain pg access for master-data inserts and read-back assertions.
export async function query<R extends QueryResultRow = QueryResultRow>(
  text: string,
  values?: unknown[],
): Promise<R[]> {
  const { rows } = await pool.query<R>(text, values);
  return rows;
}

// A made-up location, written through pg as master data is. Returns its id.
export async function insertLocation(name: string): Promise<string> {
  const [row] = await query<{ id: string }>("insert into public.locations(name) values ($1) returning id", [name]);
  return String(row!.id);
}

// ---- Operation calls ----
//
// One definition of each operation call. The same call goes to the signed-in
// supabase-js client (JSON-safe cases) or to a pg operator session (NaN,
// overlapping sessions, one transaction), which sends it by parameter name.

export type Arg = number | string | null;

export type OperationName =
  | "receive_lot"
  | "produce_batch"
  | "record_sale"
  | "void_receipt"
  | "void_sale"
  | "adjust_lot"
  | "correct_receipt"
  | "reverse_batch"
  | "set_target_margin"
  | "set_list_price"
  | "set_labor_rate"
  | "price_what_if"
  | "raw_cost_report"
  | "create_import_draft"
  | "confirm_import_draft"
  | "discard_import_draft"
  | "refresh_alerts"
  | "dismiss_alert"
  | "apply_alert_price"
  | "start_digest"
  | "finish_digest"
  | "move_lot";

export interface OpCall {
  fn: OperationName;
  args: Record<string, Arg>;
}

const PARAM_TYPES: Record<string, string> = {
  p_product_id: "uuid",
  p_vendor_id: "uuid",
  p_weight_lbs: "numeric",
  p_unit_cost: "numeric",
  p_received: "date",
  p_finished_product_id: "uuid",
  p_raw_lbs_in: "numeric",
  p_finished_lbs_out: "numeric",
  p_production_date: "date",
  p_lbs: "numeric",
  p_price_per_lb: "numeric",
  p_sale_date: "date",
  p_lot_id: "uuid",
  p_sale_id: "uuid",
  p_batch_id: "uuid",
  p_reason: "text",
  p_new_remaining_lbs: "numeric",
  p_target_percent: "numeric",
  p_raw_product_id: "uuid",
  p_raw_cost_per_lb: "numeric",
  p_source: "text",
  p_capture_text: "text",
  p_capture_image: "bytea",
  p_capture_image_type: "text",
  p_captured_on: "date",
  p_model: "text",
  p_lines: "jsonb",
  p_draft_id: "uuid",
  p_customer_id: "uuid",
  p_sale_number: "text",
  p_today: "date",
  p_alert_id: "uuid",
  p_date: "date",
  p_automatic: "boolean",
  p_paragraphs: "text[]",
  p_failure_kind: "text",
  p_rate: "numeric",
  p_crew_size: "numeric",
  p_crew_hours: "numeric",
  p_lot_number: "text",
  p_batch_number: "text",
  p_from: "date",
  p_to: "date",
  p_kind: "text",
  p_stock_id: "uuid",
  p_location_id: "uuid",
};

// An undefined location leaves the argument out, so the function's default applies.
const withLocation = (call: OpCall, location: string | null | undefined): OpCall => {
  if (location !== undefined) call.args.p_location_id = location;
  return call;
};

export const receiveCall = (
  product: string,
  vendor: string | null,
  weight: Arg,
  cost: Arg,
  received = "2026-05-12",
  location?: string | null,
): OpCall =>
  withLocation(
    {
      fn: "receive_lot",
      args: {
        p_product_id: product,
        p_vendor_id: vendor,
        p_weight_lbs: weight,
        p_unit_cost: cost,
        p_received: received,
      },
    },
    location,
  );

export const produceCall = (
  product: string,
  rawLbs: Arg,
  finishedLbs: Arg = null,
  date = "2026-05-20",
  location?: string | null,
): OpCall =>
  withLocation(
    {
      fn: "produce_batch",
      args: {
        p_finished_product_id: product,
        p_raw_lbs_in: rawLbs,
        p_finished_lbs_out: finishedLbs,
        p_production_date: date,
      },
    },
    location,
  );

// The reference batch's call with a crew. An undefined size or hours leaves that
// argument out, so the function's default applies.
export const crewCall = (product: string, rawLbs: Arg, size?: Arg, hours?: Arg): OpCall => {
  const call = produceCall(product, rawLbs);
  if (size !== undefined) call.args.p_crew_size = size;
  if (hours !== undefined) call.args.p_crew_hours = hours;
  return call;
};

export const setLaborRateCall = (rate: Arg): OpCall => ({ fn: "set_labor_rate", args: { p_rate: rate } });

export const saleCall = (product: string, lbs: Arg, price: Arg, date = "2026-05-21"): OpCall => ({
  fn: "record_sale",
  args: {
    p_finished_product_id: product,
    p_lbs: lbs,
    p_price_per_lb: price,
    p_sale_date: date,
  },
});

export const voidReceiptCall = (lotId: string, reason: string | null = "entered twice"): OpCall => ({
  fn: "void_receipt",
  args: { p_lot_id: lotId, p_reason: reason },
});

export const voidSaleCall = (saleId: string, reason: string | null = "wrong customer"): OpCall => ({
  fn: "void_sale",
  args: { p_sale_id: saleId, p_reason: reason },
});

export const adjustCall = (lotId: string, newLbs: Arg, reason: string | null = "count"): OpCall => ({
  fn: "adjust_lot",
  args: { p_lot_id: lotId, p_new_remaining_lbs: newLbs, p_reason: reason },
});

export const correctCall = (
  lotId: string,
  cost: Arg,
  weight: Arg,
  reason: string | null = "invoice price",
): OpCall => ({
  fn: "correct_receipt",
  args: { p_lot_id: lotId, p_unit_cost: cost, p_weight_lbs: weight, p_reason: reason },
});

export const reverseCall = (batchId: string, reason: string | null = "entered twice"): OpCall => ({
  fn: "reverse_batch",
  args: { p_batch_id: batchId, p_reason: reason },
});

// kind is "raw" for a lots id or "finished" for a finished_goods id.
export const moveCall = (kind: string | null, stockId: string, locationId: string | null): OpCall => ({
  fn: "move_lot",
  args: { p_kind: kind, p_stock_id: stockId, p_location_id: locationId },
});

export interface SqlCall {
  text: string;
  values: unknown[];
}

// Named-argument SQL, so defaults apply and a signature change fails loudly.
export function sqlOf(call: OpCall): SqlCall {
  const names = Object.keys(call.args);
  const list = names.map((n, i) => `${n} => $${i + 1}::${PARAM_TYPES[n]}`).join(", ");
  return { text: `select * from public.${call.fn}(${list})`, values: names.map((n) => call.args[n]) };
}

export interface CallOutcome {
  ok: boolean;
  error?: string;
  // The SQLSTATE of a refused call through pg, such as "42501".
  code?: string;
  rows?: Record<string, unknown>[];
  // Race harness only, on the second call: the locks it was waiting on, as
  // "locktype:relation" (for example "tuple:products").
  waitedOn?: string[];
}

export const idOf = (outcome: CallOutcome): string => String(outcome.rows?.[0]?.id);

// ---- Calls through the signed-in supabase-js client ----

export async function callAsClient(client: TypedClient, call: OpCall): Promise<CallOutcome> {
  const { data, error } = await (client as unknown as SupabaseClient).rpc(call.fn, call.args);
  if (error) return { ok: false, error: error.message };
  return { ok: true, rows: data == null ? [] : [data as Record<string, unknown>] };
}

// A refusal carries the keyword and leaves every table unchanged.
async function expectRefusedVia(
  send: () => Promise<CallOutcome>,
  call: OpCall,
  keyword: RegExp,
): Promise<void> {
  const expect = await loadExpect();
  const before = await tableFingerprints();
  const outcome = await send();
  expect(outcome.ok, `expected a refusal for ${call.fn} ${JSON.stringify(call.args)}`).toBe(false);
  expect(outcome.error).toMatch(keyword);
  expect(await tableFingerprints()).toEqual(before);
}

// Goes through the signed-in client. JSON cannot carry NaN, so a call with a
// "NaN" argument goes through a pg operator session instead.
export function expectRefused(client: TypedClient, call: OpCall, keyword: RegExp): Promise<void> {
  const hasNaN = Object.values(call.args).includes("NaN");
  return expectRefusedVia(
    () => (hasNaN ? callAsOperator(call) : callAsClient(client, call)),
    call,
    keyword,
  );
}

// AC-0017: the batch drew exactly the lbs it was asked for, and the sale lines
// add up to exactly the lbs sold. `requested` is the amount at the call site.
export async function assertBatchConsumed(batchId: string, requested: number): Promise<void> {
  const expect = await loadExpect();
  const [row] = await query(
    `select b.raw_lbs_in::float8 as raw_lbs_in,
            coalesce(sum(pbl.lbs_consumed), 0)::float8 as consumed
     from production_batches b
     left join production_batch_lots pbl on pbl.batch_id = b.id
     where b.id = $1 group by b.id`,
    [batchId],
  );
  expect(row, `AC-0017 batch ${batchId}`).toEqual({ raw_lbs_in: requested, consumed: requested });
}

export async function assertSaleLines(saleId: string, requested: number): Promise<void> {
  const expect = await loadExpect();
  const [row] = await query(
    "select coalesce(sum(lbs_sold), 0)::float8 as sold from sale_items where sale_id = $1",
    [saleId],
  );
  expect(row, `AC-0017 sale ${saleId}`).toEqual({ sold: requested });
}

// AC-0017 for one finished call, whatever channel it used. A refusal passes.
export async function assertRequestedTotals(call: OpCall, outcome: CallOutcome): Promise<void> {
  if (!outcome.ok) return;
  if (call.fn === "produce_batch") {
    await assertBatchConsumed(idOf(outcome), Number(call.args.p_raw_lbs_in));
  } else if (call.fn === "record_sale") {
    await assertSaleLines(idOf(outcome), Number(call.args.p_lbs));
  }
}

// ---- Operator sessions (pg) ----

let operatorIdCache: string | undefined;

export async function getOperatorId(): Promise<string> {
  if (operatorIdCache) return operatorIdCache;
  const { rows } = await pool.query("select id from auth.users where email = $1", [OPERATOR_EMAIL]);
  if (!rows[0]) throw new Error("operator user missing; global setup should have created it");
  operatorIdCache = String(rows[0].id);
  return operatorIdCache;
}

const quietClients = new WeakSet<PoolClient>();

interface Session {
  client: PoolClient;
  pid: number;
}

let nonOperatorIdCache: string | undefined;

async function getNonOperatorId(): Promise<string> {
  if (nonOperatorIdCache) return nonOperatorIdCache;
  const { rows } = await pool.query("select id from auth.users where email = $1", [NON_OPERATOR_EMAIL]);
  if (!rows[0]) throw new Error("non-operator user missing; global setup should have created it");
  nonOperatorIdCache = String(rows[0].id);
  return nonOperatorIdCache;
}

// A session that takes `sub`'s JWT claims, the operator's unless another user is named.
async function openOperatorSession(sub?: string): Promise<Session> {
  const claims = JSON.stringify({ role: "authenticated", sub: sub ?? (await getOperatorId()) });
  const client = await pool.connect();
  // A backend ended on purpose (see closeSession) must not crash the run.
  if (!quietClients.has(client)) {
    quietClients.add(client);
    client.on("error", () => undefined);
  }
  try {
    await client.query("begin");
    await client.query("set local role authenticated");
    await client.query("select set_config('request.jwt.claims', $1, true)", [claims]);
    const pid = Number((await client.query("select pg_backend_pid() as pid")).rows[0].pid);
    return { client, pid };
  } catch (err) {
    client.release(true);
    throw err;
  }
}

async function run(session: Session, call: OpCall): Promise<CallOutcome> {
  const sql = sqlOf(call);
  try {
    const { rows } = await session.client.query(sql.text, sql.values);
    return { ok: true, rows };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      code: (err as { code?: string }).code,
    };
  }
}

// One call in its own transaction as the operator. NaN goes through here
// because JSON cannot carry it.
export async function callAsOperator(call: OpCall): Promise<CallOutcome> {
  return inOperatorTransaction(async (run1) => run1(call));
}

// One call in its own transaction as the signed-in non-operator, through pg so
// NaN can be sent. It commits like callAsOperator, so a call the caller check
// failed to refuse would show in the tables.
export async function callAsNonOperator(call: OpCall): Promise<CallOutcome> {
  const session = await openOperatorSession(await getNonOperatorId());
  try {
    const outcome = await run(session, call);
    await session.client.query("commit");
    return outcome;
  } catch (err) {
    await session.client.query("rollback").catch(() => undefined);
    throw err;
  } finally {
    session.client.release();
  }
}

// Several calls in one transaction as the operator (same-transaction ordering
// cases). Commits when the callback returns, rolls back if it throws. With
// readOnly, the transaction is set read only before the callback runs, so
// Postgres refuses any write a call attempts.
export async function inOperatorTransaction<T>(
  fn: (call: (c: OpCall) => Promise<CallOutcome>) => Promise<T>,
  opts: { readOnly?: boolean } = {},
): Promise<T> {
  const session = await openOperatorSession();
  try {
    if (opts.readOnly) await session.client.query("set transaction read only");
    const result = await fn((c) => run(session, c));
    await session.client.query("commit");
    return result;
  } catch (err) {
    await session.client.query("rollback").catch(() => undefined);
    throw err;
  } finally {
    session.client.release();
  }
}

// Race harness. Session A opens a transaction and makes its call. Session B
// makes its call. Poll until B's backend waits on a lock or B's call has
// already settled (pairs that do not contend never wait), then commit A and
// await B. Returns both outcomes so a test can count successes; B's outcome
// also says which locks it waited on.
//
// Every wait shares one budget that stays under vitest's 5 s test timeout, so a
// stuck call fails here with an error that names it instead of as a generic
// timeout. Whatever happens, both sessions are ended (which rolls back anything
// still open) before the function returns, so no lock outlives the test.
const RACE_BUDGET_MS = 3_000;

function bounded<T>(work: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`race harness: ${what}`)), Math.max(ms, 0));
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function lockWaits(pid: number): Promise<string[] | undefined> {
  const { rows } = await pool.query(
    `select l.locktype, coalesce(c.relname, '') as relation
     from pg_stat_activity a
     join pg_locks l on l.pid = a.pid
     left join pg_class c on c.oid = l.relation
     where a.pid = $1 and a.wait_event_type = 'Lock' and (l.locktype = 'tuple' or not l.granted)`,
    [pid],
  );
  return rows.length > 0 ? rows.map((r) => `${r.locktype}:${r.relation}`) : undefined;
}

async function closeSession(session: Session, clean: boolean): Promise<void> {
  if (clean) {
    session.client.release();
    return;
  }
  await pool.query("select pg_terminate_backend($1)", [session.pid]).catch(() => undefined);
  for (let i = 0; i < 100; i++) {
    const { rows } = await pool.query("select 1 from pg_stat_activity where pid = $1", [session.pid]);
    if (rows.length === 0) break;
    await sleep(10);
  }
  session.client.release(true);
}

export async function raceCalls(a: OpCall, b: OpCall): Promise<[CallOutcome, CallOutcome]> {
  const deadline = Date.now() + RACE_BUDGET_MS;
  const left = () => deadline - Date.now();
  const sessions: Session[] = [];
  let clean = false;
  try {
    const sessionA = await openOperatorSession();
    sessions.push(sessionA);
    const sessionB = await openOperatorSession();
    sessions.push(sessionB);

    const outcomeA = await bounded(
      run(sessionA, a),
      left(),
      `first call ${a.fn} did not return within ${RACE_BUDGET_MS} ms`,
    );

    let settled = false;
    const pendingB = run(sessionB, b).then((o) => {
      settled = true;
      return o;
    });

    let waitedOn: string[] | undefined;
    while (!settled && !waitedOn) {
      if (left() <= 0) {
        throw new Error(
          `race harness: second call ${b.fn} neither waited on a lock nor finished within ${RACE_BUDGET_MS} ms`,
        );
      }
      waitedOn = await lockWaits(sessionB.pid);
      if (!waitedOn && !settled) await sleep(15);
    }

    await bounded(
      sessionA.client.query(outcomeA.ok ? "commit" : "rollback"),
      left(),
      `ending the first call ${a.fn} did not finish`,
    );
    const outcomeB = await bounded(
      pendingB,
      left(),
      `second call ${b.fn} still blocked ${RACE_BUDGET_MS} ms in, after the first call ${a.fn} ended` +
        (waitedOn ? ` (waiting on ${waitedOn.join(", ")})` : ""),
    );
    await bounded(
      sessionB.client.query(outcomeB.ok ? "commit" : "rollback"),
      left(),
      `ending the second call ${b.fn} did not finish`,
    );

    clean = true;
    return [outcomeA, waitedOn ? { ...outcomeB, waitedOn } : outcomeB];
  } finally {
    await Promise.all(sessions.map((s) => closeSession(s, clean)));
  }
}

// Two calls held behind a lock. raceCalls runs its first call to completion
// before it starts the second, so it cannot test a lock both calls take at
// their start. Here one plain connection holds `lockSql` (a select ... for
// update) in an open transaction, both calls start on their own operator
// sessions, and the lock is released once each call is waiting on a lock or has
// settled. The calls then finish one at a time, in the order they settle.
export async function raceCallsBehindLock(
  lockSql: string,
  lockValues: unknown[],
  a: OpCall,
  b: OpCall,
): Promise<[CallOutcome, CallOutcome]> {
  const deadline = Date.now() + RACE_BUDGET_MS;
  const left = () => deadline - Date.now();
  const sessions: Session[] = [];
  const holder = await pool.connect();
  let holding = true;
  let clean = false;
  try {
    await holder.query("begin");
    await holder.query(lockSql, lockValues);
    const sessionA = await openOperatorSession();
    sessions.push(sessionA);
    const sessionB = await openOperatorSession();
    sessions.push(sessionB);

    const settled = [false, false];
    const pending = [a, b].map((call, i) =>
      run(sessions[i] as Session, call).then((o) => {
        settled[i] = true;
        return { i, o };
      }),
    );
    for (;;) {
      if (left() <= 0) throw new Error(`race harness: the calls ${a.fn} and ${b.fn} were neither waiting nor finished`);
      const waiting = await Promise.all(sessions.map((x) => lockWaits(x.pid)));
      if (sessions.every((_, i) => settled[i] || waiting[i])) break;
      await sleep(15);
    }
    await holder.query("commit");
    holding = false;

    const outcomes: CallOutcome[] = [];
    const first = await bounded(Promise.race(pending), left(), "neither call returned after the lock was released");
    outcomes[first.i] = first.o;
    await sessions[first.i]!.client.query(first.o.ok ? "commit" : "rollback");
    const secondIndex = 1 - first.i;
    const second = await bounded(pending[secondIndex]!, left(), "the second call stayed blocked after the first ended");
    outcomes[secondIndex] = second.o;
    await sessions[secondIndex]!.client.query(second.o.ok ? "commit" : "rollback");
    clean = true;
    return [outcomes[0] as CallOutcome, outcomes[1] as CallOutcome];
  } finally {
    if (holding) await holder.query("rollback").catch(() => undefined);
    holder.release();
    await Promise.all(sessions.map((x) => closeSession(x, clean)));
  }
}

// Lock order. A holder takes `holdSql` (one row lock) in an open transaction,
// and `call` starts on an operator session and is seen waiting on it. Returns
// the relations the waiting backend holds a RowShareLock or RowExclusiveLock
// on, read before the holder rolls back. The call is rolled back too.
export async function relationsHeldWhileWaiting(holdSql: string, call: OpCall): Promise<string[]> {
  const expect = await loadExpect();
  const holder = await pool.connect();
  const session = await pool.connect();
  try {
    await holder.query("begin");
    await holder.query(holdSql);
    await session.query("begin");
    await session.query("set local role authenticated");
    await session.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ role: "authenticated", sub: await getOperatorId() }),
    ]);
    const pid = Number((await session.query("select pg_backend_pid() as pid")).rows[0].pid);
    const sql = sqlOf(call);
    const pending = session.query(sql.text, sql.values).then(
      () => undefined,
      (err: unknown) => err,
    );
    let waiting = false;
    for (let i = 0; i < 200 && !waiting; i++) {
      const { rows } = await pool.query(
        "select 1 from pg_stat_activity where pid = $1 and wait_event_type = 'Lock'",
        [pid],
      );
      waiting = rows.length > 0;
      if (!waiting) await sleep(15);
    }
    expect(waiting, `${call.fn} was seen waiting`).toBe(true);
    const { rows } = await pool.query(
      `select distinct c.relname
       from pg_locks l join pg_class c on c.oid = l.relation
       where l.pid = $1 and l.locktype = 'relation' and l.granted
         and l.mode in ('RowShareLock', 'RowExclusiveLock')
       order by 1`,
      [pid],
    );
    await holder.query("rollback");
    expect(await pending, `${call.fn} finished after the holder rolled back`).toBeUndefined();
    return rows.map((r) => String(r.relname));
  } finally {
    await holder.query("rollback").catch(() => undefined);
    await session.query("rollback").catch(() => undefined);
    holder.release();
    session.release();
  }
}

// ---- Ledger invariants (read-only, catalog-wide) ----

// One fingerprint (row count and content hash) for every table in public,
// found through the catalog so a new table is covered without editing a suite.
// "A refusal changes nothing" compares two of these.
export async function tableFingerprints(): Promise<Record<string, string>> {
  const tables = await query<{ name: string }>(`
    select c.relname as name
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')
      and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
    order by 1`);
  const out: Record<string, string> = {};
  for (const t of tables) {
    const [row] = await query<{ n: number; h: string }>(
      `select count(*)::int as n, md5(coalesce(string_agg(t::text, '|' order by t::text), '')) as h
       from public."${t.name}" t`,
    );
    out[t.name] = `${row?.n}:${row?.h}`;
  }
  return out;
}

// The checks run against any querier, so a test can write one violating row
// inside a transaction it rolls back and see the check name it.
export interface Querier {
  query(text: string): Promise<{ rows: unknown[] }>;
}

// AC-0030 and the corrections spec's AC-0068 to AC-0078 for every raw product,
// lot, batch, finished lot, and sale line. Used lbs and finished-lot
// conservation count only batches that are not reversed; reversed batches are
// checked by AC-0072 and AC-0073. Void lots and void sales are excluded from
// the remaining-lbs equalities and checked for AC-0071 instead. AC-0079 joins
// when `includeAverage` is set.
export async function ledgerViolations(
  run: Querier,
  includeAverage = false,
): Promise<{ violation: string; subject: string }[]> {
  const { rows } = await run.query(`
    select 'AC-0030 qty_on_hand <> sum(remaining)' as violation, p.id::text as subject
    from products p
    left join inventory_balances b on b.product_id = p.id
    left join (select product_id, sum(remaining_lbs) s from lots group by product_id) l
           on l.product_id = p.id
    where p.kind = 'raw' and coalesce(b.qty_on_hand, 0) <> coalesce(l.s, 0)
    union all
    select 'AC-0070 remaining <> current weight - used - adjusted', l.id::text
    from lots l
    left join (select pbl.lot_id, sum(pbl.lbs_consumed) c
               from production_batch_lots pbl join production_batches b on b.id = pbl.batch_id
               where b.reversed_at is null group by pbl.lot_id) c
           on c.lot_id = l.id
    left join (select lot_id, sum(old_remaining_lbs - new_remaining_lbs) a
               from lot_adjustments group by lot_id) a
           on a.lot_id = l.id
    where l.voided_at is null
      and l.remaining_lbs <> l.current_weight_lbs - coalesce(c.c, 0) - coalesce(a.a, 0)
    union all
    select 'AC-0069 remaining > current weight - used', l.id::text
    from lots l
    left join (select pbl.lot_id, sum(pbl.lbs_consumed) c
               from production_batch_lots pbl join production_batches b on b.id = pbl.batch_id
               where b.reversed_at is null group by pbl.lot_id) c
           on c.lot_id = l.id
    where l.voided_at is null and l.remaining_lbs > l.current_weight_lbs - coalesce(c.c, 0)
    union all
    select 'AC-0068 remaining <> produced - sold', f.id::text
    from finished_goods f
    join production_batches fb on fb.id = f.batch_id and fb.reversed_at is null
    left join (select si.finished_goods_id, sum(si.lbs_sold) s
               from sale_items si join sales s on s.id = si.sale_id
               where s.voided_at is null
               group by si.finished_goods_id) s
           on s.finished_goods_id = f.id
    where f.lbs_remaining <> f.lbs_produced - coalesce(s.s, 0)
    union all
    select 'AC-0071 void lot has a consumption row', l.id::text
    from lots l
    where l.voided_at is not null
      and exists (select 1 from production_batch_lots pbl
                  join production_batches b on b.id = pbl.batch_id
                  where pbl.lot_id = l.id and b.reversed_at is null)
    union all
    select 'AC-0071 void lot has an adjustment row', l.id::text
    from lots l
    where l.voided_at is not null
      and exists (select 1 from lot_adjustments a where a.lot_id = l.id)
    union all
    select 'AC-0072 reversed batch finished lot has lbs', f.id::text
    from finished_goods f join production_batches b on b.id = f.batch_id
    where b.reversed_at is not null and f.lbs_remaining <> 0
    union all
    select 'AC-0073 reversed batch finished lot has a live sale line', si.id::text
    from sale_items si
    join sales s on s.id = si.sale_id
    join finished_goods f on f.id = si.finished_goods_id
    join production_batches b on b.id = f.batch_id
    where b.reversed_at is not null and s.voided_at is null
    union all
    select 'AC-0074 consumption lot cost <> lot current cost', pbl.id::text
    from production_batch_lots pbl join lots l on l.id = pbl.lot_id
    where pbl.lot_unit_cost <> l.current_unit_cost
    union all
    select 'AC-0075 finished lot cost <> batch cost', f.id::text
    from finished_goods f join production_batches b on b.id = f.batch_id
    where f.cost_per_lb <> b.cost_per_finished_lb
    union all
    select 'AC-0076 sale line cost <> finished lot cost', si.id::text
    from sale_items si join finished_goods f on f.id = si.finished_goods_id
    where si.cost_per_lb <> f.cost_per_lb
    union all
    select 'AC-0077 batch raw cost total <> sum of consumption', b.id::text
    from production_batches b
    left join (select batch_id, sum(lbs_consumed * lot_unit_cost) t
               from production_batch_lots group by batch_id) c on c.batch_id = b.id
    where b.raw_cost_total <> round(coalesce(c.t, 0), 4)
    union all
    select 'AC-0078 current cost or weight <> latest correction', l.id::text
    from lots l
    left join lateral (select rc.new_unit_cost, rc.new_weight_lbs
                       from receipt_corrections rc where rc.lot_id = l.id
                       order by rc.correction_seq desc limit 1) rc on true
    where l.current_unit_cost is distinct from coalesce(rc.new_unit_cost, l.unit_cost)
       or l.current_weight_lbs is distinct from coalesce(rc.new_weight_lbs, l.weight_lbs)
  `);
  const out = rows as { violation: string; subject: string }[];
  return includeAverage ? [...out, ...(await averageViolations(run))] : out;
}

export async function assertLedgerInvariants(): Promise<void> {
  const expect = await loadExpect();
  expect(await ledgerViolations(pool)).toEqual([]);
}

// AC-0028 and AC-0079: every raw product with lbs on hand carries its
// stock-on-hand average at current cost. The zero-stock-average spec's AC-0001:
// every raw product with none carries the average current cost of the lbs its
// last stock-lowering change took, or 0 with no such change. The averages are
// computed in SQL, never in TypeScript.
export async function averageViolations(run: Querier): Promise<{ violation: string; subject: string }[]> {
  const { rows } = await run.query(`
    select 'AC-0079 average <> stock-on-hand average' as violation, b.product_id::text as subject
    from inventory_balances b
    join (select product_id, sum(remaining_lbs) q, sum(remaining_lbs * current_unit_cost) v
          from lots group by product_id having sum(remaining_lbs) > 0) l
      on l.product_id = b.product_id
    where b.moving_avg_cost <> round(l.v / l.q, 4)
    union all
    select 'AC-0001 zero-stock average <> average the last change took', b.product_id::text
    from inventory_balances b
    join products p on p.id = b.product_id and p.kind = 'raw'
    left join (
      select t.product_id, round(sum(t.lbs * t.cost) / sum(t.lbs), 4) as avg
      from (select l.product_id, x.stock_seq, x.lbs, l.current_unit_cost as cost,
                   max(x.stock_seq) over (partition by l.product_id) as last_seq
            from (select pb.stock_seq, pbl.lot_id, pbl.lbs_consumed as lbs
                  from production_batch_lots pbl
                  join production_batches pb on pb.id = pbl.batch_id
                  where pb.reversed_at is null
                  union all
                  select a.stock_seq, a.lot_id, a.old_remaining_lbs - a.new_remaining_lbs
                  from lot_adjustments a
                  where a.new_remaining_lbs < a.old_remaining_lbs) x
            join lots l on l.id = x.lot_id) t
      where t.stock_seq = t.last_seq
      group by t.product_id
    ) z on z.product_id = b.product_id
    where b.qty_on_hand = 0 and b.moving_avg_cost <> coalesce(z.avg, 0)
  `);
  return rows as { violation: string; subject: string }[];
}

export async function assertAverageIsStockOnHand(): Promise<void> {
  const expect = await loadExpect();
  expect(await averageViolations(pool)).toEqual([]);
}

// ---- Raw read helpers (assertions only, never cost math) ----

export interface InventoryBalance {
  qty_on_hand: number;
  moving_avg_cost: number;
}

export async function getInventoryBalance(productId: string): Promise<InventoryBalance | null> {
  const { rows } = await pool.query(
    "select qty_on_hand, moving_avg_cost from inventory_balances where product_id = $1",
    [productId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    qty_on_hand: Number(row.qty_on_hand),
    moving_avg_cost: Number(row.moving_avg_cost),
  };
}

export async function sumRemainingLots(productId: string): Promise<number> {
  const { rows } = await pool.query(
    "select coalesce(sum(remaining_lbs), 0) as total from lots where product_id = $1",
    [productId],
  );
  return Number(rows[0].total);
}

export interface LotRow {
  id: string;
  unit_cost: number;
  weight_lbs: number;
  remaining_lbs: number;
  received_date: string;
}

export async function getLots(productId: string): Promise<LotRow[]> {
  const { rows } = await pool.query(
    "select id, unit_cost, weight_lbs, remaining_lbs, received_date from lots where product_id = $1 order by received_date, receipt_seq",
    [productId],
  );
  return rows.map((r) => ({
    id: r.id,
    unit_cost: Number(r.unit_cost),
    weight_lbs: Number(r.weight_lbs),
    remaining_lbs: Number(r.remaining_lbs),
    received_date: r.received_date instanceof Date ? r.received_date.toISOString().slice(0, 10) : String(r.received_date),
  }));
}

export interface FinishedGoodsRow {
  lbs_produced: number;
  lbs_remaining: number;
}

export async function getFinishedGoods(finishedProductId: string): Promise<FinishedGoodsRow[]> {
  const { rows } = await pool.query(
    "select lbs_produced, lbs_remaining from finished_goods where finished_product_id = $1",
    [finishedProductId],
  );
  return rows.map((r) => ({
    lbs_produced: Number(r.lbs_produced),
    lbs_remaining: Number(r.lbs_remaining),
  }));
}

// ---- The sales spec's "sale fixture" ----

export const VALLEY_ID = "55555555-5555-5555-5555-555555555555";

export interface SaleFixture {
  lotAId: string;
  lotBId: string;
  lotANumber: string;
  lotBNumber: string;
  batch1Id: string;
  batch2Id: string;
  saleId?: string;
}

async function numberOf(table: "lots" | "production_batches", id: string): Promise<string> {
  const col = table === "lots" ? "lot_number" : "batch_number";
  return String((await query(`select ${col} as n from public.${table} where id = $1`, [id]))[0]?.n);
}

// Lots A and B of RAW-TOM and batches 1 and 2 of 502 (4,620 and 770 finished
// lbs), through the operations. Options: a 3.29 list price on 502, and the
// 5,000-lb sale to Fulton Market Deli dated 2026-10-08 (number S-5000).
export async function saleFixture(opts: { listPrice?: boolean; sale?: boolean } = {}): Promise<SaleFixture> {
  await query("insert into vendors(id, name) values ($1, 'Valley Poultry')", [VALLEY_ID]);
  const run = async (call: OpCall): Promise<string> => {
    const outcome = await callAsOperator(call);
    if (!outcome.ok) throw new Error(`${call.fn}: ${outcome.error}`);
    return idOf(outcome);
  };
  const lotAId = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 5000, 1.68, "2026-10-01"));
  const lotBId = await run(receiveCall(RAW_TOM_ID, VALLEY_ID, 3000, 1.8, "2026-10-05"));
  const batch1Id = await run(produceCall(PROD_502_ID, 6000, null, "2026-10-06"));
  const batch2Id = await run(produceCall(PROD_502_ID, 1000, null, "2026-10-07"));
  if (opts.listPrice) {
    await run({ fn: "set_list_price", args: { p_product_id: PROD_502_ID, p_price_per_lb: 3.29 } });
  }
  let saleId: string | undefined;
  if (opts.sale) {
    saleId = await run({
      fn: "record_sale",
      args: {
        p_finished_product_id: PROD_502_ID,
        p_lbs: 5000,
        p_price_per_lb: 3.29,
        p_customer_id: CUSTOMER_ID,
        p_sale_date: "2026-10-08",
        p_sale_number: "S-5000",
      },
    });
  }
  return {
    lotAId,
    lotBId,
    lotANumber: await numberOf("lots", lotAId),
    lotBNumber: await numberOf("lots", lotBId),
    batch1Id,
    batch2Id,
    saleId,
  };
}

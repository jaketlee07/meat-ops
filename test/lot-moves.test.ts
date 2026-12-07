import type { SupabaseClient } from "@supabase/supabase-js";
import { Pool, type PoolClient } from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTypedClient, type TypedClient } from "../src/lib/supabase.js";
import {
  PROD_502_ID,
  RAW_TOM_ID,
  VENDOR_ID,
  adjustCall,
  assertAverageIsStockOnHand,
  assertLedgerInvariants,
  callAsClient,
  callAsNonOperator,
  callAsOperator,
  closePool,
  getOperatorId,
  idOf,
  inOperatorTransaction,
  insertLocation,
  moveCall,
  produceCall,
  query,
  raceCalls,
  receiveCall,
  resetTestData,
  reverseCall,
  saleFixture,
  sqlOf,
  tableFingerprints,
  voidReceiptCall,
  type OpCall,
  type SaleFixture,
} from "./db.js";
import { resolveStackEnv } from "./env.js";
import { signInNonOperator, signInOperator } from "./users.js";

// Lot locations T1: the place list, the record of moves, each lot's last
// recorded place, and move_lot. Locations are made up.

const env = resolveStackEnv();
const pool = new Pool({ connectionString: env.dbUrl });
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let operator: TypedClient;
let nonOperator: SupabaseClient;
let anon: SupabaseClient;
let service: SupabaseClient;

beforeAll(async () => {
  operator = await signInOperator();
  nonOperator = (await signInNonOperator()) as unknown as SupabaseClient;
  anon = createTypedClient(env.apiUrl, env.anonKey) as unknown as SupabaseClient;
  service = createTypedClient(env.apiUrl, env.serviceRoleKey) as unknown as SupabaseClient;
});
beforeEach(async () => {
  await resetTestData();
});
afterEach(async () => {
  await assertLedgerInvariants();
  await assertAverageIsStockOnHand();
});
afterAll(async () => {
  await pool.end();
  await closePool();
});

interface MoveRow {
  id: string;
  lot_id: string | null;
  finished_goods_id: string | null;
  from_location_id: string | null;
  to_location_id: string;
  moved_by: string | null;
  moved_at: string;
  move_seq: string;
}

// Ordered by the table's bigint move_seq: a bare `order by move_seq` would sort the text column of that name.
const movesOf = (stockId: string) =>
  query<MoveRow>(
    `select m.id, m.lot_id, m.finished_goods_id, m.from_location_id, m.to_location_id, m.moved_by,
            m.moved_at::text as moved_at, m.move_seq::text as move_seq
     from public.lot_moves m where m.lot_id = $1 or m.finished_goods_id = $1 order by m.move_seq`,
    [stockId],
  );

const moveCount = async () => Number((await query<{ n: string }>("select count(*) as n from public.lot_moves"))[0]!.n);

const finishedLotOf = async (batchId: string) =>
  String((await query<{ id: string }>("select id from public.finished_goods where batch_id = $1", [batchId]))[0]!.id);

const batchNumberOf = async (batchId: string) =>
  String(
    (await query<{ n: string }>("select batch_number as n from public.production_batches where id = $1", [batchId]))[0]!
      .n,
  );

const lotNumberOf = async (lotId: string) =>
  String((await query<{ n: string }>("select lot_number as n from public.lots where id = $1", [lotId]))[0]!.n);

interface PlanNode {
  "Relation Name"?: string;
  "Actual Rows"?: number;
  "Actual Loops"?: number;
  "Rows Removed by Filter"?: number;
  "Rows Removed by Index Recheck"?: number;
  Plans?: PlanNode[];
}

// The lot_moves rows a statement's plan reads, summed over every scan of the table and every loop.
// Counts rows, not time, so it does not depend on speed. The tables are analyzed first, so the plan
// is costed from the rows the test made, not from what an earlier test left. Sequential scans are
// off because a test's few hundred rows make a full scan the cheapest plan even when the index
// reaches each lot's moves. Postgres 17 reports a scan's rows per loop, rounded to a whole row, so
// the total is exact only when every loop reads the same number; a caller keeps one loop per scan.
async function movesRead(sql: string, params: unknown[] = []): Promise<number> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("analyze public.lot_moves, public.lots, public.finished_goods, public.locations");
    await client.query("set local enable_seqscan = off");
    const { rows } = await client.query(`explain (analyze, format json) ${sql}`, params);
    let read = 0;
    const walk = (node: PlanNode) => {
      if (node["Relation Name"] === "lot_moves") {
        const perLoop =
          (node["Actual Rows"] ?? 0) + (node["Rows Removed by Filter"] ?? 0) + (node["Rows Removed by Index Recheck"] ?? 0);
        read += perLoop * (node["Actual Loops"] ?? 0);
      }
      for (const child of node.Plans ?? []) walk(child);
    };
    walk((rows[0] as { "QUERY PLAN": { Plan: PlanNode }[] })["QUERY PLAN"][0]!.Plan);
    return read;
  } finally {
    await client.query("rollback").catch(() => undefined);
    client.release();
  }
}

async function moveOk(call: OpCall): Promise<MoveRow> {
  const outcome = await callAsOperator(call);
  expect(outcome.ok, outcome.error).toBe(true);
  return outcome.rows![0] as unknown as MoveRow;
}

// The text after move_lot's prefix, as the app shows it.
const reason = (error: string | undefined) => (error ?? "").replace(/^move_lot: /, "");

describe("the place list", () => {
  it("AC-0001: a name is 1 to 40 characters with no white space at either end, unique ignoring letter case, and a rename keeps its id", async () => {
    const coolerId = await insertLocation("Cooler A");
    const client = await pool.connect();
    try {
      await client.query("begin");
      for (const [name, code] of [
        ["cooler a", "23505"],
        ["", "23514"],
        ["x".repeat(41), "23514"],
        [" Cooler B", "23514"],
        ["Cooler B ", "23514"],
        ["\tCooler B", "23514"],
        ["Cooler B\r", "23514"],
        ["Cooler B\n", "23514"],
      ] as const) {
        await client.query("savepoint s");
        const error = await client.query("insert into public.locations(name) values ($1)", [name]).then(
          () => undefined,
          (err: { code?: string }) => err,
        );
        expect(error?.code, `insert ${JSON.stringify(name)}`).toBe(code);
        await client.query("rollback to savepoint s");
      }
      await client.query("savepoint s");
      await client.query("insert into public.locations(name) values ($1)", ["y".repeat(40)]);
      await client.query("rollback to savepoint s");
    } finally {
      await client.query("rollback").catch(() => undefined);
      client.release();
    }
    expect(await query("select id, name from public.locations")).toEqual([{ id: coolerId, name: "Cooler A" }]);

    await query("update public.locations set name = 'Cooler One' where id = $1", [coolerId]);
    expect(await query("select id, name from public.locations")).toEqual([{ id: coolerId, name: "Cooler One" }]);
  });
});

describe("the record of moves", () => {
  it("AC-0002: a row names exactly one lot, always has a destination, and never moves a lot to where it was", async () => {
    const fixture = await saleFixture({ sale: true });
    const finishedId = await finishedLotOf(fixture.batch2Id);
    const cooler = await insertLocation("Cooler A");
    const freezer = await insertLocation("Freezer");
    const client = await pool.connect();
    try {
      await client.query("begin");
      const cases: [string, unknown[], string][] = [
        ["both lots", [fixture.lotBId, finishedId, null, cooler], "23514"],
        ["neither lot", [null, null, null, cooler], "23514"],
        ["no destination", [fixture.lotBId, null, cooler, null], "23502"],
        ["from equals to", [fixture.lotBId, null, freezer, freezer], "23514"],
      ];
      for (const [name, values, code] of cases) {
        await client.query("savepoint s");
        const error = await client
          .query(
            `insert into public.lot_moves (lot_id, finished_goods_id, from_location_id, to_location_id)
             values ($1, $2, $3, $4)`,
            values,
          )
          .then(
            () => undefined,
            (err: { code?: string }) => err,
          );
        expect(error?.code, name).toBe(code);
        await client.query("rollback to savepoint s");
      }
      await client.query("savepoint s");
      await client.query(
        `insert into public.lot_moves (lot_id, to_location_id) values ($1, $2)`,
        [fixture.lotBId, cooler],
      );
      await client.query("rollback to savepoint s");
    } finally {
      await client.query("rollback").catch(() => undefined);
      client.release();
    }
    expect(await moveCount()).toBe(0);
  });
});

describe("access", () => {
  // Each grantee's privileges on one relation, with 'public' for the PUBLIC grantee.
  async function privileges(relation: string): Promise<Record<string, string[]>> {
    const rows = await query<{ grantee: string; privilege: string }>(
      `select coalesce(r.rolname, 'public') as grantee, a.privilege_type as privilege
       from pg_class c
       cross join lateral aclexplode(c.relacl) a
       left join pg_roles r on r.oid = a.grantee
       where c.oid = $1::regclass
       order by 1, 2`,
      [`public.${relation}`],
    );
    const out: Record<string, string[]> = {};
    for (const row of rows) (out[row.grantee] ??= []).push(row.privilege);
    return out;
  }

  const policiesOf = (table: string) =>
    query(
      `select policyname, cmd, roles::text, qual, with_check
       from pg_policies where schemaname = 'public' and tablename = $1 order by policyname`,
      [table],
    );

  it("AC-0003: row level security is on for locations and lot_moves", async () => {
    const rows = await query<{ relname: string; relrowsecurity: boolean }>(
      `select relname, relrowsecurity from pg_class
       where oid in ('public.locations'::regclass, 'public.lot_moves'::regclass) order by relname`,
    );
    expect(rows).toEqual([
      { relname: "locations", relrowsecurity: true },
      { relname: "lot_moves", relrowsecurity: true },
    ]);
  });

  it("AC-0004: locations grants insert, select, and update to authenticated and service_role only, with the vendors policies", async () => {
    const granted = await privileges("locations");
    expect(granted.authenticated).toEqual(["INSERT", "SELECT", "UPDATE"]);
    expect(granted.service_role).toEqual(["INSERT", "SELECT", "UPDATE"]);
    expect(granted.anon).toBeUndefined();
    expect(granted.public).toBeUndefined();
    const policies = await policiesOf("locations");
    expect(policies).toHaveLength(3);
    expect(policies).toEqual(await policiesOf("vendors"));
  });

  it("AC-0005: a non-operator's and anon's rename of one location is refused by access, not by the unique name", async () => {
    const shelf = await insertLocation("Shelf A");
    const rename = (c: SupabaseClient, name: string) => c.from("locations").update({ name }).eq("id", shelf).select("id, name");
    const outsider = await rename(nonOperator, "Shelf renamed by outsider");
    expect(outsider.error, "a non-operator's rename raises no error").toBeNull();
    expect(outsider.data, "a non-operator's rename changes no row").toEqual([]);
    const stranger = await rename(anon, "Shelf renamed by anon");
    expect(stranger.error?.code, "anon's rename is refused for lack of a grant").toBe("42501");
    expect(await query("select name from public.locations where id = $1", [shelf])).toEqual([{ name: "Shelf A" }]);
    // The same one-row rename as the operator goes through, so the refusals above come from access.
    const own = await rename(operator as unknown as SupabaseClient, "Shelf renamed");
    expect(own.error).toBeNull();
    expect(own.data).toEqual([{ id: shelf, name: "Shelf renamed" }]);
  });

  it("AC-0006: lot_moves grants select only, no sequence privilege, and the receipt_corrections read policy", async () => {
    const granted = await privileges("lot_moves");
    expect(granted.authenticated).toEqual(["SELECT"]);
    expect(granted.service_role).toEqual(["SELECT"]);
    expect(granted.anon).toBeUndefined();
    expect(granted.public).toBeUndefined();
    const [sequence] = await query<{ seq: string }>(
      "select pg_get_serial_sequence('public.lot_moves', 'move_seq') as seq",
    );
    for (const role of ["anon", "authenticated", "service_role"]) {
      const [row] = await query<{ any: boolean }>(
        `select has_sequence_privilege($1, $2, 'USAGE') or has_sequence_privilege($1, $2, 'SELECT')
             or has_sequence_privilege($1, $2, 'UPDATE') as any`,
        [role, sequence!.seq],
      );
      expect(row?.any, `${role} on the move_seq sequence`).toBe(false);
    }
    const policies = await policiesOf("lot_moves");
    expect(policies).toHaveLength(1);
    expect(policies).toEqual(await policiesOf("receipt_corrections"));
  });

  it("AC-0008: a non-operator reads no place or move, anon is refused, and the operator and service_role read both", async () => {
    const fixture = await saleFixture({ sale: true });
    await moveOk(moveCall("raw", fixture.lotBId, await insertLocation("Cooler A")));
    for (const relation of ["locations", "lot_moves", "v_lot_locations"]) {
      const denied = await anon.from(relation).select("*");
      expect(denied.error?.code, `anon ${relation}`).toBe("42501");
      const none = await nonOperator.from(relation).select("*");
      expect(none.error, `non-operator ${relation}`).toBeNull();
      expect(none.data, `non-operator ${relation}`).toEqual([]);
      for (const [role, client] of [
        ["operator", operator as unknown as SupabaseClient],
        ["service_role", service],
      ] as const) {
        const read = await client.from(relation).select("*");
        expect(read.error, `${role} ${relation}`).toBeNull();
        expect((read.data ?? []).length, `${role} ${relation}`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("AC-0009: move_lot runs as its owner with an empty search_path, and only authenticated may call it", async () => {
    const [fn] = await query<{ oid: string; prosecdef: boolean; proconfig: string[] }>(
      `select p.oid::text as oid, p.prosecdef, p.proconfig
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'move_lot'`,
    );
    expect(fn?.prosecdef).toBe(true);
    expect(fn?.proconfig).toEqual(['search_path=""']);
    const [grants] = await query<{ authenticated: boolean; anon: boolean; service: boolean; pub: boolean }>(
      `select has_function_privilege('authenticated', $1::oid, 'EXECUTE') as authenticated,
              has_function_privilege('anon', $1::oid, 'EXECUTE') as anon,
              has_function_privilege('service_role', $1::oid, 'EXECUTE') as service,
              exists (select 1 from pg_proc p cross join lateral aclexplode(p.proacl) a
                      where p.oid = $1::oid and a.grantee = 0) as pub`,
      [fn!.oid],
    );
    expect(grants).toEqual({ authenticated: true, anon: false, service: false, pub: false });
  });

  it("AC-0023: v_lot_locations runs as the caller and grants select to authenticated and service_role only", async () => {
    const [view] = await query<{ reloptions: string[] }>(
      "select reloptions from pg_class where oid = 'public.v_lot_locations'::regclass",
    );
    expect(view?.reloptions).toEqual(["security_invoker=true"]);
    const granted = await privileges("v_lot_locations");
    expect(granted.authenticated).toEqual(["SELECT"]);
    expect(granted.service_role).toEqual(["SELECT"]);
    expect(granted.anon).toBeUndefined();
    expect(granted.public).toBeUndefined();
  });
});

describe("move_lot", () => {
  let fixture: SaleFixture;
  let finishedId: string;
  let cooler: string;
  let freezer: string;

  beforeEach(async () => {
    fixture = await saleFixture({ sale: true });
    finishedId = await finishedLotOf(fixture.batch2Id);
    cooler = await insertLocation("Cooler A");
    freezer = await insertLocation("Freezer");
  });

  it("AC-0010: a move records its lot, from, to, mover, and time, and the next move starts from there", async () => {
    const [before] = await query<{ t: string }>("select clock_timestamp()::text as t");
    const outcome = await callAsClient(operator, moveCall("raw", fixture.lotBId, cooler));
    const [after] = await query<{ t: string }>("select clock_timestamp()::text as t");
    expect(outcome.ok, outcome.error).toBe(true);
    const [first] = await movesOf(fixture.lotBId);
    expect(first).toMatchObject({
      lot_id: fixture.lotBId,
      finished_goods_id: null,
      from_location_id: null,
      to_location_id: cooler,
      moved_by: await getOperatorId(),
    });
    expect(outcome.rows?.[0]?.id).toBe(first!.id);
    const [inRange] = await query<{ ok: boolean }>(
      "select $1::timestamptz <= $2::timestamptz and $2::timestamptz <= $3::timestamptz as ok",
      [before!.t, first!.moved_at, after!.t],
    );
    expect(inRange?.ok, "moved_at lies between the reads around the call").toBe(true);

    expect((await callAsClient(operator, moveCall("raw", fixture.lotBId, freezer))).ok).toBe(true);
    const [, second] = await movesOf(fixture.lotBId);
    expect(second).toMatchObject({ from_location_id: cooler, to_location_id: freezer });

    expect((await callAsClient(operator, moveCall("finished", finishedId, cooler))).ok).toBe(true);
    const [finished] = await movesOf(finishedId);
    expect(finished).toMatchObject({
      lot_id: null,
      finished_goods_id: finishedId,
      from_location_id: null,
      to_location_id: cooler,
      moved_by: await getOperatorId(),
    });
  });

  it("AC-0011: every move stays readable, in order, as it was written", async () => {
    const operatorId = await getOperatorId();
    await moveOk(moveCall("raw", fixture.lotBId, cooler));
    const afterFirst = await movesOf(fixture.lotBId);
    await moveOk(moveCall("raw", fixture.lotBId, freezer));
    const afterSecond = await movesOf(fixture.lotBId);
    await moveOk(moveCall("raw", fixture.lotBId, cooler));
    const moves = await movesOf(fixture.lotBId);
    expect(moves.map((m) => [m.from_location_id, m.to_location_id, m.moved_by])).toEqual([
      [null, cooler, operatorId],
      [cooler, freezer, operatorId],
      [freezer, cooler, operatorId],
    ]);
    expect(moves.slice(0, 1)).toEqual(afterFirst);
    expect(moves.slice(0, 2)).toEqual(afterSecond);
    expect(moves.every((m) => m.moved_at.length > 0)).toBe(true);
    expect(new Set(moves.map((m) => m.move_seq)).size).toBe(3);
  });

  it("AC-0012: moves change no lbs, no cost, and no other table", async () => {
    const withoutMoves = async () => {
      const prints = await tableFingerprints();
      delete prints.lot_moves;
      return prints;
    };
    const before = await withoutMoves();
    await moveOk(moveCall("raw", fixture.lotBId, cooler));
    await moveOk(moveCall("finished", finishedId, freezer));
    expect(await withoutMoves()).toEqual(before);
    expect(await moveCount()).toBe(2);
  });

  it("AC-0013: each refusal writes nothing and reads exactly its text", async () => {
    const lotB = await lotNumberOf(fixture.lotBId);
    const lotA = await lotNumberOf(fixture.lotAId);
    const batch1 = await batchNumberOf(fixture.batch1Id);
    const batch2 = await batchNumberOf(fixture.batch2Id);
    const finished1 = await finishedLotOf(fixture.batch1Id);
    const missing = "00000000-0000-0000-0000-00000000abcd";
    const voided = idOf(await callAsOperator(receiveCall(RAW_TOM_ID, VENDOR_ID, 100, 1.9, "2026-10-09")));
    expect((await callAsOperator(voidReceiptCall(voided))).ok).toBe(true);
    const voidedNumber = await lotNumberOf(voided);
    await moveOk(moveCall("raw", fixture.lotBId, freezer));

    const cases: [OpCall, string][] = [
      [moveCall("lot", fixture.lotBId, cooler), "Invalid kind, use raw or finished"],
      [moveCall(null, fixture.lotBId, cooler), "Invalid kind, use raw or finished"],
      [moveCall("raw", fixture.lotBId, null), "Choose a location"],
      [moveCall("raw", fixture.lotBId, missing), "That location doesn't exist"],
      [moveCall("raw", missing, cooler), `Lot ${missing} not found`],
      [moveCall("finished", missing, cooler), `Finished lot ${missing} not found`],
      [moveCall("raw", fixture.lotBId, freezer), `Lot ${lotB} is already recorded at Freezer`],
      [moveCall("raw", voided, cooler), `Lot ${voidedNumber} is void`],
      [moveCall("raw", fixture.lotAId, cooler), `Lot ${lotA} has no lbs left`],
      [moveCall("finished", finished1, cooler), `Batch ${batch1} has no lbs left`],
    ];
    await moveOk(moveCall("finished", finishedId, freezer));
    cases.push([moveCall("finished", finishedId, freezer), `Batch ${batch2} is already recorded at Freezer`]);

    for (const [call, text] of cases) {
      const before = await tableFingerprints();
      const outcome = await callAsOperator(call);
      expect(outcome.ok, JSON.stringify(call.args)).toBe(false);
      expect(outcome.error).toMatch(/^move_lot: /);
      expect(reason(outcome.error), JSON.stringify(call.args)).toBe(text);
      expect(await tableFingerprints()).toEqual(before);
    }

    expect((await callAsOperator(reverseCall(fixture.batch2Id))).ok).toBe(true);
    const reversed = await callAsOperator(moveCall("finished", finishedId, cooler));
    expect(reason(reversed.error)).toBe(`Batch ${batch2} is reversed`);
  });

  it("AC-0013: when more than one refusal applies, the first in the list is raised", async () => {
    const lotB = await lotNumberOf(fixture.lotBId);
    const missing = "00000000-0000-0000-0000-00000000abcd";
    const voided = idOf(await callAsOperator(receiveCall(RAW_TOM_ID, VENDOR_ID, 100, 1.9, "2026-10-09")));
    expect((await callAsOperator(voidReceiptCall(voided))).ok).toBe(true);
    const voidedNumber = await lotNumberOf(voided);
    await moveOk(moveCall("raw", fixture.lotBId, cooler));
    expect((await callAsOperator(adjustCall(fixture.lotBId, 0))).ok).toBe(true);

    const cases: [OpCall, string][] = [
      // the kind before no location
      [moveCall("lot", fixture.lotBId, null), "Invalid kind, use raw or finished"],
      // no location before a lot that does not exist
      [moveCall("raw", missing, null), "Choose a location"],
      // an unknown location before a lot that does not exist
      [moveCall("raw", missing, missing), "That location doesn't exist"],
      // void before no lbs left (a void lot holds 0 lbs)
      [moveCall("raw", voided, cooler), `Lot ${voidedNumber} is void`],
      // no lbs left before already recorded there
      [moveCall("raw", fixture.lotBId, cooler), `Lot ${lotB} has no lbs left`],
    ];
    for (const [call, text] of cases) {
      const outcome = await callAsOperator(call);
      expect(reason(outcome.error), JSON.stringify(call.args)).toBe(text);
    }

    const batch2 = await batchNumberOf(fixture.batch2Id);
    await moveOk(moveCall("finished", finishedId, freezer));
    expect((await callAsOperator(reverseCall(fixture.batch2Id))).ok).toBe(true);
    // reversed before no lbs left and before already recorded there
    const outcome = await callAsOperator(moveCall("finished", finishedId, freezer));
    expect(reason(outcome.error)).toBe(`Batch ${batch2} is reversed`);
  });

  it("AC-0014: the caller check comes before the arguments", async () => {
    for (const call of [moveCall("raw", fixture.lotBId, cooler), moveCall("raw", fixture.lotBId, null)]) {
      const before = await tableFingerprints();
      const outcome = await callAsNonOperator(call);
      expect(outcome.ok).toBe(false);
      expect(outcome.code, JSON.stringify(call.args)).toBe("42501");
      expect(await tableFingerprints()).toEqual(before);
    }
  });

  // The move's backend, seen waiting behind `holdSql`, holds row-level relation
  // locks on these relations only (corrections AC-0039 and AC-0055).
  async function relationsHeldWhileWaiting(holdSql: string, call: OpCall): Promise<string[]> {
    const holder: PoolClient = await pool.connect();
    const session: PoolClient = await pool.connect();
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

  it("AC-0015: a raw move takes the raw product's stock row before any other row", async () => {
    const held = await relationsHeldWhileWaiting(
      `select 1 from public.inventory_balances where product_id = '${RAW_TOM_ID}' for update`,
      moveCall("raw", fixture.lotBId, cooler),
    );
    expect(held).toContain("inventory_balances");
    expect(held.filter((r) => !r.startsWith("inventory_balances"))).toEqual([]);
  });

  it("AC-0016: a finished move takes the finished product's products row before any other row", async () => {
    const held = await relationsHeldWhileWaiting(
      `select 1 from public.products where id = '${PROD_502_ID}' for no key update`,
      moveCall("finished", finishedId, cooler),
    );
    expect(held).toContain("products");
    expect(held.filter((r) => !r.startsWith("products"))).toEqual([]);
  });

  it("AC-0017: a raw move queued behind an adjustment to 0 lbs reads the lot after it", async () => {
    const lotB = await lotNumberOf(fixture.lotBId);
    const [adjusted, moved] = await raceCalls(adjustCall(fixture.lotBId, 0), moveCall("raw", fixture.lotBId, cooler));
    expect(adjusted.ok, adjusted.error).toBe(true);
    expect(moved.waitedOn, "the move waited").toBeDefined();
    expect(moved.ok).toBe(false);
    expect(reason(moved.error)).toBe(`Lot ${lotB} has no lbs left`);
    expect(await moveCount()).toBe(0);
  });

  it("AC-0018: a finished move queued behind a reversal reads the batch after it", async () => {
    const batch2 = await batchNumberOf(fixture.batch2Id);
    const [reversed, moved] = await raceCalls(reverseCall(fixture.batch2Id), moveCall("finished", finishedId, cooler));
    expect(reversed.ok, reversed.error).toBe(true);
    expect(moved.waitedOn, "the move waited").toBeDefined();
    expect(moved.ok).toBe(false);
    expect(reason(moved.error)).toBe(`Batch ${batch2} is reversed`);
    expect(await moveCount()).toBe(0);
  });

  it("AC-0019: a move queued behind another move of the same lot starts from where the first left it", async () => {
    const [first, second] = await raceCalls(
      moveCall("raw", fixture.lotBId, cooler),
      moveCall("raw", fixture.lotBId, freezer),
    );
    expect(first.ok, first.error).toBe(true);
    expect(second.waitedOn, "the second move waited").toBeDefined();
    expect(second.ok, second.error).toBe(true);
    const moves = await movesOf(fixture.lotBId);
    expect(moves.map((m) => [m.from_location_id, m.to_location_id])).toEqual([
      [null, cooler],
      [cooler, freezer],
    ]);
  });

  it("AC-0020: v_lot_locations holds each moved lot's latest move, and a rename shows the new name", async () => {
    await moveOk(moveCall("raw", fixture.lotBId, cooler));
    await moveOk(moveCall("raw", fixture.lotBId, freezer));
    await moveOk(moveCall("finished", finishedId, cooler));
    const latest = () =>
      query(
        `select distinct on (coalesce(m.lot_id, m.finished_goods_id))
                case when m.lot_id is not null then 'raw' else 'finished' end as kind,
                coalesce(m.lot_id, m.finished_goods_id) as stock_id,
                m.to_location_id as location_id, l.name as location
         from public.lot_moves m join public.locations l on l.id = m.to_location_id
         order by coalesce(m.lot_id, m.finished_goods_id), m.move_seq desc`,
      );
    const view = () =>
      query("select kind, stock_id, location_id, location from public.v_lot_locations order by kind, stock_id");
    const sorted = async () =>
      (await latest()).sort((a, b) => `${a.kind}${a.stock_id}`.localeCompare(`${b.kind}${b.stock_id}`));
    expect(await view()).toEqual(await sorted());
    expect(await view()).toEqual(
      [
        { kind: "finished", stock_id: finishedId, location_id: cooler, location: "Cooler A" },
        { kind: "raw", stock_id: fixture.lotBId, location_id: freezer, location: "Freezer" },
      ],
    );
    await query("update public.locations set name = 'Cooler One' where id = $1", [cooler]);
    expect(await view()).toEqual(await sorted());
    expect((await view()).find((r) => r.kind === "finished")?.location).toBe("Cooler One");
    expect(await query("select 1 from public.v_lot_locations where stock_id = $1", [fixture.lotAId])).toEqual([]);
  });

  it("AC-0020: moves in one transaction share one moved_at, and for a lot and a finished lot the latest move and the next move's start follow move_seq", async () => {
    const shelf = await insertLocation("Shelf C");
    const path = [cooler, freezer, shelf, cooler, freezer];
    const stock: [kind: string, id: string][] = [
      ["raw", fixture.lotBId],
      ["finished", finishedId],
    ];
    // now() is per transaction, so the ten moves made here share one moved_at.
    await inOperatorTransaction(async (call) => {
      for (const to of path) {
        for (const [kind, id] of stock) {
          const moved = await call(moveCall(kind, id, to));
          expect(moved.ok, moved.error).toBe(true);
        }
      }
    });
    for (const [kind, id] of stock) {
      const moves = await movesOf(id);
      expect(new Set(moves.map((move) => move.moved_at)).size, `${kind}: the five moves share one moved_at`).toBe(1);
      expect(moves.map((move) => move.to_location_id), kind).toEqual(path);
      expect(moves.map((move) => move.from_location_id), kind).toEqual([null, cooler, freezer, shelf, cooler]);
      expect(
        await query("select location_id from public.v_lot_locations where kind = $1 and stock_id = $2", [kind, id]),
        kind,
      ).toEqual([{ location_id: freezer }]);
      await moveOk(moveCall(kind, id, shelf));
      expect((await movesOf(id)).at(-1), kind).toMatchObject({ from_location_id: freezer, to_location_id: shelf });
    }
  });

  // A guard on the reads AC-0045 times, which counts rows instead: AC-0045 itself is the timed run
  // recorded in the ledger.
  it("guard for AC-0045's reads: Stock by lot's reads and a one-lot location lookup read only the moves of the lots they look up", async () => {
    // Stock that holds lbs, one lot of each kind so each lookup runs once: lot B and batch 2's
    // finished lot, moved twice each.
    for (const to of [cooler, freezer]) {
      await moveOk(moveCall("raw", fixture.lotBId, to));
      await moveOk(moveCall("finished", finishedId, to));
    }
    // History no read should touch, made after those moves as newer moves pile up on a lot that
    // sits. Of each kind: ten raw lots, each moved three times and then counted to 0 lbs; five
    // batches whose finished lots are each moved three times and then reversed. A pick that walks
    // every move newest first, or reads every move of a kind, reads at least 15 of these before
    // it reaches a live lot's moves.
    for (let i = 0; i < 5; i++) {
      const produced = await callAsOperator(produceCall(PROD_502_ID, 10, null, "2026-10-08"));
      expect(produced.ok, produced.error).toBe(true);
      const batch = idOf(produced);
      const finished = await finishedLotOf(batch);
      for (const to of [cooler, freezer, cooler]) await moveOk(moveCall("finished", finished, to));
      const reversed = await callAsOperator(reverseCall(batch));
      expect(reversed.ok, reversed.error).toBe(true);
    }
    for (let i = 0; i < 10; i++) {
      const received = await callAsOperator(receiveCall(RAW_TOM_ID, VENDOR_ID, 10, 1.5));
      expect(received.ok, received.error).toBe(true);
      const lot = idOf(received);
      for (const to of [cooler, freezer, cooler]) await moveOk(moveCall("raw", lot, to));
      const counted = await callAsOperator(adjustCall(lot, 0));
      expect(counted.ok, counted.error).toBe(true);
    }
    const [counts] = await query<{ live: number; raw: number; finished: number }>(
      `select count(*) filter (where m.lot_id in (select stock_id from public.v_stock_lots where kind = 'raw')
                                or m.finished_goods_id in (select stock_id from public.v_stock_lots where kind = 'finished'))::int as live,
              count(*) filter (where m.lot_id is not null
                                 and m.lot_id not in (select stock_id from public.v_stock_lots where kind = 'raw'))::int as raw,
              count(*) filter (where m.finished_goods_id is not null
                                 and m.finished_goods_id not in (select stock_id from public.v_stock_lots where kind = 'finished'))::int as finished
       from public.lot_moves m`,
    );
    expect(counts, "moves of lots that hold lbs, and of each kind's lots with none").toEqual({ live: 4, raw: 30, finished: 15 });
    expect(await movesRead("select * from public.v_stock_lots"), "v_stock_lots").toBeLessThanOrEqual(counts!.live);
    expect(await movesRead("select * from public.v_location_stock"), "v_location_stock").toBeLessThanOrEqual(counts!.live);
    const lookup = "select location_id from public.v_lot_locations where kind = $1 and stock_id = $2";
    expect(await movesRead(lookup, ["raw", fixture.lotBId]), "lot B's lookup").toBeLessThanOrEqual(2);
    expect(await movesRead(lookup, ["finished", finishedId]), "the finished lot's lookup").toBeLessThanOrEqual(2);
  });
});

import type { SupabaseClient } from "@supabase/supabase-js";
import { Pool } from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  PROD_502_ID,
  RAW_CHK_ID,
  RAW_TOM_ID,
  VENDOR_ID,
  assertAverageIsStockOnHand,
  assertLedgerInvariants,
  callAsNonOperator,
  callAsOperator,
  closePool,
  getOperatorId,
  idOf,
  insertLocation,
  produceCall,
  query,
  receiveCall,
  relationsHeldWhileWaiting,
  resetTestData,
  saleFixture,
  seedInvoiceFixture,
  sqlOf,
  tableFingerprints,
  type CallOutcome,
  type OpCall,
} from "./db.js";
import { resolveStackEnv } from "./env.js";
import { signInOperator } from "./users.js";

// Lot location at entry T1: receive_lot, produce_batch, and confirm_import_draft
// each take an optional location and, given one, write the new lot's first
// move. Every location name is made up.

const env = resolveStackEnv();
const pool = new Pool({ connectionString: env.dbUrl });

const MISSING = "00000000-0000-0000-0000-00000000abcd";

let operator: SupabaseClient;
let operatorId: string;
let cooler: string;

beforeAll(async () => {
  operator = (await signInOperator()) as unknown as SupabaseClient;
  operatorId = await getOperatorId();
});
beforeEach(async () => {
  await resetTestData();
  cooler = await insertLocation("Cooler A");
});
afterEach(async () => {
  await assertLedgerInvariants();
  await assertAverageIsStockOnHand();
});
afterAll(async () => {
  await pool.end();
  await closePool();
});

// ---- Calls and reads ----

const receive = (location?: string | null) => receiveCall(RAW_TOM_ID, VENDOR_ID, 500, 1.68, "2026-10-01", location);
const produce = (location?: string | null) => produceCall(PROD_502_ID, 400, null, "2026-10-06", location);

const withArgs = (call: OpCall, args: OpCall["args"]): OpCall => ({ fn: call.fn, args: { ...call.args, ...args } });

async function ok(call: OpCall): Promise<CallOutcome> {
  const outcome = await callAsOperator(call);
  expect(outcome.ok, `${call.fn}: ${outcome.error}`).toBe(true);
  return outcome;
}

// 1,000 lbs of RAW-TOM on hand, received 2026-10-01, so a batch of 502 can draw from it.
const stockRawTom = () => ok(withArgs(receiveCall(RAW_TOM_ID, VENDOR_ID, 1000, 1.68, "2026-10-01"), { p_lot_number: "L-4000" }));

const DRAFT_LINES = [
  { words: "TKY DRUMS 40#", product_id: RAW_TOM_ID, vendor_id: VENDOR_ID, weight_lbs: "5000", unit_cost: "1.68", received_date: "2026-10-01", unsure: [] },
  { words: "CHX THIGH", product_id: RAW_CHK_ID, vendor_id: VENDOR_ID, weight_lbs: "800", unit_cost: "2.1", received_date: "2026-10-01", unsure: [] },
  { words: "TKY DRUMS 40#", product_id: RAW_TOM_ID, vendor_id: VENDOR_ID, weight_lbs: "3000", unit_cost: "1.8", received_date: "2026-10-05", unsure: [] },
];

interface Draft {
  id: string;
  lineIds: string[];
}

// A pending three-line draft, made through create_import_draft. Call seedInvoiceFixture first.
async function makeDraft(): Promise<Draft> {
  const created = await ok({
    fn: "create_import_draft",
    args: {
      p_source: "text",
      p_capture_text: "5000 lbs RAW-TOM, 800 lbs RAW-CHK, 3000 lbs RAW-TOM",
      p_captured_on: "2026-10-09",
      p_model: "claude-opus-5-5",
      p_lines: JSON.stringify(DRAFT_LINES),
    },
  });
  const id = idOf(created);
  const lines = await query<{ id: string }>(
    "select id from public.import_draft_lines where import_draft_id = $1 order by line_no",
    [id],
  );
  return { id, lineIds: lines.map((l) => String(l.id)) };
}

// The draft's lines as the review sends them, by line number (1-based).
const given = (draft: Draft, lineNos: number[]) =>
  lineNos.map((n) => {
    const line = DRAFT_LINES[n - 1]!;
    return {
      line_id: draft.lineIds[n - 1],
      product_id: line.product_id,
      vendor_id: line.vendor_id,
      weight_lbs: line.weight_lbs,
      unit_cost: line.unit_cost,
      received_date: line.received_date,
    };
  });

// Lines 1 and 3 ticked, line 2 not.
const confirm = (draft: Draft, location?: string | null, lines: unknown = given(draft, [1, 3])): OpCall => {
  const call: OpCall = { fn: "confirm_import_draft", args: { p_draft_id: draft.id, p_lines: JSON.stringify(lines) } };
  if (location !== undefined) call.args.p_location_id = location;
  return call;
};

interface Move {
  lot_id: string | null;
  finished_goods_id: string | null;
  from_location_id: string | null;
  to_location_id: string;
  moved_by: string | null;
  // moved_at equals the lot's created_at, or for a finished lot its batch's.
  at_entry: boolean;
}

const moves = () =>
  query<Move>(
    `select m.lot_id, m.finished_goods_id, m.from_location_id, m.to_location_id, m.moved_by,
            m.moved_at = coalesce(l.created_at, b.created_at) as at_entry
     from public.lot_moves m
     left join public.lots l on l.id = m.lot_id
     left join public.finished_goods f on f.id = m.finished_goods_id
     left join public.production_batches b on b.id = f.batch_id
     order by m.lot_id, m.finished_goods_id`,
  );

// One order for a list of moves, so two lists compare whatever order they were built in.
const key = (m: Move) => JSON.stringify([m.lot_id, m.finished_goods_id]);
const inOrder = (list: Move[]) => [...list].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));

const firstMove = (stock: { lot_id?: string; finished_goods_id?: string }, location = cooler): Move => ({
  lot_id: stock.lot_id ?? null,
  finished_goods_id: stock.finished_goods_id ?? null,
  from_location_id: null,
  to_location_id: location,
  moved_by: operatorId,
  at_entry: true,
});

const finishedLotOf = async (batchId: string) =>
  String((await query<{ id: string }>("select id from public.finished_goods where batch_id = $1", [batchId]))[0]!.id);

const savedLotsOf = async (draftId: string) =>
  (
    await query<{ lot_id: string }>(
      "select lot_id from public.import_draft_lines where import_draft_id = $1 and lot_id is not null order by line_no",
      [draftId],
    )
  ).map((r) => String(r.lot_id));

// ---- The operations ----

describe("the first move", () => {
  it("AC-0001: an operator's receive_lot given Cooler A returns its new lot and writes that lot's first move", async () => {
    const outcome = await ok(receive(cooler));
    const lotId = idOf(outcome);
    expect(await query("select product_id, weight_lbs::float8 as lbs from public.lots where id = $1", [lotId])).toEqual([
      { product_id: RAW_TOM_ID, lbs: 500 },
    ]);
    expect(await moves()).toEqual([firstMove({ lot_id: lotId })]);
  });

  it("AC-0002: an operator's produce_batch given Cooler A writes the first move of the batch's finished lot", async () => {
    await stockRawTom();
    const batchId = idOf(await ok(produce(cooler)));
    expect(await moves()).toEqual([firstMove({ finished_goods_id: await finishedLotOf(batchId) })]);
  });

  it("AC-0003: confirm_import_draft given Cooler A writes the first move of each lot it saves, and none for the unticked line", async () => {
    await seedInvoiceFixture();
    const draft = await makeDraft();
    const outcome = await ok(confirm(draft, cooler));
    const saved = await savedLotsOf(draft.id);
    expect(saved).toHaveLength(2);
    expect(outcome.rows?.map((r) => String(r.id)).sort()).toEqual([...saved].sort());
    expect(inOrder(await moves())).toEqual(inOrder(saved.map((lot_id) => firstMove({ lot_id }))));
  });

  it.each([
    ["left out", undefined],
    ["null", null],
  ] as const)("AC-0005: each operation with the location %s writes no lot_moves row", async (_how, location) => {
    await seedInvoiceFixture();
    await ok(receive(location));
    await ok(produce(location));
    await ok(confirm(await makeDraft(), location));
    expect(await moves()).toEqual([]);
  });
});

// Every public table but lot_moves, each row as JSON without the columns
// AC-0004 leaves out: id, every timestamptz column, every column filled from a
// sequence (an identity column or a nextval default), the names in `generated`,
// and every foreign key column except those to vendors, products, and
// customers, whose ids the fixture fixes.
async function rowsWithoutGenerated(generated: string[]): Promise<Record<string, unknown>> {
  const tables = await query<{ name: string; left_out: string[] }>(
    `select c.relname as name,
            coalesce(array_agg(a.attname::text order by a.attnum) filter (where
              a.attname = 'id'
              or a.atttypid = 'timestamptz'::regtype
              or a.attidentity <> ''
              or coalesce(pg_get_expr(d.adbin, d.adrelid), '') like 'nextval(%'
              or a.attname = any ($1::text[])
              or exists (
                select 1 from pg_constraint f
                where f.conrelid = c.oid and f.contype = 'f' and a.attnum = any (f.conkey)
                  and f.confrelid not in ('public.vendors'::regclass, 'public.products'::regclass,
                                          'public.customers'::regclass))), '{}') as left_out
     from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
     join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
     left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
     where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relname <> 'lot_moves'
       and not exists (select 1 from pg_depend e where e.objid = c.oid and e.deptype = 'e')
     group by c.relname
     order by 1`,
    [generated],
  );
  const out: Record<string, unknown> = {};
  for (const t of tables) {
    const [row] = await query<{ rows: unknown }>(
      `select coalesce(jsonb_agg(r order by r::text), '[]'::jsonb) as rows
       from (select to_jsonb(t) - $1::text[] as r from public."${t.name}" t) x`,
      [t.left_out],
    );
    out[t.name] = row!.rows;
  }
  return out;
}

describe("a location changes no other row", () => {
  // Each case: the fixture, the call given a location (or none), and the
  // generated columns its rows carry beyond the catalog's.
  const cases: [string, () => Promise<Draft | null>, (fixture: Draft | null, location: string | null) => OpCall, string[]][] = [
    ["receive_lot", async () => null, (_f, location) => withArgs(receive(location), { p_lot_number: "L-4001" }), []],
    [
      "produce_batch",
      async () => {
        await stockRawTom();
        return null;
      },
      (_f, location) => withArgs(produce(location), { p_batch_number: "B-4001" }),
      [],
    ],
    [
      "confirm_import_draft",
      async () => {
        await seedInvoiceFixture();
        return makeDraft();
      },
      (draft, location) => confirm(draft!, location),
      ["lot_number"],
    ],
  ];

  it.each(cases)("AC-0004: %s given Cooler A leaves every other table as the same call with no location", async (_name, fixture, call, generated) => {
    await ok(call(await fixture(), null));
    expect(await moves()).toEqual([]);
    const blank = await rowsWithoutGenerated(generated);

    await resetTestData();
    cooler = await insertLocation("Cooler A");
    await ok(call(await fixture(), cooler));
    expect((await moves()).length).toBeGreaterThan(0);
    expect(await rowsWithoutGenerated(generated)).toEqual(blank);
  });
});

describe("an app build from before this change", () => {
  const rpc = async (fn: string, args: Record<string, unknown>) => {
    const { data, error } = await operator.rpc(fn, args);
    expect(error, `${fn}: ${error?.message}`).toBeNull();
    return data as Record<string, unknown> | Record<string, unknown>[];
  };

  it("AC-0006: receive_lot with exactly the base's arguments saves the lot it was sent", async () => {
    const lot = await rpc("receive_lot", {
      p_product_id: RAW_TOM_ID,
      p_vendor_id: VENDOR_ID,
      p_weight_lbs: 500,
      p_unit_cost: 1.68,
      p_received: "2026-10-01",
      p_lot_number: "L-4002",
      p_notes: "dock 2",
    });
    expect(lot).toMatchObject({
      product_id: RAW_TOM_ID,
      vendor_id: VENDOR_ID,
      weight_lbs: 500,
      unit_cost: 1.68,
      received_date: "2026-10-01",
      lot_number: "L-4002",
      notes: "dock 2",
    });
    expect(await moves()).toEqual([]);
  });

  it("AC-0006: produce_batch with exactly the base's arguments saves the batch it was sent", async () => {
    await stockRawTom();
    const batch = await rpc("produce_batch", {
      p_finished_product_id: PROD_502_ID,
      p_raw_lbs_in: 400,
      p_finished_lbs_out: 300,
      p_production_date: "2026-10-06",
      p_batch_number: "B-4002",
      p_notes: "line 1",
      p_crew_size: 3,
      p_crew_hours: 2.5,
    });
    expect(batch).toMatchObject({
      finished_product_id: PROD_502_ID,
      raw_lbs_in: 400,
      finished_lbs_out: 300,
      production_date: "2026-10-06",
      batch_number: "B-4002",
      crew_size: 3,
      crew_hours: 2.5,
    });
    expect(await moves()).toEqual([]);
  });

  it("AC-0006: confirm_import_draft with exactly the base's arguments saves one lot for each line sent", async () => {
    await seedInvoiceFixture();
    const draft = await makeDraft();
    const lots = (await rpc("confirm_import_draft", {
      p_draft_id: draft.id,
      p_lines: given(draft, [1, 3]),
    })) as Record<string, unknown>[];
    expect(lots.map((l) => [l.product_id, l.vendor_id, l.weight_lbs, l.unit_cost, l.received_date])).toEqual([
      [RAW_TOM_ID, VENDOR_ID, 5000, 1.68, "2026-10-01"],
      [RAW_TOM_ID, VENDOR_ID, 3000, 1.8, "2026-10-05"],
    ]);
    expect(await moves()).toEqual([]);
  });
});

// ---- The refusals ----

// The call is refused with exactly `text`, and every table is as it was.
async function refused(send: () => Promise<CallOutcome>, text: string): Promise<void> {
  const before = await tableFingerprints();
  const outcome = await send();
  expect(outcome.ok, text).toBe(false);
  expect(outcome.error).toBe(text);
  expect(await tableFingerprints()).toEqual(before);
}

describe("an unknown location", () => {
  it("AC-0007: each operation refuses a location that does not exist, and changes no row", async () => {
    await seedInvoiceFixture();
    await stockRawTom();
    const draft = await makeDraft();
    await refused(() => callAsOperator(receive(MISSING)), "receive_lot: That location doesn't exist");
    await refused(() => callAsOperator(produce(MISSING)), "produce_batch: That location doesn't exist");
    await refused(() => callAsOperator(confirm(draft, MISSING)), "confirm_import_draft: That location doesn't exist");
  });

  it("AC-0008: a signed-in non-operator is refused with 42501 first", async () => {
    await seedInvoiceFixture();
    await stockRawTom();
    const draft = await makeDraft();
    for (const call of [receive(MISSING), produce(MISSING), confirm(draft, MISSING)]) {
      const before = await tableFingerprints();
      const outcome = await callAsNonOperator(call);
      expect(outcome.ok, call.fn).toBe(false);
      expect(outcome.code, call.fn).toBe("42501");
      expect(await tableFingerprints()).toEqual(before);
    }
  });

  it("AC-0008: the last check before the first lock comes before the location", async () => {
    await seedInvoiceFixture();
    await stockRawTom();
    const draft = await makeDraft();
    await refused(
      () => callAsOperator(receiveCall(RAW_TOM_ID, MISSING, 500, 1.68, "2026-10-01", MISSING)),
      `receive_lot: invalid vendor ${MISSING}`,
    );
    const lines = given(draft, [1, 2]);
    lines[1]!.received_date = "2026-13-45";
    await refused(
      () => callAsOperator(confirm(draft, MISSING, lines)),
      "confirm_import_draft: line 2 received_date is not a valid date",
    );
    await query("update public.products set active = false where id = $1", [RAW_TOM_ID]);
    await refused(() => callAsOperator(produce(MISSING)), `produce_batch: raw input ${RAW_TOM_ID} is inactive`);
  });

  it("AC-0008: the location comes before every check after the first lock", async () => {
    await seedInvoiceFixture();
    await stockRawTom();
    await refused(
      () => callAsOperator(produceCall(PROD_502_ID, 5000, null, "2026-10-06", MISSING)),
      "produce_batch: That location doesn't exist",
    );
    const draft = await makeDraft();
    await refused(
      () => callAsOperator(confirm({ id: MISSING, lineIds: [] }, MISSING, given(draft, [1]))),
      "confirm_import_draft: That location doesn't exist",
    );
  });
});

// ---- The locks ----

type Hold = [sql: string, values?: unknown[]];

// Runs `call` as the operator while another session holds `holds` in one open
// transaction. The call's statement_timeout is short, so a wait on the holder
// fails it with SQLSTATE 57014 rather than hanging. A call that returns is
// committed before the holder rolls back. Each hold must lock exactly one row,
// since a hold that matches none would let any call pass.
async function callWhileHeld(holds: Hold[], call: OpCall): Promise<CallOutcome> {
  const holder = await pool.connect();
  const session = await pool.connect();
  try {
    await holder.query("begin");
    for (const [sql, values] of holds) {
      const { rowCount } = await holder.query(sql, values);
      expect(rowCount, sql).toBe(1);
    }
    await session.query("begin");
    await session.query("set local role authenticated");
    await session.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ role: "authenticated", sub: operatorId }),
    ]);
    await session.query("set local statement_timeout = '1500ms'");
    const sql = sqlOf(call);
    try {
      const { rows } = await session.query(sql.text, sql.values);
      await session.query("commit");
      return { ok: true, rows };
    } catch (err) {
      await session.query("rollback");
      return { ok: false, error: (err as Error).message, code: (err as { code?: string }).code };
    }
  } finally {
    await holder.query("rollback").catch(() => undefined);
    await session.query("rollback").catch(() => undefined);
    holder.release();
    session.release();
  }
}

const HOLD_BALANCE = `select 1 from public.inventory_balances where product_id = '${RAW_TOM_ID}' for update`;
const holdDraft = (draftId: string): Hold => ["select 1 from public.import_drafts where id = $1 for update", [draftId]];

describe("the lock order", () => {
  it("AC-0029: an unknown location is refused without waiting on the operation's first lock", async () => {
    await seedInvoiceFixture();
    await stockRawTom();
    const draft = await makeDraft();
    const outcomes = [
      await callWhileHeld([[HOLD_BALANCE]], receive(MISSING)),
      await callWhileHeld([[HOLD_BALANCE]], produce(MISSING)),
      await callWhileHeld([holdDraft(draft.id)], confirm(draft, MISSING)),
    ];
    expect(outcomes.map((o) => o.error)).toEqual([
      "receive_lot: That location doesn't exist",
      "produce_batch: That location doesn't exist",
      "confirm_import_draft: That location doesn't exist",
    ]);
  });

  it.each([
    ["receive_lot", () => receive(cooler)],
    ["produce_batch", () => produce(cooler)],
  ])("AC-0009: %s given a location takes the raw product's stock row before any other row", async (_name, call) => {
    await stockRawTom();
    const held = await relationsHeldWhileWaiting(HOLD_BALANCE, call());
    expect(held).toContain("inventory_balances");
    expect(held.filter((r) => !r.startsWith("inventory_balances"))).toEqual([]);
  });

  it("AC-0009: confirm_import_draft given a location takes the draft row before any other row", async () => {
    await seedInvoiceFixture();
    const draft = await makeDraft();
    const held = await relationsHeldWhileWaiting(
      `select 1 from public.import_drafts where id = '${draft.id}' for update`,
      confirm(draft, cooler),
    );
    expect(held).toContain("import_drafts");
    expect(held.filter((r) => !r.startsWith("import_drafts"))).toEqual([]);
  });

  it("AC-0010: a rename held open blocks no save given the renamed location", async () => {
    await seedInvoiceFixture();
    await stockRawTom();
    const draft = await makeDraft();
    const rename: Hold = ["update public.locations set name = 'Cooler B' where id = $1", [cooler]];
    const received = await callWhileHeld([rename], receive(cooler));
    const produced = await callWhileHeld([rename], produce(cooler));
    const confirmed = await callWhileHeld([rename], confirm(draft, cooler));
    for (const outcome of [received, produced, confirmed]) expect(outcome.ok, outcome.error).toBe(true);
    expect(inOrder(await moves())).toEqual(
      inOrder([
        firstMove({ lot_id: idOf(received) }),
        firstMove({ finished_goods_id: await finishedLotOf(idOf(produced)) }),
        ...(await savedLotsOf(draft.id)).map((lot_id) => firstMove({ lot_id })),
      ]),
    );
  });

  it("AC-0010: a held RAW-TOM lot row blocks no receipt of RAW-TOM given a location", async () => {
    const fixture = await saleFixture();
    const outcome = await callWhileHeld(
      [["select 1 from public.lots where id = $1 for update", [fixture.lotBId]]],
      receive(cooler),
    );
    expect(outcome.ok, outcome.error).toBe(true);
    expect(await moves()).toEqual([firstMove({ lot_id: idOf(outcome) })]);
  });

  it("AC-0010: a 502 finished lot held as a move holds it blocks no batch of 502 given a location", async () => {
    const fixture = await saleFixture();
    const outcome = await callWhileHeld(
      [
        ["select 1 from public.products where id = $1 for no key update", [PROD_502_ID]],
        ["select 1 from public.finished_goods where id = $1 for update", [await finishedLotOf(fixture.batch2Id)]],
      ],
      produce(cooler),
    );
    expect(outcome.ok, outcome.error).toBe(true);
    expect(await moves()).toEqual([firstMove({ finished_goods_id: await finishedLotOf(idOf(outcome)) })]);
  });
});

// ---- The catalog ----

describe("catalog", () => {
  it("AC-0011: public holds one function of each name, with the location last, SECURITY DEFINER with search_path empty", async () => {
    expect(
      await query(
        `select p.oid::regprocedure::text as signature, p.prosecdef, p.proconfig
         from pg_proc p
         where p.pronamespace = 'public'::regnamespace
           and p.proname in ('receive_lot', 'produce_batch', 'confirm_import_draft')
         order by 1`,
      ),
    ).toEqual([
      { signature: "confirm_import_draft(uuid,jsonb,uuid)", prosecdef: true, proconfig: ['search_path=""'] },
      {
        signature: "produce_batch(uuid,numeric,numeric,date,text,text,numeric,numeric,uuid)",
        prosecdef: true,
        proconfig: ['search_path=""'],
      },
      {
        signature: "receive_lot(uuid,uuid,numeric,numeric,date,text,text,uuid)",
        prosecdef: true,
        proconfig: ['search_path=""'],
      },
    ]);
  });

  it("AC-0030: only authenticated holds EXECUTE on the three functions", async () => {
    expect(
      await query(
        `select p.proname as name,
                has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated,
                has_function_privilege('anon', p.oid, 'EXECUTE') as anon,
                has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role,
                p.proacl is not null
                  and not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0) as public_none
         from pg_proc p
         where p.pronamespace = 'public'::regnamespace
           and p.proname in ('receive_lot', 'produce_batch', 'confirm_import_draft')
         order by 1`,
      ),
    ).toEqual(
      ["confirm_import_draft", "produce_batch", "receive_lot"].map((name) => ({
        name,
        authenticated: true,
        anon: false,
        service_role: false,
        public_none: true,
      })),
    );
  });
});

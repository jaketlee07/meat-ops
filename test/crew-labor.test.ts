import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTypedClient } from "../src/lib/supabase.js";
import {
  PROD_502_ID,
  RAW_TOM_ID,
  VENDOR_ID,
  assertLedgerInvariants,
  callAsNonOperator,
  callAsOperator,
  closePool,
  crewCall,
  query,
  receiveCall,
  resetTestData,
  setLaborRateCall,
  tableFingerprints,
  type Arg,
  type OpCall,
} from "./db.js";
import { resolveStackEnv } from "./env.js";
import { signInNonOperator, signInOperator } from "./users.js";

// Every rate, crew, and figure in this file is made up. The rate and the crews
// go through the operations; figures are read back as text, so nothing here is
// computed in JavaScript.

type Loose = SupabaseClient;
const env = resolveStackEnv();
let anon: Loose;
let service: Loose;
let nonOperator: Loose;
let operator: Loose;

beforeAll(async () => {
  anon = createTypedClient(env.apiUrl, env.anonKey) as unknown as Loose;
  service = createTypedClient(env.apiUrl, env.serviceRoleKey) as unknown as Loose;
  nonOperator = (await signInNonOperator()) as unknown as Loose;
  operator = (await signInOperator()) as unknown as Loose;
});
beforeEach(async () => {
  await resetTestData();
});
afterEach(async () => {
  await assertLedgerInvariants();
});
afterAll(async () => {
  await closePool();
});

async function succeed(call: OpCall): Promise<Record<string, unknown>> {
  const outcome = await callAsOperator(call);
  expect(outcome.ok, outcome.error).toBe(true);
  return outcome.rows?.[0] ?? {};
}

const storedRates = () => query("select id, rate_per_hour::text as rate from labor_rate order by 1");

// AC-0011's refused rates. NaN and Infinity go through pg as text, since JSON cannot carry them.
const REFUSED_RATES: [string, Arg][] = [
  ["null", null],
  ["NaN", "NaN"],
  ["Infinity", "Infinity"],
  ["-1", -1],
  ["0", 0],
  ["1,000", 1000],
  ["18.505", 18.505],
];

// AC-0008's refused crews, as [label, crew size, crew hours]; undefined leaves the argument out.
const REFUSED_CREWS: [string, Arg | undefined, Arg | undefined][] = [
  ["a crew size with no crew hours", 4, undefined],
  ["crew hours with no crew size", undefined, 7.7],
  ["crew size -1", -1, 7.7],
  ["crew size 0", 0, 7.7],
  ["crew size 2.5", 2.5, 7.7],
  ["crew size 1,000", 1000, 7.7],
  ["crew hours -1", 4, -1],
  ["crew hours 0", 4, 0],
  ["crew hours 1,000", 4, 1000],
  ["crew hours 7.555", 4, 7.555],
  ["crew hours NaN", 4, "NaN"],
];

describe("the labor rate", () => {
  it("AC-0010: set_labor_rate keeps one row holding the last rate set, and returns the row it stored", async () => {
    expect(await storedRates()).toEqual([]);
    expect(await succeed(setLaborRateCall(20))).toMatchObject({ id: true, rate_per_hour: "20.00" });
    expect(await storedRates()).toEqual([{ id: true, rate: "20.00" }]);
    expect(await succeed(setLaborRateCall(18.5))).toMatchObject({ id: true, rate_per_hour: "18.50" });
    expect(await storedRates()).toEqual([{ id: true, rate: "18.50" }]);
  });

  it("AC-0011: set_labor_rate refuses each rate below and changes nothing, and saves 0.01 and 999.99", async () => {
    await succeed(setLaborRateCall(20));
    for (const [label, rate] of REFUSED_RATES) {
      const before = await tableFingerprints();
      const outcome = await callAsOperator(setLaborRateCall(rate));
      expect(outcome.ok, label).toBe(false);
      expect(outcome.error, label).toMatch(/^set_labor_rate: invalid rate/);
      expect(await tableFingerprints(), label).toEqual(before);
    }
    await succeed(setLaborRateCall(0.01));
    expect(await storedRates()).toEqual([{ id: true, rate: "0.01" }]);
    await succeed(setLaborRateCall(999.99));
    expect(await storedRates()).toEqual([{ id: true, rate: "999.99" }]);
  });

  it("AC-0012: anon's read is refused, a non-operator reads no row, and an operator and service_role read the rate", async () => {
    await succeed(setLaborRateCall(20));
    const refused = await anon.from("labor_rate").select("*");
    expect(refused.error?.code).toBe("42501");
    const none = await nonOperator.from("labor_rate").select("*");
    expect(none.error).toBeNull();
    expect(none.data).toEqual([]);
    for (const [role, client] of [["operator", operator], ["service_role", service]] as const) {
      const res = await client.from("labor_rate").select("id, rate_per_hour");
      expect(res.error, role).toBeNull();
      expect(res.data, role).toEqual([{ id: true, rate_per_hour: 20 }]);
    }
  });

  it("AC-0013: the catalog grants SELECT only on labor_rate, and EXECUTE on set_labor_rate to authenticated alone of the API roles", async () => {
    const tableGrants = await query<{ grantee: string; privilege: string }>(
      `select case when a.grantee = 0 then 'public' else pg_get_userbyid(a.grantee) end as grantee,
              a.privilege_type as privilege
       from pg_class c cross join lateral aclexplode(c.relacl) a
       where c.oid = 'public.labor_rate'::regclass
       order by 1, 2`,
    );
    const onTable = (who: string) => tableGrants.filter((g) => g.grantee === who).map((g) => g.privilege);
    expect(onTable("anon")).toEqual([]);
    expect(onTable("public")).toEqual([]);
    expect(onTable("authenticated")).toEqual(["SELECT"]);
    expect(onTable("service_role")).toEqual(["SELECT"]);

    const fnGrants = await query<{ grantee: string; privilege: string }>(
      `select case when a.grantee = 0 then 'public' else pg_get_userbyid(a.grantee) end as grantee,
              a.privilege_type as privilege
       from pg_proc p cross join lateral aclexplode(p.proacl) a
       where p.oid = 'public.set_labor_rate(numeric)'::regprocedure
       order by 1, 2`,
    );
    const onFunction = (who: string) => fnGrants.filter((g) => g.grantee === who).map((g) => g.privilege);
    expect(onFunction("anon")).toEqual([]);
    expect(onFunction("public")).toEqual([]);
    expect(onFunction("service_role")).toEqual([]);
    expect(onFunction("authenticated")).toEqual(["EXECUTE"]);
  });

  it("AC-0014: a non-operator's call fails with 42501 for every rate, anon and service_role are refused, and nothing changes", async () => {
    await succeed(setLaborRateCall(20));
    for (const [label, rate] of [["20.00", 20] as [string, Arg], ...REFUSED_RATES]) {
      const before = await tableFingerprints();
      const outcome = await callAsNonOperator(setLaborRateCall(rate));
      expect(outcome.ok, label).toBe(false);
      expect(outcome.code, label).toBe("42501");
      expect(await tableFingerprints(), label).toEqual(before);
    }
    for (const [role, client] of [["anon", anon], ["service_role", service]] as const) {
      const before = await tableFingerprints();
      const res = await client.rpc("set_labor_rate", { p_rate: 25 });
      expect(res.error?.code, role).toBe("42501");
      expect(await tableFingerprints(), role).toEqual(before);
    }
  });
});

describe("a crew on produce_batch", () => {
  beforeEach(async () => {
    await succeed(receiveCall(RAW_TOM_ID, VENDOR_ID, 5000, 1.68));
  });

  it("AC-0008: produce_batch refuses each crew below and changes nothing, and accepts a crew of 999 for 999.99 hours", async () => {
    await succeed(setLaborRateCall(20));
    for (const [label, size, hours] of REFUSED_CREWS) {
      const before = await tableFingerprints();
      const outcome = await callAsOperator(crewCall(PROD_502_ID, 2000, size, hours));
      expect(outcome.ok, label).toBe(false);
      expect(outcome.error, label).toMatch(/^produce_batch: invalid crew/);
      expect(await tableFingerprints(), label).toEqual(before);
    }
    const batch = await succeed(crewCall(PROD_502_ID, 2000, 999, 999.99));
    const [stored] = await query(
      `select crew_size, crew_hours::text, labor_rate_per_hour::text, labor_per_finished_lb::text,
              cost_per_finished_lb::text
       from production_batches where id = $1`,
      [batch.id],
    );
    expect(stored).toEqual({
      crew_size: 999,
      crew_hours: "999.99",
      labor_rate_per_hour: "20.00",
      labor_per_finished_lb: "12973.8962",
      cost_per_finished_lb: "12976.5280",
    });
  });

  it("AC-0034: a non-operator's produce_batch with a crew fails with 42501 for every crew, and nothing changes", async () => {
    await succeed(setLaborRateCall(20));
    for (const [label, size, hours] of [["a crew of 4 for 7.7 hours", 4, 7.7], ...REFUSED_CREWS] as [
      string,
      Arg | undefined,
      Arg | undefined,
    ][]) {
      const before = await tableFingerprints();
      const outcome = await callAsNonOperator(crewCall(PROD_502_ID, 2000, size, hours));
      expect(outcome.ok, label).toBe(false);
      expect(outcome.code, label).toBe("42501");
      expect(await tableFingerprints(), label).toEqual(before);
    }
  });
});

describe("catalog", () => {
  it("AC-0033: set_labor_rate and the nine-argument produce_batch are SECURITY DEFINER with search_path empty", async () => {
    const rows = await query(
      `select p.oid::regprocedure::text as signature, p.prosecdef, p.proconfig
       from pg_proc p
       where p.oid in ('public.set_labor_rate(numeric)'::regprocedure,
                       'public.produce_batch(uuid, numeric, numeric, date, text, text, numeric, numeric, uuid)'::regprocedure)
       order by 1`,
    );
    expect(rows).toEqual([
      {
        signature: "produce_batch(uuid,numeric,numeric,date,text,text,numeric,numeric,uuid)",
        prosecdef: true,
        proconfig: ['search_path=""'],
      },
      { signature: "set_labor_rate(numeric)", prosecdef: true, proconfig: ['search_path=""'] },
    ]);
  });
});

import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "vitest";
import { readSaleInvoice } from "../src/lib/sale-invoice.js";
import { createTypedClient, type TypedClient } from "../src/lib/supabase.js";
import {
  assertLedgerInvariants,
  callAsOperator,
  closePool,
  CUSTOMER_ID,
  idOf,
  PROD_502_ID,
  produceCall,
  query,
  RAW_TOM_ID,
  receiveCall,
  resetTestData,
  VENDOR_ID,
  voidSaleCall,
  type Arg,
  type OpCall,
} from "./db.js";
import { resolveStackEnv } from "./env.js";
import { signInNonOperator, signInOperator } from "./users.js";

// Every name, address, phone number, price, and figure in this file is made up.
// Sales go through the operations only. Figures are compared in SQL, never
// through JavaScript arithmetic.

type Loose = SupabaseClient;

// A record AC-0003's rules accept. AC-0004's operator insert and AC-0044's
// refused inserts all send this same record.
const VALID_DETAILS = {
  business_name: "Prairie Smokehouse",
  address: "1200 Test Road\nSpringfield, IL 62701",
  phone: "555-0142",
};

const VIEW_COLUMNS = [
  "sale_id",
  "sale_number",
  "sale_date",
  "customer",
  "product_code",
  "product",
  "lbs_sold",
  "price_per_lb",
  "total",
  "payment_terms_days",
  "due_date",
  "voided_at",
];

let anon: Loose;
let nonOperator: Loose;
let operator: Loose;

async function run(call: OpCall): Promise<string> {
  const outcome = await callAsOperator(call);
  if (!outcome.ok) throw new Error(`${call.fn}: ${outcome.error}`);
  return idOf(outcome);
}

// 1,000 lbs of RAW-TOM, then a batch of 502 from all of it (770 finished lbs).
async function stockFinished(): Promise<void> {
  await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 1000, 1.68, "2026-06-01"));
  await run(produceCall(PROD_502_ID, 1000, null, "2026-06-02"));
}

function sale(lbs: Arg, price: Arg, date: string, customerId: string | null): OpCall {
  return {
    fn: "record_sale",
    args: {
      p_finished_product_id: PROD_502_ID,
      p_lbs: lbs,
      p_price_per_lb: price,
      p_customer_id: customerId,
      p_sale_date: date,
    },
  };
}

async function detailsRows(): Promise<Record<string, unknown>[]> {
  return query(`select to_jsonb(b) as r from public.business_details b`).then((rows) => rows.map((x) => x.r));
}

async function customerTerms(): Promise<number> {
  const [row] = await query<{ d: number }>(`select payment_terms_days as d from public.customers where id = $1`, [
    CUSTOMER_ID,
  ]);
  return row!.d;
}

beforeAll(async () => {
  const env = resolveStackEnv();
  anon = createTypedClient(env.apiUrl, env.anonKey) as unknown as Loose;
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

it("AC-0001: a customer saved without payment terms has terms of 0 days", async () => {
  const res = await operator.from("customers").insert({ name: "Lakeside Grocer" }).select("payment_terms_days").single();
  expect(res.error).toBeNull();
  expect(res.data).toEqual({ payment_terms_days: 0 });
});

it("AC-0002: an operator's update of customer terms to 0, 30, or 365 succeeds, and to -1, 366, 30.5, or null is refused", async () => {
  for (const days of [0, 30, 365]) {
    const res = await operator.from("customers").update({ payment_terms_days: days }).eq("id", CUSTOMER_ID);
    expect(res.error, `update to ${days}`).toBeNull();
    expect(await customerTerms(), `stored ${days}`).toBe(days);
  }
  for (const days of [-1, 366, 30.5, null]) {
    const res = await operator.from("customers").update({ payment_terms_days: days }).eq("id", CUSTOMER_ID);
    expect(res.error, `update to ${days}`).not.toBeNull();
    expect(await customerTerms(), `after refused ${days}`).toBe(365);
  }
});

it("AC-0003: the database refuses a business_details record whose name, address, or phone is null or only white space", async () => {
  await query(`delete from public.business_details`);
  for (const field of ["business_name", "address", "phone"] as const) {
    for (const bad of [null, "", " ", "\t", "\n", " \t\r\n "]) {
      const record = { ...VALID_DETAILS, [field]: bad };
      await expect(
        query(`insert into public.business_details (business_name, address, phone) values ($1, $2, $3)`, [
          record.business_name,
          record.address,
          record.phone,
        ]),
        `${field} = ${JSON.stringify(bad)}`,
      ).rejects.toMatchObject({ code: bad === null ? "23502" : "23514" });
    }
  }
  expect(await detailsRows()).toEqual([]);
});

it("AC-0004: while no record exists an operator's insert of a valid one succeeds, and while one exists a second is refused", async () => {
  await query(`delete from public.business_details`);
  const first = await operator.from("business_details").insert(VALID_DETAILS);
  expect(first.error).toBeNull();
  expect(await detailsRows()).toEqual([{ id: true, ...VALID_DETAILS }]);

  // A second record conflicts on the key; one sent with any key but true fails the key's check.
  const second = await operator.from("business_details").insert({ ...VALID_DETAILS, phone: "555-0143" });
  expect(second.error?.code).toBe("23505");
  const falseKey = await operator.from("business_details").insert({ id: false, ...VALID_DETAILS, phone: "555-0143" });
  expect(falseKey.error?.code).toBe("23514");
  await expect(
    query(`insert into public.business_details (business_name, address, phone) values ('A', 'B', 'C')`),
  ).rejects.toMatchObject({ code: "23505" });
  await expect(
    query(`insert into public.business_details (id, business_name, address, phone) values (false, 'A', 'B', 'C')`),
  ).rejects.toMatchObject({ code: "23514" });
  expect(await detailsRows()).toEqual([{ id: true, ...VALID_DETAILS }]);
});

it("AC-0044: while no record exists, an insert by anon or by a signed-in non-operator leaves the table empty", async () => {
  // An empty table, a record the column checks accept, and no row asked back:
  // only the grants and the insert policy can refuse these inserts.
  await query(`delete from public.business_details`);
  for (const [role, client] of [
    ["anon", anon],
    ["non-operator", nonOperator],
  ] as const) {
    const res = await client.from("business_details").insert(VALID_DETAILS);
    expect(res.error, `${role} insert`).not.toBeNull();
    expect(await detailsRows(), `${role} left the table empty`).toEqual([]);
  }
});

it("AC-0045: while a record exists, an update by anon or by a signed-in non-operator leaves it as it was", async () => {
  const before = await detailsRows();
  expect(before).toHaveLength(1);
  for (const [role, client] of [
    ["anon", anon],
    ["non-operator", nonOperator],
  ] as const) {
    await client.from("business_details").update({ phone: "555-0199" }).eq("id", true);
    expect(await detailsRows(), `${role} left the record as it was`).toEqual(before);
  }
});

it("AC-0010: the sales with an invoice row are exactly the sales with a customer, voided or not, one row each", async () => {
  await stockFinished();
  const open = await run(sale(10, 3, "2026-06-03", CUSTOMER_ID));
  const voided = await run(sale(20, 3, "2026-06-03", CUSTOMER_ID));
  await run(voidSaleCall(voided));
  await run(sale(30, 3, "2026-06-03", null));

  const rows = await query<{ sale_id: string }>(`select sale_id from public.v_sale_invoice order by sale_id`);
  expect(rows.map((r) => r.sale_id)).toEqual([open, voided].sort());
});

it("AC-0010 and AC-0015: a sale drawn from two finished lots has one invoice row, its lbs and total summed over its lines", async () => {
  // Two batches of 385 finished lbs each; 500.125 lbs draws 385 from the first and 115.125 from the second.
  await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 1000, 1.68, "2026-06-01"));
  await run(produceCall(PROD_502_ID, 500, null, "2026-06-02"));
  await run(produceCall(PROD_502_ID, 500, null, "2026-06-03"));
  const id = await run(sale(500.125, 2.69, "2026-12-06", CUSTOMER_ID));
  const [lines] = await query<{ n: number }>(`select count(*)::int as n from public.sale_items where sale_id = $1`, [id]);
  expect(lines!.n).toBe(2);
  const rows = await query<{ lbs: string; total: string; sums: boolean }>(
    `select v.lbs_sold::text as lbs, v.total::text as total,
            v.lbs_sold = (select sum(lbs_sold) from public.sale_items where sale_id = v.sale_id)
            and v.total = (select sum(lbs_sold * price_per_lb) from public.sale_items where sale_id = v.sale_id) as sums
     from public.v_sale_invoice v where v.sale_id = $1`,
    [id],
  );
  expect(rows).toEqual([{ lbs: "500.125", total: "1345.3362500", sums: true }]);
});

it("AC-0011: an invoice row holds exactly the invoice columns", async () => {
  const columns = await query<{ name: string }>(
    `select column_name as name from information_schema.columns
     where table_schema = 'public' and table_name = 'v_sale_invoice' order by ordinal_position`,
  );
  expect(columns.map((c) => c.name)).toEqual(VIEW_COLUMNS);
});

it("AC-0012: the invoice view runs as the caller", async () => {
  const [row] = await query<{ options: string[] | null }>(
    `select reloptions as options from pg_class where oid = 'public.v_sale_invoice'::regclass`,
  );
  expect(row!.options).toEqual(["security_invoker=true"]);
});

it("AC-0013: the only privileges on the invoice view, beside its owner's, are select for authenticated and for service_role", async () => {
  const rows = await query<{ grantee: string; privilege: string }>(
    `select case when a.grantee = 0 then 'public' else pg_get_userbyid(a.grantee) end as grantee,
            a.privilege_type as privilege
     from pg_class c cross join lateral aclexplode(c.relacl) a
     where c.oid = 'public.v_sale_invoice'::regclass and a.grantee <> c.relowner
     order by 1, 2`,
  );
  expect(rows).toEqual([
    { grantee: "authenticated", privilege: "SELECT" },
    { grantee: "service_role", privilege: "SELECT" },
  ]);
});

it("AC-0015: a row's total is its lbs times its price, unrounded: 500.125 lbs at $2.69 is 1345.33625", async () => {
  await stockFinished();
  const id = await run(sale(500.125, 2.69, "2026-12-06", CUSTOMER_ID));
  const [row] = await query<{ total: string; exact: boolean; product_of_columns: boolean }>(
    `select total::text as total, total = 1345.33625 as exact, total = lbs_sold * price_per_lb as product_of_columns
     from public.v_sale_invoice where sale_id = $1`,
    [id],
  );
  expect(row).toEqual({ total: "1345.3362500", exact: true, product_of_columns: true });
});

it("AC-0016: a row's due date is its sale date plus its customer's terms: 2026-12-06 on 30 days is due 2027-01-05", async () => {
  await stockFinished();
  expect(await customerTerms()).toBe(30);
  const id = await run(sale(10, 3, "2026-12-06", CUSTOMER_ID));
  const [row] = await query<{ due: string; terms: number }>(
    `select due_date::text as due, payment_terms_days as terms from public.v_sale_invoice where sale_id = $1`,
    [id],
  );
  expect(row).toEqual({ due: "2027-01-05", terms: 30 });
});

// ---- The invoice read (plan T3) ----

it("invoice read: a sale with a customer returns its invoice and the business details", async () => {
  await stockFinished();
  const id = await run(sale(500.125, 2.69, "2026-12-06", CUSTOMER_ID));
  const [number] = await query<{ n: string }>(`select sale_number as n from public.sales where id = $1`, [id]);
  const result = await readSaleInvoice(operator as unknown as TypedClient, id);
  expect(result).toEqual({
    kind: "invoice",
    invoice: {
      saleId: id,
      saleNumber: number!.n,
      saleDate: "2026-12-06",
      customer: "Fulton Market Deli",
      productCode: "502",
      product: "Smoked Turkey Drums Tom",
      lbsSold: 500.125,
      pricePerLb: 2.69,
      total: 1345.33625,
      paymentTermsDays: 30,
      dueDate: "2027-01-05",
      voidedAt: null,
    },
    business: {
      businessName: "Prairie Smokehouse",
      address: "1200 Test Road\nSpringfield, IL 62701",
      phone: "555-0142",
    },
  });
});

it("invoice read: a sale with no customer, an unknown id, and a malformed id each return no invoice", async () => {
  await stockFinished();
  const cash = await run(sale(10, 3, "2026-06-03", null));
  const client = operator as unknown as TypedClient;
  for (const id of [cash, "00000000-0000-4000-8000-000000000000", "not-a-sale"]) {
    expect(await readSaleInvoice(client, id), id).toEqual({ kind: "no-invoice" });
  }
});

it("invoice read: with no business details record, a sale with a customer returns no business details", async () => {
  await stockFinished();
  const id = await run(sale(10, 3, "2026-06-03", CUSTOMER_ID));
  await query(`delete from public.business_details`);
  expect(await readSaleInvoice(operator as unknown as TypedClient, id)).toEqual({ kind: "no-business-details" });
});

it("invoice read: a refused read of the invoice view, and then of the business details, throws", async () => {
  await stockFinished();
  const id = await run(sale(10, 3, "2026-06-03", CUSTOMER_ID));
  const client = operator as unknown as TypedClient;
  for (const relation of ["v_sale_invoice", "business_details"]) {
    await expect(readSaleInvoice(client, id), `${relation} granted`).resolves.toMatchObject({ kind: "invoice" });
    await query(`revoke select on public.${relation} from authenticated`);
    try {
      await expect(readSaleInvoice(client, id), `${relation} revoked`).rejects.toThrow(/failed: /);
    } finally {
      await query(`grant select on public.${relation} to authenticated`);
    }
  }
});

import type { Database } from "./database.types.js";
import { isUuid } from "./invoices";
import { required } from "./sales";
import type { TypedClient } from "./supabase.js";

// The invoice page's read. Like sales.ts, it throws on a refused or failed read and
// returns numbers as the database delivered them; the view works out every figure.

type InvoiceRow = Database["public"]["Views"]["v_sale_invoice"]["Row"];

export interface SaleInvoice {
  saleId: string;
  saleNumber: string;
  saleDate: string;
  customer: string;
  productCode: string;
  product: string;
  lbsSold: number;
  pricePerLb: number;
  total: number;
  paymentTermsDays: number;
  dueDate: string;
  voidedAt: string | null;
}

export interface BusinessDetails {
  businessName: string;
  address: string;
  phone: string;
}

export type SaleInvoiceRead =
  | { kind: "no-invoice" }
  | { kind: "no-business-details" }
  | { kind: "invoice"; invoice: SaleInvoice; business: BusinessDetails };

const INVOICE_COLUMNS =
  "sale_id, sale_number, sale_date, customer, product_code, product, lbs_sold, price_per_lb, total, payment_terms_days, due_date, voided_at";

const WHAT = "readSaleInvoice";

function saleInvoice(row: InvoiceRow): SaleInvoice {
  return {
    saleId: required(row.sale_id, WHAT),
    saleNumber: required(row.sale_number, WHAT),
    saleDate: required(row.sale_date, WHAT),
    customer: required(row.customer, WHAT),
    productCode: required(row.product_code, WHAT),
    product: required(row.product, WHAT),
    lbsSold: required(row.lbs_sold, WHAT),
    pricePerLb: required(row.price_per_lb, WHAT),
    total: required(row.total, WHAT),
    paymentTermsDays: required(row.payment_terms_days, WHAT),
    dueDate: required(row.due_date, WHAT),
    voidedAt: row.voided_at,
  };
}

// One sale's invoice. An id that is not a UUID would make the Data API fail, so it
// is no invoice without a read. The business details are read only for a sale that
// has an invoice, so an address with no invoice says so whether or not they are set.
export async function readSaleInvoice(client: TypedClient, saleId: string): Promise<SaleInvoiceRead> {
  if (!isUuid(saleId)) return { kind: "no-invoice" };

  const sale = await client.from("v_sale_invoice").select(INVOICE_COLUMNS).eq("sale_id", saleId).maybeSingle();
  if (sale.error) throw new Error(`${WHAT} failed: ${sale.error.message}`);
  if (!sale.data) return { kind: "no-invoice" };

  const details = await client.from("business_details").select("business_name, address, phone").maybeSingle();
  if (details.error) throw new Error(`${WHAT} failed: ${details.error.message}`);
  if (!details.data) return { kind: "no-business-details" };

  return {
    kind: "invoice",
    invoice: saleInvoice(sale.data),
    business: {
      businessName: details.data.business_name,
      address: details.data.address,
      phone: details.data.phone,
    },
  };
}

import type { ListSearch } from "../../lib/list-search";
import type { FinishedPrice, ProductStock, RecentReceipts as Receipts } from "../../lib/receiving";
import { Facts } from "../facts";
import { NO_FINISHED, priceView, showAverage, showOnHand, showPrice, stockView } from "../stock-view";
import { RecentReceipts } from "./recent-receipts";

// The chosen product's stock card (stock and the current suggested price of each
// finished product made from it) and its recent receipts, as the database holds them
// now. Two sections, stacked in #product-region, which the page's layout places beside the form and its result from desk up. The page renders this again after a save or a void, so it is where a
// change in the ledger shows up.
export function ProductRegion({
  stock,
  prices,
  recent,
  search,
  productCode,
}: {
  stock: ProductStock;
  prices: FinishedPrice[];
  recent: Receipts;
  search: ListSearch;
  productCode: string;
}) {
  const view = stockView(stock);
  return (
    <>
      <section aria-labelledby="stock-heading" className="rounded-card border border-card-border bg-surface p-3.5 desk:p-4">
        {/* The two columns start at 39rem of the card's own width. The card's content is 40.875rem wide at 1280 px with 16 px text, measured in the browser; the threshold sits 1.875rem under it, so a 17 px scrollbar (1.06rem) keeps two columns. A fixed screen width gave a column too narrow for a tile at a larger text size. */}
        <div className="@container">
          <div className="space-y-3 @min-[39rem]:grid @min-[39rem]:grid-cols-2 @min-[39rem]:gap-x-6 @min-[39rem]:gap-y-3 @min-[39rem]:space-y-0">
            <h2 id="stock-heading" className="text-lg font-bold @min-[39rem]:col-span-2">
              Stock and prices
            </h2>
            <div className="@min-[39rem]:col-start-1 @min-[39rem]:row-span-2 @min-[39rem]:row-start-2 @min-[39rem]:self-start">
              <Facts look="tiles" rows={[["On hand", showOnHand(view)], ["Average cost", showAverage(view)]]} />
            </div>
            <h3 className="text-base font-bold @min-[39rem]:col-start-2 @min-[39rem]:row-start-2">Suggested price per lb</h3>
            {prices.length === 0 ? (
              <p className="@min-[39rem]:col-start-2 @min-[39rem]:row-start-3">{NO_FINISHED}</p>
            ) : (
              <div className="@min-[39rem]:col-start-2 @min-[39rem]:row-start-3">
                <Facts
                  look="quiet"
                  rows={prices.map((row) => [`${row.code} ${row.description}`, showPrice(priceView(row, stock))])}
                />
              </div>
            )}
          </div>
        </div>
      </section>
      <RecentReceipts {...recent} search={search} productCode={productCode} />
    </>
  );
}

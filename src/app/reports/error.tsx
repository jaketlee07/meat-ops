"use client";

import { PageError } from "../page-error";

// Shown when the report fails to load. Without it the root error view, which is Today's, would answer.
export default function ReportsError({ retry }: { error: Error; retry: () => void }) {
  return <PageError heading="Reports" retry={retry} />;
}

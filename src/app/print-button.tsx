"use client";

// Opens the browser's print dialog, where the owner prints the invoice or the
// report or saves it as a PDF. It is left out of the printout itself.
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="w-full rounded-control bg-primary px-4 text-base font-bold text-on-primary desk:w-auto print:hidden"
    >
      Print or save as PDF
    </button>
  );
}

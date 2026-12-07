import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  // No title here: each page's shell renders its own <title>, which React hoists into the head.
  icons: { apple: "/apple-touch-icon.png" },
  appleWebApp: { title: "Meat Ops" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

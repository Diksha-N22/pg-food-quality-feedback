import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "MessPulse — AI-Based PG Food Quality Checker",
  description:
    "AI-assisted food quality monitoring for PG accommodations: student reviews, NLP sentiment analysis, computer-vision image checks and an owner analytics dashboard.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#f6f8fb] text-navy-900 antialiased">{children}</body>
    </html>
  );
}

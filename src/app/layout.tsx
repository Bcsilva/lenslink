import type { Metadata } from "next";
import { Suspense } from "react";
import { Header } from "@/components/header";
import { Notice } from "@/components/notice";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Lenslink", template: "%s · Lenslink" },
  description: "Book one photographer for a portrait, family, event, or small-business session.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Header />
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
          <Suspense>
            <Notice />
          </Suspense>
          {children}
        </main>
        <footer className="mx-auto w-full max-w-5xl px-4 py-8 text-sm text-muted">
          Simulated 30% card deposit. No real charge. The balance is settled off-app after the shoot.
        </footer>
      </body>
    </html>
  );
}

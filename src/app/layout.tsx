import type { Metadata } from "next";
import { Suspense } from "react";
import { Header } from "@/components/header";
import { Notice } from "@/components/notice";
import { getCurrentUser } from "@/lib/current-user";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Lenslink", template: "%s · Lenslink" },
  description: "Book one photographer for a portrait, family, event, or small-business session.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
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
        <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-3 px-4 py-8 text-sm text-muted">
          <p className="min-w-0 flex-1">Simulated 30% card deposit. No real charge. The balance is settled off-app after the shoot.</p>
          {user ? null : (
            <a href="/signup" className="footer-signup text-sm">
              Sign up
            </a>
          )}
        </footer>
      </body>
    </html>
  );
}

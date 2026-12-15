import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { getConfig } from "@/lib/config";

import logo from "@/assets/mtani-connect.png";
import Image from "next/image";

import { getAuthState } from "@/lib/auth/server";
import { COPY_SCRIPT } from "@/lib/copy-script";

export const metadata: Metadata = {
  title: "MTani Connect",
  description: "Lihat & pesan jadwal Zoom dengan instan.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cfg = getConfig();
  const auth = await getAuthState();
  return (
    <html lang="id">
      <body className="min-h-dvh">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5">
                <Image
                  src={logo}
                  alt="Jadwal Zoom Bersama"
                  width={56}
                  height={56}
                  priority
                  className="size-14 shrink-0"
                />
              <span className="leading-tight">
                <span className="block text-[15px] font-semibold text-slate-900">MTani Connect</span>
                <span className="block text-xs text-slate-500">Buat & lihat jadwal meet bersama</span>
              </span>
            </Link>
            {/* AUTH_SCOPE=booking: kalender publik, tombol "Buat jadwal" tetap tampil (akan diarahkan ke login). */}
            {(auth.authenticated || auth.scope === "booking") && (
              <div className="flex items-center gap-2 sm:gap-3">
                {cfg.zoomMode === "mock" && (
                  <span
                    className="hidden rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 sm:inline"
                    title="Link Zoom masih palsu. Isi kredensial Zoom di .env untuk mode live."
                  >
                    Mode demo
                  </span>
                )}
                <Link
                  href="/book"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                >
                  <span aria-hidden className="text-base leading-none">+</span> Buat jadwal
                </Link>
                {auth.enabled && auth.authenticated && (
                  <form method="post" action="/api/auth/logout">
                    <button
                      type="submit"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                      Keluar
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
        <script dangerouslySetInnerHTML={{ __html: COPY_SCRIPT }} />
      </body>
    </html>
  );
}

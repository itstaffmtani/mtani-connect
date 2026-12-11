import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthConfig, safeNextPath } from "@/lib/auth/config";
import { getAuthState } from "@/lib/auth/server";
import ContactItLink from "@/components/ContactITLink";
import { getItContacts } from "@/lib/auth/contacts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Masuk", robots: { index: false, follow: false } };

type Search = { next?: string; error?: string; wait?: string; left?: string; out?: string };

function errorText(sp: Search, configError: string | null): string | null {
  switch (sp.error) {
    case "invalid": {
      const left = Number(sp.left);
      return Number.isFinite(left) && left > 0 && left <= 3 ? `Password salah. Sisa ${left} percobaan sebelum dikunci sementara.` : "Password salah.";
    }
    case "locked": {
      const min = Math.max(1, Math.ceil(Number(sp.wait ?? 60) / 60));
      return `Terlalu banyak percobaan gagal. Coba lagi dalam ±${min} menit.`;
    }
    case "config":
      return configError ?? "Konfigurasi login bermasalah. Hubungi admin.";
    default:
      return null;
  }
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next);
  const cfg = getAuthConfig();
  const state = await getAuthState();

  if (!cfg.enabled || state.authenticated) redirect(next);

  const error = errorText(sp, cfg.error) ?? (cfg.error ? cfg.error : null);

  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-sm flex-col justify-center">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-brand-50 text-brand-600">
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <rect x="4" y="10" width="16" height="11" rx="2" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" strokeLinecap="round" />
          </svg>
        </div>
        <h1 className="mt-4 text-center text-lg font-semibold text-slate-900">Masuk ke MTani Connect</h1>
        <p className="mt-1 text-center text-sm text-slate-500">Masukkan password yang diberikan staff IT.</p>

        {sp.out && !error && (
          <p className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-center text-sm text-slate-600">Kamu sudah keluar.</p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        {/* Form HTML biasa: tetap berfungsi walau JavaScript tidak termuat. */}
        <form method="post" action="/api/auth/login" className="mt-5 space-y-4">
          <input type="hidden" name="next" value={next} />
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoFocus
              maxLength={256}
              autoComplete="current-password"
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm shadow-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          <button
            type="submit"
            disabled={sp.error === "config"}
            className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-50"
          >
            Masuk
          </button>
        </form>
        <div className="mt-5 border-t border-slate-100 pt-4">
          <ContactItLink contacts={getItContacts()} />
        </div>
      </div>
    </div>
  );
}
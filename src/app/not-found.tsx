import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-5xl font-bold text-slate-300">404</p>
      <h1 className="mt-3 text-lg font-semibold text-slate-900">Halaman tidak ditemukan</h1>
      <p className="mt-1 text-sm text-slate-600">Link kelola jadwal mungkin salah ketik atau tidak lengkap.</p>
      <Link href="/" className="mt-5 inline-block text-sm font-medium text-brand-600 hover:text-brand-700">
        ← Kembali ke kalender
      </Link>
    </div>
  );
}

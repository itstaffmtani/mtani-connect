import type { ZoomApiError } from "./gateway";

const CERT_CODES = ["UNABLE_TO_GET_ISSUER_CERT_LOCALLY", "SELF_SIGNED_CERT_IN_CHAIN", "UNABLE_TO_VERIFY_LEAF_SIGNATURE", "DEPTH_ZERO_SELF_SIGNED_CERT"];

/** Terjemahkan error Zoom menjadi pesan yang memberi tahu APA yang harus diperbaiki. */
export function zoomErrorMessage(e: ZoomApiError): string {
  if (e.status === 0) {
    if (e.networkCode && CERT_CODES.includes(e.networkCode)) {
      return "Server tidak bisa memverifikasi sertifikat HTTPS Zoom (biasanya karena antivirus/proxy kantor). Jalankan dengan NODE_OPTIONS=--use-system-ca.";
    }
    if (e.networkCode === "TIMEOUT") return "Zoom tidak merespons (timeout). Cek koneksi internet / proxy / firewall server.";
    if (e.networkCode === "ENOTFOUND" || e.networkCode === "EAI_AGAIN") return "Server tidak bisa menemukan zoom.us (DNS). Cek koneksi internet server.";
    return `Server tidak bisa terhubung ke Zoom (${e.networkCode}). Cek koneksi internet / proxy / firewall.`;
  }
  if (e.message.startsWith("Gagal mendapatkan token")) {
    return "Kredensial Zoom ditolak. Cek ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET, dan pastikan app sudah di-Activate di marketplace.zoom.us.";
  }
  if (e.zoomCode === 4711 || /scope/i.test(e.message)) {
    return "App Zoom belum punya izin (scope) membuat meeting. Tambahkan scope meeting:write:admin / meeting:write:meeting:admin lalu coba lagi.";
  }
  if (e.zoomCode === 1001) return "User Zoom tidak ditemukan. Cek ZOOM_USER_ID (isi 'me' atau email pemilik lisensi).";
  if (e.status === 429) return "Terlalu banyak permintaan ke Zoom. Tunggu sebentar lalu coba lagi.";
  return `Zoom menolak permintaan (${e.status}${e.zoomCode ? `/${e.zoomCode}` : ""}). Detail ada di log server.`;
}
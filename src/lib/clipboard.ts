/**
 * Salin teks ke clipboard, berlapis:
 *  1. Clipboard API — hanya ada di "secure context" (HTTPS atau localhost).
 *     Saat dibuka via http://IP-LAN atau http://xxx.test, navigator.clipboard = undefined.
 *  2. Fallback execCommand("copy") — bekerja di http biasa, termasuk iOS Safari
 *     (butuh trik contentEditable + Range, `textarea.select()` saja tidak cukup di iOS).
 * Mengembalikan false bila semua cara gagal, supaya UI bisa meminta user menyalin manual
 * (bukan pura-pura menampilkan "Tersalin").
 */
export async function copyText(text: string): Promise<boolean> {
  if (typeof window !== "undefined" && window.isSecureContext && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Ditolak (izin / iframe) → lanjut ke fallback.
    }
  }

  const ta = document.createElement("textarea");
  ta.value = text;
  // font-size 16px mencegah iOS zoom otomatis; posisi fixed mencegah halaman melompat.
  ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;";
  ta.contentEditable = "true";
  ta.readOnly = false;
  document.body.appendChild(ta);

  const selection = document.getSelection();
  const previous = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;

  const range = document.createRange();
  range.selectNodeContents(ta);
  selection?.removeAllRanges();
  selection?.addRange(range);
  ta.select();
  ta.setSelectionRange(0, text.length);

  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }

  ta.remove();
  if (previous && selection) {
    selection.removeAllRanges();
    selection.addRange(previous);
  }
  return ok;
}
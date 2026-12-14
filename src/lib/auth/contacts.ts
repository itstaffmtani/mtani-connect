export interface ItContact {
  name: string;
  display: string;
  href: string;
}

const DEFAULT_MESSAGE = "Halo Staff IT, saya butuh password untuk masuk ke aplikasi jadwal Zoom.";

export function toWhatsappNumber(raw: string): string | null {
  let digits = raw.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  if (digits.includes("+")) return null;
  
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

export function parseItContacts(raw: string | undefined, message: string | undefined): ItContact[] {
  const text = (message?.trim() || DEFAULT_MESSAGE).slice(0, 500);
  return (raw ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .flatMap((entry) => {
      const sep = entry.lastIndexOf(":");
      const name = sep > 0 ? entry.slice(0, sep).trim() : "Staff IT";
      const display = (sep > 0 ? entry.slice(sep + 1) : entry).trim();
      const number = toWhatsappNumber(display);
      if (!number) {
        console.warn(`[IT_CONTACTS] nomor tidak valid, dilewati: "${entry}"`);
        return [];
      }
      return [{ name: name.slice(0, 60), display, href: `https://wa.me/${number}?text=${encodeURIComponent(text)}` }];
    });
}

export function getItContacts(): ItContact[] {
  return parseItContacts(process.env.IT_CONTACTS, process.env.IT_CONTACT_MESSAGE);
}
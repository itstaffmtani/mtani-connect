import type { ItContact } from "@/lib/auth/contacts";

const WaIcon = ({ className = "size-4" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.2Z" />
  </svg>
);

export default function ContactItLink({ contacts }: { contacts: ItContact[] }) {
  const lead = <span className="font-normal text-slate-400">Belum punya password? Hubungi </span>;
  const linkCls = "font-semibold text-brand-600 underline-offset-2 hover:text-brand-700 hover:underline";

  if (contacts.length === 0) {
    return (
      <p className="text-center text-sm">
        {lead}
        <span className="font-semibold text-slate-600">Staff IT</span>
      </p>
    );
  }

  if (contacts.length === 1) {
    return (
      <p className="text-center text-sm">
        {lead}
        <a href={contacts[0].href} target="_blank" rel="noopener noreferrer" className={linkCls} title={`WhatsApp ${contacts[0].name}`}>
          Staff IT
        </a>
      </p>
    );
  }

  return (
    <details className="group text-center text-sm">
      <summary className="inline cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        {lead}
        <span className={`${linkCls} inline-flex items-center gap-0.5`}>
          Staff IT
          <svg viewBox="0 0 20 20" className="size-4 transition-transform group-open:rotate-180" fill="currentColor" aria-hidden>
            <path d="M5.2 7.7a.75.75 0 0 1 1.06.04L10 11.7l3.74-3.96a.75.75 0 1 1 1.1 1.02l-4.3 4.55a.75.75 0 0 1-1.1 0l-4.3-4.55a.75.75 0 0 1 .06-1.06Z" />
          </svg>
        </span>
      </summary>
      <ul className="mt-3 space-y-2 text-left">
        {contacts.map((c) => (
          <li key={c.href}>
            <a
              href={c.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5 transition hover:border-[#25D366] hover:bg-[#25D366]/5"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#25D366] text-white">
                <WaIcon />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-slate-800">{c.name}</span>
                <span className="block text-xs text-slate-500">{c.display}</span>
              </span>
              <span className="text-xs font-medium text-[#128C7E]">Chat ↗</span>
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
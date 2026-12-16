import CopyButton from "./CopyButton";
import NativeShareButton from "./NativeShareButton";
import { whatsappUrl } from "@/lib/share";

export default function ShareMeeting({ message, title }: { message: string; title: string }) {
  return (
    <section data-copy-scope className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="font-semibold text-slate-900">Bagikan ke grup</h2>
      <p className="mt-1 text-sm text-slate-600">Pesan undangan siap kirim. Host key tidak ikut dibagikan.</p>

      <pre data-copy-source className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-3 font-sans text-[13px] leading-relaxed text-slate-700 select-all">
        {message}
      </pre>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <a
          href={whatsappUrl(message)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1ebe5b]"
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
            <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.2Z" />
          </svg>
          Kirim ke WhatsApp
        </a>
        <CopyButton value={message} label="Salin pesan" ariaLabel="Salin pesan undangan" variant="large" />
        <NativeShareButton title={title} text={message} />
      </div>
    </section>
  );
}
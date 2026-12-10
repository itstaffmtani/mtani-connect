import { contactHref } from "@/lib/share";

export default function ContactLink({ name, contact }: { name: string; contact: string }) {
  const href = contactHref(contact);
  return (
    <span className="break-words">
      {name} ·{" "}
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-600 hover:underline">
          {contact}
        </a>
      ) : (
        contact
      )}
    </span>
  );
}
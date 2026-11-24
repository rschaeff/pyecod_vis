import { ExtLink } from '@/lib/plm-links';

/** Compact row of external links (open in a new tab). */
export default function ExtLinks({ links, className = '' }: { links: ExtLink[]; className?: string }) {
  if (!links.length) return null;
  return (
    <span className={`inline-flex flex-wrap gap-x-2 text-xs ${className}`}>
      {links.map((l) => (
        <a key={l.label} href={l.href} title={l.title} target="_blank" rel="noopener noreferrer"
          className="text-blue-600 hover:underline font-sans">{l.label}↗</a>
      ))}
    </span>
  );
}

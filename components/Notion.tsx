import Link from "next/link";
import { toHref, type Tag } from "@/lib/notion";

/* Small building blocks that look like Notion's own UI. */

export function Pill({ t }: { t: Tag }) {
  const { name, color } = typeof t === "string" ? { name: t, color: "default" } : t;
  return <span className={`n-pill n-${color || "default"}`}>{name}</span>;
}

export function NLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  const h = toHref(href);
  return h.startsWith("/")
    ? <Link href={h} className={className}>{children}</Link>
    : <a href={h} className={className} target="_blank" rel="noreferrer">{children}</a>;
}

/** Notion "link to page" row: page icon + underlined title */
export function PageLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <NLink href={href} className="n-pagelink">
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 1.5h5.5L13 5v9.5H4z" fill="none" stroke="currentColor" strokeWidth="1.2" /><path d="M9.5 1.5V5H13" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg>
      <span>{children}</span>
    </NLink>
  );
}

/** Notion "button" block */
export function NButton({ href, children, primary }: { href: string; children: React.ReactNode; primary?: boolean }) {
  return <NLink href={href} className={`n-button${primary ? " n-button-primary" : ""}`}>{children}</NLink>;
}

export const thDate = (d: string, month: "short" | "long" = "short") =>
  d ? new Date(d).toLocaleDateString("th-TH", { day: "numeric", month, year: "numeric" }) : "";

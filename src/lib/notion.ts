import data from "../data/notion.json";

export type B = Record<string, any>;
export const blocks: Record<string, B> = data.blocks as any;
export const feeds: Record<string, any[]> = (data as any).feeds || {};
export const SITE: string = data.site;
export const images: Record<string, { w: number; h: number; set: [string, number][] }> = (data as any).images || {};

const norm = (id: string) => id.replace(/-/g, "");
const byNorm = new Map(Object.keys(blocks).map((k) => [norm(k), blocks[k]]));
export const get = (id?: string) => (id ? blocks[id] || byNorm.get(norm(id)) : undefined);
export const root = get(data.pageId)!;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Notion page id -> where we link it (published notion.site page for now) */
export const pageHref = (id: string) => `${SITE}/${norm(id)}`;

export function href(url: string) {
  const known = Object.keys(LOCAL).find((id) => url.replace(/-/g, "").includes(id));
  if (known) return LOCAL[known]; // e.g. traffy.in.th/Activities-… -> /activities
  if (url.startsWith("/")) { // internal notion link like /3cb1…?pvs=…
    const m = url.match(/[0-9a-f]{32}/i);
    return m ? pageHref(m[0]) : `${SITE}${url}`;
  }
  return url;
}

/** Notion rich text ([[text, [[fmt,...]]]]) -> HTML */
export function rich(title?: any[]): string {
  if (!title) return "";
  return title.map(([text, fmts = []]: [string, any[]]) => {
    let html = esc(text).replace(/\n/g, "<br>");
    for (const [k, v] of fmts) {
      if (k === "b") html = `<strong>${html}</strong>`;
      else if (k === "i") html = `<em>${html}</em>`;
      else if (k === "s") html = `<s>${html}</s>`;
      else if (k === "_") html = `<u>${html}</u>`;
      else if (k === "c") html = `<code>${html}</code>`;
      else if (k === "h") html = `<span class="c-${esc(v)}">${html}</span>`;
      else if (k === "a") html = `<a href="${esc(href(v))}" class="n-link">${html}</a>`;
      else if (k === "p") { const p = get(v); html = `<a href="${esc(pageHref(v))}" class="n-link">${esc(plain(p?.properties?.title) || "หน้า")}</a>`; }
      else if (k === "d") html = esc(v?.start_date || text);
    }
    return html;
  }).join("");
}

export const plain = (title?: any[]) => (title || []).map((t: any[]) => t[0]).join("");

/** children ids -> render groups (consecutive list items share one <ul>/<ol>) */
export function groups(ids: string[] = []) {
  const out: { kind: "ul" | "ol" | "one"; items: B[] }[] = [];
  for (const id of ids) {
    const b = get(id);
    if (!b || b.alive === false) continue;
    const kind = b.type === "bulleted_list" ? "ul" : b.type === "numbered_list" ? "ol" : "one";
    const last = out.at(-1);
    if (kind !== "one" && last?.kind === kind) last.items.push(b);
    else out.push({ kind, items: [b] });
  }
  return out;
}

export const youtube = (u = "") => u.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/)?.[1];

export function embedSrc(u = "") {
  const yt = youtube(u);
  if (yt) return `https://www.youtube.com/embed/${yt}`;
  const canva = u.match(/canva\.com\/design\/([^/]+)\/([^/?]+)/);
  if (canva) return `https://www.canva.com/design/${canva[1]}/${canva[2]}/view?embed`;
  return u;
}

/** inline databases that got their own searchable list page (found by the fetch script) */
export const FEED_PAGES: { slug: string; block: string; title: string }[] = (data as any).feedPages || [];
export const feedPage = (blockId: string) => FEED_PAGES.find((p) => p.block === blockId);

export const thDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric" }) : "";

/*
 * shortcut: Notion "button" blocks arrive without their label or action in the
 * worker data, so labels/links for the two buttons on this page are set here.
 * Upgrade: read them from the Homepage Sections database instead.
 */
export const BUTTONS: Record<string, { label: string; href: string }> = {
  "7df1ee1bcf198378b3c50110dcd5ad41": { label: "สำหรับประชาชน →", href: `${SITE}/42b1ee1bcf198006a697c17869363d55` },
  "e171ee1bcf198206922281f3599503cc": { label: "สำหรับหน่วยงาน →", href: `${SITE}/42b1ee1bcf1980ed9275e546ef19f90e` },
  "eda1ee1bcf19831fa42a81d628cf504b": { label: "สำหรับประชาชน →", href: `${SITE}/9fc1ee1bcf198359a4c8813659469ee8` },
  "0cb1ee1bcf198361a6e181a8bbcf24a4": { label: "สำหรับหน่วยงาน →", href: `${SITE}/6781ee1bcf1982ba9875819bf7e6ffc0` },
};
// shortcut: "alias" blocks (links to pages in another workspace) carry no title.
export const ALIASES: Record<string, string> = {
  "253430d4aa7b80daac41c553917fff61": "ข่าวและสังคมออนไลน์ทั้งหมด",
};
// alias / external "see all" links that now point to our own searchable pages
export const LOCAL: Record<string, string> = {
  "253430d4aa7b80daac41c553917fff61": "/news",
  "253430d4aa7b80858cede1d4e9fcb5cc": "/activities",
};


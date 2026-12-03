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

/** inline databases on the page that get their own searchable list page */
export const FEED_PAGES = [
  { slug: "news", block: "6301ee1b-cf19-8351-a73c-81672cc7236f", title: "ข่าวและสังคมออนไลน์" },
  { slug: "activities", block: "b8b1ee1b-cf19-8223-8d49-81aa288a229c", title: "กิจกรรมและความก้าวหน้า" },
];
export const feedPage = (blockId: string) => FEED_PAGES.find((p) => p.block === blockId);

export const thDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric" }) : "";

/*
 * shortcut: Notion "button" blocks arrive without their label or action in the
 * worker data, so labels/links for the two buttons on this page are set here.
 * Upgrade: read them from the Homepage Sections database instead.
 */
export const BUTTONS: Record<string, { label: string; href: string }> = {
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

/*
 * shortcut: animated banners replace specific image blocks (Notion can't host a 70 MB GIF well).
 * The GIF was converted to a looping MP4 (≈3 MB). Upgrade: read a video URL from the image caption.
 */
export const MEDIA: Record<string, { video: string; poster: string; ratio: number }> = {
  "cc21ee1bcf1983ae9069014625df1bf8": { video: "/media/awards.mp4", poster: "/media/awards-poster.webp", ratio: 2 },
};

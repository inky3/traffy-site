// Shared by the build script (scripts/fetch.mjs) and the live pages (news, activities, items):
// official Notion API -> plain data the components render. Images are handed to `image()`,
// which saves them locally at build time and returns an /img/... route at request time.

export const plain = (rt = []) => rt.map((t) => t.plain_text).join("");
export const file = (f) => (f?.type === "external" ? f.external.url : f?.file?.url) || null;
const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const html = (rt = []) => rt.map((t) => {
  let h = esc(t.plain_text).replace(/\n/g, "<br>");
  const a = t.annotations || {};
  if (a.bold) h = `<strong>${h}</strong>`; if (a.italic) h = `<em>${h}</em>`;
  if (a.strikethrough) h = `<s>${h}</s>`; if (a.code) h = `<code>${h}</code>`;
  if (a.color && a.color !== "default") h = `<span class="c-${a.color}">${h}</span>`;
  if (t.href) h = `<a class="n-link" href="${esc(t.href)}">${h}</a>`;
  return h;
}).join("");
const isEmoji = (b) => b.type === "image" && b.image.type === "external" && /emoji\.php|\/emoji\/|twemoji/.test(b.image.external.url);

/** canva.link/xyz -> full canva.com URL (embeds need the long form) */
export async function expand(url) {
  if (!url || !/canva\.link\//.test(url)) return url || null;
  try { return (await fetch(url, { redirect: "manual" })).headers.get("location") || url; } catch { return url; }
}

/** thumbnail + title for an embed, so the heavy iframe only loads on click */
export async function facade(url, thumb = async (u) => u) {
  if (!url) return null;
  const yt = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/)?.[1];
  if (yt) return { kind: "video", src: `https://www.youtube.com/embed/${yt}?autoplay=1`, thumb: await thumb(`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`, 960), title: "YouTube" };
  const canva = url.match(/canva\.com\/design\/([^/]+)\/([^/?]+)/);
  if (canva) {
    const view = `https://www.canva.com/design/${canva[1]}/${canva[2]}/view`;
    let t = null, title = "Canva";
    try {
      const o = await (await fetch(`https://www.canva.com/_oembed?url=${encodeURIComponent(view)}`)).json();
      t = await thumb(o.thumbnail_url, 1200); title = o.title || title;
    } catch (e) { console.warn("canva oembed failed", e.message); }
    return { kind: "slides", src: `${view}?embed`, open: view, thumb: t, title };
  }
  return { kind: "page", src: url, open: url, thumb: null, title: new URL(url).hostname };
}

/** page blocks -> small render tree for ItemBody (2 levels deep, enough for news posts).
 *  image(fileUrl, blockId) returns the src to use. */
export async function body(notion, id, image, thumb, depth = 0) {
  const out = [];
  let cursor;
  do {
    const res = await notion.blocks.children.list({ block_id: id, start_cursor: cursor, page_size: 100 });
    for (const b of res.results) {
      const v = b[b.type] || {};
      const node = { type: b.type };
      if (isEmoji(b)) { node.type = "emoji"; node.src = v.external.url; }
      else if (b.type === "image") { node.src = await image(file(v), b.id); node.caption = html(v.caption); }
      else if (b.type === "video" || b.type === "embed" || b.type === "bookmark") { node.type = "embed"; node.embed = await facade(await expand(v.url || file(v)), thumb); }
      else if (v.rich_text) node.html = html(v.rich_text);
      if (b.type === "to_do") node.checked = v.checked;
      if (b.has_children && depth < 2 && b.type !== "child_page" && b.type !== "child_database") node.children = await body(notion, b.id, image, thumb, depth + 1);
      out.push(node);
    }
    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);
  return out;
}

/** database row -> card data (cover and content are filled in by the caller) */
export function row(r) {
  const props = Object.entries(r.properties);
  return {
    id: r.id.replace(/-/g, ""),
    title: plain(props.find(([, p]) => p.type === "title")?.[1].title),
    url: props.find(([, p]) => p.type === "url")?.[1].url || null,
    date: props.find(([, p]) => p.type === "date")?.[1].date?.start || null,
    tags: props.filter(([, p]) => p.type === "multi_select").flatMap(([, p]) => p.multi_select)
      .filter((o) => o.name !== "Facebook").map((o) => ({ name: o.name, color: o.color })),
    source: plain(props.find(([n, p]) => n === "ที่มา" && p.type === "rich_text")?.[1].rich_text),
  };
}

/** newest first by the database's date property (falls back to creation time) */
export async function queryRows(notion, dsId, pageSize = 100) {
  const info = await notion.dataSources.retrieve({ data_source_id: dsId });
  const date = Object.values(info.properties).find((p) => p.type === "date")?.name;
  // shortcut: newest 100 rows only, paginate when a list grows past that
  const res = await notion.dataSources.query({ data_source_id: dsId, page_size: pageSize,
    sorts: date ? [{ property: date, direction: "descending" }] : [{ timestamp: "created_time", direction: "descending" }] });
  // a row without a date (e.g. a post just added) counts by its creation time, so it shows first, not last
  const key = (r) => (date && r.properties[date]?.date?.start) || r.created_time;
  return res.results.sort((a, b) => (key(b) > key(a) ? 1 : key(b) < key(a) ? -1 : 0));
}

export const firstImage = (nodes) => { for (const n of nodes) { if (n.type === "image" && n.src) return n.src; const c = n.children && firstImage(n.children); if (c) return c; } return null; };

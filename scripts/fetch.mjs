// Runs before `astro build`.
// 1. Page body: notion-api-worker (same block data Notion itself uses -> pixel-faithful).
// 2. News + activities: official Notion API (worker's /v1/table endpoint is broken).
// 3. Downloads every image into public/n/ so nothing expires.
// Writes src/data/notion.json. Falls back to the last saved file if the network fails.
import { Client } from "@notionhq/client";
import { createHash } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import sharp from "sharp";
import ffmpeg from "ffmpeg-static";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run = promisify(execFile);

const PAGE_ID = process.env.NOTION_PAGE_ID || "3cb1ee1bcf19827992ae812ee0bd6ff9";
const SITE = process.env.NOTION_SITE || "https://salt-beanie-d24.notion.site";
const WORKER = process.env.NOTION_WORKER || "https://notion-api.splitbee.io";
// which list page an inline database becomes, by its name (titles shown on the site)
const FEED_KINDS = [
  { test: /สังคมออนไลน์|^ข่าวและ/, slug: "news", title: "ข่าวและสังคมออนไลน์" },
  { test: /ล่าสุด|ความก้าวหน้า/, slug: "activities", title: "กิจกรรมและความก้าวหน้า" },
];
const OUT = "src/data/notion.json";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** path -> { w, h, set: [[path, width], ...] } so pages can use width/height + srcset */
const images = {};
const feedPages = [];
const WIDTHS = [480, 960];
async function variants(path) {
  const file = `public${path}`;
  const { width: w, height: h } = await sharp(file).metadata();
  const set = [];
  for (const vw of WIDTHS) if (vw < w) {
    const out = path.replace(".webp", `-${vw}.webp`);
    await sharp(file).resize({ width: vw }).webp({ quality: 72 }).toFile(`public${out}`);
    set.push([out, vw]);
  }
  set.push([path, w]);
  images[path] = { w, h, set };
  return path;
}

/** animated GIF -> small looping MP4 (often 10-20x smaller) + WebP poster */
async function gifToVideo(buf, name) {
  const gif = `/tmp/${name}.gif`, mp4 = `public/n/${name}.mp4`;
  await writeFile(gif, buf);
  await run(ffmpeg, ["-v", "error", "-y", "-i", gif, "-movflags", "+faststart", "-pix_fmt", "yuv420p",
    "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-an", mp4]);
  await sharp(buf, { pages: 1 }).webp({ quality: 74 }).toFile(`public/n/${name}.webp`);
  const poster = await variants(`/n/${name}.webp`);
  images[poster].video = `/n/${name}.mp4`;
  return poster;
}

/** download once, shrink to <= maxW and convert to WebP; returns a local path (remote URL if it fails) */
const seen = new Map();
async function saveImage(url, maxW = 1600) {
  if (!url) return null;
  const key = url.split("?")[0] + (url.match(/[?&]id=[^&]+/)?.[0] || "") + maxW;
  if (seen.has(key)) return seen.get(key);
  const job = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      const name = createHash("sha1").update(key).digest("hex").slice(0, 16);
      const type = res.headers.get("content-type") || "";
      if (type.includes("svg")) { await writeFile(`public/n/${name}.svg`, buf); return `/n/${name}.svg`; }
      if (type.includes("gif")) return await gifToVideo(buf, name);
      await sharp(buf).rotate().resize({ width: maxW, withoutEnlargement: true }).webp({ quality: 74 }).toFile(`public/n/${name}.webp`);
      return await variants(`/n/${name}.webp`);
    } catch (e) {
      console.warn("image kept remote:", url.slice(0, 80), e.message);
      return url;
    }
  })();
  seen.set(key, job);
  return job;
}

/** thumbnail + title for an embed, so the heavy iframe only loads on click */
async function facade(url) {
  if (!url) return null;
  const yt = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/)?.[1];
  if (yt) return { kind: "video", src: `https://www.youtube.com/embed/${yt}?autoplay=1`, thumb: await saveImage(`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`, 960), title: "YouTube" };
  const canva = url.match(/canva\.com\/design\/([^/]+)\/([^/?]+)/);
  if (canva) {
    const view = `https://www.canva.com/design/${canva[1]}/${canva[2]}/view`;
    let thumb = null, title = "Canva";
    try {
      const o = await (await fetch(`https://www.canva.com/_oembed?url=${encodeURIComponent(view)}`)).json();
      thumb = await saveImage(o.thumbnail_url, 1200); title = o.title || title;
    } catch (e) { console.warn("canva oembed failed", e.message); }
    return { kind: "slides", src: `${view}?embed`, open: view, thumb, title };
  }
  return { kind: "page", src: url, open: url, thumb: null, title: new URL(url).hostname };
}

/** canva.link/xyz -> full canva.com URL (embeds need the long form) */
async function expand(url) {
  if (!url || !/canva\.link\//.test(url)) return url || null;
  try { return (await fetch(url, { redirect: "manual" })).headers.get("location") || url; } catch { return url; }
}

/** Notion's own image proxy works for published pages, incl. attachment: sources */
let SPACE = "";
function notionImage(src, blockId, table = "block") {
  if (!src) return null;
  if (/^https:\/\/images\.unsplash\.com/.test(src)) return src;
  if (src.startsWith("/")) return `https://www.notion.so${src}`;
  return `${SITE}/image/${encodeURIComponent(src)}?table=${table}&id=${blockId}${SPACE ? `&spaceId=${SPACE}` : ""}&width=2000&cache=v2`;
}

/** official API rich text -> worker [[text, fmts]] */
const toTitle = (rt = []) => rt.map((t) => {
  const f = [], a = t.annotations || {};
  if (a.bold) f.push(["b"]); if (a.italic) f.push(["i"]); if (a.strikethrough) f.push(["s"]);
  if (a.underline) f.push(["_"]); if (a.code) f.push(["c"]);
  if (a.color && a.color !== "default") f.push(["h", a.color]);
  if (t.type === "mention" && t.mention.page) return ["‣", [["p", t.mention.page.id]]];
  if (t.href) f.push(["a", t.href]);
  return f.length ? [t.plain_text, f] : [t.plain_text];
});
const TYPES = { paragraph: "text", heading_1: "header", heading_2: "sub_header", heading_3: "sub_sub_header",
  bulleted_list_item: "bulleted_list", numbered_list_item: "numbered_list", quote: "quote", callout: "callout",
  divider: "divider", toggle: "toggle", to_do: "to_do", image: "image", video: "video", embed: "embed",
  bookmark: "bookmark", column_list: "column_list", column: "column", table: "table", table_row: "table_row",
  child_page: "page", link_to_page: "alias", child_database: "collection_view" };

/** official API block -> the worker's block shape that Block.astro renders */
function toWorker(o, parent) {
  const v = o[o.type] || {}, file = v.type === "external" ? v.external?.url : v.file?.url;
  const b = { id: o.id, type: TYPES[o.type] || "text", parent_id: parent, alive: true, format: {}, properties: {} };
  if (v.rich_text) b.properties.title = toTitle(v.rich_text);
  if (v.caption) b.properties.caption = toTitle(v.caption);
  if (o.type === "to_do") b.properties.checked = [[v.checked ? "Yes" : "No"]];
  if (o.type === "callout") { b.format.page_icon = v.icon?.emoji; b.format.block_color = v.color; }
  else if (v.color && v.color !== "default") b.format.block_color = v.color;
  if (o.type === "image") b._src = file;
  if (["video", "embed", "bookmark"].includes(o.type)) { b.format.display_source = v.url || file; b.properties.source = [[v.url || file]]; }
  if (o.type === "child_page") b.properties.title = [[v.title]];
  if (o.type === "link_to_page") b.format.alias_pointer = { id: v.page_id || v.database_id };
  if (o.type === "table") { b.format.table_block_column_header = v.has_column_header; b.format.table_block_row_header = v.has_row_header; }
  if (o.type === "table_row") b.properties = Object.fromEntries(v.cells.map((c, i) => [`c${i}`, toTitle(c)]));
  if (!TYPES[o.type]) console.warn("unknown block type shown as text:", o.type);
  return b;
}

async function children(id) {
  const out = []; let cursor;
  do {
    const r = await official.blocks.children.list({ block_id: id, start_cursor: cursor, page_size: 100 });
    out.push(...r.results); cursor = r.has_more ? r.next_cursor : undefined;
  } while (cursor);
  return out;
}
async function fillMissing(blocks) {
  const load = async (parentId) => {
    const kids = await children(parentId), parent = blocks[parentId];
    parent.content = kids.map((k) => k.id);
    if (parent.type === "table") parent.format = { ...parent.format, table_block_column_order: (kids[0]?.table_row.cells || []).map((_, i) => `c${i}`) };
    for (const k of kids) {
      if (!blocks[k.id] || k.type === "table_row") blocks[k.id] = toWorker(k, parentId); // rows always rebuilt so cell keys match the column order
      const own = blocks[k.id].content;
      const skip = k.type === "child_page" || k.type === "child_database";
      if (k.has_children && !skip && (!own?.length || own.some((c) => !blocks[c]))) await load(k.id);
    }
  };
  const parents = Object.values(blocks).filter((b) => (b.content || []).some((c) => !blocks[c]) || (b.type === "table" && !b.content?.length));
  let n = Object.keys(blocks).length;
  for (const p of parents) {
    try { await load(p.id); } catch (e) { console.warn("fill failed", p.id, e.message); }
  }
  console.log(`filled ${Object.keys(blocks).length - n} blocks the worker left out`);
}

const official = process.env.NOTION_TOKEN ? new Client({ auth: process.env.NOTION_TOKEN }) : null;
async function fetchPage() {
  const res = await fetch(`${WORKER}/v1/page/${PAGE_ID}`);
  if (!res.ok) throw new Error(`worker ${res.status}`);
  const raw = await res.json();
  const blocks = {};
  // records are {spaceId, value: {value: <block>, role}}; older worker builds used {value: <block>}
  for (const [id, rec] of Object.entries(raw)) {
    const v = rec?.value?.value ?? rec?.value;
    if (v?.type || v?.name) blocks[id] = v;
    if (!SPACE && rec?.spaceId) SPACE = rec.spaceId;
  }
  // the worker returns only the first chunk of a long page: load the missing blocks from the official API
  if (official) await fillMissing(blocks);
  // resolve images
  await Promise.all(Object.values(blocks).map(async (b) => {
    if (b.type === "image") {
      const w = Math.min(1600, Math.round((b.format?.block_width || 800) * 2));
      b._img = await saveImage(b._src || notionImage(b.properties?.source?.[0]?.[0] || b.format?.display_source, b.id), w);
      if (b._img && !b._img.startsWith("/n/") && official) { // proxy refused: ask the official API for a signed file URL
        try { const o = (await official.blocks.retrieve({ block_id: b.id })).image; b._img = await saveImage(o?.file?.url || o?.external?.url, w); }
        catch (e) { console.warn("image fallback failed", b.id, e.message); }
      }
    }
    if (b.type === "embed" || b.type === "video") b._embed = await facade(await expand(b.format?.display_source || b.properties?.source?.[0]?.[0]));
    if (b.format?.page_cover) b._cover = await saveImage(notionImage(b.format.page_cover, b.id));
    const icon = b.format?.page_icon;
    if (icon && !/^\p{Extended_Pictographic}/u.test(icon)) b._icon = await saveImage(notionImage(icon, b.id));
  }));
  return blocks;
}

async function fetchFeeds(blocks) {
  if (!process.env.NOTION_TOKEN) { console.warn("NOTION_TOKEN missing: galleries will be empty"); return {}; }
  const notion = new Client({ auth: process.env.NOTION_TOKEN });
  const plain = (rt = []) => rt.map((t) => t.plain_text).join("");
  const file = (f) => (f?.type === "external" ? f.external.url : f?.file?.url) || null;
  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const html = (rt = []) => rt.map((t) => {
    let h = esc(t.plain_text).replace(/\n/g, "<br>");
    const a = t.annotations || {};
    if (a.bold) h = `<strong>${h}</strong>`; if (a.italic) h = `<em>${h}</em>`;
    if (a.strikethrough) h = `<s>${h}</s>`; if (a.code) h = `<code>${h}</code>`;
    if (a.color && a.color !== "default") h = `<span class="c-${a.color}">${h}</span>`;
    if (t.href) h = `<a class="n-link" href="${esc(t.href)}">${h}</a>`;
    return h;
  }).join("");
  const emoji = (b) => b.type === "image" && b.image.type === "external" && /emoji\.php|\/emoji\/|twemoji/.test(b.image.external.url);

  /** official-API blocks -> small render tree (2 levels deep, enough for news posts) */
  async function body(id, depth = 0) {
    const out = [];
    let cursor;
    do {
      const res = await notion.blocks.children.list({ block_id: id, start_cursor: cursor, page_size: 100 });
      for (const b of res.results) {
        const v = b[b.type] || {};
        const node = { type: b.type };
        if (emoji(b)) { node.type = "emoji"; node.src = v.external.url; }
        else if (b.type === "image") { node.src = await saveImage(file(v), 1400); node.caption = html(v.caption); }
        else if (b.type === "video" || b.type === "embed" || b.type === "bookmark") { node.type = "embed"; node.embed = await facade(await expand(v.url || file(v))); }
        else if (v.rich_text) node.html = html(v.rich_text);
        if (b.type === "to_do") node.checked = v.checked;
        if (b.has_children && depth < 2 && b.type !== "child_page" && b.type !== "child_database") node.children = await body(b.id, depth + 1);
        out.push(node);
      }
      cursor = res.has_more ? res.next_cursor : undefined;
    } while (cursor);
    return out;
  }
  /** small card-size copy of an image we already saved */
  const thumbOf = async (src) => {
    if (!src?.startsWith("/n/") || !src.endsWith(".webp")) return src;
    const out = src.replace(".webp", "-t.webp");
    await sharp(`public${src}`).resize({ width: 640, withoutEnlargement: true }).webp({ quality: 70 }).toFile(`public${out}`);
    return await variants(out);
  };
  const firstImage = (nodes) => { for (const n of nodes) { if (n.type === "image" && n.src) return n.src; const c = n.children && firstImage(n.children); if (c) return c; } return null; };
  const feeds = {};
  const dbs = Object.values(blocks).filter((b) => b.type === "collection_view");
  for (const b of dbs) {
    const blockId = b.id;
    try {
      const db = await notion.databases.retrieve({ database_id: blockId });
      const dsId = db.data_sources?.[0]?.id || b.collection_id || b.format?.collection_pointer?.id;
      const info = await notion.dataSources.retrieve({ data_source_id: dsId });
      const name = plain(db.title) || plain(info.title) || "";
      console.log("db", blockId.slice(0, 8), JSON.stringify(name));
      const kind = FEED_KINDS.find((k) => k.test.test(name));
      if (!kind || feedPages.some((p) => p.slug === kind.slug)) continue; // only the first news/activities db
      const date = Object.values(info.properties).find((p) => p.type === "date")?.name;
      const res = await notion.dataSources.query({ data_source_id: dsId, page_size: 100,
        sorts: date ? [{ property: date, direction: "descending" }] : [{ timestamp: "created_time", direction: "descending" }] });
      feedPages.push({ slug: kind.slug, block: blockId, title: kind.title, ds: dsId });
      // shortcut: newest 100 rows only, paginate when a list grows past that
      const rows = res.results;
      feeds[blockId] = [];
      for (let i = 0; i < rows.length; i += 3) { // 3 at a time: Notion allows ~3 requests/second
        feeds[blockId].push(...await Promise.all(rows.slice(i, i + 3).map(async (r) => {
        const props = Object.entries(r.properties);
        const content = await body(r.id);
        const cover = r.cover ? await saveImage(file(r.cover), 640) : await thumbOf(firstImage(content));
        return {
          id: r.id.replace(/-/g, ""),
          title: plain(props.find(([, p]) => p.type === "title")?.[1].title),
          url: props.find(([, p]) => p.type === "url")?.[1].url || null,
          date: props.find(([, p]) => p.type === "date")?.[1].date?.start || null,
          tags: props.filter(([, p]) => p.type === "multi_select").flatMap(([, p]) => p.multi_select)
            .filter((o) => o.name !== "Facebook").map((o) => ({ name: o.name, color: o.color })),
          source: plain(props.find(([n, p]) => n === "ที่มา" && p.type === "rich_text")?.[1].rich_text),
          cover,
          content,
        };
        })));
        await sleep(1000);
      }
    } catch (e) {
      console.warn("feed failed", blockId, e.message);
      feeds[blockId] = [];
    }
  }
  return feeds;
}

await mkdir("public/n", { recursive: true });
await mkdir("src/data", { recursive: true });
const started = new Date().toISOString(); // edits made while fetching still count as "newer" next time
try {
  const blocks = await fetchPage();
  const feeds = await fetchFeeds(blocks);
  const rootKey = Object.keys(blocks).find((k) => k.replace(/-/g, "") === PAGE_ID);
  if (!blocks[rootKey]?.content?.length) throw new Error("root page has no content in worker data");
  await writeFile(OUT, JSON.stringify({ pageId: PAGE_ID, site: SITE, fetchedAt: started, blocks, feeds, images, feedPages }));
  console.log(`saved ${Object.keys(blocks).length} blocks, feeds: ${Object.entries(feeds).map(([k, v]) => `${k.slice(0, 4)}=${v.length}`).join(" ")}`);
} catch (e) {
  if (!existsSync(OUT)) throw e;
  console.warn("fetch failed, building from saved data:", e.message);
  JSON.parse(await readFile(OUT, "utf8")); // validate
}

// tells scripts/check-notion.mjs what this build contains, so it only rebuilds when Notion changed
const saved = JSON.parse(await readFile(OUT, "utf8"));
await writeFile("public/version.json", JSON.stringify({ fetchedAt: saved.fetchedAt, pageId: saved.pageId, dataSources: (saved.feedPages || []).map((p) => p.ds).filter(Boolean) }));

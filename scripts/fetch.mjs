// Runs before `astro build`.
// 1. Page body: notion-api-worker (same block data Notion itself uses -> pixel-faithful).
// 2. News + activities: official Notion API (worker's /v1/table endpoint is broken).
// 3. Downloads every image into public/n/ so nothing expires.
// Writes src/data/notion.json. Falls back to the last saved file if the network fails.
import { Client } from "@notionhq/client";
import { createHash } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const PAGE_ID = process.env.NOTION_PAGE_ID || "3cb1ee1bcf19827992ae812ee0bd6ff9";
const SITE = process.env.NOTION_SITE || "https://salt-beanie-d24.notion.site";
const WORKER = process.env.NOTION_WORKER || "https://notion-api.splitbee.io";
// inline databases on the page -> official API data source
const FEEDS = {
  "6301ee1b-cf19-8351-a73c-81672cc7236f": { ds: "83f1ee1b-cf19-82dc-9eb3-07820a42679a", date: "Date" },
  "b8b1ee1b-cf19-8223-8d49-81aa288a229c": { ds: "b631ee1b-cf19-83ce-a9a8-0753f6d9d98a", date: "วันที่" },
};
const OUT = "src/data/notion.json";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** download once, return local path; on failure keep the remote URL */
const seen = new Map();
async function saveImage(url) {
  if (!url) return null;
  if (seen.has(url)) return seen.get(url);
  const job = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status}`);
      const type = res.headers.get("content-type") || "";
      const ext = type.includes("png") ? "png" : type.includes("gif") ? "gif" : type.includes("webp") ? "webp" : type.includes("svg") ? "svg" : "jpg";
      const name = createHash("sha1").update(url.split("?")[0] + url.match(/[?&]id=[^&]+/)?.[0]).digest("hex").slice(0, 16);
      await writeFile(`public/n/${name}.${ext}`, Buffer.from(await res.arrayBuffer()));
      return `/n/${name}.${ext}`;
    } catch (e) {
      console.warn("image kept remote:", url.slice(0, 80), e.message);
      return url;
    }
  })();
  seen.set(url, job);
  return job;
}

/** canva.link/xyz -> full canva.com URL (embeds need the long form) */
async function expand(url) {
  if (!url || !/canva\.link\//.test(url)) return url || null;
  try { return (await fetch(url, { redirect: "manual" })).headers.get("location") || url; } catch { return url; }
}

/** Notion's own image proxy works for published pages, incl. attachment: sources */
function notionImage(src, blockId, table = "block") {
  if (!src) return null;
  if (/^https:\/\/images\.unsplash\.com/.test(src)) return src;
  if (src.startsWith("/")) return `https://www.notion.so${src}`;
  return `${SITE}/image/${encodeURIComponent(src)}?table=${table}&id=${blockId}&width=2000&cache=v2`;
}

async function fetchPage() {
  const res = await fetch(`${WORKER}/v1/page/${PAGE_ID}`);
  if (!res.ok) throw new Error(`worker ${res.status}`);
  const raw = await res.json();
  const blocks = {};
  // records are {spaceId, value: {value: <block>, role}}; older worker builds used {value: <block>}
  for (const [id, rec] of Object.entries(raw)) {
    const v = rec?.value?.value ?? rec?.value;
    if (v?.type || v?.name) blocks[id] = v;
  }
  // resolve images
  await Promise.all(Object.values(blocks).map(async (b) => {
    if (b.type === "image") b._img = await saveImage(notionImage(b.properties?.source?.[0]?.[0] || b.format?.display_source, b.id));
    if (b.type === "embed" || b.type === "video") b._src = await expand(b.format?.display_source || b.properties?.source?.[0]?.[0]);
    if (b.format?.page_cover) b._cover = await saveImage(notionImage(b.format.page_cover, b.id));
    const icon = b.format?.page_icon;
    if (icon && !/^\p{Extended_Pictographic}/u.test(icon)) b._icon = await saveImage(notionImage(icon, b.id));
  }));
  return blocks;
}

async function fetchFeeds() {
  if (!process.env.NOTION_TOKEN) { console.warn("NOTION_TOKEN missing: galleries will be empty"); return {}; }
  const notion = new Client({ auth: process.env.NOTION_TOKEN });
  const plain = (rt = []) => rt.map((t) => t.plain_text).join("");
  const file = (f) => (f?.type === "external" ? f.external.url : f?.file?.url) || null;
  const feeds = {};
  for (const [blockId, { ds, date }] of Object.entries(FEEDS)) {
    try {
      const res = await notion.dataSources.query({ data_source_id: ds, page_size: 100, sorts: [{ property: date, direction: "descending" }] });
      // shortcut: newest 100 rows only, paginate when a list grows past that
      const rows = res.results;
      feeds[blockId] = [];
      for (let i = 0; i < rows.length; i += 3) { // 3 at a time: Notion allows ~3 requests/second
        feeds[blockId].push(...await Promise.all(rows.slice(i, i + 3).map(async (r) => {
        const props = Object.entries(r.properties);
        let cover = file(r.cover);
        if (!cover) { // first picture inside the page
          const kids = await notion.blocks.children.list({ block_id: r.id, page_size: 30 });
          cover = file(kids.results.find((b) => b.type === "image")?.image);
        }
        return {
          id: r.id.replace(/-/g, ""),
          title: plain(props.find(([, p]) => p.type === "title")?.[1].title),
          url: props.find(([, p]) => p.type === "url")?.[1].url || null,
          date: props.find(([, p]) => p.type === "date")?.[1].date?.start || null,
          tags: props.filter(([, p]) => p.type === "multi_select").flatMap(([, p]) => p.multi_select)
            .filter((o) => o.name !== "Facebook").map((o) => ({ name: o.name, color: o.color })),
          source: plain(props.find(([n, p]) => n === "ที่มา" && p.type === "rich_text")?.[1].rich_text),
          cover: await saveImage(cover),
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
try {
  const [blocks, feeds] = await Promise.all([fetchPage(), fetchFeeds()]);
  const rootKey = Object.keys(blocks).find((k) => k.replace(/-/g, "") === PAGE_ID);
  if (!blocks[rootKey]?.content?.length) throw new Error("root page has no content in worker data");
  await writeFile(OUT, JSON.stringify({ pageId: PAGE_ID, site: SITE, fetchedAt: new Date().toISOString(), blocks, feeds }));
  console.log(`saved ${Object.keys(blocks).length} blocks, feeds: ${Object.entries(feeds).map(([k, v]) => `${k.slice(0, 4)}=${v.length}`).join(" ")}`);
} catch (e) {
  if (!existsSync(OUT)) throw e;
  console.warn("fetch failed, building from saved data:", e.message);
  JSON.parse(await readFile(OUT, "utf8")); // validate
}

// News and activities read live from Notion at request time. Vercel caches each page (ISR,
// see astro.config.mjs), so Notion is asked at most once per page per few minutes.
// If Notion fails, the copy saved at build time is used instead.
import { Client } from "@notionhq/client";
import { body, queryRows, row } from "./notion-read.mjs";
import { feeds as builtFeeds, FEED_PAGES } from "./notion";

const token = import.meta.env.NOTION_TOKEN || process.env.NOTION_TOKEN;
export const notion = token ? new Client({ auth: token }) : null;

/** card cover: page cover, else first image in the page (resolved by /img/cover/<id>) */
const cover = (id: string) => `/img/cover/${id}`;

export async function liveFeeds(): Promise<Record<string, any[]>> {
  if (!notion) return builtFeeds;
  const out: Record<string, any[]> = {};
  await Promise.all(FEED_PAGES.map(async (p: any) => {
    try {
      if (!p.ds) throw new Error("no data source id (rebuild once)");
      out[p.block] = (await queryRows(notion, p.ds)).map((r: any) => ({ ...row(r), cover: cover(r.id.replace(/-/g, "")) }));
    } catch (e: any) {
      console.warn("live feed failed, using build copy", p.slug, e.message);
      out[p.block] = builtFeeds[p.block] || [];
    }
  }));
  return out;
}

/** one news/activity page, only if it belongs to one of our feeds (the token may see other pages) */
export async function liveItem(id: string) {
  if (!/^[0-9a-f]{32}$/i.test(id)) return null;
  const built = () => {
    for (const p of FEED_PAGES) { const r = (builtFeeds[p.block] || []).find((x: any) => x.id === id); if (r) return { r, page: p }; }
    return null;
  };
  if (!notion) return built();
  try {
    const pg: any = await notion.pages.retrieve({ page_id: id });
    const page = FEED_PAGES.find((p: any) => p.ds && p.ds.replace(/-/g, "") === (pg.parent?.data_source_id || "").replace(/-/g, ""));
    if (!page || pg.in_trash || pg.archived) return null;
    const content = await body(notion, id, (_url: string, blockId: string) => `/img/b/${blockId.replace(/-/g, "")}`, async (u: string) => u);
    return { r: { ...row(pg), cover: cover(id), content }, page };
  } catch (e: any) {
    if (e.code === "object_not_found") return null;
    console.warn("live item failed, using build copy", id, e.message);
    return built();
  }
}

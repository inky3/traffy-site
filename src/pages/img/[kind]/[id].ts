// Images for live news pages. Notion file links expire after ~1 hour, so this asks Notion for a
// fresh link, shrinks the image to WebP, and lets Vercel's CDN keep the result for a day.
//   /img/b/<blockId>?w=960      an image block
//   /img/cover/<pageId>?w=480   a page's cover, or the first image inside the page
import type { APIRoute } from "astro";
import sharp from "sharp";
import { notion } from "../../../lib/live";
import { file } from "../../../lib/notion-read.mjs";

export const prerender = false;
const WIDTHS = [480, 960, 1400];

async function firstImage(id: string, depth = 0): Promise<string | null> {
  const res: any = await notion!.blocks.children.list({ block_id: id, page_size: 100 });
  for (const b of res.results) {
    if (b.type === "image" && !/emoji/.test(b.image.external?.url || "")) return file(b.image);
    if (b.has_children && depth < 2 && /column|callout|toggle|quote/.test(b.type)) {
      const hit = await firstImage(b.id, depth + 1);
      if (hit) return hit;
    }
  }
  return null;
}

export const GET: APIRoute = async ({ params, url }) => {
  const { kind, id = "" } = params;
  if (!notion || !["b", "cover"].includes(kind!) || !/^[0-9a-f]{32}$/i.test(id)) return new Response("not found", { status: 404 });
  const w = WIDTHS.includes(Number(url.searchParams.get("w"))) ? Number(url.searchParams.get("w")) : 960;
  try {
    let src: string | null;
    if (kind === "b") {
      const b: any = await notion.blocks.retrieve({ block_id: id });
      src = b.type === "image" ? file(b.image) : null;
    } else {
      const pg: any = await notion.pages.retrieve({ page_id: id });
      src = pg.cover ? file(pg.cover) : await firstImage(id);
    }
    // no image: card shows its placeholder; cache the miss briefly so a new cover appears soon
    if (!src) return new Response("no image", { status: 404, headers: { "Cache-Control": "public, s-maxage=600" } });
    const up = await fetch(src);
    if (!up.ok) return new Response("upstream error", { status: 502 });
    const out = await sharp(Buffer.from(await up.arrayBuffer()), { animated: true })
      .rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
    return new Response(new Uint8Array(out), {
      headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
    });
  } catch (e: any) {
    return new Response("not found", { status: e.code === "object_not_found" ? 404 : 502 });
  }
};

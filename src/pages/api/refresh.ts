// The "อัปเดตเว็บ" link kept in Notion: /api/refresh?key=<REVALIDATE_SECRET>
// Re-renders the news pages right away instead of waiting for the hourly refresh.
// Item pages refresh on their own hourly timer; brand-new items render fresh anyway.
import type { APIRoute } from "astro";
import { timingSafeEqual } from "node:crypto";

export const prerender = false;
const PAGES = ["/", "/news", "/activities"];

export const ALL: APIRoute = async ({ url }) => {
  const secret = process.env.REVALIDATE_SECRET || "";
  const key = url.searchParams.get("key") || "";
  const ok = secret.length >= 32 && key.length === secret.length && timingSafeEqual(Buffer.from(key), Buffer.from(secret));
  if (!ok) return new Response("forbidden", { status: 403 });

  const results = await Promise.all(PAGES.map(async (p) => {
    const r = await fetch(new URL(p, url.origin), { headers: { "x-prerender-revalidate": secret } }).catch(() => null);
    return r?.ok;
  }));
  const done = results.every(Boolean);
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>อัปเดตเว็บ</title>
<body style="font:18px system-ui;display:grid;place-items:center;height:90vh;text-align:center">
<div>${done ? "✅ อัปเดตเว็บแล้ว<br><small>ข่าวใหม่ขึ้นแล้ว ปิดแท็บนี้ได้เลย</small>" : "⚠️ อัปเดตไม่ครบ ลองกดใหม่อีกครั้ง"}<br><br><a href="/">ไปที่เว็บ</a></div>`;
  return new Response(html, { status: done ? 200 : 502, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
};

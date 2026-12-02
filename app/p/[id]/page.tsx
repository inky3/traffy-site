import Link from "next/link";
import { notFound } from "next/navigation";
import { getPage, plain } from "@/lib/notion";
import { Blocks } from "@/components/Blocks";
import { Pill, thDate } from "@/components/Notion";

export const revalidate = 60;
export const dynamicParams = true;
export function generateStaticParams() { return []; } // pages build on first visit, then cache

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const page = await getPage((await params).id);
  return { title: page ? `${page.title} – Traffy Fondue` : "Traffy Fondue" };
}

/** headings anywhere in the page (incl. inside columns) for the table of contents */
function headings(blocks: any[], out: { id: string; text: string; level: number }[] = []) {
  for (const b of blocks) {
    const lvl = { heading_1: 1, heading_2: 2, heading_3: 3 }[b.type as string];
    if (lvl) out.push({ id: `h-${b.id}`, text: plain(b[b.type].rich_text), level: lvl });
    if (b.children && b.type !== "toggle") headings(b.children, out);
  }
  return out;
}

/* eslint-disable @next/next/no-img-element */
export default async function SubPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{32}$/i.test(id)) notFound();
  const page = await getPage(id);
  if (!page) notFound();
  const toc = headings(page.blocks).filter((h) => h.text);

  return (
    <>
      {page.cover && <div className="n-cover"><img src={page.cover} alt="" /></div>}
      <div className={`n-page-wrap${toc.length > 2 ? " has-toc" : ""}`}>
        <article className={`n-page n-zoom${page.cover ? "" : " no-cover"}`}>
          <nav className="n-breadcrumb"><Link href="/">Traffy Fondue</Link><span>/</span><span>{page.title}</span></nav>
          <h1 className="n-title">{page.title}</h1>

          {/* Notion property rows */}
          {(page.date || page.tags?.length || page.sourceUrl) && (
            <div className="n-props">
              {page.date && <div className="n-prop"><span className="n-prop-k">วันที่</span><span>{thDate(page.date, "long")}</span></div>}
              {!!page.tags?.length && <div className="n-prop"><span className="n-prop-k">ประเภท</span><span>{page.tags.map((t, i) => <Pill key={i} t={t} />)}</span></div>}
              {page.sourceUrl && <div className="n-prop"><span className="n-prop-k">ต้นฉบับ</span><a href={page.sourceUrl} target="_blank" rel="noreferrer">ดูโพสต์ต้นฉบับ ↗</a></div>}
            </div>
          )}

          <Blocks blocks={page.blocks} />
        </article>

        {toc.length > 2 && (
          <aside className="n-toc" aria-label="สารบัญ">
            <p className="n-toc-h">ในหน้านี้</p>
            {toc.map((h) => <a key={h.id} href={`#${h.id}`} style={{ paddingLeft: (h.level - 1) * 12 }}>{h.text}</a>)}
          </aside>
        )}
      </div>
    </>
  );
}

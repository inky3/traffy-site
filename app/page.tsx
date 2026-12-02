import Link from "next/link";
import { getSections, getActivities, getSocial, toHref, type Section } from "@/lib/notion";
import { Embed, isSlides } from "@/components/Blocks";
import { Pill, NButton, PageLink, thDate } from "@/components/Notion";

export const revalidate = 60; // re-read Notion at most every minute (plus instant via /api/revalidate)

/* eslint-disable @next/next/no-img-element */

/** Notion inline database, gallery view */
function Gallery({ title, children, more }: { title: string; children: React.ReactNode; more?: React.ReactNode }) {
  return (
    <div className="n-db" data-reveal>
      <div className="n-db-head">
        <span className="n-db-title">{title}</span>
        <span className="n-db-view">
          <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="1.5" width="5.5" height="5.5" rx="1" /><rect x="9" y="1.5" width="5.5" height="5.5" rx="1" /><rect x="1.5" y="9" width="5.5" height="5.5" rx="1" /><rect x="9" y="9" width="5.5" height="5.5" rx="1" /></svg>
          Gallery
        </span>
      </div>
      <div className="n-gallery">{children}</div>
      {more}
    </div>
  );
}

function Card({ href, cover, title, children }: { href: string; cover: string | null; title: string; children?: React.ReactNode }) {
  return (
    <Link href={href} className="n-card">
      <div className="n-card-cover">{cover ? <img src={cover} alt="" loading="lazy" /> : null}</div>
      <div className="n-card-body">
        <div className="n-card-title">{title}</div>
        {children}
      </div>
    </Link>
  );
}

async function Activities({ s }: { s: Section }) {
  const items = await getActivities(4);
  return (
    <section id="activities">
      <h2 className="n-h1">{s.name}</h2>
      <Gallery title="ล่าสุด" more={s.link && <PageLink href={s.link}>{s.buttonText || "ดูทั้งหมด"}</PageLink>}>
        {items.map((a) => (
          <Card key={a.id} href={`/p/${a.id}`} cover={a.cover} title={a.title}>
            <div className="n-card-prop">{a.tags.slice(0, 3).map((t, i) => <Pill key={i} t={t} />)}</div>
            <div className="n-card-prop n-muted">{thDate(a.date, "long")}</div>
          </Card>
        ))}
      </Gallery>
    </section>
  );
}

async function SocialFeed({ s }: { s: Section }) {
  const items = await getSocial(4);
  return (
    <section>
      <Gallery title={s.name}>
        {items.map((n) => (
          <Card key={n.id} href={`/p/${n.id}`} cover={n.cover} title={n.title}>
            <div className="n-card-prop">{n.types.map((t, i) => <Pill key={i} t={t} />)}</div>
            <div className="n-card-prop n-muted">{n.source}</div>
            <div className="n-card-prop n-muted">{thDate(n.date, "long")}</div>
          </Card>
        ))}
      </Gallery>
    </section>
  );
}

function Images({ srcs, cols }: { srcs: string[]; cols?: number }) {
  if (!srcs.length) return null;
  return (
    <div className="n-columns n-zoom" data-reveal style={{ ["--cols" as string]: cols ?? srcs.length }}>
      {srcs.map((src, i) => <div key={i} className="n-column"><img className="n-image" src={src} alt="" loading="lazy" /></div>)}
    </div>
  );
}

function Guides({ items }: { items: Section[] }) {
  const first = items[0];
  return (
    <section>
      <h2 className="n-h1">{first.name}</h2>
      {first.subtitle && <p>{first.subtitle}</p>}
      <div className="n-columns" data-reveal style={{ ["--cols" as string]: Math.min(items.length, 2) }}>
        {items.map((s) => (
          <div key={s.id} className="n-column">
            {isSlides(s.link) || /youtu/.test(s.link) ? <Embed url={s.link} title={s.buttonText || s.name} /> : null}
            <PageLink href={s.link}>{s.buttonText || s.name}</PageLink>
          </div>
        ))}
      </div>
    </section>
  );
}

export default async function Home() {
  const all = (await getSections()).filter((s) => s.type !== "Footer link");
  const hero = all.find((s) => s.type === "Hero");
  const rest = all.filter((s) => s !== hero);
  // merge neighbouring rows of the same group-type (e.g. two audience cards)
  const groups: Section[][] = [];
  for (const s of rest) {
    const last = groups.at(-1);
    if (last && last[0].type === s.type && ["Audience card", "Guides"].includes(s.type)) last.push(s);
    else groups.push([s]);
  }

  return (
    <>
      {/* Notion page cover + icon + title */}
      <div className="n-cover"><img src={hero?.images[0] || "/brand/cover.webp"} alt={hero?.subtitle || ""} /></div>
      <article className="n-page">
        <img className="n-icon" src="/brand/icon.png" alt="" width={78} height={78} />
        <h1 className="n-title">{hero?.name || "Traffy Fondue"}</h1>
        {hero?.subtitle && <p className="n-lead">{hero.subtitle}</p>}
        <div className="n-buttons">
          {hero?.link && <NButton href={hero.link} primary>{hero.buttonText || "แจ้งปัญหา"}</NButton>}
          <NButton href="#activities">ดูความเคลื่อนไหว</NButton>
        </div>

        {groups.map((g) => {
          const s = g[0];
          switch (s.type) {
            case "Banner": return <Images key={s.id} srcs={s.images} />;
            case "Audience card": return (
              <div key={s.id} className="n-columns" data-reveal style={{ ["--cols" as string]: g.length }}>
                {g.map((a) => (
                  <div key={a.id} className="n-column">
                    {a.images[0] && <Link href={toHref(a.link)}><img className="n-image n-image-link" src={a.images[0]} alt={a.name} loading="lazy" /></Link>}
                    <NButton href={a.link}>{a.buttonText || a.name} →</NButton>
                    {a.subtitle && <p className="n-muted n-small">{a.subtitle}</p>}
                  </div>
                ))}
              </div>
            );
            case "Video": return <div key={s.id} data-reveal><hr className="n-divider" /><Embed url={s.link} title={s.name} /><hr className="n-divider" /></div>;
            case "Social feed": return <SocialFeed key={s.id} s={s} />;
            case "Activities feed": return <Activities key={s.id} s={s} />;
            case "Image grid": return s.images.length ? (
              <section key={s.id}>
                <h2 className="n-h1">{s.name}</h2>
                <Images srcs={s.images.slice(0, 2)} />
                <Images srcs={s.images.slice(2)} cols={3} />
              </section>
            ) : null;
            case "Embed": return (
              <section key={s.id}>
                <h2 className="n-h1">ตัวอย่างการใช้งานจริง</h2>
                <h3 className="n-h2"><a className="n-orange" href={s.link} target="_blank" rel="noreferrer">{s.name}</a></h3>
                {s.subtitle && <blockquote className="n-quote"><strong>{s.subtitle}</strong></blockquote>}
                <div className="n-embed" data-reveal><iframe src={s.link} title={s.name} loading="lazy" /></div>
              </section>
            );
            case "Guides": return <Guides key={s.id} items={g} />;
            default: return null;
          }
        })}
      </article>
    </>
  );
}

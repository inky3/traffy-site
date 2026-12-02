# Traffy Fondue – Astro prototype

Same Notion page, rebuilt as a static Astro site, to compare against the Notion-hosted version (Lighthouse / PageSpeed).

## How it works
`npm run build` = `node scripts/fetch.mjs && astro build`

1. **Page body** comes from [notion-api-worker](https://github.com/splitbee/notion-api-worker) (unofficial; gives the exact block data Notion uses, so the layout matches).
2. **News & Activities galleries** come from the **official Notion API** (`NOTION_TOKEN`, read-only). The worker's `/v1/table` endpoint no longer works.
3. All images are downloaded into `public/n/` during the build, so no Notion link expires.
4. The result is plain HTML/CSS in `dist/` (almost no JavaScript) – host it anywhere.

If the fetch fails, the build reuses `src/data/notion.json` (a small fixture is committed).

## Environment variables
| Name | Needed | What |
|---|---|---|
| `NOTION_TOKEN` | for galleries | official integration token (read-only) |
| `NOTION_PAGE_ID` | no | defaults to the Test page |
| `NOTION_SITE` | no | published notion.site domain, used for images and links |

## Better than the Notion site
- Static HTML, tiny JS → much faster first load
- Real `<title>`, description and share image for SEO
- Buttons any size (Notion forces a minimum)
- Click-to-zoom images, reading progress bar, back-to-top
- Columns stack on mobile

## Known limits (prototype)
- Notion **button** blocks arrive without label/action → labels set in `src/lib/notion.ts` (`BUTTONS`)
- **alias** blocks (links to another workspace) carry no title → `ALIASES`
- Sub-page links go to the published notion.site pages
- Content updates need a rebuild: add a Vercel Deploy Hook and call it from a Notion automation, or rebuild on a schedule

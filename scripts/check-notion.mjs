// Runs on a schedule (GitHub Actions). Asks Notion whether anything changed since the live
// build; only then calls the Vercel Deploy Hook. No dependencies: plain fetch.
// env: NOTION_TOKEN, VERCEL_DEPLOY_HOOK, SITE_URL (e.g. https://traffy-site.vercel.app)
const { NOTION_TOKEN, VERCEL_DEPLOY_HOOK, SITE_URL } = process.env;
if (!NOTION_TOKEN || !VERCEL_DEPLOY_HOOK || !SITE_URL) throw new Error("missing NOTION_TOKEN / VERCEL_DEPLOY_HOOK / SITE_URL");

const notion = async (path, body) => {
  const res = await fetch(`https://api.notion.com/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${NOTION_TOKEN}`, "Notion-Version": "2025-09-03", "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`notion ${path} ${res.status}: ${await res.text()}`);
  return res.json();
};

/** newest edit time across the page and the news/activities databases */
export async function latestEdit(v) {
  const times = [(await notion(`pages/${v.pageId}`)).last_edited_time];
  for (const ds of v.dataSources) {
    const r = await notion(`data_sources/${ds}/query`, { page_size: 1, sorts: [{ timestamp: "last_edited_time", direction: "descending" }] });
    if (r.results[0]) times.push(r.results[0].last_edited_time);
  }
  return times.sort().at(-1);
}

const live = await fetch(`${SITE_URL}/version.json`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
if (!live) { console.log("no version.json on the live site yet → rebuild"); }
else {
  const edited = await latestEdit(live);
  console.log(`live build fetched ${live.fetchedAt}, newest Notion edit ${edited}`);
  // Notion rounds edit times down to the minute, so compare with a minute of slack
  if (new Date(edited) < new Date(new Date(live.fetchedAt).getTime() - 60_000)) { console.log("no changes, skip"); process.exit(0); }
}
const hook = await fetch(VERCEL_DEPLOY_HOOK, { method: "POST" });
console.log("deploy hook:", hook.status);
if (!hook.ok) process.exit(1);

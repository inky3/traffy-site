// self-check: rebuild only when Notion is newer than the live build
const calls = [];
const run = async (fetchedAt, pageEdit, rowEdit) => {
  calls.length = 0;
  globalThis.fetch = async (url, o = {}) => {
    calls.push(url);
    if (url.endsWith("/version.json")) return { ok: true, json: async () => ({ fetchedAt, pageId: "p", dataSources: ["d"] }) };
    if (url.includes("/pages/")) return { ok: true, json: async () => ({ last_edited_time: pageEdit }) };
    if (url.includes("/query")) return { ok: true, json: async () => ({ results: [{ last_edited_time: rowEdit }] }) };
    return { ok: true, status: 204 }; // deploy hook
  };
  let exited = false; const ex = process.exit; process.exit = () => { exited = true; throw "exit"; };
  try { await import(`./check-notion.mjs?${Math.random()}`); } catch (e) { if (e !== "exit") throw e; }
  process.exit = ex;
  return calls.includes("https://hook");
};
Object.assign(process.env, { NOTION_TOKEN: "t", VERCEL_DEPLOY_HOOK: "https://hook", SITE_URL: "https://site" });
console.assert(await run("2026-12-03T06:00:30Z", "2026-12-03T05:50:00Z", "2026-12-03T05:40:00Z") === false, "no change → skip");
console.assert(await run("2026-12-03T06:00:30Z", "2026-12-03T05:50:00Z", "2026-12-03T06:10:00Z") === true, "new news → rebuild");
console.assert(await run("2026-12-03T06:00:30Z", "2026-12-03T06:20:00Z", "2026-12-03T05:40:00Z") === true, "page edit → rebuild");
console.log("checks done");

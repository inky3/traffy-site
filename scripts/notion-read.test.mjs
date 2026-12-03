// self-check: shared reader turns API rows/blocks into card + body data, images via the callback
import { body, row, queryRows } from "../src/lib/notion-read.mjs";
const rt = (t) => [{ plain_text: t, annotations: {} }];
const fake = {
  dataSources: {
    retrieve: async () => ({ properties: { Date: { type: "date", name: "Date" } } }),
    query: async (q) => { console.assert(q.sorts[0].property === "Date", "sorts by date"); return { results: [{ id: "a-b", properties: { Name: { type: "title", title: rt("ข่าว") }, Tags: { type: "multi_select", multi_select: [{ name: "Facebook" }, { name: "อบต.", color: "blue" }] } } }] }; },
  },
  blocks: { children: { list: async ({ block_id }) => ({ has_more: false, results: block_id === "p" ? [
    { id: "i-1", type: "image", image: { type: "file", file: { url: "https://s3/x.png" }, caption: [] } },
    { id: "t", type: "paragraph", paragraph: { rich_text: rt("<hi>") } },
  ] : [] }) } },
};
const r = row((await queryRows(fake, "ds"))[0]);
console.assert(r.id === "ab" && r.title === "ข่าว" && r.tags.length === 1 && r.tags[0].name === "อบต.", "row");
const nodes = await body(fake, "p", (url, id) => `/img/b/${id}`);
console.assert(nodes[0].src === "/img/b/i-1" && nodes[1].html === "&lt;hi&gt;", "body");
console.log("notion-read ok");
const undated = await queryRows({ dataSources: { retrieve: async () => ({ properties: { D: { type: "date", name: "D" } } }), query: async () => ({ results: [
  { id: "old", created_time: "2026-01-01T00:00:00Z", properties: { D: { date: { start: "2026-11-01" } } } },
  { id: "new", created_time: "2026-12-03T07:00:00Z", properties: { D: { date: null } } },
] }) } }, "ds");
console.assert(undated[0].id === "new", "undated new post comes first");
console.log("sort ok");

#!/usr/bin/env node
/**
 * Sends every address in the sitemap to IndexNow (Bing, Yandex, Naver, Seznam; Copilot and
 * ChatGPT search read Bing's index), so they fetch the pages now instead of at their next crawl.
 * Run it once after a release that changes many pages. Google does not use IndexNow: submit the
 * sitemap in Search Console instead. Node 18 or later, no dependencies.
 *
 *   node indexnow.mjs --site https://example.com              key from ./public/<32 hex>.txt
 *   node indexnow.mjs --site https://example.com --key <key>
 *   node indexnow.mjs --site https://example.com --dry        list what would be sent
 *
 * The key file must already be live at <site>/<key>.txt with the key as its body.
 */
import { readdir } from "node:fs/promises";

const args = process.argv.slice(2);
const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const SITE = (arg("--site") ?? "").replace(/\/$/, "");
const dry = args.includes("--dry");
if (!/^https:\/\//.test(SITE)) {
  console.error("Usage: node indexnow.mjs --site https://example.com [--key <key>] [--public ./public] [--dry]");
  process.exit(2);
}

let key = arg("--key");
if (!key) {
  const dir = arg("--public") ?? "public";
  const files = await readdir(dir).catch(() => []);
  key = files.map((f) => f.match(/^([a-f0-9]{32})\.txt$/)?.[1]).find(Boolean);
}
if (!key) throw new Error("No key: pass --key or put <32 hex>.txt in ./public (or --public <dir>)");
const live = await fetch(`${SITE}/${key}.txt`).then((r) => (r.ok ? r.text() : ""));
if (live.trim() !== key) throw new Error(`${SITE}/${key}.txt does not return the key yet: deploy it first`);

const decode = (s) => s.replace(/&amp;/g, "&");
const locs = async (url) => [...(await (await fetch(url)).text()).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => decode(m[1]));
const robots = await fetch(`${SITE}/robots.txt`).then((r) => r.text()).catch(() => "");
const sitemap = robots.match(/^Sitemap:\s*(\S+)/im)?.[1] ?? `${SITE}/sitemap.xml`;
const top = await locs(sitemap);
const isIndex = top.every((u) => /\.xml(\?|$)/.test(u));
const urls = [];
if (isIndex) for (const child of top) urls.push(...(await locs(child)));
else urls.push(...top);
const list = [...new Set(urls.filter((u) => u.startsWith(SITE)))];

console.log(`${list.length} addresses from ${sitemap}`);
if (dry) {
  console.log(list.slice(0, 10).join("\n"), list.length > 10 ? "\n..." : "");
  process.exit(0);
}
let ok = true;
for (let i = 0; i < list.length; i += 10_000) {
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(SITE).hostname, key, keyLocation: `${SITE}/${key}.txt`, urlList: list.slice(i, i + 10_000) }),
  });
  // 200 and 202 both mean accepted (202: the key is still being checked).
  console.log(`IndexNow answered ${res.status} ${res.statusText} for ${Math.min(10_000, list.length - i)} addresses`);
  ok &&= res.ok;
}
process.exit(ok ? 0 : 1);

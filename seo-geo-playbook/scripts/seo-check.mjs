#!/usr/bin/env node
/**
 * SEO and GEO check for a live site or a preview. Reads robots.txt and the sitemaps, fetches
 * every page and fails when something that keeps the site in search results, AI answers or link
 * previews is broken. Node 18 or later, no dependencies.
 *
 *   node seo-check.mjs --site https://example.com                    every page of production
 *   node seo-check.mjs --site https://example.com --sample 40        40 product pages plus every other page
 *   node seo-check.mjs --site https://example.com --base https://preview.example.dev
 *   node seo-check.mjs --site https://example.com --save             also record a snapshot
 *   node seo-check.mjs --site https://example.com --feed /feeds/google.xml
 *
 * Options:
 *   --site <origin>      production origin; canonicals must point here (required)
 *   --base <origin>      origin to fetch from (a preview); defaults to --site
 *   --sample <n>         check about n product pages instead of all of them
 *   --save               write the snapshot when the run finds no problems
 *   --snapshot <file>    snapshot location (default ./seo-snapshot.json)
 *   --feed <path>        Merchant Center feed to check for completeness
 *   --concurrency <n>    parallel fetches (default 4)
 *
 * With a previous snapshot for the same base it reports the changes that remove pages from
 * search without anyone noticing: a page that turned noindex, a canonical that moved, a 200 that
 * became an error, a page that left the sitemap, a sitemap that shrank. Run before and after every
 * deploy. A failing run is never saved as the snapshot.
 */
import { readFile, writeFile } from "node:fs/promises";

const args = process.argv.slice(2);
const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const SITE = (arg("--site") ?? "").replace(/\/$/, "");
if (!/^https?:\/\//.test(SITE)) {
  console.error("Usage: node seo-check.mjs --site https://example.com [--base <origin>] [--sample n] [--save] [--feed /path]");
  process.exit(2);
}
const base = (arg("--base") ?? SITE).replace(/\/$/, "");
const preview = base !== SITE;
const sample = arg("--sample") ? Number(arg("--sample")) : Infinity;
const save = args.includes("--save");
const snapshotFile = arg("--snapshot") ?? "seo-snapshot.json";
const feedPath = arg("--feed");
const concurrency = Number(arg("--concurrency") ?? 4);
const UA = "Mozilla/5.0 (compatible; seo-check/1.0)";

const ORG_TYPES = new Set(["Organization", "Corporation", "OnlineStore", "OnlineBusiness", "Store", "LocalBusiness", "Person", "NGO", "EducationalOrganization", "MedicalOrganization"]);
const PAGE_TYPE = /Page$/;

const problems = [];
const notes = [];
const fail = (where, what) => problems.push(`${where}: ${what}`);
const note = (where, what) => notes.push(`${where}: ${what}`);

async function get(path, headers = {}) {
  const url = /^https?:/.test(path) ? path : base + path;
  try {
    const res = await fetch(url, { redirect: "manual", headers: { "User-Agent": UA, ...headers } });
    return { status: res.status, headers: res.headers, text: await res.text() };
  } catch (e) {
    return { status: 0, headers: new Headers(), text: "", error: String(e) };
  }
}

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, "i"))?.[1] ?? tag.match(new RegExp(`\\s${name}\\s*=\\s*'([^']*)'`, "i"))?.[1];
const typesOf = (n) => [].concat(n?.["@type"] ?? []).map(String);

/** Every {"@id": ...} that only points somewhere must point at a node defined on the same page. */
function danglingIds(nodes) {
  const defined = new Set();
  const referenced = new Set();
  const walk = (value) => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!value || typeof value !== "object") return;
    const keys = Object.keys(value);
    if (value["@id"]) (keys.length === 1 ? referenced : defined).add(value["@id"]);
    for (const k of keys) walk(value[k]);
  };
  walk(nodes);
  return [...referenced].filter((id) => !defined.has(id));
}

function readPage(html) {
  const end = html.search(/<\/head>/i);
  const head = end > 0 ? html.slice(0, end) : html;
  const meta = {};
  for (const tag of head.match(/<meta\s[^>]*>/gi) ?? []) {
    const key = attr(tag, "name") ?? attr(tag, "property");
    if (key) (meta[key.toLowerCase()] ??= []).push(decode(attr(tag, "content") ?? ""));
  }
  const links = (head.match(/<link\s[^>]*>/gi) ?? []).map((t) => ({ rel: (attr(t, "rel") ?? "").toLowerCase(), href: attr(t, "href") ?? "", type: attr(t, "type") ?? "" }));
  const blocks = [...html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  const nodes = [];
  let broken = 0;
  for (const b of blocks) {
    try {
      const d = JSON.parse(b);
      for (const item of [].concat(d)) nodes.push(...(item["@graph"] ?? [item]));
    } catch {
      broken++;
    }
  }
  return {
    title: decode(head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").trim(),
    canonical: links.find((l) => l.rel === "canonical")?.href ?? "",
    markdown: links.find((l) => l.rel === "alternate" && l.type === "text/markdown")?.href,
    meta,
    nodes,
    broken,
    h1: (html.match(/<h1[\s>]/gi) ?? []).length,
    imgsNoAlt: (html.match(/<img\b(?![^>]*\salt\s*=)[^>]*>/gi) ?? []).length,
  };
}

async function pool(list, size, work) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, list.length) }, async () => { while (next < list.length) await work(list[next++]); }));
}

// ---------- robots.txt ----------
const robots = await get("/robots.txt");
if (robots.status !== 200) fail("/robots.txt", `status ${robots.status}`);
const groupsTxt = robots.text.split(/\n\s*\n/);
const star = groupsTxt.find((g) => /^User-agent:\s*\*\s*$/im.test(g)) ?? "";
const blocksAll = /^Disallow:\s*\/\s*$/im.test(star);
if (!preview && blocksAll) fail("/robots.txt", "blocks the whole site");
if (!preview && !new RegExp(`^Sitemap:\\s*${SITE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/\\S+`, "im").test(robots.text)) fail("/robots.txt", "no Sitemap line for the production origin");
if (preview && !blocksAll) fail("/robots.txt", "a preview host must disallow everything");
const disallowed = [...robots.text.matchAll(/^Disallow:[ \t]*(\S+)[ \t]*$/gim)].map((m) => m[1]).filter((r) => r !== "/" || !preview);

// ---------- sitemaps ----------
const locs = (xml) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => decode(m[1]));
const sitemapUrl = robots.text.match(/^Sitemap:\s*(\S+)/im)?.[1] ?? `${SITE}/sitemap.xml`;
const sitemapPath = new URL(sitemapUrl).pathname;
const root = await get(sitemapPath);
if (root.status !== 200) fail(sitemapPath, `status ${root.status}`);
const groups = {};
if (/<sitemapindex/i.test(root.text)) {
  for (const child of locs(root.text)) {
    const path = new URL(child).pathname;
    const res = await get(path);
    if (res.status !== 200) fail(path, `status ${res.status}`);
    groups[path] = [...res.text.matchAll(/<url>\s*<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => new URL(decode(m[1])).pathname);
  }
} else {
  groups[sitemapPath] = [...root.text.matchAll(/<url>\s*<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => new URL(decode(m[1])).pathname);
}
for (const [file, list] of Object.entries(groups)) {
  if (!list.length) fail(file, "lists no addresses");
  const dupes = list.length - new Set(list).size;
  if (dupes) fail(file, `${dupes} duplicate address(es)`);
}
const all = [...new Set(Object.values(groups).flat())];
const productFiles = Object.keys(groups).filter((k) => /product/i.test(k));
const productSet = new Set(productFiles.flatMap((k) => groups[k]));
const others = all.filter((p) => !productSet.has(p));
const products = [...productSet];
const step = Math.max(1, Math.floor(products.length / Math.min(sample, products.length || 1)));
const paths = [...others, ...products.filter((_, n) => n % step === 0)];

if (!preview) {
  for (const rule of new Set(disallowed)) {
    const prefix = rule.replace(/\*.*$/, "").replace(/\$$/, "");
    if (!prefix) continue;
    const hit = all.filter((p) => p.startsWith(prefix));
    if (hit.length) fail("/robots.txt", `"Disallow: ${rule}" blocks ${hit.length} sitemap page(s), such as ${hit[0]}`);
  }
}

// ---------- pages ----------
const pages = {};
const titles = new Map();
const descriptions = new Map();
let orgSeen = false;
let firstProduct = null;
await pool(paths, concurrency, async (path) => {
  const res = await get(path);
  const page = { status: res.status };
  pages[path] = page;
  if (res.status !== 200) return fail(path, `status ${res.status}${res.headers.get("location") ? ` to ${res.headers.get("location")}` : ""}`);
  const h = readPage(res.text);
  const robotsMeta = (h.meta.robots ?? []).join(",");
  Object.assign(page, { title: h.title, canonical: h.canonical, robots: robotsMeta });
  const want = SITE + (path === "/" ? "" : path);
  if (h.canonical.replace(/\/$/, "") !== want.replace(/\/$/, "")) fail(path, `canonical is ${h.canonical || "missing"}`);
  if (/noindex/i.test(robotsMeta)) fail(path, "noindex on a page in the sitemap");
  if (!preview && /noindex/i.test(res.headers.get("x-robots-tag") ?? "")) fail(path, "X-Robots-Tag noindex on a page in the sitemap");
  if (!h.title) fail(path, "no title");
  else if (h.title.length > 70) note(path, `title is ${h.title.length} characters`);
  const desc = h.meta.description?.[0] ?? "";
  if (!desc) fail(path, "no meta description");
  else if (desc.length > 165) fail(path, `description is ${desc.length} characters`);
  for (const key of ["og:title", "og:description", "og:image", "og:url", "og:type", "twitter:card"]) if (!h.meta[key]) fail(path, `no ${key}`);
  if (h.meta["og:image"] && !h.meta["og:image:width"]) note(path, "og:image without og:image:width and height");
  // theme-color and og:image:* repeat legitimately (light and dark, several images).
  for (const [key, values] of Object.entries(h.meta)) if (values.length > 1 && !/^(theme-color|og:image|og:locale:alternate)/.test(key)) fail(path, `${key} appears ${values.length} times`);
  if (h.broken) fail(path, `${h.broken} JSON-LD block(s) do not parse`);
  if (!h.nodes.length) fail(path, "no structured data");
  else if (!h.nodes.some((n) => typesOf(n).some((t) => PAGE_TYPE.test(t) || t === "WebSite"))) note(path, "no WebPage node in the structured data");
  if (h.nodes.some((n) => typesOf(n).some((t) => ORG_TYPES.has(t)))) orgSeen = true;
  for (const id of danglingIds(h.nodes)) fail(path, `structured data points at ${id}, which the page does not define`);
  for (const n of h.nodes) {
    const t = typesOf(n);
    if (t.includes("FAQPage") || t.includes("HowTo")) note(path, `${t.join("/")} markup: no longer shown as a rich result`);
    if (t.includes("AggregateOffer") || n.offers?.["@type"] === "AggregateOffer") fail(path, "AggregateOffer is not eligible for merchant listings; use an Offer per variant");
  }
  if (h.h1 !== 1) fail(path, `${h.h1} h1 elements`);
  if (h.imgsNoAlt) note(path, `${h.imgsNoAlt} image(s) without an alt attribute`);
  titles.set(h.title, [...(titles.get(h.title) ?? []), path]);
  if (desc) descriptions.set(desc, [...(descriptions.get(desc) ?? []), path]);

  const product = h.nodes.find((n) => typesOf(n).includes("ProductGroup") || (typesOf(n).includes("Product") && n.offers));
  if (productSet.has(path) && !product) return fail(path, "no Product or ProductGroup in the structured data");
  if (!product) return;
  firstProduct ??= { path, markdown: h.markdown, image: h.meta["og:image"]?.[0] };
  if (!product.image || (Array.isArray(product.image) && !product.image.length)) note(path, "product without an image: not eligible for merchant listings or feeds");
  const variants = product.hasVariant ?? [];
  const offers = variants.length ? variants.map((v) => v.offers) : [].concat(product.offers ?? []);
  if (!offers.length) fail(path, "product without offers");
  for (const o of offers) {
    if (!(Number(o?.price) > 0) || !o?.priceCurrency) fail(path, "an offer without a price above zero and a currency");
    if (!o?.availability) fail(path, "an offer without availability");
    if (!o?.shippingDetails) fail(path, "an offer without shippingDetails");
    if (!o?.hasMerchantReturnPolicy) fail(path, "an offer without hasMerchantReturnPolicy");
  }
  if (variants.length) {
    if (new Set(variants.map((v) => v.sku)).size !== variants.length) fail(path, "variants share a SKU");
    const urls = variants.map((v) => v.offers?.url).filter(Boolean);
    if (new Set(urls).size !== variants.length) fail(path, "variants do not each have their own offer url (use ?variant=<sku>)");
    const axis = (product.variesBy ?? []).map((u) => String(u).split("/").pop());
    for (const a of axis) {
      const values = variants.map((v) => JSON.stringify(v[a] ?? null));
      if (new Set(values).size !== values.length) fail(path, `two variants share the same ${a}`);
    }
  }
  if (h.meta["og:type"]?.[0] !== "product") note(path, "og:type is not product");
  if (!h.meta["product:price:amount"]) note(path, "no product:price:amount");
});
for (const [title, where] of titles) if (title && where.length > 1) fail(where.slice(0, 5).join(", "), `${where.length} pages share the title "${title}"`);
for (const [d, where] of descriptions) if (where.length > 1) note(where.slice(0, 5).join(", "), `${where.length} pages share one description`);
if (!orgSeen) fail("structured data", "no page names the organization, store or person behind the site");

// ---------- files ----------
for (const [path, type, required] of [["/llms.txt", "text/", false], ["/favicon.ico", "image", true], ["/manifest.webmanifest", "json", false]]) {
  const res = await get(path);
  const ok = res.status === 200 && (res.headers.get("content-type") ?? "").includes(type);
  if (!ok) (required ? fail : note)(path, res.status === 200 ? `content type ${res.headers.get("content-type")}` : `status ${res.status}`);
}
if (feedPath) {
  const feed = await get(feedPath);
  const groupsInFeed = new Set([...feed.text.matchAll(/<g:item_group_id>([^<]+)<\/g:item_group_id>/g)].map((m) => m[1]));
  const itemsInFeed = (feed.text.match(/<item>/g) ?? []).length;
  if (feed.status !== 200) fail(feedPath, `status ${feed.status}`);
  else if (!feed.text.trimEnd().endsWith("</rss>")) fail(feedPath, "the file is cut short");
  else {
    // Counted by product, not by variant: thousands of variants would hide the loss of most products.
    const counted = groupsInFeed.size || itemsInFeed;
    if (products.length && counted < products.length * 0.95) fail(feedPath, `${counted} products in the feed for ${products.length} in the sitemap`);
    const ids = [...feed.text.matchAll(/<g:id>([^<]+)<\/g:id>/g)].map((m) => m[1]);
    if (new Set(ids).size !== ids.length) fail(feedPath, "duplicate g:id values");
  }
}
if (firstProduct?.markdown) {
  const md = await get(new URL(firstProduct.markdown, base).pathname);
  if (md.status !== 200 || !/^#\s/m.test(md.text)) fail(firstProduct.markdown, `Markdown copy answers ${md.status}`);
}
if (firstProduct?.image) {
  const url = firstProduct.image.replace(SITE, base);
  try {
    const res = await fetch(url, { headers: { "User-Agent": "WhatsApp/2.23.20.0" } });
    const bytes = (await res.arrayBuffer()).byteLength;
    if (res.status !== 200) fail(url, `preview image status ${res.status}`);
    else if (bytes > 600_000) fail(url, `preview image is ${bytes} bytes, over WhatsApp's 600 KB`);
  } catch (e) {
    fail(url, `preview image could not be fetched: ${e}`);
  }
}

if (!preview) {
  // The crawlers that decide whether the site appears in search, AI answers and previews must get the page.
  for (const bot of ["Googlebot", "bingbot", "OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "facebookexternalhit", "WhatsApp", "Twitterbot", "LinkedInBot"]) {
    const res = await get("/", { "User-Agent": `Mozilla/5.0 (compatible; ${bot}/1.0)` });
    if (res.status !== 200) fail("/", `${bot} gets status ${res.status}`);
  }
  const probe = others.find((p) => p !== "/" && /^\/[a-z0-9-/]+$/.test(p));
  if (probe) {
    for (const from of [`${probe}/`, probe.replace(/[a-z]/, (c) => c.toUpperCase())]) {
      const res = await get(from);
      const to = res.headers.get("location") ? new URL(res.headers.get("location"), base).pathname : "";
      if (res.status !== 301 && res.status !== 308) fail(from, `expected a permanent redirect to ${probe}, got ${res.status}`);
      else if (to !== probe) fail(from, `redirects to ${to}, not ${probe}`);
    }
  }
  const missing = await get("/seo-check-no-such-page-" + Date.now());
  if (missing.status !== 404 && missing.status !== 410) fail("missing page", `answers ${missing.status}, expected 404`);
} else {
  const h = await get("/");
  if (!/noindex/i.test(h.headers.get("x-robots-tag") ?? "")) fail("/", "a preview host must send X-Robots-Tag: noindex");
}

// ---------- compare with the last snapshot ----------
const snapshot = { base, at: new Date().toISOString(), robotsBlocksAll: blocksAll, counts: Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.length])), pages };
let previous = null;
try {
  previous = JSON.parse(await readFile(snapshotFile, "utf8"));
} catch {}
const comparable = previous && previous.base === base;
if (comparable) {
  for (const [path, was] of Object.entries(previous.pages)) {
    const now = pages[path];
    if (!now) {
      if (sample === Infinity) fail(path, "was in the sitemap at the last snapshot and is no longer listed");
      continue;
    }
    if (was.status === 200 && now.status !== 200) fail(path, `was 200, now ${now.status}`);
    if (was.canonical && now.canonical && was.canonical !== now.canonical) fail(path, `canonical changed from ${was.canonical} to ${now.canonical}`);
    if (!/noindex/i.test(was.robots ?? "") && /noindex/i.test(now.robots ?? "")) fail(path, "turned noindex");
  }
  for (const [file, n] of Object.entries(previous.counts)) {
    const now = snapshot.counts[file] ?? 0;
    if (now < n * 0.9) fail(file, `lists ${now} addresses, down from ${n}`);
  }
  if (!previous.robotsBlocksAll && blocksAll) fail("/robots.txt", "now blocks the whole site");
}
const saved = save && !problems.length;
if (saved) await writeFile(snapshotFile, JSON.stringify(snapshot));

const counts = Object.entries(snapshot.counts).map(([k, v]) => `${k} ${v}`).join(", ");
console.log(`${base}: checked ${paths.length} pages (${counts})${comparable ? `, compared with the snapshot of ${previous.at.slice(0, 10)}` : ""}${saved ? ", snapshot saved" : save ? ", snapshot not saved because of the problems below" : ""}`);
if (notes.length) {
  console.log(`\n${notes.length} note(s):`);
  for (const n of notes.slice(0, 30)) console.log(`  - ${n}`);
  if (notes.length > 30) console.log(`  ... and ${notes.length - 30} more`);
}
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems.slice(0, 80)) console.log(`  - ${p}`);
  if (problems.length > 80) console.log(`  ... and ${problems.length - 80} more`);
  process.exit(1);
}
console.log("\nNo problems found.");

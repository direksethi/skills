---
name: seo-geo-playbook
description: Use when asked to make a website or online shop visible in Google, Bing, AI assistants (ChatGPT, Claude, Perplexity, Gemini, Copilot) or link previews (WhatsApp, iMessage, Facebook, X, Slack), for an SEO or GEO pass, an SEO audit, structured data or schema.org JSON-LD, merchant listings, product feeds, llms.txt, robots.txt for AI crawlers, sitemaps, IndexNow, Open Graph preview cards, or setting up Search Console, Merchant Center and Bing Webmaster Tools. Also when a site "does not show up in ChatGPT" or product pages are not eligible for merchant listings.
---

# SEO and GEO playbook

A complete, technical pass that makes a site as visible as it can be in search engines, AI assistants and link previews, without changing anything a visitor sees. Built from a real production rollout on a shop of about 650 products and 8,600 sizes, verified on the live site and in the search accounts.

**Core principle:** machines read the head, the structured data, a few files at the site root, the response headers and a product feed. All of that can be made complete and correct while the visible page stays byte-for-byte the same. Every fact a machine reads (price, stock, shipping, returns) must equal what the page and the policies say, because Google compares them.

## Order of work

Do the phases in order. Each one depends on the one before.

| Phase | What | Reference |
| --- | --- | --- |
| 0. Audit and baseline | Crawl every address, record status, canonical, robots, title, description, OG tags, JSON-LD types, h1 count. Save visible page bodies of each page type. Back up the source if it is not in git. | [references/audit.md](references/audit.md) |
| 1. Head of every page | One head builder per indexable route: title, description, robots, canonical, Open Graph, X card, verification tags. No tag twice. | [references/head-tags.md](references/head-tags.md) |
| 2. Structured data | One connected JSON-LD `@graph` per page with `@id` links. Shops: `ProductGroup` with an `Offer` per variant, shipping and return policy. | [references/structured-data.md](references/structured-data.md) |
| 3. Link preview cards | 1200 x 630 card per page type (per product for shops), under 600 KB, icons and manifest. | [references/link-previews.md](references/link-previews.md) |
| 4. Files for crawlers and assistants | robots.txt with named AI crawler groups, sitemap index, llms.txt, Markdown copies of key pages, IndexNow, security.txt. | [references/crawler-files.md](references/crawler-files.md) |
| 5. Feeds (shops only) | Google Merchant Center XML feed, one item per variant; OpenAI product feed. Never serve a short feed. | [references/feeds.md](references/feeds.md) |
| 6. Redirects, headers, crawl hygiene | 301 for trailing slash and capitals, noindex headers on private paths, preview hosts noindex and disallowed, long cache on hashed assets. | [references/crawler-files.md](references/crawler-files.md) |
| 7. Automated check | `node scripts/seo-check.mjs --site https://example.com` before and after every deploy, with a saved snapshot. | [scripts/seo-check.mjs](scripts/seo-check.mjs) |
| 8. Search accounts | Search Console, Merchant Center, Bing Webmaster Tools, Microsoft Merchant Center, Pinterest. Needs the owner's accounts. | [references/accounts.md](references/accounts.md) |
| 9. Measure and grow | Indexing requests, buyer-question tests in assistants, then new pages people search right before buying. | [references/accounts.md](references/accounts.md) |

## Rules that hold in every phase

- **Nothing visible changes** unless the owner approves it. Prove it: diff the server-rendered body of each page type before and after, with `<script type="application/ld+json">` blocks removed first (some frameworks, such as the Next.js App Router, render JSON-LD in the body). Tell the owner about the three changes that touch what a visitor could notice: new titles show in the browser tab; `?variant=<sku>` addresses open a product with that option chosen (a visitor only lands on one from a shared link or a shopping result); a missing `alt` gets filled.
- **Facts come from the live data**, never typed into templates. Shipping rates, prices, stock, catalogue counts and dates are read from the same source checkout uses, so markup, feeds and llms.txt cannot drift.
- **One address per page.** Canonical points at itself; every other spelling (trailing slash, capitals, old platform paths) answers 301 to it.
- **Fail closed on generated files.** A feed or sitemap built from a partial read is never served or cached; serve the last good copy or a 503.
- **Preview deployments are invisible to search.** Any host other than production sends `X-Robots-Tag: noindex, nofollow` and a robots.txt that disallows everything.
- **Check, deploy, check again.** Run the check against the preview, deploy, run it against production with `--save`.

## Do not add (retired, forbidden or useless)

| Item | Why not |
| --- | --- |
| `AggregateOffer` on product pages | Not eligible for Google merchant listings. Use a `Product` per variant, each with its own `Offer`. |
| `FAQPage` markup | Google limited FAQ rich results to government and health sites in 2023 and has since dropped them. If the owner asks for it, explain this; keep the visible FAQ as plain HTML (assistants read it) and include it in the page's Markdown copy. |
| `HowTo` markup | Rich result retired in 2023. |
| `SearchAction` (sitelinks search box) | Retired in 2024. |
| Review stars for the business itself, hard-coded ratings | Google treats self-serving reviews as spam. Mark up only real reviews of that exact product. |
| `<meta name="keywords">`, hidden heading text | Ignored, or a spam signal. |
| `changefreq`, `priority`, `lastmod` set to today | Ignored, or teaches Google to distrust your dates. Give `lastmod` only when you store a real modification time. |
| SVG as the only favicon | Google's result icon needs a square of at least 48 px (a multiple of 48). Ship `favicon.ico` and PNGs; keep SVG as an extra. |
| Blocking a page in robots.txt to deindex it | A blocked page cannot be read, so its `noindex` is never seen. Use `noindex` and leave it crawlable. |
| A combined `"purpose": "any maskable"` icon | Renders badly in one of the two contexts. Ship separate icons. |

## What to expect about AI assistants

- Google says AI Overviews and AI Mode need no special markup. For shops, what it names is a Merchant Center feed. Everything in phases 1 to 5 is what makes a site readable to all of them.
- Bing's index feeds Copilot and is one of the sources behind ChatGPT search (which also crawls with OAI-SearchBot). Bing Webmaster Tools plus IndexNow is the fastest way into both.
- llms.txt is ignored by Google but read by other assistants and agents. It is cheap: generate it from live data.
- Assistants quote what they can fetch quickly as text. Server-rendered HTML, full snippets allowed (`max-snippet:-1`), and a Markdown copy of product pages make the facts easy to lift.

## Quick reference: files a finished site serves

```
/robots.txt                    rules + named AI crawler groups + Sitemap line
/sitemap.xml                   sitemap index
/sitemaps/pages.xml            static pages
/sitemaps/categories.xml       listing pages (shops)
/sitemaps/products.xml         product pages, each with its main image
/feeds/google.xml              Merchant Center feed, one item per variant (shops)
/feeds/openai.jsonl            OpenAI product feed (shops)
/llms.txt  /llms-full.txt      who you are, dated facts, every section with its address
/<product-path>.md             Markdown copy of a product page (the page's own path plus .md)
/<indexnow-key>.txt            IndexNow key
/.well-known/security.txt
/favicon.ico  /icon-192.png  /icon-512.png  /icon-maskable-512.png  /apple-touch-icon.png
/manifest.webmanifest
/og/...                        1200 x 630 preview cards
```

## Scripts

- `node scripts/seo-check.mjs --site https://example.com [--base <preview>] [--sample 40] [--save]`: fails on anything that drops pages from search or previews. Node 18 or later, no dependencies.
- `node scripts/indexnow.mjs --site https://example.com [--dry]`: sends every sitemap address to IndexNow. Reads the key from `public/<32 hex>.txt` or `--key`.

## International sites

- One language and one currency, shipping everywhere: no hreflang. Set `og:locale` and `inLanguage` to the real language, and use the shop's real currency everywhere.
- Several languages or regional versions: each version has its own address, a self canonical, and reciprocal `hreflang` links (plus `x-default`) in the head or the sitemap. Feeds and structured data carry the currency of that version.
- Merchant Center decides per country whether a currency is accepted; see accounts.md.

## Framework notes

- Next.js App Router: build `generateMetadata` from the one head builder; `app/robots.ts` and `app/sitemap.ts` or route handlers for the files; `middleware.ts` for redirects and the preview-host header; a rewrite from `/:path*.md` to a route handler for Markdown copies.
- Vercel: `*.vercel.app` previews already send `X-Robots-Tag: noindex`, but branch aliases on a custom domain do not. Keep the hostname guard.
- Workers and other edge runtimes: the same middleware pattern; serve static icons and cards with a `_headers` file or equivalent.
- 301 and 308 are both permanent and both fine. 302 and 307 are not.

## Common mistakes

- Writing shipping or return terms into markup that differ from the published policy. Google compares them and can disapprove every product.
- Giving variants a shared address. Google requires each variant to be reachable directly: `?variant=<sku>` that opens the page with that option chosen, canonical unchanged.
- Product descriptions in the feed that trip policy filters (substance names read as medicine, for example). Filter the feed text, not the page.
- Reading account state from a page that still shows an earlier panel. Reload before reading any result in Search Console.
- Forgetting that the dev server or a preview host can be crawled. Guard by hostname, not by environment variable alone.
- Saving a check snapshot from a failing run: later runs then accept the broken state as the baseline.

# Phases 4 and 6: files for crawlers and assistants, redirects and headers

Every file here is generated from live data on request (and cached), never hand-edited, so it cannot go stale.

## robots.txt

A crawler that finds a group naming it ignores the `*` group, so each named group repeats the rules.

```
# https://example.com
# One line about what the site is.
# For AI assistants: https://example.com/llms.txt

User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=yes
Allow: /
Disallow: /account
Disallow: /cart
Disallow: /checkout
Disallow: /api/

# AI search and assistants
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: PerplexityBot
User-agent: Perplexity-User
User-agent: Applebot
User-agent: DuckAssistBot
User-agent: Amazonbot
User-agent: meta-externalfetcher
User-agent: MistralAI-User
Allow: /
Disallow: /account
Disallow: /cart
Disallow: /checkout
Disallow: /api/

# AI model training
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: meta-externalagent
User-agent: CCBot
User-agent: Bytespider
User-agent: cohere-ai
Allow: /
Disallow: /account
Disallow: /cart
Disallow: /checkout
Disallow: /api/

Sitemap: https://example.com/sitemap.xml
```

- `Content-Signal` comes from Cloudflare's Content Signals Policy, not the robots.txt standard. Crawlers that do not know it ignore the line.
- Training access is the owner's decision. If they decline, move the training group to `Disallow: /` and set `ai-train=no`; keep the search group open, or the site disappears from assistant answers.
- Do not block a page you want deindexed: give it `noindex` and leave it crawlable.
- Check the CDN does not inject its own robots rules or challenge bots (Cloudflare: Bot Fight Mode, "Block AI bots", managed robots.txt).
- On any host other than production, answer `User-agent: *` / `Disallow: /`.

## Sitemaps

An index pointing at one file per page type, so Search Console reports each separately:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap><loc>https://example.com/sitemaps/pages.xml</loc></sitemap>
  <sitemap><loc>https://example.com/sitemaps/categories.xml</loc></sitemap>
  <sitemap><loc>https://example.com/sitemaps/products.xml</loc></sitemap>
</sitemapindex>
```

Product entries carry their main image for image search:

```xml
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url><loc>https://example.com/rings/silver-band</loc><image:image><image:loc>https://example.com/img/1.jpg</image:loc></image:image></url>
</urlset>
```

- Only canonical addresses that answer 200 and are indexable.
- No `priority`, no `changefreq`. `lastmod` only from a real stored modification time.
- 50,000 addresses or 50 MB per file at most; split further if needed.
- XML-escape every value, and strip control characters.

## llms.txt and llms-full.txt

Markdown, generated from the live data. Structure (llmstxt.org):

```markdown
# Example

> One paragraph: who you are, what you sell or do, where, for whom, currency.

Base URL: https://example.com/

Facts, generated from the live catalogue on 2026-12-07:

- Seller: Example Co., City, Country. Trading since 2015.
- What it sells: ...
- Catalogue: 650 products in 12 categories.
- Prices: 2 to 900 USD per item.
- Shipping: worldwide. Standard 15 USD (12 to 15 business days); Expedited 60 USD (5 to 7 business days).
- Returns: 14 days, customer pays return postage unless faulty.
- Payment: cards, Apple Pay, PayPal.
- Contact: hello@example.com

Product pages are at /category/sub/item. Appending .md returns the same page as Markdown.

## Categories

- [Rings](https://example.com/rings): 120 products
  - [Silver bands](https://example.com/rings/silver): 40 products

## Policies

- [Shipping](https://example.com/policies/shipping)
- [Returns](https://example.com/policies/returns)
```

`llms-full.txt` lists every product with its address, price range and stock. Never print a price range when no prices were read.

## Markdown copies of key pages

Serve `<page>.md` for each product (or article): title, a table of variants with price, stock and SKU, the description as plain text, shipping and returns with links. Announce it from the page with `<link rel="alternate" type="text/markdown" href="...md">`, and send `Link: <page>; rel="canonical"` on the Markdown response so it never competes with the page.

## IndexNow

Bing, Yandex, Naver and Seznam fetch changed addresses within minutes. Copilot and ChatGPT search read Bing's index. Google does not take part.

1. Generate a 32-character hex key, serve it at `/<key>.txt` (body: the key).
2. After a release that changes many pages: `node scripts/indexnow.mjs --site https://example.com`.
3. Day to day, from the code path that publishes catalogue changes: compare a fingerprint per address (title, price range, stock, image) with the one stored at the last send, and POST only the addresses that were added, changed or removed:

```js
await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: "example.com", key, keyLocation: `https://example.com/${key}.txt`, urlList }),
});
```

- Store the new fingerprints only when the engine answered 2xx, so a failed send is retried next time.
- If the stored state cannot be read, send nothing and keep it: never overwrite it with the current state.
- Write nothing when no address changed.
- 200 and 202 both mean accepted.

## security.txt

`/.well-known/security.txt` with `Contact:`, `Expires:` (within a year), `Preferred-Languages:`, `Canonical:`.

## Redirects

- One hop from http and www to the canonical host.
- Trailing slash and capital letters in page paths: 301 (or 308) to the plain lower-case path, query string kept. Skip private paths with tokens and file paths (a missing `/Logo.PNG` should 404, not redirect).
- Old platform paths (for example Shopify `/collections/all`, `/products/<handle>`) 301 to their real equivalents, never to a page that does not exist.
- Real 404 status for missing pages.

## Response headers

- `X-Robots-Tag: noindex` on account, cart, checkout, API, internal brand or style guide pages.
- Every host other than production: `X-Robots-Tag: noindex, nofollow` on every response. Decide by comparing the request hostname with the production hostname.
- Hashed build assets: `Cache-Control: public, max-age=31536000, immutable`. Preview cards and icons: a day in browsers, longer at the edge.
- Feeds: `X-Robots-Tag: noindex` (they are for machines, not results).

## Fail closed

A sitemap, feed or llms file built from a partial or empty read must never be served or cached:

- Treat an empty catalogue as a failed read.
- Count what you expected against what you built; throw if short.
- Cache each good build twice: under the current data version, and as "last good". On failure serve the last good copy, or 503 with `Retry-After` when there is none.

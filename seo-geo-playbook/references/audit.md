# Phase 0: audit and baseline

Do this before editing anything. The baseline is what later proves that nothing visible changed and that no page was lost.

## Backup

If the project is not in git, archive the source first (`tar czf ../site-before-seo-YYYY-MM-DD.tgz .`). If it is in git, work on a branch.

## Crawl

Start from the sitemap (or the home page if there is none) and follow internal links. For every address record:

- status code and redirect target
- `<link rel="canonical">`
- robots meta and `X-Robots-Tag` header
- `<title>` and meta description
- every `og:*` and `twitter:*` tag, and duplicates
- JSON-LD blocks: do they parse, which `@type`s
- number of `h1` elements
- images without `alt`
- whether the main text is present in the HTML without JavaScript

Also fetch the home page with these user agents and confirm a 200 with the full page: Googlebot, bingbot, OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot, facebookexternalhit, WhatsApp, Twitterbot, LinkedInBot, Slackbot. A CDN bot-protection setting that challenges them is the most common reason a site is invisible to assistants.

Check the CDN and hosting settings directly (API or dashboard): bot fight mode, "block AI bots", any managed robots.txt the CDN injects.

## Visible baseline

For each page type (home, listing, detail, about, contact, policy, cart, account), save the server-rendered `<body>`. After the work, diff again: the bodies must be identical apart from intentional changes such as an added `alt`.

## Typical findings, ranked by effect

1. Product markup with `AggregateOffer`, or no shipping and returns on offers: no product is eligible for merchant listings.
2. Many pages sharing one preview image, or missing `og:title`, `og:description`, `twitter:image`, image dimensions.
3. Pages sharing one default description or title.
4. Sitemap without images, missing pages, or one file for everything.
5. No llms.txt, product feed, manifest, IndexNow key.
6. 302 or 307 for trailing slashes; mixed-case addresses answering 200 (duplicate pages); old platform paths that redirect to a missing page.
7. Static assets sent without cache headers.
8. Internal pages (brand guidelines, staging uploads) indexable.

Write the findings down with counts. They become the before column of the report.

# Phases 8 and 9: search accounts, measuring, growing

These need the owner's accounts. Work in their accounts, never yours. Creating accounts, entering a business address or legal details, and anything that can incur charges need the owner's explicit approval.

## Google Search Console

1. Domain property (DNS TXT) if DNS is reachable, otherwise URL-prefix with the `google-site-verification` meta tag.
2. Submit `https://example.com/sitemap.xml`. It should read as a sitemap index with status Success and the expected count of discovered pages.
3. Settings: confirm generative AI features are not opted out.
4. URL Inspection, Request indexing: home page first, then top-level listing pages, then sub-listings. The quota is about ten requests per rolling 24 hours. A queue worked through daily by a scheduled job saves doing it by hand; drop addresses that are already indexed before spending a request.
5. Live test one product page: expect "Product snippets" and "Merchant listings" valid, one merchant item per variant, plus "Breadcrumbs".
6. Reports say "Processing data" for a few days on a new property. That is normal.

Trap: the inspection pane keeps earlier results in the page. Read any state only from a freshly loaded page.

Typical timeline seen on a young site: home and top categories indexed within one day of sitemap submission plus manual requests; deeper pages over the following weeks.

## Google Merchant Center

1. Verify and claim the website.
2. Add a product source: the feed URL, fetched daily, feed label, language.
3. Countries: every country the shop ships to. Some countries refuse prices in a foreign currency and hold back every item with "Unsupported currency" (South Korea requires KRW and a local business registration number). Remove such a country rather than lose all items.
4. Shipping policies matching checkout exactly: rate, handling days, business days, cut-off time, transit days. Google does not let an existing policy be widened to new countries without re-entering it; add another policy instead.
5. Return policies matching the published returns page.
6. Business address and customer service contact (URL and email; a phone only if the site publishes one).
7. Free listings on. Automatic improvements: price and availability updates on; image improvements on if photos carry watermarks.
8. Check Diagnostics after the first fetch. Fix item disapprovals in the feed, then trigger a new fetch. A first review of a new feed takes a few days ("Under review"); "images not processed yet" clears by itself within about three days.

## Bing Webmaster Tools

1. Add the site; verify with `msvalidate.01` meta tag, or import from Search Console.
2. Submit the sitemap.
3. Send every address through IndexNow once.
4. Run Site Scan (a new site gets about 10 pages) and fix what it reports. Expected: blocked private pages. Real: missing `alt` on images such as category tiles.

## Microsoft Merchant Center (Bing Shopping, Copilot shopping)

Lives inside a Microsoft Advertising account. It can be created with "account only, set up payment later": no payment method, nothing can be charged. Create a store, validate the domain through Bing Webmaster Tools, add the same feed URL (one target region per feed; add more feeds of the same URL for more regions), turn on free product listings and automatic price and availability updates. The scheduled download runs once a day; the first may take hours.

## Pinterest

Business account, claim the website with `p:domain_verify`, create a catalogue from the same feed URL. Pinterest reviews a new merchant within about 48 hours. Add the profile to the organization's `sameAs`.

## Meta (Facebook and Instagram shops)

A catalogue gives nothing until the business has a Facebook Page or Instagram account to attach a shop to. When it does: business portfolio, verify the domain (`facebook-domain-verification`), add the feed as a scheduled data source. The owner should do the portfolio set-up personally; automating a personal profile risks it being flagged.

## ChatGPT

Claim the business in ChatGPT's merchant program when available for its country, and give it the OpenAI feed URL. Confirm the program's current name and eligibility first; it changes often.

## Measuring without paid tools

1. Write 15 to 30 real buyer questions, taken from emails, enquiries and support tickets.
2. Ask ChatGPT, Claude, Perplexity, Gemini and Copilot each one twice, logged out.
3. Record who is named and which pages are cited.
4. Repeat monthly; track the share of answers that name or cite the site.

Also watch: Search Console indexed count and merchant listing items, Merchant Center item status, Bing indexed count, crawler hits from AI user agents in server logs.

## Growing after the technical pass

The technical work makes existing pages readable. The next lever is new pages people search right before buying, published one to four a week for a young site:

- size or fit charts per product type,
- comparisons buyers actually make ("X vs Y"),
- grade or quality guides,
- wholesale, bulk and custom-order pages,
- a short factual introduction on each listing page (listing pages with under 100 words of text are thin).

These are visible pages, so draft them for the owner's approval.

## Hand-over record

Keep one Markdown record in the project: what was found, what changed (DONE, deployed and checked live), measurements taken on the live site (LIVE), what was left alone and why, what only the owner can do, and a day-to-day section (what follows the data automatically, what to run after which change). Future agents read it before touching head tags, structured data, robots, sitemaps, feeds or redirects.

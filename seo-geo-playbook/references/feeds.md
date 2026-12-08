# Phase 5: product feeds (shops)

Google names a Merchant Center feed as the way a shop gets into Shopping, free listings, AI Overviews and AI Mode. The same file also feeds Microsoft Merchant Center (Bing Shopping, Copilot), Pinterest catalogues and Meta catalogues.

## Google Merchant Center feed: `/feeds/google.xml`

RSS 2.0 with the `g:` namespace, one `<item>` per variant:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>Example</title>
<link>https://example.com/</link>
<description>What the shop sells. Prices in USD.</description>
<item>
  <g:id>SB-7</g:id>
  <g:item_group_id>prod_123</g:item_group_id>
  <g:title>Silver Band Ring, size 7</g:title>
  <g:description>Silver Band Ring in size 7. ...</g:description>
  <g:link>https://example.com/rings/silver-band?variant=SB-7</g:link>
  <g:canonical_link>https://example.com/rings/silver-band</g:canonical_link>
  <g:image_link>https://example.com/img/1.jpg</g:image_link>
  <g:additional_image_link>https://example.com/img/2.jpg</g:additional_image_link>
  <g:availability>in_stock</g:availability>
  <g:price>59.00 USD</g:price>
  <g:sale_price>49.00 USD</g:sale_price>
  <g:condition>new</g:condition>
  <g:brand>Example</g:brand>
  <g:mpn>SB-7</g:mpn>
  <g:google_product_category>200</g:google_product_category>
  <g:product_type>Rings &gt; Silver bands</g:product_type>
  <g:size>7</g:size>
  <g:product_detail><g:attribute_name>Material</g:attribute_name><g:attribute_value>Sterling silver</g:attribute_value></g:product_detail>
</item>
</channel>
</rss>
```

- `g:price` is the regular price; `g:sale_price` only when on sale.
- `g:link` is the variant's own address (`?variant=`), the same one the structured data uses.
- `g:google_product_category`: the numeric id from Google's taxonomy that fits best.
- `g:gtin` only with a real barcode; otherwise `g:mpn` = SKU, or `g:identifier_exists` = `no`.
- Skip items with no photograph (Google requires one) and no price.
- Title up to 150 characters. Description: the product's own description as plain text (HTML stripped, entities decoded), prefixed with the variant ("Name in size 7."), clipped at a sentence end around 900 characters.
- Do not put shipping in the feed if account-level shipping policies are set in Merchant Center; keep one source.

## OpenAI product feed: `/feeds/openai.jsonl`

JSON Lines, one record per variant, for ChatGPT shopping results once the business is claimed in ChatGPT's merchant program. Follow OpenAI's current published field list (developers.openai.com/commerce); at the time of writing the core fields are:

```json
{"item_id":"SB-7","title":"Silver Band Ring, size 7","description":"...","url":"https://example.com/rings/silver-band?variant=SB-7","brand":"Example","seller_name":"Example","image_url":"https://example.com/img/1.jpg","additional_image_urls":["https://example.com/img/2.jpg"],"price":"59.00 USD","sale_price":"49.00 USD","availability":"in_stock","group_id":"prod_123","listing_has_variations":true,"variant_dict":{"Size":"7"},"condition":"new","mpn":"SB-7","product_category":"Rings > Silver bands","size":"7","target_countries":["US"],"store_country":"XX","seller_url":"https://example.com/","seller_privacy_policy":"https://example.com/policies/privacy","seller_tos":"https://example.com/policies/terms","return_policy":"https://example.com/policies/returns"}
```

Check eligibility for the business's country before promising anything; programs often start with US buyers only.

## Build rules

- Read the whole catalogue in one bulk call if the backend allows it. Building item by item is slow and invites partial reads. If you add a bulk endpoint, compare its output with the item-by-item build once: every item identical.
- **Never serve a short feed.** Count products expected vs built; throw on any shortfall or an empty catalogue; serve the last good copy instead (see crawler-files.md, Fail closed). Merchant Center drops every missing item on its next fetch.
- Variants of one product must have distinct `size` (or colour, material) values; include the pack quantity when two variants share a size.
- `item_group_id` is the product's own id.
- Rebuild on every catalogue change (cache keyed by a data version).

## Feed text and policy filters

Merchant Center's automated policy checks read words, not meaning. Real cases:

- A product description that named chemical elements and compounds as materials a process is used for was classified as "Healthcare and medicine: Prescription drugs" and every variant was disapproved.

Filter sentences that trip the check out of the feed's description only (a regex on the sentence, also dropping a following sentence that merely continues it). The visible page stays unchanged. After deploying, trigger a new fetch in Merchant Center and confirm the issue clears.

## Watermarked photographs

Merchant Center asks for main images without watermarks or text overlays. Options, in order of preference: serve unmarked images to the feed only; or turn on Merchant Center's automatic image improvements, which removes overlays on Google's copy instead of disapproving.

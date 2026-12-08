# Phase 1: the head of every page

Build every indexable page's head through one function, so no route can forget a tag or emit one twice.

```ts
// Sketch: adapt to the framework's head API.
const ROBOTS_INDEX = "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

export function pageHead(o: {
  title: string;            // <title>, brand appended when it fits
  description: string;      // 120 to 160 characters, unique per page
  path: string;             // canonical path
  ogTitle?: string;         // title without the brand: previews show the site name separately
  type?: "website" | "product" | "article";
  image?: { url: string; width: number; height: number; type: string; alt: string };
  graph?: object[];         // JSON-LD nodes for this page
  meta?: Meta[];            // extra, e.g. product:price:amount
}) {
  const url = SITE + (o.path === "/" ? "" : o.path);
  const image = o.image ?? DEFAULT_CARD;
  const ogTitle = o.ogTitle ?? o.title.replace(/\s*\|\s*Brand$/, "");
  return {
    meta: [
      { title: o.title },
      { name: "description", content: o.description },
      { name: "robots", content: ROBOTS_INDEX },
      { property: "og:type", content: o.type ?? "website" },
      { property: "og:site_name", content: BRAND },
      { property: "og:locale", content: LOCALE },   // the site's language and region, e.g. pt_PT
      { property: "og:title", content: ogTitle },
      { property: "og:description", content: o.description },
      { property: "og:url", content: url },
      { property: "og:image", content: image.url },
      { property: "og:image:secure_url", content: image.url },
      { property: "og:image:type", content: image.type },
      { property: "og:image:width", content: String(image.width) },
      { property: "og:image:height", content: String(image.height) },
      { property: "og:image:alt", content: image.alt },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: ogTitle },
      { name: "twitter:description", content: o.description },
      { name: "twitter:image", content: image.url },
      { name: "twitter:image:alt", content: image.alt },
      ...(o.meta ?? []),
    ],
    links: [{ rel: "canonical", href: url }],
    scripts: o.graph?.length ? [jsonLd({ "@context": "https://schema.org", "@graph": o.graph })] : [],
  };
}

// Escape "<" so text from the database can never close the script tag.
const jsonLd = (data: object) => ({
  type: "application/ld+json",
  children: JSON.stringify(data).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029"),
});
```

Private pages (account, cart, checkout) get only a title and `noindex, nofollow`.

## Titles

- Lead with the phrase people search, end with the brand when the whole fits in about 60 to 65 characters. Drop the brand rather than truncate the name.
- Every title unique. Generated patterns ("Stone, Shape | Brand") collide on near-duplicate products: use the full product name.
- Listing pages: the search phrase first ("Loose Natural Sapphires | Brand", "Men's Trail Running Shoes | Brand").
- Home: brand first, then what it sells and where from.
- An editor-set SEO title in the CMS always wins over the generated one.

## Descriptions

- Unique per page, 120 to 160 characters, built from facts: what it is, how many options, lowest price, stock, shipping.
- Do not claim things that are not true for every item ("calibrated sizes" on items sold by weight).
- Clean imported text: strip HTML, decode entities, fix mojibake such as `Â°` for `°`.

## Product pages (shops)

Add the Open Graph product tags that Pinterest, Facebook and WhatsApp catalogues read:

```
og:type                   product
product:price:amount      price of the lead variant (lowest in stock)
product:price:currency    ISO 4217
product:availability      in stock | out of stock
og:availability           instock | oos   (legacy Facebook vocabulary)
product:brand
product:condition         new
product:retailer_item_id  SKU of the lead variant
product:item_group_id     product id
product:category          "Category > Subcategory"
```

A product with no priced variant is not a product: keep `og:type` at `website` and emit no product markup.

## Other head items

- `application-name` and `apple-mobile-web-app-title`.
- Icons and manifest links (see link-previews.md).
- Verification tags as environment variables, emitted only when set: `google-site-verification`, `msvalidate.01`, `p:domain_verify`, `facebook-domain-verification`, `yandex-verification`. Pasting a code and deploying then claims the site.
- `<link rel="alternate" type="text/markdown" href="<page>.md">` on pages that have a Markdown copy.
- An empty listing (for example a sale page with nothing on sale) is `noindex, follow` and leaves the sitemap until it has items.

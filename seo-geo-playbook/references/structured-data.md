# Phase 2: structured data

One JSON-LD block per page holding a connected `@graph`. Every node has an `@id`; nodes refer to each other with `{"@id": "..."}`. A reference to an `@id` the page does not define is an error (the check script fails on it).

## Ids

```
https://example.com/#organization          the business
https://example.com/#website               the site
https://example.com/#logo
https://example.com/<path>#webpage         each page
https://example.com/<path>#breadcrumb
https://example.com/<path>#product         a product or product group
https://example.com/<path>#<sku>           a variant
https://example.com/policies/returns#policy
https://example.com/policies/shipping#rate-1
```

## Every page

- `WebSite` (`name`, `url`, `inLanguage`, `publisher` -> organization).
- A page node: `WebPage`, `CollectionPage`, `AboutPage`, `ContactPage`, `ItemPage`, with `isPartOf` -> website, `publisher` -> organization, `breadcrumb` -> its `BreadcrumbList`.
- A short organization node (`@type`, `@id`, `name`, `url`, `logo`) so every page says who publishes it.

## Home and about: the business in full

Pick the most specific type: `OnlineStore` for a shop that sells online only, `LocalBusiness` subtypes (`Dentist`, `Restaurant`, `LegalService`) for a place people visit, `Organization` otherwise, `Person` for a personal site.

```json
{
  "@type": "OnlineStore",
  "@id": "https://example.com/#organization",
  "name": "Example",
  "legalName": "Example Co., Ltd.",
  "url": "https://example.com/",
  "logo": { "@type": "ImageObject", "@id": "https://example.com/#logo", "url": "https://example.com/icon-512.png", "width": 512, "height": 512 },
  "description": "One factual sentence about what is sold and to whom.",
  "email": "hello@example.com",
  "foundingDate": "2015",
  "address": { "@type": "PostalAddress", "addressLocality": "City", "addressCountry": "XX" },
  "contactPoint": { "@type": "ContactPoint", "contactType": "customer service", "email": "hello@example.com", "availableLanguage": ["English"] },
  "knowsAbout": ["Topic one", "Topic two"],
  "sameAs": ["https://www.instagram.com/example/"],
  "areaServed": ["US", "GB", "AU"],
  "hasMerchantReturnPolicy": { "@id": "https://example.com/policies/returns#policy" },
  "hasShippingService": [ { "@type": "ShippingService", "...": "see below" } ]
}
```

- `sameAs` lists only profiles the business controls. Add each new profile as it is created; it ties the brand together for Google and assistants.
- Fields that are empty in the CMS are left out, never filled with placeholders.

## Shops: return policy

Read the terms from the published returns page and keep them as named constants next to the markup, with a comment that both must change together.

```json
{
  "@type": "MerchantReturnPolicy",
  "@id": "https://example.com/policies/returns#policy",
  "applicableCountry": ["US", "GB"],
  "returnPolicyCountry": "XX",
  "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow",
  "merchantReturnDays": 14,
  "returnMethod": "https://schema.org/ReturnByMail",
  "returnFees": "https://schema.org/ReturnFeesCustomerResponsibility",
  "itemDefectReturnFees": "https://schema.org/FreeReturn",
  "refundType": "https://schema.org/FullRefund",
  "itemCondition": "https://schema.org/NewCondition",
  "merchantReturnLink": "https://example.com/policies/returns"
}
```

`applicableCountry` takes at most 50 countries.

## Shops: shipping, read from the checkout settings

Read rates and destination countries from the same settings checkout charges, on every request. State delivery times in business days if checkout does. Emit shipping only when both rates and countries exist.

```json
{
  "@type": "OfferShippingDetails",
  "@id": "https://example.com/policies/shipping#rate-1",
  "name": "Standard",
  "shippingRate": { "@type": "MonetaryAmount", "value": 15, "currency": "USD" },
  "shippingDestination": [{ "@type": "DefinedRegion", "addressCountry": "US" }],
  "deliveryTime": {
    "@type": "ShippingDeliveryTime",
    "handlingTime": { "@type": "QuantitativeValue", "minValue": 1, "maxValue": 3, "unitCode": "DAY" },
    "transitTime": { "@type": "QuantitativeValue", "minValue": 12, "maxValue": 15, "unitCode": "DAY" },
    "businessDays": { "@type": "OpeningHoursSpecification", "dayOfWeek": ["https://schema.org/Monday", "https://schema.org/Tuesday", "https://schema.org/Wednesday", "https://schema.org/Thursday", "https://schema.org/Friday"] }
  }
}
```

Define each shipping node and the return policy once in the page graph; every offer points at them by `@id`.

## Shops: product pages

A product sold in several variants (sizes, colours) is a `ProductGroup` whose `hasVariant` holds one `Product` per variant, each with its own `Offer`. A product with one variant is a plain `Product`. This is what Google's merchant listings require; `AggregateOffer` is not eligible.

```json
{
  "@type": "ProductGroup",
  "@id": "https://example.com/rings/silver-band#product",
  "name": "Silver Band Ring",
  "description": "...",
  "url": "https://example.com/rings/silver-band",
  "productGroupID": "prod_123",
  "image": ["https://example.com/img/1.jpg"],
  "brand": { "@type": "Brand", "name": "Example" },
  "variesBy": ["https://schema.org/size"],
  "mainEntityOfPage": { "@id": "https://example.com/rings/silver-band#webpage" },
  "hasVariant": [
    {
      "@type": "Product",
      "@id": "https://example.com/rings/silver-band#SB-7",
      "name": "Silver Band Ring, size 7",
      "sku": "SB-7",
      "mpn": "SB-7",
      "size": "7",
      "image": "https://example.com/img/1.jpg",
      "offers": {
        "@type": "Offer",
        "url": "https://example.com/rings/silver-band?variant=SB-7",
        "price": 49.0,
        "priceCurrency": "USD",
        "priceSpecification": { "@type": "UnitPriceSpecification", "priceType": "https://schema.org/StrikethroughPrice", "price": 59.0, "priceCurrency": "USD" },
        "availability": "https://schema.org/InStock",
        "itemCondition": "https://schema.org/NewCondition",
        "seller": { "@id": "https://example.com/#organization" },
        "shippingDetails": [{ "@id": "https://example.com/policies/shipping#rate-1" }],
        "hasMerchantReturnPolicy": { "@id": "https://example.com/policies/returns#policy" }
      }
    }
  ]
}
```

Rules:

- **Each variant needs its own address.** Make `?variant=<sku>` open the page with that option chosen (the page reads the parameter on the server and on the client). The canonical stays the product page. Without this, Google cannot verify the variant's price.
- `priceSpecification` with `StrikethroughPrice` only when a variant is on sale; it carries the regular price.
- `size` must tell variants apart. If two variants share a size and differ by pack quantity, include the quantity in the value ("5 mm, 10 pcs").
- Group by the product's own id, not by a SKU prefix: two products can share a prefix and would merge.
- `gtin` only when a real barcode exists; otherwise `mpn` = your SKU.
- `weight` with a UN/CEFACT `unitCode` when known.
- `aggregateRating` only from reviews of this exact product shown on the page. Reviews imported from other sites are against Google's rules; if Search Console reports a review snippet issue, remove it.
- No priced variant: emit no product node.

## Listing pages

`CollectionPage` + `BreadcrumbList` + an `ItemList` naming every item with its address, even when the visible grid paginates or loads more on scroll:

```json
{ "@type": "ItemList", "@id": "https://example.com/rings#items", "numberOfItems": 2,
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Silver Band Ring", "url": "https://example.com/rings/silver-band" },
    { "@type": "ListItem", "position": 2, "name": "Gold Band Ring", "url": "https://example.com/rings/gold-band" } ] }
```

No product markup on listing pages.

## Non-shop sites

- Articles: `Article` or `BlogPosting` with `headline`, `datePublished`, `dateModified` (real stored dates), `author` (`Person` with `url`), `image`, `publisher`.
- Services and local businesses: the most specific `LocalBusiness` subtype with `address`, `geo`, `openingHoursSpecification`, `telephone`, `priceRange`, matching the Google Business Profile exactly.
- Software: `SoftwareApplication` with `applicationCategory`, `operatingSystem`, `offers`.
- Events: `Event` with `startDate`, `location`, `offers`, `eventStatus`.

## Validate

- schema.org validator (validator.schema.org): 0 errors, 0 warnings on one page of each type.
- Google Rich Results Test or the URL Inspection live test in Search Console: "Product snippets" and "Merchant listings" valid items, one per variant.

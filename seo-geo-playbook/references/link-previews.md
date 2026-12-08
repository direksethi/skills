# Phase 3: link preview cards and icons

What WhatsApp, iMessage, Facebook, LINE, X, LinkedIn, Slack, Telegram, Discord and Pinterest show when someone pastes a link.

## Requirements by platform

| Platform | What it needs |
| --- | --- |
| WhatsApp | `og:image` well under 600 KB (aim for 100 KB; larger images are often dropped), tags within the first 300 KB of HTML. Sometimes crops to a square thumbnail. |
| iMessage | `og:image`; may crop to a square. |
| Facebook, LinkedIn | 1200 x 630; `og:image:width` and `og:image:height` let the first share render without waiting for a fetch. |
| X | `twitter:card=summary_large_image`, `twitter:image`, `twitter:image:alt`. |
| Pinterest | `og:type=product` with price and availability tags for product pins; claim the site with `p:domain_verify`. |

## Cards

- 1200 x 630 JPEG, aim for 30 to 100 KB.
- One card per product (shops), one per listing page, one site default. A shared generic card on every page is the most common finding.
- Keep the subject and its name inside the centre 630 x 630 square so a square crop still shows both.
- No price on the card: it goes stale. Prices belong in the tags.
- Serve cards at stable addresses (`/og/p/<handle>.jpg`, `/og/c/<category>.jpg`) and add a `?v=<n>` version to `og:image`, bumped when the design changes, so platforms refetch.
- A product added after the last generation must still have a preview: make the card address fall back (redirect) to the product's main photograph until the next generation.

## Generating them

A Node script with `sharp` (or a headless browser screenshot of an HTML template) that:

1. reads the live catalogue,
2. downloads each main photograph through the same image address the site uses,
3. composes the card (photo on a background matched to the photo's own backdrop colour, a text band with the name and one category line, set in the site's font),
4. skips cards whose inputs have not changed (hash of photo URL + name + design version),
5. deletes cards of products that no longer exist,
6. supports `--force` and `--only <handle>`.

## Icons and manifest

| File | Size | Notes |
| --- | --- | --- |
| `favicon.ico` | 16, 32, 48 | Google's result icon needs a multiple of 48 px and does not take SVG. |
| `favicon-96x96.png` | 96 | |
| `icon.svg` | | for browsers that prefer it |
| `apple-touch-icon.png` | 180 | opaque background |
| `icon-192.png`, `icon-512.png` | 192, 512 | `purpose: any` |
| `icon-maskable-512.png` | 512 | mark inside the central 80% safe zone, `purpose: maskable` |
| `manifest.webmanifest` | | name, short_name, theme and background colours, the three icons; served as `application/manifest+json` |

Link them all from the head.

## After launch

Refresh caches once: Facebook Sharing Debugger, LinkedIn Post Inspector, and paste a product link into WhatsApp to see the card.

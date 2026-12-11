# Image sizes

Every image slot on the site, with the size to shoot or export it at. The shapes match the reference layout measured at 1920 px wide. Export JPG or WebP at about 80% quality; Next.js resizes them for each screen.

Until a slot has a real photo, the site draws a placeholder watch in its place. While `npm run dev` is running, each placeholder shows its size in the bottom-right corner.

| Slot | Where | Size (px) | Shape |
| --- | --- | --- | --- |
| `hero` | Home slideshow, full screen | 2560 × 1440 | 16:9 |
| `heroMobile` | Phone crop of a hero slide (optional) | 1080 × 1920 | 9:16 |
| `tile` | Home collection carousel tile | 1000 × 1000 | 1:1 |
| `banner` | Home “For her” banner | 2400 × 900 | 8:3 |
| `card` | Home three feature cards | 1200 × 1500 | 4:5 |
| `split` | Half-width image beside text (home, about, contact) | 1600 × 975 | 1.64:1 |
| `featured` | Home featured product, right half | 1600 × 1350 | 1.19:1 |
| `mosaic` | Mosaic tiles (cropped to 280 px rows) | 1600 × 600 | 8:3 |
| `collectionBanner` | Collection page header strip | 2400 × 400 | 6:1 |
| `product` | Product photos, card images, gallery | 2000 × 2000 | 1:1 |
| `story` | Product story, beside text | 1600 × 970 | 1.65:1 |
| `wide` | Product story, full width | 2560 × 1440 | 16:9 |
| `pageBanner` | About, Contact, FAQ header | 2400 × 540 | 4.4:1 |
| `portrait` | Bespoke gallery cards and studio photo | 1080 × 1350 | 4:5 |
| `reel` | Bespoke hero video or photo | 1080 × 1920 | 9:16 |
| `menu` | Mega menu tile (Watches, Accessories) | 800 × 400 | 2:1 |
| `menuGrid` | Mega menu tile (Collections) | 640 × 360 | 16:9 |
| `blog` | Blog covers | 1600 × 900 | 16:9 |

## Product photos

Put them in `public/images/products/<slug>/` and list them in the product's `photos` array in `src/lib/catalog.ts`, for example `photos: ["/images/products/raijin/1.jpg", "/images/products/raijin/2.jpg"]`.

- **Photo 1** is the main shot: the watch upright on a light grey (#F9F9F9) background. It's the card image and the first gallery image.
- **Photo 2** is a lifestyle shot. Cards fade to it on hover, and it's used beside the product story.
- **Photos 3 to 6** fill the rest of the gallery (two columns on desktop, swipe on phones), then the full-width and story images further down the page.

## Collection and page photos

Collections take a `banner` path in `catalog.ts`, used for the collection header, the home carousel, the mega menu and the mosaic. Each spot crops it to its own shape, so keep the subject in the middle and use at least 2400 × 1000. Other slots (hero slides, banners, page headers) are set where the page uses them; search for `<Media` in `src/app` to find them.

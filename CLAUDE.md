# Cochran Films website

## Shipping
- Push finished work straight to `main`, not to a preview branch, unless the owner says otherwise. `main` deploys to www.cochranfilms.com.
- Run `npm run build` first. It checks types, bundles the scripts and stamps the versions. Commit what it writes to `public/js`.

## Where things are
- The site is `public/`. Page headers, footers, icons and version numbers are stamped by `scripts/site/chrome.mjs`, so change them there.
- 3D: `scripts/site/cue` is Flare, `scripts/site/scenes` is every scene, `scripts/site/companions` is Byte and The Operator.
- Prices live in `public/data/services-catalog.json` and `public/js/service-builder.js`. Keep both the same, and the words on `/branding` and `/pricing` with them.
- The film on `/branding` is drawn by `scripts/site/film` (`render.mjs`, then `score.py` for the music, then `finish.mjs`). Its words are also on the page under "Read the film", so change both.
- `node scripts/site/seo.mjs` reads every page the way Google and Bing do. Run it after changing titles, headings, questions or the sitemap.
- Emails live in `public/api/_lib/email/templates.js`. After a change, push them to Resend from the admin page.

## House rules
- Flare's design and movement are finished. Don't edit `scripts/site/cue` or `public/assets/flare`. Direct him through his controls. He is "he".
- Byte and The Operator are always shown moving. A still is only for a browser that can't draw them.
- Plain words. No em dashes.
- Scrolling is always the browser's own. Respect reduced motion. Check phones, tablets and laptops.

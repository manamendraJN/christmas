# Christmas gift page

A private, one-page Christmas gift: a gift screen, a photo where the real tree lights
come alive, a sealed letter, four wish ornaments, and a tree of lights with a star.
Music is a music-box "Silent Night" made in the browser (public-domain melody).

Built with Astro 7, GSAP, Lenis and Tailwind CSS 4.

## Privacy first

- The photos (`image.jpg`, `image2.jpg`, `src/assets/photos/`) are in `.gitignore`.
  **Never commit them.** This repository is public.
- The letter and names live in `src/content/gift.ts`. If you push the code to a public
  repository, those words become public too. Make the repository private first, or don't push.
- The page tells search engines not to list it (`noindex` meta tag, `X-Robots-Tag` header,
  `robots.txt`). Only people with the link can find it.
- Published photos are resized copies with no camera data (EXIF/GPS removed).

## Run it on your computer

```bash
npm install
npm run photos     # crops the photos into src/assets/photos (needs Python + Pillow + numpy)
npm run dev        # open http://localhost:4321
```

## Change the words

Edit `src/content/gift.ts`. Every word on the page is there. Then build again.

## Build

```bash
npm run build      # makes the finished site in the dist/ folder
npm run preview    # check the finished site at http://localhost:4321
```

## Publish on Cloudflare Pages (drag and drop)

1. Run `npm run build`.
2. In the Cloudflare dashboard, open **Workers & Pages** and select
   **Create application > Get started > Drag and drop your files**.
3. Type a project name and drop the **`dist`** folder.
4. Select **Deploy site**. Your link is `https://PROJECT-NAME.pages.dev`.
5. Make sure `SITE_URL` in `astro.config.mjs` is exactly that link. If it is not, change it,
   run `npm run build` again, and upload the new `dist` folder (Deployments > Create deployment).
   This keeps the WhatsApp preview image working.

## Checks (need `npm run preview` running)

```bash
node scripts/shots.mjs            # screenshots of every step at 4 screen sizes -> shots/
node scripts/shots.mjs phone --reduced
node scripts/check-a11y.mjs       # keyboard order, labels, tap sizes
node scripts/check-perf.mjs       # loading speed on a slow phone
node scripts/check-shifts.mjs     # anything that jumps on screen
node scripts/check-music.mjs      # music plays only after the tap; controls work
```

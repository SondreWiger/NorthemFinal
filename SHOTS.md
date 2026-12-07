# Stillroom (sd.northem.group)

A free, public shot reference library, open to anyone with a Northem account: film stills with the facts of how each was made, searchable, sortable into collections, and sent in batches to Cinderra as mood boards.

Named **Stillroom** by Sondre (2026-12-07); it lives on sd.northem.group. Not "ShotDeck": that is someone else's product.

It runs inside the main web app (`apps/web`, Vercel project northem-web): `proxy.ts` rewrites the sd. host into `app/sd`, keeps the Northem session fresh and sends signed-out visitors to `/login`. Code: pages in `apps/web/app/sd`, logic and components in `apps/web/src/shots`. Locally: `http://sd.localhost:3000`, or `?site=sd` on a preview URL.

## What it does

- **Library** (`/`): every still you may see. Free-text search over film, director, DP, scene, description, "how it was shot", camera, lens, stock, location and tags. Filters for focal length band, framing, shot type, angle, composition, movement, lens type, lighting, light quality / direction / source, colour tone, int/ext, time of day, aspect ratio, camera, lens, film stock, tags, and a colour-family swatch row worked out from each still's palette.
- **Shot page** (`/shot/<id>`): the still big, the four headline numbers (focal length, aperture, frame size, aspect), the palette, "how it was shot", and a numbered spec sheet. Every value links to the library filtered by it.
- **Films** (`/films`, `/films/<id>`): any work (feature, short, series, commercial, music video, documentary), yours or anyone's. Credits (director, DP, production design, costume, gaffer, colourist, editor), the kit, and who may see it.
- **Add** (`/add`, `/films/<id>/add`): drop up to 100 stills at once. The browser shrinks each to 2400 px JPEG, reads its palette and colour family, and uploads straight to Supabase Storage. The details you fill in once (camera, lens, light…) go on the whole batch; fine-tune single shots afterwards.
- **Tray**: the square on any still picks it. Picks stay in this browser across pages; the bar at the bottom puts them in a collection or sends them to Cinderra.
- **Collections** (`/collections`): folders of shots, private, company-only or for everyone. A collection can be sent to Cinderra as a new board, or onto the board it went to last time.

## Accounts, public pages and review

- **Accounts:** Stillroom signs in with Northem accounts (same Supabase auth as the portal, cookie shared on .northem.group). `/signup`, `/login`, `/forgot` create and use Northem accounts; `/account` changes name and password and deletes your Stillroom content.
- **Public pages:** signed-out visitors to `/` get the landing page (`app/sd/(site)/welcome`); `/terms`, `/privacy`, `/cookies` are public and indexable. The library stays `noindex`. Only essential cookies, so the cookie notice informs rather than asks.
- **Review:** anyone can add films and stills. One upload = one **pack** (`sd_packs`) for one film, with a source note. Packs for public films (`visibility = everyone`) and new public films wait as `pending` and are only visible to the sender and moderators until approved. Moderators = admin or owner of the `northem` org (`sd_is_moderator()`); they work the queue at `/review` (`sd_review_pack`, `sd_review_film`; a rejection needs a reason). Senders follow their packs at `/submissions` and can withdraw a waiting one. Private and company-only films skip review; making one public sends its stills to review as one pack. All enforced in `0021_stillroom_review.sql`, tested in `supabase/tests/rls_test.sql`.

## Who sees what

Each film is visible to **everyone** (after review), **one company** (org members), or **only me**; its stills follow it. Anyone who can see a film can send stills to it. The person who added a film, an admin of its company or a moderator can edit or delete it; the person who added a still can edit or delete that still. Collections have their own visibility and only the owner fills them.

Stills live in the public `shots` bucket under `<uploader id>/<random>.jpg`, because a Cinderra board (another site, another database) has to show them without signing. The paths are unguessable and the library itself is only listed to people signed in.

## Cinderra hand-off

The app calls Cinderra's partner API, `POST /api/partner/v1/import` (added in milanote2), with the portal's Northem partner secret. Cinderra finds or makes the person's account (the same one "Continue with Northem" signs them in to, matched by portal user id), makes a board they own (or adds to one of theirs), and lays the stills out in four masonry columns with the film and the numbers as each card's title and caption, under a note with the board title. "Open in Cinderra" goes through `portal/suite/open?app=cinderra&to=/board/<id>`, so the person lands signed in.

## Setup

1. Run `supabase/migrations/0020_shots.sql`, then `0021_stillroom_review.sql`, in the Supabase SQL editor (or `supabase db push`).
2. Vercel: add the domain `sd.northem.group` to the existing **northem-web** project (no new project).
3. Env on northem-web (most are already there): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `COOKIE_DOMAIN=.northem.group`, `NEXT_PUBLIC_PORTAL_URL`, plus `SUITE_SECRET_CINDERRA` (same value as the portal's) and `CINDERRA_BASE_URL=https://cinderra.fun`.
4. Supabase Auth → Redirect URLs: add `https://sd.northem.group/**`.
5. Deploy the Cinderra change (milanote2 PR) so `/api/partner/v1/import` exists.

Without Supabase the app runs open on a demo library: made-up films with stills drawn as SVG, so nothing in the demo is someone else's picture.

## About the pictures

Film stills are copyrighted by their makers. Stillroom is a private, signed-in reference tool (no public pages, `noindex`), like a mood board. Don't make collections of other people's stills public on the web.

## Frame generator

On a film's Add stills page, "Grab from a video" opens a video file (almost any format) or a YouTube link.

- Files never leave the browser. Formats the browser can play use a `<video>` element; everything else falls back to ffmpeg.wasm (`src/shots/video.ts`). Its loader files are copied into `apps/web/public/stillroom/ffmpeg/` (bundlers break its worker); the ~30 MB core loads from jsDelivr, then unpkg.
- YouTube: `app/api/stillroom/yt/info` lists video-only streams via youtubei.js; `app/api/stillroom/yt/stream` pipes one stream same-origin in 4 MB ranges so frames can be drawn into a canvas. The browser picks the highest quality it can decode. YouTube can block server requests; then the person downloads the video and drops the file.
- The contact sheet marks shot changes; picked frames are grabbed at full resolution and land in the normal pack uploader with timecodes.

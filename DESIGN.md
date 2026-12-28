# Northem design rules

The public sites should look like a small, real studio with a lot of nerve made them.

## The idea (December 2026 pass)

Loud and specific, never generic. The calm pass made the sites tidy but interchangeable; now each house sounds like itself and every page moves. What reads as "AI template" is sameness and vagueness, not energy, so:

- **Big, confident type.** Hero headlines run 9 to 13vw and rise in line by line (`Kinetic`). Section heads (`.x-h2`) are large and tight. The footer ends on the house name set huge.
- **Each house in its own voice.** Productions: Playfair italic, grain, a film strip. Development: blueprint paper, mono only where it is code, the product index. Specprod: hazard tape, condensed caps, real daylight from Longyearbyen to Larvik. SoNorthem: heavy Bricolage, pink highlights, phone frames, tilted colour blocks. The landing hero sets each house's word in that house's face and colour.
- **Motion with a job.** Lines rise on load, sections slide in once (`Motion`, `[data-reveal]`, `[data-stagger]`), the doors on the landing page open on hover, strips scroll sideways. Everything stops for reduced motion and nothing is hidden without JS.
- **Real data only.** Numbers and tickers come from the database or the casting app (`getCasting()`), or are computed (daylight). Never invented stats, fake testimonials or placeholder logos.
- **True, always.** Only claim what Northem has done. Based in Larvik. Productions: narrative shorts and one documentary. Specprod and SoNorthem are being set up, so their pages say so and hide work, crew and series until there are any. No invented process, certifications, reply times or numbers.
- **Copy:** short, concrete, a bit cheeky. Sentence case. No em-dashes. Cut anything that could be on any agency's site.
- **Still banned:** gradient text, glows, pulsing dots, typing cursors, emoji, stock photos, generated "art" where a real image belongs (use the plain title plate).

## Everything links across

- Casting lives only in the casting app (CastingCall repo). The sites read its open roles (`packages/core/src/casting.ts`) for the Productions casting block, the ticker, `/join` and a "Now casting" bar on matching project pages. Admin "Jobs & crew" no longer offers casting calls.
- The footer on every site lists the tools (`apps/web/src/tools.ts`) and Northem Pro, which must stay one click away.
- Division pages point at the houses they work with and the tools they use; project pages end with more from the same house.

## Shared layout

`apps/web/src/shell.css` holds the house layout. The loud pieces are `.x-sec`, `.x-head`, `.x-h2`, `.x-btn`, `.x-more`, `.x-split`, `.kinetic`, `.tk` (ticker), `.cb` (casting board), `.ti` (tool index), `.bigsay`, `.mosaic`. Components in `apps/web/src/bits.tsx`. Each `app/<site>/site.css` sets tokens and that house's own pieces.

## Each site's voice

| Site | Background | Accent | Display face |
| --- | --- | --- | --- |
| northem.group | warm near-black `#0f0e0d` | orange `#ff5a1f` | Space Grotesk |
| Productions | tungsten black `#120f0c` | amber `#d9a54a` | Playfair Display |
| Development | paper `#f5f4f0` (light) | teal `#0b6e8c` | Space Grotesk |
| Specprod | cold grey `#111416` | safety orange `#ff6a2b` | Archivo, condensed |
| SoNorthem | warm paper `#fbf6f1` (light) | pink `#d61f5c` | Bricolage Grotesque |
| Spoke Society TV (sstv.) | black `#0a0a0a` | hi-vis yellow `#e4ff1a`; MTB `#ff5a1f`, ski `#7fd6ff`, board yellow | Archivo 900, wide (125%), leaned -9deg |

Spoke Society TV is a Productions channel, not a house: it has its own chrome (`app/sstv/layout.tsx`), no SiteShell, and signs off as "A channel from Northem Productions". Pages: home, `/videos`, `/riders`, `/crew`, `/people/[slug]` (profiles), `/p/[slug]` (an edit, with the YouTube player when its trailer URL is a YouTube link) and `/ride` (contact form). Content comes from admin: SSTV is the division `sstv` (migration 0019). Make projects in that division, credit riders under the department `riders` and everyone else under their own department; the roster (`getRoster` in core/queries) and profiles follow. A rider's sport (and colour) is read from their "known for" text: MTB, ski or snowboard. Latest uploads come from YouTube's public channel feed (`src/sstv.ts`, env `SSTV_YOUTUBE_CHANNEL_ID`, which defaults to @SPOKESOCIETYTV, plus `SSTV_YOUTUBE_OLD_CHANNEL_ID`, which defaults to the old Riders Unite channel, whose videos are mixed in by date and marked "Old channel"; set it to `off` once that channel is retired); without it the grids show marked placeholder slots. Copy stays plain: say what we film and how, no slogans.

Fjord (fjord.) is a Development product, not a house: own chrome in `app/fjord/layout.tsx`, one page. The page is about what Fjord does that other browsers don't, shown by letting people try it, not about how it's built. The hero is a start page to draw on (`draw.tsx`), then come the overlay over a small game (`overlay.tsx`, `game.ts`), the tab board (`board.tsx`) and highlighting (`study.tsx`). These copy the app's look and behaviour, work by touch and keyboard, save nothing, and stay still or silent until asked where animations are off or sound is involved. The rest of the page wears one of Fjord's eight themes (`[data-look]` in its `site.css`, colours copied from the app). The version number is read from the newest GitHub release. Fjord is in beta on Mac, Windows and Linux, and the page says so loudly: a yellow tag on the name and a yellow download section. Say what each system has and lacks (`SYSTEMS` in `page.tsx`), and only show in the demos what the released Mac version does.

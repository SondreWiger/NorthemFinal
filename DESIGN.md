# Northem design rules

The public sites should look like a small, real studio made them. Work and words carry the page; the chrome stays quiet.

## Shared rules (all five sites)

- One display face and one body face per site. Body text is Instrument Sans, 16px or larger, line height about 1.5 to 1.6, lines of 55 to 75 characters.
- Sentence case everywhere: headings, buttons and navigation. No uppercase labels above headings, and no numbered section labels ("01 /").
- One solid accent colour per site. No gradients, glows, gradient text, marquees, pulsing dots or typing cursors.
- No invented numbers. Show a figure only when it comes from the database or the owner.
- Real images when there are any. When a project has no poster, show a plain plate with the title (`nm-poster-plate`), never generated art.
- Lists of things are rows (`.h-rows`), not identical cards. The same project grid is used on every site.
- No em-dashes in copy. Plain, specific sentences.

## Shared layout

`apps/web/src/shell.css` holds the house layout: `.h-hero`, `.h-lede`, `.h-cta`, `.h-section`, `.h-head`, `.h-h2`, `.h-rows`, `.h-split`, `.credit-list`. Each `app/<site>/site.css` only sets tokens and a few details.

## Each site's voice

| Site | Background | Accent | Display face |
| --- | --- | --- | --- |
| northem.group | warm near-black `#0f0e0d` | orange `#ff5a1f` | Space Grotesk |
| Productions | tungsten black `#120f0c` | amber `#d9a54a` | Playfair Display |
| Development | paper `#f5f4f0` (light) | teal `#0b6e8c` | Space Grotesk |
| Specprod | cold grey `#111416` | safety orange `#ff6a2b` | Archivo, condensed |
| SoNorthem | warm paper `#fbf6f1` (light) | pink `#d61f5c` | Bricolage Grotesque |

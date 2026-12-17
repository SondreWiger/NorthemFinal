// One module per face: next/font preloads and ships the CSS of every font in
// the modules a route imports, so each site layout imports only the faces its
// stylesheet uses (see the var(--f-*) names in app/<site>/site.css). Before,
// the root layout loaded all seven for every host, Stillroom included.
export const fontClass = (...fonts: { variable: string }[]) => fonts.map((f) => f.variable).join(' ');

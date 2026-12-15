# Room (room.northem.group)

Northem's room planner. Concept stage: everything runs in the browser, no database yet.

- Pages: `apps/web/app/room` (layout, `room.css`). Code: `apps/web/src/room` (`model.ts` geometry, `catalog.ts` furniture + sample flat, `plan2d.tsx` SVG editor, `view3d.tsx` three.js view, `planner.tsx` app shell and inspector).
- `apps/web/proxy.ts` maps the `room.` host to `/room`. Locally: `room.localhost:3000`, or `?site=room` on a preview URL.
- Units are centimetres. Plans save to `localStorage` (`northem-room:plan:v1`) and download/open as `.room.json`.

Setup: add the domain `room.northem.group` to the **northem-web** Vercel project (Settings → Domains), plus a CNAME `room` → `cname.vercel-dns.com` if DNS is not on Vercel.

Finer control: snap step (off/1/5/10/25 cm), magnet snapping of furniture to wall faces and other pieces (Alt to skip), measure tool (M), elevation (`z`) and lock per item, wall angle and start point, door/window gaps to both wall ends, arrow-key stepping in every number field, zoom buttons. The library (175 pieces) lives in `catalog.ts`; `shape` picks the plan symbol and 3D build, `tags` add search words.

Next steps: save plans to Northem accounts (Supabase), share links, multi-floor, curved/angled wall editing, measured import from a sketch or photo, real furniture models, materials, walk-through camera, PDF export to scale.

# Gear inventory

Every camera, lens, light, cable and case the team owns, in the portal under **Gear** (`portal.northem.group/inventory`). Crew and up can use it; people with the **Manage gear inventory** permission (admins and producers by default, editable in Admin → Roles) add and edit gear.

## Codes

Every item has a five digit code: **KK C II**.

| Part | Digits | Meaning |
| --- | --- | --- |
| Kit | 2 (00–99) | The case or set it lives in. 00 is loose gear. |
| Category | 1 (0–9) | 0 cases, 1 grip, **2 camera**, 3 lenses, 4 lighting, 5 sound, 6 power, 7 monitors, 8 media, 9 other. Renamable in Gear → Settings. |
| Item | 2 (00–99) | Its number in that kit and category. Left empty, the next free one is used. |

So **01210** is kit 01, camera, item 10 (the top handle). Moving an item to another kit gives it a new code; the page says so and links to a new label. The whole history stays with the item.

## Labels

Gear → Labels prints sheets or tape. Print at 100% scale.

- **Just the code** (default): the QR holds the five digits, which makes a 21×21 QR, the smallest that exists. It scans at 7 mm, so the **Micro 10 × 10 mm** stock fits handles, adapters and batteries. Scan these in Gear → Scan.
- **A link**: the QR holds `HTTPS://PORTAL.NORTHEM.GROUP/I/01210` (upper case so it uses the compact mode, 25×25). Any phone camera opens the item. `/I/…` and `/i/…` both work.
- Stocks: micro dots (A4, 330 per sheet), 12 mm tape, cable flags (fold round the cable, code on both sides), Avery L7651 (65 per A4), Avery L7160 case labels, Brother QL 62 × 29. "Skip used labels" reuses half-used sheets.
- **Bulk printing**: tick any kits and categories, or press **All new labels** to print only gear that has never had a label (or whose code changed). Untick single items in the list before printing. After printing, **Mark these as printed** so they drop off "All new labels". Items picked on the gear list can be printed too.
- **Case labels** (Type → Case labels for kits) carry `K01` and the kit's contents. Scanning a kit label opens the kit, adds the whole kit to a check-out, or starts a kit check.

## What people do

- **Add gear on a phone**: Gear → Add opens a step-by-step wizard: photo (opens the camera), name, category, kit (or make a new kit there), optional details, and a check screen with the code it will get. "Add another" keeps the kit, and everything added in one go can be printed at the end. The one-page form is still there for a desk.
- **Charging**: mark an item as a *battery* or *battery powered* (on the item, in the add wizard, or several at once from the gear list). Gear → Charging is the tick list: on the weekly charging day it lists everything with a battery, the day before a booking starts it lists that booking's batteries, and otherwise what has gone stale (no charge logged for 21 days, set in Settings). Items show a warning when their charge is stale. Reminders go out by mail through Resend at about 07:00 and again at 16:00 (Oslo, winter time) if some are still not marked: `/api/cron/charging`, needs `RESEND_API_KEY`, `CRON_SECRET` and the service role key. Migration `0014_inventory_batteries.sql`.
- **Sets (items inside items)**: a DJI Mic 2 is an item with its own code in a kit, and holds its transmitters, receiver and case as items of their own. In the gear list a set folds its contents under a "N inside" button ("Show set contents" lists everything flat). On the set's page, type or scan the codes to put in it, or "Add new into it". Booking, checking out, checking in and kit checks on the set take its contents along. Contents already booked elsewhere for those dates are left out (the conflict check lists them first). Sets can hold sets, 5 deep.
- **Scan** (works on a phone, with a handheld USB/Bluetooth scanner, or by typing): look up, check out a pile of gear to someone, check in, pin where gear is, or **check a kit** (scan the case, then every item; anything missing is logged).
- **Book**: pick dates, see what is free, book single items or whole kits for a production. Postgres refuses double bookings. Bookings can be pencilled in (on hold). The booking page is also the printable packing list and checks everything out or in at once.
- **Status** of every item: available, booked now, out (with whom, until when), overdue, in repair, lost, retired.
- **Map**: last known spot of every item, and each item's trail. Locations come from scans and check-outs with location on, or a pin dropped on the map. Named places (studio, storage) label pins inside their radius.
- **Log**: every check-out, check-in, handover, booking, damage report, repair, photo, move, edit and kit check. Append only.
- **Photos** per item (anyone in the crew can add; damage reports can carry photos), with a cover photo.
- **Productions**: assign gear to a project (bulk, from the list) and filter by production; bookings carry a production too.
- **Import** a list pasted from a spreadsheet, **export** the list as CSV.

## How it is built

- Database: `supabase/migrations/0011_inventory.sql`, plus `0012_inventory_labels.sql` (which labels are printed) `0013_inventory_sets.sql` (items inside items) and `0014_inventory_batteries.sql` (charging). Tables `inv_categories`, `inv_kits`, `inv_items` (code is a generated column), `inv_images`, `inv_bookings` + `inv_booking_items` (a GiST exclusion constraint stops double booking), `inv_sightings`, `inv_places`, `inv_log`; view `inv_items_v` works out the status. Check-out and check-in (`inv_check`), reports (`inv_report`) and kit checks (`inv_audit`) are SECURITY DEFINER functions, so crew never write items directly and every change is logged in the same transaction. Photos live in the private `inventory` bucket under `<org_id>/<item_id>/`.
- Portal: `apps/portal/app/(app)/inventory/*`, helpers in `apps/portal/src/inventory/*`, shared code (code parsing, label stocks, labels) in `packages/core/src/inventory.ts`. QR codes are drawn on the server as SVG (`qrcode`); the scanner uses the browser's barcode detector and falls back to `jsqr`; maps are Leaflet on OpenStreetMap tiles.
- Tests: `pnpm test:db` runs the inventory scenarios with the rest of the RLS tests (crew vs cast vs another company, double booking, check-out/in, audit).
- Every org gets the ten categories and kit 00 when it is created, so external companies have inventory too.

## Setting it up

1. Apply migrations `0011` to `0014` (`supabase db push`, or paste the new `supabase/apply_all.sql` part into the SQL editor). It creates the `inventory` storage bucket.
2. In Gear → Settings, add the studio and storage as places (tick "Gear lives here").
3. In Gear → Kits, make the kits (01 Camera kit A, 02 Lighting, …).
4. Add gear, or paste a list in Gear → Import.
5. Print labels in Gear → Labels and stick them on.

Optional: `NEXT_PUBLIC_ORG_TIMEZONE` (default `Europe/Oslo`) sets the zone times are shown in.

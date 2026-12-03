# Setting up the Northem Suite

The Northem portal (portal.northem.group) is where a company keeps its people. From it, they open Screenplay Studio, Philia, Graphite and Cinderra with one account, and their team follows them into every app.

This guide covers two jobs:

- **Part 1 is done once, by Northem.** It connects the portal to the four apps.
- **Part 2 is done by each company that joins**, including Northem's own team.

SETUP.md covers the portal itself (Supabase, Vercel, DNS). SUITE.md describes how the protocol works. This guide is the checklist.

---

## Part 1. Northem: connect the portal to the apps (once)

### 1.1 Make one secret per app

Each app shares one secret with the portal and with nothing else, so a leak in one app can't sign people in to another. Run this four times and keep the four values somewhere safe, such as a password manager. Don't put them in chat or in the repo.

```bash
openssl rand -base64 48
```

### 1.2 Apply the database changes in each app

Run each file in that app's own Supabase project (SQL editor → paste → Run, or `supabase db push`):

| App | Supabase project | Migration |
| --- | --- | --- |
| Portal (this repo) | Northem | `supabase/migrations/0010_suite.sql` (also in `supabase/apply_all.sql`) |
| Screenplay Studio | Screenplay Studio | `supabase/migrations/20261130120000_northem_suite.sql` |
| Graphite | Graphite and Cinderra (shared) | `supabase/migrations/0023_northem_suite.sql` |
| Cinderra | Graphite and Cinderra (shared) | nothing new; it uses its existing `partner_accounts` table |
| Philia | Philia | `supabase/migrations/20261130000001_northem_suite_workspaces.sql`, then `20261130000002_northem_teams.sql` |

### 1.3 Environment variables

**Portal** (the `apps/portal` Vercel project). Admin needs the same values, because it syncs teams after a role change.

| Name | Value |
| --- | --- |
| `SUITE_SECRET_SPS` | secret 1 |
| `SUITE_SECRET_GRAPHITE` | secret 2 |
| `SUITE_SECRET_CINDERRA` | secret 3 |
| `SUITE_SECRET_PHILIA` | secret 4 |
| `SUITE_SECRET_CASTINGCALL` | secret 5 |
| `SPS_BASE_URL` | `https://screenplaystudio.fun` |
| `GRAPHITE_BASE_URL` | `https://graphite.cinderra.fun` |
| `CINDERRA_BASE_URL` | `https://cinderra.fun` |
| `PHILIA_BASE_URL` | `https://philia.app` |
| `CRON_SECRET` | any random string; protects the nightly team sync |
| `SUITE_ORIGINS_<APP>` | optional: extra allowed origins for an app, comma-separated (preview deploys, custom domains) |

**Each app** (its own Vercel project):

| App | Secret variable | Value |
| --- | --- | --- |
| Screenplay Studio | `NORTHEM_SUITE_SECRET` | secret 1 |
| Graphite | `NORTHEM_SUITE_SECRET` | secret 2 |
| Cinderra | `NORTHEM_PARTNER_SECRET` | secret 3 |
| Philia (`apps/web`) | `NORTHEM_SUITE_SECRET` | secret 4 |
| Casting (CastingCall) | `NORTHEM_SUITE_SECRET` | secret 5. Also `NORTHEM_ORG_ID` = the Northem org's id, so producers and up get in without a separate invite. Casting is Northem's own, not set up per company. |

Every app also needs these:

```
NORTHEM_PORTAL_URL=https://portal.northem.group
NEXT_PUBLIC_NORTHEM_PORTAL_URL=https://portal.northem.group
NEXT_PUBLIC_NORTHEM_SITE_URL=https://northem.group
NEXT_PUBLIC_NORTHEM_LOGIN=1          # shows "Continue with Northem" on the app's sign-in page
```

Redeploy the portal, admin and all four apps after adding the variables.

### 1.4 Check it works

1. Open portal.northem.group/apps. Each app should show as connected. An app that says "Link only" is missing its secret on the portal, or the secret is shorter than 32 characters.
2. Click **Open** on Screenplay Studio. You should land in it signed in, with the company already set up. If you're bounced back with an error instead, the two secret values don't match.
3. On the app's own sign-in page, **Continue with Northem** should do the same in the other direction.

### 1.5 Connect Northem's own team

Northem already has people and work in the apps, so link those instead of starting over:

1. Make sure you're an owner of the `northem` org (SETUP.md, step 1.4).
2. In the portal, open **Team**. For each app, pick **Connect a team that was already in an app** and choose Northem's existing company or workspace. Everything in it stays put. The list shows workspaces you own there, matched by your confirmed address.
3. Click **Sync people now**. From then on, joining, leaving or changing role on the portal reaches every app.

The Screenplay Studio iPhone and iPad app recognises the Northem team by the linked company (`northem_org_slug = 'northem'`).

---

## Part 2. A company joins the suite

Nothing here needs Northem's involvement.

1. **Sign up.** Go to **portal.northem.group/start**, make an account with a work address, then name the company and choose its address (for example `fjordfilm`). The person who does this becomes the owner. One person can own up to five companies.
2. **Invite the team.** In admin, open **Team & invites** and invite people by email with a role: guest, press, cast, crew, producer, admin or owner. That role becomes their role in every app (see the table below).
3. **Open the apps.** Use **Apps** in the portal, or the app switcher inside any app. The first time anyone opens an app, the company's space is made there:
   - Screenplay Studio: a company
   - Philia: a workspace laid out like Slack or Teams, with announcements, general, teams channels, huddles and all-hands
   - Graphite: a workspace
   - Cinderra: a company board
4. **Already using an app?** If the company already has a team in Screenplay Studio, Graphite, Cinderra or Philia, an admin can link it on **Team** → **Connect a team that was already in an app**. People who sign in with the same confirmed address keep their existing accounts and work.
5. **Turn apps off.** Admins can switch an app off for the company on **Apps**. People are then refused at the hand-off.

What people get in the portal:

- **Scripts** lists every script they can read in Screenplay Studio. Opening one shows it live, refreshing as it's written.
- **Team** shows the company in each app, Philia announcements, the Graphite wiki and the Cinderra board.
- Project pages show linked scripts and Graphite tasks. Links into the apps open already signed in.

| Portal role | Screenplay Studio | Philia | Graphite | Cinderra |
| --- | --- | --- | --- | --- |
| owner | owner | owner | owner | editor |
| admin | admin | admin | owner | editor |
| producer | manager | member | editor | editor |
| crew | member | member | editor | editor |
| cast | viewer | member | commenter | viewer |
| press, guest | viewer | member | viewer | viewer |

Removing someone on the portal removes them from the company in every app within seconds, and the nightly sync catches anything missed. It never removes the company's own owner account, or people an admin added by hand inside an app.

### Northem Pro

Each app still sells Northem Pro from its own licence page, and the portal links to it from **Apps**. Joining the suite doesn't change anyone's licence.

---

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| The app shows "Link only" in the portal | `SUITE_SECRET_<APP>` is missing on the portal, or shorter than 32 characters |
| Bounced back to the app's login with a Northem error | The secrets don't match, or the clock is off by more than two minutes |
| "Your company has turned … off" | An admin switched the app off on **Apps** |
| Scripts say "Open Screenplay Studio from Apps once" | The person hasn't opened the app from the portal yet, so there's no linked account to read as |
| Team changes don't show up in an app | Check that the app's secret is set, then click **Sync people now** on **Team** |

# Northem Suite

Any company can set itself up on the portal and get Screenplay Studio, Philia, Graphite and Cinderra with one account, already connected to each other.

## For a company

1. Go to `portal.northem.group/start`, make an account, name the company. You're its owner.
2. Invite the team from admin. Their portal role is their role in every app.
3. Open any app from **Apps** in the portal (or from the suite switcher inside each app). The first open makes the company's workspace in that app.

| App | The company gets | Portal role → app role |
| --- | --- | --- |
| Screenplay Studio | a company (`companies.northem_org_id`, `northem_org_slug`), owned by a company account | owner → owner, admin → admin, producer → manager, crew → member, cast/press/guest → viewer |
| Philia | a workspace (a server with `kind = 'workspace'`): Slack/Teams-style intranet | owner → owner, admin → admin, everyone else → member |
| Graphite | a workspace owned by a company account | owner/admin → owner, producer/crew → editor, cast → commenter, press/guest → viewer |
| Cinderra | a company board (and everything under it) owned by a company account | owner to crew → editor, cast/press/guest → viewer |

Each sign-in through the portal re-syncs the person's role in that company's workspace, and the portal keeps the whole team in step server to server (see **Teams** below): joining, leaving or changing role on the portal reaches every app within seconds, for people who never opened the app too.

Screenplay Studio matches an existing account by address when the portal says the address is confirmed (`email_verified`), so people who already use it keep their scripts. Graphite and Cinderra use a separate suite account (shared between the two).

## Protocol (sign-in hand-off)

The same protocol Cinderra already uses for "Log in with Screenplay Studio", with the portal as the partner called `northem`.

```
app  GET /auth/partner/northem?next=/x          → sets state cookie
     302 portal/oauth/<aud>?state&redirect_uri   (redirect_uri = app origin + /auth/partner/northem/callback)
portal  signs the person in if needed
     302 redirect_uri?state&assertion
app  GET /auth/partner/northem/callback         → verify, provision, start session, go to next
```

`assertion = base64url(JSON) + "." + base64url(HMAC_SHA256(key, body))`, `key = HMAC_SHA256(secret, "<aud>-sso-v1")`.

Body: `iss: "northem"`, `aud` (`sps`, `graphite`, `cinderra`, `philia`), `sub` (portal user id), `name`, `email`, `email_verified`, `avatar_url`, `org: { id, slug, name, role, logo_url, accent }` (absent when the person has no company), `state`, `iat`, `exp` (two minutes).

The app must check: signature (constant time), `iss`, `aud`, `exp`, and that `state` equals the one in its own cookie.

Portal code: `packages/core/src/suite.ts` (registry, signing), `apps/portal/app/oauth/[app]` (the hand-off), `apps/portal/app/suite/open` (open an app signed in), `apps/portal/app/start` (self-serve company), `apps/portal/app/(app)/apps` (launcher). Database: `supabase/migrations/0010_suite.sql`.

## Teams

The portal's **Team** page shows the company in every app: which workspace is the team's, who is in it, who there is not on the portal yet (with an Invite button), the latest Philia announcements, the Graphite wiki and the Cinderra company board. Admins can:

- **Connect a team that was already in an app** (Northem's own Screenplay Studio company, for example). The portal lists the workspaces the admin owns there (matched by their portal identity or confirmed address) and links the chosen one to the org. It keeps everything in it.
- **Start one**: makes the workspace and adds everyone.
- **Sync people now**.

The portal syncs every app after an invite is accepted, after someone already on the platform is added, after a role or status change in admin, and nightly (`/api/cron/suite-sync`, needs `CRON_SECRET`).

Each app serves `POST /api/northem/team`, signed over the raw body:

```
X-Northem-Signature: t=<unix seconds>,v1=base64url(HMAC_SHA256(key, "<t>.<body>"))
key = HMAC_SHA256(secret, "<aud>-team-v1")        five minutes of clock skew
```

| action | body | answer |
| --- | --- | --- |
| `status` | `org`, optional `actor {sub, email, email_verified}` | `workspace {id, name, url}` or null, `people [{name, email?, role, portal_id}]`, `candidates [{id, name, members}]`, Philia also `recent` |
| `link` | `org`, `actor`, `workspace_id` | `workspace`, `people` |
| `sync` | `org`, `members [{sub, role, name, email, email_verified, avatar_url}]`, `create` | `workspace`, `added`, `updated`, `removed` |

`sync` finds or makes each person's account (their own one when the portal confirmed the address), sets their role, and removes portal-linked people who are no longer on the team. It never removes the workspace owner or people who were added inside the app by hand. Screenplay Studio also takes removed people off the company's projects.

People with a confirmed address keep their existing account in every app now (Graphite and Cinderra included), so a team that used the apps before the portal keeps its work.

## Live data

The portal reads Screenplay Studio and Graphite as the person, through their MCP endpoints. Once someone has opened the app from the portal, no token is needed: for each call the portal signs a one-minute read-only bearer `nst_<body>.<sig>` (`key = HMAC_SHA256(secret, "<aud>-api-v1")`, `aud = "<aud>-api"`, `sub` = portal user id), which the app maps to the linked account. A personal token pasted in the profile still works and wins.

- `/scripts` lists every script the person can read, `/scripts/<id>` shows one and re-reads it every few seconds while open, so a draft can be followed as it is written.
- The Team page embeds the company's Cinderra board through Cinderra's partner API (`/api/partner/v1/boards` with ref `org-home:<org id>`, then `/embed`).

## Configuration

Each app gets one secret shared with the portal only. Generate with `openssl rand -base64 48`.

| Portal (apps/portal on Vercel) | In the app |
| --- | --- |
| `SUITE_SECRET_SPS` | Screenplay Studio: `NORTHEM_SUITE_SECRET` |
| `SUITE_SECRET_GRAPHITE` | Graphite: `NORTHEM_SUITE_SECRET` |
| `SUITE_SECRET_CINDERRA` | Cinderra: `NORTHEM_PARTNER_SECRET` |
| `SUITE_SECRET_PHILIA` | Philia: `NORTHEM_SUITE_SECRET` |
| `SPS_BASE_URL`, `GRAPHITE_BASE_URL`, `CINDERRA_BASE_URL`, `PHILIA_BASE_URL` | each app: `NORTHEM_PORTAL_URL=https://portal.northem.group` |
| `CRON_SECRET` (nightly team sync) | |
| `SUITE_ORIGINS_<APP>` (optional, comma-separated extra origins such as previews) | |

An app without its secret shows as "Link only" in the portal and opens without the hand-off.

Cinderra and Graphite share one Supabase project, so they also share the person's account: signing in to one through the suite and then the other lands in the same account.

# PROJECT BRIEF — Lead-Harvesting Engine (muunoob studios)

> Paste this whole file into a new Claude Code chat to implement it. It runs on the **same PC** and
> reuses the **same Google Cloud service account + Google Sheet** as our existing outreach engine.

## Goal
Build a **lead-harvesting engine** that, on a daily schedule, finds **new, valid business prospect
emails** across **multiple niches** and **geographic areas**, de-duplicates them against what's
already in our Google Sheet, validates that the emails are real/working, and **appends them as new
rows** to the same Sheet — so our existing outreach engine then drafts + sends to them.

- **Cap:** ~**50 new leads per day** (a setting, default 50).
- **Geography:** multi-phase, **area by area**, **starting in the United States** (our current
  leads are California). Cover one area, then advance to the next, tracking progress so areas
  aren't repeated — gradually covering a large footprint.
- **Niches:** multiple — the kinds of businesses muunoob can serve (see "Niches" below).
- **Output:** clean rows appended to the existing Sheet with **Status left blank (Pending)** so the
  outreach pipeline picks them up automatically.

## Relationship to the existing project (REUSE, don't rebuild)
Our outreach engine lives at `d:\bookstore-outreach\`. This harvester is a **separate project**
(suggested: `d:\lead-harvester\`) but **shares the same Google credentials and Sheet**:

- **Service account key:** reuse `d:\bookstore-outreach\secrets\service-account.json` (already
  created in Google Cloud with Sheets + Drive APIs enabled, and already shared as **Editor** on
  the Sheet). Copy it into the new project's `secrets/` or point `GOOGLE_APPLICATION_CREDENTIALS`
  at the existing path. **Do not print or commit it.**
- **Same Spreadsheet:** `SHEET_ID = 17LHPugWQoCQlkoOh22zWP3MopdXT-tlvmNjQhuC2gQI`,
  tab **`Spreadsheet Setup for Sales Tracking`** (header row is row 1).
- Stack: **Node.js (ESM)** + the **modular Google packages** `@googleapis/sheets` (NOT the
  `googleapis` mega-package — it takes ~24s to import). Intelligence (finding businesses + emails)
  = done by **Claude Code itself** via a skill using WebSearch/WebFetch; deterministic plumbing
  (Sheets append, dedup, validation, area/niche cursor) = small Node scripts. **No paid APIs
  required**; an email-finder API (Hunter/Apollo) is optional, not assumed.

## The Sheet schema (append to these columns; match by header name, case-insensitive)
Existing headers (row 1), in order:
`Company | Contact Name | Email | LinkedIn URL | Status | Touchpoint # | Last Contact | Platform |
Follow-up Due | Potential | Notes | Cc | Website | Proposal (Drive link) | Subject | Email body |
Date sent`

When appending a harvested lead, write:
- **Company** = business name
- **Email** = the validated email, **clean** (no "1." numbering prefixes)
- **Website** = the business's site (or `(none)` if they genuinely have none)
- **Platform** = detected CMS if easy (Shopify/Wix/Squarespace/WordPress), else blank
- **Notes** = short provenance, e.g. `niche=independent bookstore; region=Austin, TX; source=Google Maps`
- **Status** = **blank** (so it's treated as Pending by the outreach engine)
- Leave Cc/Proposal/Subject/Email body/Date sent blank.

**Add these new columns** (append after `Date sent`, idempotently — same pattern as our outreach
engine's `setup-sheet`): **`Niche`**, **`Region`**, **`Source`**, **`Date added`**. Populate them
on every harvested row. (The outreach engine ignores unknown columns, so this is safe.)

## Niches (start here; confirm/expand from muunoob's portfolio)
muunoob builds web/app/e-commerce, automation/CRM, branding & graphic design, and video/social
content. Target **local SMBs that need exactly that**. Starter niche list (each must be a real
business type with findable contact emails):
- Independent bookstores & publishers (already in progress — keep but don't duplicate)
- Real estate agencies / brokerages (we built PropertyInn)
- Cafés & coffee shops · restaurants · bakeries
- Salons, spas & barbershops
- Gyms, yoga & fitness studios
- Boutiques & specialty retail (gifts, home, apparel)
- Dental & medical/aesthetic clinics
- Law firms & accounting practices
- Event venues, florists, photographers
- Home services (interior design, contractors, landscaping)

> First task in the new chat: pull muunoob's actual portfolio/case studies from
> `https://www.muunoobstudios.com` and refine this niche list to match what we can credibly pitch.
> Keep niches as a config array so they're easy to edit.

## Geography — multi-phase, area by area
Maintain a prioritized **region queue** (US first) and a **coverage cursor** so each run advances
without repeating:
- Model coverage as a matrix of **(region × niche)** cells.
- Start with US metros/states; e.g. begin with **California** metros (LA, SF Bay, San Diego,
  Sacramento), then expand outward (TX, NY, IL, FL, …), then the rest of the US, then (future
  phase) other countries.
- Each daily run fills up to the cap by walking the matrix; when a cell is exhausted (no new valid
  leads found after reasonable effort), mark it done and move on.
- Persist progress in a **state file** (`state/coverage.json`) AND/OR a **`Harvest Log` tab** in
  the Sheet (date, region, niche, #added, #rejected, cursor) for visibility.

## How to find emails (Claude-driven, free-first)
For the current (region, niche) cell, the `/harvest-leads` skill should:
1. **Discover businesses** in that area/niche — via WebSearch (e.g. "independent bookstores in
   Austin TX"), Google Maps/Business listings, Yelp, and niche directories. Collect business name
   + website + city.
2. **Find a real contact email** for each — WebFetch the business's site (Contact/About/footer for
   `mailto:` and on-page emails); if no site, check their Google Business listing / Facebook /
   public directory. Prefer the business's **own-domain** email (info@, hello@, owner name), but a
   public Gmail/role address is acceptable if that's what they use.
3. Capture: business name, email, website (or `(none)`), niche, region, source, platform if obvious.

> Optional acceleration (only if the user opts in): Google **Places API** (free tier) for business
> discovery, and/or an email-finder API. Keep these behind a flag; default is the free Claude +
> web-tools path. Respect each source's ToS/robots and don't hammer sites.

## Email validation — "must be appropriate & working"
Before a lead is appended, it MUST pass (Node `lib/validate.mjs`):
1. **Syntax** — RFC-ish regex.
2. **Deliverable domain** — DNS **MX record** lookup (Node `dns.resolveMx`) must succeed (the
   domain can receive mail). Reject domains with no MX.
3. **Not a junk/parked/example domain** — block `example.com`, `test.com`, obvious placeholders.
4. **De-dupe** — must NOT already exist in the Sheet (compare normalized email; also de-dupe by
   **website domain + business name** so we don't add the same business via a second email).
5. (Optional, behind a flag) **SMTP RCPT probe** of the MX to check the mailbox exists — note this
   is unreliable and can hurt sender reputation; default OFF.
Reject failures with a logged reason; keep harvesting until the daily cap of *valid, new* leads is
reached or the cell is exhausted.

## Architecture & file layout (suggested)
```
d:\lead-harvester\
  package.json            (deps: @googleapis/sheets only; reuse modular pkg)
  .env  (gitignored)      SHEET_ID, SHEET_TAB, GOOGLE_APPLICATION_CREDENTIALS, DAILY_HARVEST=50,
                          SMTP_PROBE=false, USE_PLACES_API=false
  .gitignore              (.env, secrets/, state/ if it holds anything sensitive, node_modules/)
  secrets/service-account.json   (copy of / link to the existing key)
  config/niches.js        (niche array)
  config/regions.js       (prioritized region queue, US-first)
  state/coverage.json     (region×niche cursor + done flags)
  lib/sheets.mjs          (auth; read all existing emails/domains; APPEND rows; ensure new columns)
  lib/validate.mjs        (syntax + MX + dedupe + filters)
  lib/dedupe.mjs          (load existing emails+domains from the Sheet into a Set)
  bin/setup-sheet.mjs     (idempotently add Niche/Region/Source/Date added + a Harvest Log tab)
  bin/harvest.mjs         (CLI: orchestrate one run; accepts candidates, validates, appends, logs)
  bin/next-cell.mjs       (print the current region×niche cell to work; advance cursor)
  bin/doctor.mjs          (verify auth, Sheet access, MX lookups work)
  .claude/skills/harvest-leads/SKILL.md   (the Claude workflow)
```

## Daily flow
1. `/harvest-leads 50` (manual or scheduled). The skill:
   - Reads the current cell from `bin/next-cell.mjs` and the existing-email dedupe set.
   - Discovers businesses + emails for that (region, niche) via web tools.
   - Passes candidates to `bin/harvest.mjs`, which **validates** (syntax+MX+dedupe), **appends**
     the valid/new ones to the Sheet (Status blank), and writes the Harvest Log.
   - Repeats across cells until 50 valid new leads are added or effort is exhausted; advances cursor.
2. The existing outreach engine later turns those Pending rows into proposals (separate project).

## Scheduling (Phase 2)
Windows Task Scheduler daily job: `claude -p "/harvest-leads 50"` headless in `d:\lead-harvester\`.
(Keep harvesting and sending as separate jobs/projects.)

## Guardrails / acceptance criteria
- **Only valid, working, new emails** are appended: every row passed syntax + MX + dedupe.
- **No duplicates** — never add an email or business already in the Sheet.
- **≤ 50/day** (configurable). Never overwrite existing rows; **append only**, Status blank.
- Multi-phase coverage advances and is **persisted** (no re-covering finished cells).
- Respect source ToS/robots; don't scrape disallowed sites; rate-limit politely.
- Keep secrets out of chat/git; reuse the existing service-account key by path.
- Each appended row carries niche + region + source + date so we can audit where it came from.

## Build order
1. Scaffold `d:\lead-harvester\` + package.json + .gitignore + .env.example; copy/point to the
   service-account key. `lib/sheets.mjs` auth + read existing emails → `bin/doctor.mjs` prints
   "N existing leads, Sheets OK, MX lookup OK".
2. `bin/setup-sheet.mjs` → add Niche/Region/Source/Date added columns + Harvest Log tab.
3. `lib/validate.mjs` + `lib/dedupe.mjs` (syntax + MX + dedupe against the Sheet) with unit tests.
4. `config/niches.js` + `config/regions.js` + `state/coverage.json` + `bin/next-cell.mjs` (cursor).
5. `bin/harvest.mjs` (accept candidates JSON → validate → append → log). Test by hand with 2–3 fake
   then real candidates.
6. `.claude/skills/harvest-leads/SKILL.md` — Claude discovers businesses+emails for the current
   cell and feeds `harvest.mjs`. Test end-to-end on ONE cell (e.g. cafés in San Diego) for ~5 leads.
7. Only then raise to 50/day and add the Task Scheduler job.

## Notes for the implementer
- Confirm the Sheet's tab name and current headers at runtime (read row 1) before appending —
  don't hard-code column indexes; match by header name like the outreach engine does.
- The existing Email column historically had `"1. email@x.com"` numbering prefixes; **append clean
  emails without prefixes** (the outreach engine strips prefixes on read, but clean is better).
- Reuse the outreach engine's tolerant patterns: quote the spaced tab name in A1 ranges
  (`'Spreadsheet Setup for Sales Tracking'!A1`), and extract IDs from any pasted URLs.
- Ask the user before enabling any paid API or the SMTP RCPT probe.
```
```

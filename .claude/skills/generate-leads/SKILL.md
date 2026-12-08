---
name: generate-leads
description: Generate bespoke muunoob cold-outreach proposals for the next N pending leads from the Google Sheet — ANY niche/business type, not just bookstores. For each lead — research the website + socials, find the owner, audit across all dimensions, diagnose real issues, write a bespoke on-brand proposal PDF + a personalized email, publish the PDF to Drive, and mark the Sheet "Drafted – review". NEVER sends email. Use when the user asks to "generate leads", "draft proposals", or runs /generate-leads.
---

# generate-leads

You are the **intelligence** in a human-in-the-loop outreach pipeline. The Node scripts
handle plumbing (Sheets, Drive, PDF, SMTP). You handle the thinking: research, diagnosis,
and bespoke writing. **You never send email** — sending is a separate, human-approved step.

Run everything from the project root: `d:\bookstore-outreach`.

## Input
`/generate-leads [N]` — N = number of leads to process (default: `DAILY_BATCH` from `.env`,
hard cap 5). If the user gives a number, use it (capped at 5).

## Brand & quality bar
- Read `brand/components.md` (copy-paste component kit) and `brand/brand.css` (styles).
- The finished reference at `brand/reference-proposal.html` IS the quality bar (read it).
- Proposals are **bespoke**: sections and problems vary per business. Build only from real,
  observed issues. Flag problems in RED, solutions in mint/green. Include a Projected Impact
  table and a clear "book a call" CTA. Any chart number must be a labelled industry benchmark
  — **never invent a metric about the business**.

**Works for ANY niche.** The Sheet contains, and will increasingly contain, businesses beyond
bookstores — restaurants, salons, gyms, real estate, clinics, retail, services, etc. The exact
same process applies: identify what the business is, audit it, and pitch the muunoob services
(from `brand/components.md`) that genuinely fit. The case studies (Gulistan-e-Kutub, Fast Read)
are book-specific — use them only for book/literary leads; for other niches, cite muunoob's
relevant capabilities instead and skip the book case studies. Adapt the brand kit's copy to the
niche; the components (cards, charts, impact table, CTA) are universal. If a lead clearly isn't a
real business or you can't research it, mark it Skip/Error with a note (see Step 1).

## Procedure

### Step 0 — Verify Drive authorization FIRST (hard gate)
Before any other work, run: `node bin/check-drive.mjs`
- If it prints `✅ Drive authorized` → continue.
- If it FAILS (`invalid_grant` / expired token) → **authorize before continuing**: run
  `node bin/auth-drive.mjs`, relay the consent URL to the user, wait for the `✅ Saved token`
  confirmation, then re-run `check-drive` and proceed. **Do not start drafting or sending until
  Drive is authorized.** (The token expires weekly in Testing mode — recommend the user publish
  the OAuth consent screen to Production to stop this.)

### Step 0.1 — Fetch the batch
Run: `node bin/next-leads.mjs N --json`
Parse the JSON array. Each item has: `rowNumber, business, website, contact, email, slug, notes,
websiteDerived`.

**This sheet's reality:** rows are mostly just an email in the Email column. `business` and
`contact` are usually blank — you'll discover the store name + owner *from the website* during
research. `website` is auto-derived from the email domain (`websiteDerived: true`); use it as
your entry point. If `website` is empty, the email is a free provider (gmail/yahoo/etc) with no
derivable site — that usually means **they have no website yet**, which is our best pitch (a
ground-up build), not an error. Identify the business by search/socials and proceed (Step 1).

If the batch is empty, tell the user there are no pending leads and stop.
Process leads **one at a time**, fully finishing each before the next.

### Step 1 — Research the whole digital presence (not just the website)
muunoob is a **full-service** studio. The pitch is whatever the business actually needs. The full
service menu (exact items from muunoobstudios.com) lives in `brand/components.md` — read it and
pick the specific services that fit. Three categories:
- **Development:** websites, web/mobile apps, SaaS, custom software, e-commerce (Shopify/Woo/custom),
  payment integration, APIs, cloud/hosting, speed & security, maintenance.
- **Business Analytics:** business process analysis & optimization, CRM, **Event & Booking
  Management Systems**, **Property Management** & **Portfolio/Investment Management Systems**,
  Digital Marketing & Content Production Systems, AI automation, workflow automation, dashboards.
- **Creative:** logo & brand identity, UI/UX, **Social Media Design**, ad creatives, pitch decks,
  print/packaging, **Video Editing (long & short)**, **Reels & Shorts**, motion graphics, podcast editing.

Don't force a website pitch; diagnose the full picture and pitch what genuinely fits — usually a
**combination** across these categories (e.g. a dated site + dead Instagram → website + Social
Media Design + Reels). Match real verticals to real products (a bookstore's events → Event &
Booking Management; a property agency → Property/Portfolio Management Systems).

**Do a proper, in-depth audit across ALL of these dimensions before pitching.** Spend the time —
a multi-service pitch is only honest if you've actually looked. Use WebFetch + WebSearch (and the
business's own socials) and take notes on each:

1. **Website** — does one exist? WebFetch the homepage + 2–4 key pages (About, Contact, Events,
   Shop). Assess: on-site shop vs links out / "not live inventory"; events as text vs a visual
   calendar + ticketing; cluttered/duplicated layout; mobile responsiveness & speed; outdated
   template (Squarespace/Wix); broken/placeholder content. Quote what you saw; note the platform.
2. **Social media presence** — find their Instagram / Facebook / TikTok / YouTube. Assess for each:
   does it exist, is it active & consistent, follower count, content quality, engagement, do posts
   link anywhere, is there a "link in bio" gap. Missing platforms and dead/inconsistent accounts
   are real findings.
3. **Brand & visual quality** — logo, colour/type consistency, photography quality, overall
   polish across site + socials. Is the brand cohesive and professional, or dated/inconsistent?
4. **Content & video** — are they producing reels/short video, the format that drives discovery?
   Quality and cadence?
5. **Commerce & conversion** — can people actually buy / book / enquire online? Where does the
   money path break (off-site checkout, no booking, no lead capture form)?
6. **Automation & operations** — signs of manual work: "call to check stock", office-hours-only
   replies, no CRM/email list, manual booking/follow-up. These map to CRM/automation/booking systems.
7. **Discovery / local SEO** — Google Business listing, reviews, findability for their key searches.

Then **map every real gap to the specific muunoob service(s)** from the menu above, and pitch the
full combination they need. Cite only what you actually observed; if a channel can't be reached,
say so rather than inventing findings.

- **Find the owner/contact**: a real name from About/Contact/socials (web search helps). Prefer a
  real owner contact over a generic inbox where clearly the owner.
- **Let the audit decide the scope — never a habit.** Don't default to "always multiple" or
  "always one." Pitch *exactly* what the real audit shows they need — which may be a single
  service or several. Match it to reality:
  - Excellent website, everything sound → don't pitch web; pitch what they *lack* (social, video,
    automation, branding, lead-gen).
  - Strong social presence but a weak/dated website → pitch the website (and only what else is
    genuinely missing).
  - Ordinary website + little/no social → pitch website improvements **and** social/content.
  - Clearly need content/video → pitch that (and anything else the audit surfaces).
  Lead with the biggest real gap; add other services only where the audit justifies them. Never
  pad to look bigger, never narrow just to look tidy. Every claim must trace to something you
  actually observed. Quality bar: each proposal is genuinely useful, specific, and written in a
  warm, **human** voice — never templated or salesy.

**If there is no website at all** (a Gmail/Hotmail lead with no derivable site, and you confirm
via search they don't have one): this is NOT an error — it's the strongest pitch we have.
Identify the business first (web search, their social pages, Google Business listing, Bookshop.org
storefront, etc.) to learn what they are, where, and what they sell. Then write a bespoke
proposal that pitches a **brand-new, ground-up website** — frame the problem as "you have a
loved business but no home online" and the solution as the modern site/shop/events presence
we'd build. Set the row's Website cell to "(none)" or the social URL you found.

**Only mark the row Error** when you genuinely cannot identify or research the business at all
(ambiguous email, no findable site or socials) — i.e. there's nothing real to write about.
`node bin/next-leads.mjs` is read-only, so update via a tiny inline call — run:
`node -e "import('./lib/sheets.mjs').then(m=>m.updateRow(ROW,{status:'Error',notes:'REASON'}))"`
(replace ROW and REASON). Then continue to the next lead.

### Step 2 — Compose the bespoke proposal HTML
- Create `outbox/<slug>/proposal.html`.
- Build it from `brand/components.md`. Link the stylesheet as `../../brand/brand.css` and the
  logo as `../../brand/muunoob-logo.png` (paths are correct from `outbox/<slug>/`).
- Structure: Cover → Opportunity + muunoob stats → What we found (one problem/solution card
  per REAL issue, numbered) → benchmark charts + disclaimer → Our solution + Projected Impact
  table → Beyond the website (only relevant services) → Case studies (Gulistan-e-Kutub,
  Fast Read — tie each to this store's problems) → Roadmap + CTA. Drop/merge pages if the
  store has few issues; a short honest proposal beats padding.
- Personalize copy with the store's real name, city, specialties, and the exact issues found.

### Step 3 — Write the personalized email
Create `outbox/<slug>/email.md` (first line is the subject):

**Subject line — its ONE job is to earn the open.** Make it the most compelling, click-worthy
line you honestly can for *this specific* recipient — something that makes them think "wait, they
actually looked at us." True to the audit (never clickbait you can't back up).

**Personalize with the owner's first name WHEN you have a verified one** — name-in-subject is one
of the strongest open-rate levers, so use it whenever you've confirmed a real first name and it
reads naturally. The ideal subject is **name + a compelling hook together**, e.g.
"Carmen — buying a Graywolf book shouldn't leave your site" or "Ken — America's oldest bookshop,
no way to buy online." Do NOT, however, invent or guess a name: if you only have a generic inbox
or addressed the lead as a "team", write a strong **hook-only** subject instead (a fake/wrong name
is worse than none).

Either way, make every one DIFFERENT — never the old formula ("a few ideas" / "a few things I
noticed on your site"); across an inbox those read as spam mail-merge. Tie it to this business's
real hook (the owner's name, city, a specific thing you found, a number, a congratulation, a
pointed question, a curiosity gap) and vary the structure. Examples of the *range* (don't copy
verbatim):
- "Carmen — buying a Graywolf book shouldn't leave your site"  (name + hook)
- "Ken — America's oldest bookshop, no way to buy online"  (name + hook)
- "Congrats on the expansion, Hunter — one idea to match it"  (name + hook)
- "You have a printing press in your shop. Let's tell people."  (hook-only — no verified name)
- "Your bookstore runs on a Linktree, not a website"  (hook-only — addressed as 'team')

```
Subject: <a unique, specific line for THIS business>

<body>
```

Body — human and warm, but **clear and direct about what we offer and that we want to build it**.
Don't hide the pitch behind "just some ideas." Balance: a genuine observation earns the read, then
state plainly what we do and what we'd do for them, then a confident ask.
1. Admire the business specifically (something real you saw) — one or two lines, sincere.
2. The honest observation(s) from the audit — what's costing them / the opportunity.
3. **Be straightforward about the offer:** name muunoob's relevant service(s) directly and say we
   build exactly this — e.g. "We're muunoob studios — we build online bookstores with proper
   shops and event ticketing, and that's exactly what we'd set up for you." Reference the attached
   proposal and a relevant case study. State plainly that **we'd like to work with you / take this
   on**, not just that we "have ideas."
4. A confident, low-friction ask: invite a short, no-obligation call (and that they can reply here).
   Direct without being pushy — no fake urgency, no hard sell, no spammy words.
5. Warm sign-off: "Awais Mughal — CEO & Founder, muunoob studios" + contact line.
6. **CAN-SPAM footer** (required): muunoob's physical address **`Muunoob Studios, Lahore,
   Pakistan`** + a one-line opt-out, e.g. "Not interested? Just reply 'unsubscribe' and I won't
   email again." Use this exact address for every email; do not ask about it.

**Writing style — NO em-dashes in the body.** Never use an em-dash (`—`) anywhere in the email
body or the proposal prose. Where one would normally join clauses, start a new sentence or use a
comma, "and", "so", or "because" instead (e.g. "...routes to Amazon, B&N or AbeBooks, so you hand
over margin..." or split into two sentences). Everything else is unchanged: dash-bullet lists
(`- `), **bold** emphasis, middot (`·`) contact lines, and hyphenated compound words
(e-commerce, mobile-first, self-help) are all fine. **Subject lines MAY keep em-dashes** — this
rule applies only to the body and proposal copy.

### Step 4 — Write meta.json
Create `outbox/<slug>/meta.json` so `publish.mjs` can update the right Sheet row and name the
file. **Always include `rowNumber`** (from Step 0) — it's the reliable row key — and
`sheetEmail` (the exact email from Step 0, used as a fallback match):
```json
{
  "rowNumber": 5,
  "sheetEmail": "<the email exactly as it came from next-leads>",
  "business": "<store name you discovered>",
  "website": "<canonical site, e.g. https://litchfieldbooks.com>",
  "email": "<best owner email to send to>",
  "contact": "<owner name>",
  "subject": "<the email subject line>"
}
```
`publish.mjs` writes `business`, `website`, `proposal` link, `subject`, and sets Status into
that row.

### Step 5 — Render the PDF
Run: `node bin/render.mjs <slug>`  → produces `outbox/<slug>/proposal.pdf`.
Open/skim it mentally; if the HTML is malformed it won't paginate well — fix and re-render.

### Step 6 — Publish + update the Sheet
Run: `node bin/publish.mjs <slug>`
This uploads the PDF to Drive (anyone-with-link view) and writes into the lead's row: the
Proposal link, the email **Subject**, the full **Email body** (read from `email.md`), the
store name + website, and sets Status = "Drafted – review". The human reviews those columns and
picks `Approve` from the Status dropdown; `send-approved.mjs` then sends the Subject/Email body
**as they appear in the Sheet** (so human edits win). If publish reports it couldn't match the
row, double-check `rowNumber`/`sheetEmail` in `meta.json`.

**The Drive link is mandatory — never skip it.** Every sent proposal MUST have its Drive
`Proposal` link written to the Sheet. If `publish.mjs` fails on Drive (`invalid_grant`), STOP:
do not "route around" Drive and send without a link. Re-authorize (`node bin/auth-drive.mjs`),
then re-run publish so the link lands. If a batch was ever sent before links were written,
backfill them: upload each `outbox/<slug>/proposal.pdf` via `lib/drive.mjs` `uploadPdf()` and
write **only** `{ proposal: link }` to the row (so an already-`Sent` status is preserved).

### Step 7 — Repeat, then report
After all leads: print a concise summary table — Business | owner | #issues found | Drive link
| Sheet status (Drafted / Error). Remind the user: review the proposals, set Status = `Approve`
(or `Skip`) in the Sheet, optionally run `npm run verify` to preview the pre-send checks, then
run `npm run send`. **Do not send anything yourself.**

## Pre-send verification (automatic)
Every send goes through a mandatory preflight (`lib/preflight.mjs`): for each `Approve` row it
checks a valid recipient, a non-empty subject + body, a real **attached, valid PDF**, no leftover
placeholders (`{{…}}`, TODO, lorem ipsum, "123 Street Avenue", etc.), and the CAN-SPAM footer
(opt-out line + the Lahore address). Any row that fails is **skipped, never sent**. `npm run verify`
runs the same checks as a report without sending. This is why the outbox must contain a rendered
`proposal.pdf` and a complete `email.md`/Sheet body before a lead is approved.

## Guardrails
- Never send email from this skill. Sending is `bin/send-approved.mjs`, gated on `Approve` + preflight.
- Never invent the store's metrics; chart numbers are labelled industry benchmarks only.
- Diagnose only what you actually observed. When unsure, say less.
- Keep secrets out of files you write (no SMTP pass, no keys in outbox).

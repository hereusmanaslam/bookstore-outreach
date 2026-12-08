# Bookstore Cold-Outreach Engine — muunoob studios

A semi-automated, **human-in-the-loop** pipeline that turns a Google Sheet of bookstore
leads into bespoke, on-brand proposal PDFs + personalized emails — and only sends after a
human approves each one.

- **Intelligence** (research + bespoke writing) = done by Claude Code via the
  `/generate-leads` skill. No Anthropic API key needed.
- **Plumbing** (Sheets, Drive, PDF, SMTP) = small Node scripts in `bin/` + `lib/`.

```
bin/   next-leads · render · publish · send-approved · doctor
lib/   config · sheets · drive · mailer
brand/ brand.css · components.md · muunoob-logo.png
outbox/<slug>/  proposal.html · proposal.pdf · email.md · meta.json   (gitignored)
.claude/skills/generate-leads/SKILL.md
```

## The flow

1. **Generate** — `/generate-leads 3` (in Claude Code). For each pending lead: research the
   site, find the owner, diagnose real issues, write a bespoke proposal HTML + email, render
   a PDF, upload to Drive, set Sheet status **Drafted – review**. Never sends.
2. **Review** — for each drafted row the Sheet now shows the **Proposal** Drive link, the
   **Subject**, and the full **Email body**. Read them (edit the Subject/Email body cells if you
   want — your edits are what gets sent), then pick **`Approve`** from the **Status dropdown**
   (or `Skip`).
3. **Send** — `npm run send`. Every `Approve` row first passes a **mandatory preflight** (valid
   recipient, subject, body, a real attached PDF, no leftover placeholders, CAN-SPAM footer); any
   row that fails is **skipped, never sent**. Passing rows go out via Hostinger SMTP with the PDF
   attached, then Status = `Sent` + today's date. Run `npm run verify` anytime to see the report
   without sending.

Status lifecycle: `(blank/Pending)` → `Drafted – review` → `Approve` → `Sent`.
`Skip` / `Error` / `Replied` are optional.

---

## One-time setup

### 1. Install
```powershell
cd d:\bookstore-outreach
npm install
```
Node 18+ and Microsoft Edge (already on Windows) are required. No other installs.

### 2. Google Cloud + service account
1. Go to <https://console.cloud.google.com> → create a project (e.g. "muunoob-outreach").
2. **APIs & Services → Enable APIs**: enable **Google Sheets API** and **Google Drive API**.
3. **APIs & Services → Credentials → Create credentials → Service account**. Name it, create.
4. Open the service account → **Keys → Add key → Create new key → JSON**. Download it.
5. Save that file as `secrets/service-account.json` in this project.
6. Copy the service account's email (looks like `…@….iam.gserviceaccount.com`).
7. **Share the Google Sheet** with that email as **Editor**.
8. **Share the Drive folder** (where proposals are stored) with that email as **Editor**.

### 2b. Drive via OAuth (required for uploads)
Service accounts have **no Drive storage quota** and can't own files in a personal Google Drive,
so PDF uploads use **your** Google account via OAuth (the service account is still used for
Sheets + folder checks).

1. **OAuth consent screen**: Google Cloud → APIs & Services → **OAuth consent screen** →
   User type **External** → fill app name + your email → Save. Under **Test users**, add the
   Google account that **owns the Drive folder**. (No need to publish the app.)
2. **Credentials** → **Create credentials → OAuth client ID** → Application type **Desktop app**
   → Create → **Download JSON**.
3. Save that file as `secrets/oauth-client.json`.
4. Authorize once:
   ```powershell
   npm run auth-drive
   ```
   A browser opens — sign in with the **same** account that owns the Drive folder and approve.
   A refresh token is saved to `secrets/oauth-token.json` (gitignored). Done.

### 3. Configure `.env`
```powershell
copy .env.example .env
```
Then fill in `.env`:
- `SMTP_PASS` — the mailbox password for `business@muunoobstudios.com` (Hostinger).
- `SHEET_ID` — from the Sheet URL: `.../spreadsheets/d/`**`SHEET_ID`**`/edit`.
- `SHEET_TAB` — the worksheet/tab name holding leads (default `Leads`).
- `DRIVE_FOLDER_ID` — from the folder URL: `.../folders/`**`DRIVE_FOLDER_ID`**.
- `DAILY_BATCH` — leads per run (default 3, max 5).

`.env` and `secrets/` are gitignored. **Never paste secrets into chat or commits.**

### 4. The Sheet
A tab (default `Leads`) with a header row. Columns are matched by name (case-insensitive),
so order doesn't matter and extras are fine. Recognized columns:

| Business | Website | Contact name | Email | Status | Proposal | Subject | Date sent | Notes |

Only `Business`/`Website` are strictly needed to start. Leave `Status` blank for new leads.

### 5. Prepare the sheet (one-time, idempotent)
```powershell
npm run setup-sheet
```
Adds the tracking columns (`Website`, `Proposal (Drive link)`, `Subject`, `Email body`,
`Date sent`) if missing, and puts a **dropdown** on the `Status` column
(`Pending / Drafted – review / Approve / Sent / Skip / Error / Replied`). Safe to re-run.

### 6. Verify everything
```powershell
npm run doctor          # checks env, key, Sheets, Drive, PDF renderer
npm run doctor -- --smtp # also tests SMTP login
node bin/next-leads.mjs # should print a real pending lead
```

---

## Daily use

```powershell
# 1. Draft proposals for the next 3 pending leads (inside Claude Code):
/generate-leads 3

# 2. Review in the Sheet — set Status = Approve on the rows you want to send.

# 3. Test the send on YOURSELF first (does not touch the Sheet):
node bin/send-approved.mjs --to you@example.com --limit 1
#    dry run (sends nothing, shows what would go):
node bin/send-approved.mjs --dry-run

# 4. Send for real (only Approve rows; stamps Sent + date):
npm run send
```

### Individual scripts
| Command | What it does |
|---|---|
| `node bin/next-leads.mjs [n] [--json]` | Print next n pending leads (verifies Sheets auth). |
| `node bin/render.mjs <slug>` | `outbox/<slug>/proposal.html` → `proposal.pdf` (headless Edge). |
| `node bin/publish.mjs <slug>` | Upload PDF to Drive (link view), write link + `Drafted – review`. |
| `node bin/verify.mjs` | Pre-send verification report (sends nothing). `--drafted`, `--all`. |
| `node bin/send-approved.mjs` | Verify **then** send `Approve` rows (Subject + Email body from the Sheet), set `Sent` + date. `--to`, `--dry-run`, `--limit`, `--force`. |
| `node bin/setup-sheet.mjs` | Add tracking columns + Status dropdown (idempotent). |
| `node bin/doctor.mjs [--smtp]` | Preflight all integrations. |

---

## Deliverability & legal guardrails
- **Human-in-the-loop**: nothing sends without an explicit `Approve` in the Sheet.
- Keep volume to **3–5/day** from the main inbox and ramp gradually.
- Every email includes a **CAN-SPAM footer**: muunoob's physical mailing address + a one-line
  opt-out. Set the mailing address once (the skill will ask if it isn't recorded).
- Chart figures are labelled **industry benchmarks**, never invented store metrics.

---

## Phase 2 — scheduling (after the manual loop works)
Drafting can be scheduled; **sending stays manual**. Windows Task Scheduler daily job:

```
Program:   claude
Arguments: -p "/generate-leads 3"
Start in:  d:\bookstore-outreach
```

This drafts proposals each morning into `Drafted – review`; a human still approves before any
send.

---

## Notes / decisions
- Send from the **main inbox** `business@muunoobstudios.com` (Hostinger, `smtp.hostinger.com:465` SSL).
- Approval gate = the literal value `Approve` in the Status column.
- Brand kit (`brand/`) is extracted from the Litchfield reference proposal — reuse it for every store.

---

## Setup for a new machine / teammate

Nothing secret is in this repo (`.env`, `secrets/`, `outbox/` are gitignored). To run it:

1. **Install Node 18+**, then: `npm install`
2. **Copy the env template:** `cp .env.example .env`, then fill in:
   - `SHEET_ID` — the shared Google Sheet (pre-filled in the example).
   - `GOOGLE_APPLICATION_CREDENTIALS` — path to a Google **service-account JSON** with access to the Sheet.
   - SMTP vars (`SMTP_HOST/USER/PASS/...`) — **your own** mailbox, only if you intend to actually send. For a demo you can skip sending.
3. **Drive uploads** use OAuth: run `npm run auth-drive` and authorize **your own** Google account (the engine re-auths per user — it does not need anyone else's token).
4. **Sanity check:** `npm run doctor`

### Access to the Sheet + data (for a demo)
- **View everything live:** Awais shares the Google Sheet with your Google account — you see all leads, statuses, proposal links, and sent history directly in Google Sheets.
- **Run the pipeline against it:** you need the **service-account key** (sent over a secure channel, not email/GitHub); the Sheet is already shared with that service account as Editor.

### Never commit secrets
`.env`, `secrets/*.json`, and `outbox/` stay out of git. Keep them that way.

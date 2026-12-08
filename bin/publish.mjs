#!/usr/bin/env node
// Upload a lead's proposal PDF to Google Drive (anyone-with-link view) and,
// when the lead is found in the Sheet, write the link + set status "Drafted – review".
//
//   node bin/publish.mjs <slug>                 # uploads outbox/<slug>/proposal.pdf
//   node bin/publish.mjs <slug> --no-sheet      # upload only, don't touch the Sheet
//   node bin/publish.mjs <slug> --json
//
// Reads optional outbox/<slug>/meta.json for { business, website, email, subject }
// which is used to locate the Sheet row and name the Drive file.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/config.mjs";
import { uploadPdf, ensureDriveAuth } from "../lib/drive.mjs";
import { findRow, updateRow, STATUS, slugify } from "../lib/sheets.mjs";
import { parseEmailMd } from "../lib/mailer.mjs";

const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith("-"));
const noSheet = args.includes("--no-sheet");
const asJson = args.includes("--json");

if (!slug) {
  console.error("Usage: node bin/publish.mjs <slug> [--no-sheet] [--json]");
  process.exit(1);
}

const dir = join(ROOT, "outbox", slug);
const pdfPath = join(dir, "proposal.pdf");
const metaPath = join(dir, "meta.json");

if (!existsSync(pdfPath)) {
  console.error(`❌ Missing ${pdfPath}. Render the proposal first: node bin/render.mjs ${slug}`);
  process.exit(1);
}

const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, "utf8")) : {};
const niceName =
  (meta.business ? `${meta.business} — muunoob proposal` : `${slug} — muunoob proposal`) + ".pdf";

// Pull the email subject + body from email.md so they land in the Sheet for review.
const emailPath = join(dir, "email.md");
let emailSubject = meta.subject || "";
let emailBody = "";
if (existsSync(emailPath)) {
  const parsed = parseEmailMd(readFileSync(emailPath, "utf8"));
  if (parsed.subject) emailSubject = emailSubject || parsed.subject;
  emailBody = parsed.body;
}

try {
  // Hard gate: Drive must be authorized. If the token is dead, stop here with a
  // clear message instead of silently proceeding without a proposal link.
  await ensureDriveAuth();
  const { link } = await uploadPdf(pdfPath, niceName);

  let sheetUpdated = [];
  if (!noSheet) {
    // Prefer the explicit rowNumber from meta.json (most reliable); fall back to
    // matching by the email/website/business carried in meta.
    let rowNumber = Number.isInteger(meta.rowNumber) ? meta.rowNumber : null;
    if (!rowNumber) {
      const row = await findRow({
        website: meta.sheetEmail ? null : meta.website,
        email: meta.sheetEmail || meta.email,
        business: meta.business,
      });
      rowNumber = row?.rowNumber || null;
    }
    if (rowNumber) {
      sheetUpdated = await updateRow(rowNumber, {
        proposal: link,
        status: STATUS.DRAFTED,
        ...(emailSubject ? { subject: emailSubject } : {}),
        ...(emailBody ? { emailBody } : {}),
        ...(meta.business ? { business: meta.business } : {}),
        ...(meta.website ? { website: meta.website } : {}),
        ...(meta.email ? { email: meta.email } : {}),
        ...(meta.cc ? { cc: meta.cc } : {}),
      });
    }
  }

  if (asJson) {
    console.log(JSON.stringify({ slug, link, sheetUpdated }, null, 2));
  } else {
    console.log(`\n✅ Uploaded: ${link}`);
    if (!noSheet) {
      console.log(
        sheetUpdated.length
          ? `   Sheet updated (${sheetUpdated.join(", ")}) → status "${STATUS.DRAFTED}".`
          : `   ⚠ Could not match a Sheet row from meta.json (uploaded anyway).`
      );
    }
    console.log("");
  }
} catch (err) {
  console.error(`\n❌ ${err.message}\n`);
  process.exit(1);
}

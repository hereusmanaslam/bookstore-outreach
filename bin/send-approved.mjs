#!/usr/bin/env node
// Send proposals for rows whose Status is EXACTLY "Approve" (case-insensitive,
// trimmed). EVERY row passes a mandatory preflight (lib/preflight.mjs) first —
// recipient, subject, body, a valid attached PDF, no placeholders, CAN-SPAM —
// and a row that fails is skipped (never sent), then Status = "Sent" + date.
//
//   node bin/send-approved.mjs            # verify + send all Approve rows
//   node bin/send-approved.mjs --to me@x  # OVERRIDE recipient (test mode)
//   node bin/send-approved.mjs --dry-run  # verify only, send nothing
//   node bin/send-approved.mjs --limit 3
//   node bin/send-approved.mjs --force    # send rows even if preflight finds errors (discouraged)
//
// SAFETY: nothing is sent unless Status == "Approve" AND preflight passes. Use --to to test on yourself.
import { readLeads, updateRow, STATUS, slugify } from "../lib/sheets.mjs";
import { sendMail, verifyConnection } from "../lib/mailer.mjs";
import { preflightRow, preflightBatch } from "../lib/preflight.mjs";
import { config } from "../lib/config.mjs";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const force = args.includes("--force");
const toOverride = (() => {
  const i = args.indexOf("--to");
  return i !== -1 ? args[i + 1] : null;
})();
const limit = (() => {
  const i = args.indexOf("--limit");
  return i !== -1 ? parseInt(args[i + 1], 10) : Infinity;
})();

const isApprove = (s) => String(s ?? "").trim().toLowerCase() === "approve";
const todayStamp = () => new Date().toISOString().slice(0, 10);

try {
  const { rows } = await readLeads();
  const approved = rows.filter((r) => isApprove(r.status)).slice(0, limit);

  if (approved.length === 0) {
    console.log('No rows with Status = "Approve". Nothing to send.');
    process.exit(0);
  }

  console.log(`\nFound ${approved.length} approved row(s). Verifying each before sending…`);
  if (toOverride) console.log(`⚠ TEST MODE: all mail will go to ${toOverride}, not the leads.`);

  // ---- Preflight: verify every row ----
  const checked = approved.map((row) => {
    const pf = preflightRow(row, slugify(row.website || row.business));
    return { row, ...pf, recipient: toOverride || row.email };
  });

  console.log("\n── Verification ─────────────────────────────");
  for (const c of checked) {
    const label = c.row.business || `row ${c.row.rowNumber}`;
    if (c.errors.length === 0) {
      console.log(`  ✅ ${label} — ${c.hasPdf ? "PDF ok" : "no PDF"} · "${c.subject}"`);
    } else {
      console.log(`  ❌ ${label}:`);
      for (const e of c.errors) console.log(`       - ${e}`);
    }
    for (const w of c.warnings) console.log(`       ⚠ ${w}`);
  }

  // Batch-level checks (cap, duplicate subjects) — advisory.
  const batchIssues = preflightBatch(checked, { dailyCap: config.dailyBatch });
  if (batchIssues.length) {
    console.log("\n  Batch notes:");
    for (const i of batchIssues) console.log(`       ⚠ ${i}`);
  }
  console.log("─────────────────────────────────────────────");

  const sendable = checked.filter((c) => c.recipient && (force || c.errors.length === 0));
  const blocked = checked.filter((c) => !c.recipient || (!force && c.errors.length > 0));
  if (blocked.length) {
    console.log(`\n${blocked.length} row(s) will be SKIPPED (failed verification): ${blocked.map((c) => c.row.business || c.row.rowNumber).join(", ")}`);
    if (force) console.log("  (--force is set, so rows are sent anyway where a recipient exists)");
  }

  if (dryRun) {
    console.log(`\nDry-run complete. ${sendable.length} would send, ${blocked.length} blocked.\n`);
    process.exit(0);
  }
  if (sendable.length === 0) {
    console.log("\nNothing passed verification. Nothing sent.\n");
    process.exit(blocked.length ? 1 : 0);
  }

  // ---- SMTP connectivity ----
  try {
    await verifyConnection();
  } catch (e) {
    console.error(`\n❌ SMTP connection failed: ${e.message}\nCheck SMTP_* in .env.\n`);
    process.exit(1);
  }

  // ---- Send ----
  let sent = 0;
  console.log("");
  for (const c of sendable) {
    const cc = toOverride ? undefined : (c.row.cc && c.row.cc.trim()) || undefined;
    const info = await sendMail({
      to: c.recipient,
      cc,
      subject: c.subject,
      body: c.body,
      attachments: c.attachments,
    });
    if (!toOverride) {
      await updateRow(c.row.rowNumber, { status: STATUS.SENT, dateSent: todayStamp() });
    }
    sent++;
    const sentNote = info?.savedToSent ? " · copy in Sent" : "";
    console.log(
      `  • SENT to ${c.recipient}${cc ? ` (cc ${cc})` : ""} | "${c.subject}"${sentNote}${toOverride ? " (test, Sheet not updated)" : ""}`
    );
  }

  console.log(`\nDone. Sent ${sent} email(s)${blocked.length ? `, skipped ${blocked.length} that failed verification` : ""}.\n`);
} catch (err) {
  console.error(`\n❌ ${err.message}\n`);
  process.exit(1);
}

#!/usr/bin/env node
// Pre-send verification report — runs the same checks as send-approved, but
// sends nothing. Use it to confirm a batch is ready before approving/sending.
//
//   node bin/verify.mjs            # verify the rows currently set to "Approve"
//   node bin/verify.mjs --drafted  # verify the "Drafted – review" rows too
//   node bin/verify.mjs --all      # verify every row that has a proposal/email
import { readLeads, slugify } from "../lib/sheets.mjs";
import { preflightRow, preflightBatch } from "../lib/preflight.mjs";
import { config } from "../lib/config.mjs";

const args = process.argv.slice(2);
const includeDrafted = args.includes("--drafted");
const all = args.includes("--all");

const norm = (s) => String(s ?? "").trim().toLowerCase();

const { rows } = await readLeads();
const target = rows.filter((r) => {
  const s = norm(r.status);
  if (all) return r.email || r.proposal || r.emailBody;
  if (includeDrafted) return s === "approve" || s.startsWith("drafted");
  return s === "approve";
});

if (target.length === 0) {
  console.log("\nNo matching rows to verify. (Try --drafted or --all.)\n");
  process.exit(0);
}

console.log(`\nVerifying ${target.length} row(s):\n`);
let okCount = 0,
  badCount = 0;
const checked = [];
for (const row of target) {
  const pf = preflightRow(row, slugify(row.website || row.business));
  checked.push({ subject: pf.subject });
  const label = `${row.business || "(no name)"} [row ${row.rowNumber}] → ${row.email || "(no email)"}`;
  if (pf.errors.length === 0) {
    okCount++;
    console.log(`  ✅ ${label}`);
    console.log(`        "${pf.subject}" · ${pf.hasPdf ? "PDF ok" : "no PDF"}`);
  } else {
    badCount++;
    console.log(`  ❌ ${label}`);
    for (const e of pf.errors) console.log(`        - ${e}`);
  }
  for (const w of pf.warnings) console.log(`        ⚠ ${w}`);
}

const batchIssues = preflightBatch(
  target.map((r, i) => ({ subject: checked[i].subject })),
  { dailyCap: config.dailyBatch }
);
if (batchIssues.length) {
  console.log("\n  Batch notes:");
  for (const i of batchIssues) console.log(`     ⚠ ${i}`);
}

console.log(`\n${badCount === 0 ? "All good — ready to send." : `${badCount} row(s) would be BLOCKED, ${okCount} ready.`}\n`);
process.exit(badCount === 0 ? 0 : 1);

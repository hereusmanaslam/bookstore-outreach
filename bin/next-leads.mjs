#!/usr/bin/env node
// Fetch the next N pending leads from the Google Sheet and print them.
//
//   node bin/next-leads.mjs [n]        # default n = DAILY_BATCH (from .env)
//   node bin/next-leads.mjs 3 --json   # machine-readable output for the skill
//
// Verifies Sheets auth end-to-end. If you can see a real lead here, auth works.
import { config } from "../lib/config.mjs";
import { nextPending, slugify } from "../lib/sheets.mjs";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const nArg = args.find((a) => /^\d+$/.test(a));
const n = nArg ? Math.min(parseInt(nArg, 10), 5) : config.dailyBatch;

try {
  const leads = await nextPending(n);
  const enriched = leads.map((l) => ({
    ...l,
    slug: slugify(l.website || l.business || l.email || `row-${l.rowNumber}`),
  }));

  if (asJson) {
    process.stdout.write(JSON.stringify(enriched, null, 2) + "\n");
    process.exit(0);
  }

  if (enriched.length === 0) {
    console.log("No pending leads. (All rows are processed, or the Status column is non-blank.)");
    process.exit(0);
  }

  console.log(`\nNext ${enriched.length} pending lead(s):\n`);
  for (const l of enriched) {
    console.log(`  Row ${l.rowNumber}  ${l.business || "(no name)"}`);
    console.log(`    Website : ${l.website || "—"}`);
    console.log(`    Contact : ${l.contact || "—"}  <${l.email || "—"}>`);
    console.log(`    Slug    : ${l.slug}`);
    if (l.notes) console.log(`    Notes   : ${l.notes}`);
    console.log("");
  }
} catch (err) {
  console.error(`\n❌ ${err.message}\n`);
  process.exit(1);
}

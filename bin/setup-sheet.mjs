#!/usr/bin/env node
// One-time (idempotent) sheet setup:
//   1. Ensures the tracking columns exist: Website, Proposal (Drive link),
//      Subject, Email body, Date sent.
//   2. Adds a dropdown (data validation) on the Status column so you can pick
//      Pending / Drafted – review / Approve / Sent / Skip / Error / Replied.
//
//   node bin/setup-sheet.mjs
//
// Safe to re-run. Does not touch your lead data.
import { sheets as sheetsApi, auth as googleAuth } from "@googleapis/sheets";
import { config } from "../lib/config.mjs";
import { STATUS } from "../lib/sheets.mjs";

const SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];
const auth = new googleAuth.GoogleAuth({ keyFile: config.credentialsPath, scopes: SCOPES });
const api = sheetsApi({ version: "v4", auth });
const ssId = config.sheetId;
const tabName = config.sheetTab;
const qTab = `'${tabName.replace(/'/g, "''")}'`;

const norm = (s) => String(s ?? "").trim().toLowerCase();
const colToA1 = (i0) => {
  let n = i0 + 1, s = "";
  while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
  return s;
};

// 1. locate the sheet (for its numeric id) + current header row
const meta = await api.spreadsheets.get({ spreadsheetId: ssId });
const sheet = meta.data.sheets.find((s) => s.properties.title === tabName);
if (!sheet) {
  console.error(`❌ Tab "${tabName}" not found. Tabs: ${meta.data.sheets.map((s) => s.properties.title).join(", ")}`);
  process.exit(1);
}
const gid = sheet.properties.sheetId;

const headerRes = await api.spreadsheets.values.get({ spreadsheetId: ssId, range: `${qTab}!1:1` });
let header = headerRes.data.values?.[0] || [];

// 2. ensure tracking columns exist (append any missing, by name)
const REQUIRED = ["Cc", "Website", "Proposal (Drive link)", "Subject", "Email body", "Date sent"];
const have = new Set(header.map(norm));
const toAppend = REQUIRED.filter((c) => !have.has(norm(c)));
if (toAppend.length) {
  const startCol = header.length;
  const range = `${qTab}!${colToA1(startCol)}1:${colToA1(startCol + toAppend.length - 1)}1`;
  await api.spreadsheets.values.update({
    spreadsheetId: ssId, range, valueInputOption: "RAW", requestBody: { values: [toAppend] },
  });
  header = header.concat(toAppend);
  console.log(`✅ Added columns: ${toAppend.join(", ")}`);
} else {
  console.log("✅ Tracking columns already present.");
}

// 3. find Status column, apply a dropdown to rows 2..1000
const statusIdx = header.findIndex((h) => ["status", "stage", "state"].includes(norm(h)));
if (statusIdx === -1) {
  console.error("❌ No Status column found — add a 'Status' header, then re-run.");
  process.exit(1);
}
const values = ["Pending", STATUS.DRAFTED, STATUS.APPROVE, STATUS.SENT, STATUS.SKIP, STATUS.ERROR, STATUS.REPLIED];
await api.spreadsheets.batchUpdate({
  spreadsheetId: ssId,
  requestBody: {
    requests: [
      {
        setDataValidation: {
          range: { sheetId: gid, startRowIndex: 1, endRowIndex: 1000, startColumnIndex: statusIdx, endColumnIndex: statusIdx + 1 },
          rule: {
            condition: { type: "ONE_OF_LIST", values: values.map((v) => ({ userEnteredValue: v })) },
            showCustomUi: true,
            strict: false,
          },
        },
      },
    ],
  },
});
console.log(`✅ Status dropdown added on column ${colToA1(statusIdx)} (${values.join(" / ")}).`);
console.log("\nDone. Review a row, pick 'Approve' from the Status dropdown, then run: npm run send\n");

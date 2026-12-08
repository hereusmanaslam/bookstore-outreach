// Google Sheets access for the outreach pipeline.
// Reads leads, maps the header row to logical fields, and writes status updates
// back by matching on a stable key (Website, falling back to Email/Business).
import { sheets as sheetsApi, auth as googleAuth } from "@googleapis/sheets";
import { existsSync } from "node:fs";
import { config } from "./config.mjs";

const SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];

// Logical field -> list of accepted header names (case-insensitive, trimmed).
// Adapts to the user's real columns without forcing an exact schema.
const FIELD_ALIASES = {
  business: ["business", "store", "name", "business name", "store name", "company"],
  website: ["website", "site", "url", "web", "domain"],
  contact: ["contact name", "contact", "owner", "owner name", "name of contact"],
  email: ["email", "e-mail", "email address", "contact email"],
  status: ["status", "stage", "state"],
  cc: ["cc", "cc email", "copy", "cc:"],
  proposal: ["proposal", "proposal link", "proposal (drive link)", "drive link", "pdf", "link"],
  subject: ["subject", "email subject"],
  emailBody: ["email body", "email content", "email preview", "message body", "draft email", "email draft", "email text", "body"],
  dateSent: ["date sent", "sent date", "date", "sent"],
  notes: ["notes", "note", "comments", "remarks"],
};

let _sheetsClient = null;

async function getClient() {
  if (_sheetsClient) return _sheetsClient;
  const keyFile = config.credentialsPath;
  if (!existsSync(keyFile)) {
    throw new Error(
      `Service-account key not found at ${keyFile}.\n` +
        `Download it from Google Cloud and place it there (see README), or set ` +
        `GOOGLE_APPLICATION_CREDENTIALS in .env.`
    );
  }
  const auth = new googleAuth.GoogleAuth({ keyFile, scopes: SCOPES });
  _sheetsClient = sheetsApi({ version: "v4", auth });
  return _sheetsClient;
}

function normalize(s) {
  return String(s ?? "").trim().toLowerCase();
}

// Build a map: logical field -> 0-based column index, from the header row.
function mapHeaders(headerRow) {
  const map = {};
  headerRow.forEach((cell, idx) => {
    const h = normalize(cell);
    for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
      if (map[field] === undefined && aliases.includes(h)) map[field] = idx;
    }
  });
  return map;
}

function colToA1(idx0) {
  let n = idx0 + 1;
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

// A1 ranges require the sheet name quoted when it contains spaces/punctuation.
// Always quoting (and escaping embedded quotes) is safe.
function quoteTab(tab) {
  return `'${String(tab).replace(/'/g, "''")}'`;
}

// Free webmail / ISP domains we can't treat as a store's own website.
const GENERIC_DOMAINS = new Set([
  "gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "aol.com", "icloud.com",
  "me.com", "msn.com", "live.com", "comcast.net", "att.net", "sbcglobal.net",
  "verizon.net", "bellsouth.net", "cox.net", "ymail.com", "protonmail.com",
]);

// Strip a leading list number like "1. " or "23) " and trim.
export function cleanEmail(raw) {
  return String(raw || "").replace(/^\s*\d+[.)]\s*/, "").trim();
}

// Derive a website from an email's domain, unless it's a free provider.
// Returns "" when nothing usable can be derived.
export function deriveWebsite(email) {
  const m = cleanEmail(email).match(/@([^@\s]+)$/);
  if (!m) return "";
  const domain = m[1].toLowerCase().replace(/[.,;]+$/, "");
  if (GENERIC_DOMAINS.has(domain)) return "";
  return `https://${domain}`;
}

// Read the whole leads tab. Returns { headerMap, rows } where each row is
// { rowNumber (1-based sheet row), ...logical fields, _raw }.
export async function readLeads() {
  const sheets = await getClient();
  const tab = config.sheetTab;
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: config.sheetId,
    range: quoteTab(tab),
  });
  const values = res.data.values || [];
  if (values.length === 0) return { headerMap: {}, rows: [], tab };
  const headerMap = mapHeaders(values[0]);
  if (headerMap.business === undefined && headerMap.website === undefined) {
    throw new Error(
      `Could not find expected columns in tab "${tab}". ` +
        `Need at least a Business or Website column. Found header: ${JSON.stringify(values[0])}`
    );
  }
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const raw = values[i];
    const get = (f) => (headerMap[f] === undefined ? "" : (raw[headerMap[f]] ?? ""));
    const row = {
      rowNumber: i + 1,
      business: get("business"),
      website: get("website"),
      contact: get("contact"),
      email: get("email"),
      cc: get("cc"),
      status: get("status"),
      proposal: get("proposal"),
      subject: get("subject"),
      emailBody: get("emailBody"),
      dateSent: get("dateSent"),
      notes: get("notes"),
      _raw: raw,
    };
    row.email = cleanEmail(row.email);
    // No explicit website column value? derive it from the email domain.
    if (!row.website) {
      row.website = deriveWebsite(row.email);
      row.websiteDerived = !!row.website;
    }
    // skip fully empty rows
    if (!row.business && !row.website && !row.email) continue;
    rows.push(row);
  }
  return { headerMap, rows, tab };
}

// Pending = blank status (or explicitly "pending").
export function isPending(row) {
  const s = normalize(row.status);
  return s === "" || s === "pending";
}

// Get up to n pending leads.
export async function nextPending(n) {
  const { rows } = await readLeads();
  return rows.filter(isPending).slice(0, n);
}

// Update specific logical fields on a given sheet row. Only writes columns that
// exist in the header. Returns the list of fields actually written.
export async function updateRow(rowNumber, updates) {
  const sheets = await getClient();
  const { headerMap, tab } = await readLeads();
  const data = [];
  const written = [];
  for (const [field, value] of Object.entries(updates)) {
    const col = headerMap[field];
    if (col === undefined) continue; // column not present; skip silently
    const a1 = `${quoteTab(tab)}!${colToA1(col)}${rowNumber}`;
    data.push({ range: a1, values: [[value]] });
    written.push(field);
  }
  if (data.length === 0) return [];
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: config.sheetId,
    requestBody: { valueInputOption: "USER_ENTERED", data },
  });
  return written;
}

// Find a row by website (preferred), else email, else business name.
export async function findRow({ website, email, business }) {
  const { rows } = await readLeads();
  const w = normalize(website),
    e = normalize(email),
    b = normalize(business);
  return (
    rows.find((r) => w && normalize(r.website) === w) ||
    rows.find((r) => e && normalize(r.email) === e) ||
    rows.find((r) => b && normalize(r.business) === b) ||
    null
  );
}

export const STATUS = {
  PENDING: "Pending",
  DRAFTED: "Drafted – review",
  APPROVE: "Approve",
  SENT: "Sent",
  SKIP: "Skip",
  ERROR: "Error",
  REPLIED: "Replied",
};

// Helper: slug for a store (used for outbox folder names & filenames).
export function slugify(s) {
  return String(s || "lead")
    .toLowerCase()
    .replace(/https?:\/\//, "")
    .replace(/www\./, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

// Pre-send verification. Everything about a proposal email is checked here BEFORE
// it can be sent. Shared by bin/send-approved.mjs (mandatory gate) and bin/verify.mjs.
import { existsSync, readFileSync, readdirSync, statSync, openSync, readSync, closeSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./config.mjs";
import { parseEmailMd } from "./mailer.mjs";

const EMAIL_RE = /^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/;
const REQUIRED_ADDRESS = "Muunoob Studios, Lahore, Pakistan";

// Tell-tale signs of unfinished/templated content that must never go out.
const PLACEHOLDER_PATTERNS = [
  /\{\{.*?\}\}/, // {{token}}
  /<owner|<body>|<a unique|<the email|<store>/i,
  // Uppercase literal placeholders ONLY (case-sensitive) — so ordinary words like
  // "reason"/"replace"/"todo" don't trigger a false positive.
  /\bTODO\b|\bFIXME\b|\bREPLACE\b|\bREASON\b|__fill/,
  /lorem ipsum|aenean eu/i,
  /123 street avenue|city town, ?99999/i,
];

// Resolve the outbox folder for a row by matching meta.json's rowNumber.
export function findOutboxDir(rowNumber, fallbackSlug) {
  const outboxRoot = join(ROOT, "outbox");
  try {
    for (const name of readdirSync(outboxRoot)) {
      const metaPath = join(outboxRoot, name, "meta.json");
      if (!existsSync(metaPath)) continue;
      try {
        const m = JSON.parse(readFileSync(metaPath, "utf8"));
        if (Number(m.rowNumber) === Number(rowNumber)) return join(outboxRoot, name);
      } catch {}
    }
  } catch {}
  return fallbackSlug ? join(outboxRoot, fallbackSlug) : null;
}

// Load the email to send for a row: Sheet columns win, email.md is the fallback.
export function loadEmail(row, fallbackSlug) {
  const dir = findOutboxDir(row.rowNumber, fallbackSlug);
  const emailPath = dir ? join(dir, "email.md") : null;
  const pdfPath = dir ? join(dir, "proposal.pdf") : null;

  let mdSubject = "", mdBody = "";
  if (emailPath && existsSync(emailPath)) {
    const parsed = parseEmailMd(readFileSync(emailPath, "utf8"));
    mdSubject = parsed.subject || "";
    mdBody = parsed.body || "";
  }
  const subject = (row.subject && row.subject.trim()) || mdSubject;
  const body = (row.emailBody && row.emailBody.trim()) || mdBody;
  const attachments =
    pdfPath && existsSync(pdfPath) ? [{ filename: "muunoob-proposal.pdf", path: pdfPath }] : [];
  return { dir, subject, body, attachments, hasPdf: attachments.length > 0 };
}

function isValidPdf(path) {
  try {
    const fd = openSync(path, "r");
    const buf = Buffer.alloc(5);
    readSync(fd, buf, 0, 5, 0);
    closeSync(fd);
    return buf.toString("latin1") === "%PDF-";
  } catch {
    return false;
  }
}

// Run all checks for one row. Returns { errors[], warnings[], subject, body, attachments, hasPdf, dir }.
export function preflightRow(row, fallbackSlug) {
  const loaded = loadEmail(row, fallbackSlug);
  const { subject, body, attachments, dir } = loaded;
  const errors = [];
  const warnings = [];

  // recipient
  const to = String(row.email || "").trim();
  if (!to) errors.push("no recipient email");
  else if (!EMAIL_RE.test(to)) errors.push(`recipient email looks invalid: ${to}`);

  // cc (optional)
  if (row.cc && row.cc.trim()) {
    for (const a of row.cc.split(/[,;]+/).map((s) => s.trim()).filter(Boolean)) {
      if (!EMAIL_RE.test(a)) warnings.push(`cc address looks invalid: ${a}`);
    }
  }

  // subject
  if (!subject || !subject.trim()) errors.push("no subject");
  else if (subject.length > 90) warnings.push(`subject is long (${subject.length} chars)`);

  // body
  if (!body || !body.trim()) errors.push("no email body");

  // placeholders / unfinished content
  for (const re of PLACEHOLDER_PATTERNS) {
    if (subject && re.test(subject)) errors.push(`unfinished placeholder in subject (${re})`);
    if (body && re.test(body)) errors.push(`unfinished placeholder in body (${re})`);
  }

  // proposal PDF
  if (!dir) errors.push("no outbox folder matched this row (check meta.json rowNumber)");
  if (attachments.length === 0) {
    errors.push("proposal.pdf is missing — render/publish first");
  } else {
    const p = attachments[0].path;
    const size = statSync(p).size;
    if (size < 10000) errors.push(`proposal.pdf is suspiciously small (${size} bytes)`);
    if (!isValidPdf(p)) errors.push("proposal.pdf is not a valid PDF (bad header)");
  }

  // CAN-SPAM
  if (body && !/unsubscribe/i.test(body)) errors.push("missing opt-out line (CAN-SPAM)");
  if (body && !body.includes(REQUIRED_ADDRESS))
    errors.push(`missing physical address "${REQUIRED_ADDRESS}" (CAN-SPAM)`);

  return { ...loaded, errors, warnings };
}

// Batch-level checks across all rows about to send.
export function preflightBatch(checkedRows, { dailyCap = 5 } = {}) {
  const issues = [];
  if (checkedRows.length > dailyCap) {
    issues.push(
      `sending ${checkedRows.length} emails exceeds the ${dailyCap}/day deliverability guardrail`
    );
  }
  // duplicate subjects (mail-merge smell)
  const seen = new Map();
  for (const r of checkedRows) {
    const key = (r.subject || "").trim().toLowerCase();
    if (!key) continue;
    seen.set(key, (seen.get(key) || 0) + 1);
  }
  for (const [subj, n] of seen) {
    if (n > 1) issues.push(`${n} emails share the same subject ("${subj}") — vary them`);
  }
  return issues;
}

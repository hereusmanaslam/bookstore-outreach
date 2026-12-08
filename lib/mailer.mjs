// SMTP sending via Hostinger (main inbox). Used only by send-approved.mjs,
// which never sends anything that isn't explicitly "Approve" in the Sheet.
// After sending, a copy is appended to the IMAP "Sent" folder so it shows in webmail.
import nodemailer from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer/index.js";
import { ImapFlow } from "imapflow";
import { config } from "./config.mjs";

let _transport = null;
export function getTransport() {
  if (_transport) return _transport;
  _transport = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465, // 465 = implicit SSL
    auth: { user: config.smtp.user, pass: config.smtp.pass },
  });
  return _transport;
}

export async function verifyConnection() {
  return getTransport().verify();
}

// Parse an email.md file of the form:
//   Subject: ....
//   (blank line)
//   ...body (markdown/plain)...
// Returns { subject, body }. If no "Subject:" header, subject is null.
export function parseEmailMd(text) {
  const lines = text.split(/\r?\n/);
  let subject = null;
  let startIdx = 0;
  const m = lines[0]?.match(/^subject:\s*(.*)$/i);
  if (m) {
    subject = m[1].trim();
    startIdx = 1;
    while (startIdx < lines.length && lines[startIdx].trim() === "") startIdx++;
  }
  const body = lines.slice(startIdx).join("\n").trim();
  return { subject, body };
}

// Minimal, safe markdown-ish -> HTML for the email body (paragraphs + **bold**
// + line breaks + autolink bare urls). Keeps emails human and clean.
function escapeHtml(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
export function bodyToHtml(body) {
  const paras = body.split(/\n\s*\n/).map((p) => {
    let h = escapeHtml(p).replace(/\n/g, "<br>");
    h = h.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    h = h.replace(
      /(https?:\/\/[^\s<]+)/g,
      '<a href="$1" style="color:#4FA98A">$1</a>'
    );
    return `<p style="margin:0 0 14px">${h}</p>`;
  });
  return `<div style="font-family:Inter,Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1A2620">${paras.join(
    "\n"
  )}</div>`;
}

// Build the full RFC822 message once, so we can both send it and append the
// identical copy to the Sent folder.
function buildRaw(opts) {
  return new Promise((resolve, reject) => {
    new MailComposer(opts).compile().build((err, msg) => (err ? reject(err) : resolve(msg)));
  });
}

function splitAddrs(v) {
  return String(v || "")
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// Append a copy of a sent message to the IMAP "Sent" folder so it shows in
// webmail's Sent. Best-effort: a failure here must never fail the actual send.
async function appendToSent(raw) {
  const client = new ImapFlow({
    host: config.imap.host,
    port: config.imap.port,
    secure: true,
    auth: { user: config.imap.user, pass: config.imap.pass },
    logger: false,
  });
  // ImapFlow emits async 'error' events (e.g. a TLS "bad record mac" on a flaky
  // connection). Without a listener, Node turns that into an unhandled error that
  // crashes the whole send run. Attach a no-op listener so it's swallowed and the
  // awaited calls below reject into sendMail's try/catch instead (best-effort Sent).
  client.on("error", () => {});
  await client.connect();
  try {
    let box = config.imap.sentMailbox;
    if (!box) {
      const list = await client.list();
      const found =
        list.find((m) => m.specialUse === "\\Sent") ||
        list.find((m) => /(^|[./])sent items$/i.test(m.path)) ||
        list.find((m) => /(^|[./])sent$/i.test(m.path)) ||
        list.find((m) => /sent/i.test(m.path));
      box = found ? found.path : "Sent";
    }
    await client.append(box, raw, ["\\Seen"]);
    return box;
  } finally {
    await client.logout().catch(() => {});
  }
}

// Send one email. attachments: [{ filename, path }]. Returns { ...info, savedToSent }.
export async function sendMail({ to, cc, subject, body, attachments = [] }) {
  if (!to) throw new Error("sendMail: missing 'to'");
  if (!subject) throw new Error("sendMail: missing 'subject'");

  const opts = {
    from: `muunoob studios <${config.smtp.user}>`,
    to,
    ...(cc ? { cc } : {}),
    subject,
    text: body,
    html: bodyToHtml(body),
    attachments,
  };
  const raw = await buildRaw(opts);
  const recipients = [...splitAddrs(to), ...splitAddrs(cc)];

  // Send (real failure throws). Use the composed raw + explicit envelope so Cc
  // recipients are included in RCPT TO.
  const info = await getTransport().sendMail({
    envelope: { from: config.smtp.user, to: recipients },
    raw,
  });

  // Save a copy to the IMAP Sent folder so it shows in webmail — best-effort;
  // never fail the send over this (the error listener in appendToSent keeps a
  // flaky IMAP/TLS connection from crashing the run).
  let savedToSent = false;
  if (config.saveToSent) {
    try {
      await appendToSent(raw);
      savedToSent = true;
    } catch (e) {
      console.warn(`   ⚠ Delivered, but couldn't save a copy to the Sent folder: ${e.message}`);
    }
  }
  return { ...info, savedToSent };
}

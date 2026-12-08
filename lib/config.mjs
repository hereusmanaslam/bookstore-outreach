// Zero-dependency .env loader + config accessor.
// Avoids pulling in dotenv; we only need a tiny parser.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setDefaultResultOrder } from "node:dns";

// Node 18+/22 default IPv6-first DNS ordering intermittently throws ENOTFOUND for
// Google/SMTP hosts on some networks. Force IPv4-first for reliable resolution.
// Every script imports this module, so this applies project-wide.
try { setDefaultResultOrder("ipv4first"); } catch {}

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function loadEnvFile() {
  const envPath = join(ROOT, ".env");
  if (!existsSync(envPath)) return;
  const text = readFileSync(envPath, "utf8");
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    // strip optional surrounding quotes
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    // don't clobber values already set in the real environment
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

loadEnvFile();

export function env(key, fallback = undefined) {
  const v = process.env[key];
  return v === undefined || v === "" ? fallback : v;
}

export function requireEnv(key) {
  const v = env(key);
  if (v === undefined || String(v).startsWith("__")) {
    throw new Error(
      `Missing required env var ${key}. Copy .env.example to .env and fill it in.`
    );
  }
  return v;
}

// Tolerate pasted full URLs: extract the ID from a Sheets/Drive URL, or strip
// any trailing ?query / #fragment from a bare ID.
function extractId(raw) {
  const v = String(raw).trim();
  const m = v.match(/\/(?:d|folders)\/([A-Za-z0-9_-]+)/);
  if (m) return m[1];
  return v.split(/[?#]/)[0];
}

export const config = {
  get sheetId() {
    return extractId(requireEnv("SHEET_ID"));
  },
  get sheetTab() {
    return env("SHEET_TAB", "Leads");
  },
  get driveFolderId() {
    return extractId(requireEnv("DRIVE_FOLDER_ID"));
  },
  get credentialsPath() {
    return resolve(ROOT, env("GOOGLE_APPLICATION_CREDENTIALS", "./secrets/service-account.json"));
  },
  get dailyBatch() {
    const n = parseInt(env("DAILY_BATCH", "3"), 10);
    if (Number.isNaN(n) || n < 1) return 3;
    return Math.min(n, 5); // hard cap for deliverability
  },
  smtp: {
    get host() {
      return env("SMTP_HOST", "smtp.hostinger.com");
    },
    get port() {
      return parseInt(env("SMTP_PORT", "465"), 10);
    },
    get user() {
      return requireEnv("SMTP_USER");
    },
    get pass() {
      return requireEnv("SMTP_PASS");
    },
  },
  // Save a copy of each sent email to the IMAP "Sent" folder. Defaults to
  // Hostinger IMAP, reusing the SMTP credentials.
  get saveToSent() {
    return String(env("SAVE_TO_SENT", "true")).toLowerCase() !== "false";
  },
  imap: {
    get host() {
      return env("IMAP_HOST", "imap.hostinger.com");
    },
    get port() {
      return parseInt(env("IMAP_PORT", "993"), 10);
    },
    get user() {
      return requireEnv("SMTP_USER");
    },
    get pass() {
      return requireEnv("SMTP_PASS");
    },
    get sentMailbox() {
      return env("SENT_MAILBOX", ""); // empty => auto-detect
    },
  },
};

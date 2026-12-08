#!/usr/bin/env node
// Preflight check: verifies env, service-account key, Sheets read, Drive folder
// access, Edge/Chrome presence, and (optionally) SMTP. Sends nothing.
//
//   node bin/doctor.mjs          # all checks except SMTP login
//   node bin/doctor.mjs --smtp   # also verify SMTP credentials
import { existsSync } from "node:fs";
import { config, env } from "../lib/config.mjs";
import { findBrowser } from "./render.mjs";

const args = process.argv.slice(2);
const checkSmtp = args.includes("--smtp");

let ok = 0,
  fail = 0;
const pass = (m) => {
  ok++;
  console.log(`  ✅ ${m}`);
};
const bad = (m) => {
  fail++;
  console.log(`  ❌ ${m}`);
};

console.log("\nmuunoob outreach — preflight\n");

// 1. .env present
if (existsSync(new URL("../.env", import.meta.url))) pass(".env found");
else bad(".env missing — copy .env.example to .env and fill it in");

// 2. service-account key
if (existsSync(config.credentialsPath)) pass(`service-account key: ${config.credentialsPath}`);
else bad(`service-account key NOT found at ${config.credentialsPath}`);

// 3. browser for PDF
const browser = findBrowser();
if (browser) pass(`PDF renderer: ${browser}`);
else bad("no Edge/Chrome found for PDF rendering (set EDGE_PATH/CHROME_PATH)");

// 4. Sheets read
try {
  const { readLeads, isPending } = await import("../lib/sheets.mjs");
  const { rows } = await readLeads();
  const pending = rows.filter(isPending).length;
  pass(`Sheets OK — ${rows.length} lead row(s), ${pending} pending (tab "${config.sheetTab}")`);
} catch (e) {
  bad(`Sheets read failed: ${e.message}`);
}

// 5. Drive folder access
try {
  const { drive: driveApi, auth: googleAuth } = await import("@googleapis/drive");
  const auth = new googleAuth.GoogleAuth({
    keyFile: config.credentialsPath,
    scopes: ["https://www.googleapis.com/auth/drive.readonly"],
  });
  const drive = driveApi({ version: "v3", auth });
  const meta = await drive.files.get({
    fileId: config.driveFolderId,
    fields: "id, name",
    supportsAllDrives: true,
  });
  pass(`Drive folder reachable: "${meta.data.name}"`);
} catch (e) {
  bad(`Drive folder check failed: ${e.message} (share the folder with the service account)`);
}

// 5b. Drive OAuth (uploads are owned by your account, not the service account)
{
  const oauthClient = existsSync(new URL("../secrets/oauth-client.json", import.meta.url));
  const oauthToken = existsSync(new URL("../secrets/oauth-token.json", import.meta.url));
  if (oauthClient && oauthToken) pass("Drive OAuth authorized (uploads will use your account)");
  else if (oauthClient) bad("Drive OAuth client present but not authorized — run: npm run auth-drive");
  else bad("Drive uploads need OAuth — add secrets/oauth-client.json, then run: npm run auth-drive");
}

// 6. SMTP (optional)
if (checkSmtp) {
  try {
    const { verifyConnection } = await import("../lib/mailer.mjs");
    await verifyConnection();
    pass(`SMTP login OK (${config.smtp.host}:${config.smtp.port} as ${config.smtp.user})`);
  } catch (e) {
    bad(`SMTP verify failed: ${e.message}`);
  }
} else {
  console.log("  •  SMTP check skipped (run with --smtp to test sending login)");
}

console.log(`\n${fail === 0 ? "All good." : `${fail} problem(s), ${ok} ok.`}\n`);
process.exit(fail === 0 ? 0 : 1);

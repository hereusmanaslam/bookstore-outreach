#!/usr/bin/env node
// One-time Google Drive authorization (OAuth) so PDF uploads are owned by YOUR
// Google account (service accounts have no Drive storage quota).
//
//   node bin/auth-drive.mjs
//
// Prereq: download an OAuth *Desktop app* client from Google Cloud and save it as
//   secrets/oauth-client.json   (see README "Drive via OAuth").
// This opens a consent URL, captures the redirect on localhost, and writes the
// refresh token to secrets/oauth-token.json (gitignored).
import http from "node:http";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { exec } from "node:child_process";
import { auth as googleAuth } from "@googleapis/drive";
import { ROOT } from "../lib/config.mjs";

const clientPath = join(ROOT, "secrets", "oauth-client.json");
const tokenPath = join(ROOT, "secrets", "oauth-token.json");
const SCOPES = ["https://www.googleapis.com/auth/drive"];

if (!existsSync(clientPath)) {
  console.error(
    `\n❌ Missing ${clientPath}\n\n` +
      `Create an OAuth *Desktop app* client in Google Cloud and download its JSON here:\n` +
      `  APIs & Services → Credentials → Create credentials → OAuth client ID → Desktop app\n` +
      `Then save the downloaded file as secrets/oauth-client.json and re-run.\n`
  );
  process.exit(1);
}

const raw = JSON.parse(readFileSync(clientPath, "utf8"));
const c = raw.installed || raw.web;
if (!c?.client_id || !c?.client_secret) {
  console.error("❌ oauth-client.json doesn't look like a Desktop OAuth client (no installed.client_id).");
  process.exit(1);
}

// Start a loopback server on a random free port to receive the redirect.
const server = http.createServer();
server.listen(0, "127.0.0.1", () => {
  const port = server.address().port;
  const redirectUri = `http://127.0.0.1:${port}/oauth2callback`;
  const oauth2 = new googleAuth.OAuth2(c.client_id, c.client_secret, redirectUri);
  const url = oauth2.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES,
  });

  console.log("\nOpen this URL in your browser and approve access:\n");
  console.log("  " + url + "\n");
  console.log("(Attempting to open it automatically…)\n");
  exec(`start "" "${url}"`, () => {}); // Windows; ignore errors

  server.on("request", async (req, res) => {
    if (!req.url.startsWith("/oauth2callback")) {
      res.writeHead(404).end();
      return;
    }
    const params = new URL(req.url, redirectUri).searchParams;
    const code = params.get("code");
    const err = params.get("error");
    if (err || !code) {
      res.writeHead(400, { "Content-Type": "text/html" });
      res.end(`<h2>Authorization failed</h2><p>${err || "no code"}</p>`);
      console.error(`\n❌ Authorization failed: ${err || "no code returned"}\n`);
      server.close();
      process.exit(1);
    }
    try {
      const { tokens } = await oauth2.getToken(code);
      if (!tokens.refresh_token) {
        // happens if previously consented; force reconsent already via prompt:consent
        console.warn("⚠ No refresh_token returned — keeping whatever was granted.");
      }
      writeFileSync(tokenPath, JSON.stringify(tokens, null, 2));
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end("<h2>✅ Authorized.</h2><p>You can close this tab and return to the terminal.</p>");
      console.log(`✅ Saved token to ${tokenPath}. Drive uploads will now use your account.\n`);
      server.close();
      process.exit(0);
    } catch (e) {
      res.writeHead(500, { "Content-Type": "text/html" });
      res.end(`<h2>Token exchange failed</h2><p>${e.message}</p>`);
      console.error(`\n❌ Token exchange failed: ${e.message}\n`);
      server.close();
      process.exit(1);
    }
  });
});

// Google Drive upload for proposal PDFs.
// Uploads into DRIVE_FOLDER_ID, sets "anyone with the link can view", and returns
// a shareable webViewLink. Re-uploading the same filename replaces the old file.
import { drive as driveApi, auth as googleAuth } from "@googleapis/drive";
import { createReadStream, existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { config, ROOT } from "./config.mjs";

// Drive uploads use OAuth (your own Google account) because service accounts have
// no Drive storage quota and cannot own files in a personal My Drive.
const clientPath = join(ROOT, "secrets", "oauth-client.json");
const tokenPath = join(ROOT, "secrets", "oauth-token.json");

let _drive = null;
async function getDrive() {
  if (_drive) return _drive;
  if (!existsSync(clientPath) || !existsSync(tokenPath)) {
    throw new Error(
      "Google Drive isn't authorized yet. Run:  npm run auth-drive\n" +
        "(needs secrets/oauth-client.json from Google Cloud — see README \"Drive via OAuth\")."
    );
  }
  const raw = JSON.parse(readFileSync(clientPath, "utf8"));
  const c = raw.installed || raw.web;
  const oauth2 = new googleAuth.OAuth2(c.client_id, c.client_secret, c.redirect_uris?.[0] || "http://127.0.0.1");
  oauth2.setCredentials(JSON.parse(readFileSync(tokenPath, "utf8")));
  _drive = driveApi({ version: "v3", auth: oauth2 });
  return _drive;
}

// Verify Drive is actually authorized (token present AND still valid). Does a
// cheap authenticated call so an expired/revoked refresh token (invalid_grant)
// is caught up-front, before any work. Returns { ok, email } or throws with a
// clear "run npm run auth-drive" message.
export async function ensureDriveAuth() {
  let drive;
  try {
    drive = await getDrive();
  } catch (e) {
    // missing token/client files
    throw new Error(`Drive not authorized: ${e.message}`);
  }
  try {
    const res = await drive.about.get({ fields: "user(emailAddress)" });
    return { ok: true, email: res.data?.user?.emailAddress || "" };
  } catch (e) {
    const msg = String(e?.message || e);
    if (/invalid_grant|invalid credentials|unauthorized|token has been expired|revoked/i.test(msg)) {
      throw new Error(
        "Drive authorization expired or was revoked (invalid_grant).\n" +
          "Re-authorize before continuing:  npm run auth-drive\n" +
          "(Tip: publish the OAuth consent screen to Production so this stops expiring weekly.)"
      );
    }
    throw new Error(`Drive auth check failed: ${msg}`);
  }
}

async function findExisting(drive, name, folderId) {
  const q =
    `name = '${name.replace(/'/g, "\\'")}' and '${folderId}' in parents and trashed = false`;
  const res = await drive.files.list({
    q,
    fields: "files(id, name)",
    spaces: "drive",
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });
  return res.data.files?.[0] || null;
}

// Upload (or replace) a PDF; returns { id, link }.
export async function uploadPdf(pdfPath, fileName) {
  if (!existsSync(pdfPath)) throw new Error(`PDF not found: ${pdfPath}`);
  const drive = await getDrive();
  const folderId = config.driveFolderId;
  const name = fileName || basename(pdfPath);

  const media = { mimeType: "application/pdf", body: createReadStream(pdfPath) };
  const existing = await findExisting(drive, name, folderId);

  let fileId;
  if (existing) {
    const res = await drive.files.update({
      fileId: existing.id,
      media,
      fields: "id",
      supportsAllDrives: true,
    });
    fileId = res.data.id;
  } else {
    const res = await drive.files.create({
      requestBody: { name, parents: [folderId], mimeType: "application/pdf" },
      media,
      fields: "id",
      supportsAllDrives: true,
    });
    fileId = res.data.id;
  }

  // anyone-with-link can view
  await drive.permissions.create({
    fileId,
    requestBody: { role: "reader", type: "anyone" },
    supportsAllDrives: true,
  });

  const meta = await drive.files.get({
    fileId,
    fields: "id, webViewLink",
    supportsAllDrives: true,
  });
  return { id: fileId, link: meta.data.webViewLink };
}

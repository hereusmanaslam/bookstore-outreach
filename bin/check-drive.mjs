#!/usr/bin/env node
// Drive authorization gate. Run this BEFORE any outreach work.
// Exits 0 if Drive is authorized (so proposal PDFs can upload and links can be
// written to the Sheet); exits 1 with instructions if not.
//
//   npm run check-drive
//
// If it fails, authorize first ( npm run auth-drive ) and THEN continue working.
// This is a hard prerequisite: proposals must always end up in Drive with a link
// on the Sheet — never send a batch whose PDFs didn't upload.
import { ensureDriveAuth } from "../lib/drive.mjs";

try {
  const { email } = await ensureDriveAuth();
  console.log(`✅ Drive authorized${email ? ` as ${email}` : ""}. Safe to upload proposals.`);
  process.exit(0);
} catch (e) {
  console.error(`\n❌ ${e.message}\n`);
  process.exit(1);
}

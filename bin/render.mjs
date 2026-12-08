#!/usr/bin/env node
// Render an HTML file to PDF using headless Microsoft Edge (Chromium).
// No npm install required — Edge ships with Windows. Falls back to Chrome.
//
//   node bin/render.mjs <input.html> [output.pdf]
//   node bin/render.mjs outbox/litchfield-books            # folder shorthand
//
// Folder shorthand: if given a directory (or a slug under outbox/), it renders
// <dir>/proposal.html -> <dir>/proposal.pdf.
import { execFile } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { isAbsolute, join, resolve } from "node:path";
import { ROOT } from "../lib/config.mjs";

const candidates = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  process.env.EDGE_PATH,
  process.env.CHROME_PATH,
].filter(Boolean);

export function findBrowser() {
  return candidates.find((p) => existsSync(p)) || null;
}

// Resolve CLI args into absolute html + pdf paths, supporting folder shorthand.
function resolvePaths(inputArg, outputArg) {
  let input = isAbsolute(inputArg) ? inputArg : resolve(ROOT, inputArg);

  // folder shorthand
  if (!existsSync(input) || statSync(input).isDirectory()) {
    // maybe it's a slug under outbox/
    const asOutbox = resolve(ROOT, "outbox", inputArg);
    const dir = existsSync(input) && statSync(input).isDirectory()
      ? input
      : existsSync(asOutbox)
        ? asOutbox
        : input;
    input = join(dir, "proposal.html");
  }

  const output = outputArg
    ? isAbsolute(outputArg)
      ? outputArg
      : resolve(ROOT, outputArg)
    : input.replace(/\.html?$/i, "") + ".pdf";

  return { input, output };
}

export function renderPdf(htmlPath, pdfPath) {
  return new Promise((res, rej) => {
    const browser = findBrowser();
    if (!browser) {
      return rej(
        new Error(
          "Could not find Microsoft Edge or Chrome. Set EDGE_PATH or CHROME_PATH."
        )
      );
    }
    if (!existsSync(htmlPath)) return rej(new Error(`Missing HTML: ${htmlPath}`));

    const url = pathToFileURL(htmlPath).href;
    const args = [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--no-pdf-header-footer",
      "--print-to-pdf-no-header",
      `--print-to-pdf=${pdfPath}`,
      url,
    ];
    execFile(browser, args, { timeout: 120000 }, (err, _out, stderr) => {
      // Edge writes progress to stderr even on success; only a missing file is a real failure.
      if (!existsSync(pdfPath)) {
        return rej(new Error(`PDF was not produced.\n${err?.message || ""}\n${stderr || ""}`));
      }
      res({ browser, pdfPath });
    });
  });
}

// CLI entry
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [inputArg, outputArg] = process.argv.slice(2);
  if (!inputArg) {
    console.error("Usage: node bin/render.mjs <input.html|folder|slug> [output.pdf]");
    process.exit(1);
  }
  const { input, output } = resolvePaths(inputArg, outputArg);
  console.log(`🖨  Rendering ${input}`);
  try {
    const { browser } = await renderPdf(input, output);
    console.log(`   via ${browser}`);
    console.log(`✅ PDF created: ${output}\n`);
  } catch (err) {
    console.error(`\n❌ ${err.message}\n`);
    process.exit(1);
  }
}

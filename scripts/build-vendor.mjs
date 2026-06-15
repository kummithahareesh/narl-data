// Bundles all third-party vendor JS/CSS into public/vendor for offline use.
import { build } from "esbuild";
import { mkdir, cp, writeFile, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const outDir = "public/vendor";
await mkdir(outDir, { recursive: true });
await mkdir(path.join(outDir, "webfonts"), { recursive: true });

// --- JS bundle: exposes globals expected by /public/script.js ---
const jsEntry = `
import jQuery from "jquery";
window.jQuery = window.$ = jQuery;

import "bootstrap";
import * as bootstrap from "bootstrap";
window.bootstrap = bootstrap;

import { Chart, registerables } from "chart.js";
Chart.register(...registerables);
window.Chart = Chart;

import * as XLSX from "xlsx";
window.XLSX = XLSX;

import JSZip from "jszip";
window.JSZip = JSZip;

import DataTable from "datatables.net-bs5";
import "datatables.net-buttons-bs5";
import "datatables.net-buttons/js/buttons.html5.js";
import "datatables.net-buttons/js/buttons.print.js";
import "datatables.net-fixedheader-bs5";
window.DataTable = DataTable;

import * as supabaseJs from "@supabase/supabase-js";
window.supabase = supabaseJs;
`;
await writeFile("scripts/.vendor-entry.js", jsEntry);

await build({
  entryPoints: ["scripts/.vendor-entry.js"],
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2018"],
  outfile: path.join(outDir, "vendor.js"),
  loader: { ".js": "js" },
  logLevel: "info",
});

// --- CSS bundle ---
const cssEntry = `
@import "bootstrap/dist/css/bootstrap.min.css";
@import "@fortawesome/fontawesome-free/css/all.min.css";
@import "datatables.net-bs5/css/dataTables.bootstrap5.min.css";
@import "datatables.net-buttons-bs5/css/buttons.bootstrap5.min.css";
@import "datatables.net-fixedheader-bs5/css/fixedHeader.bootstrap5.min.css";
`;
await writeFile("scripts/.vendor-entry.css", cssEntry);

await build({
  entryPoints: ["scripts/.vendor-entry.css"],
  bundle: true,
  minify: true,
  outfile: path.join(outDir, "vendor.css"),
  loader: {
    ".woff": "file",
    ".woff2": "file",
    ".ttf": "file",
    ".eot": "file",
    ".svg": "file",
    ".png": "file",
    ".gif": "file",
  },
  assetNames: "webfonts/[name]",
  logLevel: "info",
});

// Copy FontAwesome webfonts directly too (CSS references ../webfonts/*)
await cp("node_modules/@fortawesome/fontawesome-free/webfonts", path.join(outDir, "webfonts"), { recursive: true });

console.log("Vendor bundle built ->", outDir);

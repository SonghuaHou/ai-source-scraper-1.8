#!/usr/bin/env node
/* Builds the three distributable files from src/.
    Usage: node build.js   (or npm run build) */

const fs = require('fs');
const path = require('path');

const root = __dirname;
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const core = read('src/core.js');
const panel = read('src/panel.js');
const buffered = read('src/console-buffered.js');
const oneshot = read('src/console-oneshot.js');

const version = (core.match(/var VERSION = '([^']+)'/) || [])[1];
if (!version) throw new Error('Could not read VERSION from src/core.js');

const generated = (kind) =>
  `/* ${kind} — GENERATED FILE. Edit src/ and run \`npm run build\`; changes here are overwritten. */\n`;

const wrap = (...parts) => `(function () {\n  'use strict';\n\n${parts.join('\n\n')}\n})();\n`;

const userscriptMeta = `// ==UserScript==
// @name         AI Source Scraper (Claude / Gemini / ChatGPT / DeepSeek)
// @namespace    janna.dmi26.ai-source-scraper
// @version      ${version}
// @description  Capture the full AI answer, every visible citation and source metadata across Claude, Gemini, ChatGPT and DeepSeek — with run metadata, extraction status and CSV/JSON export. DMI26 "Agentic AI on the Web".
// @match        https://claude.ai/*
// @match        https://gemini.google.com/*
// @match        https://chatgpt.com/*
// @match        https://chat.openai.com/*
// @match        https://chat.deepseek.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

`;

const bufferedHeader = `/* AI Source Scraper v${version} — console BUFFERED build (paste once, scan many, download once)
   ---------------------------------------------------------------------------------
   1. Paste this whole block ONCE into the DevTools console (Mac: Option+Cmd+J).
   2. Open the answer + its source panel, then run one of:
          aiSourceScraper('medium_p0_warm')
          grab({session_label: 'medium_m1_warm', prompt_id: 'm1', prompt_framing: 'program'})
      Every call APPENDS a run (platform, run index, prompt id, framing, time,
      full answer, citations, sources, extraction status) to the session.
   3. Download: aiSourceScraper.csv()  aiSourceScraper.json()  aiSourceScraper.reportFile()
   4. Inspect:  aiSourceScraper.status()  aiSourceScraper.last  aiSourceScraper.runs()
   5. Reset:    aiSourceScraper.clear()
   Supported: claude.ai, gemini.google.com, chatgpt.com / chat.openai.com, chat.deepseek.com.
   The buffer persists in localStorage; an accidental reload keeps the session.
   --------------------------------------------------------------------------------- */

`;

const oneshotHeader = `/* AI Source Scraper v${version} — console ONE-SHOT build
   ---------------------------------------------------------------------------------
   Paste into the DevTools console with the answer and its source panel open.
   It scans once and downloads CSV + JSON + a verification report for that run.
   For repeated captures in one thread use ai-source-scraper-console-buffered.js.
   --------------------------------------------------------------------------------- */

`;

fs.writeFileSync(
  path.join(root, 'ai-source-scraper.user.js'),
  userscriptMeta + generated('Userscript') + wrap(core, panel)
);

fs.writeFileSync(
  path.join(root, 'ai-source-scraper-console-buffered.js'),
  bufferedHeader + generated('Console buffered build') + wrap(core, buffered)
);

fs.writeFileSync(
  path.join(root, 'ai-source-scraper-console.js'),
  oneshotHeader + generated('Console one-shot build') + wrap(core, oneshot)
);

console.log(`Built v${version}: userscript + console buffered + console one-shot.`);

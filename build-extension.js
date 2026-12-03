#!/usr/bin/env node
/* Packages the v1.8 userscript build as an unpacked Chrome extension.
   Usage: npm run build && node build-extension.js
   Output: ./extension/  (manifest.json, content.js, icons) */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = __dirname;
const out = path.join(root, 'extension');

const userscript = fs.readFileSync(path.join(root, 'ai-source-scraper.user.js'), 'utf8');
const lines = userscript.split(/\r?\n/);
const end = lines.findIndex(l => l.trim() === '// ==/UserScript==');
if (end < 0) throw new Error('Could not find end of userscript header');
const body = lines.slice(end + 1).join('\n').trim();

const version = (userscript.match(/@version\s+(\S+)/) || [])[1];
const matches = [...userscript.matchAll(/^\/\/ @match\s+(\S+)/gm)].map(m => m[1]);
if (!version || !matches.length) throw new Error('Could not read version / @match from userscript');

fs.mkdirSync(out, { recursive: true });

const banner =
  `// AI Source Scraper — Chrome extension v${version}.\n` +
  `// GENERATED from ai-source-scraper.user.js. Edit src/ and run \`npm run build && node build-extension.js\`.\n`;
fs.writeFileSync(path.join(out, 'content.js'), banner + body + '\n');

const manifest = {
  manifest_version: 3,
  name: 'AI Source Scraper (Claude / Gemini / ChatGPT / DeepSeek)',
  version,
  description: 'Capture AI answers, citations and source metadata across Claude, Gemini, ChatGPT and DeepSeek for longitudinal source analysis.',
  icons: { '16': 'icon16.png', '48': 'icon48.png', '128': 'icon128.png' },
  content_scripts: [{
    matches,
    js: ['content.js'],
    run_at: 'document_idle',
    world: 'MAIN'
  }]
};
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

const srcIcon = path.join(root, 'assets', 'ai-source-scraper-icon-512.png');
for (const size of [16, 48, 128]) {
  const dest = path.join(out, `icon${size}.png`);
  try {
    execFileSync('sips', ['-z', String(size), String(size), srcIcon, '--out', dest], { stdio: 'ignore' });
  } catch (e) {
    fs.copyFileSync(srcIcon, dest); // fallback: Chrome scales the 512px icon
  }
}

console.log(`Packaged v${version} extension in ${out}`);

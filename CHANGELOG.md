# Changelog

All notable changes to the AI Source Scraper are documented here.

> **About this changelog — modified version:** Entries from **v1.8.0** onward in this file describe changes made in this repository by **Songhua Hou ([@SonghuaHou](https://github.com/SonghuaHou))** on top of the original open-source *AI Source Scraper* by **Janna Joceli Omena** ([upstream](https://github.com/jannajoceli/ai-source-scraper)), using the upstream **v1.7.0** release as the baseline. They are **not** releases by the original author. Earlier entries (v1.2.0, v1.1.0) are inherited from the upstream project; the original MIT license and author credit are preserved in `LICENSE`.

## v1.8.1 — 2026-12 (modified build, not an upstream release)

### Added
- **Three additional prompt-framing values**: `casual`, `serious` and `clinical` alongside
  `underspecified`, `program`, `anti_program` and `ambiguous`. They are available in the
  floating panel's **Framing** dropdown and accepted anywhere `prompt_framing` is set
  (panel, console `scan()` metadata, userscript and console builds). No field or schema
  change: the values are recorded in the existing `prompt_framing` column.

### Changed
- Version bumped to **1.8.1** across `src/core.js`, all generated userscript/console
  builds, the browser extension (`manifest.json`, `content.js`) and package metadata.

## v1.8.0 — 2026-11 (modified build, not an upstream release)

### Added
- **DeepSeek support** (`chat.deepseek.com`): answers from `.ds-markdown` (thinking
  panel excluded), citations from `.ds-markdown-cite` marks, source metadata from
  the Search Results panel, and search evidence in English and Chinese. Marker
  numbers resolve to the Nth panel card when a mark carries no URL.
- **Unified cross-platform schema (v2)**: the same run and source fields on Claude,
  Gemini, ChatGPT and DeepSeek, so exports merge without column surgery.
- **Full response capture**: verbatim answer text plus sanitised HTML, stored per run
  (`response.text`, `response.html`, `char_count`).
- **Citation order and marker mapping**: `citation_order`, `cited_in_answer`,
  `marker_labels`, `source_origin` (`answer` / `panel` / `answer+panel`).
- **Run identification**: `run_id`, `run_index` (persisted session counter),
  `prompt_id`, `prompt_framing`, `capture_mode`, `prompt_condition`,
  `search_condition`, `capture_timestamp` / `capture_date` / `capture_time_local`,
  `search_evidence`, `user_agent`.
- **Extraction status**: `ok` / `no_visible_sources` / `search_unavailable` /
  `extraction_failed`, with `extraction_detail`; zero-source runs keep a row in CSV.
- **Text fallback** for source panels whose cards are not anchors — URLs inferred
  from displayed domains and flagged (`text_fallback`, `url_is_inferred`).
- **Manual verification**: side-by-side raw-answer / extracted-source overlay, and a
  plain-text verification report (`toReport`, `.reportFile()`).
- **Build + tests**: `src/core.js` is the single engine; `npm run build` assembles
  the userscript and both console builds; `npm test` runs jsdom fixtures covering
  DeepSeek, ChatGPT, all status branches, citations, text fallback and exports.

### Changed
- Panel fields now match the research codebook directly (capture mode, label, prompt
  ID, framing, prompt condition, search condition, note), with status badges per run.
- CSV header is fixed and ordered; JSON is a `runs` envelope
  (`schema`, `generator`, `exported_at`, `run_count`) instead of a bare array.
- Console API: `.scan()` accepts a label or a metadata object; `.report()` and
  `.reportFile()` added; `.runs` / `.rows` split structured vs flat output.

### Notes
- Legacy `session_label`, `note`, `rank`, `url`, `clean_url`, `hostname`, `domain`,
  `title`, `description`, `favicon`, `source_type` equivalents are preserved
  (`source_origin` now carries the panel/inline distinction).
- The v1.4.1 how-to file is retained for reference; the current workflow is in
  `README.md` and `docs/QUICKSTART.md`.

## v1.2.0 — 2026-07

### Added
- **Buffered console build** (`ai-source-scraper-console-buffered.js`): paste once, scan
  repeatedly, download one merged CSV/JSON per thread. Supports run → pause → run → pause
  across a multi-prompt conversation, for longitudinal capture within a single thread.
- **Reload-safe buffer**: the buffer persists to `localStorage` after every scan and
  rehydrates on load, so an accidental tab reload no longer loses a round.
- **`file_id`** column — the label passed to each scan; the join key linking every source
  back to its prompt, chat export, screenshot, and notes.
- **Auto-split columns** `topic`, `prompt_id`, `thread_state`, parsed from `file_id` by
  pattern (position-independent, so `medium_m1_warm` and `chatgpt_20260715_medium_m1_warm`
  parse identically). Plus `capture_date` and an optional `note` (2nd argument to `scan`).
- **Public API** on the buffered build: `aiSourceScraper.scan(file_id[, note])`, `.csv()`,
  `.json()`, `.clear()`, `.status()`, `.buffer` (aliases: `grab`, `ass`).

### Changed
- Standardised on the 1.x release line; dropped the ambiguous internal "v3" label from the
  console header.
- Console output schema now matches the extension/userscript, plus the additive
  longitudinal columns above.

### Notes
- The original one-shot console script (`ai-source-scraper-console.js`) is retained for
  quick single captures.
- Extension / userscript capture behaviour is unchanged. To emit the same longitudinal
  columns there, add the `parseId` split to `extension/content.js`.

## v1.1.0
- Extension, userscript, and one-shot console version; panel vs. inline `source_type`;
  `clean_url` tracking-param stripping; per-scan `capture_id`; `session_label` field.

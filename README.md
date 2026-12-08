<img width="2400" height="1392" alt="ai-source-scraper-logo_new" src="https://github.com/user-attachments/assets/d7092c60-0a9e-48a9-945b-3478a588aaf1" />

# AI Source Scraper

Capture the **full AI answer**, every visible citation and its metadata — from **Claude, Gemini, ChatGPT and DeepSeek** — for longitudinal and comparative source-recurrence analysis (DMI26, *Agentic AI on the Web*).

Each capture is a **run**: platform, prompt ID, prompt framing, run number, capture time, the verbatim answer, every citation in reading order, every source card, and an explicit extraction status. Runs export to **CSV** and **JSON**, and a **verification view** puts the raw answer beside the extracted rows so you can check for missed or wrong sources.

See [Research Design & Codebook in docs/RESEARCH-DESIGN.md](docs/RESEARCH-DESIGN.md).

## About this repository — modified version

This repository is a **personal modified version** of the open-source *AI Source Scraper* created by **Janna Joceli Omena** ([upstream project](https://github.com/jannajoceli/ai-source-scraper)). It is based on the upstream **v1.7.0** release; the **v1.8.x** changes described here were made by **Songhua Hou ([@SonghuaHou](https://github.com/SonghuaHou))** and are **not** released or endorsed by the original author. The upstream MIT license and author credit are retained — see `LICENSE`.

Main modifications in this fork: DeepSeek support, a unified v2 run/source schema, full answer capture with citation-order tracking, extraction statuses, a manual verification view and report, and a rebuildable `src/` toolchain (`npm run build`, `npm test`) with a browser-extension build. See `CHANGELOG.md` for the full list. For issues specific to v1.8.x, please use this repository's issue tracker; for the original tool, refer to the upstream project.

## What's new in v1.8

- **v1.8.1 — three more framing values**: `casual`, `serious` and `clinical` are now available in the **Framing** dropdown, in addition to `underspecified`, `program`, `anti_program` and `ambiguous`. They are stored in the same `prompt_framing` field; no schema change.
- **DeepSeek support** — `.ds-markdown` answers, `.ds-markdown-cite` citation marks, the "Search Results" panel, Chinese/English search evidence ("已阅读 N 个网页", "Read N web pages").
- **One unified schema** across all four platforms — the same run fields and source fields everywhere, so files merge cleanly.
- **Full response capture** — the answer text (verbatim as displayed) plus sanitised HTML, stored per run.
- **Citation order** — every source records whether it was cited *in the answer*, its marker numbers, and its order of first appearance; panel-only sources are flagged.
- **Extraction status** — `ok`, `no_visible_sources`, `search_unavailable`, `extraction_failed`, with a human-readable detail.
- **Manual verification** — side-by-side raw answer vs extracted sources, plus a downloadable verification report.
- **Reliable export** — CSV keeps one row per source (and a row for every zero-source run), JSON keeps the structured run/response/sources objects.

## Install — userscript (recommended here)

1. Install [Tampermonkey](https://www.tampermonkey.net/) or Violentmonkey.
2. Dashboard → **+ New** → paste `ai-source-scraper.user.js` → save.
3. Open one of: `claude.ai`, `gemini.google.com`, `chatgpt.com` / `chat.openai.com`, `chat.deepseek.com`.

The floating panel appears bottom-right. This package ships the userscript and two console builds; the browser-extension packaging is produced from the same engine (`src/core.js`).

Thanks to Bernhard Rieder for the packaging suggestion 🦊

## No-install option — console version

Paste into the browser DevTools console (F12 → Console, or on Mac **Option+Cmd+J**); Chrome asks you to type `allow pasting` once.

**`ai-source-scraper-console-buffered.js`** — paste **once**, then capture as many prompts as you like in one thread. Every scan appends a run; export a merged CSV/JSON at the end. The session (including the run counter) is saved to `localStorage`.

```js
// paste once, then per prompt (with the answer and sources panel open):
aiSourceScraper('medium_p0_warm')                  // label = session_label
aiSourceScraper.scan({                             // or pass full metadata
  session_label: 'medium_m1_warm',
  prompt_id: 'm1',
  prompt_framing: 'program'
})
// end of thread:
aiSourceScraper.csv(); aiSourceScraper.json(); aiSourceScraper.reportFile()
```

**`ai-source-scraper-console.js`** — one-shot: scans immediately and downloads CSV + JSON + a verification report for that run.

The label you pass is stored as `session_label` and, when it follows `{topic}_{prompt_id}_{thread_state}` (e.g. `medium_m1_warm`), is auto-split into `topic`, `prompt_id` and `thread_state`. Platform, run number and capture time are recorded automatically.

## Use it in 5 steps

1. Open a Claude / Gemini / ChatGPT / DeepSeek response that searched the web.
2. **Open the Sources / Search Results panel** so the list is visible (it does not need to be scrolled — the tool scrolls it).
3. Set the run metadata in the panel: capture mode, session label, prompt ID, prompt framing, prompt condition, search condition, optional fieldwork note.
4. **Scan response & sources**. It scrolls the panel for a few seconds; watch the count climb. **Let it finish.**
5. **Verify** (raw answer vs extracted rows), then export **CSV** / **JSON**.

For the panel walk-through, see the **[Quick Start](docs/QUICKSTART.md)**.

## Output schema (v2)

### Run level — one per capture

| column | meaning |
|---|---|
| `run_id` | unique id for this run (`cap_…`) |
| `run_index` | 1-based run counter within the session (persisted, reset by *clear*) |
| `capture_timestamp` | ISO 8601 UTC time of the scan |
| `capture_date` | local calendar date |
| `capture_time_local` | local time with UTC offset (e.g. `2026-11-26 22:10:03 UTC+0:00`) |
| `platform`, `platform_label` | `claude` / `gemini` / `chatgpt` / `deepseek` |
| `page_url`, `page_title` | the conversation |
| `session_label`, `topic`, `prompt_id`, `thread_state` | your label and its parsed parts |
| `capture_mode` | `longitudinal` / `comparative` |
| `prompt_condition` | `isolated` / `initial` / `follow_up` |
| `search_condition` | `ai_search` / `agentic_ai_search` |
| `prompt_framing` | `underspecified` / `program` / `anti_program` / `ambiguous` / `casual` / `serious` / `clinical` |
| `extraction_status` | see status table below |
| `extraction_detail` | human-readable explanation of the status |
| `answer_captured`, `answer_chars` | whether/how much answer text was captured |
| `sources_count`, `answer_citation_count` | all sources vs sources cited in the answer |
| `markers_in_answer`, `markers_unresolved` | citation markers found / markers that could not be mapped |
| `search_evidence` | the matched search trace, e.g. `Read 6 web pages` |
| `note` | optional fieldwork observation |
| `user_agent` | browser/build context for reproducibility |
| `answer_selector` | DOM selector that produced the answer (audit trail) |

### Source level — one row per source

| column | meaning |
|---|---|
| `rank` | export order: cited sources first (by citation order), then panel-only |
| `panel_rank` | position in the visible panel (1 = first card); marker N maps to panel N |
| `citation_order` | order of first citation in the answer (blank if never cited) |
| `cited_in_answer` | `1` / `0` |
| `marker_labels` | the marker numbers that pointed at this source, e.g. `1,3` |
| `source_origin` | `answer`, `panel`, or `answer+panel` |
| `extraction_method` | `anchor`, `citation_mark`, `text_fallback` |
| `url` | full URL as shown (tracking params kept for reference) |
| `url_is_inferred` | `1` if only a domain was displayed and the URL was reconstructed — verify manually |
| `clean_url` | URL with `utm_*` / click IDs stripped — use for grouping and recurrence |
| `hostname`, `domain` | host, registrable domain |
| `title` | headline shown on the card |
| `description` | card snippet/description |
| `favicon` | favicon image URL |

`source_origin` reproduces the core analytic distinction: **what was cited in the answer (`answer`) vs everything consulted (`panel`)** — a direct read on selectivity.

### Extraction status

| status | meaning | what to do |
|---|---|---|
| `ok` | Sources were extracted (citations and/or panel cards); detail reports cited vs panel-only counts | usual case |
| `no_visible_sources` | The search ran — a trace like "Read N web pages" was found — but no citations or source cards were rendered | Open the panel, wait for it to render, rescan |
| `search_unavailable` | No search trace and no sources; the answer may not have searched, or search was off/unavailable | Record this condition (it is analytically meaningful) |
| `extraction_failed` | No assistant answer found, or the scan threw an error | Check the page state; rescan; report a breakage |

Status is written on every run row, so **zero-source runs are never silently lost** — CSV keeps one placeholder row per run.

## Manual verification

Click **Verify** in the panel. The overlay shows:

- **left:** the raw answer text, verbatim as displayed, including citation markers;
- **right:** every extracted source with its domain, citation order, marker labels, extraction method, panel position and snippet;
- **checks:** markers in the answer, unresolved markers, panel-only sources, inferred URLs;
- **footer:** download the verification report (`.txt`) or copy it.

The report is the same content in plain text, suitable for appendices or a lab notebook:

```text
AI SOURCE SCRAPER — VERIFICATION REPORT
run_id: cap_…  |  platform: deepseek  |  run #2
captured: 2026-11-26T22:10:03.000Z  (2026-11-26 22:10:03 UTC+0:00)
status: ok — 6 sources (3 cited in answer, 3 panel-only)
RAW RESPONSE — verbatim text as displayed
…
EXTRACTED SOURCES — 6 rows
[1] bbc.co.uk   |   cited #1  |  markers 1  |  anchor
…
CHECKS — manual verification
markers unresolved: none
sources panel-only (never cited in the answer): 3
```

## DeepSeek specifics

- Answers are read from `.ds-markdown`; the collapsible **thinking** panel (`.ds-think-content`) is excluded, so reasoning text does not pollute the response.
- Citations are `.ds-markdown-cite` marks — whether they are `<a href>` wrappers (URL known) or bare numbered spans (URL resolved from the panel by **marker N → Nth card**).
- The **Search Results** side panel supplies titles, domains and snippets. If its cards are not anchors (div + click handler), the engine falls back to parsing the visible card text and marks `extraction_method=text_fallback` and `url_is_inferred=1`.
- Search evidence recognises `Read N web pages` and `已阅读 N 个网页` / `搜索到 N 个网页`, which is how the tool distinguishes *no visible sources* from *search unavailable*.
- DeepSeek requires a logged-in session; the search toggle must be on for citations to exist.

## Export

**CSV** — flat, one row per source, run metadata repeated on every row. Runs with zero sources still get one row (source columns blank) so statuses survive. UTF-8, RFC-4180 quoting.

**JSON** — structured and lossless:

```json
{
  "schema": "ai-source-scraper/v2",
  "generator": "AI Source Scraper 1.8.1",
  "exported_at": "2026-11-26T22:12:00.000Z",
  "run_count": 2,
  "runs": [{
    "run": { "run_id": "…", "platform": "deepseek", "run_index": 2, "…": "…" },
    "response": { "text": "…", "html": "…", "citation_markers": [ … ] },
    "sources": [ { "rank": 1, "url": "…", "…": "…" } ]
  }]
}
```

Downloads go through a Blob; if a strict CSP blocks it, the CSV is copied to the clipboard and the JSON/CSV text remains available from `aiSourceScraper.csv()` / `.json()` in the console.

## Console API

`window.aiSourceScraper` (aliases `grab`, `ass`) exposes:

| call | meaning |
|---|---|
| `.scan(labelOrMeta, note?)` / `grab(label)` | scan and append a run |
| `.status()` | buffer summary and status counts |
| `.csv()` / `.json()` | download (and return) the whole session |
| `.report(i?)` / `.reportFile(i?)` | verification report as text / as download |
| `.runs()` / `.buffer` | structured runs / flat rows |
| `.last` | last run |
| `.clear()` | clear buffer and reset the run counter |

## Repository

- `src/core.js` — the shared engine: platform registry, extraction, citations, statuses, serializers.
- `src/panel.js` — floating panel + manual-verification overlay (userscript only).
- `src/console-buffered.js`, `src/console-oneshot.js` — console adapters.
- `build.js` — assembles the three distributable files. **Edit `src/`, run `npm run build`.**
- `tests/core.test.js` — jsdom fixtures for DeepSeek, ChatGPT, statuses, citations, text fallback, exports (`npm test`).
- `ai-source-scraper.user.js`, `ai-source-scraper-console-buffered.js`, `ai-source-scraper-console.js` — generated builds.
- `docs/` — quick start and research design/codebook.
- `assets/` — logo and icons.

## Tuning

- `DENY_HOSTS` in `src/core.js` is the exclusion list. It is deliberately tight: real citations to `google.com` / `openai.com` / `anthropic.com` / `deepseek.com` are kept; only the platforms' own UI subdomains are dropped.
- `PLATFORMS` is the registry. A new platform is one object: `hosts`, `answers`, `answerExclude`, `messages`, `marks`, `evidence`, `panelHints`. Then add it to `@match` in `build.js` (the metadata block) and rebuild.
- Detection stays structure-based (repeating link rows + scrollable containers), not class-name-based, so redesigns are survivable; the registry selectors are the fast path, not the only path.
- Run `npm test` after changing the engine — the fixtures cover DeepSeek's two citation layouts and the status branches.

## Honest limitations

- It reads the rendered DOM: the source panel must be **open** and rendered. If a scan returns 0, the panel is closed or still loading.
- Auto-scroll works for lazy lists; on very long lists give it the full few seconds. Vertical-virtualised lists are harvested on every scroll tick, but a card that never renders cannot be captured.
- Text fallback (no anchors in the panel) infers URLs from displayed domains; rows are flagged so they can be checked.
- A strict Content-Security-Policy can block the Blob download; all builds fall back to the clipboard.
- It captures the *displayed* source layer, not the model's internal query fan-out — that is not exposed in the DOM.
- These interfaces change often. If a layout breaks, adjust the platform entry in `src/core.js`; the generic heuristics are the safety net.

## Citation

**Original software:** Omena, J. J. (2026). *AI Source Scraper* [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.20945556 — upstream source: https://github.com/jannajoceli/ai-source-scraper

**Modified version (v1.8.1):** Hou, S. (2026). *AI Source Scraper (modified version)* [Computer software]. https://github.com/SonghuaHou/ai-source-scraper-1.8.0 — based on the original software by Omena; the changes in v1.8.x were made by the maintainer of this repository.

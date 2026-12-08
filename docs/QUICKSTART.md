# AI Source Scraper — Quick Start

This guide covers the v1.8.1 userscript: it captures the full AI answer, every visible citation and source metadata on **Claude, Gemini, ChatGPT and DeepSeek**, records the run's methodological metadata, and exports CSV/JSON with a manual-verification view.

> This guide documents the **modified v1.8.1 build** in this repository, based on Janna Joceli Omena's original *AI Source Scraper* (upstream v1.7.0). See the [README](../README.md) for details and credits.

## 1. Open an AI search response

Open a response that has searched the web, then open the platform's **Sources** / **Search Results** / **Activity** panel so the source list is visible. It does not need to be scrolled by hand — the scan scrolls it.

On DeepSeek, make sure the **search toggle** (the globe icon) was on, otherwise there will be no citations to capture; the run will be recorded as `search_unavailable`, which is itself a useful condition.

## 2. Set the run metadata

In the floating panel, in this order:

1. **Capture mode**: `Longitudinal` or `Comparative`
2. **Label**: `{topic}_{prompt_id}_{thread_state}`, e.g. `medium_m1_warm`
3. **Prompt ID**: `p0` / `m1` — filled from the label if left empty
4. **Framing**: `Underspecified` / `Program` / `Anti-program` / `Ambiguous` / `Casual` / `Serious` / `Clinical`
5. **Prompt**: `Isolated` / `Initial` / `Follow-up`
6. **Search**: `AI search` / `Agentic AI search`
7. **Note**: optional fieldwork observation

Platform, run number, capture time and page URL are captured automatically.

## 3. Scan

Click **Scan response & sources**. The scraper:

- captures the last assistant answer verbatim (thinking panels excluded);
- scrolls the source panel and harvests every card (title, URL, domain, snippet, favicon);
- reads citation markers in the answer and maps them to sources (citation order, marker numbers);
- appends the run to the session with an extraction status.

Watch the count climb and **let it finish**. Repeat for each prompt in the thread.

### What the status means

| status | meaning |
|---|---|
| `ok` | sources were captured |
| `no_visible_sources` | search ran ("Read N web pages") but nothing was rendered — open/reload the panel and rescan |
| `search_unavailable` | no search trace and no sources — search was off or never ran (record this) |
| `extraction_failed` | no assistant answer found, or the scan errored |

## 4. Verify manually

Click **Verify**. The overlay shows the raw answer on the left and every extracted source on the right, with citation order, marker labels, extraction method, panel position and snippet. The check line reports:

- markers found in the answer and any **unresolved** ones;
- sources that were **panel-only** (consulted but not cited);
- rows whose **URL was inferred** from a displayed domain (verify those).

**Download report (.txt)** saves this comparison as plain text for your notes. The same report is available from the console as `aiSourceScraper.report()`.

## 5. Export

Use **CSV** or **JSON** in the panel; they export all runs in the session.

- **CSV**: one row per source, run metadata repeated per row, plus a row for every run with zero sources (so statuses are never lost).
- **JSON**: `{ run, response, sources }` per run, including the full answer text and citation markers.

The session buffer (and the run counter) is kept in `localStorage` until you click **clear**, so an accidental reload does not lose the round.

## Naming your captures

`{topic}_{prompt_id}_{thread_state}`

Examples: `medium_p0_cold`, `medium_p0_warm`, `dataviz_m1_cold`.

`thread_state` maps from Prompt condition:

| Prompt condition | `thread_state` |
|---|---|
| Isolated | `cold` |
| Initial | `cold` |
| Follow-up | `warm` |

A leading platform token or 8-digit date token is accepted and ignored during label parsing because platform and date are captured automatically (`deepseek_20261126_medium_m2_cold` → `topic=medium`, `prompt_id=m2`, `thread_state=cold`).

## Troubleshooting

- **0 sources:** the panel is closed or still rendering; open it, wait a second, rescan.
- **`no_visible_sources` on a real answer:** the search trace was visible but the source list had not rendered — scroll or reopen the panel.
- **`markers unresolved` in the checks:** a numbered citation had no matching panel card (the panel may be collapsed). Check the raw answer manually.
- **`URL inferred` tag:** the card showed only a domain, not a link; verify the URL.
- **Download blocked:** strict CSP can block Blob downloads; the CSV is copied to the clipboard and the text remains available via `aiSourceScraper.csv()`.
- **Interface changed:** adjust the platform entry in `src/core.js` (`PLATFORMS`) and rebuild, or report it in the repository.

## Console workflow

The repository also includes buffered and one-shot console builds. See the main [README](../README.md) for commands and file descriptions.

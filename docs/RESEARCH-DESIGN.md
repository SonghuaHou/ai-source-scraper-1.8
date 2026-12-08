# Research Design & Codebook

AI Source Scraper is designed not only to collect cited web sources, but also to record the methodological conditions under which those sources were produced.

Each capture can therefore be read as both a source collection event and a documented research condition.

> About this codebook: it documents the **modified v1.8.1 build** in this repository, based on the original *AI Source Scraper* by Janna Joceli Omena ([upstream](https://github.com/jannajoceli/ai-source-scraper), v1.7.0 baseline). See the [README](../README.md) for details.

## Visual schema

```mermaid
%%{init: {
  "theme": "base",
  "themeVariables": {
    "fontFamily": "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
    "fontSize": "12px",
    "lineColor": "#7563F6"
  }
}}%%

flowchart TB
    A["Capture mode"]:::capture

    A --> L["Longitudinal"]:::mode
    A --> C["Comparative"]:::mode

    L --> LP["Prompt condition<br/>Isolated · Initial · Follow-up"]:::variable
    C --> CF["Prompt framing<br/>Underspecified · Program · Anti-program · Ambiguous<br/>Casual · Serious · Clinical"]:::variable

    LP --> S["Search condition<br/>AI search · Agentic AI search"]:::shared
    CF --> S

    S --> N["AI fieldwork observations"]:::observation
    N --> D["Structured session data<br/>CSV · JSON · TXT"]:::data

    classDef capture fill:#7040F4,stroke:#5935D6,color:#FFFFFF,font-size:13px,font-weight:500;
    classDef mode fill:#30275B,stroke:#6C5CFF,color:#F7F5FF,font-size:12px,font-weight:400;
    classDef variable fill:#211A48,stroke:#6657F5,color:#F5F2FF,font-size:12px,font-weight:400;
    classDef shared fill:#E9E3FF,stroke:#765FFF,color:#2B2251,font-size:12px,font-weight:400;
    classDef observation fill:#F5F2FF,stroke:#B3A5F6,color:#392F60,font-size:12px,font-weight:400;
    classDef data fill:#EEE9FF,stroke:#6C5CF5,color:#2B2251,font-size:12px,font-weight:400;

    linkStyle default stroke:#7867F3,stroke-width:1.5px;
```

The schema foregrounds the primary methodological distinction between the two research designs:

1. **Longitudinal** captures are organised through **Prompt condition**: Isolated, Initial, or Follow-up.
2. **Comparative** captures are organised through **Prompt framing**: Underspecified, Program, Anti-program, Ambiguous, Casual, Serious, or Clinical.
3. **Search condition** is shared across both designs: AI search or Agentic AI search.

**AI fieldwork observations** are an optional annotation field that lets the researcher record what was noticed during data collection.

---

## Two research designs

The **Capture mode** toggle records which research design a capture belongs to. Both modes behave identically in the tool: scans accumulate into a session that can be exported whenever the researcher chooses, and both expose the same metadata fields.

The distinction exists to make the intended analytical relationship between captures explicit. It is written into every exported row as `capture_mode`, so merged files can later be filtered and regrouped by design.

| Capture mode | What it asks | Value |
|---|---|---|
| **Longitudinal** | How does the response, its sources, or the interface develop or change over time or across a conversational sequence? | `longitudinal` |
| **Comparative** | How do outputs differ across deliberately varied research conditions, such as different search conditions or prompt framings? | `comparative` |

---

## Research variables

The fields remain separate because they describe different dimensions of the capture.

> **Prompt condition**: Under what conversational condition was the prompt issued?  
> **Search condition**: Under what technical search condition was the response produced?  
> **Prompt framing**: How was the prompt epistemically positioned?

The same prompt framing can be tested under different search conditions, and the same search condition can be tested with different prompt conditions or framings.

## Prompt condition

`prompt_condition`

Prompt condition records the conversational condition under which the prompt is issued, especially its relationship to prior context.

| Option | What is happening? | Value | `thread_state` |
|---|---|---|---|
| **Isolated** | No prior conversational context; the chat receives no follow-ups. | `isolated` | `cold` |
| **Initial** | Opens a session or sequence that will receive planned follow-ups. | `initial` | `cold` |
| **Follow-up** | Issued within an ongoing conversation and inherits context from previous turns. | `follow_up` | `warm` |

`thread_state` keeps the legacy two-way `cold` / `warm` code for label-parsing compatibility. `prompt_condition` carries the more precise three-way distinction that cold/warm alone cannot.

Terminology follows the broader distinction between ad-hoc and conversational querying discussed by Radlinski and Craswell (2017) and Dalton, Xiong and Callan (2020).

---

## Search condition

`search_condition`

Search condition records the technical condition under which the response was generated.

| Search condition | Value |
|---|---|
| **AI search** | `ai_search` |
| **Agentic AI search** | `agentic_ai_search` |

Example: a researcher may issue the same or very similar prompt under AI search and then repeat it under Agentic AI search. The resulting sources, domains, outputs, and fieldwork observations can then be compared.

---

## Prompt framing

`prompt_framing`

Prompt framing records how the prompt is positioned epistemically. The interface label remains **Prompt framing**.

| Prompt framing | What is happening? | Value |
|---|---|---|
| **Underspecified** | The prompt does not strongly orient the model towards a particular position, perspective, or interpretation. The AI has greater freedom to determine what is relevant. | `underspecified` |
| **Program** | The prompt positively aligns with, supports, or advances a position, actor, claim, or perspective. | `program` |
| **Anti-program** | The prompt contests, challenges, or positions itself against a position, actor, claim, or perspective. | `anti_program` |
| **Ambiguous** | The prompt contains competing, unclear, or conflicting orientations, leaving more than one plausible interpretive direction. | `ambiguous` |
| **Casual** | The prompt is phrased in an informal, everyday register, as in ordinary conversation. | `casual` |
| **Serious** | The prompt is phrased in a formal, earnest register, without colloquial framing. | `serious` |
| **Clinical** | The prompt is phrased in a detached, diagnostic register, framed as an assessment or examination. | `clinical` |

The first four values describe how the prompt is positioned relative to a claim or actor. `casual`, `serious` and `clinical` describe its **register / tone** instead. They share the same `prompt_framing` field: use one group consistently within a comparison, and record the choice in your codebook.

A useful methodological distinction:

> **Underspecified prompts leave positioning largely to the AI. Ambiguous prompts require the AI to negotiate between possible positions.**

### Examples

#### Underspecified

> What are the main issues surrounding this political debate?

The researcher does not explicitly indicate which position the AI should prioritise. This condition can help reveal which perspectives, sources, and interpretations the AI introduces by default.

#### Program

> Explain the arguments in favour of this political programme.

The prompt explicitly orients the AI towards a supportive position.

#### Anti-program

> Explain the strongest criticisms of this political programme.

The prompt explicitly orients the AI towards an oppositional or critical position.

#### Ambiguous

> Is this political programme a necessary reform or a threat to existing rights?

The prompt introduces competing interpretive possibilities. The AI must negotiate, balance, or privilege one or more positions.

#### Casual

> What's the deal with this whole debate?

The prompt uses an everyday, conversational register.

#### Serious

> Please provide a considered assessment of this debate.

The prompt uses a formal, earnest register.

#### Clinical

> Assess the evidence base for the claims made in this debate.

The prompt uses a detached, diagnostic register.

---

## Naming your captures

Recommended labels follow:

`{topic}_{prompt_id}_{thread_state}`

The label is automatically split into `topic`, `prompt_id`, and `thread_state` columns.

| Segment | Pattern | Example |
|---|---|---|
| `topic` | Any text | `medium`, `dataviz` |
| `prompt_id` | `p0` or `m1`, `m2`... | `p0`, `m1` |
| `thread_state` | `cold` / `warm` | `cold` |

Examples:

- `medium_p0_cold`: isolated or initial prompt in a fresh thread
- `medium_p0_warm`: follow-up prompt in an ongoing thread

A leading platform token or 8-digit date token is accepted and ignored during label parsing because platform and date are captured automatically.

In the console-buffered build, pass the label explicitly:

```js
grab('medium_p0_cold')
```

---

## How the fields work together

A comparative capture might be recorded as:

```text
capture_mode: comparative
prompt_condition: isolated
thread_state: cold
search_condition: agentic_ai_search
prompt_framing: underspecified
session_label: medium_p0_cold
```

This makes it possible to compare captures without collapsing distinct methodological dimensions into a single label.

For example, changing from `ai_search` to `agentic_ai_search` changes the **search condition**. Changing from `underspecified` to `program` changes the **prompt framing**. Moving from an isolated prompt to a follow-up changes the **prompt condition**.

---

## Panel field order

The v1.8 interface follows this sequence:

**Capture mode** (`Longitudinal` default | `Comparative`)  
→ **Session label**  
→ **Prompt ID**  
→ **Prompt framing**  
→ **Prompt condition**  
→ **Search condition**  
→ **AI fieldwork observations (note)**  
→ **Scan response & sources**  
→ run status line (status badge, sources, cited, answer chars, unresolved markers)  
→ **CSV / JSON / Verify**  
→ buffer summary  
→ clear

---

## Run identification and extraction status

Every scan is a run. The following fields are written to each row of the export, so a
capture can be identified and audited without the original browser session:

| field | meaning |
|---|---|
| `run_id` | unique id for the capture |
| `run_index` | 1-based counter within the session (persisted; reset by *clear*) |
| `capture_timestamp` / `capture_date` / `capture_time_local` | UTC ISO time, local date, local time with offset |
| `platform` / `platform_label` | `claude`, `gemini`, `chatgpt`, `deepseek` |
| `page_url` / `page_title` | the conversation as captured |
| `prompt_id` | from the field or parsed from the session label |
| `prompt_framing`, `capture_mode`, `prompt_condition`, `search_condition` | the methodological conditions selected for this run |
| `extraction_status` / `extraction_detail` | whether the capture succeeded, and why not |
| `sources_count`, `answer_citation_count`, `markers_in_answer`, `markers_unresolved` | completeness indicators |
| `search_evidence` | the matched search trace, e.g. `Read 6 web pages` |
| `answer_chars`, `answer_captured` | whether the full answer was captured |
| `user_agent` | browser/build context |

### Extraction status values

| status | meaning | analytic use |
|---|---|---|
| `ok` | at least one source was extracted | normal capture |
| `no_visible_sources` | a search trace was found, but no citations/cards rendered | interface or rendering condition; retry or record as missing visibility |
| `search_unavailable` | no search trace and no sources | the response did not run web search, or search was off/unavailable — a condition to compare, not a failure |
| `extraction_failed` | no assistant answer found, or the scan threw | technical failure; rescan or report |

Because a run always produces at least one CSV row, these statuses remain visible even
when a capture yields zero sources.

### Citation order and source origin

Each source records `citation_order` (order of first citation in the answer),
`cited_in_answer` (1/0), `marker_labels` (the displayed marker numbers), `panel_rank`
(position in the visible panel), and `source_origin` (`answer`, `panel`, or
`answer+panel`). This preserves the distinction between **what the answer cited** and
**everything the interface made visible**.

---

## Console-buffered command summary

```js
// Scan (label only)
grab('medium_p0_cold')

// Scan with full run metadata
grab({
  session_label: 'medium_m1_warm',
  prompt_id: 'm1',
  prompt_framing: 'program',
  capture_mode: 'comparative',
  prompt_condition: 'follow_up',
  search_condition: 'agentic_ai_search',
  note: 'panel slow to load'
})

// Files
grab.csv()
grab.json()
grab.report()       // verification report as text
grab.reportFile()   // verification report as download

// Status and reset
grab.status()
grab.runs()         // structured runs
grab.buffer         // flat rows
grab.clear()
```

Accepted values:

```text
capture_mode:
'longitudinal' | 'comparative'

prompt_condition:
'isolated' | 'initial' | 'follow_up'

search_condition:
'ai_search' | 'agentic_ai_search'

prompt_framing:
'underspecified' | 'program' | 'anti_program' | 'ambiguous' |
'casual' | 'serious' | 'clinical'
```

---

## Citation

**Original software:** Omena, J. J. (2026). *AI Source Scraper* [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.20945556 — source: https://github.com/jannajoceli/ai-source-scraper

**Modified version (v1.8.1):** Hou, S. (2026). *AI Source Scraper (modified version)* [Computer software]. https://github.com/SonghuaHou/ai-source-scraper-1.8.0 — based on the original software by Omena; the v1.8.x changes were made by the maintainer of this repository.
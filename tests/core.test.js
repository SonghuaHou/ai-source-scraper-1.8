/* Extraction + export tests for the AI Source Scraper core.
   Run: npm test  (requires jsdom) */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const coreSource = fs.readFileSync(path.join(__dirname, '..', 'src', 'core.js'), 'utf8');

function load(html, url) {
  const dom = new JSDOM(html, { url, runScripts: 'outside-only' });
  dom.window.eval(coreSource);
  return dom;
}

function collect(html, opts) {
  opts = opts || {};
  const url = opts.url || 'https://chat.deepseek.com/a/chat/s/abc';
  const dom = load(html, url);
  const run = dom.window.AISC.extractFrom(dom.window.document.body, {
    platform: opts.platform,
    baseUrl: url,
    meta: opts.meta || { session_label: 'medium_p0_cold' }
  });
  run.origin = dom.window.location.href;
  return run;
}

/* --------------------------------------------------------------- fixtures */

function deepseekFixture(o) {
  o = o || {};
  const items = o.items || [
    ['BBC News \u2014 Story title', 'bbc.co.uk', 'https://www.bbc.co.uk/news/article-1', 'A long snippet describing the story in enough detail to be read as a description.'],
    ['Example report on climate', 'example.com', 'https://example.com/report?utm_source=newsletter', 'Second snippet with a comma, a "quote" and more text for the card.'],
    ['Nature article', 'nature.com', 'https://www.nature.com/articles/x', 'Third snippet from a scientific journal article.'],
    ['Reuters world news', 'reuters.com', 'https://www.reuters.com/world/story', 'Fourth snippet about the same event.'],
    ['The Guardian analysis', 'theguardian.com', 'https://www.theguardian.com/world/analysis', 'Fifth snippet with commentary.'],
    ['UK government briefing', 'gov.uk', 'https://www.gov.uk/government/briefing', 'Sixth snippet from an official source.'],
  ];
  const panel = o.panel === false ? '' :
    '<aside class="search-results">' + items.map(function (it) {
      return '<div class="result-item"><img src="https://icons.test/fav.png">' +
        '<a href="' + it[2] + '"><div class="t">' + it[0] + '</div><div class="h">' + it[1] +
        '</div><div class="s">' + it[3] + '</div></a></div>';
    }).join('') + '</aside>';

  const mark = o.numericOnly
    ? '<span class="ds-markdown-cite">2</span>'
    : '<a href="https://example.com/report?utm_source=newsletter"><span class="ds-markdown-cite">3</span></a>';

  const answer = o.noCitations
    ? '<div class="ds-markdown"><p>Plain answer that cites nothing visible at all.</p></div>'
    : '<div class="ds-markdown">' +
      '<p>First paragraph citing a source <a href="https://www.bbc.co.uk/news/article-1">' +
      '<span class="ds-markdown-cite">1</span></a> and another ' + mark + '.</p>' +
      '<p>Second paragraph with a plain inline link <a href="https://www.nature.com/articles/x">nature.com</a>.</p>' +
      '</div>';

  return '<!doctype html><html><head><title>DeepSeek \u2014 Test chat</title></head><body>' +
    '<div class="ds-message">' +
    (o.evidence === false ? '' : '<div class="search-step">Read 6 web pages</div>') +
    '<div class="ds-think-content"><div class="ds-markdown"><p>Thinking about the question privately.</p></div></div>' +
    answer + '</div>' + panel + '</body></html>';
}

/* ------------------------------------------------------------------- tests */

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

test('deepseek: platform detected and full answer captured', function () {
  const run = collect(deepseekFixture());
  assert.strictEqual(run.run.platform, 'deepseek');
  assert.strictEqual(run.run.platform_label, 'DeepSeek');
  assert.ok(run.run.answer_captured === 1);
  assert.ok(run.response.text.indexOf('First paragraph citing a source') >= 0);
  assert.ok(run.response.text.indexOf('Second paragraph with a plain inline link') >= 0);
  assert.ok(run.response.text.indexOf('Thinking about the question privately') < 0,
    'thinking panel text must not leak into the answer');
  assert.ok(run.response.text.length > 80);
  assert.ok(run.response.html.indexOf('ds-markdown') >= 0);
});

test('deepseek: panel sources, citation order and markers', function () {
  const run = collect(deepseekFixture());
  const r = run.run;
  assert.strictEqual(r.extraction_status, 'ok');
  assert.strictEqual(run.sources.length, 6);
  assert.strictEqual(r.sources_count, 6);
  assert.strictEqual(r.answer_citation_count, 3);
  assert.strictEqual(r.markers_in_answer, 3);
  assert.strictEqual(r.markers_unresolved, '');

  const bbc = run.sources.filter(s => s.domain === 'bbc.co.uk')[0];
  assert.strictEqual(bbc.cited_in_answer, 1);
  assert.strictEqual(bbc.citation_order, 1);
  assert.strictEqual(bbc.marker_labels, '1');
  assert.ok(bbc.title.indexOf('BBC News') >= 0);
  assert.ok(bbc.description.length > 20);
  assert.ok(bbc.clean_url.indexOf('utm') < 0);

  const example = run.sources.filter(s => s.domain === 'example.com')[0];
  assert.strictEqual(example.cited_in_answer, 1);
  assert.strictEqual(example.citation_order, 2, 'utm variants must merge into one source');
  assert.strictEqual(run.sources.filter(s => s.url.indexOf('example.com/report') >= 0).length, 1);

  const nature = run.sources.filter(s => s.domain === 'nature.com')[0];
  assert.strictEqual(nature.cited_in_answer, 1);
  assert.strictEqual(nature.citation_order, 3, 'inline anchors count as citations');

  const gov = run.sources.filter(s => s.domain === 'gov.uk')[0];
  assert.strictEqual(gov.cited_in_answer, 0, 'panel-only sources stay unflagged');
  assert.strictEqual(gov.panel_rank, 6);
});

test('deepseek: numeric-only markers resolve against panel order', function () {
  const run = collect(deepseekFixture({ numericOnly: true }));
  const example = run.sources.filter(s => s.domain === 'example.com')[0];
  assert.strictEqual(example.cited_in_answer, 1);
  assert.strictEqual(run.run.markers_unresolved, '');
  assert.strictEqual(run.run.extraction_status, 'ok');
});

test('status: search ran but nothing visible -> no_visible_sources', function () {
  const run = collect(deepseekFixture({ panel: false, noCitations: true }));
  assert.strictEqual(run.run.extraction_status, 'no_visible_sources');
  assert.strictEqual(run.sources.length, 0);
  assert.ok(run.run.search_evidence.indexOf('web pages') >= 0);
});

test('status: no search evidence and no sources -> search_unavailable', function () {
  const html = '<!doctype html><html><body><div class="ds-message">' +
    '<div class="ds-markdown"><p>Plain answer without any web search.</p></div></div></body></html>';
  const run = collect(html);
  assert.strictEqual(run.run.extraction_status, 'search_unavailable');
  assert.strictEqual(run.sources.length, 0);
  assert.strictEqual(run.run.answer_chars > 20, true);
});

test('status: no assistant answer -> extraction_failed', function () {
  const run = collect('<!doctype html><html><body><div>Nothing here</div></body></html>', { platform: 'chatgpt' });
  assert.strictEqual(run.run.extraction_status, 'extraction_failed');
  assert.strictEqual(run.run.answer_captured, 0);
});

test('chatgpt: unified schema across platforms', function () {
  const html = '<!doctype html><html><head><title>ChatGPT \u2014 Test</title></head><body>' +
    '<article data-testid="conversation-turn-2"><div data-message-author-role="assistant">' +
    '<p>Answer with an inline citation <a href="https://www.nature.com/articles/xyz">nature.com</a>.</p>' +
    '</div></article>' +
    '<aside class="sources">' +
    '<div class="src"><a href="https://www.nature.com/articles/xyz"><div>Nature article title</div>' +
    '<div>nature.com</div><div>Snippet for the nature article.</div></a></div>' +
    '<div class="src"><a href="https://www.reuters.com/world/other"><div>Reuters other story</div>' +
    '<div>reuters.com</div><div>Snippet for reuters.</div></a></div>' +
    '</aside></body></html>';
  const run = collect(html, { platform: 'chatgpt', url: 'https://chatgpt.com/c/123' });
  assert.strictEqual(run.run.platform, 'chatgpt');
  assert.strictEqual(run.run.extraction_status, 'ok');
  assert.strictEqual(run.sources.length, 2);
  assert.strictEqual(run.run.answer_citation_count, 1);
  assert.deepStrictEqual(Object.keys(run.run).indexOf('extraction_status') >= 0, true);
  const nature = run.sources.filter(s => s.domain === 'nature.com')[0];
  assert.ok(nature.title.indexOf('Nature article title') >= 0, 'panel title should enrich the inline chip');
  assert.strictEqual(nature.source_origin, 'answer+panel');
});

test('text fallback: panel cards without anchors', function () {
  const html = '<!doctype html><html><body>' +
    '<div class="ds-message"><div class="ds-markdown"><p>Answer text with no links at all, just prose.</p></div></div>' +
    '<div class="cards">' +
    '<div class="c"><div class="t">First result title</div><div class="d">alpha.example</div>' +
    '<div class="s">Long snippet explaining the first result in detail.</div></div>' +
    '<div class="c"><div class="t">Second result title</div><div class="d">beta.example</div>' +
    '<div class="s">Long snippet explaining the second result in detail.</div></div>' +
    '</div></body></html>';
  const run = collect(html);
  assert.strictEqual(run.sources.length, 2);
  assert.ok(run.sources.every(s => s.extraction_method === 'text_fallback'));
  assert.ok(run.sources.every(s => s.url_is_inferred === 1));
  assert.ok(run.sources[0].url.indexOf('https://alpha.example') === 0);
  assert.strictEqual(run.run.extraction_status, 'ok');
});

test('deepseek: numeric anchor with unknown class is still a citation', function () {
  const html = '<!doctype html><html><body><div class="ds-message">' +
    '<div class="ds-markdown"><p>Claim <a href="https://www.bbc.co.uk/news/x">1</a>.</p></div></div>' +
    '<aside class="search-results"><div class="result-item"><a href="https://www.bbc.co.uk/news/x">' +
    '<div>BBC story</div><div>bbc.co.uk</div><div>A snippet for the BBC story.</div></a></div>' +
    '<div class="result-item"><a href="https://example.com/a"><div>Example</div><div>example.com</div>' +
    '<div>A snippet for example.</div></a></div></aside></body></html>';
  const run = collect(html);
  assert.strictEqual(run.run.markers_in_answer, 1);
  assert.strictEqual(run.run.answer_citation_count, 1);
  assert.strictEqual(run.run.markers_unresolved, '');
  assert.strictEqual(run.sources.filter(s => s.domain === 'bbc.co.uk')[0].marker_labels, '1');
});

test('text fallback: panel cards whose anchors are internal UI links', function () {
  const html = '<!doctype html><html><body>' +
    '<div class="ds-message"><div class="ds-markdown"><p>Answer text with no citations of its own.</p></div></div>' +
    '<aside class="search-results">' +
    '<div class="result-item"><a href="https://chat.deepseek.com/redirect?u=1"><div>Alpha title</div>' +
    '<div>alpha.example</div><div>Long snippet about the alpha result.</div></a></div>' +
    '<div class="result-item"><a href="https://chat.deepseek.com/redirect?u=2"><div>Beta title</div>' +
    '<div>beta.example</div><div>Long snippet about the beta result.</div></a></div>' +
    '</aside></body></html>';
  const run = collect(html);
  assert.strictEqual(run.sources.length, 2);
  assert.ok(run.sources.every(s => s.extraction_method === 'text_fallback'));
  assert.strictEqual(run.sources[0].url_is_inferred, 1);
  assert.strictEqual(run.run.extraction_status, 'ok');
});

test('run metadata: label split, prompt id, framing, run index', function () {
  const dom = load(deepseekFixture(), 'https://chat.deepseek.com/a/chat/s/abc');
  const run = dom.window.AISC.extractFrom(dom.window.document.body, {
    platform: 'deepseek',
    runIndex: 4,
    meta: {
      session_label: 'chatgpt_20260715_medium_m1_warm',
      prompt_framing: 'program',
      search_condition: 'agentic_ai_search',
      capture_mode: 'comparative'
    }
  });
  assert.strictEqual(run.run.run_index, 4);
  assert.strictEqual(run.run.topic, 'medium');
  assert.strictEqual(run.run.prompt_id, 'm1');
  assert.strictEqual(run.run.thread_state, 'warm');
  assert.strictEqual(run.run.prompt_framing, 'program');
  assert.strictEqual(run.run.capture_mode, 'comparative');
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(run.run.capture_date));
  assert.ok(run.run.capture_timestamp.endsWith('Z'));
  assert.ok(run.run.capture_time_local.indexOf('UTC') > 0);
  assert.strictEqual(run.response.citation_markers.length, 3);
});

test('exports: CSV is one row per source and keeps zero-source runs', function () {
  const run = collect(deepseekFixture());
  const csv = load('', 'https://x.test').window.AISC.toCSV([run]);
  const lines = csv.split('\n');
  assert.strictEqual(lines.length, run.sources.length + 1);
  assert.strictEqual(lines[0].indexOf('schema,run_id,run_index,'), 0);
  assert.ok(lines[0].indexOf('extraction_status') >= 0);
  assert.ok(lines[0].indexOf('citation_order') >= 0);
  assert.ok(lines[0].indexOf('marker_labels') >= 0);
  assert.ok(csv.indexOf('with a comma, a ""quote"" and more text') >= 0, 'CSV must escape commas and quotes');

  const empty = collect('<!doctype html><html><body><div class="ds-message"><div class="ds-markdown">' +
    '<p>No sources here.</p></div></div></body></html>');
  const csv2 = load('', 'https://x.test').window.AISC.toCSV([empty]);
  assert.strictEqual(csv2.split('\n').length, 2, 'a run with zero sources must still produce a row');
  assert.ok(csv2.indexOf('search_unavailable') >= 0);
});

test('exports: JSON is structured and machine-readable', function () {
  const run = collect(deepseekFixture());
  const win = load('', 'https://x.test').window;
  const parsed = JSON.parse(win.AISC.toJSON([run]));
  assert.strictEqual(parsed.schema, 'ai-source-scraper/v2');
  assert.strictEqual(parsed.run_count, 1);
  assert.strictEqual(parsed.runs[0].run.run_id, run.run.run_id);
  assert.strictEqual(parsed.runs[0].sources.length, 6);
  assert.ok(parsed.runs[0].response.text.indexOf('First paragraph') >= 0);
  assert.strictEqual(parsed.runs[0].sources[0].citation_order, 1);
});

test('verification report: raw answer + extracted rows + checks', function () {
  const run = collect(deepseekFixture());
  const win = load('', 'https://x.test').window;
  const report = win.AISC.toReport(run);
  assert.ok(report.indexOf('RAW RESPONSE') >= 0);
  assert.ok(report.indexOf('EXTRACTED SOURCES') >= 0);
  assert.ok(report.indexOf('First paragraph citing a source') >= 0);
  assert.ok(report.indexOf('markers unresolved: none') >= 0);
  assert.ok(report.indexOf('panel only') >= 0);
  assert.ok(report.indexOf('bbc.co.uk') >= 0);
});

test('session: run counter, persistence and clear', function () {
  const dom = load('', 'https://x.test');
  const w = dom.window;
  const mem = {
    data: {},
    getItem: k => (k in mem.data ? mem.data[k] : null),
    setItem: (k, v) => { mem.data[k] = String(v); },
    removeItem: k => { delete mem.data[k]; }
  };
  const s = w.AISC.createSession({ storage: mem });
  const run = collect(deepseekFixture());
  run.run.run_index = '';
  s.add(run);
  s.add(collect(deepseekFixture()));
  assert.strictEqual(s.runIndex, 2);
  assert.strictEqual(s.runs[0].run.run_index, 1);
  assert.strictEqual(s.runs[1].run.run_index, 2);
  const restored = w.AISC.createSession({ storage: mem });
  assert.strictEqual(restored.runs.length, 2, 'session restores from storage');
  assert.strictEqual(restored.runIndex, 2);
  restored.clear();
  assert.strictEqual(restored.runs.length, 0);
  assert.strictEqual(restored.runIndex, 0);
});

test('label parsing and thread state', function () {
  const w = load('', 'https://x.test').window;
  assert.strictEqual(JSON.stringify(w.AISC.parseLabel('medium_p0_warm')),
    JSON.stringify({ topic: 'medium', prompt_id: 'p0', thread_state: 'warm' }));
  assert.strictEqual(JSON.stringify(w.AISC.parseLabel('deepseek_20261126_medium_m2_cold')),
    JSON.stringify({ topic: 'medium', prompt_id: 'm2', thread_state: 'cold' }));
  assert.strictEqual(w.AISC.deriveThreadState('follow_up'), 'warm');
  assert.strictEqual(w.AISC.deriveThreadState('isolated'), 'cold');
  assert.strictEqual(w.AISC.detectPlatform('chat.deepseek.com'), 'deepseek');
  assert.strictEqual(w.AISC.detectPlatform('claude.ai'), 'claude');
});

test('no platform data leaks: thinking excluded, internal hosts denied', function () {
  const html = '<!doctype html><html><body><div class="ds-message"><div class="ds-markdown">' +
    '<p>Answer with <a href="https://chat.deepseek.com/settings">a UI link</a> and ' +
    '<a href="https://www.bbc.co.uk/news/x"><span class="ds-markdown-cite">1</span></a>.</p>' +
    '</div></div></body></html>';
  const run = collect(html, { evidence: false });
  assert.strictEqual(run.sources.length, 1);
  assert.strictEqual(run.sources[0].domain, 'bbc.co.uk');
});

/* ------------------------------------------------------------------- runner */

let failed = 0;
for (const t of tests) {
  try {
    t.fn();
    console.log('  \u2713 ' + t.name);
  } catch (e) {
    failed++;
    console.error('  \u2717 ' + t.name + '\n    ' + (e && e.stack || e));
  }
}
console.log('\n' + (tests.length - failed) + '/' + tests.length + ' tests passed');
if (failed) process.exit(1);

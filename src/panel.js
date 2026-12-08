/* =========================================================================
   AI Source Scraper — floating panel + manual-verification view (v1.8)
   Included in the userscript build only.
   ========================================================================= */

(function () {
  'use strict';

  var PLATFORM = AISC.detectPlatform(location.hostname);
  var session = AISC.createSession();
  var busy = false;
  var lastRun = null;
  var lastError = '';
  var sessionLabel = '';

  var STYLE = [
    '#ai-source-scraper{position:fixed;bottom:16px;right:16px;z-index:2147483647;width:318px;',
    'font:12px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#1b1b22;',
    'color:#ececf1;border:1px solid #35353f;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.45);overflow:hidden}',
    '#ai-source-scraper .ass-head{display:flex;align-items:center;justify-content:space-between;padding:9px 11px;',
    'background:#262630;cursor:default}',
    '#ai-source-scraper .ass-head strong{font-size:12px;letter-spacing:.01em}',
    '#ai-source-scraper .ass-head span{font-size:11px;color:#9b9ba8;margin-left:6px}',
    '#ai-source-scraper .ass-min{cursor:pointer;opacity:.75;padding:0 4px;font-size:14px;user-select:none}',
    '#ai-source-scraper .ass-min:hover{opacity:1}',
    '#ai-source-scraper .ass-body{padding:10px 11px;display:flex;flex-direction:column;gap:7px;max-height:70vh;overflow:auto}',
    '#ai-source-scraper .ass-row{display:flex;align-items:center;gap:7px}',
    '#ai-source-scraper .ass-row label{flex:0 0 62px;font-size:10.5px;color:#a9a9b6;text-transform:uppercase;letter-spacing:.04em}',
    '#ai-source-scraper input,#ai-source-scraper select{flex:1;min-width:0;background:#141419;border:1px solid #3a3a46;',
    'border-radius:6px;color:#ececf1;padding:5px 7px;font:inherit;outline:none}',
    '#ai-source-scraper input:focus,#ai-source-scraper select:focus{border-color:#5b8def}',
    '#ai-source-scraper .ass-scan{background:#5b8def;border:none;border-radius:7px;color:#fff;padding:9px;',
    'cursor:pointer;font-weight:650;font-size:12.5px;margin-top:2px}',
    '#ai-source-scraper .ass-scan:disabled{opacity:.65;cursor:default}',
    '#ai-source-scraper .ass-status{font-size:11px;color:#b9b9c6;white-space:pre-wrap;min-height:14px}',
    '#ai-source-scraper .ass-status b{color:#ececf1}',
    '#ai-source-scraper .ass-badge{display:inline-block;padding:1px 6px;border-radius:99px;font-size:10px;font-weight:600;margin-right:4px}',
    '#ai-source-scraper .ass-ok{background:#1f4d33;color:#8fe3b0}',
    '#ai-source-scraper .ass-nov{background:#4d3f1f;color:#f0cf8a}',
    '#ai-source-scraper .ass-unavail{background:#2c3a4d;color:#a9c3e6}',
    '#ai-source-scraper .ass-fail{background:#4d2222;color:#f2a7a7}',
    '#ai-source-scraper .ass-btns{display:flex;gap:6px;margin-top:2px}',
    '#ai-source-scraper .ass-btns button{flex:1;background:#2e2e38;border:1px solid #41414e;border-radius:6px;',
    'color:#ececf1;padding:7px 0;cursor:pointer;font:inherit}',
    '#ai-source-scraper .ass-btns button:hover{background:#383844}',
    '#ai-source-scraper .ass-foot{display:flex;justify-content:space-between;align-items:center;font-size:10.5px;color:#8b8b99}',
    '#ai-source-scraper .ass-clear{background:transparent;border:none;color:#8b8b99;cursor:pointer;font-size:10.5px;text-decoration:underline}',
    '#ass-verify{position:fixed;inset:0;z-index:2147483647;background:rgba(10,10,14,.86);display:flex;',
    'align-items:center;justify-content:center;padding:18px;font:12px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}',
    '#ass-verify .ass-card{width:min(1180px,96vw);height:min(88vh,900px);background:#16161c;border:1px solid #3a3a46;',
    'border-radius:12px;display:flex;flex-direction:column;overflow:hidden;color:#ececf1}',
    '#ass-verify .ass-vhead{display:flex;align-items:center;gap:12px;padding:12px 16px;background:#23232c;border-bottom:1px solid #33333f}',
    '#ass-verify .ass-vhead h2{margin:0;font-size:14px;font-weight:650}',
    '#ass-verify .ass-vhead select{background:#141419;color:#ececf1;border:1px solid #3a3a46;border-radius:6px;padding:4px 6px;font:inherit}',
    '#ass-verify .ass-close{margin-left:auto;background:#3a3a46;border:none;color:#ececf1;border-radius:6px;padding:6px 12px;cursor:pointer;font:inherit}',
    '#ass-verify .ass-vsum{padding:10px 16px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;border-bottom:1px solid #2c2c36;font-size:11px;color:#b9b9c6}',
    '#ass-verify .ass-warn{color:#f0cf8a}',
    '#ass-verify .ass-panes{flex:1;display:flex;min-height:0}',
    '#ass-verify .ass-left{flex:1.05;min-width:0;border-right:1px solid #2c2c36;display:flex;flex-direction:column}',
    '#ass-verify .ass-right{flex:.95;min-width:0;display:flex;flex-direction:column}',
    '#ass-verify .ass-pane-title{padding:7px 14px;background:#1d1d24;font-size:10.5px;text-transform:uppercase;',
    'letter-spacing:.06em;color:#9b9ba8;border-bottom:1px solid #2c2c36}',
    '#ass-verify pre{flex:1;overflow:auto;margin:0;padding:12px 14px;white-space:pre-wrap;word-break:break-word;',
    'font:12px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#dcdce6;background:#131318}',
    '#ass-verify .ass-list{flex:1;overflow:auto;padding:10px 12px;display:flex;flex-direction:column;gap:8px;background:#18181f}',
    '#ass-verify .ass-item{border:1px solid #33333f;border-radius:8px;padding:8px 10px;background:#1e1e26}',
    '#ass-verify .ass-item .ass-line1{display:flex;flex-wrap:wrap;gap:6px;align-items:baseline;font-size:11px;color:#9b9ba8}',
    '#ass-verify .ass-item .ass-title{font-weight:650;color:#ececf1;font-size:12px;margin:3px 0}',
    '#ass-verify .ass-item .ass-url{color:#8fb6f2;word-break:break-all;font-size:11px}',
    '#ass-verify .ass-item .ass-desc{color:#b0b0be;font-size:11px;margin-top:4px}',
    '#ass-verify .ass-tag{display:inline-block;padding:1px 5px;border-radius:4px;font-size:9.5px;background:#33333f;color:#c9c9d6}',
    '#ass-verify .ass-tag.ass-cited{background:#1f4d33;color:#8fe3b0}',
    '#ass-verify .ass-tag.ass-panel{background:#4d3f1f;color:#f0cf8a}',
    '#ass-verify .ass-tag.ass-infer{background:#4d2f4d;color:#e6a9e6}',
    '#ass-verify .ass-vfoot{padding:9px 16px;border-top:1px solid #33333f;display:flex;gap:8px;align-items:center;background:#23232c;font-size:11px;color:#9b9ba8}',
    '#ass-verify .ass-vfoot button{background:#2e2e38;border:1px solid #41414e;border-radius:6px;color:#ececf1;padding:7px 12px;cursor:pointer;font:inherit}',
    '#ass-verify .ass-vfoot button.ass-primary{background:#5b8def;border-color:#5b8def;color:#fff;font-weight:600}',
    '#ass-verify .ass-note{overflow:auto;max-height:26%;padding:10px 14px;background:#1b1b22;border-top:1px solid #2c2c36;color:#c9c9d6;font-size:11px;white-space:pre-wrap}'
  ].join('');

  function addStyle() {
    if (document.getElementById('ass-style')) return;
    var s = document.createElement('style');
    s.id = 'ass-style';
    s.textContent = STYLE;
    (document.head || document.documentElement).appendChild(s);
  }

  function el(tag, attrs, kids) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'text') node.textContent = attrs[k];
        else if (k === 'style') node.style.cssText = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else node.setAttribute(k, attrs[k]);
      });
    }
    (kids || []).forEach(function (kid) {
      node.appendChild(typeof kid === 'string' ? document.createTextNode(kid) : kid);
    });
    return node;
  }

  function statusClass(status) {
    if (status === 'ok') return 'ass-ok';
    if (status === 'no_visible_sources') return 'ass-nov';
    if (status === 'search_unavailable') return 'ass-unavail';
    return 'ass-fail';
  }

  function currentMeta() {
    var $ = function (id) { return document.getElementById(id); };
    return {
      session_label: ($('ass-label') && $('ass-label').value || '').trim() || sessionLabel,
      prompt_id: ($('ass-prompt') && $('ass-prompt').value || '').trim(),
      prompt_framing: $('ass-framing') ? $('ass-framing').value : '',
      capture_mode: $('ass-mode') ? $('ass-mode').value : 'longitudinal',
      prompt_condition: $('ass-condition') ? $('ass-condition').value : 'initial',
      search_condition: $('ass-search') ? $('ass-search').value : 'ai_search',
      note: ($('ass-note') && $('ass-note').value || '').trim()
    };
  }

  function render() {
    var sum = AISC.summarise(session.runs);
    var status = document.getElementById('ass-status');
    var foot = document.getElementById('ass-foot');
    if (!status) return;
    if (lastRun) {
      var r = lastRun.run;
      status.innerHTML = '';
      var badge = el('span', {
        'class': 'ass-badge ' + statusClass(r.extraction_status),
        text: r.extraction_status
      });
      status.appendChild(badge);
      status.appendChild(document.createTextNode(
        'run #' + r.run_index + ' \u00b7 ' + r.sources_count + ' sources \u00b7 ' +
        r.answer_citation_count + ' cited \u00b7 ' + r.answer_chars + ' chars' +
        (r.markers_unresolved ? ' \u00b7 unresolved: ' + r.markers_unresolved : '')
      ));
      status.appendChild(el('div', { style: 'color:#8b8b99;margin-top:2px', text: r.extraction_detail || '' }));
    } else if (lastError) {
      status.textContent = lastError;
    } else if (session.runs.length) {
      status.textContent = 'Buffer: ' + sum.captures + ' runs \u00b7 ' + sum.total + ' sources. Ready for the next run.';
    } else {
      status.textContent = 'Open the answer + its source panel, then scan.';
    }
    if (foot) foot.textContent = 'Buffer: ' + sum.captures + ' runs \u00b7 ' + sum.total + ' sources \u00b7 ' + sum.uniqueDomains + ' domains';
  }

  function buildUI() {
    if (document.getElementById('ai-source-scraper')) return;
    addStyle();
    var box = el('div', { id: 'ai-source-scraper' });

    var head = el('div', { 'class': 'ass-head' }, [
      el('div', {}, [
        el('strong', { text: 'AI Source Scraper ' + AISC.version }),
        el('span', { text: '· ' + (AISC.platforms[PLATFORM] ? AISC.platforms[PLATFORM].label : PLATFORM) })
      ]),
      el('span', { 'class': 'ass-min', id: 'ass-min', text: '\u2013', title: 'minimise' })
    ]);

    function row(labelText, control) {
      return el('div', { 'class': 'ass-row' }, [el('label', { text: labelText }), control]);
    }

    function select(id, options, value) {
      var s = el('select', { id: id });
      options.forEach(function (o) {
        var opt = el('option', { value: o[0], text: o[1] });
        if (o[0] === value) opt.selected = true;
        s.appendChild(opt);
      });
      return s;
    }

    var body = el('div', { 'class': 'ass-body', id: 'ass-body' }, [
      row('Capture', select('ass-mode', [['longitudinal', 'Longitudinal'], ['comparative', 'Comparative']], 'longitudinal')),
      row('Label', el('input', { id: 'ass-label', placeholder: 'medium_m1_warm', type: 'text' })),
      row('Prompt ID', el('input', { id: 'ass-prompt', placeholder: 'p0 / m1 (optional)', type: 'text' })),
      row('Framing', select('ass-framing', [
        ['', '(not set)'], ['underspecified', 'Underspecified'], ['program', 'Program'],
        ['anti_program', 'Anti-program'], ['ambiguous', 'Ambiguous'],
        ['casual', 'Casual'], ['serious', 'Serious'], ['clinical', 'Clinical']
      ], '')),
      row('Prompt', select('ass-condition', [
        ['isolated', 'Isolated'], ['initial', 'Initial'], ['follow_up', 'Follow-up']
      ], 'initial')),
      row('Search', select('ass-search', [
        ['ai_search', 'AI search'], ['agentic_ai_search', 'Agentic AI search']
      ], 'ai_search')),
      row('Note', el('input', { id: 'ass-note', placeholder: 'fieldwork note (optional)', type: 'text' })),
      el('button', { 'class': 'ass-scan', id: 'ass-scan', text: 'Scan response & sources' }),
      el('div', { 'class': 'ass-status', id: 'ass-status' }),
      el('div', { 'class': 'ass-btns' }, [
        el('button', { id: 'ass-csv', text: 'CSV', title: 'Export all runs (CSV)' }),
        el('button', { id: 'ass-json', text: 'JSON', title: 'Export all runs (JSON)' }),
        el('button', { id: 'ass-verify-btn', text: 'Verify', title: 'Compare raw answer with extracted sources' })
      ]),
      el('div', { 'class': 'ass-foot' }, [
        el('span', { id: 'ass-foot', text: 'Buffer empty' }),
        el('button', { 'class': 'ass-clear', id: 'ass-clear', text: 'clear' })
      ])
    ]);

    box.appendChild(head);
    box.appendChild(body);
    document.body.appendChild(box);

    document.getElementById('ass-min').addEventListener('click', function () {
      var b = document.getElementById('ass-body');
      b.style.display = b.style.display === 'none' ? 'flex' : 'none';
    });
    document.getElementById('ass-label').addEventListener('input', function (e) { sessionLabel = e.target.value; });

    document.getElementById('ass-scan').addEventListener('click', async function () {
      await runScan(currentMeta());
    });

    document.getElementById('ass-csv').addEventListener('click', function () {
      if (!session.runs.length) { render(); return; }
      AISC.download('ai-sources_' + PLATFORM + '_' + AISC.stamp() + '.csv', AISC.toCSV(session.runs), 'text/csv');
    });
    document.getElementById('ass-json').addEventListener('click', function () {
      if (!session.runs.length) { render(); return; }
      AISC.download('ai-sources_' + PLATFORM + '_' + AISC.stamp() + '.json', AISC.toJSON(session.runs), 'application/json');
    });
    document.getElementById('ass-verify-btn').addEventListener('click', function () {
      openVerification(lastRun || session.runs[session.runs.length - 1] || null);
    });
    document.getElementById('ass-clear').addEventListener('click', function () {
      if (!session.runs.length) { render(); return; }
      if (!window.confirm('Clear all ' + session.runs.length + ' runs from this session? Export first if you need them.')) return;
      session.clear();
      lastRun = null;
      lastError = '';
      render();
    });

    render();
  }

  async function runScan(input) {
    if (busy) return null;
    busy = true;
    var btn = document.getElementById('ass-scan');
    var status = document.getElementById('ass-status');
    if (btn) { btn.disabled = true; btn.textContent = 'Scanning\u2026'; }
    var meta = typeof input === 'string' ? { session_label: input } : (input || currentMeta());
    var runIndex = session.nextIndex();
    try {
      var run = await AISC.scan({
        meta: meta,
        runIndex: runIndex,
        onProgress: function (n) {
          if (btn) btn.textContent = 'Scanning\u2026 ' + n + ' sources';
          if (status) status.textContent = 'Collecting\u2026 ' + n;
        }
      });
      lastRun = run;
      lastError = '';
      session.add(run);
      return run;
    } catch (e) {
      lastRun = null;
      lastError = 'Scan failed: ' + (e && e.message || e) + ' — check the page and rescan.';
      if (status) status.textContent = lastError;
      return null;
    } finally {
      busy = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Scan response & sources'; }
      render();
    }
  }

  /* -------------------------------------------------- verification overlay */

  function openVerification(initialRun) {
    if (!initialRun) { alert('No run captured yet \u2014 scan a response first.'); return; }
    var existing = document.getElementById('ass-verify');
    if (existing) existing.remove();
    addStyle();

    var overlay = el('div', { id: 'ass-verify' });
    var card = el('div', { 'class': 'ass-card' });
    var current = initialRun;

    var selector = el('select', { id: 'ass-run-select' });
    session.runs.forEach(function (r) {
      var opt = el('option', {
        value: r.run.run_id,
        text: '#' + r.run.run_index + ' \u00b7 ' + r.run.session_label + ' \u00b7 ' + r.run.platform +
          ' \u00b7 ' + r.run.extraction_status
      });
      selector.appendChild(opt);
    });
    if (session.runs.length <= 1) selector.style.display = 'none';

    var onKey = function (e) { if (e.key === 'Escape') close(); };
    function close() {
      document.removeEventListener('keydown', onKey);
      overlay.remove();
    }

    var head = el('div', { 'class': 'ass-vhead' }, [
      el('h2', { text: 'Manual verification' }),
      selector,
      el('button', { 'class': 'ass-close', text: 'Close', onclick: close })
    ]);

    var sum = el('div', { 'class': 'ass-vsum' });
    var leftPre = el('pre');
    var rightList = el('div', { 'class': 'ass-list' });
    var note = el('div', { 'class': 'ass-note' });

    var foot = el('div', { 'class': 'ass-vfoot' }, [
      el('span', { text: 'Check every marker in the raw answer maps to a row. Panel-only rows were consulted, not cited.' }),
      el('button', {
        'class': 'ass-primary', text: 'Download report (.txt)',
        style: 'margin-left:auto',
        onclick: function () {
          AISC.download('verification_' + (current.run.platform || '') + '_' + (current.run.run_id || '') + '.txt',
            AISC.toReport(current), 'text/plain;charset=utf-8');
        }
      }),
      el('button', {
        text: 'Copy report',
        onclick: function () {
          try { navigator.clipboard.writeText(AISC.toReport(current)); foot.firstChild.textContent = 'Report copied to clipboard.'; }
          catch (e) { /* ignore */ }
        }
      })
    ]);

    function renderRun() {
      var r = current.run;
      var resp = current.response || {};
      sum.innerHTML = '';
      function chip(html, cls) {
        var span = el('span', { 'class': 'ass-badge ' + (cls || '') });
        span.textContent = html;
        sum.appendChild(span);
      }
      chip(r.extraction_status, statusClass(r.extraction_status));
      chip(r.platform_label + ' \u00b7 run #' + r.run_index);
      chip((current.sources || []).length + ' sources');
      chip(r.answer_citation_count + ' cited');
      chip((r.markers_in_answer || 0) + ' markers');
      if (r.markers_unresolved) {
        sum.appendChild(el('span', { 'class': 'ass-warn', text: 'unresolved markers: ' + r.markers_unresolved }));
      }
      sum.appendChild(el('span', { text: r.capture_time_local + ' \u00b7 ' + (r.session_label || '(no label)') }));
      sum.appendChild(el('span', { text: r.extraction_detail || '' }));

      leftPre.textContent = resp.text || '(no response text captured)';
      rightList.innerHTML = '';
      var sources = current.sources || [];
      if (!sources.length) {
        rightList.appendChild(el('div', {
          style: 'color:#8b8b99;padding:6px',
          text: 'No sources extracted. Status: ' + r.extraction_status + '. Check that the source panel was open and the response had rendered.'
        }));
      }
      sources.forEach(function (s) {
        var line1 = el('div', { 'class': 'ass-line1' }, [
          el('span', { text: '[' + s.rank + ']' }),
          el('span', { text: s.domain || s.hostname || '' }),
          el('span', { 'class': 'ass-tag ' + (s.cited_in_answer ? 'ass-cited' : 'ass-panel'),
            text: s.cited_in_answer ? 'cited #' + s.citation_order : 'panel only' }),
          s.marker_labels ? el('span', { 'class': 'ass-tag', text: 'markers ' + s.marker_labels }) : null,
          el('span', { 'class': 'ass-tag', text: s.extraction_method || 'anchor' }),
          s.url_is_inferred ? el('span', { 'class': 'ass-tag ass-infer', text: 'URL inferred' }) : null,
          el('span', { 'class': 'ass-tag', text: 'panel #' + (s.panel_rank || '-') })
        ].filter(Boolean));
        var item = el('div', { 'class': 'ass-item' }, [
          line1,
          el('div', { 'class': 'ass-title', text: s.title || '(no title)' }),
          el('div', { 'class': 'ass-url', text: s.url || '' }),
          s.description ? el('div', { 'class': 'ass-desc', text: s.description }) : null
        ].filter(Boolean));
        rightList.appendChild(item);
      });

      note.textContent = [
        'Run: ' + (r.run_id || '') + '  |  page: ' + (r.page_title || ''),
        'Search evidence: ' + (r.search_evidence || 'none') + '  |  answer selector: ' + (r.answer_selector || ''),
        'Checks: markers=' + (r.markers_in_answer || 0) +
        ', unresolved=' + ((r.markers_unresolved || '').trim() || 'none') +
        ', panel-only sources=' + sources.filter(function (s) { return !s.cited_in_answer; }).length +
        ', inferred URLs=' + sources.filter(function (s) { return s.url_is_inferred; }).length
      ].join('\n');
    }

    selector.addEventListener('change', function () {
      var chosen = session.runs.filter(function (r) { return r.run.run_id === selector.value; })[0];
      if (chosen) { current = chosen; renderRun(); }
    });

    var panes = el('div', { 'class': 'ass-panes' }, [
      el('div', { 'class': 'ass-left' }, [
        el('div', { 'class': 'ass-pane-title', text: 'Raw response \u2014 verbatim as displayed' }),
        leftPre
      ]),
      el('div', { 'class': 'ass-right' }, [
        el('div', { 'class': 'ass-pane-title', text: 'Extracted sources \u2014 check against the raw text' }),
        rightList
      ])
    ]);

    card.appendChild(head);
    card.appendChild(sum);
    card.appendChild(panes);
    card.appendChild(note);
    card.appendChild(foot);
    overlay.appendChild(card);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
    renderRun();
  }

  /* ------------------------------------------------------------- public API */

  window.aiSourceScraper = {
    scan: runScan,
    get buffer() { return AISC.flattenRuns(session.runs); },
    get runs() { return session.runs; },
    get last() { return lastRun; },
    csv: function () {
      var text = AISC.toCSV(session.runs);
      AISC.download('ai-sources_' + PLATFORM + '_' + AISC.stamp() + '.csv', text, 'text/csv');
      return text;
    },
    json: function () {
      var text = AISC.toJSON(session.runs);
      AISC.download('ai-sources_' + PLATFORM + '_' + AISC.stamp() + '.json', text, 'application/json');
      return text;
    },
    report: function (i) {
      var r = (i == null) ? (lastRun || session.runs[session.runs.length - 1]) : session.runs[i];
      return r ? AISC.toReport(r) : '';
    },
    openVerification: function () { openVerification(lastRun || session.runs[session.runs.length - 1] || null); },
    clear: function () { session.clear(); lastRun = null; lastError = ''; render(); },
    setLabel: function (s) { sessionLabel = s; var i = document.getElementById('ass-label'); if (i) i.value = s; }
  };

  if (document.body) buildUI();
  else window.addEventListener('DOMContentLoaded', buildUI);
})();

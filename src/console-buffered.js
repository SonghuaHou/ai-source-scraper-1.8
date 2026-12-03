/* =========================================================================
   AI Source Scraper — console BUFFERED adapter (v1.8)
   Pasted once into DevTools; every scan appends to a persistent session.
   ========================================================================= */

(function () {
  'use strict';

  var platform = AISC.detectPlatform(location.hostname);
  var session = AISC.createSession();
  var lastRun = null;

  function metaOf(input, note) {
    if (input && typeof input === 'object') return AISC.normalizeMeta(input);
    return AISC.normalizeMeta({ session_label: String(input == null ? '' : input), note: String(note == null ? '' : note) });
  }

  async function scan(input, note) {
    var meta = metaOf(input, note);
    var runIndex = session.nextIndex();
    console.log('%cScanning \u2014 ' + platform + (meta.session_label ? ' \u00b7 ' + meta.session_label : '') +
      ' \u00b7 run #' + runIndex, 'font-weight:bold;color:#5b8def');
    var run = await AISC.scan({
      meta: meta,
      runIndex: runIndex,
      onProgress: function (n) { if (n % 5 === 0 || n < 6) console.log('  collected', n); }
    });
    session.add(run);
    lastRun = run;
    var r = run.run;
    console.log('  ' + r.extraction_status + ' \u2014 ' + run.sources.length + ' sources, ' +
      r.answer_citation_count + ' cited, ' + r.answer_chars + ' answer chars' +
      (r.markers_unresolved ? ', unresolved markers: ' + r.markers_unresolved : ''));
    if (r.extraction_status !== 'ok') console.warn('  ' + r.extraction_detail);
    status();
    window.__aiSources = AISC.flattenRuns(session.runs);
    return run;
  }

  function status() {
    var s = AISC.summarise(session.runs);
    console.log('%cBuffer: ' + s.captures + ' runs \u00b7 ' + s.total + ' sources \u00b7 ' +
      s.uniqueDomains + ' domains', 'font-weight:bold');
    console.log('  statuses: ' + Object.keys(s.statuses).map(function (k) { return k + '=' + s.statuses[k]; }).join(', '));
    return s;
  }

  function csv() {
    var text = AISC.toCSV(session.runs);
    AISC.download('ai-sources_' + platform + '_' + AISC.stamp() + '.csv', text, 'text/csv');
    return text;
  }

  function json() {
    var text = AISC.toJSON(session.runs);
    AISC.download('ai-sources_' + platform + '_' + AISC.stamp() + '.json', text, 'application/json');
    return text;
  }

  function report(i) {
    var run = i == null ? (lastRun || session.runs[session.runs.length - 1]) : session.runs[i];
    return run ? AISC.toReport(run) : '';
  }

  function reportFile(i) {
    var text = report(i);
    if (!text) { console.warn('No run captured yet.'); return ''; }
    var run = i == null ? (lastRun || session.runs[session.runs.length - 1]) : session.runs[i];
    AISC.download('verification_' + run.run.platform + '_' + run.run.run_id + '.txt', text, 'text/plain;charset=utf-8');
    return text;
  }

  function clear() {
    session.clear();
    window.__aiSources = [];
    lastRun = null;
    console.log('Buffer cleared \u2014 run counter reset to 0.');
  }

  var api = function (input, note) { return scan(input, note); };
  api.scan = scan;
  api.status = status;
  api.csv = csv;
  api.json = json;
  api.report = report;
  api.reportFile = reportFile;
  api.clear = clear;
  api.runs = function () { return session.runs; };
  api.rows = function () { return AISC.flattenRuns(session.runs); };
  Object.defineProperty(api, 'buffer', { get: function () { return AISC.flattenRuns(session.runs); } });
  Object.defineProperty(api, 'last', { get: function () { return lastRun; } });
  Object.defineProperty(api, 'runIndex', { get: function () { return session.runIndex; } });

  window.grab = api;
  window.aiSourceScraper = api;
  window.ass = api;

  console.log('%cAI Source Scraper ' + AISC.version + ' \u2014 buffered console build ready (' + platform + ')',
    'font-weight:bold;color:#5b8def');
  if (session.runs.length) console.log('Restored ' + session.runs.length + ' runs from a previous session. aiSourceScraper.clear() to start fresh.');
  console.log("Scan:      aiSourceScraper('topic_promptid_threadstate')   e.g. ('medium_p0_warm')");
  console.log("Metadata:  aiSourceScraper.scan({session_label:'medium_m1_warm', prompt_id:'m1', prompt_framing:'program'})");
  console.log("Files:     aiSourceScraper.csv()  aiSourceScraper.json()  aiSourceScraper.reportFile()");
  console.log("Reset:     aiSourceScraper.clear()      Status: aiSourceScraper.status()");
})();

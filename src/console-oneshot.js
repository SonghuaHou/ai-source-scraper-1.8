/* =========================================================================
   AI Source Scraper — console ONE-SHOT adapter (v1.8)
   Paste into DevTools with the answer + source panel open: scans once and
   downloads CSV, JSON and a verification report for that run.
   ========================================================================= */

(function () {
  'use strict';

  var platform = AISC.detectPlatform(location.hostname);
  var session = AISC.createSession({ storageKey: '__aiSourceScraper_oneshot' });

  async function scanOnce(metaInput) {
    var meta = AISC.normalizeMeta(metaInput || {});
    var runIndex = session.nextIndex();
    console.log('%cScanning \u2014 ' + platform + ' (one-shot)', 'font-weight:bold;color:#5b8def');
    var run = await AISC.scan({
      meta: meta,
      runIndex: runIndex,
      onProgress: function (n) { if (n % 5 === 0 || n < 6) console.log('  collected', n); }
    });
    session.add(run);
    var r = run.run;
    console.log('  ' + r.extraction_status + ' \u2014 ' + run.sources.length + ' sources, ' +
      r.answer_citation_count + ' cited, ' + r.answer_chars + ' answer chars');
    if (r.extraction_status !== 'ok') console.warn('  ' + r.extraction_detail);
    AISC.download('ai-sources_' + platform + '_' + AISC.stamp() + '.csv', AISC.toCSV([run]), 'text/csv');
    AISC.download('ai-sources_' + platform + '_' + AISC.stamp() + '.json', AISC.toJSON([run]), 'application/json');
    AISC.download('verification_' + platform + '_' + r.run_id + '.txt', AISC.toReport(run), 'text/plain;charset=utf-8');
    console.log('%cReports downloaded. console.log(aiSourceScraper.report()) to read it here.', 'color:#5b8def');
    window.__aiSources = run.sources;
    return run;
  }

  var api = {
    scan: scanOnce,
    report: function () { var r = session.runs[session.runs.length - 1]; return r ? AISC.toReport(r) : ''; },
    csv: function () { var text = AISC.toCSV(session.runs); AISC.download('ai-sources_' + platform + '_' + AISC.stamp() + '.csv', text, 'text/csv'); return text; },
    json: function () { var text = AISC.toJSON(session.runs); AISC.download('ai-sources_' + platform + '_' + AISC.stamp() + '.json', text, 'application/json'); return text; },
    clear: function () { session.clear(); }
  };
  window.aiSourceScraper = api;
  window.grab = api;

  scanOnce({ session_label: '' });
})();

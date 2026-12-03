/* AI Source Scraper v1.8.0 — console BUFFERED build (paste once, scan many, download once)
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

/* Console buffered build — GENERATED FILE. Edit src/ and run `npm run build`; changes here are overwritten. */
(function () {
  'use strict';

/* =========================================================================
   AI Source Scraper — core engine (v1.8)
   Shared by the userscript, the console builds and the test suite.

   Design notes
   ------------
   - Platforms are described in a registry (PLATFORMS) instead of hard-coded
     selectors, so a new platform is one object.
   - Everything is structure/heuristic based: source cards are found by
     "repeating link rows + scrollable container", citations by marker
     elements plus external anchors inside the answer. This survives
     redesigns better than exact class names, and the registry gives each
     platform its known anchors (e.g. DeepSeek's .ds-markdown-cite) as a
     fast path.
   - A run is the unit of analysis: run metadata + full response text +
     sources, with an explicit extraction_status.
   ========================================================================= */

var AISC = (function () {
  'use strict';

  var VERSION = '1.8.0';

  /* ---------------------------------------------------------------- config */

  // Tight deny list: real citations to these parent domains are kept, only
  // their own UI / account / asset subdomains are dropped.
  var DENY_HOSTS = [
    'claude.ai', 'gemini.google.com', 'chatgpt.com', 'chat.openai.com',
    'chat.deepseek.com', 'cdn.deepseek.com', 'static.deepseek.com',
    'accounts.google.com', 'myaccount.google.com', 'policies.google.com',
    'support.google.com', 'help.openai.com', 'support.anthropic.com',
    'auth.openai.com', 'cdn.oaistatic.com', 'files.oaiusercontent.com',
    'www.gstatic.com'
  ];

  // Tracking parameters stripped from clean_url (and used for de-duplication).
  var TRACKING_PARAMS = ['fbclid', 'gclid', 'gbraid', 'wbraid', 'msclkid', 'dclid',
    'yclid', 'mc_cid', 'mc_eid', 'igshid', '_hsenc', '_hsmi', 'vero_id',
    'oly_anon_id', 'oly_enc_id'];

  var PLATFORMS = {
    deepseek: {
      id: 'deepseek',
      label: 'DeepSeek',
      hosts: ['chat.deepseek.com'],
      // Answer content. `.ds-markdown` is reused inside the thinking panel,
      // so anything inside `.ds-think-content` is excluded.
      answers: ['.ds-markdown'],
      answerExclude: ['.ds-think-content', '[class*="think-content"]', '[class*="thinking"]'],
      messages: ['.ds-message'],
      marks: ['.ds-markdown-cite', '[class*="markdown-cite"]', '[class*="citation"]'],
      evidence: [
        /(?:Read|Searched|Browsed|Found|Checked)\s+\d+\s+(?:web\s+pages|pages|sources|websites|results)/i,
        /已?阅读\s*\d*\s*个?网页/,
        /搜索到\s*\d*\s*个?网页/,
        /(?:Search|Web\s+Search)\s*(?:Results|结果)/i
      ],
      panelHints: ['search results', 'search result', '搜索结果', '网页', '来源'],
      internalHosts: ['chat.deepseek.com', 'cdn.deepseek.com']
    },

    claude: {
      id: 'claude',
      label: 'Claude',
      hosts: ['claude.ai'],
      answers: ['.font-claude-message', '[data-testid="assistant-message"]',
        '[data-testid*="assistant-message"]', '[data-testid*="assistant"]'],
      answerExclude: [],
      messages: ['[data-testid="chat-message"]', '.group'],
      marks: ['[class*="citation"]', '[data-testid*="citation"]'],
      evidence: [/\bSources\b/i, /Searched the web/i, /Web search/i],
      panelHints: ['sources'],
      internalHosts: ['claude.ai']
    },

    chatgpt: {
      id: 'chatgpt',
      label: 'ChatGPT',
      hosts: ['chatgpt.com', 'chat.openai.com'],
      answers: ['[data-message-author-role="assistant"]', '[data-testid*="assistant"]'],
      answerExclude: [],
      messages: ['[data-testid^="conversation-turn"]', 'article'],
      marks: ['[class*="citation"]', '[data-testid*="citation"]'],
      evidence: [/\bSources\b/i, /Searched\s+\d+\s+sites/i, /Searching the web/i, /Web search/i],
      panelHints: ['sources'],
      internalHosts: ['chatgpt.com', 'chat.openai.com']
    },

    gemini: {
      id: 'gemini',
      label: 'Gemini',
      hosts: ['gemini.google.com'],
      answers: ['message-content .markdown', 'message-content', '.model-response-text'],
      answerExclude: ['[class*="thoughts"]', '[class*="thinking"]'],
      messages: ['model-response', 'message-content'],
      marks: ['[class*="citation"]', 'source-footnote', '[class*="source-footnote"]'],
      evidence: [/\bSources\b/i, /Search/i],
      panelHints: ['sources'],
      internalHosts: ['gemini.google.com']
    }
  };

  // Used on hosts without a dedicated entry (keeps the tool usable elsewhere).
  var GENERIC = {
    id: 'unknown',
    label: 'Unknown',
    hosts: [],
    answers: ['[data-message-author-role="assistant"]', '.markdown-body', 'main'],
    answerExclude: [],
    messages: [],
    marks: ['[class*="citation"]'],
    evidence: [/\bSources\b/i, /Web search/i],
    panelHints: ['sources'],
    internalHosts: []
  };

  var RUN_FIELDS = [
    'schema', 'run_id', 'run_index', 'capture_timestamp', 'capture_date', 'capture_time_local',
    'platform', 'platform_label', 'page_url', 'page_title', 'session_label', 'topic',
    'prompt_id', 'prompt_framing', 'capture_mode', 'prompt_condition', 'thread_state',
    'search_condition', 'extraction_status', 'extraction_detail', 'answer_captured',
    'answer_selector', 'answer_chars', 'sources_count', 'answer_citation_count', 'markers_in_answer',
    'markers_unresolved', 'search_evidence', 'note', 'user_agent'
  ];

  var SOURCE_FIELDS = [
    'rank', 'panel_rank', 'citation_order', 'cited_in_answer', 'marker_labels',
    'source_origin', 'extraction_method', 'url', 'url_is_inferred', 'clean_url',
    'hostname', 'domain', 'title', 'description', 'favicon'
  ];

  /* ----------------------------------------------------------------- utils */

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function localStamp(d) {
    var off = -d.getTimezoneOffset();
    var sign = off >= 0 ? '+' : '-';
    var ah = pad2(Math.floor(Math.abs(off) / 60)), am = pad2(Math.abs(off) % 60);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()) +
      ' UTC' + sign + ah + ':' + am;
  }

  function resolveUrl(href, base) {
    try { return new URL(href, base || 'https://example.invalid').href; }
    catch (e) { return ''; }
  }

  function normalizeHost(h) { return String(h || '').replace(/^www\./, '').toLowerCase(); }

  var SECOND_LEVEL_TLDS = ['co.uk', 'ac.uk', 'gov.uk', 'org.uk', 'com.au', 'co.jp',
    'com.br', 'co.nz', 'co.za', 'com.sg', 'com.hk', 'co.kr', 'com.mx', 'co.in'];

  function registrableDomain(host) {
    host = normalizeHost(host);
    var p = host.split('.');
    if (p.length <= 2) return host;
    return SECOND_LEVEL_TLDS.indexOf(p.slice(-2).join('.')) >= 0
      ? p.slice(-3).join('.') : p.slice(-2).join('.');
  }

  function stripTracking(u) {
    Array.from(u.searchParams.keys()).forEach(function (k) {
      if (/^utm_/i.test(k) || TRACKING_PARAMS.indexOf(k.toLowerCase()) >= 0) u.searchParams.delete(k);
    });
    return u;
  }

  function cleanUrl(url) {
    try { return stripTracking(new URL(url)).href; } catch (e) { return url; }
  }

  function keyOf(url) {
    try {
      var u = stripTracking(new URL(url));
      u.hash = '';
      return u.href;
    } catch (e) { return String(url || ''); }
  }

  function isDeniedHost(host) {
    host = normalizeHost(host);
    return DENY_HOSTS.some(function (d) { return host === d || host.endsWith('.' + d); });
  }

  function isExternalUrl(url, cfg) {
    var u;
    try { u = new URL(url); } catch (e) { return false; }
    if (!/^http:$/.test(u.protocol) && !/^https:$/.test(u.protocol)) return false;
    if (isDeniedHost(u.hostname)) return false;
    var internals = (cfg && cfg.internalHosts) || [];
    var h = normalizeHost(u.hostname);
    return !internals.some(function (d) { return h === d || h.endsWith('.' + d); });
  }

  function looksHost(line) {
    return /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i.test(line) && line.indexOf(' ') < 0;
  }

  function truncate(s, n) {
    s = String(s == null ? '' : s);
    return s.length > n ? s.slice(0, n - 1) + '\u2026' : s;
  }

  /* ------------------------------------------------------- visible text */

  // Block-aware text extraction. Works in real browsers and in jsdom where
  // `innerText` is not implemented, and gives stable line breaks for the
  // "raw answer" pane.
  var BLOCK_TAGS = /^(ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|DD|DIV|DL|DT|FIELDSET|FIGCAPTION|FIGURE|FOOTER|FORM|H[1-6]|HEADER|HR|LI|MAIN|NAV|OL|P|PRE|SECTION|TABLE|TBODY|TD|TFOOT|TH|THEAD|TR|UL)$/;

  function textOf(el, win) {
    if (!el) return '';
    var out = [];
    function walk(n) {
      if (n.nodeType === 3) { out.push(n.nodeValue); return; }
      if (n.nodeType !== 1) return;
      var tag = n.tagName;
      if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|SVG|CANVAS)$/.test(tag)) return;
      var st = null;
      try { st = win && win.getComputedStyle ? win.getComputedStyle(n) : null; } catch (e) { st = null; }
      if (st && (st.display === 'none' || st.visibility === 'hidden')) return;
      if (tag === 'BR') { out.push('\n'); return; }
      var block = BLOCK_TAGS.test(tag);
      if (block) out.push('\n');
      for (var i = 0; i < n.childNodes.length; i++) walk(n.childNodes[i]);
      if (block) out.push('\n');
    }
    walk(el);
    return out.join('')
      .replace(/\u00a0/g, ' ')
      .replace(/[ \t\r\f\v]+/g, ' ')
      .split('\n')
      .map(function (l) { return l.trim(); })
      .filter(function (l) { return l.length > 0; })
      .join('\n');
  }

  /* ------------------------------------------------------- DOM structure */

  // Nearest ancestor that looks like one repeating source row.
  function rowOf(a, doc) {
    var node = a;
    for (var d = 0; d < 8 && node.parentElement && node.parentElement !== doc.body; d++) {
      var p = node.parentElement;
      var sib = Array.prototype.filter.call(p.children, function (c) {
        return c.querySelector && c.querySelector('a[href^="http"]');
      }).length;
      if (sib >= 3) return node;
      node = p;
    }
    return a.closest('li,article') || a.parentElement || a;
  }

  function scrollerOf(el, win) {
    var n = el;
    while (n && n !== n.ownerDocument.body) {
      var s;
      try { s = win.getComputedStyle(n); } catch (e) { s = null; }
      if (s && /(auto|scroll|overlay)/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 4) return n;
      n = n.parentElement;
    }
    return n && n.ownerDocument.scrollingElement || n && n.ownerDocument.documentElement;
  }

  function findAnswerRoot(doc, cfg) {
    var excludes = cfg.answerExclude || [];
    for (var i = 0; i < cfg.answers.length; i++) {
      var nodes;
      try { nodes = Array.prototype.slice.call(doc.querySelectorAll(cfg.answers[i])); } catch (e) { nodes = []; }
      nodes = nodes.filter(function (n) {
        return !excludes.some(function (x) { try { return !!n.closest(x); } catch (e) { return false; } });
      });
      if (nodes.length) return { root: nodes[nodes.length - 1], selector: cfg.answers[i] };
    }
    // Generic fallbacks, still last answer on the page.
    var generic = ['[data-message-author-role="assistant"]', '.markdown-body', 'main'];
    for (var j = 0; j < generic.length; j++) {
      var ns = Array.prototype.slice.call(doc.querySelectorAll(generic[j]));
      if (ns.length) return { root: ns[ns.length - 1], selector: generic[j] + ' (fallback)' };
    }
    return { root: null, selector: '' };
  }

  function messageScope(answerRoot, cfg) {
    if (!answerRoot) return null;
    for (var i = 0; i < (cfg.messages || []).length; i++) {
      try {
        var m = answerRoot.closest(cfg.messages[i]);
        if (m) return m;
      } catch (e) { /* ignore */ }
    }
    return answerRoot.parentElement || answerRoot;
  }

  function findContainers(doc, win) {
    var cfg = null;
    var anchors = Array.prototype.slice.call(doc.querySelectorAll('a[href^="http"]'));
    var counts = new Map();
    anchors.forEach(function (a) {
      var list = rowOf(a, doc).parentElement;
      if (!list) return;
      counts.set(list, (counts.get(list) || 0) + 1);
    });
    var containers = new Set();
    counts.forEach(function (count, list) {
      if (count >= 2) containers.add(scrollerOf(list, win));
    });
    Array.prototype.forEach.call(doc.querySelectorAll('*'), function (n) {
      var s;
      try { s = win.getComputedStyle(n); } catch (e) { s = null; }
      if (s && /(auto|scroll|overlay)/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 40 &&
        n.querySelector('a[href^="http"]')) containers.add(n);
    });
    if (!containers.size) {
      containers.add(scrollerOf(doc.querySelector('main') || doc.body, win));
    }
    return Array.from(containers);
  }

  /* ------------------------------------------------------------ harvesting */

  function newSource(o) {
    return Object.assign({
      rank: '', panel_rank: '', citation_order: '', cited_in_answer: 0, marker_labels: '',
      source_origin: 'panel', extraction_method: 'anchor',
      url: '', url_is_inferred: 0, clean_url: '', hostname: '', domain: '',
      title: '', description: '', favicon: '', panel_seq: ''
    }, o || {});
  }

  function richness(r) {
    return (r.title || '').length + (r.description || '').length * 2;
  }

  function unionOrigin(a, b) {
    var s = new Set(String(a || '').split('+').concat(String(b || '').split('+')));
    return ['answer', 'panel'].filter(function (x) { return s.has(x); }).join('+') || 'panel';
  }

  function addSource(map, rec, ctx) {
    var k = keyOf(rec.clean_url || rec.url);
    var prev = map.get(k);
    // Panel display order is recorded on first sight, in DOM order. An answer
    // citation can be seen before the panel card of the same URL, so this has
    // to be handled on merge as well.
    if (ctx && rec.source_origin.indexOf('panel') >= 0) {
      var seq;
      if (prev && prev.panel_seq !== '' && prev.panel_seq != null) seq = prev.panel_seq;
      else if (rec.panel_seq !== '' && rec.panel_seq != null) seq = rec.panel_seq;
      else seq = ctx.panelSeq++;
      rec.panel_seq = seq;
      if (prev && (prev.panel_seq === '' || prev.panel_seq == null)) prev.panel_seq = seq;
    }
    if (!prev) { map.set(k, rec); return; }
    var better = richness(rec) > richness(prev) ? rec : prev;
    var merged = Object.assign({}, better);
    merged.source_origin = unionOrigin(prev.source_origin, rec.source_origin);
    merged.panel_rank = prev.panel_rank || rec.panel_rank || '';
    merged.favicon = prev.favicon || rec.favicon || '';
    merged.marker_labels = prev.marker_labels || rec.marker_labels || '';
    merged.panel_seq = (prev.panel_seq == null || prev.panel_seq === '')
      ? rec.panel_seq : Math.min(prev.panel_seq, rec.panel_seq == null || rec.panel_seq === '' ? prev.panel_seq : rec.panel_seq);
    // Prefer a real anchor URL over an inferred one.
    if ((prev.url_is_inferred || 0) !== (rec.url_is_inferred || 0)) {
      var real = prev.url_is_inferred ? rec : prev;
      merged.url = real.url;
      merged.url_is_inferred = 0;
      merged.hostname = real.hostname;
      merged.domain = real.domain;
      merged.clean_url = real.clean_url;
    }
    if (prev.extraction_method === 'anchor' || rec.extraction_method === 'anchor') merged.extraction_method = 'anchor';
    map.set(k, merged);
  }

  function faviconOf(card) {
    var img = card && card.querySelector && card.querySelector('img');
    var src = img ? (img.getAttribute('src') || img.src || '') : '';
    return /^(https?:|data:image)/.test(src) ? src : '';
  }

  // Clean a card's visible lines into {title, description, url...}.
  function parseCardLines(lines, base, win) {
    lines = lines.filter(function (l) {
      return l && !/^\+\d+$/.test(l) && !/^\d{1,3}[.)]$/.test(l) && !/^[\u2022\u00b7\u2013\u2014|_\-]+$/.test(l);
    });
    var hostIdx = -1, url = '', host = '', inferred = 0;
    for (var i = 0; i < lines.length; i++) {
      var got = extractUrlFromLine(lines[i], base);
      if (got) { hostIdx = i; url = got.url; host = got.host; inferred = got.inferred ? 1 : 0; break; }
    }
    if (!url && !lines.length) return null;
    var rest = lines.filter(function (_, i) { return i !== hostIdx; });
    var title = '';
    for (var j = 0; j < rest.length; j++) {
      if (rest[j].length >= 4 && !looksHost(rest[j])) { title = rest[j]; break; }
    }
    var descCandidates = rest.filter(function (l) { return l !== title && l.length >= 4; });
    descCandidates.sort(function (a, b) { return b.length - a.length; });
    var description = descCandidates[0] || '';
    if (!title) title = description;
    return {
      url: url,
      hostname: host || (url ? normalizeHost(new URL(url).hostname) : ''),
      inferred: inferred,
      title: truncate(title, 300),
      description: truncate(description === title ? '' : description, 800)
    };
  }

  function extractUrlFromLine(line, base) {
    var m = String(line || '').match(/https?:\/\/[^\s"'<>]+/i);
    if (m) {
      var raw = m[0].replace(/[),.;\]]+$/, '');
      var u;
      try { u = new URL(raw); } catch (e) { return null; }
      return { url: u.href, host: normalizeHost(u.hostname), inferred: false };
    }
    // "example.com" or "example.com › path" style labels.
    var cleaned = String(line || '').replace(/^[^\w]*/, '').trim();
    var first = cleaned.split(/\s|\u203a/)[0];
    first = first.replace(/\/.*$/, '');
    if (looksHost(first)) return { url: 'https://' + first, host: normalizeHost(first), inferred: true };
    return null;
  }

  function cardRecord(card, a, ctx) {
    var win = ctx.win;
    var url = resolveUrl(a.getAttribute('href'), ctx.base);
    if (!url || !isExternalUrl(url, ctx.cfg)) return null;
    var hostname = normalizeHost(new URL(url).hostname);
    var text = textOf(card, win);
    var parsed = parseCardLines(text.split('\n'), ctx.base, win) || {};
    return newSource({
      url: url,
      url_is_inferred: 0,
      clean_url: cleanUrl(url),
      hostname: hostname,
      domain: registrableDomain(hostname),
      title: parsed.title || '',
      description: parsed.description || '',
      favicon: faviconOf(card),
      source_origin: (ctx.answerRoot && ctx.answerRoot.contains(a)) ? 'answer' : 'panel',
      extraction_method: 'anchor'
    });
  }

  function answerAnchorRecord(a, ctx) {
    var url = resolveUrl(a.getAttribute('href'), ctx.base);
    if (!url || !isExternalUrl(url, ctx.cfg)) return null;
    var txt = textOf(a, ctx.win);
    if (/^[\[\(]?\s*\d{1,3}\s*[\]\)]?\.?$/.test(txt)) return null;        // numeric = a citation mark
    var hostname = normalizeHost(new URL(url).hostname);
    var label = txt.replace(/\s+/g, ' ').trim();
    return newSource({
      url: url,
      clean_url: cleanUrl(url),
      hostname: hostname,
      domain: registrableDomain(hostname),
      title: label.length >= 3 && label.length <= 300 ? label : '',
      description: '',
      favicon: '',
      source_origin: 'answer',
      extraction_method: 'anchor'
    });
  }

  function harvestInto(map, root, ctx) {
    if (!root) return;
    var anchors = Array.prototype.slice.call(root.querySelectorAll('a[href]'));
    anchors.forEach(function (a) {
      if (!a.getAttribute('href') || a.getAttribute('href').charAt(0) === '#') return;
      if (a.closest('nav,header,footer,[role="navigation"]')) return;
      var url = resolveUrl(a.getAttribute('href'), ctx.base);
      if (!url || !isExternalUrl(url, ctx.cfg)) return;
      var numericInAnswer = ctx.answerRoot && ctx.answerRoot.contains(a) &&
        /^[\[\(]?\s*\d{1,3}\s*[\]\)]?\.?$/.test(textOf(a, ctx.win));
      if (numericInAnswer) return;      // captured as a citation marker instead
      var rec = (ctx.answerRoot && ctx.answerRoot.contains(a))
        ? answerAnchorRecord(a, ctx)
        : cardRecord(rowOf(a, ctx.doc), a, ctx);
      if (rec) addSource(map, rec, ctx);
    });
  }

  // Fallback for panels whose cards are not <a> elements (div + click handler).
  function collectTextCards(root, win, ctx) {
    var candidates = [];
    var nodes = Array.prototype.slice.call(root.querySelectorAll('div,li,article,section'));
    nodes.forEach(function (el) {
      // Anchors already produce rows; but if every anchor in the card is an
      // internal UI link (e.g. DeepSeek redirects), fall back to its text.
      var anchors = Array.prototype.slice.call(el.querySelectorAll('a[href]'));
      var hasExternal = anchors.some(function (a) {
        var u = resolveUrl(a.getAttribute('href'), ctx && ctx.base);
        return u && isExternalUrl(u, ctx && ctx.cfg);
      });
      if (hasExternal) return;
      if (el.children.length > 12) return;
      var t = textOf(el, win);
      if (t.length < 24 || t.length > 900) return;
      var lines = t.split('\n').filter(Boolean);
      if (lines.length < 2 || lines.length > 8) return;
      if (!lines.some(function (l) { return !!extractUrlFromLine(l, ''); })) return;
      if (!lines.some(function (l) { return l.length >= 16; })) return;
      candidates.push(el);
    });
    // Keep the deepest candidate in each branch.
    var keep = candidates.filter(function (el) {
      return !candidates.some(function (o) { return o !== el && el.contains(o); });
    });
    var groups = new Map();
    keep.forEach(function (el) {
      var p = el.parentElement;
      if (!p) return;
      var arr = groups.get(p) || [];
      arr.push(el);
      groups.set(p, arr);
    });
    var out = [];
    groups.forEach(function (arr) { if (arr.length >= 2) out.push.apply(out, arr); });
    return out.slice(0, 80);
  }

  function addTextFallback(map, ctx) {
    var panelCount = 0;
    map.forEach(function (r) { if (r.source_origin.indexOf('panel') >= 0) panelCount++; });
    if (panelCount) return;                        // anchors already worked
    var roots = findContainers(ctx.doc, ctx.win);
    if (!roots.length) roots = [ctx.doc.body];
    roots.forEach(function (root) {
      var cards = collectTextCards(root, ctx.win, ctx);
      cards.forEach(function (card) {
        var parsed = parseCardLines(textOf(card, ctx.win).split('\n'), ctx.base, ctx.win);
        if (!parsed || !parsed.url) return;
        if (!isExternalUrl(parsed.url, ctx.cfg)) return;
        addSource(map, newSource({
          url: parsed.url,
          url_is_inferred: parsed.inferred,
          clean_url: cleanUrl(parsed.url),
          hostname: parsed.hostname,
          domain: registrableDomain(parsed.hostname),
          title: parsed.title,
          description: parsed.description,
          favicon: faviconOf(card),
          source_origin: 'panel',
          extraction_method: 'text_fallback'
        }), ctx);
      });
    });
  }

  /* ------------------------------------------------------------ citations */

  function collectMarkers(answerRoot, ctx) {
    if (!answerRoot) return [];
    var nodes = [];
    (ctx.cfg.marks || []).forEach(function (sel) {
      try {
        Array.prototype.forEach.call(answerRoot.querySelectorAll(sel), function (n) { nodes.push(n); });
      } catch (e) { /* invalid selector on this page */ }
    });
    // The same node can come back from several selectors: de-duplicate first.
    var uniqueNodes = [];
    nodes.forEach(function (n) { if (uniqueNodes.indexOf(n) < 0) uniqueNodes.push(n); });
    nodes = uniqueNodes.sort(function (a, b) {
      return (a.compareDocumentPosition(b) & 4) ? -1 : 1;
    });
    // Drop nested duplicates (e.g. a mark inside another mark).
    nodes = nodes.filter(function (n, i, arr) {
      return !arr.some(function (o) { return o !== n && o.contains(n); });
    });

    var entries = [];
    nodes.forEach(function (n) {
      var txt = textOf(n, ctx.win).trim();
      var num = null;
      var m = txt.match(/^[\[\(]?\s*(\d{1,3})\s*[\]\)]?\.?$/);
      if (m) num = parseInt(m[1], 10);
      var anchor = (n.tagName === 'A' && n.hasAttribute('href')) ? n : n.closest('a[href]');
      var url = anchor ? resolveUrl(anchor.getAttribute('href'), ctx.base) : '';
      if (url && !isExternalUrl(url, ctx.cfg)) url = '';
      var label = num != null ? String(num) : truncate(txt || (url ? normalizeHost(new URL(url).hostname) : ''), 60);
      entries.push({ node: n, num: num, url: url, label: label, key: url ? keyOf(url) : '' });
    });

    // Inline anchors in the answer that were not caught as markers (e.g.
    // Claude/ChatGPT inline source chips, or plain links). A purely numeric
    // anchor is a citation mark even when its class name is unknown.
    Array.prototype.forEach.call(answerRoot.querySelectorAll('a[href]'), function (a) {
      if (!a.getAttribute('href')) return;
      if (nodes.some(function (n) { return n === a || a.contains(n) || n.contains(a); })) return;
      var url = resolveUrl(a.getAttribute('href'), ctx.base);
      if (!url || !isExternalUrl(url, ctx.cfg)) return;
      var txt = textOf(a, ctx.win).trim();
      var nm = txt.match(/^[\[\(]?\s*(\d{1,3})\s*[\]\)]?\.?$/);
      if (nm) {
        entries.push({ node: a, num: parseInt(nm[1], 10), url: url, label: nm[1], key: keyOf(url) });
        return;
      }
      entries.push({ node: a, num: null, url: url, label: truncate(txt || normalizeHost(new URL(url).hostname), 60), key: keyOf(url) });
    });

    entries.sort(function (a, b) {
      if (a.node === b.node) return 0;
      return (a.node.compareDocumentPosition(b.node) & 4) ? -1 : 1;
    });
    return entries.map(function (e) {
      return { num: e.num, url: e.url, key: e.key, label: e.label };
    });
  }

  // Assign citation order, cited flags and marker labels to sources.
  function assignCitations(sources, markers) {
    var byKey = new Map();
    var order = 0;
    var pendingNumeric = [];

    markers.forEach(function (m) {
      if (m.key) {
        if (!byKey.has(m.key)) { order += 1; byKey.set(m.key, order); }
        m.order = byKey.get(m.key);
      } else if (m.num != null) {
        pendingNumeric.push(m);
      }
    });

    // Numeric-only markers (DeepSeek in some layouts) resolve against the
    // panel's display order: marker N -> the Nth visible card.
    pendingNumeric.forEach(function (m) {
      var target = sources.filter(function (s) { return s.panel_rank === m.num; })[0];
      if (!target) { m.unresolved = true; return; }
      var k = keyOf(target.clean_url || target.url);
      if (!byKey.has(k)) { order += 1; byKey.set(k, order); }
      m.key = k;
      m.order = byKey.get(k);
    });

    sources.forEach(function (s) {
      var k = keyOf(s.clean_url || s.url);
      if (byKey.has(k)) {
        s.cited_in_answer = 1;
        s.citation_order = byKey.get(k);
      }
    });

    var labels = new Map();   // key -> [labels]
    markers.forEach(function (m) {
      if (!m.key) return;
      var arr = labels.get(m.key) || [];
      if (m.label && arr.indexOf(m.label) < 0) arr.push(m.label);
      labels.set(m.key, arr);
    });
    sources.forEach(function (s) {
      var k = keyOf(s.clean_url || s.url);
      if (labels.has(k)) s.marker_labels = labels.get(k).join(',');
    });

    var unresolved = markers.filter(function (m) {
      if (!m.key) return m.num != null;
      return !sources.some(function (s) { return keyOf(s.clean_url || s.url) === m.key; });
    });

    return {
      markerCount: markers.length,
      numericMarkerCount: markers.filter(function (m) { return m.num != null; }).length,
      unresolved: unresolved
    };
  }

  /* ----------------------------------------------------------- status / run */

  function detectEvidence(doc, ctx, answerRoot, panelRoots) {
    var scopes = [];
    var scope = messageScope(answerRoot, ctx.cfg);
    if (scope) scopes.push(scope);
    if (panelRoots && panelRoots.length) scopes.push(panelRoots[0]);
    var found = '';
    scopes.forEach(function (s) {
      if (found) return;
      var text = textOf(s, ctx.win).slice(0, 1200);
      var re = null;
      ctx.cfg.evidence.some(function (r) { if (r.test(text)) { re = r; return true; } return false; });
      if (!re) return;
      // Record the matched phrase (not the whole panel) for the run metadata.
      var lines = text.split('\n');
      var hit = lines.filter(function (l) { return re.test(l); })[0] || '';
      found = truncate(hit || String(re), 120);
    });
    return found;
  }

  function deriveThreadState(promptCondition) {
    if (promptCondition === 'follow_up') return 'warm';
    if (promptCondition === 'isolated' || promptCondition === 'initial') return 'cold';
    return '';
  }

  function parseLabel(label, platform) {
    var parts = String(label || '').split('_').filter(Boolean);
    var prompt_id = '', thread_state = '', rest = [];
    var platforms = Object.keys(PLATFORMS);
    parts.forEach(function (p, i) {
      var low = p.toLowerCase();
      if (!prompt_id && /^(p0|m\d+)$/.test(low)) prompt_id = low;
      else if (!thread_state && /^(cold|warm)$/.test(low)) thread_state = low;
      else if (/^\d{8}$/.test(p)) { /* date token, captured separately */ }
      else if (i === 0 && platforms.indexOf(low) >= 0) { /* platform token */ }
      else rest.push(p);
    });
    return { topic: rest.join('_'), prompt_id: prompt_id, thread_state: thread_state };
  }

  function normalizeMeta(input) {
    input = input || {};
    var label = String(input.session_label || input.file_id || input.label || '');
    var parsed = parseLabel(label);
    var condition = input.prompt_condition || 'initial';
    return {
      session_label: label,
      topic: input.topic || parsed.topic || '',
      prompt_id: String(input.prompt_id || parsed.prompt_id || ''),
      thread_state: input.thread_state || parsed.thread_state || deriveThreadState(condition),
      prompt_framing: input.prompt_framing || input.framing || '',
      capture_mode: input.capture_mode || input.mode || 'longitudinal',
      prompt_condition: condition,
      search_condition: input.search_condition || input.search || 'ai_search',
      note: String(input.note || input.notes || '')
    };
  }

  function statusFor(ctx, answerRoot, sources, markersInfo, evidence) {
    if (ctx.error) return { status: 'extraction_failed', detail: 'scan error: ' + truncate(ctx.error.message || ctx.error, 160) };
    if (!answerRoot) return { status: 'extraction_failed', detail: 'no assistant answer found on the page' };
    if (sources.length) {
      var cited = sources.filter(function (s) { return s.cited_in_answer; }).length;
      var panelOnly = sources.length - cited;
      var panelCount = sources.filter(function (s) { return s.source_origin.indexOf('panel') >= 0; }).length;
      return {
        status: 'ok',
        detail: sources.length + ' sources (' + cited + ' cited in answer, ' + panelOnly +
          ' panel-only)' + (panelCount ? '' : '; no source panel detected') +
          (markersInfo.unresolved.length
            ? '; ' + markersInfo.unresolved.length + ' citation marker(s) unresolved' : '')
      };
    }
    if (evidence) return { status: 'no_visible_sources', detail: 'search ran (' + evidence + ') but no source panel/citations were visible' };
    return { status: 'search_unavailable', detail: 'no search evidence found \u2014 web search may be off, unavailable, or this answer did not search' };
  }

  function sanitizeHtml(root) {
    if (!root) return '';
    var clone;
    try { clone = root.cloneNode(true); } catch (e) { return ''; }
    Array.prototype.forEach.call(clone.querySelectorAll('script,style,button,svg,canvas,input,textarea,select,noscript,iframe'), function (n) {
      if (n.parentNode) n.parentNode.removeChild(n);
    });
    Array.prototype.forEach.call(clone.querySelectorAll('*'), function (n) {
      Array.prototype.slice.call(n.attributes || []).forEach(function (attr) {
        if (/^on/i.test(attr.name)) n.removeAttribute(attr.name);
      });
    });
    var html = clone.outerHTML || '';
    return html.length > 400000 ? html.slice(0, 400000) + '\n<!-- truncated -->' : html;
  }

  function finalize(ctx, map, markers, answerRoot, selector, meta) {
    var sources = Array.from(map.values());

    // Assign panel display order (1 = first card encountered in the panel).
    // This matters because numeric citation markers (DeepSeek) point at the
    // Nth visible card, not at the Nth row of any merged list.
    var panelSources = sources.filter(function (s) { return s.source_origin.indexOf('panel') >= 0; });
    panelSources.sort(function (a, b) {
      var as = (a.panel_seq === '' || a.panel_seq == null) ? Infinity : a.panel_seq;
      var bs = (b.panel_seq === '' || b.panel_seq == null) ? Infinity : b.panel_seq;
      return as - bs;
    });
    panelSources.forEach(function (s, i) { s.panel_rank = i + 1; });
    sources.forEach(function (s) { delete s.panel_seq; });

    // Any citation URL with no panel record still becomes a source row (full
    // citation capture even when the side panel is closed).
    markers.forEach(function (m) {
      if (!m.key) return;
      var exists = sources.some(function (s) { return keyOf(s.clean_url || s.url) === m.key; });
      if (exists) return;
      var host = normalizeHost(new URL(m.url).hostname);
      sources.push(newSource({
        url: m.url,
        clean_url: cleanUrl(m.url),
        hostname: host,
        domain: registrableDomain(host),
        title: m.num == null ? m.label : '',
        description: '',
        source_origin: 'answer',
        extraction_method: 'citation_mark'
      }));
    });

    var info = assignCitations(sources, markers);

    // Cited sources first (by citation order), then panel-only by panel order.
    sources.sort(function (a, b) {
      var ac = a.cited_in_answer ? a.citation_order : Infinity;
      var bc = b.cited_in_answer ? b.citation_order : Infinity;
      if (ac !== bc) return ac - bc;
      var ap = a.panel_rank || Infinity, bp = b.panel_rank || Infinity;
      if (ap !== bp) return ap - bp;
      return 0;
    });
    sources.forEach(function (s, i) { s.rank = i + 1; });

    var panelRoots = findContainers(ctx.doc, ctx.win);
    var evidence = detectEvidence(ctx.doc, ctx, answerRoot, panelRoots);
    var st = statusFor(ctx, answerRoot, sources, info, evidence);

    var now = ctx.now || new Date();
    var text = answerRoot ? textOf(answerRoot, ctx.win) : '';
    var html = sanitizeHtml(answerRoot, ctx.win);

    var run = {
      schema: 'ai-source-scraper/v2',
      run_id: ctx.runId || ('cap_' + now.getTime().toString(36) + '-' + Math.random().toString(36).slice(2, 6)),
      run_index: ctx.runIndex == null ? '' : ctx.runIndex,
      platform: ctx.cfg.id,
      platform_label: ctx.cfg.label,
      capture_timestamp: now.toISOString(),
      capture_date: pad2(now.getFullYear()) + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate()),
      capture_time_local: localStamp(now),
      page_url: ctx.base,
      page_title: (ctx.doc.title || '').trim(),
      session_label: meta.session_label,
      topic: meta.topic,
      prompt_id: meta.prompt_id,
      prompt_framing: meta.prompt_framing,
      capture_mode: meta.capture_mode,
      prompt_condition: meta.prompt_condition,
      thread_state: meta.thread_state,
      search_condition: meta.search_condition,
      extraction_status: st.status,
      extraction_detail: st.detail,
      answer_selector: selector || '',
      answer_captured: answerRoot ? 1 : 0,
      answer_chars: text.length,
      sources_count: sources.length,
      answer_citation_count: sources.filter(function (s) { return s.cited_in_answer; }).length,
      markers_in_answer: info.markerCount,
      markers_unresolved: info.unresolved.map(function (m) { return m.label || ('#' + m.num); }).join('; '),
      search_evidence: evidence,
      note: meta.note,
      user_agent: (ctx.win && ctx.win.navigator && ctx.win.navigator.userAgent) || ''
    };

    return {
      run: run,
      response: {
        text: text,
        html: html,
        char_count: text.length,
        html_char_count: html.length,
        captured_at: now.toISOString(),
        citation_markers: markers.map(function (m) {
          return { label: m.label, number: m.num == null ? null : m.num, url: m.url || '', order: m.order || '' };
        })
      },
      sources: sources
    };
  }

  /* --------------------------------------------------------------- scanning */

  function makeCtx(doc, win, cfg, base, meta, extra) {
    return Object.assign({
      doc: doc, win: win, cfg: cfg, base: base, meta: meta,
      answerRoot: null, now: new Date(), runIndex: '', runId: '',
      panelSeq: 0, error: null
    }, extra || {});
  }

  async function autoScroll(sc, ctx, map, onProgress) {
    var saved = null;
    try { saved = sc.scrollTop; sc.scrollTop = 0; } catch (e) { /* not scrollable */ }
    await sleep(120);
    var last = map.size, stable = 0;
    for (var i = 0; i < 400; i++) {
      harvestInto(map, sc, ctx);
      if (map.size !== last) { last = map.size; if (onProgress) onProgress(map.size); }
      var atBottom = sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 4;
      try { sc.scrollTop = sc.scrollTop + Math.max(120, Math.floor(sc.clientHeight * 0.8)); } catch (e) { break; }
      await sleep(170);
      if (atBottom) { stable++; if (stable >= 4) break; } else stable = 0;
    }
    harvestInto(map, sc, ctx);
    try { if (saved != null) sc.scrollTop = saved; } catch (e) { /* ignore */ }
  }

  // Extract from an already-rendered DOM (no scrolling). Used by scan() after
  // scrolling and directly by the test suite.
  function extractFrom(root, opts) {
    opts = opts || {};
    var doc = root.nodeType === 9 ? root : (root.ownerDocument || root);
    var win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
    var base = opts.baseUrl || (doc.location && doc.location.href) || '';
    var host = '';
    try { host = new URL(base).hostname; } catch (e) { host = (doc.location && doc.location.hostname) || ''; }
    var platformId = opts.platform || detectPlatform(host);
    var cfg = PLATFORMS[platformId] || GENERIC;
    var meta = normalizeMeta(opts.meta || opts);
    var a = opts.answerRoot ? { root: opts.answerRoot, selector: 'provided' } : findAnswerRoot(doc, cfg);
    var ctx = makeCtx(doc, win, cfg, base, meta, {
      answerRoot: a.root,
      now: opts.now || new Date(),
      runId: opts.runId || '',
      runIndex: opts.runIndex
    });
    var map = new Map();
    try {
      harvestInto(map, doc, ctx);
      addTextFallback(map, ctx);
    } catch (e) { ctx.error = e; }
    var markers = [];
    try { markers = collectMarkers(a.root, ctx); } catch (e) { ctx.error = ctx.error || e; }
    return finalize(ctx, map, markers, a.root, a.selector, meta);
  }

  function detectPlatform(hostname) {
    hostname = normalizeHost(hostname);
    var found = 'unknown';
    Object.keys(PLATFORMS).forEach(function (id) {
      if (found !== 'unknown') return;
      var hosts = PLATFORMS[id].hosts;
      if (hosts.some(function (h) { return hostname === h || hostname.endsWith('.' + h); })) found = id;
    });
    return found;
  }

  // Live scan on the current page: scroll panels to force lazy rendering,
  // harvest on every tick (works with virtualised lists), then finalise.
  async function scan(opts) {
    opts = opts || {};
    var doc = document, win = window;
    var platformId = detectPlatform(location.hostname);
    var cfg = PLATFORMS[platformId] || GENERIC;
    var meta = normalizeMeta(opts.meta || opts);
    var started = new Date();
    var runId = opts.runId || ('cap_' + started.getTime().toString(36) + '-' + Math.random().toString(36).slice(2, 6));
    var runIndex = opts.runIndex == null ? '' : opts.runIndex;
    var a = findAnswerRoot(doc, cfg);
    var ctx = makeCtx(doc, win, cfg, location.href, meta, {
      answerRoot: a.root, now: started, runId: runId, runIndex: runIndex
    });
    var map = new Map();
    if (opts.onProgress) opts.onProgress(0);
    try {
      var containers = findContainers(doc, win);
      for (var i = 0; i < containers.length; i++) {
        await autoScroll(containers[i], ctx, map, opts.onProgress);
      }
      harvestInto(map, doc, ctx);
      addTextFallback(map, ctx);
    } catch (e) { ctx.error = e; }
    var markers = [];
    try { markers = collectMarkers(a.root, ctx); } catch (e) { ctx.error = ctx.error || e; }
    return finalize(ctx, map, markers, a.root, a.selector, meta);
  }

  /* ---------------------------------------------------------------- session */

  function createSession(options) {
    options = options || {};
    var storageKey = options.storageKey || '__aiSourceScraper_v2';
    var store = options.storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    var state = { runs: [], runIndex: 0 };
    try {
      var raw = store && store.getItem(storageKey);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.runs)) state = { runs: parsed.runs, runIndex: parsed.runIndex || 0 };
      }
    } catch (e) { state = { runs: [], runIndex: 0 }; }

    function persist() {
      if (!store) return;
      try {
        var slim = state.runs.map(function (r) {
          var copy = JSON.parse(JSON.stringify(r));
          if (copy.response) {
            copy.response.html = (copy.response.html || '').slice(0, 20000);
            copy.response.text = (copy.response.text || '').slice(0, 200000);
          }
          return copy;
        });
        store.setItem(storageKey, JSON.stringify({ runs: slim, runIndex: state.runIndex }));
      } catch (e) {
        // Quota exceeded or storage disabled: keep the session in memory and
        // tell the researcher, so a reload is not mistaken for a reset.
        try { console.warn('AI Source Scraper: session could not be saved to localStorage (' +
          (e && e.message || e) + '). Export before reloading.'); } catch (e2) { /* ignore */ }
      }
    }

    return {
      get runs() { return state.runs; },
      get runIndex() { return state.runIndex; },
      nextIndex: function () { state.runIndex += 1; return state.runIndex; },
      add: function (run) {
        if (!run || !run.run) return;
        if (run.run.run_index === '' || run.run.run_index == null) {
          state.runIndex += 1;
          run.run.run_index = state.runIndex;
        }
        state.runs.push(run);
        persist();
        return run;
      },
      rows: function () { return flattenRuns(state.runs); },
      clear: function () { state.runs = []; state.runIndex = 0; persist(); },
      storageKey: storageKey
    };
  }

  /* ------------------------------------------------------------- serializers */

  function flattenRuns(runs) {
    var rows = [];
    (runs || []).forEach(function (r) {
      if (!r || !r.run) { rows.push(r); return; }   // already a flat row
      if (!r.sources || !r.sources.length) {
        var empty = {};
        SOURCE_FIELDS.forEach(function (f) { empty[f] = ''; });
        rows.push(Object.assign({}, r.run, empty));
        return;
      }
      r.sources.forEach(function (s) {
        rows.push(Object.assign({}, r.run, s));
      });
    });
    return rows;
  }

  function csvCell(v) {
    return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  }

  function toCSV(runs) {
    var rows = flattenRuns(runs);
    if (!rows.length) return '';
    var cols = RUN_FIELDS.concat(SOURCE_FIELDS);
    // Preserve any extra columns found on rows.
    rows.forEach(function (r) {
      Object.keys(r).forEach(function (k) { if (cols.indexOf(k) < 0) cols.push(k); });
    });
    return [cols.join(',')].concat(rows.map(function (r) {
      return cols.map(function (c) { return csvCell(r[c]); }).join(',');
    })).join('\n');
  }

  function toJSON(runs) {
    var list = runs || [];
    var normalized = list.map(function (r) {
      return (r && r.run) ? r : { run: { run_id: '', platform: 'unknown' }, response: {}, sources: [r] };
    });
    return JSON.stringify({
      schema: 'ai-source-scraper/v2',
      generator: 'AI Source Scraper ' + VERSION,
      exported_at: new Date().toISOString(),
      run_count: normalized.length,
      runs: normalized
    }, null, 2);
  }

  function runHeader(r) {
    var run = r.run || {};
    return [
      'run_id: ' + (run.run_id || ''),
      'platform: ' + (run.platform || '') + (run.run_index ? '  |  run #' + run.run_index : ''),
      'captured: ' + (run.capture_timestamp || '') + '  (' + (run.capture_time_local || '') + ')',
      'page: ' + (run.page_title || '') + '  \u2014  ' + (run.page_url || ''),
      'label: ' + (run.session_label || '') + '  |  prompt_id: ' + (run.prompt_id || '') +
        '  |  framing: ' + (run.prompt_framing || '') + '  |  search: ' + (run.search_condition || ''),
      'status: ' + (run.extraction_status || '') + ' \u2014 ' + (run.extraction_detail || ''),
      'search evidence: ' + (run.search_evidence || 'none')
    ].join('\n');
  }

  function toReport(run) {
    if (!run || !run.run) return '';
    var r = run.run;
    var lines = [];
    lines.push('============================================================');
    lines.push('AI SOURCE SCRAPER \u2014 VERIFICATION REPORT');
    lines.push('============================================================');
    lines.push(runHeader(run));
    lines.push('');
    lines.push('------------------------------------------------------------');
    lines.push('RAW RESPONSE \u2014 verbatim text as displayed (' + (r.answer_chars || 0) + ' chars)');
    lines.push('------------------------------------------------------------');
    lines.push((run.response && run.response.text) || '(no response text captured)');
    lines.push('');
    lines.push('------------------------------------------------------------');
    lines.push('EXTRACTED SOURCES \u2014 ' + (run.sources || []).length + ' rows');
    lines.push('------------------------------------------------------------');
    (run.sources || []).forEach(function (s) {
      var flags = [];
      if (s.cited_in_answer) flags.push('cited #' + s.citation_order);
      else flags.push('panel only');
      if (s.cited_in_answer && s.marker_labels) flags.push('markers ' + s.marker_labels);
      flags.push(s.extraction_method || 'anchor');
      if (s.url_is_inferred) flags.push('URL inferred');
      lines.push('[' + s.rank + '] ' + (s.domain || s.hostname || '') + '   |   ' + flags.join('  |  '));
      lines.push('     ' + (s.title || '(no title)'));
      lines.push('     ' + (s.url || ''));
      if (s.description) lines.push('     ' + truncate(s.description, 300));
      lines.push('');
    });
    lines.push('------------------------------------------------------------');
    lines.push('CHECKS \u2014 manual verification');
    lines.push('------------------------------------------------------------');
    lines.push('markers in answer: ' + (r.markers_in_answer || 0));
    lines.push('markers unresolved: ' + ((r.markers_unresolved || '').trim() || 'none'));
    lines.push('sources cited in answer: ' + (r.answer_citation_count || 0));
    lines.push('sources panel-only (never cited in the answer): ' +
      ((run.sources || []).filter(function (s) { return !s.cited_in_answer; }).length));
    lines.push('sources with inferred URLs: ' +
      ((run.sources || []).filter(function (s) { return s.url_is_inferred; }).length) + ' (check manually)');
    lines.push('extraction status: ' + (r.extraction_status || '') + ' \u2014 ' + (r.extraction_detail || ''));
    return lines.join('\n');
  }

  function summarise(runs) {
    runs = runs || [];
    var domains = {};
    var total = 0, captures = runs.length, statuses = {};
    runs.forEach(function (r) {
      var run = r.run || r;
      statuses[run.extraction_status || ''] = (statuses[run.extraction_status || ''] || 0) + 1;
      (r.sources || []).forEach(function (s) {
        total++;
        if (s.domain) domains[s.domain] = (domains[s.domain] || 0) + 1;
      });
    });
    var top = Object.keys(domains).map(function (d) { return [d, domains[d]]; })
      .sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6);
    return { total: total, uniqueDomains: Object.keys(domains).length, captures: captures, statuses: statuses, top: top };
  }

  /* -------------------------------------------------------------- downloads */

  function stamp() { return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19); }

  function download(name, content, mime) {
    try {
      var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return true;
    } catch (e) {
      try {
        navigator.clipboard.writeText(content);
        alert('Download blocked by the page. Data copied to clipboard \u2014 paste into a file.');
      } catch (e2) { /* ignore */ }
      return false;
    }
  }

  return {
    version: VERSION,
    platforms: PLATFORMS,
    denyHosts: DENY_HOSTS,
    detectPlatform: detectPlatform,
    extractFrom: extractFrom,
    scan: scan,
    findContainers: findContainers,
    createSession: createSession,
    parseLabel: parseLabel,
    deriveThreadState: deriveThreadState,
    normalizeMeta: normalizeMeta,
    toCSV: toCSV,
    toJSON: toJSON,
    toReport: toReport,
    flattenRuns: flattenRuns,
    summarise: summarise,
    download: download,
    stamp: stamp,
    cleanUrl: cleanUrl,
    keyOf: keyOf,
    textOf: textOf,
    __util: {
      registrableDomain: registrableDomain,
      isExternalUrl: isExternalUrl,
      parseCardLines: parseCardLines,
      collectMarkers: collectMarkers,
      statusFor: statusFor,
      RUN_FIELDS: RUN_FIELDS,
      SOURCE_FIELDS: SOURCE_FIELDS
    }
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = AISC;
if (typeof window !== 'undefined') window.AISC = AISC;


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

})();

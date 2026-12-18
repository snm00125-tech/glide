// ==UserScript==
// @name         Glide
// @namespace    https://github.com/snm00125-tech/glide
// @version      1.1.6.20261218.2130
// @description  유튜브 광고를 처음부터 걷어내는 개인용 광고 차단기 (아이폰 시험판)
// @match        https://m.youtube.com/*
// @match        https://www.youtube.com/*
// @run-at       document-start
// @unwrap
// @grant        none
// @noframes
// @updateURL    https://raw.githubusercontent.com/snm00125-tech/glide/main/ios/glide-ios.meta.js
// @downloadURL  https://raw.githubusercontent.com/snm00125-tech/glide/main/ios/glide-ios.user.js
// ==/UserScript==
// 아이폰 0단계 진단 (docs/ios-design.md 6장). 유튜브·Glide 코어보다 먼저 돌며 다음을 기록하고, 화면 왼쪽 아래 'G' 버튼으로 보여 줌·복사:
//  1) 스크립트가 유튜브 스크립트보다 먼저 들어왔는지  2) 유튜브가 아이폰에서 쓰는 재생 방식(ManagedMediaSource/MSE/HLS)
//  3) 잠글 때 일어나는 일(보임 상태·멈춤 순서, 누가 pause 를 불렀는지)  4) 자동 다시 재생 시도 결과  5) 광고 제거 로그 수·페이지 오류
// 기록은 localStorage 'glide:probe' (최근 500줄). 사용자에게 결과를 받으면 이 파일은 설정 안 숨은 메뉴로 옮기거나 뺌.
(function () {
  'use strict';
  var W = window, D = document;
  if (W.top !== W) return;
  var KEY = 'glide:probe', MAX = 500, t0 = Date.now();
  var P;
  try { P = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { P = null; }
  if (!P || !Array.isArray(P.ev)) P = { ev: [], runs: [] };
  var resumeOn = localStorage.getItem(KEY + ':resume') !== '0';

  // 코어가 document.hidden 을 '보이는 중'으로 바꾸기 전에 진짜 값을 읽는 함수를 잡아 둠
  var hidGet = (Object.getOwnPropertyDescriptor(Document.prototype, 'hidden') || {}).get;
  function hidden() { try { return hidGet ? !!hidGet.call(D) : null; } catch (e) { return null; } }

  var run = {
    at: new Date().toISOString(), url: location.href, ua: navigator.userAgent,
    ready: D.readyState, scripts: D.scripts ? D.scripts.length : -1, ytcfg: typeof W.ytcfg !== 'undefined', html: !!D.documentElement,
    mse: typeof W.MediaSource === 'function', mms: typeof W.ManagedMediaSource === 'function', mediaSession: !!navigator.mediaSession,
    tt: !!W.trustedTypes, pip: !!(W.HTMLVideoElement && HTMLVideoElement.prototype.webkitSetPresentationMode),
    play: '', data: 0, skip: 0, errors: 0
  };
  P.runs.push(run);
  if (P.runs.length > 8) P.runs.splice(0, P.runs.length - 8);

  var dirty = false;
  function save() { dirty = false; try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* 가득 참 */ } }
  function ev(kind, detail) {
    P.ev.push([Date.now(), hidden() ? 1 : 0, kind, detail == null ? '' : String(detail).slice(0, 300)]);
    if (P.ev.length > MAX) P.ev.splice(0, P.ev.length - MAX);
    if (!dirty) { dirty = true; setTimeout(save, 1500); }
  }
  ev('start', location.pathname + ' scripts=' + run.scripts + ' ytcfg=' + run.ytcfg + ' ready=' + run.ready);

  // 재생 방식: MediaSource 를 주소로 바꿀 때 어떤 종류인지
  try {
    var cou = URL.createObjectURL;
    URL.createObjectURL = function (o) {
      try {
        var k = W.ManagedMediaSource && o instanceof W.ManagedMediaSource ? 'ManagedMediaSource' : W.MediaSource && o instanceof W.MediaSource ? 'MediaSource' : '';
        if (k && run.play.indexOf(k) < 0) { run.play += (run.play ? ',' : '') + k; ev('media-source', k); }
      } catch (e) { /* ignore */ }
      return cou.apply(this, arguments);
    };
  } catch (e) { /* ignore */ }

  // 누가 pause() 를 불렀는지 (스택 맨 위 몇 줄). 부르지 않았는데 pause 이벤트만 오면 = 웹 엔진(시스템)이 멈춘 것
  var lastPauseCall = 0;
  try {
    var mp = HTMLMediaElement.prototype.pause;
    HTMLMediaElement.prototype.pause = function () {
      lastPauseCall = Date.now();
      var s = (new Error().stack || '').split('\n').slice(1, 4).map(function (x) { return x.replace(/https?:\/\/[^ )]+\/([^/ )]+)/g, '$1').trim(); }).join(' < ');
      ev('pause()', s);
      return mp.apply(this, arguments);
    };
  } catch (e) { /* ignore */ }

  var hiddenAt = 0;
  ['visibilitychange', 'pagehide', 'pageshow', 'freeze', 'resume', 'blur', 'focus'].forEach(function (t) {
    W.addEventListener(t, function () {
      if (t === 'visibilitychange') hiddenAt = hidden() ? Date.now() : 0;
      ev(t, t === 'visibilitychange' ? (hidden() ? 'hidden' : 'visible') : '');
      if (t === 'visibilitychange' || t === 'pagehide') save();
    }, true);
  });

  function vinfo(v) { return 't=' + (v.currentTime || 0).toFixed(1) + (v.paused ? ' paused' : '') + (v.muted ? ' muted' : ''); }
  ['play', 'playing', 'pause', 'waiting', 'ended', 'stalled', 'emptied', 'loadstart', 'error'].forEach(function (t) {
    D.addEventListener(t, function (e) {
      var v = e.target;
      if (!v || v.tagName !== 'VIDEO' && v.tagName !== 'AUDIO') return;
      var extra = '';
      if (t === 'loadstart') {
        var src = v.currentSrc || v.src || '';
        extra = ' src=' + (src.indexOf('blob:') === 0 ? 'blob' : src.slice(0, 80));
        if (src && src.indexOf('blob:') !== 0 && run.play.indexOf('file') < 0) run.play += (run.play ? ',' : '') + (/m3u8/.test(src) ? 'HLS' : 'file');
      }
      if (t === 'error' && v.error) extra = ' code=' + v.error.code + ' ' + (v.error.message || '');
      if (t === 'pause') extra = (Date.now() - lastPauseCall < 50 ? ' (스크립트)' : ' (시스템)');
      ev('v:' + t, vinfo(v) + extra);
      // 자동 다시 재생 시험(설계 4장 3번): 숨은 직후(2초 안) 시스템이 멈추면 바로 play()
      if (t === 'pause' && resumeOn && hidden() && hiddenAt && Date.now() - hiddenAt < 2000 && Date.now() - lastPauseCall > 50) {
        setTimeout(function () {
          var r;
          try { r = v.play(); } catch (err) { ev('resume', '실패 ' + err.name); return; }
          if (r && r.then) r.then(function () { ev('resume', '성공'); }, function (err) { ev('resume', '거절 ' + err.name); });
          setTimeout(function () { ev('resume-3s', v.paused ? '멈춤' : '재생 중'); save(); }, 3000);
        }, 250);
      }
    }, true);
  });

  W.addEventListener('error', function (e) { run.errors++; ev('page-error', (e.message || '') + ' @' + String(e.filename || '').split('/').pop() + ':' + e.lineno); }, true);

  // host-web.js 가 넘겨 주는 Glide 로그·메시지
  var msgCount = {};
  W[Symbol.for('glide.probe')] = {
    ev: ev,
    log: function (d) {
      if (!d) return;
      if (d.area === 'data' && /광고 데이터 제거/.test(d.msg)) run.data++;
      if (d.area === 'skip') run.skip++;
      if (d.level === 'warn' || d.level === 'error' || d.area === 'data' || d.area === 'skip' || d.area === 'bg' || d.area === 'core') ev('log:' + d.level + ':' + d.area, d.msg);
    },
    msg: function (type) { msgCount[type] = (msgCount[type] || 0) + 1; }
  };

  // ---------- 화면 ----------
  function fmtT(ms) { var d = new Date(ms); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2) + '.' + String(d.getMilliseconds()).padStart(3, '0').slice(0, 1); }
  function report() {
    var r = run, L = [];
    L.push('Glide 아이폰 진단 ' + new Date().toLocaleString());
    L.push('기기: ' + r.ua);
    L.push('주소: ' + location.href);
    L.push('시작 시점: 문서 상태 ' + r.ready + ', 그때 있던 스크립트 ' + r.scripts + '개, ytcfg ' + (r.ytcfg ? '있음(늦음)' : '없음(먼저 들어옴)'));
    L.push('코어: ' + (W[Symbol.for('glide.api')] ? '실행됨 ' + (W[Symbol.for('glide.api')].version || '') : '없음'));
    L.push('재생 방식: ' + (r.play || '아직 영상 없음') + ' · MediaSource ' + r.mse + ' · ManagedMediaSource ' + r.mms + ' · mediaSession ' + r.mediaSession + ' · PiP ' + r.pip + ' · TrustedTypes ' + r.tt);
    L.push('광고 데이터 제거 ' + r.data + '회 · 광고 재생 처리 로그 ' + r.skip + '회 · 페이지 오류 ' + r.errors + '회');
    L.push('자동 다시 재생 시험: ' + (resumeOn ? '켬' : '끔'));
    L.push('메시지: ' + Object.keys(msgCount).map(function (k) { return k + ' ' + msgCount[k]; }).join(', '));
    L.push('이전 실행: ' + P.runs.slice(0, -1).map(function (x) { return x.at.slice(11, 19) + ' ' + x.scripts + '/' + (x.ytcfg ? 'late' : 'early') + '/' + (x.play || '-') + '/data' + x.data; }).join(' | '));
    L.push('--- 기록 (시각 [숨김=H] 종류 내용) ---');
    P.ev.slice(-300).forEach(function (e) { L.push(fmtT(e[0]) + ' ' + (e[1] ? 'H' : '-') + ' ' + e[2] + ' ' + e[3]); });
    return L.join('\n');
  }
  function btn(text, fn) {
    var b = D.createElement('button');
    b.textContent = text;
    b.style.cssText = 'all:unset;box-sizing:border-box;padding:10px 14px;border-radius:18px;background:#2b2b33;color:#fff;font:600 14px -apple-system,system-ui,sans-serif;pointer-events:auto';
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(b); }, true);
    return b;
  }
  var panel = null;
  function openPanel() {
    if (panel) { panel.remove(); panel = null; return; }
    save();
    panel = D.createElement('div');
    panel.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:72vh;z-index:2147483647;background:#111;color:#eee;display:flex;flex-direction:column;border-radius:16px 16px 0 0;box-shadow:0 -4px 24px rgba(0,0,0,.5);padding:12px 12px calc(12px + env(safe-area-inset-bottom))';
    var bar = D.createElement('div');
    bar.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px';
    var pre = D.createElement('pre');
    pre.style.cssText = 'flex:1;overflow:auto;margin:0;font:11px/1.45 ui-monospace,Menlo,monospace;white-space:pre-wrap;word-break:break-all;-webkit-user-select:text;user-select:text';
    pre.textContent = report();
    bar.appendChild(btn('복사', function (b) {
      var text = report();
      var done = function (ok) { b.textContent = ok ? '복사됨' : '길게 눌러 직접 복사'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallback(text)); });
      else done(fallback(text));
    }));
    bar.appendChild(btn('새로 보기', function () { pre.textContent = report(); }));
    bar.appendChild(btn('기록 지우기', function () { P.ev = []; P.runs = [run]; save(); pre.textContent = report(); }));
    bar.appendChild(btn('자동 다시 재생 ' + (resumeOn ? '끄기' : '켜기'), function (b) {
      resumeOn = !resumeOn; localStorage.setItem(KEY + ':resume', resumeOn ? '1' : '0');
      b.textContent = '자동 다시 재생 ' + (resumeOn ? '끄기' : '켜기'); pre.textContent = report();
    }));
    bar.appendChild(btn('닫기', function () { panel.remove(); panel = null; }));
    panel.appendChild(bar); panel.appendChild(pre);
    D.documentElement.appendChild(panel);
  }
  function fallback(text) {
    try {
      var ta = D.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      D.documentElement.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      var ok = D.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  }
  function addPill() {
    if (D.getElementById('glide-probe-pill') || !D.documentElement) return;
    var b = btn('G', openPanel);
    b.id = 'glide-probe-pill';
    b.setAttribute('aria-label', 'Glide 진단');
    b.style.cssText += ';position:fixed;left:8px;bottom:calc(env(safe-area-inset-bottom) + 64px);z-index:2147483646;width:36px;height:36px;padding:0;border-radius:50%;text-align:center;line-height:36px;background:#EE2B2B;opacity:.85';
    D.documentElement.appendChild(b);
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', addPill); else addPill();
  setInterval(addPill, 3000); // 유튜브가 문서를 다시 그려도
})();

;
// 아이폰 웹 호스트 (docs/ios-design.md 3장): 안드로이드 앱(Kotlin)이 하던 일 중 페이지 안에서 할 수 있는 것을 맡음.
// 코어는 platform 'android' 로 돌고 window.glideNative 로 주고받음 → 여기서 그 glideNative 를 만듦.
//  지금 맡는 것: 부팅 데이터(설정·필터), 로그(진단 화면), 재생 상태 → 잠금화면(navigator.mediaSession), 잠금화면 버튼 → 코어 명령,
//  협찬 구간 조회(sponsor.ajay.app), 채널 배속 기억. 나머지 메시지는 세기만 함(진단 화면 '메시지').
// 아래 filters 자리는 tools/ios.mjs 가 core/filters.json 내용으로 바꿈.
(function () {
  'use strict';
  var W = window;
  if (W.top !== W) return;
  var probe = W[Symbol.for('glide.probe')] || null;
  function pev(k, d) { if (probe) probe.ev(k, d); }

  var SKEY = 'glide:ios:settings';
  var DEF = { enabled: true, prune: true, network: true, skip: true, cosmetic: true, background: true, debug: true, quality: 'auto', host: 'web' };
  var stored = {};
  try { stored = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch (e) { stored = {}; }
  var settings = Object.assign({}, DEF, stored, { host: 'web' });
  function saveSettings() { try { localStorage.setItem(SKEY, JSON.stringify(settings)); } catch (e) { /* ignore */ } }

  W.__GLIDE_BOOT__ = { platform: 'android', settings: settings, filters: {"schema":1,"version":"2026.12.18.4","minCore":4,"updateUrl":"https://raw.githubusercontent.com/snm00125-tech/glide/main/core/filters.json","note":"topicPacks: 보기 싫은 주제 묶음 (words 는 제목·채널 이름에 들어 있으면 걸림, 앞에 ^ 를 붙이면 낱말 첫머리에서만(검정치마의 정치 X), except 가 들어 있으면 그 묶음은 안 걸림). 유튜브 구조가 바뀌면 이 파일만 고치고 version을 올리세요. 필드 설명은 CLAUDE.md '설정 파일 필드' 참고.","prune":{"urlPatterns":["/youtubei/v1/player","/youtubei/v1/get_watch","/youtubei/v1/next","/youtubei/v1/browse","/youtubei/v1/search","/youtubei/v1/reel/","/youtubei/v1/guide","/youtubei/v1/navigation/resolve_url"],"roots":["","playerResponse","response.playerResponse","endpoint.watchEndpoint.unserializedPrefetchData.playerResponse"],"keys":["adPlacements","adSlots","playerAds","auxiliaryUi.messageRenderers.bkaEnforcementMessageViewModel","auxiliaryUi.messageRenderers.enforcementMessageViewModel"],"globals":["ytInitialPlayerResponse","ytInitialData","ytInitialReelWatchSequenceResponse"],"removeItems":["adSlotRenderer","richItemRenderer.content.adSlotRenderer","richSectionRenderer.content.statementBannerRenderer","richSectionRenderer.content.brandVideoShelfRenderer","displayAdRenderer","promotedSparklesWebRenderer","promotedSparklesTextSearchRenderer","promotedVideoRenderer","compactPromotedVideoRenderer","searchPyvRenderer","inFeedAdLayoutRenderer","bannerPromoRenderer","statementBannerRenderer","brandVideoSingletonRenderer","brandVideoShelfRenderer","actionCompanionAdRenderer","playerLegacyDesktopWatchAdsRenderer","command.reelWatchEndpoint.adClientParams.isAd","engagementPanelSectionListRenderer.targetId=engagement-panel-ads"],"suspectKeyPattern":"^(ad[A-Z]\\w*|ads|\\w*Ads?([A-Z]\\w*)?)$","ignoreSuspect":["adSafetyReason","adBreakHeartbeatParams"]},"timers":{"note":"광고 차단 사용자에게 거는 재생 지연 타이머를 줄임. match는 콜백 코드의 일부, min~max는 지연(ms). uBO quick-fixes의 nano-stb 규칙과 같은 방식","boost":[{"match":"[native code]","min":17000,"max":17000,"factor":0.001}],"recordMinMs":2000},"frameGuard":{"note":"유튜브가 새 iframe에서 원본 fetch를 꺼내 가로채기를 피하는 것을 막음 (uBO trusted-prevent-dom-bypass)","props":["fetch","Request"]},"diag":{"slowStartMs":2500,"stallMs":4000},"player":{"selector":".html5-video-player","adClasses":["ad-showing"],"adUiSelectors":[".ytp-ad-player-overlay",".ytp-ad-player-overlay-layout",".ytp-ad-player-overlay-instream-info",".ytp-ad-text",".ytp-ad-preview-container",".ytp-ad-skip-button-container",".ytp-ad-badge",".ytp-ad-simple-ad-badge",".ytp-ad-duration-remaining",".ytp-skip-ad",".ytp-ad-avatar",".ytp-ad-player-overlay-layout__ad-info-container",".ytp-ad-player-overlay-layout__player-card-container",".ytp-ad-badge--clean-player",".ytp-ad-preview",".ytp-ad-preview-text",".ytp-ad-message-container",".ytp-ad-visit-advertiser-button",".ytp-visit-advertiser-link",".ytp-ad-info-hover-text-button",".ytp-ad-hover-text-button",".ytp-ad-button-icon",".ad-simple-attributed-string"],"maxUserRate":4,"skipSelectors":[".ytp-skip-ad-button",".ytp-ad-skip-button",".ytp-ad-skip-button-modern",".ytp-ad-skip-button-slot button",".ytp-ad-skip-button-container button",".ytp-ad-overlay-close-button"],"maxRate":16,"fallbackRates":[8,4,2],"seekToEnd":true,"restoreGuardMs":2500,"ssapPollMs":1000,"weakEvidenceMaxMs":6000,"noEvidenceDiagMs":2000},"antiAdblock":{"selectors":["ytd-enforcement-message-view-model","ytm-enforcement-message-view-model","#enforcement-message","yt-playability-error-supported-renderers ytd-enforcement-message-view-model"],"dialogSelectors":["tp-yt-paper-dialog","ytd-popup-container > *","ytm-dialog","bottom-sheet-container"],"backdropSelectors":["tp-yt-iron-overlay-backdrop",".opened.tp-yt-iron-overlay-backdrop"],"autoDismiss":true},"cssHide":{"common":[".ytp-ad-overlay-slot",".ytp-ad-overlay-container",".ytp-featured-product",".ytp-ad-action-interstitial"],"desktop":["#masthead-ad","#player-ads","#panels > ytd-engagement-panel-section-list-renderer[target-id=\"engagement-panel-ads\"]","ytd-ad-slot-renderer","ytd-in-feed-ad-layout-renderer","ytd-display-ad-renderer","ytd-promoted-sparkles-web-renderer","ytd-promoted-sparkles-text-search-renderer","ytd-promoted-video-renderer","ytd-compact-promoted-video-renderer","ytd-action-companion-ad-renderer","ytd-player-legacy-desktop-watch-ads-renderer","ytd-search-pyv-renderer","ytd-banner-promo-renderer","ytd-statement-banner-renderer","ytd-brand-video-singleton-renderer","ytd-brand-video-shelf-renderer","ytd-mealbar-promo-renderer","ytd-merch-shelf-renderer","ytd-movie-offer-module-renderer","ytd-rich-item-renderer:has(> #content > ytd-ad-slot-renderer)","ytd-rich-section-renderer:has(ytd-statement-banner-renderer)","ytd-rich-section-renderer:has(ytd-brand-video-shelf-renderer)","tp-yt-paper-dialog:has(> ytd-mealbar-promo-renderer)","ytd-popup-container tp-yt-paper-dialog:has(yt-mealbar-promo-renderer)"],"mobile":["ad-slot-renderer","ytm-promoted-sparkles-web-renderer","ytm-promoted-sparkles-text-search-renderer","ytm-promoted-video-renderer","ytm-companion-ad-renderer","ytm-companion-slot","ytm-statement-banner-renderer","ytm-mealbar-promo-renderer","ytm-brand-video-singleton-renderer","ytm-rich-item-renderer:has(> ad-slot-renderer)","ytm-item-section-renderer:has(> lazy-list > ad-slot-renderer:only-child)",".ytm-promoted-sparkles-web-renderer"]},"network":{"blockDomains":["doubleclick.net","googlesyndication.com","googleadservices.com","adservice.google.com","imasdk.googleapis.com","2mdn.net","googletagservices.com"],"blockUrlFilters":["||youtube.com/api/stats/ads","||youtube.com/pagead/","||youtube.com/ptracking","||youtube.com/get_midroll_","||youtube.com/pcs/activeview"],"allowUrlFilters":[],"redirects":[{"urlFilter":"||static.doubleclick.net/instream/ad_status.js","resource":"ad_status.js","type":"script"}],"initiatorDomains":["youtube.com","youtube-nocookie.com"]},"background":{"blockEvents":["visibilitychange","webkitvisibilitychange"]},"stats":{"secondsPerAd":15},"recovery":{"note":"재생 멈춤 복구. uBlock Origin quick-fixes(2026-11-17)의 유튜브 스크립트를 옮긴 것. 유튜브 내부 신호(재생 중단 알림 onSnackbarMessage, 길이 104/105 스트리밍 메시지)가 오고 버퍼 0.00 s·해상도 0x0으로 멈춘 게 확인될 때만, 다음 marker로 요청을 바꿔 다시 불러옴","enabled":true,"hosts":["www.youtube.com"],"markers":["channel","yahi","inline","oaeb"],"markerPattern":"adunit|channel|inline|yahi|oaeb|eafg|yaf4","edits":[{"marker":"channel","path":"context.client","if":{"clientName":"WEB"},"merge":{"clientScreen":"CHANNEL"}},{"marker":"yahi","path":"","merge":{"params":"YAHI"}},{"marker":"inline","path":"playbackContext.contentPlaybackContext","merge":{"isInlinePlaybackNoAd":true}},{"marker":"oaeb","path":"","merge":{"params":"oAEBogYBLg"}}],"refererSuffix":"#reloadxhr","snackbarKey":"onSnackbarMessage","umpLengths":[104,105]},"pageScripts":{"note":"유튜브 페이지 안의 감시 스크립트 무력화 (uBO rmnt window,\"fetch\" / Promise.then onAbnormalityDetected)","hosts":["www.youtube.com"],"removeInlineContaining":["window,\"fetch\""],"blockPromiseHandlers":["onAbnormalityDetected"]},"plus":{"note":"편의 기능(glide-plus.js) 설정. 쇼츠 숨김 선택자, 협찬 구간 DB 주소 등","sponsorBlockApi":"https://sponsor.ajay.app","learnDelayMs":2500,"sbMinSegment":1,"peakMinStartPct":3,"toastMs":5000,"sleepFadeMs":10000,"blockItemKeys":[],"shortsHide":{"common":["ytm-shorts-lockup-view-model","ytm-shorts-lockup-view-model-v2","grid-shelf-view-model:has(ytm-shorts-lockup-view-model-v2)","yt-tab-shape[tab-title=\"Shorts\"]"],"desktop":["ytd-reel-shelf-renderer","ytd-rich-shelf-renderer[is-shorts]","ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts])","ytd-guide-entry-renderer:has(a[title=\"Shorts\"])","ytd-mini-guide-entry-renderer[aria-label=\"Shorts\"]","ytd-video-renderer:has(a#thumbnail[href^=\"/shorts/\"])","ytd-rich-item-renderer:has(a[href^=\"/shorts/\"])","ytd-grid-video-renderer:has(a[href^=\"/shorts/\"])","yt-chip-cloud-chip-renderer:has(yt-formatted-string[title=\"Shorts\"])"],"mobile":["ytm-reel-shelf-renderer","ytm-rich-section-renderer:has(ytm-reel-shelf-renderer)","ytm-pivot-bar-item-renderer:has(.pivot-shorts)","ytm-video-with-context-renderer:has(a[href^=\"/shorts/\"])","ytm-rich-item-renderer:has(a[href^=\"/shorts/\"])","ytm-rich-section-renderer:has(grid-shelf-view-model a[href^=\"/shorts/\"])","grid-shelf-view-model:has(a[href^=\"/shorts/\"])"]}},"topicPacks":[{"id":"politics","group":"사회·시사","name":"정치","desc":"정당·국회·선거·정치인","words":["^정치","^정치인","국회","국회의원","^대통령","대통령실","대통령 선거","대선 후보","대선후보","대선 토론","총선","지방선거","^여당","^야당","탄핵","국정감사","청와대","더불어민주당","민주당","국민의힘","국힘","조국혁신당","개혁신당","진보당","정의당","^좌파","^우파","윤석열","이재명","한동훈","김건희","이준석","홍준표","김문수","정청래","장동혁"]},{"id":"news","group":"사회·시사","name":"시사·뉴스","desc":"뉴스 채널·속보·시사 토론","words":["뉴스","속보","[단독]","앵커","시사 토론","시사토론","시사평론","시사 이슈","news","ytn"],"except":["ytn 사이언스","ytn science"]},{"id":"war","group":"사회·시사","name":"북한·전쟁","desc":"북한·미사일·전쟁 소식","words":["북한","김정은","미사일","핵실험","전쟁 발발","우크라이나 전쟁","러시아군","이스라엘군","하마스","전투기 격추"]},{"id":"gender","group":"사회·시사","name":"젠더 갈등","desc":"남녀 갈등·페미 논쟁","words":["남혐","여혐","젠더 갈등","남녀 갈등","김치녀","이대남","이대녀","페미니즘","페미니스트","페미 논쟁"]},{"id":"crime","group":"사회·시사","name":"사건·사고","desc":"범죄·참사·사고 영상","words":["살인","살해","흉기","참사","성범죄","성폭행","납치","시신","학대","사망사고","사망 사고","사건사고","사건 사고","교도소","사형","마약 투약","마약 사범","필로폰"]},{"id":"religion","group":"사회·시사","name":"종교","desc":"설교·예배·포교","words":["교회","목사","설교","예배","찬양","성경","기독교","천주교","성당","신부님","불교","스님","법문","법륜","사찰","이슬람","신천지","이단","하나님","하느님"]},{"id":"coin","group":"돈·광고","name":"코인·주식 리딩","desc":"급등주·코인 추천·리딩방","words":["비트코인","알트코인","밈코인","코인 추천","코인 전망","코인 시황","코인 투자","가상화폐","암호화폐","리딩방","급등주","급등 종목","대박 종목","종목 추천","상한가","선물 거래","레버리지"]},{"id":"estate","group":"돈·광고","name":"부동산·분양","desc":"집값·청약·분양 광고","words":["부동산","분양","청약","갭투자","집값","아파트값","전세 사기","재건축","임장"]},{"id":"sidejob","group":"돈·광고","name":"부업·수익 인증","desc":"월천·자동 수익·부업 광고","words":["부업","월천","월 천만","자동 수익","자동수익","무자본","수익 인증","재택 부업","스마트스토어 창업","패시브 인컴","돈 버는 법"]},{"id":"gamble","group":"돈·광고","name":"도박·토토","desc":"카지노·슬롯·토토","words":["불법 도박","도박 중독","도박 사이트","도박꾼","카지노","슬롯머신","바카라","스포츠토토","토토사이트","홀덤","파워볼"]},{"id":"health","group":"돈·광고","name":"건강 낚시","desc":"'의사가 경고'·'이것만 먹으면' 류","words":["의사가 경고","의사들이 경고","절대 먹지","절대 드시지","암 걸리는","암을 부르는","이것만 먹으면","혈관 청소","당뇨 잡는","혈당 뚝","노화 막는"]},{"id":"beauty","group":"돈·광고","name":"성형·시술","desc":"성형·시술 후기","words":["성형","지방흡입","쌍꺼풀","보톡스","필러","리프팅","코수술","가슴수술","윤곽술"]},{"id":"gossip","group":"연예·취향","name":"연예 가십·폭로","desc":"열애·이혼·폭로·사이버 렉카","words":["열애","열애설","이혼 소송","이혼설","불륜","사생활 폭로","렉카","충격 근황","파경","결별설"]},{"id":"idol","group":"연예·취향","name":"아이돌·직캠","desc":"아이돌·직캠·컴백","words":["아이돌","직캠","팬캠","컴백","케이팝","kpop","k-pop","음방","뮤비 리액션"]},{"id":"mukbang","group":"연예·취향","name":"먹방","desc":"먹방·대식가","words":["먹방","mukbang","대식가","먹방 asmr","eating show","폭식"]},{"id":"asmr","group":"연예·취향","name":"ASMR","desc":"속삭임·소리 영상","words":["asmr","팅글"]},{"id":"game","group":"연예·취향","name":"게임 방송","desc":"게임 실황·하이라이트","words":["게임 실황","게임 방송","겜방","신작 게임","게임 공략","게임 리뷰","배그","배틀그라운드","리그오브레전드","롤 하이라이트","롤드컵","마인크래프트","로블록스","발로란트","오버워치","피파 온라인","메이플스토리","e스포츠"]},{"id":"spoiler","group":"연예·취향","name":"결말·줄거리 요약","desc":"영화·드라마 결말 포함 요약","words":["결말 포함","결말포함","결말까지","결말 해석","영화 결말","드라마 결말","줄거리 요약","스포 주의","스포주의"]},{"id":"ai","group":"연예·취향","name":"AI 생성 영상","desc":"AI 커버·AI로 만든 영상","words":["ai 커버","ai cover","ai 노래","ai로 만든","ai 생성","ai가 만든"]},{"id":"kids","group":"생활","name":"어린이·장난감","desc":"키즈·장난감·동요","words":["키즈","장난감 놀이","장난감 리뷰","^동요","핑크퐁","뽀로로","캐리tv","어린이 tv","아기상어","베베핀"]},{"id":"parenting","group":"생활","name":"육아·임신","desc":"육아·출산·아기 일상","words":["육아","신생아","임신","출산","아기 일상","아기 브이로그","산후","태교"]},{"id":"dating","group":"생활","name":"연애·이별","desc":"연애 상담·썸·이별","words":["연애","^썸 타는","짝사랑","전남친","전여친","환승연애","소개팅","재회 방법","이별 후"]},{"id":"drink","group":"생활","name":"술·음주","desc":"술 먹방·음주","words":["음주","술먹방","술 먹방","혼술","술자리","소주","맥주 먹방","주량","만취"]},{"id":"adult","group":"자극적인 영상","name":"19금·선정적","desc":"성인 콘텐츠·노출·야한 썰","words":["19금","19+","성인 콘텐츠","성인콘텐츠","성인용","야한 영상","야한 썰","야한 이야기","야썰","섹드립","란제리","그라비아","후방주의","후방 주의","노출 사고","노출사고","몸매","섹시","^sexy","비키니","수영복","노출 심한"]},{"id":"horror","group":"자극적인 영상","name":"공포·괴담","desc":"귀신·심령·공포 썰","words":["귀신","심령","흉가","괴담","공포 썰","공포썰","무서운 이야기","무서운 썰","폐가","저주"]}],"android":{"note":"안드로이드 앱 전용 (core/glide-android.js). 상단 바 버튼 위치(실제 m.youtube 구조 3가지 확인), 유튜브 전체화면 버튼, PIP·확대·대체 전체화면 CSS, 손동작 수치. 실제 구조(2026-11): #player-container-id > #player > #movie_player 와 그 옆 #player-control-container(유튜브 조작부). polishCss: 유튜브 앱처럼 목록 구분선·간격 (설정 appStyle)","headerAnchors":["ytm-mobile-topbar-renderer .mobile-topbar-header-content > button.topbar-button-search-button","ytm-mobile-topbar-renderer header ytm-button-renderer.mobile-topbar-header-voice-search-button","ytm-mobile-topbar-renderer .mobile-topbar-header-content ytm-topbar-menu-button-renderer","ytm-mobile-topbar-renderer header.mobile-topbar-header"],"headerTimeoutMs":8000,"fullscreenButtons":["#player-control-container .player-controls-bottom button.fullscreen-icon","#player-control-container button.fullscreen-icon","ytm-custom-control button.fullscreen-icon","#player-container-id button.fullscreen-icon","#movie_player .ytp-fullscreen-button","#player-container-id button[aria-label*=\"전체 화면\"]","#player-container-id button[aria-label*=\"Full screen\" i]"],"gestures":{"enabled":true,"swipeMinPx":60,"holdMs":450,"holdRate":2,"pinchRatio":1.15,"appFullscreen":true,"note":"appFullscreen: 유튜브 전체화면이 열리지 않을 때 앱 대체 전체화면(glide-full)을 쓸지"},"pipCss":["html.glide-pip,html.glide-pip body{overflow:hidden!important;background:#000!important}","html.glide-pip body *:has(#movie_player){display:block!important;visibility:visible!important;opacity:1!important}","html.glide-pip body *:has(#movie_player){transform:none!important;filter:none!important;contain:none!important;will-change:auto!important}","html.glide-pip #movie_player{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;margin:0!important;z-index:2147483646!important;background:#000!important}","html.glide-pip #movie_player .html5-video-container{position:absolute!important;inset:0!important;left:0!important;top:0!important;width:100%!important;height:100%!important;transform:none!important;margin:0!important}","html.glide-pip #movie_player video{position:absolute!important;left:0!important;top:0!important;right:auto!important;bottom:auto!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;margin:0!important;transform:none!important;object-fit:contain!important}","html.glide-pip #movie_player .ytp-chrome-top,html.glide-pip #movie_player .ytp-chrome-bottom,html.glide-pip #movie_player .player-controls-content,html.glide-pip #movie_player .ytp-gradient-top,html.glide-pip #movie_player .ytp-gradient-bottom{display:none!important}","html.glide-pip ytm-mobile-topbar-renderer,html.glide-pip ytm-pivot-bar-renderer,html.glide-pip #glide-gesture-hint,html.glide-pip #player-control-container,html.glide-pip #player-endscreen-container{display:none!important}","html.glide-pip body > *:not(#player-container-id):not(:has(#movie_player)){visibility:hidden!important}"],"zoomCss":["#movie_player video{transform:translate(var(--glide-zx,0px),var(--glide-zy,0px)) scale(var(--glide-zs,1));transform-origin:50% 50%;transition:transform .3s cubic-bezier(.2,0,0,1)}","html.glide-zlive #movie_player video{transition:none!important}"],"fullCss":["html.glide-full body{overflow:hidden!important;background:#000!important}","html.glide-full body *:has(#player-container-id){transform:none!important;filter:none!important;contain:none!important;will-change:auto!important}","html.glide-full #player-container-id{position:fixed!important;inset:0!important;top:0!important;left:0!important;right:0!important;bottom:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;margin:0!important;overflow:visible!important;z-index:2147483646!important;transform:none!important;background:#000!important;display:block!important;visibility:visible!important}","html.glide-full #player-container-id #player{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;padding-bottom:0!important;margin:0!important;z-index:0!important;display:block!important}","html.glide-full #player-control-container{position:fixed!important;inset:0!important;z-index:1!important}","html.glide-full #movie_player{position:absolute!important;inset:0!important;width:100%!important;height:100%!important}","html.glide-full #movie_player .html5-video-container{position:absolute!important;inset:0!important;width:100%!important;height:100%!important}","html.glide-full #movie_player video{position:absolute!important;left:0!important;top:0!important;width:100%!important;height:100%!important;object-fit:contain!important}","html.glide-full ytm-mobile-topbar-renderer,html.glide-full ytm-pivot-bar-renderer{display:none!important}","html.glide-full :is(bottom-sheet-container,yt-sheet-view-model,dialog,tp-yt-paper-dialog){z-index:2147483647!important}"],"polishCss":["ytm-section-list-renderer ytm-video-with-context-renderer,ytm-section-list-renderer ytm-rich-item-renderer,ytm-section-list-renderer ytm-compact-video-renderer,ytm-item-section-renderer ytm-video-with-context-renderer{margin-bottom:14px!important;padding-bottom:14px!important}","ytm-section-list-renderer ytm-reel-shelf-renderer,ytm-section-list-renderer grid-shelf-view-model,ytm-section-list-renderer ytm-rich-section-renderer{padding-bottom:14px!important;margin-bottom:14px!important}"],"appCss":[".video-thumbnail-container-large:where(.not-rendered-from-rich-item){padding-top:0!important;margin-top:0!important}","ytm-thumbnail-cover,.media-item-thumbnail-container,.video-thumbnail-container-large,.shortsLockupViewModelHostThumbnailContainer{background-color:rgba(128,128,128,.14)}",".ytVideoMetadataViewModelTitle{font-weight:600!important;white-space:normal!important;display:-webkit-box!important;-webkit-line-clamp:2!important;-webkit-box-orient:vertical!important;overflow:hidden!important}","ytm-video-with-context-renderer .media-item-headline,ytm-video-with-context-renderer .media-item-headline .ytAttributedStringHost,ytm-compact-video-renderer .compact-media-item-headline{font-size:16px!important;line-height:19px!important;font-weight:400!important}",".ytLockupMetadataViewModelTitle,.ytLockupMetadataViewModelTitle .ytAttributedStringHost{font-weight:400!important;line-height:19px!important}",".ytLockupMetadataViewModelTitle{padding-right:44px!important}",".ytLockupMetadataViewModelTitle,ytm-video-with-context-renderer .media-item-headline,.ytVideoMetadataViewModelTitle{word-break:keep-all!important;overflow-wrap:break-word!important}","yt-lockup-view-model .ytLockupViewModelContentImage yt-thumbnail-view-model,yt-lockup-view-model ytm-video-preview,ytm-media-item .media-item-thumbnail-container{border-radius:12px!important;overflow:hidden!important}","ytm-media-item .media-item-thumbnail-container{display:block!important}","yt-lockup-view-model .ytLockupViewModelContentImage{padding-bottom:14px!important}","ytm-rich-item-renderer yt-lockup-view-model.ytLockupViewModelWrapper{margin-bottom:10px!important}","ytm-video-with-context-renderer:is(.item,.feed-item){padding-bottom:0!important;margin-bottom:12px!important}","ytm-video-with-context-renderer ytm-media-item{margin-bottom:0!important}","ytm-video-with-context-renderer ytm-media-item .media-item-details{margin-top:6px!important;margin-bottom:0!important}","ytm-media-item .media-channel ytm-profile-icon,ytm-media-item .media-channel ytm-profile-icon img{width:36px!important;height:36px!important}",".ytLockupMetadataViewModelMenuButton c3-icon,ytm-media-item .media-item-menu c3-icon{transform:rotate(90deg)!important}",".ytLockupMetadataViewModelMenuButton,ytm-media-item .media-item-menu{margin-right:13px!important}","badge-shape.ytBadgeShapeThumbnailDefault{padding:1px 6px!important;border-radius:6px!important}","ytm-single-column-watch-next-results-renderer ytm-media-item .media-item-thumbnail-container{margin:0 12px!important}","@media (min-width:550px) and (orientation:portrait),(min-width:1280px) and (orientation:landscape){ytm-single-column-watch-next-results-renderer [section-identifier=related-items] ytm-media-item .media-item-thumbnail-container{margin:0!important}}",".ytPageHeaderViewModelTitleLarge{font-size:2.8rem!important;line-height:1.3!important}",".ytVideoMetadataViewModelContent{padding-left:12px!important;padding-right:12px!important}","yt-video-metadata-carousel-view-model{margin-left:12px!important;margin-right:12px!important}",".ytCarouselTitleViewModelTitle{font-weight:700!important}",".ytCommentsEntryPointTeaserViewModelTeaser,.ytCommentsEntryPointTeaserViewModelTeaser .ytAttributedStringHost,.ytTextCarouselItemViewModelText{font-size:12px!important;line-height:18px!important}","/* 한글 낱말 단위 줄바꿈: 댓글·답글·설명 창 (유튜브 앱처럼. 수/육, 느/낄처럼 낱말 중간에서 꺾였음 — 폴드2 실기 2026-11-25) */ ytm-comment-renderer .YtmCommentRendererContent,ytm-comment-renderer .comment-text,.YtmCommentRendererText,ytm-engagement-panel .user-text,ytm-expandable-video-description-body-renderer,ytm-engagement-panel yt-attributed-string,ytm-engagement-panel .yt-core-attributed-string{word-break:keep-all!important;overflow-wrap:anywhere!important}"],"unmuteButtons":["#movie_player button.ytp-unmute"],"longPressItems":["ytm-rich-item-renderer","ytm-video-with-context-renderer","ytm-compact-video-renderer","ytm-shorts-lockup-view-model","ytm-shorts-lockup-view-model-v2","ytm-playlist-renderer","ytm-compact-playlist-renderer"],"itemMenuButtons":["button[aria-label=\"추가 작업\"]","button[aria-label=\"More actions\"]","button[aria-label=\"Action menu\"]","ytm-menu-renderer button"],"pullBlockers":[".ytSpecBottomSheetLayoutHost",".menu-container .menu-content","ytm-engagement-panel","bottom-sheet-container","yt-sheet-view-model","ytm-bottom-sheet-renderer","dialog[open]","tp-yt-paper-dialog","ytm-search[open]",".mobile-topbar-header[data-mode=searching]"]},"license":{"required":true,"graceDays":7,"server":"https://glide-license.oreum-cloud.workers.dev"}} };

  var port = { onmessage: null, postMessage: function (raw) { try { handle(raw); } catch (e) { pev('host-error', e.message); } } };
  W.glideNative = port;
  function toPage(m) { try { if (port.onmessage) port.onmessage({ data: JSON.stringify(m) }); } catch (e) { pev('host-error', 'toPage ' + e.message); } }
  function cmd(c, arg) { toPage(arg === undefined ? { cmd: c } : { cmd: c, arg: arg }); }

  // ---------- 잠금화면·제어 센터 ----------
  var ms = navigator.mediaSession;
  if (ms && W.MediaSession) {
    // 유튜브가 자기 처리기로 덮지 않게 (안드로이드 앱도 앱 미디어 세션이 유튜브 대신 받음). 유튜브가 등록하려 한 것은 기록만
    var proto = MediaSession.prototype, setAH = proto.setActionHandler, seen = {};
    var mine = function (a, fn) { try { setAH.call(ms, a, fn); } catch (e) { /* 지원 안 하는 동작 */ } };
    proto.setActionHandler = function (action) { if (!seen[action]) { seen[action] = 1; pev('yt-handler', action); } };
    var act = function (a, fn) { mine(a, function (d) { pev('ms-action', a); fn(d || {}); }); };
    act('play', function () { cmd('play'); });
    act('pause', function () { cmd('pause'); });
    act('nexttrack', function () { cmd('next'); });
    act('previoustrack', function () { cmd('prev'); });
    act('seekto', function (d) { if (typeof d.seekTime === 'number') cmd('seek', d.seekTime); });
  }
  var lastMeta = '';
  function media(d) {
    if (!ms || !d) return;
    try { ms.playbackState = d.state === 'playing' ? 'playing' : d.state === 'paused' ? 'paused' : 'none'; } catch (e) { /* ignore */ }
    var key = (d.title || '') + '|' + (d.artist || '') + '|' + (d.videoId || '');
    if (key !== lastMeta && d.title && W.MediaMetadata) {
      lastMeta = key;
      try {
        ms.metadata = new MediaMetadata({ title: d.title, artist: d.artist || '', artwork: d.artwork ? [{ src: d.artwork, sizes: '480x360', type: 'image/jpeg' }] : [] });
      } catch (e) { /* ignore */ }
    }
    if (!d.ad && d.duration > 0 && ms.setPositionState) {
      try { ms.setPositionState({ duration: d.duration, position: Math.max(0, Math.min(d.position || 0, d.duration)), playbackRate: d.rate > 0 ? d.rate : 1 }); } catch (e) { /* ignore */ }
    }
  }

  // ---------- 협찬 구간 (확장 background.js 와 같은 방식: 영상 ID 해시 앞 4자리로 조회) ----------
  var sbCache = {};
  function sponsor(d) {
    if (!d || !d.videoId || !Array.isArray(d.categories) || !d.categories.length || !W.crypto || !crypto.subtle) return;
    var key = d.videoId + '|' + d.categories.join(',');
    if (sbCache[key]) { cmd('sb', { videoId: d.videoId, segments: sbCache[key] }); return; }
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(d.videoId)).then(function (buf) {
      var hex = Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      var url = 'https://sponsor.ajay.app/api/skipSegments/' + hex.slice(0, 4) + '?categories=' + encodeURIComponent(JSON.stringify(d.categories)) + '&actionTypes=' + encodeURIComponent('["skip"]');
      return fetch(url, { credentials: 'omit' });
    }).then(function (r) {
      if (r.status === 404) return [];
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json().then(function (list) {
        var it = Array.isArray(list) && list.filter(function (x) { return x.videoID === d.videoId; })[0];
        return it && Array.isArray(it.segments) ? it.segments : [];
      });
    }).then(function (segs) {
      sbCache[key] = segs;
      cmd('sb', { videoId: d.videoId, segments: segs });
    }).catch(function (e) { pev('host-warn', '협찬 구간을 받지 못함: ' + e.message); });
  }

  function handle(raw) {
    if (typeof raw !== 'string') return; // 바이너리(오프라인 저장 조각)는 아이폰에 없음
    var m = JSON.parse(raw), d = m.data;
    if (probe) probe.msg(m.type);
    switch (m.type) {
      case 'log': if (probe) probe.log(d); break;
      case 'media': media(d); break;
      case 'sb:req': sponsor(d); break;
      case 'channelRate':
        if (d && d.id && d.rate > 0) {
          var rates = Object.assign({}, settings.channelRates || {});
          if (Math.abs(d.rate - (+settings.defaultRate || 1)) < 0.001) delete rates[d.id]; else rates[d.id] = d.rate;
          settings.channelRates = rates; saveSettings();
        }
        break;
      default: break;
    }
  }
})();

;
/*!
 * Glide core — 유튜브 광고 차단 공통 스크립트 (PC 확장 프로그램 + 안드로이드 앱 공용)
 *
 * 실행 위치: 페이지의 MAIN world, document_start (유튜브 코드보다 먼저)
 * 입력: window.__GLIDE_BOOT__ = { platform, settings, filters }  (읽은 뒤 바로 지움)
 * 출력: 확장 → document 'glide:out' 이벤트(JSON 문자열) / 앱 → window.glideNative.postMessage
 *
 * 층 구성
 *   1) 광고 데이터 제거  : JSON.parse, fetch, XHR, ytInitial* 전역 변수 가로채서 광고 항목 삭제
 *   3) 자동 스킵·배속   : 광고 재생 감지 시 음소거 + 최대 배속 + 건너뛰기 + 끝으로 이동, 끝나면 복구
 *   +) 화면 광고 숨김   : CSS
 *   +) 백그라운드 재생  : document.hidden / visibilityState 고정 (안드로이드)
 * (2층 광고 서버 차단은 각 플랫폼이 네트워크 단계에서 처리)
 *
 * 유튜브가 구조를 바꾸면 먼저 core/filters.json을 고치세요. 이 파일은 동작 방식이 바뀔 때만 수정합니다.
 */
(function () {
  'use strict';

  var CORE_VERSION = '1.1.6';
  var CORE_API = 4; // filters.json의 minCore와 비교

  var W = window;
  var MARK = Symbol.for('glide.core');
  if (W[MARK]) return;
  try { Object.defineProperty(W, MARK, { value: CORE_VERSION }); } catch (e) { /* ignore */ }

  // ---------------------------------------------------------------------------
  // 원본 함수 보관 (훅 설치 전에)
  // ---------------------------------------------------------------------------
  var nativeParse = JSON.parse;
  var nativeStringify = JSON.stringify;
  var nativeFetch = W.fetch;
  var NativeResponse = W.Response;
  var now = function () { return Date.now(); };
  var perf = function () { return (W.performance && performance.now) ? performance.now() : Date.now(); };

  // ---------------------------------------------------------------------------
  // 부트 데이터
  // ---------------------------------------------------------------------------
  var boot = W.__GLIDE_BOOT__ || {};
  try { delete W.__GLIDE_BOOT__; } catch (e) { W.__GLIDE_BOOT__ = undefined; }

  var PLATFORM = boot.platform === 'android' ? 'android' : 'extension';
  var IS_MOBILE_SITE = location.hostname.indexOf('m.youtube.com') === 0;

  var DEFAULT_SETTINGS = {
    enabled: true, prune: true, network: true, skip: true, cosmetic: true,
    background: true, debug: false, quality: 'auto'
  };
  var S = assign({}, DEFAULT_SETTINGS, boot.settings || {});
  var F = normalizeFilters(boot.filters);
  var C = {}; // 컴파일된 필터

  function assign(t) {
    for (var i = 1; i < arguments.length; i++) {
      var s = arguments[i];
      if (s) for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) t[k] = s[k];
    }
    return t;
  }
  function on(feature) { return !!(S.enabled && S[feature]); }
  function arr(v) { return Array.isArray(v) ? v : []; }

  function normalizeFilters(f) {
    f = f && typeof f === 'object' ? f : {};
    var p = f.prune || {}, pl = f.player || {}, aa = f.antiAdblock || {}, css = f.cssHide || {};
    var tm = f.timers || {}, fg = f.frameGuard || {}, rc = f.recovery || {}, ps = f.pageScripts || {}, dg = f.diag || {};
    return {
      version: String(f.version || 'builtin'),
      minCore: f.minCore || 1,
      prune: {
        urlPatterns: arr(p.urlPatterns), roots: p.roots ? arr(p.roots) : [''], keys: arr(p.keys),
        globals: arr(p.globals), removeItems: arr(p.removeItems),
        suspectKeyPattern: p.suspectKeyPattern || '', ignoreSuspect: arr(p.ignoreSuspect)
      },
      player: {
        selector: pl.selector || '.html5-video-player',
        adClasses: pl.adClasses ? arr(pl.adClasses) : ['ad-showing'],
        adUiSelectors: arr(pl.adUiSelectors),
        ssapPollMs: pl.ssapPollMs || 1000,
        weakEvidenceMaxMs: pl.weakEvidenceMaxMs || 6000,
        noEvidenceDiagMs: pl.noEvidenceDiagMs || 2000,
        maxUserRate: pl.maxUserRate || 4,
        skipSelectors: arr(pl.skipSelectors),
        maxRate: pl.maxRate || 16,
        fallbackRates: pl.fallbackRates ? arr(pl.fallbackRates) : [8, 4, 2],
        seekToEnd: pl.seekToEnd !== false,
        restoreGuardMs: pl.restoreGuardMs || 2500
      },
      antiAdblock: {
        selectors: arr(aa.selectors), dialogSelectors: arr(aa.dialogSelectors),
        backdropSelectors: arr(aa.backdropSelectors), autoDismiss: aa.autoDismiss !== false
      },
      cssHide: { common: arr(css.common), desktop: arr(css.desktop), mobile: arr(css.mobile) },
      background: { blockEvents: (f.background && f.background.blockEvents) ? arr(f.background.blockEvents) : ['visibilitychange', 'webkitvisibilitychange'] },
      stats: { secondsPerAd: (f.stats && f.stats.secondsPerAd) || 15 },
      timers: { boost: arr(tm.boost), recordMinMs: tm.recordMinMs || 2000 },
      frameGuard: { props: fg.props ? arr(fg.props) : ['fetch', 'Request'] },
      recovery: {
        enabled: rc.enabled === true, hosts: arr(rc.hosts), markers: arr(rc.markers), edits: arr(rc.edits),
        markerPattern: rc.markerPattern || '', refererSuffix: rc.refererSuffix || '',
        snackbarKey: rc.snackbarKey || '', umpLengths: arr(rc.umpLengths)
      },
      pageScripts: { hosts: arr(ps.hosts), removeInlineContaining: arr(ps.removeInlineContaining), blockPromiseHandlers: arr(ps.blockPromiseHandlers) },
      diag: { slowStartMs: dg.slowStartMs || 2500, stallMs: dg.stallMs || 4000 },
      plus: f.plus && typeof f.plus === 'object' ? f.plus : {},
      topicPacks: arr(f.topicPacks), // 보기 싫은 주제 묶음 (1.0.1, glide-plus 차단 · 추천 탭)
      android: f.android && typeof f.android === 'object' ? f.android : {}
    };
  }

  function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function splitPath(p) { return p ? String(p).split('.') : []; }

  function compile() {
    var needles = {};
    C.keys = F.prune.keys.map(function (k) { var p = splitPath(k); needles[p[p.length - 1]] = 1; return p; });
    C.roots = F.prune.roots.map(splitPath);
    C.items = F.prune.removeItems.map(function (r) {
      var eq = r.indexOf('=');
      var path = splitPath(eq >= 0 ? r.slice(0, eq) : r);
      var value = eq >= 0 ? r.slice(eq + 1) : undefined;
      needles[value !== undefined ? value : path[path.length - 1]] = 1;
      return { path: path, value: value, label: r };
    });
    var list = Object.keys(needles);
    C.needleRe = list.length ? new RegExp('"(?:' + list.map(escRe).join('|') + ')"') : null;
    C.itemNeedleRe = C.items.length ? new RegExp('"(?:' + C.items.map(function (i) { return escRe(i.value !== undefined ? i.value : i.path[i.path.length - 1]); }).join('|') + ')"') : null;
    try { C.suspectRe = F.prune.suspectKeyPattern ? new RegExp(F.prune.suspectKeyPattern) : null; } catch (e) { C.suspectRe = null; }
    C.pruneKeySet = {};
    F.prune.keys.forEach(function (k) { C.pruneKeySet[splitPath(k)[0]] = 1; });
    F.prune.ignoreSuspect.forEach(function (k) { C.pruneKeySet[k] = 1; });
    C.adClasses = F.player.adClasses;
  }
  compile();

  // ---------------------------------------------------------------------------
  // 호스트(확장/앱)와 통신
  // ---------------------------------------------------------------------------
  // 앱(안드로이드)은 웹뷰가 주입한 window.glideNative로 주고받음. 주입이 이 스크립트보다 늦을 수 있어 보낼 때마다 확인
  var nativePort = null;
  function attachNative() {
    if (nativePort || PLATFORM !== 'android' || !W.glideNative) return !!nativePort;
    nativePort = W.glideNative;
    try { nativePort.onmessage = function (e) { onInbound(e.data); }; } catch (e) { /* ignore */ }
    hostReady = true;
    var q = outQueue; outQueue = [];
    for (var i = 0; i < q.length; i++) deliver(q[i]);
    return true;
  }
  var hostReady = false;
  var outQueue = [];
  /** 오프라인 저장 중인지 (앱 전용 기능이 html[data-glide-capture]로 표시) */
  function capturing() { var h = document.documentElement; return !!(h && h.dataset && h.dataset.glideCapture); }
  /** 큰 데이터(오프라인 저장 조각)를 앱으로 바로 보냄. 앱이 바이너리 메시지를 못 받으면 false (호출 쪽이 다른 방법을 씀) */
  function sendBinary(buf) {
    if (PLATFORM !== 'android') return false;
    attachNative();
    if (!nativePort || !hostReady) return false;
    try { nativePort.postMessage(buf); return true; } catch (e) { return false; }
  }

  function send(type, data) {
    var msg = nativeStringify({ type: type, data: data, t: now(), page: location.pathname });
    if (PLATFORM === 'android') attachNative();
    if (!hostReady) { if (outQueue.length < 300) outQueue.push(msg); return; }
    deliver(msg);
  }
  function deliver(msg) {
    try {
      if (nativePort) nativePort.postMessage(msg);
      else document.dispatchEvent(new CustomEvent('glide:out', { detail: msg }));
    } catch (e) { /* ignore */ }
  }
  function flushQueue() {
    hostReady = true;
    var q = outQueue; outQueue = [];
    for (var i = 0; i < q.length; i++) deliver(q[i]);
  }

  // level: debug | info | warn | error. debug/info는 디버그 모드에서만 전송
  // 같은 내용이 1분 안에 반복되면 보내지 않고 세었다가, 다음에 보낼 때 반복 횟수를 붙임
  var logSeen = new Map();
  function log(level, area, msg, extra) {
    if ((level === 'debug' || level === 'info') && !S.debug) return;
    var key = level + area + msg, t = now(), seen = logSeen.get(key);
    if (seen && t - seen.t < 60000) { seen.n++; return; }
    if (seen && seen.n) msg += ' (직전 1분 동안 ' + seen.n + '회 더 반복)';
    logSeen.set(key, { t: t, n: 0 });
    if (logSeen.size > 300) logSeen.delete(logSeen.keys().next().value);
    send('log', { level: level, area: area, msg: msg, extra: extra });
  }
  function stat(kind, n, seconds) { send('stat', { kind: kind, n: n || 0, seconds: seconds || 0 }); }

  function onInbound(raw) {
    var m;
    try { m = typeof raw === 'string' ? nativeParse(raw) : raw; } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    if (!hostReady && PLATFORM !== 'android') flushQueue();
    if (m.filters) applyFilters(m.filters);
    if (m.settings) applySettings(m.settings);
    if (m.cmd) runCommand(m.cmd, m.arg);
  }
  document.addEventListener('glide:in', function (e) { onInbound(e.detail); });
  if (PLATFORM === 'android' && !attachNative()) {
    // 주입이 늦는 경우: 문서 준비 시점과 몇 차례 더 확인 (쌓아 둔 메시지를 보내기 위해)
    document.addEventListener('DOMContentLoaded', attachNative, { once: true });
    var earlyTimeout = W.setTimeout; // 이 시점엔 아직 가로채기 전 원본
    [50, 200, 1000, 3000].forEach(function (ms) { earlyTimeout.call(W, attachNative, ms); });
  }

  function applySettings(next) {
    var prev = S;
    S = assign({}, DEFAULT_SETTINGS, next);
    if (prev.debug !== S.debug && S.debug) logBootInfo();
    updateCosmetic();
    updateDetectStyle();
    if (!on('skip') && SK.inAd) exitAd(SK.player, SK.video, '설정 꺼짐');
    if (prev.quality !== S.quality) {
      var mp = mainPlayer();
      var mv = mp && videoOf(mp);
      // 재생 중인 영상(본편 재생 2.5초 넘음·위치 2초 넘음·듣기 모드 영상)의 화질은 바꾸지 않음: 다음 영상부터 새 설정
      // (재생 중 화질 변경 = 처음부터 다시 불러옴, 1.5.5). 예: 화면을 끄고 데이터로 듣다가 집 와이파이에 연결돼 화질 설정이 바뀌는 경우
      var cvid = mp ? currentVideoId(mp) : '';
      if (mv && listenNow() && (mv.currentTime || 0) > 2) { if (!bgTimer) bgTimer = nativeSetTimeout(bgDowngrade, 3000); mp = null; } // 화면 꺼진 채 모바일 데이터로 바뀜 → 144p 한 번에
      else if (mv && ((mv.currentTime || 0) > 2 || inProgress(cvid) || (qualityListen && qualityListen === cvid))) {
        // 1.1.1: 더 낮은 화질로 바뀐 경우(예: 집 와이파이 → 모바일 데이터)는 보던 영상도 바로 낮춤 — 예전에는 긴 영상을 끝까지 와이파이 화질로 받았음
        var lvN = S.quality && S.quality !== 'auto' && !musicNow() && !(qualityListen && qualityListen === cvid) && qualityLevels(mp);
        var tgN = lvN && pickQuality(lvN, S.quality), curN = ''; try { curN = mp.getPlaybackQuality(); } catch (e) { /* ignore */ }
        if (tgN && Q_ORDER.indexOf(curN) >= 0 && Q_ORDER.indexOf(tgN) > Q_ORDER.indexOf(curN)) { qualityDone = cvid + S.quality; decidedVid = cvid; qualityVid = cvid; qualitySwitchLive(mp, tgN, '화질 설정이 낮아짐(모바일 데이터 등)'); }
        mp = null;
      }
      // 고정했던 화질을 '자동'으로 되돌리면 지금 영상의 고정도 풂 (예: 와이파이 1080p → 데이터 자동)
      if (mp && S.quality === 'auto' && qualityDone) {
        try { if (mp.setPlaybackQualityRange) mp.setPlaybackQualityRange('auto', 'auto'); if (mp.setPlaybackQuality) mp.setPlaybackQuality('auto'); log('info', 'quality', '화질 자동으로 되돌림'); } catch (e) { /* ignore */ }
      }
      qualityDone = '';
      if (mp) applyQuality(mp);
    }
    // 화면이 꺼진 채 와이파이 → 모바일 데이터 (와이파이·데이터 화질이 같아 위에서 안 걸린 경우 포함)
    if (prev.metered !== S.metered && listenNow() && !bgTimer) bgTimer = nativeSetTimeout(bgDowngrade, 3000);
    BG.active = PLATFORM === 'android' && on('background');
    notify(settingsListeners, S);
  }

  function applyFilters(next) {
    var nf = normalizeFilters(next);
    if (nf.minCore > CORE_API) {
      log('warn', 'filters', '필터 ' + nf.version + '는 더 새 코어(API ' + nf.minCore + ')가 필요해서 적용하지 않음. 현재 코어 API ' + CORE_API);
      return;
    }
    F = nf;
    compile();
    updateCosmetic();
    updateDetectStyle();
    log('info', 'filters', '필터 적용: ' + F.version);
    notify(filtersListeners, F);
  }

  // ---------------------------------------------------------------------------
  // 편의 기능(glide-plus.js)과의 연결
  // ---------------------------------------------------------------------------
  var settingsListeners = [], filtersListeners = [], commandHandlers = {}, transformers = [];
  function notify(list, value) {
    for (var i = 0; i < list.length; i++) { try { list[i](value); } catch (e) { log('error', 'plus', '설정 반영 오류: ' + e.message); } }
  }
  function transformersActive() {
    if (!S.enabled) return false;
    for (var i = 0; i < transformers.length; i++) { try { if (transformers[i].active()) return true; } catch (e) { /* ignore */ } }
    return false;
  }
  // 응답 객체를 편의 기능에 넘김 (채널·키워드 차단, 가장 많이 본 구간 수집). 바뀐 게 있으면 true
  function runTransformers(obj, src) {
    var changed = false;
    for (var i = 0; i < transformers.length; i++) {
      var t = transformers[i];
      try { if (t.active() && t.run(obj, src)) changed = true; } catch (e) { log('error', 'plus', '응답 처리 오류 (' + (t.name || '?') + '): ' + e.message); }
    }
    return changed;
  }

  // ---------------------------------------------------------------------------
  // 함수 위장 (toString이 [native code]를 돌려주도록)
  // ---------------------------------------------------------------------------
  var fnToString = Function.prototype.toString;
  var disguised = new WeakMap();
  function disguise(fake, original) {
    disguised.set(fake, original);
    try { Object.defineProperty(fake, 'name', { value: original.name, configurable: true }); } catch (e) { /* ignore */ }
    try { Object.defineProperty(fake, 'length', { value: original.length, configurable: true }); } catch (e) { /* ignore */ }
    return fake;
  }
  var toStringProxy = function toString() {
    var o = disguised.get(this);
    return fnToString.call(typeof o === 'function' ? o : this);
  };
  disguised.set(toStringProxy, fnToString);
  try { Function.prototype.toString = toStringProxy; } catch (e) { /* ignore */ }

  // ===========================================================================
  // 재생 지연 타이머 줄이기 + 진단용 기록
  //   광고 차단이 감지되면 유튜브가 재생 시작을 늦추는 타이머를 겁니다.
  //   filters.json timers.boost 규칙에 맞는 타이머는 지연 시간을 줄이고,
  //   긴 타이머는 모두 기록해 두었다가 '재생 시작까지 걸린 시간' 로그에 함께 남깁니다.
  // ===========================================================================
  var nativeSetTimeout = W.setTimeout;
  var nativeClearTimeout = W.clearTimeout;
  var longTimers = [];
  function timerSig(fn) {
    if (typeof fn !== 'function') return '(문자열 코드)';
    try { return fnToString.call(fn).slice(0, 240).replace(/\s+/g, ' ').slice(0, 90); } catch (e) { return '?'; }
  }
  W.setTimeout = disguise(function setTimeout(fn, delay) {
    var d = +delay || 0;
    if (d >= F.timers.recordMinMs && S.enabled) {
      try {
        var sig = timerSig(fn), rule = null, b = F.timers.boost;
        for (var i = 0; i < b.length; i++) {
          var r = b[i];
          if (d >= (r.min || 0) && d <= (r.max || Infinity) && sig.indexOf(r.match || '') !== -1) { rule = r; break; }
        }
        longTimers.push({ t: now(), d: d, sig: sig, boosted: !!rule });
        if (longTimers.length > 40) longTimers.shift();
        if (rule) {
          arguments[1] = Math.max(1, Math.round(d * (rule.factor || 0)));
          log('info', 'timer', '지연 타이머 ' + d + 'ms → ' + arguments[1] + 'ms로 줄임: ' + sig);
        }
      } catch (e) { /* ignore */ }
    }
    return nativeSetTimeout.apply(this, arguments);
  }, nativeSetTimeout);

  // 유튜브가 새 iframe에서 원본 fetch 등을 꺼내 가로채기를 피하지 못하게 함
  (function guardFrames() {
    function fix(node) {
      if (!node || node.nodeName !== 'IFRAME' || !S.enabled) return;
      var w;
      try { w = node.contentWindow; } catch (e) { return; }
      if (!w) return;
      var props = F.frameGuard.props;
      for (var i = 0; i < props.length; i++) {
        try { if (w[props[i]] !== W[props[i]]) w[props[i]] = W[props[i]]; } catch (e) { /* 다른 출처 iframe */ }
      }
    }
    var NP = Node.prototype, EP = Element.prototype;
    ['appendChild', 'insertBefore', 'replaceChild'].forEach(function (m) {
      var orig = NP[m];
      if (!orig) return;
      NP[m] = disguise(function () { var r = orig.apply(this, arguments); fix(arguments[0]); return r; }, orig);
    });
    ['append', 'prepend', 'after', 'before'].forEach(function (m) {
      var orig = EP[m];
      if (!orig) return;
      EP[m] = disguise(function () { var r = orig.apply(this, arguments); for (var i = 0; i < arguments.length; i++) fix(arguments[i]); return r; }, orig);
    });
  })();

  // ===========================================================================
  // 페이지 감시 스크립트 무력화 (www.youtube.com)
  //   - 유튜브 페이지에 들어 있는 fetch 감시 인라인 스크립트를 실행 전에 비움 (uBO: rmnt script window,"fetch")
  //   - 유튜브가 '비정상(광고 차단) 감지' 때 실행하는 처리 함수를 빈 함수로 바꿈 (uBO: Promise.then onAbnormalityDetected)
  // ===========================================================================
  function hostIn(list) { return list.indexOf(location.hostname) !== -1; }

  var ttPolicy = null;
  function trustedScript(text) {
    try {
      if (!ttPolicy && W.trustedTypes && W.trustedTypes.createPolicy) ttPolicy = W.trustedTypes.createPolicy('glide', { createScript: function (x) { return x; } });
    } catch (e) { /* 정책 이름이 막힌 경우 */ }
    return ttPolicy ? ttPolicy.createScript(text) : text;
  }

  (function stripInlineScripts() {
    var needles = F.pageScripts.removeInlineContaining;
    if (!needles.length || !hostIn(F.pageScripts.hosts) || typeof MutationObserver !== 'function') return;
    var mo = new MutationObserver(function (records) {
      if (!S.enabled) return;
      for (var i = 0; i < records.length; i++) {
        var added = records[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var n = added[j];
          if (n.nodeName !== 'SCRIPT' || n.src) continue;
          var text = n.textContent || '';
          for (var k = 0; k < needles.length; k++) {
            if (text.indexOf(needles[k]) !== -1) {
              // 유튜브는 Trusted Types 정책이라 스크립트 내용을 그냥 바꿀 수 없음:
              // 실행되지 않는 종류로 바꾸고(이 속성은 허용됨), 가능하면 Glide 정책으로 내용도 비움
              n.type = 'text/plain';
              try { n.textContent = trustedScript(''); } catch (e) { /* 종류만 바꿔도 실행 안 됨 */ }
              log('info', 'page', '감시 스크립트 무력화 (' + needles[k] + ', ' + text.length + '자)');
              break;
            }
          }
        }
      }
    });
    mo.observe(document, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', function () { mo.disconnect(); }, { once: true });
  })();

  (function blockPromiseHandlers() {
    var names = F.pageScripts.blockPromiseHandlers;
    if (!names.length || !hostIn(F.pageScripts.hosts)) return;
    var origThen = Promise.prototype.then;
    var verdict = new WeakMap(); // 함수별 판정 캐시 (같은 콜백을 매번 문자열로 바꾸지 않도록)
    var noop = function () {};
    Promise.prototype.then = disguise(function then(onFulfilled) {
      if (typeof onFulfilled === 'function' && S.enabled) {
        var bad = verdict.get(onFulfilled);
        if (bad === undefined) {
          bad = false;
          try {
            var src = fnToString.call(onFulfilled);
            for (var i = 0; i < names.length; i++) if (src.indexOf(names[i]) !== -1) { bad = true; break; }
          } catch (e) { /* ignore */ }
          verdict.set(onFulfilled, bad);
          if (bad) log('info', 'page', '비정상 감지 처리 함수를 무력화 (' + names.join(',') + ')');
        }
        if (bad) {
          var args = Array.prototype.slice.call(arguments);
          args[0] = noop;
          return origThen.apply(this, args);
        }
      }
      return origThen.apply(this, arguments);
    }, origThen);
  })();

  // ===========================================================================
  // 재생 멈춤 복구 (www.youtube.com)
  //   uBlock Origin quick-fixes(2026-11-17)의 유튜브 스크립트를 옮긴 것 (uAssets, GPLv3).
  //   광고 데이터를 지우면 유튜브가 광고를 끼워 보내는 스트림(USDAI·SABR)에서 재생이 멈출 수 있음.
  //   유튜브 내부 신호(재생 중단 알림, 특정 스트리밍 메시지)가 왔고 버퍼 0.00 s·해상도 0x0으로
  //   실제로 멈춘 게 확인될 때만, 요청에 marker를 붙여 다시 불러옴 → 서버가 광고 없는 스트림을 줌.
  //   marker는 ytcfg INNERTUBE_CONTEXT.client.userAgent에 붙이고, JSON.stringify 단계에서
  //   해당 marker의 요청 수정(edits)을 적용함. 안 되면 다음 marker로, 다 쓰면 원래대로.
  // ===========================================================================
  var RC = { ready: false, base: [], list: [], flagged: false, origUA: null, marker: '', lastCheck: 0, reloads: 0, pollUntil: 0 };
  function rcActive() { return S.enabled && S.prune && F.recovery.enabled && hostIn(F.recovery.hosts) && !isPremium(); }
  function isPremium() {
    try {
      var d = W.ytInitialData;
      if (d && d.topbar && d.topbar.desktopTopbarRenderer && getPath(d.topbar.desktopTopbarRenderer, ['logo', 'topbarLogoRenderer', 'iconImage', 'iconType']) === 'YOUTUBE_PREMIUM_LOGO') return true;
      var m = document.getElementById('masthead');
      return !!(m && m.getAttribute('logo-type') === 'YOUTUBE_PREMIUM_LOGO');
    } catch (e) { return false; }
  }
  function innertubeClient() {
    try { return W.ytcfg.data_.INNERTUBE_CONTEXT.client; } catch (e) { return null; }
  }
  function rcInit() {
    if (RC.ready || !hostIn(F.recovery.hosts)) return;
    var c = innertubeClient();
    if (!c || typeof c.userAgent !== 'string') return; // ytcfg가 아직 없음: 신호·페이지 준비 때 다시 시도
    RC.origUA = c.userAgent;
    RC.base = F.recovery.markers.slice();
    RC.list = RC.base.slice();
    RC.ready = true;
  }
  function setMarker(m) {
    var c = innertubeClient();
    if (!c || typeof RC.origUA !== 'string') return;
    var head = RC.origUA.match(/Mozilla\/5\.0 \([^)]+/);
    c.userAgent = m && head ? RC.origUA.replace(head[0], head[0] + '; ' + m) : RC.origUA;
    RC.marker = m || '';
  }
  function rcSnapshot() {
    var p = document.getElementById('movie_player'), s = { p: p };
    if (!p) return s;
    try { s.resp = p.getPlayerResponse && p.getPlayerResponse(); } catch (e) { /* ignore */ }
    try { s.stats = p.getStatsForNerds && p.getStatsForNerds(); } catch (e) { /* ignore */ }
    try { s.prog = p.getProgressState && p.getProgressState(); } catch (e) { /* ignore */ }
    try { var o = p.getPlayerStateObject && p.getPlayerStateObject(); s.buffering = !!(o && o.isBuffering); } catch (e) { /* ignore */ }
    return s;
  }
  function rcStuck(s) {
    return !!s.buffering && !!s.stats && s.stats.buffer_health_seconds === '0.00 s' && s.stats.resolution === '0x0' && RC.list.length > 0;
  }
  // 유튜브 내부의 '멈춤' 신호 (uBO의 i())
  function rcSignal(why) {
    if (!RC.ready || RC.flagged || !rcActive()) return;
    var s = rcSnapshot();
    if (!s.p || !rcStuck(s)) return;
    var track = getPath(s.resp, ['playbackTracking', 'videostatsPlaybackUrl', 'baseUrl']);
    if (typeof track === 'string' && track.indexOf('reloadxhr') !== -1) RC.list = RC.list.slice(1);
    RC.flagged = true; RC.flagVid = urlVideoId() || '';
    log('warn', 'start', '재생 멈춤 신호 (' + why + ') · ' + nerdStats(s.p));
    // 페이지를 다 불러오기 전(DOMContentLoaded 전)에 영상을 다시 불러오면 플레이어가 아예 멈춤(2026-11-20 엣지 실측).
    // uBO도 신호 때는 표시만 하고 DOMContentLoaded 뒤 상태 확인에서 다시 불러옴 → 그때 rcCheck (아래 DOMContentLoaded 처리)
    if (document.readyState !== 'loading') nativeSetTimeout(rcCheck, 0);
  }
  function rcReload(p, vid, start, why) {
    RC.reloads++;
    log('warn', 'start', '"' + (RC.marker || '기본') + '" 방식으로 영상을 다시 불러옴 (' + why + ', ' + start + '초부터, ' + RC.reloads + '번째)');
    try { p.loadVideoById(vid, start); } catch (e) { log('error', 'start', '다시 불러오기 실패: ' + e.message); }
    var polling = RC.pollUntil > 0;
    RC.pollUntil = now() + 20000;
    if (!polling) nativeSetTimeout(rcPoll, 500);
  }
  // 다시 불러온 뒤에는 재생 불가 응답처럼 미디어 이벤트가 하나도 안 오는 경우가 있어(2026-11-20 엣지 실측: "channel" 방식 → UNPLAYABLE 화면),
  // 20초 동안 0.5초마다 상태를 확인해 다음 방식으로 넘어가게 함 (uBO는 화면이 바뀔 때마다 확인)
  function rcPoll() {
    if (!RC.pollUntil || now() > RC.pollUntil) { RC.pollUntil = 0; return; }
    var p = document.getElementById('movie_player');
    try { if (p && p.getPlayerState && p.getPlayerState() === 1) { RC.pollUntil = 0; return; } } catch (e) { /* ignore */ }
    try { rcCheck(); } catch (e) { /* ignore */ }
    nativeSetTimeout(rcPoll, 500);
  }
  // 상태 확인 (uBO의 e()). 페이지 변화 대신 미디어 이벤트·신호·응답 처리 때 호출
  function rcCheck() {
    if (!RC.ready || !rcActive()) return;
    var s = rcSnapshot(), p = s.p, href = location.href;
    if (!p || href.indexOf('/watch?') === -1) { RC.list = RC.base.slice(); return; }
    var resp = s.resp, prog = s.prog, stats = s.stats;
    var live = !!getPath(resp, ['videoDetails', 'isLive']);
    if (!((prog && prog.duration > 0 && (prog.loaded < prog.duration || prog.duration - prog.current > 1)) || live)) return;
    if (!stats || String(stats.debug_info || '').indexOf('SSAP, AD') === 0) return; // 서버 삽입 광고 재생 중: 3층에서 처리
    var vid = getPath(resp, ['videoDetails', 'videoId']);
    var start = getPath(resp, ['playerConfig', 'playbackStartConfig', 'startSeconds']) || parseInt(new URLSearchParams(location.search).get('t'), 10) || 0;
    var es = getPath(resp, ['playabilityStatus', 'errorScreen']);
    var runs = nativeStringify(getPath(es, ['playerErrorMessageRenderer', 'subreason', 'runs']) || getPath(es, ['playerInterstitialRenderer', 'content', 'interstitialViewModel', 'description', 'commandRuns'])) || '';
    var unplayable = getPath(resp, ['playabilityStatus', 'status']) === 'UNPLAYABLE' && !getPath(es, ['playerErrorMessageRenderer', 'playerCaptchaViewModel']) &&
      runs.indexOf('WEB_PAGE_TYPE_UNKNOWN') !== -1 && runs.indexOf('https://support.google.com/youtube/answer/3037019') !== -1;
    if (unplayable) {
      RC.list = RC.list.slice(1);
      setMarker(RC.list.length ? RC.list[0] : '');
      RC.flagged = false;
      rcReload(p, vid, start, '재생 불가 응답');
    } else if (RC.list.length === 0) {
      if (RC.marker) log('warn', 'start', '모든 방식을 써 봤지만 해결되지 않아 기본 방식으로 돌아감');
      RC.flagged = false;
      setMarker('');
    } else if (RC.flagged && RC.flagVid && RC.flagVid !== (urlVideoId() || '')) {
      RC.flagged = false; // 다른 영상으로 넘어감
    } else if (RC.flagged && rcStuck(s)) {
      setMarker(RC.list[0]);
      RC.flagged = false;
      rcReload(p, vid, start, '멈춤');
    } else if (!RC.flagged && prog && prog.current - start > 0.1 && prog.current - start < 5 && href.indexOf('&list=') !== -1) {
      // 다시 불러온 뒤 재생목록 연결이 끊긴 경우 되살림 (uBO와 같음)
      try {
        if (p.getPlaylistId && p.getPlaylistId() === null) {
          var mgr = document.querySelector('yt-playlist-manager');
          var data = mgr && mgr.getPlaylistData && mgr.getPlaylistData();
          if (data) {
            if (mgr.setPlaylistData) mgr.setPlaylistData(data);
            if (mgr.setPlayerPlaybackControlData) mgr.setPlayerPlaybackControlData({ playlistPanelRenderer: data });
            log('info', 'start', '재생목록 연결 복구');
          }
        }
      } catch (e) { /* ignore */ }
    }
  }
  function rcCheckSoon() {
    if (!RC.ready) return;
    var t = now();
    if (t - RC.lastCheck < 250) return;
    RC.lastCheck = t;
    rcCheck();
  }

  // 요청 수정: marker가 붙은 영상 정보 요청에만 적용 (uBO trusted-edit-inbound-object JSON.stringify)
  function rcEdit(v) {
    var ua = getPath(v, ['context', 'client', 'userAgent']);
    if (typeof ua !== 'string') return false;
    var changed = false;
    if (v.attestationRequest !== undefined) {
      var eds = F.recovery.edits;
      for (var i = 0; i < eds.length; i++) {
        var ed = eds[i];
        if (ua.indexOf(ed.marker) === -1) continue;
        var target = ed.path ? getPath(v, splitPath(ed.path)) : v;
        if (!target || typeof target !== 'object') continue;
        var ok = true;
        for (var k in (ed.if || {})) if (target[k] !== ed.if[k]) { ok = false; break; }
        if (!ok) continue;
        for (var m in (ed.merge || {})) target[m] = ed.merge[m];
        changed = true;
      }
      var cpc = getPath(v, ['playbackContext', 'contentPlaybackContext']);
      if (F.recovery.markerPattern && F.recovery.refererSuffix && cpc && new RegExp(F.recovery.markerPattern).test(ua)) {
        var ref = typeof cpc.referer === 'string' ? cpc.referer : '';
        if (ref.slice(-F.recovery.refererSuffix.length) !== F.recovery.refererSuffix) { cpc.referer = ref + F.recovery.refererSuffix; changed = true; }
      }
      if (changed) log('info', 'start', '영상 정보 요청에 "' + RC.marker + '" 방식 적용 [' + (v.videoId || '?') + ']');
    }
    // 댓글 작성 요청에는 marker를 빼서 보냄
    if (v.createCommentParams !== undefined && F.recovery.markerPattern) {
      var cleaned = ua.replace(new RegExp('; (' + F.recovery.markerPattern + ')\\b'), '');
      if (cleaned !== ua) { v.context.client.userAgent = cleaned; changed = true; }
    }
    return changed;
  }
  var hookedStringify = disguise(function stringify(value) {
    if (RC.marker && value && typeof value === 'object' && value.context !== undefined && (value.attestationRequest !== undefined || value.createCommentParams !== undefined)) {
      try {
        var copy = nativeParse(nativeStringify(value)); // 유튜브가 가진 원본 객체는 건드리지 않음
        if (rcEdit(copy)) {
          var args = Array.prototype.slice.call(arguments);
          args[0] = copy;
          return nativeStringify.apply(this, args);
        }
      } catch (e) { log('error', 'start', '요청 수정 실패: ' + e.message); }
    }
    return nativeStringify.apply(this, arguments);
  }, nativeStringify);
  try { JSON.stringify = hookedStringify; } catch (e) { /* ignore */ }

  // 유튜브 내부 신호 받기 (uBO: Map.prototype.has / Array.prototype.push 프록시). 가벼운 함수 래퍼로 구현
  (function hookSignals() {
    if (!hostIn(F.recovery.hosts)) return;
    var origHas = Map.prototype.has;
    Map.prototype.has = disguise(function has(key) {
      if (key === F.recovery.snackbarKey && !RC.flagged) { try { if (!RC.ready) rcInit(); if (RC.ready) rcSignal('재생 중단 알림'); } catch (e) { /* ignore */ } }
      return origHas.apply(this, arguments);
    }, origHas);
    var origPush = Array.prototype.push;
    Array.prototype.push = disguise(function push(item) {
      // 형식 배열(Uint8Array 등)만 먼저 거름 → 거의 모든 호출은 바로 통과.
      // ArrayBuffer.isView는 게터를 부르지 않음: 아무 객체에나 .length를 읽으면 유튜브가 push 하는 브라우저 객체에서
      // 'Illegal invocation'이 나 www.youtube.com 초기화가 멈추고 빈 화면이 됐음 (2026-11-20, PC 확장 시험에서 발견)
      if (item !== null && typeof item === 'object' && ArrayBuffer.isView(item) && (item.length === 104 || item.length === 105) && !RC.flagged &&
          F.recovery.umpLengths.indexOf(item.length) !== -1) {
        try {
          if (item.constructor && item.constructor.name === 'Uint8Array' && item.buffer && item.buffer.byteLength === item.length) { if (!RC.ready) rcInit(); if (RC.ready) rcSignal('스트리밍 메시지 ' + item.length + 'B'); }
        } catch (e) { /* ignore */ }
      }
      return origPush.apply(this, arguments);
    }, origPush);
  })();

  // ===========================================================================
  // 1층: 광고 데이터 제거
  // ===========================================================================
  var videoMeta = new Map(); // videoId → { len, ranges:[{s,e,done}] }
  var countedVideos = new Map(); // videoId → time (중복 집계 방지)
  var suspectSeen = {};

  function getPath(obj, path) {
    var o = obj;
    for (var i = 0; i < path.length; i++) {
      if (o === null || typeof o !== 'object') return undefined;
      o = o[path[i]];
    }
    return o;
  }
  function deletePath(obj, path) {
    var parent = path.length > 1 ? getPath(obj, path.slice(0, -1)) : obj;
    var key = path[path.length - 1];
    if (parent && typeof parent === 'object' && Object.prototype.hasOwnProperty.call(parent, key)) {
      var removed = parent[key];
      delete parent[key];
      return { removed: removed };
    }
    return null;
  }

  function rememberVideo(base) {
    var vd = base && base.videoDetails;
    if (!vd || !vd.videoId) return null;
    var m = videoMeta.get(vd.videoId) || { len: 0 };
    if (vd.lengthSeconds) m.len = +vd.lengthSeconds;
    if (vd.channelId) { m.channelId = vd.channelId; m.author = vd.author || m.author; }
    videoMeta.set(vd.videoId, m);
    if (videoMeta.size > 50) videoMeta.delete(videoMeta.keys().next().value);
    return vd.videoId;
  }

  // 기록 모드(디버그): 지우기 전 광고 데이터의 구조를 요약해서 남김. 유튜브 변화를 실제 데이터로 분석하기 위함
  var traced = {};
  function traceAds(base, src, vid) {
    if (!S.debug || !vid || traced[vid + src]) return;
    traced[vid + src] = 1;
    var parts = [];
    try {
      var pl = base.adPlacements;
      if (Array.isArray(pl)) {
        var kinds = {};
        pl.forEach(function (x) {
          var c = getPath(x, ['adPlacementRenderer', 'config', 'adPlacementConfig']) || {};
          var o = c.adTimeOffset || {};
          var k = String(c.kind || '?').replace('AD_PLACEMENT_KIND_', '') + (o.offsetStartMilliseconds !== undefined ? '@' + o.offsetStartMilliseconds + '~' + o.offsetEndMilliseconds : '');
          kinds[k] = (kinds[k] || 0) + 1;
        });
        parts.push('adPlacements: ' + Object.keys(kinds).slice(0, 16).map(function (k) { return k + (kinds[k] > 1 ? '×' + kinds[k] : ''); }).join(' '));
      }
      var sl = base.adSlots;
      if (Array.isArray(sl)) {
        var types = {};
        sl.forEach(function (x) {
          var md = getPath(x, ['adSlotRenderer', 'adSlotMetadata']) || {};
          var k = String(md.slotType || '?').replace('SLOT_TYPE_', '') + '/' + String(md.slotPhysicalPosition || '-') + '/' +
            Object.keys(getPath(x, ['adSlotRenderer', 'fulfillmentContent', 'fulfilledLayout']) || {}).join('+');
          types[k] = (types[k] || 0) + 1;
        });
        parts.push('adSlots: ' + Object.keys(types).map(function (k) { return k + (types[k] > 1 ? '×' + types[k] : ''); }).join(' '));
      }
      var sd = base.streamingData;
      if (sd) parts.push('스트림: ' + (sd.serverAbrStreamingUrl ? 'SABR' : 'URL') + (sd.adaptiveFormats ? ' 적응형 ' + sd.adaptiveFormats.length : ''));
      if (base.playerConfig) parts.push('playerConfig: ' + Object.keys(base.playerConfig).join(','));
      parts.push('최상위: ' + Object.keys(base).join(','));
    } catch (e) { parts.push('요약 실패 ' + e.message); }
    log('debug', 'trace', '응답 구조 (' + src + ') [' + vid + '] ' + parts.join(' · '));
  }

  function checkSuspects(base, where) {
    if (!C.suspectRe) return;
    for (var k in base) {
      if (C.pruneKeySet[k] || suspectSeen[k]) continue;
      if (C.suspectRe.test(k)) {
        suspectSeen[k] = 1;
        log('warn', 'data', '처리하지 않는 광고 의심 항목 발견: "' + k + '" (' + where + '). 광고가 새면 filters.json prune.keys에 추가 검토');
      }
    }
  }

  // 배열 안의 광고 항목(피드 광고 등) 제거
  function removeAdItems(root) {
    if (!C.items.length) return null;
    var removed = {}, total = 0, visited = 0;
    var stack = [root];
    while (stack.length) {
      var o = stack.pop();
      if (++visited > 400000) break;
      if (Array.isArray(o)) {
        for (var i = o.length - 1; i >= 0; i--) {
          var it = o[i];
          if (it && typeof it === 'object') {
            var hit = matchItem(it);
            if (hit) { o.splice(i, 1); removed[hit] = (removed[hit] || 0) + 1; total++; continue; }
            stack.push(it);
          }
        }
      } else {
        for (var k in o) {
          var v = o[k];
          if (v && typeof v === 'object') stack.push(v);
        }
      }
    }
    return total ? { total: total, by: removed } : null;
  }
  function matchItem(it) {
    for (var j = 0; j < C.items.length; j++) {
      var r = C.items[j];
      var v = getPath(it, r.path);
      if (v === undefined) continue;
      if (r.value === undefined || String(v) === r.value) return r.label;
    }
    return null;
  }

  /**
   * 객체에서 광고 항목을 제거. 반환값: 바뀐 게 있으면 true
   * @param {*} obj 파싱된 응답
   * @param {string} src 출처 (로그용)
   * @param {boolean} scanItems 피드 광고 항목까지 훑을지
   */
  function pruneObject(obj, src, scanItems) {
    if (!obj || typeof obj !== 'object') return false;
    var changed = false;
    var list = Array.isArray(obj) ? obj : [obj];
    var adsRemoved = 0, keysRemoved = [], videoId = null;

    for (var i = 0; i < list.length; i++) {
      var top = list[i];
      if (!top || typeof top !== 'object') continue;
      for (var r = 0; r < C.roots.length; r++) {
        var base = C.roots[r].length ? getPath(top, C.roots[r]) : top;
        if (!base || typeof base !== 'object' || Array.isArray(base)) continue;
        var vidHere = base.videoDetails && base.videoDetails.videoId;
        if (vidHere && C.keys.some(function (kp) { return getPath(base, kp) !== undefined; })) traceAds(base, src, vidHere);
        for (var k = 0; k < C.keys.length; k++) {
          var res = deletePath(base, C.keys[k]);
          if (!res) continue;
          changed = true;
          var name = C.keys[k].join('.');
          var rem = res.removed;
          if (name === 'adPlacements' && Array.isArray(rem)) adsRemoved += rem.length;
          else if (name === 'adSlots' && Array.isArray(rem) && !adsRemoved) adsRemoved += rem.length;
          keysRemoved.push(name + (Array.isArray(rem) ? '(' + rem.length + ')' : ''));
        }
        var vid = rememberVideo(base);
        if (vid) { videoId = vid; nativeSetTimeout(rcCheck, 500); }
        if (base.videoDetails || base.playabilityStatus) checkSuspects(base, src);
      }
    }

    if (keysRemoved.length) {
      log('info', 'data', '광고 데이터 제거 (' + src + '): ' + keysRemoved.join(', ') + (videoId ? ' [' + videoId + ']' : ''));
      var key = videoId || src;
      var last = countedVideos.get(key);
      if (adsRemoved && (!last || now() - last > 20000)) {
        countedVideos.set(key, now());
        if (countedVideos.size > 100) countedVideos.delete(countedVideos.keys().next().value);
        stat('pruned', adsRemoved, adsRemoved * F.stats.secondsPerAd);
      }
    }

    if (scanItems) {
      var items = removeAdItems(obj);
      if (items) {
        changed = true;
        log('info', 'data', '피드·화면 광고 항목 ' + items.total + '개 제거 (' + src + '): ' + Object.keys(items.by).map(function (k) { return k + '×' + items.by[k]; }).join(', '));
        stat('feed', items.total, 0);
      }
    }
    return changed;
  }

  // 재생 중 광고 지점에서 따로 받아오는 중간 광고 요청 (/player/ad_break)
  function logAdBreak(text, pruned) {
    var keys = '?';
    try { var o = nativeParse(text.replace(/^\)\]\}'\n?/, '')); keys = Object.keys(o).join(','); } catch (e) { /* ignore */ }
    log(pruned ? 'info' : 'warn', 'data', '중간 광고 요청(ad_break) 응답 ' + (pruned ? '처리함' : '그대로 통과') + ' · 남은 항목: ' + keys);
  }
  function urlMatches(url) {
    if (!url) return false;
    var p = F.prune.urlPatterns;
    for (var i = 0; i < p.length; i++) if (url.indexOf(p[i]) !== -1) return true;
    return false;
  }
  function shortUrl(url) {
    try { var u = new URL(url, location.href); return u.pathname; } catch (e) { return String(url).slice(0, 80); }
  }

  // 텍스트 응답 처리. 바뀌지 않으면 null
  function pruneText(text, src) {
    if (typeof text !== 'string') return null;
    var doPrune = on('prune') && !!C.needleRe && C.needleRe.test(text);
    var doPlus = transformersActive();
    if (!doPrune && !doPlus) return null;
    var prefix = '';
    var body = text;
    if (body.slice(0, 4) === ")]}'") { var nl = body.indexOf('\n'); prefix = body.slice(0, nl + 1); body = body.slice(nl + 1); }
    var obj;
    try { obj = nativeParse(body); } catch (e) { return null; }
    var changed = doPrune && pruneObject(obj, src, !!(C.itemNeedleRe && C.itemNeedleRe.test(body)));
    if (doPlus && runTransformers(obj, src)) changed = true;
    if (!changed) return null;
    return prefix + nativeStringify(obj);
  }

  // --- JSON.parse ---
  var hookedParse = disguise(function parse(text, reviver) {
    var r = nativeParse.apply(this, arguments);
    if (r !== null && typeof r === 'object' && on('prune')) {
      try { inspectParsed(r, text); } catch (e) { log('error', 'data', 'JSON.parse 처리 오류: ' + e.message); }
    }
    return r;
  }, nativeParse);
  try { JSON.parse = hookedParse; } catch (e) { /* ignore */ }

  function hasPlayerKeys(o) {
    for (var r = 0; r < C.roots.length; r++) {
      var base = C.roots[r].length ? getPath(o, C.roots[r]) : o;
      if (!base || typeof base !== 'object') continue;
      for (var k = 0; k < C.keys.length; k++) if (getPath(base, C.keys[k]) !== undefined) return true;
    }
    return false;
  }
  function inspectParsed(r, text) {
    var list = Array.isArray(r) ? r : [r];
    var hit = false;
    for (var i = 0; i < list.length && i < 8; i++) if (list[i] && typeof list[i] === 'object' && hasPlayerKeys(list[i])) { hit = true; break; }
    var scan = typeof text === 'string' && text.length > 2000 && C.itemNeedleRe && C.itemNeedleRe.test(text);
    if (hit || scan) pruneObject(r, 'JSON.parse', scan);
  }

  // --- fetch ---
  if (typeof nativeFetch === 'function') {
    var hookedFetch = disguise(function fetch(input, init) {
      var p = nativeFetch.apply(W, arguments);
      var url;
      try { url = typeof input === 'string' ? input : (input && input.url) || String(input); } catch (e) { url = ''; }
      if (!urlMatches(url) || (!on('prune') && !transformersActive())) return p;
      return p.then(function (res) {
        if (!res || res.type === 'opaque' || res.bodyUsed) return res;
        return res.clone().text().then(function (text) {
          // Glide 가 직접 부른 요청(init.glideOwn)은 표시를 붙임 → 홈에서 노래 빼기 등이 음악 탭·추천 탭 목록은 건드리지 않음
          var out = pruneText(text, 'fetch ' + shortUrl(url) + (init && init.glideOwn ? ' #glide' : ''));
          if (url.indexOf('/ad_break') !== -1) logAdBreak(out !== null ? out : text, out !== null);
          if (out === null) return res;
          var nr = new NativeResponse(out, { status: res.status, statusText: res.statusText, headers: res.headers });
          try {
            Object.defineProperties(nr, {
              url: { value: res.url }, type: { value: res.type }, redirected: { value: res.redirected }
            });
          } catch (e) { /* ignore */ }
          return nr;
        }, function () { return res; });
      });
    }, nativeFetch);
    try { W.fetch = hookedFetch; } catch (e) { /* ignore */ }
  }

  // --- XMLHttpRequest ---
  (function hookXHR() {
    var XHR = W.XMLHttpRequest;
    if (!XHR) return;
    var proto = XHR.prototype;
    var urls = new WeakMap(), cache = new WeakMap();
    var origOpen = proto.open;
    proto.open = disguise(function open(method, url) {
      urls.set(this, String(url));
      cache.delete(this);
      return origOpen.apply(this, arguments);
    }, origOpen);

    var dText = Object.getOwnPropertyDescriptor(proto, 'responseText');
    var dResp = Object.getOwnPropertyDescriptor(proto, 'response');
    if (!dText || !dResp) return;

    function processed(xhr) {
      if (xhr.readyState !== 4) return null;
      if (cache.has(xhr)) return cache.get(xhr);
      var url = urls.get(xhr);
      var result = null;
      if (urlMatches(url) && (on('prune') || transformersActive())) {
        var type = xhr.responseType;
        try {
          if (type === '' || type === 'text') {
            var out = pruneText(dText.get.call(xhr), 'xhr ' + shortUrl(url));
            if (out !== null) result = out;
          } else if (type === 'json') {
            var obj = dResp.get.call(xhr);
            if (obj && typeof obj === 'object') {
              var ch = on('prune') && pruneObject(obj, 'xhr ' + shortUrl(url), true);
              if (transformersActive() && runTransformers(obj, 'xhr ' + shortUrl(url))) ch = true;
              if (ch) result = obj;
            }
          }
        } catch (e) { log('error', 'data', 'XHR 처리 오류: ' + e.message); }
      }
      cache.set(xhr, result);
      return result;
    }
    Object.defineProperty(proto, 'responseText', {
      configurable: true, enumerable: dText.enumerable,
      get: disguise(function () {
        var t = this.responseType;
        if (t === '' || t === 'text') { var p = processed(this); if (p !== null) return p; }
        return dText.get.call(this);
      }, dText.get)
    });
    Object.defineProperty(proto, 'response', {
      configurable: true, enumerable: dResp.enumerable,
      get: disguise(function () {
        var t = this.responseType;
        if (t === '' || t === 'text' || t === 'json') { var p = processed(this); if (p !== null) return p; }
        return dResp.get.call(this);
      }, dResp.get)
    });
  })();

  // --- ytInitialPlayerResponse 같은 전역 변수 ---
  F.prune.globals.forEach(trapGlobal);
  function trapGlobal(name) {
    var value = W[name];
    if (value && typeof value === 'object' && on('prune')) pruneObject(value, name, true);
    try {
      Object.defineProperty(W, name, {
        configurable: true, enumerable: true,
        get: function () { return value; },
        set: function (v) {
          if (v && typeof v === 'object' && on('prune')) {
            try { pruneObject(v, name, true); } catch (e) { log('error', 'data', name + ' 처리 오류: ' + e.message); }
          }
          if (v && typeof v === 'object' && transformersActive()) runTransformers(v, name);
          value = v;
        }
      });
    } catch (e) { log('error', 'data', name + ' 가로채기 실패: ' + e.message); }
  }

  // ===========================================================================
  // 감지용 CSS 애니메이션 (반복 감시 없이 요소 등장/클래스 변화를 이벤트로 받음)
  // ===========================================================================
  var ANIM = { adOn: 'glide-x-ad-on', adOff: 'glide-x-ad-off', adUi: 'glide-x-ad-ui', skip: 'glide-x-skip', warn: 'glide-x-warn' };
  var detectStyle = null, cosmeticStyle = null;

  function styleEl(id) {
    var s = document.createElement('style');
    s.setAttribute('data-glide', id);
    return s;
  }
  function mountStyle(s) {
    var parent = document.head || document.documentElement;
    if (parent && s.parentNode !== parent) parent.appendChild(s);
  }
  function rulesFor(selectors, body) {
    // 선택자 하나가 틀려도 나머지가 살도록 한 줄에 하나씩
    return selectors.map(function (s) { return s + '{' + body + '}'; }).join('\n');
  }

  function updateDetectStyle() {
    if (!detectStyle) detectStyle = styleEl('d');
    var css = '';
    var kf = '{from{opacity:1}to{opacity:1}}';
    css += '@keyframes ' + ANIM.adOn + kf + '@keyframes ' + ANIM.adOff + kf + '@keyframes ' + ANIM.adUi + kf + '@keyframes ' + ANIM.skip + kf + '@keyframes ' + ANIM.warn + kf + '\n';
    if (on('skip')) {
      var ps = F.player.selector;
      var adSel = C.adClasses.map(function (c) { return ps + '.' + c; });
      var notSel = ps + C.adClasses.map(function (c) { return ':not(.' + c + ')'; }).join('');
      css += rulesFor(adSel, 'animation:' + ANIM.adOn + ' 1ms') + '\n';
      css += notSel + '{animation:' + ANIM.adOff + ' 1ms}\n';
      css += rulesFor(F.player.skipSelectors, 'animation:' + ANIM.skip + ' 1ms') + '\n';
      css += rulesFor(F.player.adUiSelectors.map(function (x) { return ps + ' ' + x; }), 'animation:' + ANIM.adUi + ' 1ms') + '\n';
    }
    if (S.enabled) css += rulesFor(F.antiAdblock.selectors, 'animation:' + ANIM.warn + ' 1ms') + '\n';
    detectStyle.textContent = css;
    mountStyle(detectStyle);
  }

  function updateCosmetic() {
    if (!cosmeticStyle) cosmeticStyle = styleEl('c');
    if (!on('cosmetic')) { cosmeticStyle.textContent = ''; return; }
    var list = F.cssHide.common.concat(IS_MOBILE_SITE ? F.cssHide.mobile : F.cssHide.desktop);
    cosmeticStyle.textContent = rulesFor(list, 'display:none!important');
    mountStyle(cosmeticStyle);
  }

  function initStyles() {
    updateDetectStyle();
    updateCosmetic();
    if (document.readyState === 'loading') {
      // 문서 시작 시점에 <html>에 붙인 스타일은 파서가 지울 수 있어 문서 준비 때 다시 붙임
      document.addEventListener('DOMContentLoaded', function () { mountStyle(detectStyle); if (on('cosmetic')) mountStyle(cosmeticStyle); }, { once: true });
    }
  }

  // ===========================================================================
  // 3층: 자동 스킵 + 최대 배속
  // ===========================================================================
  var SK = {
    inAd: false, player: null, video: null, startedAt: 0, ads: 0, saved: 0, seen: null,
    contentRate: 1, rateKnown: false, lastRateChange: { prev: 1, t: 0 }, lastLoad: 0,
    contentMuted: false, contentVolume: 1, volKnown: false,
    appliedRate: 0, guardRate: 0, guardUntil: 0, restoreRate: 1, ssapCheck: 0, evidence: '',
    contentDur: 0, contentDurId: null, contentSrc: '', contentSrcId: null, noWeak: {}, ssapPoll: 0, recheck: 0,
    startPos: 0, muteGuardUntil: 0, waitLogged: 0
  };

  // 유튜브가 저장해 둔 음량 설정을 처음 값으로 사용 (첫 영상이 광고로 시작하는 경우 대비)
  (function readStoredVolume() {
    try {
      var raw = W.localStorage && localStorage.getItem('yt-player-volume');
      if (!raw) return;
      var outer = nativeParse(raw);
      var data = typeof outer.data === 'string' ? nativeParse(outer.data) : outer.data;
      if (data && typeof data.volume === 'number') {
        SK.contentVolume = Math.max(0, Math.min(1, data.volume / 100));
        SK.contentMuted = !!data.muted;
        SK.volKnown = true;
      }
    } catch (e) { /* ignore */ }
  })();

  function playerOf(el) { return el && el.closest ? el.closest(F.player.selector) : null; }
  function videoOf(player) { return player ? player.querySelector('video') : null; }
  function isAdShowing(player) {
    if (!player || !player.classList) return false;
    for (var i = 0; i < C.adClasses.length; i++) if (player.classList.contains(C.adClasses[i])) return true;
    return false;
  }
  function currentVideoId(player) {
    try { var d = player && player.getVideoData && player.getVideoData(); if (d && d.video_id) return d.video_id; } catch (e) { /* ignore */ }
    try {
      var u = new URL(location.href);
      var v = u.searchParams.get('v');
      if (v) return v;
      var m = u.pathname.match(/\/shorts\/([\w-]{6,})/);
      if (m) return m[1];
    } catch (e) { /* ignore */ }
    return null;
  }

  function setRate(v, rate) {
    var tries = [rate].concat(F.player.fallbackRates);
    for (var i = 0; i < tries.length; i++) {
      try { v.playbackRate = tries[i]; SK.appliedRate = tries[i]; return tries[i]; } catch (e) { /* 브라우저 한계 초과 → 다음 값 */ }
    }
    return 0;
  }

  // 광고 표시(클래스)만으로는 부족: 구간 이동 중 유튜브가 광고를 시도하다 실패하면 클래스만 잠깐 남고
  // 본편이 나오는 경우가 있음. 아래 근거 중 하나가 있어야 광고로 판정합니다.
  function adEvidence(player, v) {
    var sels = F.player.adUiSelectors;
    for (var i = 0; i < sels.length; i++) {
      var el;
      try { el = player.querySelector(sels[i]); } catch (e) { continue; }
      if (el && el.getClientRects().length) return 'UI ' + sels[i];
    }
    // 주소창 영상과 플레이어가 재생 중인 영상이 다르면 광고 (광고도 별도 영상 ID를 가짐)
    var urlId = location.pathname === '/watch' ? urlVideoId() : null;
    var dataId = null;
    try { var vd = player.getVideoData && player.getVideoData(); dataId = vd && vd.video_id; } catch (e) { /* ignore */ }
    if (urlId && dataId && urlId !== dataId) return '다른 영상 ID ' + dataId;
    try {
      var st = player.getStatsForNerds && player.getStatsForNerds();
      if (st && String(st.debug_info || '').indexOf('SSAP, AD') === 0) return 'SSAP';
    } catch (e) { /* ignore */ }
    // 약한 근거: 길이 차이. 영상 소스가 본편과 달라졌을 때만 인정 (구간 이동 중 광고 표시만 붙는 경우 방지)
    var key = urlId || dataId;
    var srcChanged = !!(v && SK.contentSrc && SK.contentSrcId === key && (v.currentSrc || v.src) !== SK.contentSrc);
    if (srcChanged && !SK.noWeak[key] && isFinite(v.duration) && v.duration > 0 && v.duration <= 180) {
      var meta = key && videoMeta.get(key);
      if (meta && meta.len && Math.abs(v.duration - meta.len) > 2.5) return '약함:길이 ' + v.duration.toFixed(1) + '초≠본편 ' + meta.len + '초';
      if (SK.contentDur && SK.contentDurId === key && Math.abs(v.duration - SK.contentDur) > 2.5) return '약함:길이 ' + v.duration.toFixed(1) + '초≠직전 본편 ' + SK.contentDur.toFixed(0) + '초';
    }
    return null;
  }

  var lastNoEvidence = 0, noEvTimer = 0, noEvReported = '';
  // 광고 표시가 계속되는데 근거를 못 찾으면, 플레이어 안의 광고 관련 클래스 이름을 로그로 남김
  // (유튜브가 광고 UI 이름을 바꾼 경우 filters.json player.adUiSelectors에 추가하면 됨)
  function scheduleNoEvidenceDiag(player) {
    if (noEvTimer) return;
    noEvTimer = nativeSetTimeout(function () {
      noEvTimer = 0;
      if (!isAdShowing(player) || SK.inAd) return;
      var v = videoOf(player);
      var ev = adEvidence(player, v);
      if (ev) { check(player, v, '지연 확인'); return; }
      var names = {};
      try {
        player.querySelectorAll('[class*="ad-"],[class*="-ad"],[class*="Ad"]').forEach(function (el) {
          String(el.className || '').split(/\s+/).forEach(function (c) { if (/ad/i.test(c) && c.indexOf('glide') === -1) names[c] = 1; });
        });
      } catch (e) { /* ignore */ }
      var list = Object.keys(names).slice(0, 20).join(' ');
      var key = (urlVideoId() || '') + list;
      if (key === noEvReported) return;
      noEvReported = key;
      var dataId = null;
      try { dataId = player.getVideoData().video_id; } catch (e) { /* ignore */ }
      log('warn', 'skip', '광고 표시가 ' + (F.player.noEvidenceDiagMs / 1000) + '초 넘게 있지만 광고 근거를 못 찾음 (영상 ' + (urlVideoId() || '-') + ' / 플레이어 ' + (dataId || '-') +
        ', 길이 ' + (v && isFinite(v.duration) ? v.duration.toFixed(1) : '-') + '초, ' + nerdStats(player) + '). 플레이어 안 광고 관련 클래스: ' + (list || '없음'));
    }, F.player.noEvidenceDiagMs);
  }
  // 광고가 계속되는 중인지: 광고 표시가 있거나, 서버 삽입 광고로 들어와서 아직 서버 삽입 광고 구간인 경우
  function adStillOn(player) {
    return isAdShowing(player) || (SK.inAd && SK.evidence.indexOf('SSAP') === 0 && ssapAd(player));
  }
  // 영상 요소에 아직 본편이 들어 있는지 (광고 영상으로 바뀌기 전 잠깐 동안). 이때 배속·이동을 하면 본편이 넘어감
  function stillContentMedia(player, v) {
    if (!v) return true;
    var key = urlVideoId() || currentVideoId(player);
    return !!(SK.contentSrc && SK.contentSrcId === key && (v.currentSrc || v.src) === SK.contentSrc);
  }
  function check(player, video, why) {
    if (!player || !isMainPlayer(player)) return;
    if (SK.inAd && SK.player && player !== SK.player) {
      if (SK.player.isConnected) return;
      exitAd(SK.player, SK.video, '플레이어 바뀜');
    }
    var v = video || videoOf(player);
    if (adStillOn(player) && on('skip')) {
      var ev = adEvidence(player, v);
      if (ev && ev.indexOf('SSAP') !== 0 && stillContentMedia(player, v)) {
        if (now() - SK.waitLogged > 5000) { SK.waitLogged = now(); log('info', 'skip', '광고 근거(' + ev + ')는 있지만 영상 요소에 아직 본편이 들어 있어 광고 영상으로 바뀔 때까지 기다림'); }
        if (SK.inAd) exitAd(player, v, '본편으로 돌아옴');
        clickSkip(player);
        return;
      }
      if (ev) { SK.evidence = ev; handleAd(player, v, why); return; }
      if (SK.inAd) { exitAd(player, v, '광고 근거 사라짐'); return; }
      if (now() - lastNoEvidence > 5000) { lastNoEvidence = now(); log('info', 'skip', '광고 표시는 있지만 실제 광고 근거가 없어 배속을 건드리지 않음 (' + why + ')'); }
      clickSkip(player);
      scheduleNoEvidenceDiag(player);
      return;
    }
    if (SK.inAd) exitAd(player, v, why);
  }

  function handleAd(player, v, why) {
    if (!v) return;
    var t = perf();
    if (!SK.inAd) {
      SK.inAd = true; SK.player = player; SK.video = v; SK.startedAt = t; SK.ads = 0; SK.saved = 0; SK.seen = {};
      // 광고 직전(0.3초 안)에 1배속으로 바뀐 것은 유튜브가 광고용으로 바꾼 것일 가능성이 커서 직전 값으로 기억
      if (SK.contentRate === 1 && t - SK.lastRateChange.t < 150) SK.contentRate = SK.lastRateChange.prev;
      SK.startPos = v.currentTime || 0;
      log('info', 'skip', '광고 재생 감지 (' + why + ', 근거: ' + SK.evidence + ') → 음소거·' + F.player.maxRate + '배속. 본편 배속 ' + SK.contentRate + 'x' + (SK.rateKnown ? '' : '(추정)') + ', 음소거 ' + SK.contentMuted);
    }
    var d = v.duration;
    var key = (v.currentSrc || v.src || '') + '|' + (isFinite(d) ? Math.round(d * 10) : 'x');
    var fresh = isFinite(d) && d > 0 && !SK.seen[key];
    if (fresh) { SK.seen[key] = 1; SK.ads++; }

    if (!v.muted) v.muted = true;
    if (SK.appliedRate === 0 || v.playbackRate !== SK.appliedRate) setRate(v, F.player.maxRate);

    if (START.vid && !START.reported) START.ad = true;
    var clicked = clickSkip(player);
    var ssap = false;
    if (now() - SK.ssapCheck > 400) { SK.ssapCheck = now(); ssap = trySsapSkip(player); }
    if (fresh && !ssap && F.player.seekToEnd) seekAdEnd(player, v, clicked);
  }

  // 서버가 본편 스트림에 끼워 넣은 광고(SSAP): 플레이어 API로 광고 끝 지점으로 이동
  function trySsapSkip(p) {
    var st = null, ps = null;
    try { st = p.getStatsForNerds && p.getStatsForNerds(); } catch (e) { /* ignore */ }
    if (!st || String(st.debug_info || '').indexOf('SSAP, AD') !== 0) return false;
    try { ps = p.getProgressState && p.getProgressState(); } catch (e) { /* ignore */ }
    if (ps && ps.duration > 0 && ps.current < ps.duration - 0.3 && typeof p.seekTo === 'function') {
      SK.saved += ps.duration - ps.current;
      try { p.seekTo(ps.duration); } catch (e) { return false; }
      log('info', 'skip', '서버 삽입 광고(SSAP) 끝으로 이동 ' + ps.current.toFixed(1) + '→' + ps.duration.toFixed(1) + '초');
      return true;
    }
    return false;
  }

  function clickSkip(root) {
    var n = 0;
    var sels = F.player.skipSelectors;
    for (var i = 0; i < sels.length; i++) {
      var els;
      try { els = (root || document).querySelectorAll(sels[i]); } catch (e) { continue; }
      for (var j = 0; j < els.length; j++) {
        try { els[j].click(); n++; } catch (e) { /* ignore */ }
      }
    }
    if (n) log('info', 'skip', '건너뛰기·닫기 버튼 ' + n + '개 클릭');
    return n;
  }

  // 본편 길이: 영상 정보 응답 → 직전에 본 본편 → 플레이어가 가진 응답 순서로
  function contentLength(player, key) {
    var m = key && videoMeta.get(key);
    if (m && m.len) return m.len;
    if (key && SK.contentDurId === key && SK.contentDur) return SK.contentDur;
    try {
      var r = player.getPlayerResponse && player.getPlayerResponse();
      var vd = r && r.videoDetails;
      if (vd && key && vd.videoId === key && vd.lengthSeconds) return +vd.lengthSeconds;
    } catch (e) { /* ignore */ }
    return 0;
  }
  // 영상 요소를 끝으로 옮겨도 되는지: 본편 길이를 알고, 지금 영상이 본편과 다른 영상(길이가 다름)일 때만
  function canSeekElement(player, v) {
    if (stillContentMedia(player, v)) return false;
    var len = contentLength(player, urlVideoId());
    return !!len && isFinite(v.duration) && Math.abs(v.duration - len) > 2.5;
  }
  function seekAdEnd(player, v, clicked) {
    var d = v.duration, cur = v.currentTime || 0;
    if (!isFinite(d) || d <= 0) return;
    var stitched = SK.evidence.indexOf('SSAP') === 0 || !canSeekElement(player, v);
    if (!stitched) {
      if (cur < d - 0.2) {
        SK.saved += d - cur;
        try { v.currentTime = d; } catch (e) { /* ignore */ }
        log('info', 'skip', '광고 끝으로 이동 (남은 ' + (d - cur).toFixed(1) + '초)' + (clicked ? ', 버튼도 클릭함' : ''));
      }
      return;
    }
    // 본편과 구분이 안 되는 경우: 끝으로 이동하면 본편까지 넘어갈 수 있어 플레이어 API(서버 삽입 광고)나 배속으로만 통과
    if (!trySsapSkip(player)) log('info', 'skip', '본편과 구분이 확실하지 않아 끝으로 이동하지 않고 ' + F.player.maxRate + '배속으로 통과');
  }

  function exitAd(player, v, why) {
    var dur = (perf() - SK.startedAt) / 1000;
    SK.inAd = false;
    if (v) restore(player, v);
    SK.guardUntil = perf() + F.player.restoreGuardMs;
    SK.muteGuardUntil = perf() + 1000;
    var ads = SK.ads || 1;
    stat('skip', ads, SK.saved);
    log('info', 'skip', '광고 종료 (' + why + ', ' + dur.toFixed(1) + '초 걸림, 광고 ' + ads + '개) → 배속 ' + SK.restoreRate + 'x, 음소거 ' + SK.contentMuted + ', 음량 ' + Math.round(SK.contentVolume * 100) + ' 복구');
    SK.guardRate = SK.appliedRate;
    SK.player = null; SK.video = null; SK.appliedRate = 0;
  }

  // 복구할 배속: 본편에서 직접 관찰한 값이 우선, 없으면(첫 영상이 광고로 시작) 유튜브 플레이어 설정값
  function targetRate(player) {
    if (SK.rateKnown) return SK.contentRate;
    var api = null;
    try { if (player && typeof player.getPlaybackRate === 'function') api = player.getPlaybackRate(); } catch (e) { /* ignore */ }
    if (typeof api === 'number' && api > 0 && api <= 4 && api !== SK.appliedRate) return api;
    return 1;
  }

  function restore(player, v) {
    var rate = targetRate(player);
    SK.restoreRate = rate;
    try { if (v.playbackRate !== rate) v.playbackRate = rate; } catch (e) { /* ignore */ }
    try { if (player && typeof player.getPlaybackRate === 'function' && player.getPlaybackRate() !== rate) player.setPlaybackRate(rate); } catch (e) { /* ignore */ }
    try { if (v.muted !== SK.contentMuted) v.muted = SK.contentMuted; } catch (e) { /* ignore */ }
    // 음량은 되돌리지 않음: 광고 처리는 음소거·배속만 바꾸고 음량은 건드리지 않음. 되돌리면 유튜브가 영상마다 맞추는 음량(평준화)을
    // 앞 영상·저장된 값으로 덮어 광고 뒤 본편 소리가 갑자기 커지거나 작아질 수 있었음 (1.9.0 전수조사 반영)
    try {
      if (player && typeof player.isMuted === 'function') {
        var m = player.isMuted();
        if (m && !SK.contentMuted) player.unMute();
        else if (!m && SK.contentMuted) player.mute();
      }
    } catch (e) { /* ignore */ }
  }

  // --- 이벤트 연결 (모두 이벤트 기반, 반복 감시 없음) ---
  function onMedia(e) {
    var v = e.target;
    if (!(v instanceof HTMLMediaElement)) return;
    if (e.type === 'loadstart' || e.type === 'emptied') {
      SK.lastLoad = perf();
      return;
    }
    if (e.type === 'pause' && now() < resumeUntil && !v.ended) { resumeUntil = 0; var rp = v.play(); if (rp && rp.catch) rp.catch(function () {}); log('info', 'detect', '경고 뒤 멈춘 영상을 다시 재생'); }
    var p = playerOf(v);
    if (p) check(p, v, e.type);
    if (p && isMainPlayer(p) && e.type === 'playing' && !SK.inAd && !isAdShowing(p) && isFinite(v.duration) && v.duration > 0) {
      SK.contentDur = v.duration;
      SK.contentDurId = urlVideoId() || currentVideoId(p);
      SK.contentSrc = v.currentSrc || v.src;
      SK.contentSrcId = SK.contentDurId;
    }
    if (p && isMainPlayer(p)) {
      if (e.type === 'waiting' || e.type === 'playing' || e.type === 'durationchange') rcCheckSoon();
      startEvent(p, v, e.type);
      if (e.type === 'playing') noteStarted(p, isAdShowing(p));
      if ((e.type === 'loadedmetadata' || e.type === 'playing') && !isAdShowing(p)) applyQuality(p);
    }
    // 광고가 아닌 상태에서 비정상 배속이 남아 있으면 되돌림 (재생·탐색 때마다 확인)
    if (p && !SK.inAd && !capturing() && v.playbackRate > F.player.maxUserRate && (e.type === 'playing' || e.type === 'seeked' || e.type === 'loadedmetadata')) {
      var back = SK.rateKnown && SK.contentRate <= F.player.maxUserRate ? SK.contentRate : 1;
      try { v.playbackRate = back; } catch (err) { /* ignore */ }
      log('warn', 'skip', '본편에 ' + F.player.maxRate + '배속이 남아 있어 ' + back + 'x로 되돌림 (' + e.type + ')');
    }
    if (PLATFORM === 'android') mediaReport(v, p, e.type);
  }

  function onRate(e) {
    var v = e.target;
    if (!(v instanceof HTMLVideoElement)) return;
    var p = playerOf(v);
    if (!p || !isMainPlayer(p)) return;
    // 스마트 듣기(앱)가 말 없는 틈에 잠깐 올린 배속: 알림 보고·배속 기억·안전장치 모두 건너뜀 (원래 배속으로 돌아올 때 한 번 알림)
    var ssh = document.documentElement, ssr = ssh.getAttribute('data-glide-ss');
    if (ssr && +ssr === v.playbackRate && !SK.inAd) return;
    // 스마트 듣기가 원래 배속으로 되돌린 것: 말 없는 틈마다 알림·위젯을 다시 그리지 않게 15초에 한 번만 보고(잠금화면 진행 위치 맞추기)
    var ssd = ssh.getAttribute('data-glide-ssd');
    if (ssd !== null) { ssh.removeAttribute('data-glide-ssd'); if (+ssd === v.playbackRate && !SK.inAd) { if (perf() - ssRepAt < 15000) return; ssRepAt = perf(); } }
    if (PLATFORM === 'android' && !SK.inAd) mediaReport(v, p, 'ratechange'); // 잠금화면 진행 막대가 배속에 맞게 흐르도록
    if (SK.inAd && SK.player && p !== SK.player) return;
    if (adStillOn(p) && on('skip')) {
      if (!SK.inAd) check(p, v, 'ratechange');
      else if (v.playbackRate !== SK.appliedRate) {
        if (adEvidence(p, v)) setRate(v, F.player.maxRate);
        else exitAd(p, v, '광고 근거 사라짐');
      }
      if (SK.inAd) return;
    }
    if (SK.inAd) { exitAd(p, v, '광고 표시 없음'); }
    // 오프라인 저장 중에는 앱이 빠른 배속을 유지함 (안전장치·배속 기억 모두 건너뜀)
    if (capturing()) return;
    // 안전장치: 광고가 아닌데 사용자가 고를 수 없는 배속이면 즉시 되돌림
    if (v.playbackRate > F.player.maxUserRate) {
      var back = SK.rateKnown && SK.contentRate <= F.player.maxUserRate ? SK.contentRate : 1;
      var bad = v.playbackRate;
      try { v.playbackRate = back; } catch (err) { /* ignore */ }
      log(perf() < SK.guardUntil ? 'info' : 'warn', 'skip', '광고가 아닌데 ' + bad + '배속 감지 → ' + back + 'x로 되돌림');
      return;
    }
    if (perf() < SK.guardUntil && SK.guardRate && v.playbackRate === SK.guardRate) {
      try { v.playbackRate = SK.restoreRate; } catch (err) { /* ignore */ }
      log('info', 'skip', '광고 뒤 남은 ' + SK.guardRate + '배속을 ' + SK.restoreRate + 'x로 바로잡음');
      return;
    }
    // 새 영상을 불러올 때 브라우저가 기본 배속으로 되돌리는 변화는 무시
    if (v.playbackRate === v.defaultPlaybackRate && perf() - SK.lastLoad < 1500) return;
    // 앱의 '길게 눌러 잠깐 2배속'은 사용자 배속으로 기억하지 않음 (그 사이 광고가 끝나도 2배속으로 돌아가지 않게)
    if (document.documentElement.dataset.glideHold) return;
    SK.lastRateChange = { prev: SK.contentRate, t: perf() };
    SK.contentRate = v.playbackRate;
    SK.rateKnown = true;
  }

  function onVolume(e) {
    var v = e.target;
    if (!(v instanceof HTMLVideoElement)) return;
    var p = playerOf(v);
    if (!p || !isMainPlayer(p) || SK.inAd) return;
    if (perf() < SK.muteGuardUntil && v.muted && !SK.contentMuted) {
      try { v.muted = false; } catch (err) { /* ignore */ }
      log('info', 'skip', '광고 뒤 남은 음소거를 해제');
      return;
    }
    SK.contentMuted = v.muted;
    SK.contentVolume = v.volume;
    SK.volKnown = true;
  }

  // 광고 표시 없이 본편에 이어붙은 광고 구간 (1층에서 기록한 구간)
  // 광고 처리 중에도 근거를 다시 확인. 근거가 사라지거나 약한 근거로 너무 오래 끌면 본편으로 보고 복구
  function recheckAd(p, v) {
    if (now() - SK.recheck < 500) return;
    SK.recheck = now();
    var ev = adEvidence(p, v);
    var key = urlVideoId() || currentVideoId(p);
    if (!ev) {
      log('warn', 'skip', '광고 처리 중 근거가 사라져 본편으로 복구 (' + (v.currentTime || 0).toFixed(1) + '초, 이전 근거: ' + SK.evidence + ')');
      exitAd(p, v, '근거 사라짐');
      return;
    }
    SK.evidence = ev;
    if (ev.indexOf('약함:') === 0 && (perf() - SK.startedAt > F.player.weakEvidenceMaxMs || (v.currentTime || 0) - SK.startPos > 35)) {
      if (key) SK.noWeak[key] = 1;
      log('warn', 'skip', '길이 근거만으로 ' + (F.player.weakEvidenceMaxMs / 1000) + '초 넘게 광고 처리 중 → 오판으로 보고 복구, 이 영상에서는 길이 근거를 쓰지 않음 (' + ev + ')');
      exitAd(p, v, '오판 방지');
    }
  }
  function ssapAd(p) {
    try {
      var st = p.getStatsForNerds && p.getStatsForNerds();
      return !!st && String(st.debug_info || '').indexOf('SSAP, AD') === 0;
    } catch (e) { return false; }
  }
  function onTime(e) {
    var v = e.target;
    if (!(v instanceof HTMLVideoElement)) return;
    var p = playerOf(v);
    if (!p) return;
    if (!isMainPlayer(p)) return;
    rcCheckSoon();
    traceStream(p, v);
    if (!on('skip')) return;
    if (SK.inAd) { if (p === SK.player) recheckAd(p, v); return; }
    // 서버가 본편 스트림에 끼워 넣은 광고는 광고 표시 없이 나올 수 있어 재생 중 주기적으로 확인 (timeupdate에 얹어서, 별도 감시 없음)
    if (!v.paused && now() - SK.ssapPoll > F.player.ssapPollMs) {
      SK.ssapPoll = now();
      if (ssapAd(p)) { SK.evidence = 'SSAP(표시 없음)'; handleAd(p, v, '서버 삽입 광고'); return; }
    }
  }
  // 기록 모드(디버그): 스트림 상태(debug_info 앞부분)가 바뀔 때마다 기록
  var lastDebugInfo = '', debugInfoAt = 0;
  function traceStream(p, v) {
    if (!S.debug || now() - debugInfoAt < 1000) return;
    debugInfoAt = now();
    var di = '';
    try { var st = p.getStatsForNerds && p.getStatsForNerds(); di = st ? String(st.debug_info || '').split(/,\s*s:/)[0].slice(0, 40) : ''; } catch (e) { /* ignore */ }
    if (di === lastDebugInfo) return;
    lastDebugInfo = di;
    log('debug', 'trace', '스트림 상태 "' + di + '" · ' + (v.currentTime || 0).toFixed(1) + '초 · 광고 표시 ' + isAdShowing(p) + ' [' + (currentVideoId(p) || '-') + ']');
  }

  function onAnimation(e) {
    var n = e.animationName;
    if (n === ANIM.adOn || n === ANIM.adOff) {
      var p = e.target;
      check(p, videoOf(p), n === ANIM.adOn ? '광고 클래스' : '광고 클래스 해제');
    } else if (n === ANIM.adUi) {
      var pu = playerOf(e.target);
      if (pu) check(pu, videoOf(pu), '광고 화면 요소');
    } else if (n === ANIM.skip) {
      if (SK.inAd || isAdShowing(playerOf(e.target))) {
        try { e.target.click(); log('info', 'skip', '건너뛰기 버튼 등장 즉시 클릭: ' + describe(e.target)); } catch (err) { /* ignore */ }
      }
    } else if (n === ANIM.warn) {
      onAntiAdblock(e.target);
    }
  }

  function describe(el) {
    if (!el || !el.tagName) return '?';
    var s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    if (el.className && typeof el.className === 'string') s += '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.');
    return s;
  }

  // ===========================================================================
  // 재생 시작 진단 (동작 없음, 기록만)
  //   영상을 열고 재생이 시작될 때까지 걸린 시간을 재고, 오래 걸리면 원인 후보를 로그로 남깁니다.
  // ===========================================================================
  var START = { vid: null, t0: 0, reported: true, ad: false, waits: 0, timer: 0, stallLogged: false };

  // 모바일 유튜브는 홈·구독 피드의 소리 없는 미리보기에도 같은 #movie_player 를 옮겨 씀 → 앱에서는 본 영상 화면(/watch·쇼츠·뮤직)일 때만 본 플레이어.
  // 1.9.1까지는 이름만 봐서 미리보기의 음소거·길이·배속이 본편 상태(광고 뒤 음량 되돌리기·채널 배속·이어보기·협찬 건너뛰기)로 섞일 수 있었음 (1.9.2 전체 점검)
  function isMainPlayer(p) { return !!p && (p.id === 'movie_player' || p.id === 'shorts-player') && (PLATFORM !== 'android' || watchContext()); }
  function onWatchPage() { return location.pathname === '/watch'; }
  function urlVideoId() {
    try { return new URL(location.href).searchParams.get('v'); } catch (e) { return null; }
  }
  function markStart(vid, t0) {
    if (!vid || !onWatchPage() || (vid === START.vid && !START.reported)) return;
    if (START.timer) nativeClearTimeout(START.timer);
    START = { vid: vid, t0: t0 || now(), reported: false, ad: false, waits: 0, timer: 0, stallLogged: false };
    START.timer = nativeSetTimeout(logStall, F.diag.stallMs);
  }
  function nerdStats(p) {
    try {
      var s = p.getStatsForNerds && p.getStatsForNerds();
      if (s) return 'debug=' + String(s.debug_info || '-').slice(0, 30) + ', 버퍼 ' + s.buffer_health_seconds + ', 해상도 ' + s.resolution;
    } catch (e) { /* ignore */ }
    return '통계 없음';
  }
  function logStall() {
    START.timer = 0;
    if (START.reported || !S.enabled || !onWatchPage()) return;
    var p = mainPlayer(), v = videoOf(p);
    if (!p || localMedia) return;
    if (v && !v.paused && v.currentTime > 0.1 && v.readyState >= 3) return;
    var state = null;
    try { state = p.getPlayerState(); } catch (e) { /* ignore */ }
    if (v && v.paused && state !== 3 && state !== -1) { START.reported = true; return; } // 자동재생 꺼짐 등: 사용자 입력 대기
    START.stallLogged = true;
    log('warn', 'start', '재생이 ' + ((now() - START.t0) / 1000).toFixed(1) + '초째 시작 안 됨 [' + START.vid + '] 상태 ' + state + ', readyState ' + (v ? v.readyState : '-') +
      ', 광고 표시 ' + isAdShowing(p) + ', ' + nerdStats(p) + ' · 긴 타이머: ' + (timersSince(START.t0) || '없음'));
  }
  function startEvent(p, v, type) {
    if (START.reported || !START.vid) return;
    if (type === 'waiting') { START.waits++; return; }
    if (type !== 'playing' || isAdShowing(p)) return;
    START.reported = true;
    if (START.timer) { nativeClearTimeout(START.timer); START.timer = 0; }
    var dt = now() - START.t0;
    var tl = timersSince(START.t0);
    log(dt > F.diag.slowStartMs ? 'warn' : 'info', 'start', '재생 시작까지 ' + (dt / 1000).toFixed(1) + '초 [' + START.vid + ']' +
      (START.ad ? ' · 광고 거침' : '') + (RC.reloads ? ' · 다시 불러오기 누적 ' + RC.reloads + '회' : '') + (RC.marker ? ' · 요청 방식 ' + RC.marker : '') +
      (START.waits ? ' · 버퍼링 ' + START.waits + '회' : '') + (tl ? ' · 긴 타이머: ' + tl : '') + ' · ' + nerdStats(p));
  }
  function timersSince(t0) {
    return longTimers.filter(function (x) { return x.t >= t0 - 50; })
      .sort(function (a, b) { return b.d - a.d; }).slice(0, 5)
      .map(function (x) { return x.d + 'ms' + (x.boosted ? '(줄임)' : '') + ' ' + x.sig.slice(0, 48); }).join(' | ');
  }
  function onUrlChange() {
    mediaLeft();
    var vid = urlVideoId();
    if (vid && vid !== START.vid) markStart(vid);
  }
  ['pushState', 'replaceState'].forEach(function (m) {
    var orig = history[m];
    if (typeof orig !== 'function') return;
    history[m] = disguise(function () { var r = orig.apply(this, arguments); try { onUrlChange(); } catch (e) { /* ignore */ } return r; }, orig);
  });
  W.addEventListener('popstate', onUrlChange, true);

  // ===========================================================================
  // 기본 화질: 영상을 열 때마다 고른 화질(또는 일반 계정이 고를 수 있는 최고 화질)로 맞춤
  //   settings.quality: auto | highest | 2160 | 1440 | 1080 | 720 | 480
  //   프리미엄 전용 화질(paygated)은 고르지 않음
  // ===========================================================================
  var Q_ORDER = ['highres', 'hd2160', 'hd1440', 'hd1080', 'hd720', 'large', 'medium', 'small', 'tiny'];
  var Q_MAP = { '144': 'tiny', '2160': 'hd2160', '1440': 'hd1440', '1080': 'hd1080', '720': 'hd720', '480': 'large', '360': 'medium', '240': 'small' };
  var Q_LABEL = { highres: '4320p', hd2160: '2160p', hd1440: '1440p', hd1080: '1080p', hd720: '720p', large: '480p', medium: '360p', small: '240p', tiny: '144p' };
  var qualityDone = '';
  // ---------------------------------------------------------------------------
  // 1.5.4의 '듣기 모드 데이터 절약'(재생 중 144p로 낮춤)은 1.5.5에서 제거함: 재생 중 화질을 바꾸면 유튜브가 영상을 처음부터 다시 불러와
  // 소리가 끊기고 앞부분이 들렸음(폴드5 실기). 그때 유튜브 화질 선호(localStorage 'yt-player-quality')에 남은 144p를
  // 되돌리는 안전장치만 남김 (보관해 둔 원래 값이 있을 때만)
  // ---------------------------------------------------------------------------
  function lsGet(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v === null) W.localStorage.removeItem(k); else W.localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  // 보관해 둔 원래 화질 선호로 되돌림. keep: 보관본을 남겨 둠 (유튜브가 나중에 다시 써도 한 번 더 되돌릴 수 있게)
  function restoreSaverPref(keep, why) {
    if (PLATFORM !== 'android') return;
    var m = lsGet('glide:saver-prev');
    if (m === null) return;
    var o = null;
    try { o = JSON.parse(m); } catch (e) { /* ignore */ }
    lsSet('yt-player-quality', o && typeof o.v === 'string' ? o.v : null);
    if (!keep) lsSet('glide:saver-prev', null);
    if (why) log('info', 'quality', why);
  }
  restoreSaverPref(false, '지난 듣기 모드에서 낮춘 유튜브 화질 선호를 되돌림');

  // ---------------------------------------------------------------------------
  // 듣기 모드 (3단계 5, 설정 listenSaver): 앱이 안 보일 때(화면 꺼짐·다른 앱·이어폰·동그라미 모드) **새로 시작하는** 영상만 240p로.
  // 재생 중인 영상의 화질은 절대 바꾸지 않음 (1.5.5 교훈: 재생 중 화질을 바꾸면 유튜브가 처음부터 다시 불러와 끊기고 앞부분이 들림).
  //  - 영상마다 화질은 처음 한 번만 정함 (qualityVid). 화면을 끄기 전에 시작한 영상은 그대로
  //  - 듣기 모드로 시작한 영상은 화면을 켜도 끝까지 240p (qualityListen), 다음 영상부터 원래 화질
  //  - 유튜브 화질 선호(localStorage 'yt-player-quality')에 240p가 남지 않게 바로 되돌림 (페이지가 그 사이 끝나도 다음 시작 때 restoreSaverPref가 되돌림)
  // 앱 보임 여부는 glide-android.js가 'appvis' 명령을 받아 html[data-glide-bg]로 표시
  // ---------------------------------------------------------------------------
  var qualityVid = '', qualityListen = '', listenLocked = false;
  // 화질을 정한 영상(decidedVid)과 그 영상 본편이 처음 재생된 시각: 본편이 2.5초 넘게 재생된 영상의 화질은 다시 바꾸지 않음
  var decidedVid = '', playVid = '', playAt = 0;
  function listenNow() {
    var h = document.documentElement;
    // 1.1.1: 모바일 데이터(요금 나가는 망)에서만 — 와이파이에서는 화질을 건드리지 않아 바꾸는 순간의 끊김 위험도 없앰 (사용자: 외부에서 데이터 아끼는 게 기본)
    return PLATFORM === 'android' && !!S.listenSaver && S.metered !== false && !!h && h.hasAttribute('data-glide-bg');
  }
  // Glide Music(앱 음악 탭)으로 연 곡: 영상 웹뷰의 html[data-glide-music] (glide-android.js mpBoot/mpTick)
  // 주소에 glide_music=1 이거나, 음악 세션(localStorage 'glide:gm', 24시간)의 곡이면 음악. 영상 웹뷰에서만
  function musicNow() {
    if (PLATFORM !== 'android' || !S.enabled || (S.role && S.role !== 'player') || location.pathname !== '/watch') return false;
    if (/[?&]glide_mv=1/.test(location.search)) return false; // 뮤직비디오 보기
    var v = urlVideoId();
    var mv = document.documentElement && document.documentElement.getAttribute('data-glide-mv'); if (v && mv && mv === v) return false;
    if (/[?&]glide_music=1/.test(location.search)) { if (v) MNV[v] = 1; return true; }
    if (!v) return false;
    // 음악으로 연 곡은 유튜브가 주소에서 glide_music=1 을 지운 뒤에도 음악 (2026-12-12 폰: 앱이 뒤에 있을 때 위젯 ▶ 로 새로 불러온 곡이
    // 주소 표시만 사라져 음악 화면·알림이 안 붙고 앱이 재생 상태를 몰랐음. 세션이 24시간 지난 마지막 노래일 때)
    if (MNV[v]) return true;
    // (2026-11-26 폰 프로파일: 영상을 열 때 플레이어가 코덱 확인 등으로 이 함수를 수십 번 불러, 매번 100곡짜리 세션을 읽고 풀었음) 0.4초 안에는 지난 결과의 곡 목록을 다시 씀.
    // 음악 탭에서 고른 곡·다음 곡 이동은 주소에 glide_music=1 이 붙어 위에서 먼저 판단되므로 늦게 바뀌어도 결과가 같음
    var now = Date.now();
    if (!MNC.ids || now - MNC.at > 400) {
      MNC.at = now; MNC.ids = {};
      try { var s = JSON.parse(localStorage.getItem('glide:gm') || 'null'); if (s && s.items && now - (s.at || 0) < 864e5) s.items.forEach(function (x) { if (x && x.id) MNC.ids[x.id] = 1; }); } catch (e) { /* ignore */ }
    }
    return !!MNC.ids[v];
  }
  var MNC = { at: 0, ids: null };
  var MNV = {}; // 이 문서에서 glide_music=1 로 연 곡
  try { if (/[?&]glide_music=1/.test(location.search)) { var mnv0 = new URLSearchParams(location.search).get('v'); if (mnv0) MNV[mnv0] = 1; } } catch (e) { /* ignore */ }
  function inProgress(vid) { return playVid === vid && Date.now() - playAt > 2500; }
  // 본 플레이어의 'playing'마다:
  //  - 앱이 보이는 동안 재생을 시작한 영상(광고 중 포함)은 듣기 모드가 손대지 않음 (qualityVid).
  //    applyQuality가 끝까지 돌지 못한 경우(광고 표시가 남음·화질 목록이 비어 있음·Glide 꺼짐)도 '이미 시작한 영상'으로 남기기 위해 따로 기록
  //  - 본편이 처음 재생된 시각 (playVid/playAt)
  function noteStarted(p, ad) {
    var vid = currentVideoId(p);
    if (!vid) return;
    if (!listenNow() && vid !== qualityListen) qualityVid = vid;
    if (!ad && vid !== playVid) { playVid = vid; playAt = Date.now(); }
  }

  // 지금 고를 수 있는 화질 (없으면 null)
  function qualityLevels(p) {
    var levels = [];
    try {
      var data = p.getAvailableQualityData && p.getAvailableQualityData();
      if (data && data.length) {
        data.forEach(function (d) { if (d && d.isPlayable !== false && !d.paygatedQualityDetails && levels.indexOf(d.quality) === -1) levels.push(d.quality); });
      } else if (p.getAvailableQualityLevels) levels = p.getAvailableQualityLevels() || [];
    } catch (e) { return null; }
    levels = levels.filter(function (q) { return Q_ORDER.indexOf(q) !== -1; });
    return levels.length ? levels : null;
  }
  // 원하는 화질('720' 등) 또는 그보다 낮은 것 중 가장 높은 것
  function pickQuality(levels, want) {
    var from = want === 'highest' ? 0 : Q_ORDER.indexOf(Q_MAP[want]);
    if (from < 0) return null;
    for (var i = from; i < Q_ORDER.length; i++) if (levels.indexOf(Q_ORDER[i]) !== -1) return Q_ORDER[i];
    return levels[levels.length - 1];
  }

  // ---------------------------------------------------------------------------
  // 1.1.1 데이터 절약 (2026-12-17 사용자: 20일도 안 돼 모바일 데이터 43GB, 유튜브 앱으로 볼 때는 이만큼 쓴 적 없음)
  //  예전 듣기 모드는 '앱이 안 보일 때 새로 시작하는 영상'만 낮춰서, 화면을 끄기 전에 틀어 둔 영상(대부분의 '화면 꺼도 소리')은
  //  끝까지 원래 화질로 받았음 (PC 측정 같은 영상 1분: 1080p 약 20MB · 480p 약 4MB · 144p 약 1~2MB). 와이파이 → 데이터로 바뀌어도 보던 영상은 그대로였음.
  //  → 앱이 안 보인 지 10초 지나면 재생 중인 영상도 144p, 앱이 다시 보이면 원래 화질. 데이터로 바뀌면 보던 영상도 낮춤.
  //  재생 중 화질 변경 = 유튜브가 미디어를 다시 불러옴: PC 측정 약 0.4초 멈춘 뒤 제자리, 가끔(위치 5초 안팎) 0초로 돌아감(1.5.5 폴드5에서도)
  //  → 바꾸는 동안 소리를 끄고, 앞으로 돌아가면 원래 위치로 되돌림. 화질을 올릴 때는 다시 불러오지 않고 다음 조각부터 바뀜(PC 측정)
  // ---------------------------------------------------------------------------
  var bgDown = '', bgTimer = 0, bgPending = false, liveMuted = null, liveGen = 0;
  function qualitySwitchLive(p, target, why) {
    var v = videoOf(p);
    if (!v) return;
    var gen = ++liveGen, at = v.currentTime || 0, t0 = Date.now(), wasPlaying = !v.paused && !v.ended, kicked = false;
    if (liveMuted === null) { var m0 = false; try { m0 = !!(p.isMuted && p.isMuted()); } catch (e) { /* ignore */ } liveMuted = m0; if (!m0 && p.mute) try { p.mute(); } catch (e) { /* ignore */ } }
    if (lsGet('glide:saver-prev') === null) lsSet('glide:saver-prev', JSON.stringify({ v: lsGet('yt-player-quality') })); // 유튜브 화질 선호는 그대로 남게
    try { if (p.setPlaybackQualityRange) p.setPlaybackQualityRange(target, target); if (p.setPlaybackQuality) p.setPlaybackQuality(target); }
    catch (e) { log('error', 'quality', '화질 변경 실패: ' + e.message); }
    nativeSetTimeout(function () { restoreSaverPref(true); }, 2000);
    nativeSetTimeout(function () { restoreSaverPref(false); }, 8000);
    (function guard() {
      if (gen !== liveGen) return; // 그사이 다시 바꿈(화면을 껐다 바로 켬 등) → 새 변경이 이어받음
      var cur = videoOf(p), late = Date.now() - t0;
      if (cur && cur.readyState >= 1 && cur.currentTime < at - 3 && late < 6000) { try { cur.currentTime = at; } catch (e) { /* ignore */ } } // 0초로 돌아감 → 원래 위치
      else {
        var settled = cur && cur.readyState >= 3 && cur.currentTime >= at - 1;
        var stuck = wasPlaying && cur && cur.paused && !cur.ended;
        // 다시 불러온 뒤 멈춰 버림 → 한 번만 다시 틂 (화면이 꺼진 채 멈추면 사용자가 알아채기 어려움)
        if (stuck && late > 1500 && !kicked) { kicked = true; try { p.playVideo(); } catch (e) { /* ignore */ } log('warn', 'quality', '화질을 바꾼 뒤 멈춰 다시 재생'); }
        // 멈춰 있던 영상이 다시 불러오며 저절로 재생됨 → 다시 멈춤
        if (!wasPlaying && cur && !cur.paused && !kicked && late < 3000) { kicked = true; try { p.pauseVideo(); } catch (e) { /* ignore */ } }
        if ((settled && (!stuck || kicked)) || late > 6000) {
          if (liveMuted === false && p.unMute) try { p.unMute(); } catch (e) { /* ignore */ }
          liveMuted = null;
          return;
        }
      }
      nativeSetTimeout(guard, 100);
    })();
    log('info', 'quality', why + ' → ' + (Q_LABEL[target] || target) + ' (위치 ' + at.toFixed(1) + '초)');
  }
  function bgDowngrade() {
    bgTimer = 0;
    var p = mainPlayer();
    if (!p || !listenNow() || !S.enabled || capturing() || (typeof watchContext === 'function' && !watchContext()) || musicNow()) return;
    if (isAdShowing(p)) { bgTimer = nativeSetTimeout(bgDowngrade, 3000); return; } // 광고 중: 끝난 뒤 본편을 낮춤 (안 그러면 광고 뒤 본편이 끝까지 원래 화질)
    var vid = currentVideoId(p), v = videoOf(p);
    if (!vid || !v || qualityListen === vid) return;
    if (v.paused || v.ended) { bgPending = true; return; } // 다시 틀 때 낮춤 (멈춘 영상은 더 받지 않음)
    if (v.duration && isFinite(v.duration) && v.duration - v.currentTime < 20) return; // 곧 끝남: 바꾸지 않음 (다음 영상은 처음부터 144p)
    var cur = ''; try { cur = p.getPlaybackQuality(); } catch (e) { /* ignore */ }
    qualityListen = vid; listenLocked = true; qualityVid = vid; decidedVid = vid; qualityDone = vid + '144'; bgDown = vid;
    if (cur === 'tiny') return;
    qualitySwitchLive(p, 'tiny', '화면 꺼짐·다른 앱 10초: 소리만 듣는 동안 데이터 절약');
  }
  function bgRestore() {
    if (bgTimer) { clearTimeout(bgTimer); bgTimer = 0; }
    bgPending = false;
    var p = mainPlayer(), vid = p ? currentVideoId(p) : '', down = bgDown;
    if (p && down && vid === down && isAdShowing(p)) { nativeSetTimeout(function () { if (!document.documentElement.hasAttribute('data-glide-bg')) bgRestore(); }, 1000); return; } // 광고 끝난 뒤
    bgDown = '';
    if (!p || !down || vid !== down || musicNow() || !S.enabled) return;
    var want = S.quality, target = 'auto';
    if (want && want !== 'auto') { var lv = qualityLevels(p); target = lv && pickQuality(lv, want); if (!target) return; }
    qualityListen = ''; listenLocked = false; qualityVid = vid; decidedVid = vid; qualityDone = vid + want;
    qualitySwitchLive(p, target, '앱으로 돌아옴: 원래 화질로');
  }
  if (PLATFORM === 'android' && W.MutationObserver) {
    (function watchBg() {
      var h = document.documentElement;
      if (!h) { nativeSetTimeout(watchBg, 50); return; }
      new W.MutationObserver(function () {
        if (h.hasAttribute('data-glide-bg')) { if (!bgTimer && listenNow()) bgTimer = nativeSetTimeout(bgDowngrade, 10000); }
        else bgRestore();
      }).observe(h, { attributes: true, attributeFilter: ['data-glide-bg'] });
    })();
  }

  function applyQuality(p) {
    if (!S.enabled || capturing()) return; // 저장 중에는 저장 기능이 화질을 정함
    // 홈·구독 피드의 소리 없는 미리보기(같은 플레이어를 옮겨 씀)에는 화질을 걸지 않음: 미리보기에 1080p를 걸어 데이터를 더 쓰고,
    // 피드 미리보기를 끈 상태에서는 유튜브가 0.7초마다 다시 붙일 때마다 또 걸었음 (1.9.2, 폰 로그 '[둘러보기] 화질 1080p로 설정')
    if (typeof watchContext === 'function' && !watchContext()) return;
    var vid = currentVideoId(p);
    if (!vid) return;
    if (bgPending && listenNow()) { bgPending = false; nativeSetTimeout(bgDowngrade, 0); } // 화면 끄고 멈춰 있던 영상을 다시 틂
    if (qualityListen && qualityListen !== vid) qualityListen = ''; // 다른 영상으로 넘어감
    if (qualityListen === vid) return; // 듣기 모드로 시작한 영상: 화면을 켜도 끝까지 그대로
    var v = videoOf(p);
    var at = v ? (v.currentTime || 0) : 0;
    var music = musicNow();
    var listen = listenNow() || music;
    if (!music && !listenNow() && lsGet('glide:saver-prev') !== null) restoreSaverPref(false, '듣기·음악이 끝나 유튜브 화질 선호를 되돌림');
    // 음악: 곡마다 처음 한 번 144p (이어보기 위치가 있어도 — 음악은 처음부터 재생하므로 at 은 보지 않음)
    // (속성이 첫 재생보다 늦게 붙어 이미 다른 화질로 정했어도 한 번은 144p로 바꿈)
    if (music && qualityDone === vid + '144') return;
    // 이미 재생 중인 곡은 바꾸지 않음: 재생 중 화질 변경 = 유튜브가 처음부터 다시 불러옴 (1.5.5). 설정을 다시 받으면 qualityDone 이 지워져
    // 앱을 앞으로 띄운 뒤의 'playing' 에서 곡 중간에 144p를 다시 걸어 노래가 처음으로 돌아갔음 (사용자 제보 2026-11-23)
    if (music && (at > 2 || inProgress(vid))) return;
    if (!music && listen && (qualityVid === vid || at > 2 || inProgress(vid))) { qualityVid = vid; return; } // 이미 시작한 영상(이어보기 위치 포함): 그대로 둠
    // 화질을 이미 정했고 본편이 재생 중인 영상: 설정(와이파이·데이터 화질)이 바뀌어도 그대로, 다음 영상부터 (재생 중 화질 변경 = 처음부터 다시 불러옴, 1.5.5)
    if (!music && inProgress(vid)) { decidedVid = vid; return; }
    var want = listen ? '144' : S.quality; // 듣기(화면 꺼짐·음악): 144p — 1.1.1 전에는 영상 240p
    if (!want || want === 'auto') {
      // 직전 듣기 모드 영상의 240p 고정이 플레이어에 남아 있으면, 새 영상을 시작할 때(재생 전) 풀어 줌
      if (!listen && listenLocked && at < 1 && !inProgress(vid)) {
        listenLocked = false;
        try { if (p.setPlaybackQualityRange) p.setPlaybackQualityRange('auto', 'auto'); if (p.setPlaybackQuality) p.setPlaybackQuality('auto'); log('info', 'quality', '듣기 모드의 240p 고정을 풀고 자동 화질로 [' + vid + ']'); } catch (e) { /* ignore */ }
      }
      qualityVid = vid; decidedVid = vid; return;
    }
    if (qualityDone === vid + want) return;
    var levels = qualityLevels(p);
    if (!levels) return; // 아직 준비 안 됨 → 다음 이벤트에서 다시
    var target = pickQuality(levels, want);
    if (!target) return;
    // 원래 화질 선호는 처음 한 번만 보관 (2초 안에 듣기 영상이 두 번 바뀌어도 240p를 '원래 값'으로 덮지 않게)
    if (listen && lsGet('glide:saver-prev') === null) lsSet('glide:saver-prev', JSON.stringify({ v: lsGet('yt-player-quality') }));
    var curQ = null; try { curQ = p.getPlaybackQuality && p.getPlaybackQuality(); } catch (e) { /* ignore */ }
    if (music && curQ === target) {
      qualityDone = vid + want; qualityVid = vid; decidedVid = vid; qualityListen = vid; listenLocked = true;
      log('info', 'quality', '음악: 처음부터 ' + (Q_LABEL[target] || target) + '로 받는 중 (다시 불러오지 않음) [' + vid + ']');
      return;
    }
    try {
      if (p.setPlaybackQualityRange) p.setPlaybackQualityRange(target, target);
      if (p.setPlaybackQuality) p.setPlaybackQuality(target);
    } catch (e) { log('error', 'quality', '화질 변경 실패: ' + e.message); return; }
    qualityDone = vid + want;
    qualityVid = vid;
    decidedVid = vid;
    if (listen) {
      qualityListen = vid;
      listenLocked = true;
      // 유튜브가 나중에 선호를 다시 쓸 수 있어 두 번 되돌리고, 두 번째에 보관본을 지움
      if (!music) {
        bgDown = vid; // 앱으로 돌아오면 원래 화질로
        nativeSetTimeout(function () { restoreSaverPref(true); }, 2000);
        nativeSetTimeout(function () { restoreSaverPref(false); }, 8000);
      }
    } else listenLocked = false;
    log('info', 'quality', (listen ? '듣기 모드: ' : '') + '화질 ' + (Q_LABEL[target] || target) + '로 설정 (원하는 화질 ' + want + ', 위치 ' + at.toFixed(1) + '초, 가능: ' + levels.map(function (q) { return Q_LABEL[q] || q; }).join('/') + ') [' + vid + ']');
  }

  // ===========================================================================
  // 광고 차단 감지 경고
  // ===========================================================================
  var lastWarnAt = 0, resumeUntil = 0;
  function onAntiAdblock(el) {
    var t = now();
    if (t - lastWarnAt > 3000) {
      stat('warn', 1, 0);
      log('warn', 'detect', '광고 차단 감지 경고가 떴음: <' + describe(el) + '>. 1층(데이터 제거)이 감지된 것일 수 있음. CLAUDE.md "경고 팝업이 뜸" 참고');
    }
    lastWarnAt = t;
    if (!F.antiAdblock.autoDismiss) return;
    var dlg = null;
    for (var i = 0; i < F.antiAdblock.dialogSelectors.length && !dlg; i++) {
      try { dlg = el.closest(F.antiAdblock.dialogSelectors[i]); } catch (e) { /* ignore */ }
    }
    try { if (dlg && typeof dlg.close === 'function') dlg.close(); } catch (e) { /* ignore */ }
    try { (dlg || el).remove(); } catch (e) { /* ignore */ }
    F.antiAdblock.backdropSelectors.forEach(function (s) {
      try { document.querySelectorAll(s).forEach(function (b) { b.remove(); }); } catch (e) { /* ignore */ }
    });
    var v = videoOf(mainPlayer()) || document.querySelector(F.player.selector + ' video');
    if (v && v.paused) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
    resumeUntil = now() + 1200;
    log('info', 'detect', '경고 팝업을 닫고 재생을 이어감');
  }

  // ===========================================================================
  // 백그라운드 재생 (안드로이드): 페이지가 항상 '보이는 중'이라고 믿게 함
  // ===========================================================================
  var BG = { active: PLATFORM === 'android' && on('background'), installed: false };
  function installBackground() {
    if (PLATFORM !== 'android' || BG.installed) return;
    BG.installed = true;
    var D = Document.prototype;
    function fake(prop, value) {
      var d = Object.getOwnPropertyDescriptor(D, prop);
      if (!d || !d.get) return;
      var orig = d.get;
      try {
        Object.defineProperty(D, prop, {
          configurable: true, enumerable: d.enumerable,
          get: disguise(function () { return BG.active || capturing() ? value : orig.call(this); }, orig)
        });
      } catch (e) { log('error', 'bg', prop + ' 고정 실패: ' + e.message); }
    }
    fake('hidden', false);
    fake('webkitHidden', false);
    fake('visibilityState', 'visible');
    fake('webkitVisibilityState', 'visible');
    var block = function (e) { if (BG.active || capturing()) { e.stopImmediatePropagation(); } }; // 오프라인 저장 중에도 (화면을 꺼도 저장이 이어지게)
    F.background.blockEvents.forEach(function (t) {
      W.addEventListener(t, block, true);
      document.addEventListener(t, block, true);
    });
    try {
      var hf = Document.prototype.hasFocus;
      Document.prototype.hasFocus = disguise(function hasFocus() { return BG.active || capturing() ? true : hf.call(this); }, hf);
    } catch (e) { /* ignore */ }
    // 작은 화면(PIP)에서 유튜브가 영상을 멈추지 않게.
    // 유튜브 플레이어는 창 크기가 바뀔 때 outerWidth×outerHeight를 screen 크기와 비교해 작으면 'PIP'로 보고(visibility.pictureInPicture),
    // 프리미엄이 아닌 영상(backgroundable 아님)은 재생 진행 이벤트마다 pauseVideo() 함 (player base.js XZ / onVideoProgress, 폴드5 실기에서 스택으로 확인).
    // 앱 PIP는 앱이 관리하므로 페이지에는 창이 화면만큼 크다고 알림. 화면 배치는 innerWidth/Height 기준이라 영향 없음.
    ['outerWidth', 'outerHeight'].forEach(function (prop) {
      var owner = Object.getOwnPropertyDescriptor(W, prop) ? W : (W.Window && Window.prototype);
      var d = owner && Object.getOwnPropertyDescriptor(owner, prop);
      if (!d || !d.get) return;
      var orig = d.get;
      try {
        Object.defineProperty(owner, prop, {
          configurable: true, enumerable: d.enumerable, set: d.set,
          get: disguise(function () {
            // 곱(넓이)은 항상 화면 넓이(긴 변×짧은 변)로 고정해 유튜브가 '창이 작아졌다(PIP)'로 볼 일이 없게 하고,
            // 모양은 지금 화면 배치(innerWidth/innerHeight)를 따름: 가로면 긴×짧은, 세로면 짧은×긴.
            //  - 1.5.3까지: 화면 크기를 각각 돌려줘 회전 도중 섞인 값(긴×긴)을 유튜브가 최대 창으로 기억 → 정상 가로 창을 PIP로 오판해 멈춤
            //  - 1.5.5~1.6.0: 둘 다 긴 변(정사각형) → 유튜브 가짜 전체화면이 이 값으로 영상 칸을 정사각형으로 잡아 영상이 아래로 밀려
            //    화면이 반쯤 잘렸음 (폴드5 실기: 창 1029x402, outer 1030x1030, 영상 top 225 = (1030-579)/2)
            // 실제 값은 쓰지 않음: 회전 도중 실제 값이 섞이면 다시 긴×긴이 될 수 있음
            var s = W.screen;
            var a = s ? s.width || 0 : 0, b = s ? s.height || 0 : 0;
            var big = Math.max(a, b), small = Math.min(a, b);
            if (!big || !small) return orig.call(this);
            var landscape = W.innerWidth > W.innerHeight;
            return prop === 'outerWidth' ? (landscape ? big : small) : (landscape ? small : big);
          }, orig)
        });
      } catch (e) { log('error', 'bg', prop + ' 고정 실패: ' + e.message); }
    });
  }

  // ===========================================================================
  // 안드로이드 미디어 알림용 상태 보고 + 명령
  // ===========================================================================
  var lastMedia = '';
  // 앱에 재생 상태를 알릴 화면: 영상(/watch), 쇼츠, 유튜브 뮤직. 홈 피드 미리보기(같은 플레이어를 옮겨 씀)는 제외
  function watchContext() {
    var path = location.pathname;
    return path === '/watch' || path.indexOf('/shorts/') === 0 || location.hostname === 'music.youtube.com';
  }
  var mediaMain = false;
  function mediaLeft() {
    if (PLATFORM !== 'android' || !mediaMain || watchContext()) return;
    mediaMain = false;
    lastMedia = '';
    send('media', { state: 'none', main: false });
  }
  // 저장된 곡 재생(Glide Music): 유튜브 영상 대신 페이지의 소리 요소가 재생하는 동안은 그쪽이 상태를 알리고 조작을 받음
  var localMedia = null;
  function setLocalMedia(h) { localMedia = typeof h === 'function' ? h : null; lastMedia = ''; }
  // 음악 재생 중: 알림·잠금화면 정보(정리한 제목·가수, 반복·좋아요 상태)를 페이지가 덧씌움
  var mediaMeta = null;
  function setMediaMeta(h) { mediaMeta = typeof h === 'function' ? h : null; lastMedia = ''; }
  // 음악 재생 화면(MP.on)일 때만: 이어폰·알림의 재생·일시정지·이전·다음을 음악 쪽이 먼저 처리 (동영상은 아래 예전 처리 그대로 — 음악·동영상 분리)
  var mediaKeys = null;
  // 스마트 듣기(앱)가 말 없는 틈에 잠깐 올린 배속이면 원래 배속을 알림 (잠금화면 진행 막대가 튀지 않게)
  function ssBase(v) {
    var h = document.documentElement, r = h.getAttribute('data-glide-ss');
    return r && +r === v.playbackRate ? (+h.getAttribute('data-glide-ssb') || 1) : v.playbackRate;
  }
  function setMediaKeys(h) { mediaKeys = typeof h === 'function' ? h : null; }
  // 동영상(음악 아님)의 이전·다음을 먼저 처리할 곳 (스마트 듣기: 챕터 넘기기). true 를 돌려주면 예전 처리(다음·이전 영상)는 안 함
  var videoKeys = null, ssRepAt = -1e9;
  function setVideoKeys(h) { videoKeys = typeof h === 'function' ? h : null; }
  function mediaRefresh() { lastMedia = ''; var p = mainPlayer(), v = videoOf(p) || document.querySelector('video'); if (v && p) mediaReport(v, p, 'pause'); }
  function mediaReport(v, p, type) {
    if (localMedia) return;
    // seeked·ratechange: 잠금화면·알림의 진행 위치는 마지막 보고 위치와 배속으로 계산되므로 이동·배속 변화도 알림
    if (type !== 'playing' && type !== 'pause' && type !== 'loadedmetadata' && type !== 'ended' && type !== 'durationchange' && type !== 'seeked' && type !== 'ratechange') return;
    if (!p || !isMainPlayer(p) || !watchContext()) return;
    mediaMain = true;
    var data = { main: true, muted: v.muted, state: v.paused ? 'paused' : 'playing', ad: isAdShowing(p), duration: isFinite(v.duration) ? v.duration : 0, position: v.currentTime || 0, rate: ssBase(v), w: v.videoWidth || 0, h: v.videoHeight || 0 };
    var vid = currentVideoId(p);
    data.videoId = vid;
    try {
      var md = navigator.mediaSession && navigator.mediaSession.metadata;
      if (md && md.title) { data.title = md.title; data.artist = md.artist; }
    } catch (e) { /* ignore */ }
    if (!data.title) {
      try { var vd = p && p.getVideoData && p.getVideoData(); if (vd) { data.title = vd.title; data.artist = vd.author; } } catch (e) { /* ignore */ }
    }
    if (!data.title) data.title = document.title.replace(/ - YouTube$/, '');
    if (vid) data.artwork = 'https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg';
    if (mediaMeta) { try { var mo = mediaMeta(vid); if (mo) for (var mk in mo) data[mk] = mo[mk]; } catch (e) { /* ignore */ } }
    var sig = data.state + data.videoId + data.title + data.ad + (data.music ? nativeStringify(data.music) : '');
    if (sig === lastMedia && type !== 'pause' && type !== 'playing' && type !== 'seeked' && type !== 'ratechange') return;
    lastMedia = sig;
    send('media', data);
  }

  function mainPlayer() {
    return document.querySelector('#movie_player') || document.querySelector(F.player.selector);
  }
  var TGL = { on: false, at: 0 };
  function runCommand(cmd, arg) {
    if (localMedia && PLATFORM === 'android') { try { if (localMedia(cmd, arg)) return; } catch (e) { log('error', 'cmd', '저장된 곡 조작 실패: ' + e.message); } }
    if (mediaKeys && PLATFORM === 'android') { try { if (mediaKeys(cmd, arg)) return; } catch (e) { log('error', 'cmd', '음악 ' + cmd + ' 실패: ' + e.message); } }
    // 영상 화면을 떠났으면 알림·블루투스의 재생 조작이 홈 피드 미리보기를 틀지 않게 무시
    if (PLATFORM === 'android' && !watchContext() && (cmd === 'play' || cmd === 'toggle' || cmd === 'next' || cmd === 'prev')) {
      log('info', 'cmd', cmd + ' 무시 (영상 화면이 아님)');
      return;
    }
    // 오프라인 저장 중에는 알림·블루투스·잠금화면의 재생 조작을 받지 않음 (다음 영상으로 넘어가면 저장이 깨짐)
    if (capturing() && (cmd === 'play' || cmd === 'pause' || cmd === 'toggle' || cmd === 'next' || cmd === 'prev' || cmd === 'seek' || cmd === 'seekBy')) {
      log('info', 'cmd', cmd + ' 무시 (오프라인 저장 중)');
      return;
    }
    if (videoKeys && PLATFORM === 'android' && (cmd === 'next' || cmd === 'prev') && !musicNow()) { try { if (videoKeys(cmd)) return; } catch (e) { log('error', 'cmd', '동영상 ' + cmd + ' 실패: ' + e.message); } }
    var p = mainPlayer();
    var v = videoOf(p) || document.querySelector('video');
    try {
      switch (cmd) {
        case 'play': if (v) v.play(); break;
        case 'pause': if (v) v.pause(); break;
        case 'toggle': if (v) {
          // 연달아 누를 때(이어폰): 1.2초 안이면 방금 보낸 뜻을 기준으로 뒤집음 (영상이 아직 반응하기 전이라 같은 명령이 두 번 가던 것)
          var wasOn = TGL.at && Date.now() - TGL.at < 1200 ? TGL.on : !v.paused;
          TGL.on = !wasOn; TGL.at = Date.now();
          if (TGL.on) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } else v.pause();
        } break;
        case 'next':
          if (p && typeof p.nextVideo === 'function') p.nextVideo();
          else { var nb = document.querySelector('.ytp-next-button, button[aria-label*="다음"], .player-controls-middle button:last-child'); if (nb) nb.click(); }
          break;
        case 'prev':
          if (v && v.currentTime > 3) v.currentTime = 0;
          else if (p && typeof p.previousVideo === 'function') p.previousVideo();
          else history.back();
          break;
        case 'seek': if (v && typeof arg === 'number') v.currentTime = arg; break;
        // 지금 위치에서 앞/뒤로 (알림창·잠금화면·이어폰의 10초 버튼). 광고 중에는 무시 (광고 처리와 겹치지 않게)
        case 'seekBy':
          if (v && typeof arg === 'number' && !SK.inAd && isFinite(v.currentTime)) {
            var end = isFinite(v.duration) && v.duration > 0 ? v.duration - 0.5 : Infinity;
            v.currentTime = Math.max(0, Math.min(end, v.currentTime + arg));
          }
          break;
        case 'status': if (v) { lastMedia = ''; mediaReport(v, p, 'pause'); } break;
        case 'diag': logBootInfo(); break;
        default: if (commandHandlers[cmd]) commandHandlers[cmd](arg);
      }
    } catch (e) { log('error', 'cmd', cmd + ' 실패: ' + e.message); }
  }

  // ===========================================================================
  // 시작
  // ===========================================================================
  function logBootInfo() {
    log('info', 'core', '코어 ' + CORE_VERSION + ' (API ' + CORE_API + ') · 필터 ' + F.version + ' · ' + PLATFORM + (IS_MOBILE_SITE ? ' · 모바일 사이트' : '') +
      ' · 설정 ' + ['prune', 'network', 'skip', 'cosmetic', 'background'].map(function (k) { return k + '=' + (S[k] ? 'on' : 'off'); }).join(' ') + (S.enabled ? '' : ' · 전체 꺼짐'));
  }

  installBackground();
  initStyles();
  var capture = { capture: true, passive: true };
  ['loadstart', 'emptied', 'loadedmetadata', 'durationchange', 'playing', 'play', 'pause', 'ended', 'seeking', 'seeked', 'waiting'].forEach(function (t) { document.addEventListener(t, onMedia, capture); });
  document.addEventListener('ratechange', onRate, capture);
  document.addEventListener('volumechange', onVolume, capture);
  document.addEventListener('timeupdate', onTime, capture);
  document.addEventListener('animationstart', onAnimation, capture);

  // 요소 만들기: 유튜브는 Trusted Types 정책으로 innerHTML 대입을 막으므로 요소를 직접 만듦
  //   makeEl('svg', {viewBox: '0 0 24 24'}, [makeEl('path', {d: '…'})])  (svg 안의 요소는 자동으로 SVG 네임스페이스)
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var SVG_TAGS = { svg: 1, path: 1, circle: 1, rect: 1, g: 1, defs: 1, linearGradient: 1, stop: 1 };
  function makeEl(tag, attrs, children) {
    var e = SVG_TAGS[tag] ? document.createElementNS(SVG_NS, tag) : document.createElement(tag);
    for (var k in (attrs || {})) {
      if (k === 'text') e.textContent = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (children || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }

  // glide-plus.js가 쓰는 연결 통로. 페이지 코드가 우연히 건드리지 않도록 Symbol 키에 숨김
  try {
    Object.defineProperty(W, Symbol.for('glide.api'), {
      value: Object.freeze({
        version: CORE_VERSION, platform: PLATFORM, mobileSite: IS_MOBILE_SITE,
        settings: function () { return S; },
        filters: function () { return F; },
        onSettings: function (cb) { settingsListeners.push(cb); },
        onFilters: function (cb) { filtersListeners.push(cb); },
        onCommand: function (name, cb) { commandHandlers[name] = cb; },
        run: runCommand, // 페이지 안에서 앱 명령과 같은 길로 (영상 ⋯ 메뉴의 대본·많이 본 구간)
        addTransformer: function (t) { transformers.push(t); },
        send: send, sendBinary: sendBinary, capturing: capturing, log: log, stat: stat,
        mainPlayer: mainPlayer, playerOf: playerOf, videoOf: videoOf, isMainPlayer: isMainPlayer,
        isAdShowing: isAdShowing, inAd: function () { return SK.inAd; },
        afterAd: function () { return perf() < SK.guardUntil; },
        urlVideoId: urlVideoId, currentVideoId: currentVideoId, musicNow: musicNow, setLocalMedia: setLocalMedia, setMediaMeta: setMediaMeta, mediaRefresh: mediaRefresh, setMediaKeys: setMediaKeys, setVideoKeys: setVideoKeys,
        videoMeta: function (id) { return (id && videoMeta.get(id)) || null; },
        getPath: getPath, setTimeout: nativeSetTimeout, clearTimeout: nativeClearTimeout,
        parse: nativeParse, stringify: nativeStringify, disguise: disguise, el: makeEl
      })
    });
  } catch (e) { /* ignore */ }

  if (urlVideoId()) markStart(urlVideoId(), Date.now() - Math.round(perf()));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { rcInit(); rcCheck(); }, { once: true });
  else rcInit();
  logBootInfo();
  if (PLATFORM !== 'android') { try { document.dispatchEvent(new CustomEvent('glide:ready')); } catch (e) { /* ignore */ } }
  send('hello', { core: CORE_VERSION, api: CORE_API, filters: F.version, platform: PLATFORM, url: location.href });
})();

;
/*!
 * Glide plus — 유튜브 편의 기능 (PC 확장 프로그램 + 안드로이드 앱 공용)
 *
 * 광고 차단(glide-core.js)과 분리된 파일입니다. 여기서 문제가 나도 광고 차단에는 영향이 없도록,
 * 코어가 열어 둔 연결 통로(window[Symbol.for('glide.api')])로만 주고받습니다. 반드시 코어 다음에 실행.
 *
 *   - 협찬·인트로·구독 요청 구간 건너뛰기 (SponsorBlock 공개 DB, 데이터는 호스트가 받아 전달)
 *   - 채널별 배속 기억
 *   - 쇼츠 숨기기 / 쇼츠를 일반 플레이어로 열기
 *   - 보기 싫은 채널·키워드 차단 (추천·검색 데이터 단계에서 제거)
 *   - 가장 많이 본 구간으로 이동
 *   - 수면 타이머 (명령으로 동작, 앱 UI에서 사용)
 *
 * 설정 키는 settings에, 동작 값(선택자 등)은 filters.json의 plus 항목에 있습니다.
 */
(function () {
  'use strict';

  var W = window;
  var G = W[Symbol.for('glide.api')];
  if (!G || W[Symbol.for('glide.plus')]) return;
  try { Object.defineProperty(W, Symbol.for('glide.plus'), { value: true }); } catch (e) { return; }

  var PLUS_VERSION = '1.0.0';
  var DEF = {
    sponsorBlock: true, sbCategories: ['sponsor', 'selfpromo', 'interaction', 'intro'],
    channelSpeed: true, defaultRate: 1, channelRates: {},
    hideShorts: true, shortsAsVideo: true,
    blockChannels: [], blockKeywords: [], hideTopics: [],
    peakButton: true, resume: true
  };
  var S = G.settings();
  var P = plusFilters();
  function opt(k) { return S[k] === undefined || S[k] === null ? DEF[k] : S[k]; }
  function on(k) { return !!(S.enabled && opt(k)); }
  function now() { return Date.now(); }
  function log(level, msg) { G.log(level, 'plus', msg); }
  function plusFilters() {
    var p = G.filters().plus || {};
    return {
      shortsHide: p.shortsHide || {},
      learnDelayMs: p.learnDelayMs || 2500,
      sbMinSegment: p.sbMinSegment || 1,
      peakMinStartPct: p.peakMinStartPct === undefined ? 3 : p.peakMinStartPct,
      toastMs: p.toastMs || 5000,
      sleepFadeMs: p.sleepFadeMs || 10000,
      blockItemKeys: p.blockItemKeys || []
    };
  }

  G.onSettings(function (s) {
    var prev = S;
    S = s;
    compileBlock();
    updateShortsStyle();
    if (!prev.shortsAsVideo && on('shortsAsVideo')) shortsRedirect();
    if (prev.sponsorBlock !== S.sponsorBlock || String(prev.sbCategories) !== String(S.sbCategories)) { SB.vid = null; SB.segs = []; }
    updatePeakButton();
  });
  G.onFilters(function () { P = plusFilters(); compileBlock(); updateShortsStyle(); });

  // ===========================================================================
  // 공통: 현재 영상
  // ===========================================================================
  function videoIdOf(p) { return G.urlVideoId() || G.currentVideoId(p); }
  function contentPlaying(p) { return p && G.isMainPlayer(p) && !G.isAdShowing(p) && !G.inAd(); }

  // ===========================================================================
  // 쇼츠
  // ===========================================================================
  var shortsStyle = null;
  function updateShortsStyle() {
    if (!shortsStyle) { shortsStyle = document.createElement('style'); shortsStyle.setAttribute('data-glide', 's'); }
    var sels = [];
    if (on('hideShorts')) {
      sels = (P.shortsHide.common || []).concat((G.mobileSite ? P.shortsHide.mobile : P.shortsHide.desktop) || []);
    }
    shortsStyle.textContent = sels.map(function (s) { return s + '{display:none!important}'; }).join('\n');
    mountStyle(shortsStyle);
  }
  // 문서 시작 시점에는 <head>가 없어 <html>에 붙이는데, 파서가 지울 수 있어 문서 준비 때 다시 붙임
  function mountStyle(el) {
    var parent = document.head || document.documentElement;
    if (parent && el.parentNode !== parent) parent.appendChild(el);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { if (shortsStyle) mountStyle(shortsStyle); }, { once: true });
  function shortsRedirect() {
    if (!on('shortsAsVideo')) return;
    var m = location.pathname.match(/^\/shorts\/([\w-]{6,})/);
    if (!m) return;
    log('info', '쇼츠를 일반 플레이어로 엶: ' + m[1]);
    location.replace('/watch?v=' + m[1]);
  }
  ['pushState', 'replaceState'].forEach(function (name) {
    var orig = history[name];
    if (typeof orig !== 'function') return;
    history[name] = G.disguise(function () { var r = orig.apply(this, arguments); try { shortsRedirect(); } catch (e) { /* ignore */ } return r; }, orig);
  });
  W.addEventListener('popstate', function () { shortsRedirect(); }, true);

  // ===========================================================================
  // 보기 싫은 채널·키워드 차단 (추천·검색·홈 데이터에서 항목 자체를 뺌)
  //   채널: "@핸들", "UC..."(채널 ID), 또는 채널 이름(정확히 일치)
  //   키워드: 제목·채널명 등에 포함되면 제외 (대소문자 무시)
  // ===========================================================================
  var ITEM_KEYS = {
    videoRenderer: 1, compactVideoRenderer: 1, gridVideoRenderer: 1, videoWithContextRenderer: 1,
    reelItemRenderer: 1, shortsLockupViewModel: 1, lockupViewModel: 1, playlistVideoRenderer: 1,
    compactRadioRenderer: 1, radioRenderer: 1, playlistRenderer: 1, compactPlaylistRenderer: 1,
    gridPlaylistRenderer: 1, movieRenderer: 1, compactMovieRenderer: 1
  };
  var BL = { ids: {}, handles: {}, names: {}, keywords: [], vids: {}, any: false };
  function compileBlock() {
    BL = { ids: {}, handles: {}, names: {}, keywords: [], vids: {}, any: false };
    // 영상 ⋮ 메뉴 '관심 없음'으로 고른 영상 (앱 목록 hiddenVideos)
    (opt('hiddenVideos') || []).forEach(function (v) { if (/^[\w-]{11}$/.test(v)) { BL.vids[v] = 1; BL.any = true; } });
    P.blockItemKeys.forEach(function (k) { ITEM_KEYS[k] = 1; });
    (opt('blockChannels') || []).forEach(function (c) {
      c = String(c || '').trim();
      if (!c) return;
      if (/^UC[\w-]{20,}$/.test(c)) BL.ids[c] = 1;
      else if (c[0] === '@') BL.handles['/' + c.toLowerCase()] = 1;
      else BL.names[c.toLowerCase()] = 1;
      BL.any = true;
    });
    (opt('blockKeywords') || []).forEach(function (k) {
      k = String(k || '').trim().toLowerCase();
      if (k) { BL.keywords.push(k); BL.any = true; }
    });
    // 보기 싫은 주제 묶음 (1.0.1, 설정 hideTopics = filters.json topicPacks 의 id). 홈·영상 아래 추천에서만 — 직접 검색한 결과는 그대로
    BL.topics = topicWords(opt('hideTopics'));
    if (BL.topics.length) BL.any = true;
  }
  // [{w: 낱말, name: 묶음 이름}]
  function topicWords(ids) {
    var on = {}, out = [];
    (ids || []).forEach(function (id) { on[id] = 1; });
    (G.filters().topicPacks || []).forEach(function (p) {
      if (!p || !on[p.id]) return;
      var ex = (p.except || []).map(function (x) { return String(x || '').toLowerCase(); });
      (p.words || []).forEach(function (w) { w = String(w || '').trim().toLowerCase(); var lb = w[0] === '^'; if (lb) w = w.slice(1); if (w) out.push({ w: w, lb: lb, ex: ex, name: p.name }); });
    });
    return out;
  }
  // 낱말이 들어 있는지: lb = 낱말 첫머리에서만 (앞 글자가 한글·영문·숫자면 아님) · ex = 이 말이 있으면 그 묶음은 안 걸림
  function topicHit(t, x) {
    for (var i = 0; i < x.ex.length; i++) if (x.ex[i] && t.indexOf(x.ex[i]) !== -1) return false;
    var at = t.indexOf(x.w);
    while (at !== -1) { if (!x.lb || at === 0 || !/[가-힣a-z0-9]/.test(t[at - 1])) return true; at = t.indexOf(x.w, at + 1); }
    return false;
  }
  compileBlock();

  function firstKey(o) { for (var k in o) return k; return null; }
  function itemBody(it) {
    var k = firstKey(it);
    if (!k) return null;
    if (k === 'richItemRenderer') {
      var c = it.richItemRenderer && it.richItemRenderer.content;
      var k2 = c && firstKey(c);
      return k2 && ITEM_KEYS[k2] ? c[k2] : null;
    }
    return ITEM_KEYS[k] ? it[k] : null;
  }
  // 항목 안의 글자·채널 정보 모으기 (깊이·개수 제한)
  function collect(node) {
    var out = { texts: [], ids: [], handles: [] };
    var stack = [[node, 0]], seen = 0;
    while (stack.length && seen < 600) {
      var pair = stack.pop(), o = pair[0], d = pair[1];
      seen++;
      if (!o || typeof o !== 'object' || d > 10) continue;
      for (var k in o) {
        var v = o[k];
        if (typeof v === 'string') {
          if (k === 'text' || k === 'simpleText' || k === 'content' || k === 'label' || k === 'title') out.texts.push(v);
          else if (k === 'browseId' && v.indexOf('UC') === 0) out.ids.push(v);
          else if ((k === 'canonicalBaseUrl' || k === 'url') && v.indexOf('/@') === 0) out.handles.push(v.split(/[/?#]/).slice(0, 2).join('/').toLowerCase());
        } else if (v && typeof v === 'object') stack.push([v, d + 1]);
      }
    }
    return out;
  }
  function blockedReason(body, search) {
    var vid = body && (body.videoId || body.contentId);
    if (vid && BL.vids[vid]) return '관심 없음';
    var c = collect(body), i;
    for (i = 0; i < c.ids.length; i++) if (BL.ids[c.ids[i]]) return '채널 ' + c.ids[i];
    for (i = 0; i < c.handles.length; i++) if (BL.handles[c.handles[i]]) return '채널 ' + c.handles[i].slice(1);
    for (i = 0; i < c.texts.length; i++) {
      var t = c.texts[i].trim().toLowerCase();
      if (BL.names[t]) return '채널 ' + c.texts[i].trim();
      for (var j = 0; j < BL.keywords.length; j++) if (t.indexOf(BL.keywords[j]) !== -1) return '키워드 "' + BL.keywords[j] + '"';
      if (!search) for (var k = 0; k < BL.topics.length; k++) if (topicHit(t, BL.topics[k])) return '주제 ' + BL.topics[k].name;
    }
    return null;
  }
  // 직접 검색한 결과인지 (보기 싫은 주제는 검색에서는 빼지 않음): 검색 요청이거나 검색 화면의 첫 데이터
  function isSearchSrc(src) { return /\/search\b/.test(String(src || '')) || (/^yt|initial/i.test(String(src || '')) && location.pathname === '/results'); }
  G.addTransformer({
    name: 'block',
    active: function () { return S.enabled && BL.any; },
    run: function (root, src) {
      var removed = 0, reasons = {}, stack = [root], visited = 0, search = isSearchSrc(src);
      while (stack.length) {
        var o = stack.pop();
        if (++visited > 300000) break;
        if (Array.isArray(o)) {
          for (var i = o.length - 1; i >= 0; i--) {
            var it = o[i];
            if (!it || typeof it !== 'object') continue;
            var body = itemBody(it);
            if (body) {
              var why = blockedReason(body, search);
              if (why) { o.splice(i, 1); removed++; reasons[why] = (reasons[why] || 0) + 1; continue; }
            }
            stack.push(it);
          }
        } else {
          for (var k in o) { var v = o[k]; if (v && typeof v === 'object') stack.push(v); }
        }
      }
      if (removed) log('info', '차단 목록으로 ' + removed + '개 숨김 (' + src + '): ' + Object.keys(reasons).map(function (r) { return r + '×' + reasons[r]; }).join(', '));
      return removed > 0;
    }
  });

  // ===========================================================================
  // 홈 피드의 커뮤니티 글 숨김 (2026-11-21, 사용자: 구독 안 한 채널의 커뮤니티 글 추천은 필요 없음)
  //  홈(주소 '/')의 목록에서만 뺌 — 구독 탭·채널 페이지의 게시물은 그대로. 설정 hideHomePosts(기본 켬)
  // ===========================================================================
  var POST_KEYS = { backstagePostThreadRenderer: 1, backstagePostRenderer: 1, postRenderer: 1, sharedPostRenderer: 1, postThreadRenderer: 1 };
  function isPostItem(it) {
    var k = firstKey(it);
    if (!k) return false;
    if (POST_KEYS[k]) return true;
    var c = it[k] && it[k].content;
    if (k === 'richItemRenderer' && c) return !!POST_KEYS[firstKey(c)];
    if (k === 'richSectionRenderer' && c) {
      // 게시물만 모은 칸(최신 게시물 줄)
      try { var str = G.stringify(c); return /"(backstagePostThreadRenderer|postRenderer|backstagePostRenderer)"/.test(str) && !/"(videoRenderer|lockupViewModel|videoWithContextRenderer|reelItemRenderer|shortsLockupViewModel)"/.test(str); } catch (e) { return false; }
    }
    return false;
  }
  G.addTransformer({
    name: 'homePosts',
    active: function () { return S.enabled && opt('hideHomePosts') !== false && location.pathname === '/' && G.mobileSite; },
    run: function (root, src) {
      if (src.indexOf('/next') !== -1 || src.indexOf('/player') !== -1) return false;
      var removed = 0, stack = [root], visited = 0;
      while (stack.length) {
        var o = stack.pop();
        if (++visited > 200000) break;
        if (Array.isArray(o)) {
          for (var i = o.length - 1; i >= 0; i--) {
            var it = o[i];
            if (!it || typeof it !== 'object') continue;
            if (isPostItem(it)) { o.splice(i, 1); removed++; continue; }
            stack.push(it);
          }
        } else for (var k in o) { var v = o[k]; if (v && typeof v === 'object') stack.push(v); }
      }
      if (removed) log('info', '홈 커뮤니티 글 ' + removed + '개 숨김 (' + src + ')');
      return removed > 0;
    }
  });

  // ===========================================================================
  // 홈에서 노래 빼기 (2026-11-28, 사용자: "노래를 계속 들으니 홈의 절반 넘게 노래·재생목록으로 덮였다. 동영상 홈엔 동영상만, 뮤직비디오는 검색해서 보면 된다")
  //  홈(주소 '/')의 목록에서만: 재생목록·믹스(데이터 종류), 뮤직비디오·가사·무대·플레이리스트 영상(제목), 음악 채널(Topic·기획사·음악 방송).
  //  검색·채널·구독·영상 아래 추천은 그대로. 설정 hideHomeMusic(기본 켬). 낱말은 filters.json plus.homeMusic 으로 고칠 수 있음
  // ===========================================================================
  var HM_LIST = { compactRadioRenderer: 1, radioRenderer: 1, playlistRenderer: 1, compactPlaylistRenderer: 1, gridPlaylistRenderer: 1 };
  var HM_TITLE = '(\\bm\\/?v\\b|뮤직 ?비디오|뮤비|music video|official (audio|video|visualizer|lyric|mv|m\\/v)|lyric video|track video|\\blyrics?\\b|가사|visualizer|performance video|dance practice|안무 ?영상|live clip|special clip|라이브 ?클립|무대|교차 ?편집|직캠|fancam|커버|cover by|노래방|karaoke|playlist|(?<!뉴스)플레이리스트|플리(?!마켓)|노래 ?모음|노동요|\\bost\\b|full album|정규 ?앨범|뮤직|\\bmusic\\b|노래|\\bsongs?\\b|\\bk-?pop\\b|케이팝(?! ?데몬)|음악|가요|팝송|명곡|띵곡|믹스|\\bmix\\b|\\bremix\\b|음원)';
  var HM_CH = '( - topic\\b| - 주제( |$)|vevo$|hybe labels|smtown|jyp entertainment|1thek|원더케이|stone music|mnet|kbs kpop|kbs world tv|mbckpop|sbs kpop|\\bm2\\b|딩고 ?뮤직|dingo music|킬링보이스|studio choom|스튜디오 춤|starshiptv|yg entertainment|bangtantv|genie ?music|지니뮤직|\\bmelon\\b|(?<![가-힣])멜론|kakao entertainment|\\bmusic\\b|뮤직|records$|레코즈)';
  var HM = { t: null, c: null, src: '' };
  function hmCompile() {
    var p = (G.filters().plus || {}).homeMusic || {}, key = (p.title || '') + '|' + (p.channel || '');
    if (HM.t && HM.src === key) return;
    HM.src = key;
    try { HM.t = new RegExp(p.title || HM_TITLE, 'i'); } catch (e) { HM.t = new RegExp(HM_TITLE, 'i'); }
    try { HM.c = new RegExp(p.channel || HM_CH, 'i'); } catch (e) { HM.c = new RegExp(HM_CH, 'i'); }
  }
  function hmNorm(t) { try { t = t.normalize('NFKC'); } catch (e) { /* 옛 엔진 */ } return t.toLowerCase().trim(); }
  function musicReason(it) {
    var k = firstKey(it), body = it[k];
    if (k === 'richItemRenderer') { var c = body && body.content; k = c && firstKey(c); body = k ? c[k] : null; }
    if (!k || !body || typeof body !== 'object') return null;
    if (HM_LIST[k]) return '재생목록';
    if (k === 'lockupViewModel') {
      var ct = String(body.contentType || ''), id = String(body.contentId || '');
      if (/PLAYLIST|ALBUM|PODCAST/.test(ct) || /^(RD|PL|OLAK|VL)/.test(id)) return '재생목록·믹스';
    }
    if (!ITEM_KEYS[k] || k === 'reelItemRenderer' || k === 'shortsLockupViewModel') return null;
    hmCompile();
    // 제목은 항목 깊숙이 있을 수 있어 넉넉히 읽음 (collect 의 600개 제한에서는 일부 제목을 못 읽었음)
    var tx = [], st = [[body, 0]], seen = 0;
    while (st.length && seen < 4000) {
      var pr = st.pop(), o = pr[0], d = pr[1]; seen++;
      if (!o || typeof o !== 'object' || d > 16) continue;
      for (var kk in o) { var vv = o[kk]; if (typeof vv === 'string') { if (kk === 'text' || kk === 'simpleText' || kk === 'content' || kk === 'title' || kk === 'label') tx.push(vv); } else if (vv && typeof vv === 'object') st.push([vv, d + 1]); }
    }
    for (var i = 0; i < tx.length; i++) {
      var t = hmNorm(tx[i]);
      if (!t || t.length > 300) continue;
      if (HM.c.test(t)) return '음악 채널';
      if (HM.t.test(t)) return '노래';
    }
    return null;
  }
  // 새 홈(glide-android.js)이 Glide 가 찾은 영상에도 같은 기준을 쓰게 (G 는 얼려 있어 Symbol 로 넘김)
  try { Object.defineProperty(W, Symbol.for('glide.homeMusic'), { value: function (it) { return S.enabled && opt('hideHomeMusic') !== false ? musicReason(it) : null; } }); } catch (e) { /* ignore */ }
  G.addTransformer({
    name: 'homeMusic',
    active: function () { return S.enabled && opt('hideHomeMusic') !== false && location.pathname === '/' && G.mobileSite; },
    run: function (root, src) {
      // Glide 가 직접 받은 목록(음악 탭 차트·추천 탭, '#glide')은 그대로
      if (src.indexOf('/next') !== -1 || src.indexOf('/player') !== -1 || src.indexOf('#glide') !== -1 || isSearchSrc(src)) return false;
      var removed = 0, reasons = {}, stack = [root], visited = 0;
      while (stack.length) {
        var o = stack.pop();
        if (++visited > 300000) break;
        if (Array.isArray(o)) {
          for (var i = o.length - 1; i >= 0; i--) {
            var it = o[i];
            if (!it || typeof it !== 'object') continue;
            var why = musicReason(it);
            if (why) { o.splice(i, 1); removed++; reasons[why] = (reasons[why] || 0) + 1; continue; }
            stack.push(it);
          }
        } else for (var k in o) { var v = o[k]; if (v && typeof v === 'object') stack.push(v); }
      }
      if (removed) log('info', '홈에서 노래 ' + removed + '개 뺌 (' + src + '): ' + Object.keys(reasons).map(function (r) { return r + '×' + reasons[r]; }).join(', '));
      return removed > 0;
    }
  });

  // ===========================================================================
  // 가장 많이 본 구간 (유튜브의 '가장 많이 다시 본 구간' 그래프 데이터)
  // ===========================================================================
  var PK = {}; // videoId → [{s, d, v}]
  function collectHeatmap(root) {
    var found = 0, stack = [root], visited = 0;
    while (stack.length && visited < 200000) {
      var o = stack.pop();
      visited++;
      if (!o || typeof o !== 'object') continue;
      if (o.macroMarkersListEntity && o.macroMarkersListEntity.markersList) {
        var e = o.macroMarkersListEntity, ml = e.markersList;
        if (ml.markerType === 'MARKER_TYPE_HEATMAP' && Array.isArray(ml.markers) && e.externalVideoId) {
          PK[e.externalVideoId] = ml.markers.map(function (m) {
            return { s: +m.startMillis / 1000, d: +m.durationMillis / 1000, v: +(m.intensityScoreNormalized || 0) };
          });
          found++;
        }
        continue;
      }
      if (Array.isArray(o)) for (var i = 0; i < o.length; i++) stack.push(o[i]);
      else for (var k in o) { var v = o[k]; if (v && typeof v === 'object') stack.push(v); }
    }
    return found;
  }
  G.addTransformer({
    name: 'peak',
    active: function () { return S.enabled && !!opt('peakButton'); },
    run: function (root, src) {
      if (src.indexOf('/next') === -1 && src.indexOf('ytInitialData') === -1 && src.indexOf('get_watch') === -1) return false;
      var n = collectHeatmap(root);
      if (n) { log('debug', '가장 많이 본 구간 데이터 확보 (' + src + ')'); nativeLater(updatePeakButton, 0); }
      return false; // 읽기만 함
    }
  });
  function peakTime(vid, duration) {
    var list = PK[vid];
    if (!list || !list.length) return null;
    var minStart = (duration || 0) * P.peakMinStartPct / 100, best = null;
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (m.s < minStart) continue;
      if (!best || m.v > best.v) best = m;
    }
    return best ? best.s : null;
  }
  function jumpPeak() {
    var p = G.mainPlayer(), v = G.videoOf(p);
    if (!p || !v || !contentPlaying(p)) return false;
    var t = peakTime(videoIdOf(p), v.duration);
    if (t === null) { toast(p, '이 영상은 구간 데이터가 없어요'); return false; }
    v.currentTime = t;
    toast(p, '가장 많이 본 구간으로 이동했어요 (' + fmt(t) + ')');
    log('info', '가장 많이 본 구간으로 이동: ' + fmt(t));
    return true;
  }
  var peakBtn = null;
  var PEAK_ICON = 'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2036%2036%22%3E%3Cpath%20d%3D%22M8%2026l6.5-9%204.5%205%203.5-6%205.5%2010z%22%20fill%3D%22none%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222.2%22%20stroke-linejoin%3D%22round%22%20stroke-linecap%3D%22round%22%2F%3E%3Ccircle%20cx%3D%2222.5%22%20cy%3D%2211%22%20r%3D%222.2%22%20fill%3D%22%23DDF46A%22%2F%3E%3C%2Fsvg%3E';
  function updatePeakButton() {
    if (G.mobileSite) return; // 폰은 앱 화면의 버튼을 씀
    var p = G.mainPlayer();
    var controls = p && p.querySelector('.ytp-right-controls');
    var show = on('peakButton') && p && G.isMainPlayer(p) && !!PK[videoIdOf(p)];
    if (!show) { if (peakBtn) peakBtn.hidden = true; return; }
    if (!controls) return;
    if (!peakBtn || !peakBtn.isConnected) {
      peakBtn = document.createElement('button');
      peakBtn.className = 'ytp-button glide-peak-button';
      peakBtn.setAttribute('aria-label', '가장 많이 본 구간으로');
      peakBtn.setAttribute('data-title-no-tooltip', '가장 많이 본 구간으로');
      peakBtn.title = '가장 많이 본 구간으로';
      // 아이콘은 배경 이미지로 (유튜브 플레이어 CSS가 버튼 안 SVG 색을 덮어쓰지 않게)
      peakBtn.style.cssText = 'background:url("' + PEAK_ICON + '") center/70% no-repeat';
      peakBtn.addEventListener('click', function (e) { e.stopPropagation(); jumpPeak(); });
      controls.insertBefore(peakBtn, controls.firstChild);
    }
    peakBtn.hidden = false;
  }

  // ===========================================================================
  // SponsorBlock: 협찬·자기 홍보·구독 요청·인트로 등 사용자 표시 구간 건너뛰기
  //   구간 데이터는 호스트(확장 background / 앱)가 받아서 'sb' 명령으로 넘겨 줌
  // ===========================================================================
  var SB = { vid: null, segs: [], done: {} };
  var SB_LABEL = { sponsor: '협찬', selfpromo: '자기 홍보', interaction: '구독·좋아요 요청', intro: '인트로', outro: '아웃트로', preview: '미리보기', music_offtopic: '음악 외 구간', filler: '잡담' };
  function sbRequest(vid) {
    if (!on('sponsorBlock') || !vid || SB.vid === vid) return;
    SB.vid = vid; SB.segs = []; SB.done = {};
    G.send('sb:req', { videoId: vid, categories: opt('sbCategories') });
  }
  G.onCommand('sb', function (arg) {
    if (!arg || arg.videoId !== SB.vid) return;
    var cats = opt('sbCategories');
    SB.segs = (arg.segments || []).filter(function (s) {
      return s && Array.isArray(s.segment) && (s.actionType || 'skip') === 'skip' && cats.indexOf(s.category) !== -1 &&
        s.segment[1] - s.segment[0] >= P.sbMinSegment;
    }).map(function (s) { return { s: +s.segment[0], e: +s.segment[1], cat: s.category, id: s.UUID || (s.segment[0] + '-' + s.category) }; })
      .sort(function (a, b) { return a.s - b.s; });
    if (SB.segs.length) log('info', '건너뛸 구간 ' + SB.segs.length + '개 받음 [' + arg.videoId + ']: ' + SB.segs.map(function (x) { return (SB_LABEL[x.cat] || x.cat) + ' ' + fmt(x.s) + '–' + fmt(x.e); }).join(', '));
  });
  // 오프라인 저장 중(앱)에는 건너뛰기·채널 배속을 멈춤: 건너뛰면 저장 파일에 빈 구간이 생기고, 배속을 바꾸면 저장이 느려짐
  function capturing() { return !!(G.capturing && G.capturing()); }
  function sbTick(p, v) {
    if (!SB.segs.length || !on('sponsorBlock') || videoIdOf(p) !== SB.vid || capturing()) return;
    var t = v.currentTime, last = SB.lastT;
    SB.lastT = t;
    for (var i = 0; i < SB.segs.length; i++) {
      var g = SB.segs[i];
      // 구간 앞으로 되돌아오면(반복 재생·직접 되감기) 다시 건너뜀. '되돌리기'로 일부러 본 구간은 그대로 둠
      if (SB.done[g.id] === 1 && last - t > 2 && t < g.e - 0.3 && (t < g.s - 0.5 || g.s < 1.5)) { delete SB.done[g.id]; }
      if (SB.done[g.id] || t < g.s - 0.05 || t >= g.e - 0.3) continue;
      SB.done[g.id] = 1;
      var end = isFinite(v.duration) ? Math.min(g.e, v.duration - 0.1) : g.e;
      v.currentTime = end;
      G.stat('sponsor', 1, end - t);
      var label = SB_LABEL[g.cat] || g.cat;
      log('info', label + ' 구간 건너뜀 ' + fmt(t) + '→' + fmt(end) + ' [' + SB.vid + ']');
      toast(p, label + ' 구간을 건너뛰었어요 (' + Math.round(end - t) + '초)', '되돌리기', function () { SB.done[g.id] = 'undo'; v.currentTime = g.s; });
      return;
    }
  }

  // ===========================================================================
  // 채널별 배속 기억
  //   영상이 시작되면 그 채널에 기억해 둔 배속(없으면 기본 배속)으로 맞추고,
  //   재생 중에 사용자가 배속을 바꾸면 그 채널의 배속으로 기억함
  // ===========================================================================
  var CS = { vid: null, ch: null, appliedAt: 0, applied: 0, startedAt: 0 };
  function channelOf(p, vid) {
    var m = G.videoMeta(vid);
    if (m && m.channelId) return { id: m.channelId, name: m.author || '' };
    try {
      var r = p.getPlayerResponse && p.getPlayerResponse();
      var vd = r && r.videoDetails;
      if (vd && vd.videoId === vid && vd.channelId) return { id: vd.channelId, name: vd.author || '' };
    } catch (e) { /* ignore */ }
    return null;
  }
  function rateFor(ch) {
    var rates = opt('channelRates') || {};
    var r = ch && rates[ch.id];
    return r && r.rate ? +r.rate : +opt('defaultRate') || 1;
  }
  function csStart(p, v, vid) {
    if (capturing()) return;
    if (!on('channelSpeed') || CS.vid === vid) return;
    CS.vid = vid; CS.ch = channelOf(p, vid); CS.startedAt = now();
    var want = rateFor(CS.ch);
    if (Math.abs(v.playbackRate - want) < 0.001) return;
    CS.appliedAt = now(); CS.applied = want;
    try { if (typeof p.setPlaybackRate === 'function') p.setPlaybackRate(want); } catch (e) { /* ignore */ }
    try { if (v.playbackRate !== want) v.playbackRate = want; } catch (e) { /* ignore */ }
    log('info', '채널 배속 ' + want + 'x 적용' + (CS.ch ? ' (' + (CS.ch.name || CS.ch.id) + ')' : ''));
  }
  function csLearn(p, v) {
    if (!on('channelSpeed') || !CS.ch || CS.vid !== videoIdOf(p)) return;
    var t = now();
    var rate = v.playbackRate;
    if (document.documentElement.dataset.glideHold || capturing()) return; // 길게 눌러 잠깐 2배속 중 / 저장 중
    if (+document.documentElement.getAttribute('data-glide-ss') === rate) return; // 스마트 듣기가 말 없는 틈에 잠깐 올린 배속
    // Glide가 방금 건 배속, 영상 로딩 직후 유튜브가 맞추는 배속, 광고 직후 복구는 기억하지 않음
    if ((Math.abs(rate - CS.applied) < 0.001 && t - CS.appliedAt < 1000) || t - CS.startedAt < P.learnDelayMs || G.afterAd()) return;
    if (!(rate > 0 && rate <= 4)) return;
    if (Math.abs(rate - rateFor(CS.ch)) < 0.001) return;
    var rates = {};
    var cur = opt('channelRates') || {};
    for (var k in cur) rates[k] = cur[k];
    if (Math.abs(rate - (+opt('defaultRate') || 1)) < 0.001) delete rates[CS.ch.id];
    else rates[CS.ch.id] = { rate: rate, name: CS.ch.name, t: t };
    S = Object.assign({}, S, { channelRates: rates }); // 응답을 기다리지 않고 바로 반영
    G.send('channelRate', { id: CS.ch.id, name: CS.ch.name, rate: rate });
    log('info', '채널 배속 기억: ' + (CS.ch.name || CS.ch.id) + ' → ' + rate + 'x');
  }

  // ===========================================================================
  // 수면 타이머: 'sleep' 명령 { minutes } | { mode: 'end' } | { mode: 'off' }
  // ===========================================================================
  var SL = { mode: null, until: 0, timer: 0, fading: false };
  function nativeLater(fn, ms) { return G.setTimeout.call(W, fn, ms); }
  function sleepReport() { G.send('sleep', { mode: SL.mode, until: SL.until }); }
  function sleepClear() {
    if (SL.timer) G.clearTimeout.call(W, SL.timer);
    SL = { mode: null, until: 0, timer: 0, fading: false };
  }
  G.onCommand('sleep', function (arg) {
    sleepClear();
    if (arg && arg.minutes > 0) {
      SL.mode = 'minutes';
      SL.until = now() + arg.minutes * 60000;
      SL.timer = nativeLater(sleepFade, Math.max(0, arg.minutes * 60000 - P.sleepFadeMs));
      log('info', '수면 타이머: ' + arg.minutes + '분 뒤 정지');
    } else if (arg && arg.mode === 'end') {
      SL.mode = 'end';
      log('info', '수면 타이머: 이 영상이 끝나면 정지');
    } else log('info', '수면 타이머 꺼짐');
    sleepReport();
  });
  function sleepFade() {
    var v = G.videoOf(G.mainPlayer());
    if (!v) return sleepStop();
    SL.fading = true;
    var startVol = v.volume, steps = 20, i = 0;
    (function step() {
      if (!SL.fading) { v.volume = startVol; return; }
      i++;
      v.volume = Math.max(0, startVol * (1 - i / steps));
      if (i < steps) nativeLater(step, P.sleepFadeMs / steps);
      else { v.pause(); v.volume = startVol; sleepStop(); }
    })();
  }
  function sleepStop() {
    var v = G.videoOf(G.mainPlayer());
    if (v && !v.paused) v.pause();
    log('info', '수면 타이머로 재생을 멈춤');
    sleepClear();
    G.send('sleep', { mode: null, until: 0, fired: true });
  }
  function sleepTick(v) {
    if (capturing()) return; // 저장의 빠른 재생으로 '영상 끝나면' 타이머가 쓰이지 않게
    if (SL.mode === 'end' && isFinite(v.duration) && v.duration > 1 && v.duration - v.currentTime < 0.35 + 0.3 * Math.max(1, v.playbackRate || 1)) sleepStop();
  }

  // ===========================================================================
  // 안내 문구 (플레이어 안, 다른 스타일과 섞이지 않게 shadow DOM)
  // ===========================================================================
  var toastHost = null, toastTimer = 0;
  function toast(p, text, actionLabel, action) {
    if (!p) return;
    // 모바일 유튜브는 조작부가 #movie_player 바깥에서 화면 터치를 받으므로, 화면 맨 위 층(문서 또는 브라우저 전체화면 요소)에
    // 고정 위치로 띄우고 플레이어 아래쪽에 맞춤 (가짜 전체화면·가로 화면에서도 화면 안에 보이게)
    var mobileBottom = 0;
    if (G.mobileSite) {
      var fs = document.fullscreenElement;
      var area = document.getElementById('player-container-id') || p;
      var r = area.getBoundingClientRect();
      var full = !!fs || (document.body && document.body.getAttribute('faux-fullscreen') === 'true') || document.documentElement.classList.contains('glide-full');
      mobileBottom = full || !r.height ? 72 : Math.max(16, Math.round(innerHeight - Math.min(r.bottom, innerHeight) + 44));
      p = fs || document.body || p;
    }
    if (!toastHost || !toastHost.isConnected || toastHost.parentNode !== p) {
      toastHost = document.createElement('div');
      toastHost.setAttribute('data-glide', 't');
      toastHost.style.cssText = G.mobileSite ? 'position:fixed;left:12px;bottom:72px;z-index:2147483647;pointer-events:none' : 'position:absolute;left:12px;bottom:64px;z-index:70;pointer-events:none';
      var root = toastHost.attachShadow({ mode: 'open' });
      root.appendChild(G.el('style', { text: '.t{display:flex;align-items:center;gap:12px;padding:9px 12px 9px 14px;border-radius:10px;background:rgba(18,19,24,.88);color:#E4E1E9;' +
        'font:500 13px/1.3 Pretendard,"YouTube Sans",Roboto,system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.35);pointer-events:auto;transition:opacity .2s}' +
        '.t[hidden]{display:none}button{all:unset;cursor:pointer;color:#DDF46A;font-weight:700;padding:2px 4px;border-radius:6px}button:focus-visible{outline:2px solid #DDF46A}' }));
      root.appendChild(G.el('div', { 'class': 't', hidden: '' }, [G.el('span'), G.el('button', { type: 'button' })]));
      toastHost._root = root;
      p.appendChild(toastHost);
    }
    if (G.mobileSite) toastHost.style.bottom = mobileBottom + 'px';
    var box = toastHost._root.querySelector('.t'), btn = box.querySelector('button');
    box.querySelector('span').textContent = text;
    btn.hidden = !actionLabel;
    btn.textContent = actionLabel || '';
    var vid0 = G.urlVideoId ? G.urlVideoId() : '';
    btn.onclick = function (e) { e.stopPropagation(); box.hidden = true; if (action && (!vid0 || !G.urlVideoId || G.urlVideoId() === vid0)) action(); };
    box.hidden = false;
    if (toastTimer) G.clearTimeout.call(W, toastTimer);
    toastTimer = nativeLater(function () { box.hidden = true; }, P.toastMs);
  }
  function fmt(sec) {
    sec = Math.max(0, Math.round(sec));
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
  }

  // ===========================================================================
  // 이벤트 연결 (미디어 이벤트만 사용, 반복 감시 없음)
  // ===========================================================================
  var cap = { capture: true, passive: true };
  function mainVideoEvent(e) {
    var v = e.target;
    if (!(v instanceof HTMLVideoElement)) return null;
    var p = G.playerOf(v);
    return p && G.isMainPlayer(p) ? p : null;
  }
  document.addEventListener('playing', function (e) {
    var p = mainVideoEvent(e);
    if (!p || !contentPlaying(p)) return;
    var vid = videoIdOf(p);
    csStart(p, e.target, vid);
    sbRequest(vid);
    updatePeakButton();
  }, cap);
  document.addEventListener('timeupdate', function (e) {
    var p = mainVideoEvent(e);
    if (!p || !contentPlaying(p)) return;
    sbTick(p, e.target);
    sleepTick(e.target);
  }, cap);
  document.addEventListener('ended', function (e) { var p = mainVideoEvent(e); if (p && SL.mode === 'end' && !capturing() && !G.inAd()) sleepStop(); }, cap);
  document.addEventListener('ratechange', function (e) {
    var p = mainVideoEvent(e);
    if (p && contentPlaying(p)) csLearn(p, e.target);
  }, cap);
  document.addEventListener('loadedmetadata', function (e) { if (mainVideoEvent(e)) updatePeakButton(); }, cap);
  G.onCommand('peak', jumpPeak);

  // ===========================================================================
  // 이어보기 (기기에만 저장)
  //   유튜브 시청 기록을 꺼 두면 다시 열 때 처음부터 나옴. 본 위치를 호스트(앱)가 기기 안에만 저장하고(유튜브 기록에는 안 남음),
  //   영상이 시작되면 그 위치로 옮기고 '처음부터' 되돌리기를 보여 줌. 주소에 t=(시작 위치)가 있으면 그대로 둠. 1분 미만 영상은 기억 안 함
  // ===========================================================================
  var RS = { asked: '', lastSent: 0, applied: '' };
  function rsUrlHasTime() { try { var u = new URL(location.href); return u.searchParams.has('t') || u.searchParams.has('start'); } catch (e) { return false; } }
  function rsTitle(vid) { var m = G.videoMeta(vid); return (m && m.title) || (document.title || '').replace(/ - YouTube$/, ''); }
  function rsSameVideo(p) { var a = G.urlVideoId(), b = G.currentVideoId(p); return !a || !b || a === b; }
  function rsSave(p, v, force) {
    // Glide 시청 기록(앱 history)도 같은 메시지로: 이어보기가 꺼져 있으면 historyOnly
    if (!(on('resume') || S.history !== false) || capturing() || !p || !v || !isFinite(v.duration) || v.duration < 60 || !rsSameVideo(p)) return;
    if (G.musicNow && G.musicNow()) return; // 음악(Glide Music)은 동영상 기록·이어보기와 따로
    var vid = videoIdOf(p), t = now();
    if (!force && t - RS.lastSent < 15000) return;
    if (!vid) return;
    RS.lastSent = t;
    G.send('resume:save', { videoId: vid, t: Math.floor(v.currentTime), d: Math.floor(v.duration), title: rsTitle(vid), historyOnly: !on('resume') });
  }
  function rsAsk(p) {
    if (G.musicNow ? G.musicNow() : (document.documentElement && document.documentElement.hasAttribute('data-glide-music'))) return;
    var vid = videoIdOf(p);
    if (!on('resume') || !vid || RS.asked === vid || capturing()) return;
    RS.asked = vid;
    if (!rsUrlHasTime()) G.send('resume:get', { videoId: vid });
  }
  G.onCommand('resume', function (arg) {
    var p = G.mainPlayer(), v = p && G.videoOf(p);
    if (!arg || !p || !v || videoIdOf(p) !== arg.videoId || !rsSameVideo(p) || RS.applied === arg.videoId) return;
    var t = +arg.t || 0;
    // 이미 사용자가 옮겼거나(5초 넘음) 거의 끝난 위치면 그대로
    if (t < 15 || v.currentTime > 5 || (isFinite(v.duration) && t > v.duration - 20)) return;
    RS.applied = arg.videoId;
    v.currentTime = t;
    log('info', '이어보기: ' + fmt(t) + '부터 [' + arg.videoId + ']');
    toast(p, '이어서 재생 (' + fmt(t) + ')', '처음부터', function () { v.currentTime = 0; G.send('resume:save', { videoId: arg.videoId, t: 0, d: Math.floor(v.duration || 0), title: rsTitle(arg.videoId) }); });
  });
  // 영상을 새로 불러올 때마다(같은 영상을 다시 열어도) 다시 물어봄. 예전에는 한 번 물어본 영상은 페이지가 살아 있는 동안 다시 안 물어봐서,
  // 보다가 닫고 홈에서 같은 영상을 다시 누르면 처음부터 나왔음 (1.0.1, 사용자 제보). 위치 옮김은 rsAsk/resume 의 조건(5초 안·끝 20초 전)이 그대로 막음
  document.addEventListener('loadstart', function (e) { if (mainVideoEvent(e)) { RS.asked = ''; RS.applied = ''; } }, cap);
  document.addEventListener('playing', function (e) { var p = mainVideoEvent(e); if (p && contentPlaying(p)) rsAsk(p); }, cap);
  document.addEventListener('timeupdate', function (e) { var p = mainVideoEvent(e); if (p && contentPlaying(p)) rsSave(p, e.target, false); }, cap);
  document.addEventListener('pause', function (e) { var p = mainVideoEvent(e); if (p && contentPlaying(p)) rsSave(p, e.target, true); }, cap);
  document.addEventListener('ended', function (e) { var p = mainVideoEvent(e); if (p && contentPlaying(p)) rsSave(p, e.target, true); }, cap);

  // ===========================================================================
  // 대본(스크립트) 가져오기: 유튜브 자막 데이터는 보안 토큰(pot)이 있어야 내용이 옴 (토큰 없이 요청하면 빈 응답, 실기 확인).
  //   그래서 플레이어에 자막을 잠깐 켜서 플레이어가 토큰을 붙여 요청한 주소를 얻고, 같은 주소로 json3 형식을 받아 문단으로 정리.
  //   원래 자막 상태는 되돌림. 결과는 호스트에 'transcript'로 넘김 (복사·공유는 앱이)
  // ===========================================================================
  function tsTracks(p) {
    var pr = null;
    try { pr = p.getPlayerResponse && p.getPlayerResponse(); } catch (e) { /* ignore */ }
    var r = pr && pr.captions && pr.captions.playerCaptionsTracklistRenderer;
    return (r && r.captionTracks) || [];
  }
  function tsPick(tracks) {
    var score = function (t) { return (t.languageCode === 'ko' ? 4 : 0) + (t.kind === 'asr' ? 0 : 2) + (/^en/.test(t.languageCode) ? 1 : 0); };
    return tracks.slice().sort(function (a, b) { return score(b) - score(a); })[0] || null;
  }
  var TS_SEEN = []; // [{url, at}] 최근 자막 요청 주소
  try {
    new PerformanceObserver(function (list) {
      list.getEntries().forEach(function (e) {
        if (/\/api\/timedtext/.test(e.name) && /[?&]pot=/.test(e.name)) { TS_SEEN.push({ url: e.name, at: e.startTime }); if (TS_SEEN.length > 20) TS_SEEN.shift(); }
      });
    }).observe({ type: 'resource', buffered: true });
  } catch (e) { /* ignore */ }
  function tsFindUrl(vid, lang, since) {
    for (var k = TS_SEEN.length - 1; k >= 0; k--) {
      var u = TS_SEEN[k].url;
      if (u.indexOf('v=' + vid) !== -1 && (!lang || u.indexOf('lang=' + lang) !== -1) && TS_SEEN[k].at >= since) return u;
    }
    var list = performance.getEntriesByType('resource');
    for (var i = list.length - 1; i >= 0; i--) {
      var n = list[i].name;
      if (/\/api\/timedtext/.test(n) && n.indexOf('v=' + vid) !== -1 && /[?&]pot=/.test(n) && (!lang || n.indexOf('lang=' + lang) !== -1) && list[i].startTime >= since) return n;
    }
    return null;
  }
  function tsParagraphs(json) {
    var out = [], cur = null;
    (json.events || []).forEach(function (ev) {
      if (!ev.segs) return;
      var text = ev.segs.map(function (s) { return s.utf8 || ''; }).join('').replace(/\s+/g, ' ').trim();
      if (!text) return;
      var start = (ev.tStartMs || 0) / 1000, speaker = /^>>/.test(text);
      text = text.replace(/^>>\s*/, '');
      // 화자가 바뀌거나(>>) 3초 넘게 쉬거나 문단이 길면 새 문단
      if (!cur || speaker || start - cur.end > 3 || cur.text.length > 400) { cur = { start: start, end: start, text: text }; out.push(cur); }
      else cur.text += ' ' + text;
      cur.end = start + (ev.dDurationMs || 0) / 1000;
    });
    return out;
  }
  var tsBusy = false;
  G.onCommand('transcript', function (arg) {
    var mode = (arg && arg.mode) || 'copy';
    var p = G.mainPlayer(), vid = p && videoIdOf(p);
    if (!p || !vid || tsBusy) return;
    var tracks = tsTracks(p), tr = tsPick(tracks);
    if (!tr) { toast(p, '이 영상은 자막(대본)이 없어요'); G.send('transcript', { videoId: vid, mode: mode, error: 'none' }); return; }
    tsBusy = true;
    var before = null;
    try { before = p.getOption && p.getOption('captions', 'track'); } catch (e) { /* ignore */ }
    var hadTrack = !!(before && before.languageCode);
    var t0 = performance.now(), url = tsFindUrl(vid, tr.languageCode, 0);
    if (!url) {
      try { if (p.loadModule) p.loadModule('captions'); p.setOption('captions', 'track', { languageCode: tr.languageCode, kind: tr.kind }); } catch (e) { /* ignore */ }
    }
    toast(p, '대본을 가져오는 중…');
    var tries = 0;
    (function wait() {
      url = url || tsFindUrl(vid, tr.languageCode, t0 - 50);
      if (!url && ++tries < 40) { nativeLater(wait, 150); return; }
      // 원래 자막 상태로
      try {
        if (!hadTrack) { p.setOption('captions', 'track', {}); if (p.unloadModule) p.unloadModule('captions'); }
        else if (before) p.setOption('captions', 'track', before);
      } catch (e) { /* ignore */ }
      if (!url) { tsBusy = false; toast(p, '대본을 가져오지 못했어요'); log('warn', '대본: 자막 요청 주소를 찾지 못함 [' + vid + ']'); return; }
      fetch(url.replace(/([?&])fmt=[^&]*&?/, '$1').replace(/[?&]$/, '') + '&fmt=json3', { credentials: 'include' })
        .then(function (r) { return r.text(); })
        .then(function (text) {
          tsBusy = false;
          var paras = tsParagraphs(G.parse(text));
          if (!paras.length) { toast(p, '대본을 가져오지 못했어요'); return; }
          var meta = G.videoMeta(vid) || {};
          G.send('transcript', {
            videoId: vid, mode: mode, title: rsTitle(vid), channel: meta.author || meta.channel || '',
            lang: tr.languageCode, auto: tr.kind === 'asr',
            lines: paras.map(function (x) { return { t: Math.floor(x.start), text: x.text }; })
          });
          log('info', '대본 ' + paras.length + '문단 (' + tr.languageCode + (tr.kind === 'asr' ? ', 자동 생성' : '') + ') [' + vid + ']');
        })
        .catch(function (e) { tsBusy = false; toast(p, '대본을 가져오지 못했어요'); log('warn', '대본 받기 실패: ' + e.message); });
    })();
  });

  // 시작
  updateShortsStyle();
  shortsRedirect();
  log('info', '편의 기능 ' + PLUS_VERSION + ' · 협찬 건너뛰기 ' + (on('sponsorBlock') ? 'on' : 'off') + ' · 채널 배속 ' + (on('channelSpeed') ? 'on' : 'off') +
    ' · 쇼츠 숨김 ' + (on('hideShorts') ? 'on' : 'off') + ' · 쇼츠→일반 ' + (on('shortsAsVideo') ? 'on' : 'off') + ' · 차단 목록 ' + (BL.any ? 'on' : 'off'));
})();

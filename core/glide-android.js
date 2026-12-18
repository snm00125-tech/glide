/*!
 * Glide android — 안드로이드 앱 전용 페이지 스크립트 (코어·편의 기능 다음에 실행)
 *   - 유튜브 앱과 같은 손동작 (전체화면은 유튜브 자체 전체화면을 그대로 쓰고, 안 열릴 때만 앱 대체 전체화면)
 *       영상 위로 밀기 → 전체화면(가로), 전체화면에서 아래로 밀기 → 세로 복귀, 폰을 가로로 돌리면 전체화면
 *       전체화면에서 두 손가락 벌리기 → 화면 꽉 채우기(확대), 오므리기 → 원래대로
 *       길게 누르기 → 누르는 동안 2배속
 *       (두 번 탭해 10초 이동은 모바일 유튜브 기능을 그대로 씀)
 *   - 유튜브 상단 바에 Glide 버튼 (앱의 빠른 메뉴)
 *   - 화면 속 화면(PIP)일 때 플레이어만 꽉 차게
 * 선택자와 수치는 filters.json의 android 항목에 있습니다.
 */
(function () {
  'use strict';
  var W = window;
  var G = W[Symbol.for('glide.api')];
  if (!G || G.platform !== 'android' || W[Symbol.for('glide.android')]) return;
  // 페이지 안 프레임(라이브 채팅 등)에서는 돌리지 않음: 손동작·상단 바 버튼·PIP는 맨 위 페이지 것
  try { if (W.top !== W) return; } catch (e) { return; }
  try { Object.defineProperty(W, Symbol.for('glide.android'), { value: true }); } catch (e) { return; }

  function cfg() {
    var a = G.filters().android || {};
    var g = a.gestures || {};
    return {
      headerAnchors: a.headerAnchors || ['ytm-mobile-topbar-renderer header'],
      pipCss: a.pipCss || [],
      polishCss: a.polishCss || [],
      appCss: a.appCss || [],
      unmuteButtons: a.unmuteButtons || ['#movie_player button.ytp-unmute'],
      longPressItems: a.longPressItems || ['ytm-rich-item-renderer', 'ytm-video-with-context-renderer', 'ytm-compact-video-renderer', 'ytm-shorts-lockup-view-model', 'ytm-shorts-lockup-view-model-v2', 'ytm-playlist-renderer', 'ytm-compact-playlist-renderer'],
      itemMenuButtons: a.itemMenuButtons || ['button[aria-label="추가 작업"]', 'button[aria-label="More actions"]', 'button[aria-label="Action menu"]', 'ytm-menu-renderer button'],
      longPressMs: a.longPressMs || 480,
      pullBlockers: a.pullBlockers || [".ytSpecBottomSheetLayoutHost", ".menu-container .menu-content", "ytm-engagement-panel", "bottom-sheet-container", "yt-sheet-view-model", "ytm-bottom-sheet-renderer", "dialog[open]", "tp-yt-paper-dialog", "ytm-search[open]", ".mobile-topbar-header[data-mode=searching]"],
      zoomCss: a.zoomCss || [],
      fullscreenButtons: a.fullscreenButtons || [],
      headerTimeoutMs: a.headerTimeoutMs || 8000,
      swipeMinPx: g.swipeMinPx || 60,
      edgeTopPx: g.edgeTopPx || 56, // 전체화면 맨 위 이 높이 안에서 시작한 손가락은 상태 표시줄 몫
      edgeBottomPx: g.edgeBottomPx || 40, // 맨 아래는 홈·앱 바꾸기 손동작 몫
      holdMs: g.holdMs || 450,
      holdRate: g.holdRate || 2,
      pinchRatio: g.pinchRatio || 1.15,
      appFullscreen: g.appFullscreen !== false,
      doubleTapSeek: g.doubleTapSeek !== false,
      doubleTapSec: g.doubleTapSec || 10,
      fullCss: a.fullCss || [],
      liveChat: a.liveChat !== false,
      enabled: g.enabled !== false
    };
  }
  var A = cfg();
  G.onFilters(function () { A = cfg(); updateStyle(); });
  G.onSettings(function () { updateStyle(); G.setTimeout.call(W, function () { try { ensureSaveButton(); } catch (e) { /* ignore */ } }, 0); }); // 설정이 바뀌면 채널 줄 🔔 등도 바로

  function log(level, msg) { G.log(level, 'android', msg); }
  var DRAG_I = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M5 9h14M5 15h14' stroke='%23000' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E";

  // ===========================================================================
  // 스타일 (버튼, PIP, 확대, 안내 문구)
  // ===========================================================================
  var BTN = 'glide-header-button', ANIM = 'glide-x-header';
  var LOGO = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 108 108'%3E%3Crect width='108' height='108' rx='20' fill='%2316161B'/%3E%3Ccircle cx='54' cy='54' r='33' fill='none' stroke='%23FFFFFF' stroke-opacity='.18' stroke-width='12'/%3E%3Cpath d='M54 21A33 33 0 1 1 21 54' fill='none' stroke='%23EE2B2B' stroke-width='12' stroke-linecap='round'/%3E%3Cpath d='M44 38L71 54L44 70Z' fill='%23FFFFFF' stroke='%23FFFFFF' stroke-width='7' stroke-linejoin='round'/%3E%3C/svg%3E"; // 로고 '진행 링 재생' (design/logo-small.svg, 2026-12-01)
  var LOCK_ICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='5' y='11' width='14' height='10' rx='2'/%3E%3Cpath d='M8 11V8a4 4 0 0 1 8 0v3'/%3E%3C/svg%3E";
  var SUN_ICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='2' stroke-linecap='round'%3E%3Ccircle cx='12' cy='12' r='4'/%3E%3Cpath d='M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'/%3E%3C/svg%3E";
  var ROT_ICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='7' y='3' width='10' height='18' rx='2'/%3E%3Cpath d='M3 12a9 9 0 0 1 3-6.7M21 12a9 9 0 0 1-3 6.7'/%3E%3Cpath d='M3 5v3h3M21 19v-3h-3'/%3E%3C/svg%3E";
  var SPK_ICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 9h4l5-4v14l-5-4H4z'/%3E%3Cpath d='M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12'/%3E%3C/svg%3E";
  // 검색 화면 아이콘 (유튜브 검색창·Glide Music 검색 같이 씀, 마스크로 글자색)
  var SR_MAG = "data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20viewBox%3D%270%200%2024%2024%27%20fill%3D%27none%27%20stroke%3D%27%23000%27%20stroke-width%3D%272%27%20stroke-linecap%3D%27round%27%20stroke-linejoin%3D%27round%27%3E%3Ccircle%20cx%3D%2710.5%27%20cy%3D%2710.5%27%20r%3D%276.5%27%2F%3E%3Cpath%20d%3D%27M15.5%2015.5%2021%2021%27%2F%3E%3C%2Fsvg%3E", SR_HIS = "data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20viewBox%3D%270%200%2024%2024%27%20fill%3D%27none%27%20stroke%3D%27%23000%27%20stroke-width%3D%272%27%20stroke-linecap%3D%27round%27%20stroke-linejoin%3D%27round%27%3E%3Cpath%20d%3D%27M3.5%2012a8.5%208.5%200%201%200%202.5-6%27%2F%3E%3Cpath%20d%3D%27M3%204v4.5h4.5%27%2F%3E%3Cpath%20d%3D%27M12%207.5V12l3%202%27%2F%3E%3C%2Fsvg%3E", SR_FILL = "data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20viewBox%3D%270%200%2024%2024%27%20fill%3D%27none%27%20stroke%3D%27%23000%27%20stroke-width%3D%272%27%20stroke-linecap%3D%27round%27%20stroke-linejoin%3D%27round%27%3E%3Cpath%20d%3D%27M17%2017%207%207%27%2F%3E%3Cpath%20d%3D%27M7%2015V7h8%27%2F%3E%3C%2Fsvg%3E", SR_BACK = "data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20viewBox%3D%270%200%2024%2024%27%20fill%3D%27none%27%20stroke%3D%27%23000%27%20stroke-width%3D%272%27%20stroke-linecap%3D%27round%27%20stroke-linejoin%3D%27round%27%3E%3Cpath%20d%3D%27M20%2012H4%27%2F%3E%3Cpath%20d%3D%27m10%206-6%206%206%206%27%2F%3E%3C%2Fsvg%3E", SR_X = "data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20viewBox%3D%270%200%2024%2024%27%20fill%3D%27none%27%20stroke%3D%27%23000%27%20stroke-width%3D%272%27%20stroke-linecap%3D%27round%27%20stroke-linejoin%3D%27round%27%3E%3Cpath%20d%3D%27M6%206l12%2012M18%206%206%2018%27%2F%3E%3C%2Fsvg%3E";
  var style = document.createElement('style');
  style.setAttribute('data-glide', 'a');
  function updateStyle() {
    var css = '@keyframes ' + ANIM + '{from{opacity:1}to{opacity:1}}\n';
    css += A.headerAnchors.map(function (s) { return s + '{animation:' + ANIM + ' 1ms}'; }).join('\n') + '\n';
    // 아이콘은 배경 이미지로: 유튜브 CSS가 상단 바 안 SVG의 색칠을 덮어써서 안 보이는 문제를 피함
    css += '#' + BTN + '{all:unset;box-sizing:border-box;width:40px;height:40px;margin:0 2px;border-radius:20px;display:inline-block;cursor:pointer;flex:none;pointer-events:auto;position:relative;z-index:1;-webkit-tap-highlight-color:transparent;' +
      'background:url("' + LOGO + '") center/26px 26px no-repeat}' + '#' + BTN + ':active{background-color:rgba(127,127,127,.2)}\n';
    // 새 앱 버전이 있으면 Glide 버튼(상단 바·영상 버튼 줄·Glide Music 머리)에 작은 빨간 점 (1.1.0, 사용자: "업데이트는 바로바로 알 수 있으면")
    if (G.settings().appUpd) css += '#' + BTN + '::after,html .gm-glide::after,#glide-row-btn i::after{content:"";position:absolute;top:7px;right:7px;width:8px;height:8px;border-radius:50%;background:#EE2B2B;pointer-events:none}' +
      'html .gm-glide,#glide-row-btn i{position:relative}#glide-row-btn i::after{top:-2px;right:-3px}\n';
    // 반쯤 접기: 영상 칸을 접힌 선 위까지 (위 'flex' 명령)
    css += 'html.glide-flex:not([data-glide-music]):not(.glide-full) #player-container-id #player.player-size{padding-bottom:0!important;height:var(--glide-flex-top)!important;max-height:none!important}' +
      'html.glide-flex:not([data-glide-music]):not(.glide-full) ytm-watch .player-size.player-placeholder{padding-bottom:0!important;height:var(--glide-flex-bottom)!important}' +
      'html.glide-flex.glide-full:not([data-glide-music]):not(.glide-flexx) #player-container-id,html.glide-flex.glide-full:not([data-glide-music]):not(.glide-flexx) #player-container-id #player,html.glide-flex.glide-full:not([data-glide-music]):not(.glide-flexx) #player-control-container{height:var(--glide-flex-top)!important;bottom:auto!important}' +
      // 유튜브 자체 전체화면(전체화면 버튼 → 가로·세로 버튼)도: 유튜브가 영상을 화면 전체 기준(841x474, 위 100)으로 놓아 접힌 선 위에 영상 위쪽 절반만 보이고 위에 빈 띠가 생겼음 (펼친 폴드2 2026-12-18).
      // 전체화면 칸 자체 크기는 브라우저 규칙이 고정이라 안쪽 플레이어·조작부·영상만 접힌 선 위로
      'html.glide-flex:not([data-glide-music]):not(.glide-flexx) #player-container-id:fullscreen #player,html.glide-flex:not([data-glide-music]):not(.glide-flexx) #player-container-id:fullscreen #player-control-container{height:var(--glide-flex-top)!important;bottom:auto!important}' +
      'html.glide-flex:not([data-glide-music]):not(.glide-flexx) #player-container-id:fullscreen #movie_player video.html5-main-video{left:0!important;top:0!important;width:100%!important;height:var(--glide-flex-top)!important;object-fit:contain!important}\n';
    // 컨트롤 칸은 유튜브 창(⚙ 설정·자막·화질, fullCss 로 z 2147483647)보다 한 단계 아래: 같은 값이면 나중에 붙은 이 칸이 창 아래쪽을 덮어 화질 줄부터 안 보였음(반쯤 접은 폴드2 가로, 2026-12-18). 영상(2147483646)보다는 나중에 붙어 위
    // 유튜브 자체 전체화면(브라우저 전체화면)에서는 창이 플레이어 칸 안 z 5 라 같은 칸의 컨트롤 칸이 덮음 → 반쯤 접힌 동안만 앱 전체화면(fullCss)처럼 창을 맨 위로
    css += 'html.glide-flex :fullscreen :is(bottom-sheet-container,yt-sheet-view-model,dialog,tp-yt-paper-dialog){z-index:2147483647!important}';
    css += '#glide-flexctl{position:fixed;left:0;right:0;bottom:0;top:var(--glide-flex-bottom);z-index:2147483646;display:flex;flex-direction:column;background:#0f0f0f;color:#f1f1f1;border-radius:14px 14px 0 0;' +
      'font:400 14px/1.3 Roboto,"Noto Sans KR",sans-serif;padding-bottom:env(safe-area-inset-bottom,0px);box-sizing:border-box;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}#glide-flexctl[hidden]{display:none}' +
      '#glide-flexctl .hd{position:relative;flex:none;display:flex;align-items:center;height:56px;padding:0 8px 0 20px;border-bottom:1px solid rgba(255,255,255,.12);font-size:18px;font-weight:500}#glide-flexctl .hd span{flex:1}' +
      '#glide-flexctl .grip{position:absolute;top:6px;left:50%;width:36px;height:4px;margin-left:-18px;border-radius:2px;background:rgba(255,255,255,.3)}' +
      '#glide-flexctl button{all:unset;cursor:pointer;display:flex;align-items:center;justify-content:center;position:relative;border-radius:50%}#glide-flexctl button:active{background:rgba(255,255,255,.12)}' +
      '#glide-flexctl svg{width:24px;height:24px;fill:currentColor}#glide-flexctl svg.fl{transform:scaleX(-1)}#glide-flexctl .x{width:44px;height:44px}' +
      '#glide-flexctl .bd{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:space-evenly;padding:4px 20px 12px}' +
      '#glide-flexctl .tt{text-align:center;font-size:16px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#glide-flexctl .ch{text-align:center;font-size:13px;color:#aaa;margin-top:-6px}' +
      '#glide-flexctl .row{display:flex;justify-content:space-around;align-items:center}#glide-flexctl .row button{width:56px;height:56px}#glide-flexctl .row svg{width:32px;height:32px}' +
      '#glide-flexctl .row .big{width:72px;height:72px}#glide-flexctl .row .big svg{width:48px;height:48px}' +
      '#glide-flexctl .row button span{position:absolute;top:50%;left:50%;transform:translate(-50%,-30%);font-size:9px;font-weight:700}' +
      '#glide-flexctl .tm{font-size:13px;color:#f1f1f1}#glide-flexctl .bar{position:relative;height:24px;margin:-8px 0 0;touch-action:none;cursor:pointer}' +
      '#glide-flexctl .tr{position:absolute;left:0;right:0;top:10px;height:4px;border-radius:2px;background:rgba(255,255,255,.25)}#glide-flexctl .tr i{position:absolute;left:0;top:0;bottom:0;border-radius:2px}' +
      '#glide-flexctl .ld{background:rgba(255,255,255,.4)}#glide-flexctl .pl{background:#f00}#glide-flexctl .tr b{position:absolute;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:#f00;transition:transform .1s}#glide-flexctl.drag .tr b{transform:scale(1.4)}\n';
    css += '#glide-gesture-hint{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:2147483647;padding:7px 14px;border-radius:18px;background:rgba(0,0,0,.72);color:#fff;' +
      'font:600 13px/1.2 Pretendard,Roboto,system-ui,sans-serif;pointer-events:none;transition:opacity .15s}#glide-gesture-hint[hidden]{display:none}\n';
    // 노래 재생 화면: 맨 위(18px)에 뜨면 '지금 재생 중 · 남은 곡' 머리글 글자와 겹쳐 읽기 어려워 머리글 바로 아래로, 조금 더 진하게
    css += 'html[data-glide-music]:not(.glide-mini):not(.glide-pip) #glide-gesture-hint{top:calc(env(safe-area-inset-top,0px) + 64px);max-width:calc(100vw - 48px);box-sizing:border-box;text-align:center;background:rgba(0,0,0,.84)}\n';
    // 전체화면 밝기 버튼(왼쪽 가운데)·세로 밝기 바 — 자물쇠 버튼이 있으면 그 위에
    css += '#glide-bright-btn{all:unset;position:fixed;left:calc(16px + env(safe-area-inset-left,0px));top:50%;width:44px;height:44px;margin-top:-22px;border-radius:22px;z-index:2147483647;pointer-events:auto;cursor:pointer;' +
      'background:rgba(0,0,0,.55) url("' + SUN_ICON + '") center/22px 22px no-repeat;-webkit-tap-highlight-color:transparent}#glide-bright-btn.with-lock{margin-top:-78px}#glide-bright-btn[hidden]{display:none}\n';
    css += '#glide-bright-bar{position:fixed;left:calc(72px + env(safe-area-inset-left,0px));top:50%;width:40px;height:150px;margin-top:-75px;border-radius:20px;z-index:2147483647;pointer-events:auto;touch-action:none;background:rgba(0,0,0,.55);overflow:hidden}' +
      '#glide-bright-bar[hidden]{display:none}#glide-bright-bar>i{position:absolute;left:0;right:0;bottom:0;background:rgba(255,255,255,.9);pointer-events:none}' +
      '#glide-bright-bar>b{position:absolute;left:0;right:0;bottom:8px;height:20px;background:url("' + SUN_ICON + '") center/18px 18px no-repeat;filter:invert(.6);pointer-events:none}\n';
    css += '[data-glide-fb]{display:none!important}\n';
    css += '.ytVideoSubtitleViewModelSubstring[data-glide-dup]{display:none!important}\n';
    // 전체화면을 오가는 동안 문서 높이 붙잡기 (fspHold): 가로에서 목록이 짧아져 스크롤이 맨 아래로 밀리며 목록을 더 불러오던 것
    css += 'html.glide-fsh{min-height:var(--glide-fsh)!important}\n';
    css += 'html.glide-pip #glide-bright-btn,html.glide-pip #glide-bright-bar{display:none!important}\n';
    // 전체화면 가로·세로 바꾸기 버튼 (오른쪽 가운데, 화면 가장자리 여백만큼 안쪽)
    css += '#glide-rot-btn{all:unset;position:fixed;right:calc(16px + env(safe-area-inset-right,0px));top:50%;width:44px;height:44px;margin-top:-22px;border-radius:22px;z-index:2147483647;pointer-events:auto;cursor:pointer;' +
      'background:rgba(0,0,0,.55) url("' + ROT_ICON + '") center/22px 22px no-repeat;-webkit-tap-highlight-color:transparent}#glide-rot-btn[hidden]{display:none}html.glide-pip #glide-rot-btn{display:none!important}\n';
    // 반쯤 접은 전체화면: 영상은 접힌 선 위만 → 밝기·회전 버튼도 그 칸 가운데 (화면 가운데면 아래 '동영상 컨트롤' 칸에 반쯤 가려 안 눌렸음, 폴드2 2026-12-18)
    css += 'html.glide-flex.glide-full:not([data-glide-music]):not(.glide-flexx) #glide-bright-btn,html.glide-flex.glide-full:not([data-glide-music]):not(.glide-flexx) #glide-rot-btn,html.glide-flex.glide-full:not([data-glide-music]):not(.glide-flexx) #glide-bright-bar,' +
      'html.glide-flex:not([data-glide-music]):not(.glide-flexx) #player-container-id:fullscreen>#glide-bright-btn,html.glide-flex:not([data-glide-music]):not(.glide-flexx) #player-container-id:fullscreen>#glide-rot-btn,html.glide-flex:not([data-glide-music]):not(.glide-flexx) #player-container-id:fullscreen>#glide-bright-bar{top:calc(var(--glide-flex-top) / 2)!important}\n';
    // 구간 반복 아이콘: 아래 CSS가 먼저 만들어지므로 여기서 정의 (뒤에 두면 url("undefined")가 되어 알약의 아이콘·✕가 안 보였음)
    var AB_ICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M17 2l4 4-4 4'/%3E%3Cpath d='M3 11v-1a4 4 0 0 1 4-4h14'/%3E%3Cpath d='M7 22l-4-4 4-4'/%3E%3Cpath d='M21 13v1a4 4 0 0 1-4 4H3'/%3E%3C/svg%3E";
    var AB_X = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='3' stroke-linecap='round'%3E%3Cpath d='M6 6l12 12M18 6L6 18'/%3E%3C/svg%3E";
    css += '.glide-spk{display:block;width:24px;height:24px;background-color:currentColor;-webkit-mask:url("' + SPK_ICON + '") center/24px 24px no-repeat}\n';
    // 스마트 듣기 아이콘 (소리 막대 + 빨리 감기)
    css += '.glide-spk.glide-ssi{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23000\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M3 10v4M7 7v10M11 9v6\'/%3E%3Cpath d=\'M15 7l5 5-5 5\'/%3E%3C/svg%3E")}\n';
    css += '.glide-spk.glide-nsi{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z%27/%3E%3C/svg%3E")}\n';
    // 구간 반복 알약 (영상 칸 위 가운데 · 노래는 진행 막대 위): 작고 반투명, 글자 한 줄
    css += '.glide-spk.glide-abi{-webkit-mask-image:url("' + AB_ICON + '")}' +
      '#glide-ab{position:fixed;transform:translateX(-50%);z-index:2147483647;display:flex;align-items:center;gap:6px;height:28px;padding:0 4px 0 10px;border-radius:14px;background:rgba(0,0,0,.62);color:#fff;' +
      'font:600 12.5px/1 Pretendard,Roboto,"Noto Sans KR",sans-serif;white-space:nowrap;pointer-events:auto;-webkit-tap-highlight-color:transparent;box-sizing:border-box}#glide-ab[hidden]{display:none}' +
      '#glide-ab>i{width:14px;height:14px;background:#fff;-webkit-mask:url("' + AB_ICON + '") center/14px 14px no-repeat;flex:none}' +
      '#glide-ab button{all:unset;box-sizing:border-box;height:22px;min-width:22px;border-radius:11px;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none;pointer-events:auto}' +
      '#glide-ab button.b{padding:0 9px;background:#fff;color:#0f0f0f;font:700 12px/1 Pretendard,Roboto,sans-serif}' +
      '#glide-ab button.x{width:22px;background:transparent}#glide-ab button.x::before{content:"";width:12px;height:12px;background:#fff;opacity:.85;-webkit-mask:url("' + AB_X + '") center/12px 12px no-repeat}' +
      // 음악 재생 화면에서는 손가락으로 누르기 쉽게 크게 (B·✕ 가 22px 라 잘 안 눌렸음, 2026-12-01 검수). 동영상은 그대로
      'html[data-glide-music] #glide-ab{height:38px;border-radius:19px;padding:0 4px 0 12px;font-size:13px}html[data-glide-music] #glide-ab button{height:30px;min-width:30px;border-radius:15px}html[data-glide-music] #glide-ab button.b{padding:0 14px;font-size:13px}html[data-glide-music] #glide-ab button.x{width:32px}' +
      'html.glide-pip #glide-ab,html.glide-mini #glide-ab{display:none!important}\n';
    // 낚시 제목 바꾸기(DeArrow): 원래 제목 글자는 숨기고 같은 글꼴로 바꾼 제목 (두 줄 자르기는 제목 칸의 것을 그대로)
    // 목록 정보 줄(채널 · ▷조회수 · 날짜) 한 줄 (2026-11-27 폰: 좁은 화면에서 '21분 / 전'처럼 중간에서 줄이 바뀌었음) → 채널 이름만 줄이고 조회수·날짜는 늘 보이게
    css += 'ytm-badge-and-byline-renderer{display:flex!important;flex-wrap:nowrap!important;align-items:baseline;white-space:nowrap;min-width:0}' +
      'ytm-badge-and-byline-renderer>.ytmBadgeAndBylineRendererItemByline{flex:none}ytm-badge-and-byline-renderer>.ytmBadgeAndBylineRendererItemByline:first-child{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}' +
      // '자동 더빙'·'새 동영상' 배지가 든 줄: 기준선 맞춤이면 조회수(글자 0 칸 + ::after)가 배지 글자보다 7px 아래로 내려앉았음 (펼친 폴드2 2026-12-18) → 가운데 맞춤
      'ytm-badge-and-byline-renderer:has(>.ytmBadgeAndBylineRendererItemBadge){align-items:center}\n';
    css += '[data-gda]>*{display:none!important}[data-gda]::before{content:attr(data-gda);font-size:var(--gda-fs,inherit);font-weight:var(--gda-fw,inherit);line-height:var(--gda-lh,inherit)}' +
      '[data-gdath]{position:relative}[data-gdath]::after{content:"";position:absolute;inset:0;background:var(--gda-th) center/cover no-repeat;border-radius:inherit;pointer-events:none;z-index:1}' +
      '[data-gdath] ytm-thumbnail-overlay-time-status-renderer,[data-gdath] yt-thumbnail-overlay-badge-view-model,[data-gdath] yt-thumbnail-bottom-overlay-view-model,[data-gdath] .ytThumbnailOverlayBadgeViewModelHost{z-index:2}\n';
    // 구독 채널 묶음: 칩 줄(유튜브 홈 칩과 같은 크기·모양), 걸러진 항목, 만들기 창
    css += '#glide-sg{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:4px 12px 10px;-webkit-overflow-scrolling:touch}#glide-sg::-webkit-scrollbar{display:none}' +
      '#glide-sg .sgc{all:unset;box-sizing:border-box;flex:none;height:32px;padding:0 12px;border-radius:8px;display:flex;align-items:center;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent;' +
      'font:500 14px/1 Roboto,"Noto Sans KR",sans-serif;background:rgba(0,0,0,.05);color:#0f0f0f}' +
      '#glide-sg .sgc.on{background:#0f0f0f;color:#fff}#glide-sg .sgc.add{padding:0 11px;font-size:17px}' +
      'html.glide-rec-dark #glide-sg .sgc{background:rgba(255,255,255,.1);color:#f1f1f1}html.glide-rec-dark #glide-sg .sgc.on{background:#f1f1f1;color:#0f0f0f}' +
      '[data-glide-sgx]{display:none!important}' +
      // 검색 결과 필터 칩 (구독 묶음 칩과 같은 모양)
      '#glide-sfc{display:flex;align-items:center;padding:4px 0 10px}' +
      '#glide-sfc .sfx{display:flex;gap:8px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none;padding:0 12px;-webkit-overflow-scrolling:touch}#glide-sfc .sfx::-webkit-scrollbar{display:none}' +
      '#glide-sfc .sgc{all:unset;box-sizing:border-box;flex:none;height:32px;padding:0 12px;border-radius:8px;display:flex;align-items:center;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent;' +
      'font:500 14px/1 Roboto,"Noto Sans KR",sans-serif;background:rgba(0,0,0,.05);color:#0f0f0f}#glide-sfc .sgc.on{background:#0f0f0f;color:#fff}' +
      'html.glide-rec-dark #glide-sfc .sgc{background:rgba(255,255,255,.1);color:#f1f1f1}html.glide-rec-dark #glide-sfc .sgc.on{background:#f1f1f1;color:#0f0f0f}' +
      // 오른쪽 끝 정렬 ▾ (배경 없는 글자 단추, 칩이 밑으로 사라짐) · 구독자순 Glide 목록
      '#glide-sfc .sgc.sort{position:relative;gap:6px;margin-right:6px;padding:0 10px 0 6px;background:#fff;color:#0f0f0f}#glide-sfc .sort i{border:4.5px solid transparent;border-top:5px solid currentColor;border-bottom:0}' +
      '#glide-sfc .sort::before{content:"";position:absolute;right:100%;top:0;bottom:0;width:36px;background:linear-gradient(to right,rgba(255,255,255,0),#fff 80%);pointer-events:none}' +
      'html.glide-rec-dark #glide-sfc .sgc.sort{background:#0f0f0f;color:#f1f1f1}html.glide-rec-dark #glide-sfc .sort::before{background:linear-gradient(to right,rgba(15,15,15,0),#0f0f0f 80%)}' +
      '[data-glide-sfh]{display:none!important}#glide-sfs{padding-bottom:8px}#glide-sfs .gr-card{margin:8px 12px}#glide-sfs .ft{margin:0;padding:4px 16px 20px;font:400 12px/1.5 Roboto,"Noto Sans KR",sans-serif;color:#606060}html.glide-rec-dark #glide-sfs .ft{color:#aaa}' +
      // 밝은/어두운 모드가 섞일 때 (2026-12-04 사용자 캡처: 검색창 칸이 밝은 회색이라 글자 안 보임, 필터 상자가 흰 칸만). 유튜브는 모드별 스타일 파일에 이 세 곳 색을 직접 박아 둠
      // (밝은 파일 #f1f1f1 · 어두운 파일 #212121) → 폰 모드가 바뀌어 글자색(변수)만 바뀌면 흰 바탕에 흰 글자. 실제 글자색(glide-rec-dark)에 맞춰 다시 칠함
      'html.glide-rec-dark ytm-select:not(.language-picker-dropdown *){background:#212121!important}html:not(.glide-rec-dark) ytm-select:not(.language-picker-dropdown *){background:#f1f1f1!important}' +
      // 검색 화면 = 유튜브 앱처럼 (2026-12-13 같은 폰 비교: 화면 전체·줄 48·글자 16·왼쪽 돋보기/기록 아이콘·↖ 바탕 없음·구분선 없음·🔍 버튼 없음, 키보드 검색 키로 찾음)
      // 예전엔 452px 상자 아래로 홈 영상이 비쳤고 줄마다 구분선·회색 ↖ 칸. 머리 바탕도 화면색(모드 섞임 대비는 그대로 glide-rec-dark 기준)
      'html.glide-rec-dark .mobile-topbar-header[data-mode=searching],html.glide-rec-dark .ytSearchboxComponentSuggestionsContainer{background-color:#0f0f0f!important}html:not(.glide-rec-dark) .mobile-topbar-header[data-mode=searching],html:not(.glide-rec-dark) .ytSearchboxComponentSuggestionsContainer{background-color:#fff!important}' +
            // 빈칸(추천어 없음)일 때도 뒤 홈 영상·아래 메뉴가 비치지 않게 화면색으로 덮음 (유튜브 앱은 빈 화면). 상단 바는 pointer-events none 이라 덮개만 auto
      '.mobile-topbar-header[data-mode=searching]::after{content:"";position:fixed;left:0;right:0;top:48px;bottom:0;z-index:2000;background:inherit;pointer-events:auto}' +
      '.ytSearchboxComponentSuggestionsContainer{bottom:0!important;height:auto!important;max-height:none!important;padding:4px 0 24px!important;border:0!important;border-radius:0!important;box-shadow:none!important;-webkit-tap-highlight-color:transparent}' +
      '.ytSuggestionComponentSuggestion{box-sizing:border-box!important;min-height:48px!important;padding:4px 0 4px 16px!important;border:0!important;align-items:center!important;background:transparent;transition:background-color .25s cubic-bezier(.2,0,0,1)}.ytSuggestionComponentSuggestion:active{background:rgba(0,0,0,.1)!important;transition:none}' +
      'html.glide-rec-dark .ytSuggestionComponentSuggestion:active{background:rgba(255,255,255,.1)!important}' +
      '.ytSuggestionComponentSuggestion::before{content:"";flex:none;width:24px;height:24px;margin-right:28px;background:currentColor;-webkit-mask:url("' + SR_MAG + '") center/24px no-repeat;mask:url("' + SR_MAG + '") center/24px no-repeat}' +
      'yt-searchbox:not(.yt-searchbox-filled-query) .ytSuggestionComponentSuggestion::before{-webkit-mask-image:url("' + SR_HIS + '");mask-image:url("' + SR_HIS + '")}' +
      '.ytSuggestionComponentText{flex:1!important;min-width:0!important;padding:0!important}.ytSuggestionComponentLeftContainer{display:-webkit-box!important;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;white-space:normal!important;font-size:16px!important;line-height:20px!important;word-break:keep-all;overflow-wrap:anywhere}' +
      '.ytSuggestionComponentLeftContainer>span{display:inline!important;white-space:normal!important}.ytSuggestionComponentRightContainer{flex:none;align-self:center!important}.ytSuggestionComponentQueryBuilderButton{background:transparent!important;width:48px!important;height:40px!important;padding:0!important;display:flex!important;align-items:center;justify-content:center}' +
      '.ytSuggestionComponentQueryBuilderButtonIcon{padding:0!important}.ytSearchboxComponentSearchButton{display:none!important}.ytSearchboxComponentInputBox{border-radius:20px!important;flex:1!important}.ytSearchboxComponentInputContainer{padding-right:8px!important;box-sizing:border-box}.ytSearchboxComponentClearButton{padding:0 10px 0 8px!important}.ytSearchboxComponentClearButtonIcon{width:20px!important;height:20px!important}.ytSearchboxComponentInput{font-size:16px!important}' +
      'html.glide-rec-dark .bottom-menu-cancel{border-top-color:#212121!important}html:not(.glide-rec-dark) .bottom-menu-cancel{border-top-color:#f1f1f1!important}' +
      // 구독 탭 위 채널 사진 줄 = 유튜브 앱처럼 (2026-12-04 사용자: 가로로 안 넘어가고 이름 없고 작음). 모바일 웹은 '>'(전체)가 있으면 줄을 overflow:hidden·사진 32px·이름 없이 그림
      '.YtmChannelListSubMenuRendererHost{align-items:flex-start!important}' +
      '.YtmChannelListSubMenuRendererAvatars{height:auto!important;overflow-x:auto!important;overflow-y:hidden!important;white-space:nowrap!important;scrollbar-width:none;padding:6px 0 4px 6px;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}.YtmChannelListSubMenuRendererAvatars::-webkit-scrollbar{display:none}' +
      '.YtmChannelListSubMenuAvatarRendererHost{position:relative;width:64px;margin:0!important;vertical-align:top;text-align:center}' +
      '.YtmChannelListSubMenuAvatarRendererHost a{display:flex!important;flex-direction:column;align-items:center;padding:2px 0;color:inherit;text-decoration:none;-webkit-tap-highlight-color:transparent}' +
      '.YtmChannelListSubMenuAvatarRendererProfileIcon,.YtmChannelListSubMenuAvatarRendererLargeIcon{width:48px!important;height:48px!important;border-radius:50%;overflow:hidden;flex:none}' +
      '.YtmChannelListSubMenuAvatarRendererProfileIcon img,.YtmChannelListSubMenuAvatarRendererLargeIcon img{width:100%!important;height:100%!important;border-radius:50%;object-fit:cover}' +
      '.YtmChannelListSubMenuAvatarRendererHost a[data-glide-nm]::after{content:attr(data-glide-nm);display:block;max-width:60px;margin-top:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 12px/16px Roboto,"Noto Sans KR",sans-serif;color:#0f0f0f}' +
      'html.glide-rec-dark .YtmChannelListSubMenuAvatarRendererHost a[data-glide-nm]::after,html[dark] .YtmChannelListSubMenuAvatarRendererHost a[data-glide-nm]::after{color:#f1f1f1}' +
      '.YtmChannelListSubMenuAvatarRendererHost[status=unread]::after,.YtmChannelListSubMenuAvatarRendererHost[status=live]::after{position:absolute;top:40px;left:calc(50% + 12px);width:10px!important;height:10px!important;margin:0!important;border:2px solid #fff;box-sizing:content-box}' +
      'html.glide-rec-dark .YtmChannelListSubMenuAvatarRendererHost[status]::after,html[dark] .YtmChannelListSubMenuAvatarRendererHost[status]::after{border-color:#0f0f0f}' +
      '.channel-list-sub-menu-show-all{flex:none;display:flex!important;align-items:center;height:52px;margin-top:6px;padding:0 14px 0 8px;text-decoration:none;-webkit-tap-highlight-color:transparent}' +
      '.channel-list-sub-menu-show-all>*{display:none!important}.channel-list-sub-menu-show-all::before{content:"전체";font:500 14px/1 Roboto,"Noto Sans KR",sans-serif;color:#065fd4}' +
      'html.glide-rec-dark .channel-list-sub-menu-show-all::before,html[dark] .channel-list-sub-menu-show-all::before{color:#3ea6ff}' +
      '#glide-sg-empty{padding:28px 16px;text-align:center;font:400 14px/1.4 Roboto,"Noto Sans KR",sans-serif;opacity:.7}#glide-sg-empty[hidden]{display:none}' +
      '#glide-sgs-scrim{position:fixed;inset:0;z-index:2147483646;background:rgba(0,0,0,0);transition:background .2s}#glide-sgs-scrim.in{background:rgba(0,0,0,.5)}' +
      '#glide-sgs{position:fixed;left:0;right:0;bottom:0;z-index:2147483647;max-height:82vh;display:flex;flex-direction:column;border-radius:16px 16px 0 0;background:#fff;color:#0f0f0f;' +
      'transform:translateY(100%);transition:transform .25s cubic-bezier(.2,0,0,1);font:400 15px/1.3 Roboto,"Noto Sans KR",sans-serif;padding-bottom:env(safe-area-inset-bottom,0px);box-sizing:border-box}' +
      '#glide-sgs.in{transform:none}html.glide-rec-dark #glide-sgs{background:#212121;color:#f1f1f1}' +
      '#glide-sgs .gr{width:36px;height:4px;border-radius:2px;background:currentColor;opacity:.25;margin:8px auto 4px}' +
      '#glide-sgs .hd{display:flex;align-items:baseline;gap:8px;padding:8px 16px 4px}#glide-sgs .hd b{font-size:17px;font-weight:700}#glide-sgs .hd .ct{font-size:13px;opacity:.6}' +
      '#glide-sgs .nm{all:unset;display:block;box-sizing:border-box;margin:8px 16px;height:42px;line-height:42px;padding:0 12px;border-radius:10px;background:rgba(127,127,127,.14);font-size:15px;-webkit-user-select:text;user-select:text}' +
      '#glide-sgs .ls{flex:1;overflow-y:auto;padding:4px 0 8px;min-height:120px}#glide-sgs .ld{padding:24px 16px;text-align:center;opacity:.6;font-size:14px}' +
      '#glide-sgs .ch{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;width:100%;min-height:52px;padding:6px 16px;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
      '#glide-sgs .ch img{width:32px;height:32px;border-radius:50%;object-fit:cover;flex:none;background:rgba(127,127,127,.2)}#glide-sgs .ch span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-sgs .ch i{width:22px;height:22px;border-radius:50%;box-sizing:border-box;border:2px solid currentColor;opacity:.4;flex:none}' +
      '#glide-sgs .ch.on i{opacity:1;border:0;background:#3b5bff url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23fff%27 stroke-width=%273%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M5 12l5 5 9-10%27/%3E%3C/svg%3E") center/14px 14px no-repeat}' +
      '#glide-sgs .ft{display:flex;align-items:center;gap:8px;padding:10px 16px 14px;border-top:1px solid rgba(127,127,127,.18)}#glide-sgs .ft .sp{flex:1}' +
      '#glide-sgs .ft button{all:unset;box-sizing:border-box;height:38px;padding:0 16px;border-radius:19px;display:flex;align-items:center;font-weight:600;font-size:14px;cursor:pointer;white-space:nowrap}' +
      '#glide-sgs .ft .sv{background:#0f0f0f;color:#fff}html.glide-rec-dark #glide-sgs .ft .sv{background:#f1f1f1;color:#0f0f0f}#glide-sgs .ft .sv:disabled{opacity:.35}' +
      '#glide-sgs .ft .cn{background:rgba(127,127,127,.14)}#glide-sgs .ft .dl{color:#e5484d;padding:0 8px}#glide-sgs .ft .dl.sure{background:#e5484d;color:#fff;padding:0 14px}\n';
    // 전체화면 화면 잠금 버튼·잠금 막(실수 터치 방지)
    css += '#glide-lock-btn{all:unset;position:fixed;left:16px;top:50%;width:44px;height:44px;margin-top:-22px;border-radius:22px;z-index:2147483647;pointer-events:auto;cursor:pointer;' +
      'background:rgba(0,0,0,.55) url("' + LOCK_ICON + '") center/22px 22px no-repeat;-webkit-tap-highlight-color:transparent}#glide-lock-btn[hidden]{display:none}\n';
    css += '#glide-lock-shield{position:fixed;inset:0;z-index:2147483646;pointer-events:auto;background:transparent;touch-action:none}#glide-lock-shield[hidden]{display:none}\n';
    css += '#glide-lock-shield button{all:unset;position:absolute;left:50%;bottom:48px;transform:translateX(-50%);padding:10px 18px 10px 44px;border-radius:22px;background:rgba(0,0,0,.72) url("' + LOCK_ICON + '") 16px center/20px 20px no-repeat;' +
      'color:#fff;font:600 14px/1.2 Pretendard,Roboto,system-ui,sans-serif;pointer-events:auto;transition:opacity .2s}#glide-lock-shield button[hidden]{display:none}\n';
    css += 'html.glide-pip #glide-lock-btn,html.glide-pip #glide-lock-shield{display:none!important}\n';
    // 영상 아래 버튼 줄: 유튜브 앱처럼 글자 있는 둥근 버튼 ([👍 2.6천 | 👎] [공유] [질문하기] [오프라인 저장] [Glide] [⋯]).
    // 유튜브 버튼에는 data-glide-label(글자)·data-glide-pill(좋아요·싫어요 한 덩어리)을 붙이고 글자는 ::after로 (유튜브 요소 안에 노드를 넣지 않음)
    var CHIP = 'var(--yt-spec-badge-chip-background,rgba(128,128,128,.18))';
    // 채널 줄 (유튜브 앱: 사진 32 · 이름 굵게 14 · 구독자 수 회색 12 · 오른쪽 구독 알약 높이 30·글자 12 — 2026-11-20 같은 폰 유튜브 앱 캡처로 잼). 원래 버튼 줄의 사진·구독은 숨김
    // 채널 사진: 유튜브 사진 링크를 그대로 Glide 채널 줄의 사진 자리로 옮겨 보여 줌 (버튼 줄 바로 위 줄, 위로 40px: 줄 높이 50 중 사진 32를 가운데).
    // 유튜브는 화면에 보일 때만 사진을 불러와서(지연 로딩) 숨기거나 1px로 두면 앱 안에서 옮겨 간 영상은 사진이 비었음 (실기). 누르면 유튜브 링크라 채널로 감
    // 영상 아래 버튼 줄: 유튜브(simplified)가 모든 버튼에 오른쪽 -7px → 좋아요·싫어요는 붙어 한 덩어리가 되지만 싫어요 끝을 공유 버튼이 덮었음 (폰: 싫어요 78~122, 공유 115~). 좋아요만 붙이고 나머지는 8px 띄움
    css += 'ytm-slim-video-action-bar-renderer .slim-video-action-bar-actions.simplified>:not(like-button-view-model):not(a):not(div):not(script){margin-right:8px!important}\n';
    // 좁은 화면에서는 유튜브가 싫어요를 빼고 좋아요만 둠 → 싫어요와 붙이려던 -7px 때문에 옆 버튼(장면 저장 등)과 겹쳤음 (2026-11-23 실제 사이트) → 옆에 싫어요가 없으면 띄움
    css += 'ytm-slim-video-action-bar-renderer .slim-video-action-bar-actions.simplified>like-button-view-model:not(:has(+dislike-button-view-model)){margin-right:8px!important}\n';
    // 좋아요·싫어요 사이 (2026-11-26, 사용자 캡처·412px 실제 사이트): 유튜브가 좋아요에 margin-right:-7px 을 줘 두 반투명 알약이 7px 겹쳐 굵고 밝은 띠로 보였음.
    // 유튜브 앱은 한 알약 안의 가는 세로줄 → 겹침만 없앰 (유튜브 자체의 가는 구분선이 그대로 보임)
    css += 'ytm-slim-video-action-bar-renderer .slim-video-action-bar-actions>like-button-view-model:has(+dislike-button-view-model){margin-right:0!important}' +
      'ytm-slim-video-action-bar-renderer .slim-video-action-bar-actions>like-button-view-model+dislike-button-view-model{margin-left:0!important}\n';
    // 채널 줄 위치 (2026-12-02 같은 폰 유튜브 앱 캡처를 픽셀로 잼): 정보 줄 → 채널 사진 위 20.6, 사진 아래 → 버튼 줄 16, 사진 32
    // (예전엔 사진이 11px 아래·버튼 줄에 7px 붙어 있었음) → 버튼 줄 위 46px 비우고 사진은 버튼 줄 위 48px(-48 ~ -16)
    css += 'html.glide-owner ytm-slim-video-action-bar-renderer{position:relative!important;margin-top:46px!important}' +
      'html.glide-owner ytm-slim-video-action-bar-renderer a.slim-video-owner-icon{display:block!important;position:absolute!important;left:12px!important;top:-48px!important;width:32px!important;height:32px!important;min-width:0!important;margin:0!important;padding:0!important;z-index:1!important}' +
      'html.glide-owner ytm-slim-video-action-bar-renderer a.slim-video-owner-icon *{width:32px!important;height:32px!important}#glide-owner .gw-ch img{visibility:hidden}' +
      'html.glide-owner ytm-slim-video-action-bar-renderer .slim-subscribe-button{display:none!important}' +
      // 유튜브는 구독 버튼 바로 다음 버튼에 margin-left:auto(버튼들을 오른쪽으로 밂). 구독 버튼을 채널 줄로 옮겼으니 이것도 없앰 → 유튜브 앱처럼 왼쪽부터
      // (2026-11-26: 버튼이 적어 줄에 남는 자리가 있으면 좋아요가 47px 들여 있었음, 412px 실제 사이트)
      'html.glide-owner .slim-video-action-bar-actions .slim-subscribe-button + .slim_video_action_bar_renderer_button{margin-left:0!important}' +
      'html:not(.glide-owner) #glide-owner{display:none!important}' +
      // 새 모양(yt-compactify, 2026-12 유튜브 A/B): 사진·구독만 있고 이름이 없던 줄 → 위와 같이 Glide 채널 줄을 위에, 유튜브 사진은 그 줄의 사진 자리로,
      // 구독 버튼은 숨기고(Glide 줄의 구독이 대신 누름), 아이콘 버튼들은 유튜브 앱처럼 왼쪽부터 글자 있는 알약으로 (넘치면 옆으로 넘김)
      'html.glide-owner yt-compactify-video-action-bar-view-model{position:relative!important;margin-top:46px!important;padding-left:0!important;padding-right:0!important}' +
      'html.glide-owner yt-compactify-video-action-bar-view-model .ytCompactifyVideoActionBarViewModelChannelBarContainer{position:absolute!important;left:12px!important;top:-48px!important;width:32px!important;height:32px!important;overflow:hidden!important;z-index:1!important}' +
      'html.glide-owner yt-compactify-video-action-bar-view-model .ytChannelBarHeaderViewModelHost{margin:0!important;padding:0!important}' +
      // 새 모양은 사진 칸이 최소 48px(누르는 자리)이고 사진을 그 가운데 둬서 이름·구독자 수보다 8px 아래였음 (2026-12-04 사용자 캡처: 펼친 폴드 줄 안 맞음) → 32px, 위에 붙임
      'html.glide-owner yt-compactify-video-action-bar-view-model .ytCompactifyVideoActionBarViewModelChannelBarContainer,html.glide-owner yt-compactify-video-action-bar-view-model .ytCompactChannelBarViewModelHost{min-width:0!important;min-height:0!important;max-height:32px!important;align-items:flex-start!important;justify-content:flex-start!important}' +
      'html.glide-owner yt-compactify-video-action-bar-view-model .ytChannelBarHeaderViewModelAvatar{margin:0!important}' +
      'html.glide-owner yt-compactify-video-action-bar-view-model .ytCompactChannelBarViewModelButtons{display:none!important}' +
      // 유튜브는 버튼들이 칸에 맞는지 잰 뒤에야 보이게 함(opacity 0 → 1). 글자를 붙여 넘치니 끝내 투명으로 남았음 → 늘 보임, 넘치면 옆으로 넘김
      'yt-compactify-video-action-bar-view-model .ytCompactifyVideoActionBarViewModelActionButtons{justify-content:flex-start!important;overflow-x:auto!important;scrollbar-width:none!important;margin:0!important;padding:0 8px!important;opacity:1!important;pointer-events:auto!important}' +
      'yt-compactify-video-action-bar-view-model .ytCompactifyVideoActionBarViewModelActionButtons::-webkit-scrollbar{display:none}' +
      // 알약 사이는 모두 8 (2026-12-13 사용자 캡처: 간격이 들쭉날쭉) — 유튜브 칸은 최소 48px 이라 싫어요(44) 양옆에 2px 씩 비었고,
      // 여기 바로 들어가는 Glide 버튼(저장·장면 저장·Glide)은 바깥 여백이 0 이 돼 서로 붙었음 → 칸은 알약 크기로, Glide 버튼은 다른 알약처럼 4 씩
      'yt-compactify-video-action-bar-view-model .ytCompactifyVideoActionBarViewModelActionButtons>*{margin:0!important;flex:none!important;min-width:0!important}' +
      'yt-compactify-video-action-bar-view-model .ytCompactifyVideoActionBarViewModelActionButtons>.glide-chip{margin:8px 4px!important}' +
      '#glide-owner{position:absolute;left:0;right:0;top:-48px;height:32px;box-sizing:border-box;display:flex;align-items:center;gap:12px;padding:0 12px}' +
      '#glide-owner .gw-ch{display:flex;align-items:center;gap:12px;min-width:0;flex:1;text-decoration:none;color:inherit}' +
      '#glide-owner .gw-ch img{width:32px;height:32px;border-radius:50%;flex:none;object-fit:cover;background:rgba(128,128,128,.2)}' +
      '#glide-owner .gw-ch b{flex:0 0 auto;max-width:62%;font:600 14px/1.3 Roboto,"Noto Sans KR",sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}' +
      // 좁은 화면에서 이름이 '튜.'로 잘리고 구독자 수·날짜가 다 보였음(폴드2 실기) → 이름 먼저, 모자라면 구독자 수·날짜가 줄어듦
      '#glide-owner .gw-ch span{font:400 12px/1.3 Roboto,"Noto Sans KR",sans-serif;opacity:.6;white-space:nowrap;flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}' +
      // 🔔 새 영상 알림: 꺼짐은 빈 종, 켜짐은 채운 종 (유튜브 앱의 구독 알림 종과 같은 자리·모양)
      '#glide-owner .gw-bell{all:unset;flex:none;width:40px;height:40px;border-radius:20px;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;-webkit-tap-highlight-color:transparent}#glide-owner .gw-bell[hidden]{display:none}#glide-owner .gw-bell:active{background:rgba(128,128,128,.2)}' +
      '#glide-owner .gw-bell i{width:24px;height:24px;background-color:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%271.7%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z%27/%3E%3Cpath d=%27M10 20.5a2 2 0 0 0 4 0%27/%3E%3C/svg%3E") center/24px 24px no-repeat}' +
      '#glide-owner .gw-bell[aria-pressed=true] i{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27%3E%3Cpath d=%27M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z%27/%3E%3Cpath d=%27M10 20.5a2 2 0 0 0 4 0%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%271.7%27/%3E%3C/svg%3E")}' +
      '#glide-owner .gw-sub{all:unset;box-sizing:border-box;flex:none;height:30px;padding:0 12px;border-radius:15px;font:600 12px/30px Roboto,"Noto Sans KR",sans-serif;pointer-events:auto;cursor:pointer;' +
      'background:#0f0f0f;color:#fff;-webkit-tap-highlight-color:transparent}#glide-owner.d .gw-sub{background:#f1f1f1;color:#0f0f0f}' +
      '#glide-owner .gw-sub.on,#glide-owner.d .gw-sub.on{background:rgba(128,128,128,.18);color:inherit}#glide-owner .gw-sub[hidden]{display:none}#glide-owner .gw-sub:active{box-shadow:inset 0 0 0 100px color-mix(in srgb,currentColor 16%,transparent)}\n';
    // 크기는 유튜브 앱과 같게: 높이 32 · 글자 12 · 아이콘 20 · 버튼 사이 8 (2026-11-20 같은 폰 캡처로 잼)
    css += '[data-glide-label],[data-glide-pill]{width:auto!important;min-width:0!important;height:32px!important;margin:8px 4px!important;padding:0 12px 0 10px!important;border-radius:16px!important;background-color:' + CHIP + '!important;gap:6px!important;flex:none!important}' +
      '[data-glide-label] .ytSpecButtonShapeNextIcon,[data-glide-pill] .ytSpecButtonShapeNextIcon{zoom:.8334}' +
      '[data-glide-label]::after{content:attr(data-glide-label);font:500 12px/1 Roboto,"Noto Sans KR",sans-serif;color:var(--yt-spec-text-primary,currentColor);white-space:nowrap}' +
      '[data-glide-pill=l]{border-radius:16px 0 0 16px!important;margin-right:0!important;padding-right:10px!important}' +
      // 좋아요|싫어요 사이: 유튜브 앱은 위아래 끝까지가 아니라 가운데 짧은 세로줄(높이 약 20) (2026-12-02 같은 폰 비교)
      '[data-glide-pill=r]{border-radius:0 16px 16px 0!important;margin-left:0!important;padding:0 10px!important;box-shadow:none!important;' +
      'background-image:linear-gradient(rgba(128,128,128,.5),rgba(128,128,128,.5))!important;background-size:1px 20px!important;background-position:left center!important;background-repeat:no-repeat!important}\n';
    // 누름 표시를 유튜브 앱처럼 (2026-12-02 같은 폰 녹화 비교): 앱은 누르는 순간 버튼 바탕 전체가 약 16% 밝아지고 테두리가 없음.
    // 모바일 웹은 테두리(1px)를 그리고 바탕은 10%만 → 테두리를 없애고 바탕을 앱만큼
    css += '.ytSpecTouchFeedbackShapeStroke{display:none!important}' +
      '.ytSpecTouchFeedbackShapeTouchResponse.ytSpecTouchFeedbackShapeDown .ytSpecTouchFeedbackShapeFill{opacity:.16!important}\n';
    // Glide가 넣는 버튼 (오프라인 저장·Glide 메뉴): 같은 둥근 버튼 모양, 아이콘은 글자색을 따르는 mask 또는 로고
    css += '.glide-chip{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:6px;height:32px;margin:8px 4px;padding:0 12px 0 10px;border-radius:16px;flex:none;cursor:pointer;pointer-events:auto;' +
      'background-color:' + CHIP + ';color:var(--yt-spec-text-primary,currentColor);font:500 12px/1 Roboto,"Noto Sans KR",sans-serif;white-space:nowrap;-webkit-tap-highlight-color:transparent}' +
      // 누름: 흐려지지 않고 유튜브 버튼처럼 바탕이 밝아짐 (글자색 16% 덧칠)
      '.glide-chip:active{box-shadow:inset 0 0 0 100px color-mix(in srgb,currentColor 16%,transparent)}' +
      '.glide-chip i{display:block;width:20px;height:20px;flex:none}' +
      '#glide-save-btn i{background-color:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%271.8%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14%27/%3E%3C/svg%3E") center/20px 20px no-repeat}' +
      '#glide-row-btn i{background:url("' + LOGO + '") center/18px 18px no-repeat}' +
      '#glide-wl-btn i{background-color:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%271.8%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M6.5 3.5h11v17l-5.5-4-5.5 4z%27/%3E%3C/svg%3E") center/20px 20px no-repeat}' +
      '#glide-bm-btn i,.glide-spk.glide-bmi{background-color:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%271.8%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M5.5 21V3.5%27/%3E%3Cpath d=%27M5.5 4.5h12l-2.5 4 2.5 4h-12%27/%3E%3C/svg%3E") center/20px 20px no-repeat}.glide-spk.glide-bmi{-webkit-mask-size:24px 24px}' +
      // 북마크한 순간 아래 창 (내 페이지 줄 → 목록)
      '#glide-bms-scrim{position:fixed;inset:0;z-index:2147483646;background:rgba(0,0,0,0);transition:background .2s}#glide-bms-scrim.in{background:rgba(0,0,0,.5)}' +
      '#glide-bms{position:fixed;left:0;right:0;bottom:0;z-index:2147483647;max-height:82vh;display:flex;flex-direction:column;border-radius:16px 16px 0 0;background:#fff;color:#0f0f0f;' +
      'transform:translateY(100%);transition:transform .25s cubic-bezier(.2,0,0,1);font:400 15px/1.3 Roboto,"Noto Sans KR",sans-serif;padding-bottom:env(safe-area-inset-bottom,0px);box-sizing:border-box}' +
      '#glide-bms.in{transform:none}html.glide-rec-dark #glide-bms{background:#212121;color:#f1f1f1}' +
      '#glide-bms .gr{width:36px;height:4px;border-radius:2px;background:currentColor;opacity:.25;margin:8px auto 4px}' +
      '#glide-bms .hd{display:flex;align-items:baseline;gap:8px;padding:8px 16px}#glide-bms .hd b{font-size:17px;font-weight:700}#glide-bms .hd span{font-size:13px;opacity:.6}' +
      '#glide-bms .ls{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:0 0 12px}#glide-bms .ld{padding:32px 16px;text-align:center;opacity:.6;font-size:14px}' +
      '#glide-bms .it{display:flex;align-items:center;gap:4px;padding:6px 4px 6px 16px}' +
      '#glide-bms .go{all:unset;flex:1;min-width:0;display:flex;align-items:center;gap:12px;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
      '#glide-bms .th{position:relative;flex:none;width:120px;aspect-ratio:16/9;border-radius:8px;overflow:hidden;background:rgba(127,127,127,.2)}#glide-bms .th img{width:100%;height:100%;object-fit:cover;display:block}' +
      '#glide-bms .th s{position:absolute;right:4px;bottom:6px;padding:1px 4px;border-radius:4px;background:rgba(0,0,0,.8);color:#fff;font:600 12px/16px Roboto,sans-serif;text-decoration:none}' +
      '#glide-bms .th i{position:absolute;left:0;bottom:0;height:3px;background:#f03}' +
      '#glide-bms .tx{flex:1;min-width:0}#glide-bms .tx b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-weight:500;font-size:14px;line-height:19px;word-break:keep-all;overflow-wrap:anywhere}' +
      '#glide-bms .tx span{display:block;margin-top:3px;font-size:12px;opacity:.65;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-bms .bt{flex:none;display:flex;flex-direction:column}#glide-bms .bt button{all:unset;width:36px;height:34px;cursor:pointer;background:currentColor;opacity:.5;-webkit-tap-highlight-color:transparent}' +
      '#glide-bms .bt .x{-webkit-mask:url("' + AB_X + '") center/13px 13px no-repeat}' +
      '#glide-bms .bt .ed{-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M4 20h4L19 9l-4-4L4 16z%27/%3E%3Cpath d=%27M13.5 6.5l4 4%27/%3E%3C/svg%3E") center/17px 17px no-repeat}' +
      '#glide-bms .tx.nt span{opacity:.6}' +
      'html.glide-pip #glide-bmn,html.glide-pip #glide-bmn-scrim,html.glide-pip #glide-fbtoast,html.glide-mini #glide-fbtoast{display:none!important}' + // 작은 창·작은 플레이어에서는 메모 창·알림이 영상을 가리지 않게
      '#glide-bmn-scrim{position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,0);transition:background .18s}#glide-bmn-scrim.in{background:rgba(0,0,0,.4)}' +
      '#glide-bmn{position:fixed;left:0;right:0;bottom:0;z-index:2147483647;box-sizing:border-box;padding:14px 16px calc(14px + env(safe-area-inset-bottom,0px));border-radius:16px 16px 0 0;background:#fff;color:#0f0f0f;' +
      'transform:translateY(100%);transition:transform .2s cubic-bezier(.2,0,0,1);font:400 15px/1.3 Roboto,"Noto Sans KR",sans-serif}#glide-bmn.in{transform:none}html.glide-rec-dark #glide-bmn{background:#212121;color:#f1f1f1}' +
      '#glide-bmn .hd{display:flex;align-items:baseline;gap:8px;min-width:0;margin-bottom:10px}#glide-bmn .hd b{flex:none;font-size:16px;font-weight:700}#glide-bmn .hd span{flex:1;min-width:0;font-size:12px;opacity:.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-bmn .rw{display:flex;gap:8px}#glide-bmn input{all:unset;flex:1;min-width:0;height:42px;padding:0 12px;border-radius:10px;background:rgba(127,127,127,.16);font-size:15px;color:inherit;-webkit-user-select:text;user-select:text}' +
      '#glide-bmn .ok{all:unset;flex:none;height:42px;padding:0 16px;border-radius:21px;background:#3ea6ff;color:#0f0f0f;font-weight:600;font-size:14px;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
      '#glide-frame-btn i{background-color:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%271.8%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M4 8h3l1.5-2.5h7L17 8h3v11H4z%27/%3E%3Ccircle cx=%2712%27 cy=%2713%27 r=%273.5%27/%3E%3C/svg%3E") center/20px 20px no-repeat}\n';
    // 목록 정보 줄을 유튜브 앱처럼 (1.8.7): "채널 ✓ • 조회수 12만회 • 5일 전" → "채널  ▷12만  5일 전". 인증 배지·• 는 숨기고 사이 8,
    // 조회수 칸은 아래 '목록 정보 줄' 스크립트(gvScan)가 붙인 data-gv 를 ▷ 아이콘 + 글자로 보여 줌 (유튜브 글자는 font-size 0 으로 숨김, 노드는 그대로)
    css += 'yt-lockup-view-model .ytContentMetadataViewModelDelimiter,ytm-media-item .ytmBadgeAndBylineRendererSeparator{display:none!important}' +
      'yt-lockup-view-model .ytContentMetadataViewModelDelimiter+.ytContentMetadataViewModelMetadataText,ytm-media-item .ytmBadgeAndBylineRendererSeparator+.ytmBadgeAndBylineRendererItemByline{margin-left:8px!important}' +
      ':is(yt-lockup-view-model .ytContentMetadataViewModelMetadataText,ytm-badge-and-byline-renderer .ytAttributedStringHost)>span:has(.ytAttributedStringImageElement){display:none!important}' +
      '[data-gv],[data-gst]{font-size:0!important;white-space:nowrap!important}[data-gst]::after{content:attr(data-gst);font-size:12px;line-height:inherit;vertical-align:top}' +
      // ▷·글자는 줄 높이(1lh) 기준 위쪽 맞춤: font-size 0 인 칸의 기준선이 달라 그냥 두면 1~2px 떠 보였음(실기)
      '[data-gv]::before{content:"";display:inline-block;width:9px;height:10px;margin:calc((1lh - 10px) / 2) 2px 0 0;font-size:12px;vertical-align:top;background-color:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 10 12%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%271.3%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M1.7 1.5 8.7 6l-7 4.5z%27/%3E%3C/svg%3E") center/9px 10px no-repeat}' +
      '[data-gv]::after{content:attr(data-gv);font-size:12px;line-height:inherit;vertical-align:top}[data-gv][data-gadd]::after{content:attr(data-gv) "\\00a0\\00a0" attr(data-gadd)}' +
      // '새 동영상' 자리에 올린 때 (gaScan), 유튜브 앱처럼 조회수 뒤
      '[data-gage-off]{display:none!important}[data-gage]{font-size:0!important;order:2!important;background:none!important;padding:0!important}[data-gage]>*{display:none!important}[data-gage]::after{content:attr(data-gage);font-size:12px;line-height:inherit}' +
      // 채널 이름 줄과 조회수·날짜 줄이 위아래로 쌓였음 → 유튜브 앱처럼 들어가면 한 줄로 이어 붙임 ('채널  ▷11만  1일 전', 안 들어가면 다음 줄)
      // 사이 8은 앞 칸 오른쪽에 (뒤 칸 왼쪽에 주면 다음 줄로 넘어갈 때 들여 보였음)
      'ytm-media-item ytm-badge-and-byline-renderer{display:inline-flex!important;vertical-align:top;max-width:100%}ytm-media-item ytm-badge-and-byline-renderer:has(+ytm-badge-and-byline-renderer){margin-right:8px}\n';
    // 채널 '동영상' 탭 (2026-12-02 같은 폰 비교): 유튜브 앱은 2열 격자(썸네일 위·제목 2줄·'▷5.8만 18시간 전'), 모바일 웹은 작은 썸네일 옆 글자 목록이라
    // 제목이 '답답해서 / 내가 / 감독한다!'로 좁고 날짜가 잘렸음 → 채널 화면의 동영상 목록만 2열 격자
    //  채널 '홈' 탭의 동영상 줄(ytm-shelf-renderer > ytm-vertical-list-renderer)도 같은 모양
    //  넓은 화면(600 이상)은 유튜브가 single-column 을 떼고 자기 2열 칸을 씀 → 그 칸도 포함
    var CG = ':is(ytm-browse ytm-rich-grid-renderer .rich-grid-renderer-contents,ytm-browse ytm-shelf-renderer ytm-vertical-list-renderer)';
    css += CG + ':has(>ytm-rich-item-renderer ytm-compact-video-renderer,>ytm-compact-video-renderer){display:grid!important;grid-template-columns:1fr 1fr;column-gap:8px;row-gap:16px;padding:8px 12px 0!important}' +
      // 넓은 화면(펼친 폴드)은 칸을 넓혀 3~4열 (2열 고정이면 칸이 작은 목록처럼 보였음)
      '@media (min-width:600px){' + CG + ':has(>ytm-rich-item-renderer ytm-compact-video-renderer,>ytm-compact-video-renderer){grid-template-columns:repeat(auto-fill,minmax(220px,1fr))!important;column-gap:12px}}' +
      // 홈 탭 줄은 유튜브 앱처럼 1열 큰 카드 (제목 줄 글자도 조금 크게)
      'ytm-browse ytm-shelf-renderer ytm-vertical-list-renderer:has(>ytm-compact-video-renderer){grid-template-columns:1fr!important;row-gap:20px!important}' +
      'ytm-browse ytm-shelf-renderer ytm-vertical-list-renderer ytm-compact-video-renderer ytm-compact-thumbnail{border-radius:12px!important}' +
      'ytm-browse ytm-shelf-renderer ytm-vertical-list-renderer ytm-compact-video-renderer .YtmCompactMediaItemHeadline{font-size:15px!important;line-height:19px!important}' +
      CG + '>:is(ytm-rich-item-renderer:has(ytm-compact-video-renderer),ytm-compact-video-renderer){width:auto!important;max-width:none!important;margin:0!important;min-width:0}' +
      CG + ' ytm-compact-video-renderer .YtmCompactMediaItemHost{display:block!important;padding:0!important;position:relative}' +
      CG + ' ytm-compact-video-renderer .YtmCompactMediaItemImage{display:block!important;width:100%!important;margin:0!important}' +
      CG + ' ytm-compact-video-renderer ytm-compact-thumbnail{width:100%!important;height:auto!important;aspect-ratio:16/9;border-radius:8px!important;overflow:hidden}' +
      CG + ' ytm-compact-video-renderer .YtmCompactMediaItemMetadata{display:flex!important;width:auto!important;padding:8px 0 0!important}' +
      CG + ' ytm-compact-video-renderer .YtmCompactMediaItemMetadataContent{flex:1;min-width:0;padding:0!important}' +
      CG + ' ytm-compact-video-renderer .YtmCompactMediaItemHeadline{font-size:14px!important;line-height:18px!important;font-weight:400!important;display:-webkit-box!important;-webkit-line-clamp:2!important;-webkit-box-orient:vertical!important;overflow:hidden!important;margin:0!important}' +
      CG + ' ytm-compact-video-renderer .YtmCompactMediaItemSubhead{display:flex!important;flex-wrap:wrap;column-gap:6px;font-size:12px!important;margin-top:2px}' +
      CG + ' ytm-compact-video-renderer .YtmCompactMediaItemMenu{width:24px!important;height:24px!important;flex:none;margin:-4px -6px 0 4px;overflow:visible}' +
      CG + ' ytm-compact-video-renderer .YtmCompactMediaItemMenu button{width:36px!important;height:36px!important;margin:-6px 0 0 -6px!important;padding:6px!important}' +
      CG + ' ytm-compact-video-renderer .YtmCompactMediaItemMenu c3-icon{transform:rotate(90deg)!important}' +
      // 앱은 구분점 없이 사이만 띄움 ('▷5.8만  18시간 전')
      CG + ' ytm-compact-video-renderer .YtmCompactMediaItemStats::before{content:none!important}\n';
    // 재생목록 화면 항목: 앱처럼 썸네일 폭 약 40%(웹은 절반이라 제목이 세 줄로 꺾였음) · 제목 2줄 · 채널 / '▷12만  6일 전' · ⋯ 가로
    var PL = 'ytm-playlist-video-renderer';
    css += PL + ' .YtmCompactMediaItemImage{width:40%!important;max-width:180px;flex:none!important}' +
      PL + ' ytm-compact-thumbnail{width:100%!important;height:auto!important;aspect-ratio:16/9;border-radius:8px!important;overflow:hidden}' +
      PL + ' .YtmCompactMediaItemHeadline{display:-webkit-box!important;-webkit-line-clamp:2!important;-webkit-box-orient:vertical!important;overflow:hidden!important;font-size:15px!important;line-height:19px!important}' +
      PL + ' .YtmCompactMediaItemSubhead[data-gpli]::after{content:attr(data-gpli);display:block;white-space:pre;font-size:12px;line-height:16px;opacity:.75}' +
      PL + ' .YtmCompactMediaItemMenu c3-icon{transform:rotate(90deg)!important}\n';
    // 2026-12-13 웹 재생목록 항목이 새 가로형(yt-lockup-view-model)으로 바뀜: 썸네일이 줄의 절반·칸 높이가 16:9 보다 커서 4:3 그림의 검은 띠가 보이고 제목이 '꿈꾸던 / 어른이 …'로 꺾였음.
    // 유튜브 앱(같은 폰): 썸네일 화면 폭 36%(줄의 40%) 16:9 · 제목 16px 두 줄
    var PLH = '.YtmTabRendererPlaylistPadding .ytLockupViewModelHorizontal';
    css += PLH + ' .ytLockupViewModelContentImage{width:calc(40% + 12px)!important;max-width:212px!important;flex:none!important;box-sizing:border-box!important;padding-bottom:0!important}' +
      PLH + ' .ytLockupViewModelContentImage yt-thumbnail-view-model{width:100%!important;height:0!important;padding-top:56.25%!important;min-height:0!important}' +
      PLH + ' .ytLockupMetadataViewModelTitle{font-size:16px!important;line-height:20px!important}\n';
    // 내 페이지 재생목록: 유튜브 앱 '보관함'처럼 옆으로 넘기는 카드 → 세로 목록(썸네일 37% · 이름 굵게 두 줄 · 비공개), 가운데 '동영상 N개' 대신 오른쪽 아래 작은 아이콘 (2026-12-13 같은 폰 비교)
    var YL = 'html[data-glide-you] .horizontal-card-list-cards:has(>ytm-playlist-card-renderer)', YC = YL + '>ytm-playlist-card-renderer';
    css += YL + '{display:flex!important;flex-direction:column!important;overflow:visible!important;gap:16px!important;padding:0 16px!important;white-space:normal!important}' +
      YC + '{display:flex!important;align-items:center!important;gap:16px!important;width:auto!important;margin:0!important;padding:0!important}' +
      YC + '>.playlist-card-image{flex:none!important;width:37%!important;max-width:200px!important}' +
      YC + '>.playlist-card-metadata{flex:1!important;min-width:0!important}' +
      YC + ' .playlist-card-title{font-size:16px!important;line-height:20px!important;font-weight:600!important;white-space:normal!important;display:-webkit-box!important;-webkit-line-clamp:2!important;-webkit-box-orient:vertical!important;overflow:hidden!important}' +
      YC + ' .playlist-card-image :is(yt-collections-stack,yt-collections-stack>div,ytm-compact-thumbnail,.video-thumbnail-img){width:100%!important;max-width:100%!important}' +
      YC + ' .playlist-card-image ytm-compact-thumbnail{height:auto!important;aspect-ratio:16/9}' +
      YC + ' .playlist-card-image img.video-thumbnail-img{height:100%!important;object-fit:cover}' +
      YC + ' .videoThumbnailCenterOverlayHost{display:flex!important;align-items:flex-end!important;justify-content:flex-end!important;padding:6px!important;box-sizing:border-box!important;background:none!important}' +
      YC + ' .playlist-card-overlay{margin:0!important}' + YC + ' .playlist-card-overlay c3-icon{width:18px!important;height:18px!important;margin:0!important}' +
      YC + ' .playlist-card-overlay-text{display:none!important}\n';
    // 댓글 접힌 글: 유튜브 웹은 높이 84px 로 자르는데 줄 높이가 19.25px 라 5번째 줄 윗부분이 반쯤 보였음 → 줄 수(4줄)로 자르고 끝에 …
    css += 'ytm-engagement-panel p.YtmCommentRendererText{max-height:none!important;display:-webkit-box!important;-webkit-box-orient:vertical!important;-webkit-line-clamp:4!important;overflow:hidden!important}' +
      'ytm-engagement-panel [expanded=true] p.YtmCommentRendererText{-webkit-line-clamp:unset!important;display:block!important}\n';
    // 한글은 낱말 단위로 줄바꿈 (유튜브 앱처럼): 멤버십·Premium·설정·목록 등 모든 웹 화면에서 '모든 것/을', '오프라인 저/장'처럼 낱말 중간에서 꺾였음 (2026-12-02 폰).
    // 띄어쓰기 없는 긴 글(주소 등)은 칸 끝에서 꺾임
    css += 'body{word-break:keep-all;overflow-wrap:break-word}\n';
    // 영상 카드·댓글의 ⋮ 를 유튜브 앱처럼 가로 ⋯ (목록 ⋮ 는 appCss 에서 이미 돌림)
    css += 'ytm-video-card-renderer .video-card-menu c3-icon,ytm-comment-renderer button[aria-label="옵션 더보기"] c3-icon,ytm-engagement-panel button.icon-button[aria-label="옵션 더보기"] c3-icon{transform:rotate(90deg)!important}\n';
    // 목록 항목 눌림 표시 없앰 (1.8.8, 사용자: "유튜브 앱은 홈에서 스크롤해도 영상이 살짝씩 선택되는 모션이 없는데 Glide에는 있음").
    // 유튜브 웹은 손가락이 닿을 때와 뗄 때(스크롤 뒤에도) 항목 전체(썸네일+글, 바깥으로 12px)에 10% 회색 막을 띄우고 0.1~0.4초에 걸쳐 지움 (실기 측정)
    // → 스크롤할 때마다 썸네일이 깜빡여 버벅이는 듯 보였음. 링크 항목(구독·검색·영상 아래)은 안드로이드 기본 탭 강조색(파랑 40%)도 투명으로
    // 탭 위치를 되살리는 동안 목록을 가림 (맨 위 → 보던 자리로 뛰는 모습이 안 보이게, 최대 4초)
    css += 'html.glide-tabrestore ytm-browse{visibility:hidden!important}\n';
    css += '.ytLockupViewModelHost>yt-touch-feedback-shape{display:none!important}' +
      // 대신 Glide 누름 표시(아래 '누른 순간 반응'): 손가락이 머문 항목에만, 스크롤하면 바로 사라짐
      '[data-glide-pr]{transition:background-color .25s cubic-bezier(.2,0,0,1)}[data-glide-pr=on]{background-color:rgba(0,0,0,.1)!important;transition:none}html.glide-rec-dark [data-glide-pr=on]{background-color:rgba(255,255,255,.1)!important}' +
      // 웹뷰 기본 탭 강조(파란 rgba(51,181,229,.4))가 댓글 칸 등에 떴음 → 유튜브 앱처럼 옅은 회색(누르는 순간 켜지고 떼면 엔진이 흐리게 지움)
      'html{-webkit-tap-highlight-color:rgba(0,0,0,.1)}html.glide-rec-dark{-webkit-tap-highlight-color:rgba(255,255,255,.1)}' +
      // 탭 강조색은 물려받는 속성이라 항목에만 줌 (예전 '항목 *' 규칙은 모든 요소를 검사해 화면 전환 때 스타일 계산이 무거웠음, 2026-12-01 폰 측정 — 안쪽 1078개 모두 투명 확인)
      ':is(ytm-rich-item-renderer,ytm-video-with-context-renderer,ytm-compact-video-renderer,yt-lockup-view-model,ytm-media-item){-webkit-tap-highlight-color:transparent!important}\n';
    // 세로 영상 칸 조작부를 유튜브 앱처럼 (2026-12-02 같은 폰·같은 영상 캡처 비교, 영상 칸 높이 180 기준):
    //  앱 = 고르게 어두운 막(웹은 위에서 아래로 옅어지는 그라데이션), 이전·재생·다음·전체화면·시간·'동영상 정보'에 둥근 바탕 없음,
    //  시간 줄은 아래에서 29, 진행 막대는 영상 맨 아래 가장자리에 폭 전체(웹은 양옆 30 들이고 23 위), 위 버튼들은 오른쪽 끝까지(웹은 24 들임).
    //  전체화면(앱·유튜브·가짜)·PIP 는 그대로
    var VP = 'html:not(.glide-full):not(.glide-pip):not([data-glide-music]) body:not([faux-fullscreen=true]) #player-control-overlay:not(:fullscreen *)';
    css += VP + ' .player-controls-background{background-image:none!important;background-color:rgba(0,0,0,.5)!important}' +
      VP + ' .player-middle-controls-prev-next-visible-area,' + VP + ' .player-control-play-pause-icon,' + VP + ' .ytwPlayerTimeDisplayPill,' + VP + ' .player-bottom-controls-fullscreen-icon-visible-area{background-color:transparent!important}' +
      VP + ' .player-controls-top{right:0!important}' +
      VP + ' .player-controls-bottom-left{top:auto!important;bottom:7px!important;left:-8px!important}' +
      VP + ' .player-controls-bottom-right{top:auto!important;bottom:7px!important;right:3px!important}' +
      VP + ' yt-progress-bar.watch-page-progress-bar{left:0!important;right:0!important;top:auto!important;bottom:-21px!important}' +
      // 왼쪽 위 ⌄ (유튜브 앱: 누르면 작은 플레이어)
      '#glide-vdown{all:unset;position:absolute;left:0;top:0;z-index:1;width:48px;height:48px;border-radius:24px;cursor:pointer;pointer-events:auto;-webkit-tap-highlight-color:transparent;' +
      'background:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23fff%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M6 9l6 6 6-6%27/%3E%3C/svg%3E") center/26px 26px no-repeat}' +
      '#glide-vdown:active{background-color:rgba(255,255,255,.16)}#glide-vdown[hidden]{display:none}' +
      // 조작부가 숨어 있을 때 영상 맨 아래 얇은 진행 막대 (앱: 높이 약 2, 지난 부분 밝은 회색 #ccc, 남은 부분 #444)
      '#glide-pbar{position:absolute;left:0;right:0;bottom:0;height:2px;background:rgba(255,255,255,.27);pointer-events:none;z-index:1}#glide-pbar[hidden]{display:none}' +
      '#glide-pbar i{display:block;height:100%;width:0;background:rgba(255,255,255,.8)}' +
      // 명장면 지도: 진행 막대 안 점(재생 위치 동그라미 아래 층) · 점을 누르면 뜨는 댓글 말풍선
      '.glide-scn{position:absolute;left:0;right:0;top:-2px;height:3px;pointer-events:none}' +
      '.glide-scn i{position:absolute;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:#fff;box-shadow:0 0 0 1.5px rgba(0,0,0,.5)}' +
      '.glide-scn i.b{width:8px;height:8px;margin:-4px 0 0 -4px}' +
      '#glide-scnb{position:fixed;z-index:2147483647;box-sizing:border-box;max-width:min(300px,calc(100vw - 16px));padding:8px 12px 9px;border-radius:12px;background:rgba(24,24,24,.94);color:#fff;' +
      'font:400 13px/18px Roboto,system-ui,sans-serif;word-break:keep-all;overflow-wrap:anywhere;box-shadow:0 2px 12px rgba(0,0,0,.4);animation:glide-scnb .16s cubic-bezier(.2,0,0,1)}' +
      '#glide-scnb[hidden]{display:none}#glide-scnb b{font-weight:600;margin-right:6px}#glide-scnb span{color:#aaa;font-size:12px}' +
      // 닫기 ✕ (2026-12-16 사용자: 댓글을 없애는 걸 쉽게 — 바깥 탭·4.5초로도 닫히지만 눈에 보이는 버튼)
      '#glide-scnb{padding-right:40px}#glide-scnb .x{all:unset;position:absolute;top:2px;right:2px;width:36px;height:36px;border-radius:18px;cursor:pointer;-webkit-tap-highlight-color:transparent;' +
      'background:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23fff%27 stroke-width=%272.4%27 stroke-linecap=%27round%27%3E%3Cpath d=%27M7 7l10 10M17 7L7 17%27/%3E%3C/svg%3E") center/15px no-repeat;opacity:.8}' +
      '#glide-scnb .x:active{background-color:rgba(255,255,255,.16)}' +
      '#glide-scnb p{margin:2px 0 0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
      '#glide-scnb::after{content:"";position:absolute;left:var(--ax,50%);bottom:-5px;margin-left:-5px;border:5px solid transparent;border-bottom:0;border-top-color:rgba(24,24,24,.94)}' +
      '@keyframes glide-scnb{from{opacity:0;transform:translateY(4px)}}' +
      // 막대를 탭하면 유튜브가 그 자리 미리보기 그림을 조작부가 사라질 때까지 띄워 둠 → 말풍선이 떠 있는 동안만 숨김(겹쳤음)
      'html.glide-scnb yt-player-storyboard,html.glide-scnb yt-player-storyboard *{visibility:hidden!important}' +
      '.glide-wp{position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(255,255,255,.35);overflow:hidden;pointer-events:none;z-index:2}.glide-wp i{display:block;height:100%;background:#f03}\n';
    // 댓글 칸: 두 번째 슬라이드(설명 글)가 두 줄이라 첫 칸이 한 줄이어도 칸이 40 높이로 잡혀 앱보다 12 컸음 → 슬라이드 글은 한 줄, 아래 여백 16.
    // 칸 아래 구분선은 앱에 없음
    css += 'yt-video-metadata-carousel-view-model yt-text-carousel-item-view-model .ytAttributedStringHost{display:-webkit-box!important;-webkit-line-clamp:1!important;-webkit-box-orient:vertical!important;overflow:hidden!important}' +
      'yt-video-metadata-carousel-view-model{padding-bottom:16px!important}' +
      'ytm-single-column-watch-next-results-renderer ytm-item-section-renderer.scwnr-content{border-bottom:0!important}\n';
    // 전체화면 제목 줄 (1.8.9): 유튜브 앱처럼 조작부가 보일 때 왼쪽 위에 ⌄ · 제목(굵게 18) · 채널 이름(회색 12). 아래 '전체화면 제목 줄' 참고
    css += '#glide-fstitle{display:flex;align-items:center;gap:4px;padding:9px 0 0 4px;max-width:100%;box-sizing:border-box;pointer-events:none}#glide-fstitle[hidden]{display:none}' +
      '#glide-fstitle.gf-abs{position:absolute;left:0;top:0;right:176px;max-width:none;z-index:1}' +
      // 세로 전체화면(가운데 영상)은 유튜브 앱처럼 ⌄ 는 위 줄, 제목(크게)·채널은 그 아래 줄 전체 폭 (2026-12-02 비교: 위 줄에 끼어 '답답해서 …'로 잘렸음)
      '.glide-fsi{display:block;width:24px;height:24px;background-color:currentColor}' +
      // 버튼 다섯 개 + 썸네일이 좁은 화면(320)에 들어가게: 버튼은 남은 폭에 고르게, 썸네일은 오른쪽 끝 (앱과 같은 배치)
      'player-fullscreen-controls .fullscreen-action-menu{display:flex!important;align-items:center;box-sizing:border-box;max-width:100%}' +
      'player-fullscreen-controls .action-menu-engagement-buttons-wrapper{flex:1 1 auto!important;min-width:0;display:flex!important;justify-content:space-between;width:auto!important}' +
      'player-fullscreen-controls .action-menu-engagement-buttons-wrapper>*{margin:0!important}' +
      'player-fullscreen-controls .quick-actions-wrapper{flex:none!important;margin-left:12px!important}' +
      '@media (orientation:portrait){player-fullscreen-controls .glide-fs-shareW,#glide-fs-ask{display:none!important}}' +
      // 가로: 버튼을 왼쪽에 모아 사이 8 (앱과 같음, 넓게 벌어졌었음)
      '@media (orientation:landscape){player-fullscreen-controls .action-menu-engagement-buttons-wrapper{justify-content:flex-start!important;gap:8px}}' +
      '.glide-fsi.ask{-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27%3E%3Cpath d=%27M12 2.5l2.3 6.6 6.7 2.4-6.7 2.4L12 20.5l-2.3-6.6L3 11.5l6.7-2.4z%27/%3E%3C/svg%3E") center/24px no-repeat}' +
      '.glide-fsi.cm{-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%271.7%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M4 5h16v11H9l-5 4z%27/%3E%3Cpath d=%27M8 9.5h8M8 12.5h5%27/%3E%3C/svg%3E") center/24px no-repeat}' +
      // '공유'·Glide 항목(영상 ⋯ 메뉴)을 넣은 메뉴는 창 높이를 내용에 맞춤 (웹이 넣기 전 높이로 고정해 '신고'가 화면 밖이었음,
      //  Glide 4항목은 앞 2개만 보였음). 가로 화면처럼 낮으면 창 안에서 굴림
      '.ytSpecBottomSheetLayoutHost:has(#glide-fs-share,.glide-vm){top:auto!important;height:auto!important;max-height:calc(100vh - 24px)!important;overflow-y:auto!important}' +
      '.ytSpecBottomSheetLayoutHost:has(#glide-fs-share,.glide-vm) *{max-height:none!important}' +
      '.glide-fsi.share{-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%271.7%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M14 5l6 6-6 6v-3.5c-4.5 0-7.5 1.4-10 4.5.8-5 3.5-9 10-10z%27/%3E%3C/svg%3E") center/24px no-repeat}' +
      '.glide-fsi.more{-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27%3E%3Ccircle cx=%275%27 cy=%2712%27 r=%271.8%27/%3E%3Ccircle cx=%2712%27 cy=%2712%27 r=%271.8%27/%3E%3Ccircle cx=%2719%27 cy=%2712%27 r=%271.8%27/%3E%3C/svg%3E") center/24px no-repeat}' +
      // 세로 전체화면 위 버튼 줄: 유튜브 앱은 화면 위에서 약 16 아래 (Glide 는 맨 위에 붙어 있었음)
      '@media (orientation:portrait){html.glide-full #player-control-overlay .player-controls-top,html.glide-full #glide-fstitle{margin-top:16px!important}}' +
'@media (orientation:portrait){html.glide-full #glide-fstitle{position:fixed!important;left:0!important;top:env(safe-area-inset-top,0px)!important;padding-top:2px!important;right:0!important;max-width:none!important;flex-wrap:wrap;z-index:1}html.glide-full #glide-fstitle .gf-t{flex-basis:100%;padding:12px 16px 0 12px;box-sizing:border-box}html.glide-full #glide-fstitle .gf-t b{font-size:20px!important;line-height:26px!important}}' +
      '#glide-fstitle .gf-down{all:unset;flex:none;width:44px;height:44px;border-radius:22px;cursor:pointer;pointer-events:auto;background:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23fff%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M6 9l6 6 6-6%27/%3E%3C/svg%3E") center/26px 26px no-repeat;-webkit-tap-highlight-color:transparent}#glide-fstitle .gf-down:active{background-color:rgba(255,255,255,.18)}' +
      // 조작부가 숨어 있을 때(fadein 없음)는 ⌄도 안 눌림: 조작부를 띄우려던 탭에 전체화면이 나갔음 (전수조사 반영)
      '#player-control-overlay:not(.fadein) #glide-fstitle .gf-down{pointer-events:none}' +
      // Glide 버튼 누름 표시: 누르는 순간 켜지고 떼면 0.25초에 흐리게 (유튜브 앱·유튜브 웹 버튼과 같게, 예전엔 떼는 순간 뚝 꺼짐)
      '.glide-chip,#glide-owner .gw-sub,#glide-owner .gw-bell,#glide-vdown,#glide-fstitle .gf-down{transition:box-shadow .25s cubic-bezier(.2,0,0,1),background-color .25s cubic-bezier(.2,0,0,1)}' +
      '.glide-chip:active,#glide-owner .gw-sub:active,#glide-owner .gw-bell:active,#glide-vdown:active,#glide-fstitle .gf-down:active{transition:none}' +
      '#glide-fstitle .gf-t{min-width:0;flex:1;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.35)}' +
      '#glide-fstitle b{display:block;font:600 18px/1.3 Roboto,"Noto Sans KR",sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-fstitle span{display:block;margin-top:1px;font:400 12px/1.4 Roboto,"Noto Sans KR",sans-serif;opacity:.72;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n';
    // 전체화면 '동영상 더보기' 창이 열리면 유튜브가 자기 제목(…FullscreenControlsVideoTitle)을 위에 그림 → Glide 제목 줄과 겹쳐 두 줄이 포개졌음.
    // 밝기·회전 버튼과 자막도 추천 줄 위에 떠 있었음 (폴드2 실기, 2026-11-25). 유튜브 앱은 창이 열리면 추천 줄과 제목만 보임
    css += 'html:has(.fullscreen-controls.expanded) #glide-fstitle,html:has(.fullscreen-controls.expanded) #glide-bright-btn,html:has(.fullscreen-controls.expanded) #glide-bright-bar,html:has(.fullscreen-controls.expanded) #glide-rot-btn,html:has(.fullscreen-controls.expanded) .ytp-caption-window-container{visibility:hidden!important}\n';
    // visibility:hidden 은 유튜브가 안쪽 요소마다 visibility:visible 을 줘서 안 먹었음(멈춘 채 작은 플레이어면 조작부가 늘 보였음, 2026-12-02 폰) → 투명 + 터치 막음
    css += 'html.glide-mini #player-control-container,html.glide-vdown-hide #player-control-container{visibility:hidden!important;opacity:0!important;pointer-events:none!important}' + String.fromCharCode(10);
    // 길게 눌러 2배속 동안: 유튜브 앱은 '2배 ▶▶'만 보임. 모바일 웹은 진행 막대·동그라미까지 띄웠음 (폴드2 실기 비교, 2026-11-25)
    css += 'html[data-glide-hold] yt-progress-bar.watch-page-progress-bar{opacity:0!important}' + String.fromCharCode(10);
    // 댓글 '답글 더보기': 유튜브 앱은 그 줄 전체(화면 폭, 높이 48dp)가 눌림. 모바일 웹은 글자 버튼(104×32)만 눌렸음 (폴드2 비교, 2026-11-25).
    // 버튼 자체 배치는 그대로 두고 투명한 ::after 로 누르는 범위만 줄 전체로 넓힘
    css += 'ytm-engagement-panel ytm-comment-replies-renderer ytm-continuation-item-renderer button{position:relative!important;overflow:visible!important}' +
      'ytm-engagement-panel ytm-comment-replies-renderer ytm-continuation-item-renderer button::after{content:"";position:absolute;top:-8px;bottom:-8px;left:-64px;right:-400px}' +
      'ytm-engagement-panel ytm-comment-thread-renderer{overflow-x:clip!important}' + String.fromCharCode(10);
    // 내 페이지 '재생목록 · 모두 보기': 유튜브 웹이 버튼 오른쪽 여백을 4px만 둬 화면 끝에 붙어 보였음 → 제목(왼쪽 12)과 같게 (2026-12-18 폴드5 펼침)
    css += '.horizontal-card-list-top-container>.horizontal-card-list-button{margin-right:12px!important}' + String.fromCharCode(10);
    // 영상 웹뷰의 영상 화면: 유튜브 앱처럼 영상 위 상단 바 없이 맨 위부터 (Glide 버튼은 영상 아래 버튼 줄에). ytm-app이 상단 바 높이만큼 padding-top을 둠
    // 상단 바 배경 칸(ytm-app 바로 아래 고정, 영상 화면에서 어두운색)도 숨김: 넓은 가로 화면에서 추천 칸 뒤로 검은 띠가 비쳤음 (2026-12-18 폴드5 밝은 테마)
    css += 'html.glide-notop ytm-mobile-topbar-renderer,html.glide-notop .mobile-topbar-header-background{display:none!important}html.glide-notop ytm-app{padding-top:0!important}html.glide-notop #player-container-id{top:0!important}\n';
    // 상단 바를 숨기면 유튜브가 '상단 바(48) + 영상' 아래에 두는 것들이 48px 떠 있음 (실기 2026-11-20, 유튜브 앱과 비교)
    //  - 댓글·설명 창: 영상 바로 아래부터 (유튜브 앱과 같음). 유튜브 규칙 top:calc(48px + 56.25vw)에서 48만 뺌. 세로 화면만
    //  - 추천 목록 필터 줄(모두·추천·최근 업로드…): 유튜브 웹은 목록까지 내리면 영상 아래에 고정해 목록을 가림.
    //    유튜브 앱은 고정된 줄 없이 목록이 영상 바로 아래로 올라옴 → 고정하지 않고 목록 맨 앞에 두어 함께 스크롤 (필터 기능은 남김)
    css += '@media (orientation:portrait){html.glide-notop ytm-engagement-panel{top:56.25vw!important}}' +
      'html.glide-notop ytm-related-chip-cloud-renderer{position:relative!important;top:auto!important;transform:none!important;height:auto!important;' +
      'opacity:1!important;pointer-events:auto!important;display:block!important;transition:none!important;z-index:auto!important}\n';
    // 넓은 가로 화면(펼친 폴드·태블릿, 폭 931px 이상): 유튜브 웹은 오른쪽 칸(추천 목록·댓글·설명 창·재생목록)을 256px 로 고정해
    // 댓글이 한 줄에 열몇 자뿐이었음 (2026-12-01 사용자 "댓글창이 너무 좁아"). 오른쪽 칸 전체를 화면의 40%(320~500px)로 넓히고
    // 영상 칸(ytm-watch margin-right)도 같이 줄임. 상단 바를 숨긴 영상 화면이면 칸 위 48px 빈 띠도 없앰
    var RW = 'min(500px,max(320px,40vw))';
    // 유튜브가 시험 중인 태블릿 나눔 화면(html …metadata-split-view, 오른쪽 336px 고정 칸)에는 걸지 않음 — 그 배치를 몰라 영상·칸이 겹쳤음 (2026-12-17 폴드 조사, 클래스를 붙여 흉내)
    css += '@media (min-width:931px) and (orientation:landscape){' +
      'html:not([class*=metadata-split-view]) ytm-watch{margin-right:' + RW + '!important}' +
      // 영상 칸(고정 위치, 유튜브 right:256px). 전체화면·앱 전체화면·PIP 에서는 유튜브·Glide 규칙 그대로
      'html:not([class*=metadata-split-view]):not(.glide-full):not(.glide-pip):not(:has(:fullscreen)) body:not(.page-shorts):not([faux-fullscreen=true]) .player-container{right:' + RW + '!important}' +
      'html:not([class*=metadata-split-view]) ytm-single-column-watch-next-results-renderer .related-items-container,html:not([class*=metadata-split-view]) ytm-single-column-watch-next-results-renderer>ytm-playlist,' +
      'html:not([class*=metadata-split-view]) ytm-single-column-watch-next-results-renderer .playlist-content,html:not([class*=metadata-split-view]) .playlist-entrypoint-background-protection,html:not([class*=metadata-split-view]) ytm-playlist-panel-entry-point,' +
      'html:not([class*=metadata-split-view]) ytm-engagement-panel:not(.is-shorts-style):not(.ignore-landscape-max-width){width:' + RW + '!important}' +
      'html:not([class*=metadata-split-view]).glide-notop ytm-single-column-watch-next-results-renderer .related-items-container,html:not([class*=metadata-split-view]).glide-notop ytm-single-column-watch-next-results-renderer>ytm-playlist,' +
      'html:not([class*=metadata-split-view]).glide-notop ytm-engagement-panel:not(.is-shorts-style):not(.force-fullscreen){top:0!important}' +
      'html:not([class*=metadata-split-view]).glide-notop ytm-single-column-watch-next-results-renderer .related-items-container{bottom:0!important;height:auto!important}}\n';
    // 댓글 창 안쪽: 유튜브 앱처럼 촘촘하게 (2026-11-20 같은 폰 비교). 프로필 사진 24px·글 칸 48px부터, '자세히 알아보기'는 작은 한 줄,
    // 댓글 입력칸은 아래에 붙은 막대(누르면 키보드 바로 위에 입력창 — 실기 확인). 막대 배경은 창 배경을 물려받음(밝게·어둡게 모두)
    // 주의: 댓글 본문도 <button>(YtmCommentRendererContent)이라 답글 칸의 button 전체를 건드리면 답글이 찌그러짐 → '답글 더보기' 버튼만
    var CP = 'html.glide-notop ytm-engagement-panel ';
    css += CP + 'ytm-comment-thread-renderer{padding:12px 12px 6px!important}' +
      CP + '.YtmCommentRendererIconContainer{width:24px!important;min-width:24px!important;flex:none!important}' +
      CP + '.YtmCommentRendererIconContainer ytm-profile-icon,' + CP + '.YtmCommentRendererIconContainer img{width:24px!important;height:24px!important}' +
      CP + '.YtmCommentRendererContent{padding:0 0 0 12px!important}' +
      CP + '.YtmCommentRendererExpand{padding:0!important}' +
      CP + '.YtmCommentRendererExpand button{height:22px!important;min-height:0!important;padding:0!important;margin:0!important}' +
      CP + '.YtmCommentRendererExpand .ytAttributedStringHost{line-height:22px!important;font-size:13px!important;opacity:.65}' +
      CP + '.YtmCommentRendererDetails{margin-top:0!important}' +
      CP + 'ytm-comment-replies-renderer{margin:2px 0 0 36px!important}' +
      CP + 'ytm-comment-replies-renderer ytm-continuation-item-renderer button{height:32px!important}' +
      CP + '.engagement-panel-content-wrapper,' + CP + 'ytm-section-list-renderer,' + CP + 'lazy-list,' + CP + 'ytm-item-section-renderer,' + CP + 'ytm-comments-header-renderer{background-color:inherit}' +
      CP + 'ytm-comments-header-renderer{position:fixed!important;left:0;right:0;bottom:0;z-index:5;box-shadow:0 -1px 0 rgba(128,128,128,.25)}' +
      // 좁은 가로(폭 930 이하, 폴드2 펼친 가로 약 841): 유튜브는 창을 문서와 함께 굴려 창 칸이 목록 길이만큼 길어짐 → 고정 막대가 목록 맨 끝에 붙었음.
      //  그 배치에선 유튜브 웹처럼 목록 위에 두고, 상단 바를 숨긴 만큼(48) 창을 올려 영상과 창 사이 빈 띠를 없앰 (2026-12-17 폴드 조사)
      '@media (orientation:landscape) and (max-width:930px){' + CP + 'ytm-comments-header-renderer{position:static!important;box-shadow:none}' +
      'html.glide-notop ytm-engagement-panel:not(.is-shorts-style):not(.force-fullscreen){margin-top:-48px!important}}' +
      CP + 'ytm-comments-header-renderer ytm-comment-simplebox-renderer{padding:8px 12px!important}' +
      CP + '.YtmCommentSimpleboxRendererIcon{display:none!important}' +
      CP + '.YtmCommentSimpleboxRendererInput{margin:0!important;flex:1!important}' +
      CP + '.YtmCommentSimpleboxRendererPlaceholder{padding:0!important;border:0!important}' +
      CP + '.YtmCommentSimpleboxRendererReply{height:40px!important;border-radius:20px!important;background:rgba(128,128,128,.14)!important;padding:0 16px!important}' +
      CP + '.engagement-panel-content-wrapper{padding-bottom:60px!important}' +
      // 댓글 정렬 칩 (유튜브 앱: 선택된 칩은 진한 바탕, 모서리 8px)
      '#glide-csort,.gcs{display:flex;gap:8px;padding:10px 16px 10px;flex:none}' +
      'ytm-engagement-panel[data-glide-clone] *{pointer-events:none!important}ytm-engagement-panel[data-glide-clone] ytm-comment-thread-renderer{opacity:.4;transition:opacity .12s}' +
      'html.glide-cmauto bottom-sheet-container,html.glide-cmauto ytw-scrim{opacity:0!important;pointer-events:none!important;transition:none!important}' +
      '#glide-csort button,.gcs button{all:unset;box-sizing:border-box;pointer-events:auto;height:30px;padding:0 14px;border-radius:15px;font:600 13px/30px Roboto,"Noto Sans KR",sans-serif;' +
      'background:rgba(128,128,128,.14);color:inherit;cursor:pointer}' +
      '#glide-csort button[aria-pressed=true],.gcs button[aria-pressed=true]{background:#0f0f0f;color:#fff}#glide-csort.d button[aria-pressed=true],.gcs.d button[aria-pressed=true]{background:#f1f1f1;color:#0f0f0f}\n';
    // 영상 제목: 유튜브 앱처럼 2줄까지 (제목 칸은 이미 2줄 제한인데 안쪽 글자가 줄바꿈 금지라 1줄로 잘렸음)
    // 다음에 재생 (1.8.6): 메뉴 항목 아이콘 · 영상 화면 '다음에 재생 N개' 줄 · 목록 창
    var QI = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 6h11M3 11h11M3 16h7'/%3E%3Cpath d='M15 13.5v7l5.5-3.5z' fill='%23000'/%3E%3C/svg%3E", QF = 'Roboto,"Noto Sans KR",sans-serif';
    css += '.glide-qi{display:block;width:24px;height:24px;background-color:currentColor;-webkit-mask:url("' + QI + '") center/24px 24px no-repeat}' +
      '.glide-vmi{display:block;width:24px;height:24px;background-color:currentColor;-webkit-mask:center/24px 24px no-repeat}' +
      ['loop', 'sleep', 'script', 'peak'].map(function (k) { return '.glide-vmi.' + k + '{-webkit-mask-image:url("' + vmIcon(k) + '")}'; }).join('') +
      // 전체화면에서 Glide 아래 창이 떠 있으면 밝기·회전 버튼(z 최고)이 창 위로 보였음 → 그동안 숨김
      'html:has(#glide-subsheet) #glide-bright-btn,html:has(#glide-subsheet) #glide-bright-bar,html:has(#glide-subsheet) #glide-rot-btn{visibility:hidden!important}' +
      '#glide-subsheet i.chk{-webkit-mask:url("' + vmIcon('chk') + '") center/24px no-repeat}#glide-subsheet i.nochk{visibility:hidden}#glide-subsheet i.no{display:none}' +
      '#glide-queue{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:10px;width:calc(100% - 24px);margin:4px 12px 2px;padding:10px 12px 10px 14px;border-radius:12px;background:rgba(128,128,128,.12);color:inherit;font:400 13px/1.3 ' + QF + ';cursor:pointer;pointer-events:auto;-webkit-tap-highlight-color:transparent}' +
      '#glide-queue i{flex:none;width:22px;height:22px;background-color:currentColor;-webkit-mask:url("' + QI + '") center/22px 22px no-repeat}' +
      '#glide-queue b{flex:none;font:600 14px/1.3 ' + QF + '}#glide-queue span{flex:1;min-width:0;opacity:.65;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#glide-queue::after{content:"›";font-size:20px;line-height:1;opacity:.55}#glide-queue:active{opacity:.6}' +
      '#glide-qscrim{position:fixed;inset:0;z-index:2147483640;background:rgba(0,0,0,.45);animation:gqfade .13s ease-out}' +
      '#glide-subsheet{position:fixed;left:8px;right:8px;bottom:8px;max-height:calc(100vh - 16px);overflow-y:auto;overscroll-behavior:contain;z-index:2147483641;border-radius:16px;background:#fff;color:#0f0f0f;padding:4px 0 8px;font:400 14px/1.35 ' + QF + ';box-shadow:0 -6px 24px rgba(0,0,0,.2);animation:gqup .13s cubic-bezier(.2,0,0,1)}' +
      '#glide-subsheet.d{background:#212121;color:#f1f1f1}#glide-subsheet .qg{width:40px;height:4px;border-radius:2px;margin:6px auto 10px;background:rgba(128,128,128,.4)}' +
      '#glide-subsheet h3{margin:0;padding:4px 16px 8px;font:600 16px/1.3 ' + QF + '}' +
      '#glide-subsheet .sr{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:16px;width:100%;min-height:48px;padding:8px 16px;cursor:pointer;-webkit-tap-highlight-color:transparent}#glide-subsheet .sr:active{background:rgba(128,128,128,.16)}' +
      '#glide-subsheet .sr span{display:flex;flex-direction:column;min-width:0}#glide-subsheet .sr b{font-weight:400;font-size:15px}#glide-subsheet .sr small{font-size:12px;opacity:.6}' +
      '#glide-subsheet .sr i{flex:none;width:24px;height:24px;background-color:currentColor}' +
      'button[data-glide-subbed] .ytSpecButtonShapeNextButtonTextContent{display:inline-flex!important;align-items:center;gap:8px}' +
      'button[data-glide-subbed] .ytSpecButtonShapeNextButtonTextContent::before,button[data-glide-subbed] .ytSpecButtonShapeNextButtonTextContent::after{content:"";flex:none;background-color:currentColor}' +
      'button[data-glide-subbed] .ytSpecButtonShapeNextButtonTextContent::before{width:22px;height:22px;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%271.7%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z%27/%3E%3Cpath d=%27M10 20.5a2 2 0 0 0 4 0%27/%3E%3C/svg%3E") center/22px no-repeat}' +
      'button[data-glide-subbed] .ytSpecButtonShapeNextButtonTextContent::after{width:18px;height:18px;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M6 9l6 6 6-6%27/%3E%3C/svg%3E") center/18px no-repeat}' +
      '#glide-subsheet i.bell{-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%271.7%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z%27/%3E%3Cpath d=%27M10 20.5a2 2 0 0 0 4 0%27/%3E%3C/svg%3E") center/24px no-repeat}' +
      '#glide-subsheet i.bell-on{-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27%3E%3Cpath d=%27M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z%27/%3E%3Cpath d=%27M10 20.5a2 2 0 0 0 4 0%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%271.7%27/%3E%3C/svg%3E") center/24px no-repeat}' +
      '#glide-subsheet i.unsub{-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%271.7%27 stroke-linecap=%27round%27%3E%3Ccircle cx=%2710%27 cy=%278%27 r=%273.5%27/%3E%3Cpath d=%27M3.5 20c.8-3.6 3.4-5.5 6.5-5.5 1.3 0 2.5.3 3.5.9M16 16l4 4m0-4-4 4%27/%3E%3C/svg%3E") center/24px no-repeat}' +
      '#glide-qsheet{position:fixed;left:0;right:0;bottom:0;z-index:2147483641;max-height:75%;display:flex;flex-direction:column;border-radius:20px 20px 0 0;background:#fff;color:#0f0f0f;font:400 14px/1.4 ' + QF + ';box-shadow:0 -6px 24px rgba(0,0,0,.2);animation:gqup .13s cubic-bezier(.2,0,0,1)}' +
      '#glide-qsheet.d{background:#212121;color:#f1f1f1}@keyframes gqup{from{transform:translateY(100%)}}@keyframes gqfade{from{opacity:0}}' +
      // 유튜브 ⚙ 설정 창도 앱처럼 아래에서 0.13초에 올라옴 (2026-12-02 폰 녹화 비교: 앱 약 130ms, 웹은 움직임 없이 바로 나타났음). 뒤 어두운 막도 같이 나타남
      // 댓글 ⋯ 팝업 (glide-cmpop): 버튼 아래 오른쪽, 폭 200, 둥근 12, 손잡이·어두운 막 없음, 움직임 없음
      'html.glide-cmpop bottom-sheet-container .ytSpecBottomSheetLayoutHost{position:fixed!important;top:var(--gcp-top)!important;bottom:auto!important;left:auto!important;right:12px!important;width:200px!important;max-width:200px!important;border-radius:12px!important;animation:none!important;transform:none!important;box-shadow:0 4px 16px rgba(0,0,0,.4)!important;margin:0!important}' +
      'html.glide-cmpop bottom-sheet-container .ytSpecBottomSheetLayoutDragContainer,html.glide-cmpop bottom-sheet-container .ytSpecBottomSheetLayoutDragLine{display:none!important}' +
      'html.glide-cmpop bottom-sheet-container ytw-scrim,html.glide-cmpop bottom-sheet-container .ytWebScrimHost{background:transparent!important}' +
      // 목록 ⋮ 팝업 (glide-lpop): 앱처럼 화면 폭에 가깝게(양옆 16), 버튼 바로 아래, 둥근 12, 손잡이 없음, 움직임 없음, 뒤를 어둡게 하지 않음
      'html.glide-lpop bottom-sheet-container .ytSpecBottomSheetLayoutHost{position:fixed!important;top:var(--glp-top)!important;bottom:auto!important;left:16px!important;right:16px!important;width:auto!important;max-width:none!important;border-radius:12px!important;animation:none!important;transform:none!important;box-shadow:0 4px 18px rgba(0,0,0,.45)!important;margin:0!important}' +
      // 웹은 아래 창 자리 기준으로 내용 높이를 줄여(max-height 144 등) 항목이 2~3개만 보였음 → 팝업에서는 화면 안에서 다 보이게
      'html.glide-lpop bottom-sheet-container .ytSpecBottomSheetLayoutContentWrapper,html.glide-cmpop bottom-sheet-container .ytSpecBottomSheetLayoutContentWrapper{max-height:calc(100vh - 24px)!important;overflow-y:auto!important}' +
      'html.glide-lpop bottom-sheet-container .ytSpecBottomSheetLayoutDragContainer,html.glide-lpop bottom-sheet-container .ytSpecBottomSheetLayoutDragLine{display:none!important}' +
      'html.glide-lpop bottom-sheet-container ytw-scrim,html.glide-lpop bottom-sheet-container .ytWebScrimHost{background:transparent!important}' +
      '.ytSpecBottomSheetLayoutHost:has(player-settings-menu){animation:gqup .13s cubic-bezier(.2,0,0,1)}bottom-sheet-container:has(player-settings-menu) ytw-scrim,bottom-sheet-layout:has(player-settings-menu)~ytw-scrim{animation:gqfade .13s ease-out}' +
      '#glide-qsheet .qg{width:36px;height:4px;margin:8px auto 0;border-radius:2px;background:rgba(128,128,128,.45)}' +
      '#glide-qsheet .qh{display:flex;flex-wrap:wrap;align-items:center;padding:8px 6px 6px 20px}#glide-qsheet .qh h3{flex:1;margin:0;font:700 18px/1.3 ' + QF + '}' +
      '#glide-qsheet .qh span{order:3;flex-basis:100%;margin:0 0 4px;font-size:12px;opacity:.6}' +
      '#glide-qsheet .qz,#glide-qsheet .qx{all:unset;flex:none;width:40px;height:40px;border-radius:20px;text-align:center;line-height:40px;font-size:16px;opacity:.6;cursor:pointer}' +
      '#glide-qsheet .ql{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:2px 0 6px}' +
      '#glide-qsheet .qd{flex:none;width:28px;height:44px;margin-right:-6px;display:flex;align-items:center;justify-content:center;touch-action:none}#glide-qsheet .qd i{width:20px;height:20px;background-color:currentColor;opacity:.45;-webkit-mask:url("' + DRAG_I + '") center/20px 20px no-repeat}' +
      '#glide-qsheet .qr.mv{transition:transform .18s cubic-bezier(.2,0,0,1)}#glide-qsheet .qr.drag{position:relative;z-index:2;background:rgba(128,128,128,.16);box-shadow:0 6px 18px rgba(0,0,0,.18);border-radius:10px}' +
      '#glide-qsheet .qr{display:flex;align-items:center;gap:12px;padding:8px 6px 8px 8px;cursor:pointer}#glide-qsheet .qr:active{background:rgba(128,128,128,.12)}' +
      '#glide-qsheet .qr img{flex:none;width:100px;aspect-ratio:16/9;border-radius:8px;object-fit:cover;background:rgba(128,128,128,.2)}' +
      '#glide-qsheet .qt{flex:1;min-width:0}#glide-qsheet .qt b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font:500 14px/1.35 ' + QF + '}' +
      '#glide-qsheet .qt span{display:block;margin-top:2px;font-size:12px;opacity:.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-qsheet .qf{padding:8px 16px 14px;box-shadow:0 -1px 0 rgba(128,128,128,.16)}' +
      '#glide-qsheet .qc{all:unset;display:block;box-sizing:border-box;width:100%;padding:12px;border-radius:22px;text-align:center;font:500 15px/1.2 ' + QF + ';color:#cc0000;background:rgba(255,78,69,.1);cursor:pointer}#glide-qsheet.d .qc{color:#ff6b62}\n';
    // 음악 '다음 곡' 창 (#glide-qsheet.m): 재생 화면 색, 정사각 표지, 오른쪽 ≡, 밀어 빼기 바탕
    css += '#glide-qsheet.m{background:var(--mpc,#1b1b22);color:#fff;max-height:82%}' +
      '#glide-qsheet.m .qh{flex-wrap:nowrap;padding:6px 6px 2px 20px}#glide-qsheet.m .qh h3{font-size:19px}' +
      '#glide-qsheet.m .qi{all:unset;position:relative;flex:none;width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:22px;cursor:pointer}' +
      '#glide-qsheet.m .qi i{width:22px;height:22px;background-color:currentColor;opacity:.55;-webkit-mask:center/22px 22px no-repeat}#glide-qsheet.m .qi.on i{opacity:1;background-color:#DDF46A}' +
      '#glide-qsheet.m .qi .one{position:absolute;top:9px;right:8px;font:800 9px/1 sans-serif;color:#DDF46A}' +
      '#glide-qsheet.m .qs{padding:14px 20px 4px;font:600 13px/1.3 ' + QF + ';opacity:.6}' +
      '#glide-qsheet.m .qw{position:relative;overflow:hidden}#glide-qsheet.m .qw em{position:absolute;inset:0;display:none;align-items:center;justify-content:flex-end;padding-right:22px;background:#c62828;font:600 14px/1 ' + QF + ';font-style:normal}#glide-qsheet.m .qw.sw em{display:flex}' +
      '#glide-qsheet.m .qr{position:relative;gap:14px;padding:7px 4px 7px 20px;background:var(--mpc,#1b1b22);touch-action:pan-y}#glide-qsheet.m .qr:active{background:var(--mpc2,#26262e)}' +
      '#glide-qsheet.m .qr img{width:48px;height:48px;aspect-ratio:1;border-radius:6px}' +
      '#glide-qsheet.m .qt b{-webkit-line-clamp:1;font:500 15px/1.35 ' + QF + '}#glide-qsheet.m .qt span{font-size:13px}' +
      '#glide-qsheet.m .qd{width:48px;margin:0}#glide-qsheet.m .qw.mv{transition:transform .18s cubic-bezier(.2,0,0,1)}#glide-qsheet.m .qw.drag{z-index:2;box-shadow:0 6px 18px rgba(0,0,0,.4)}#glide-qsheet.m .qw.drag .qr{background:var(--mpc2,#2c2c35)}' +
      '#glide-qsheet.m .qr.now{padding-right:16px;cursor:default}#glide-qsheet.m .qr.now b{color:#DDF46A}' +
      '#glide-qsheet.m .eq{flex:none;display:flex;align-items:flex-end;gap:2px;width:16px;height:14px}#glide-qsheet.m .eq u{flex:1;height:30%;background:#DDF46A;border-radius:1px}' +
      '#glide-qsheet.m .pl .eq u{animation:gqeq .9s ease-in-out infinite alternate}#glide-qsheet.m .pl .eq u:nth-child(2){animation-delay:-.3s}#glide-qsheet.m .pl .eq u:nth-child(3){animation-delay:-.6s}' +
      '@keyframes gqeq{from{height:25%}to{height:100%}}@media (prefers-reduced-motion:reduce){#glide-qsheet.m .eq u{animation:none!important}}' +
      '#glide-qsheet.m .qe{margin:0;padding:10px 20px;font-size:14px;opacity:.55}' +
      '#glide-qsheet.m .qn{margin:0;padding:12px 20px 8px;font-size:12px;opacity:.5}' +
      '#glide-qsheet.m .qf{padding:4px 16px 12px;box-shadow:none}#glide-qsheet.m .qc{all:unset;display:block;margin:0 auto;padding:10px 18px;border-radius:20px;font:500 14px/1.2 ' + QF + ';color:#fff;opacity:.7;background:rgba(255,255,255,.08);cursor:pointer}';
    // 다 본 영상 숨기기 (1.8.6, 설정 hideWatched): 썸네일 아래 빨간 진행 막대가 90% 넘은 항목을 홈·구독·영상 아래 추천 목록에서 숨김.
    // 진행 막대는 aria-valuetext가 '95%'처럼 퍼센트 (실기 확인: yt-lockup-view-model 안 yt-progress-bar, '5%').
    // 예전 배치(ytm-thumbnail-overlay-resume-playback-renderer)는 막대 너비로. 검색·채널·기록 화면은 그대로(html.glide-hw는 updateHideWatched가 붙임)
    // **미리보기 플레이어 막대는 뺌** (1.9.2, 사용자 제보 '홈 영상들이 계속 깜빡임'): 유튜브는 홈 맨 위 영상에 소리 없는 미리보기 플레이어를
    // 항목 안(#video-preview-portal > ytm-video-preview > yt-inline-player-controls > yt-progress-bar, role=slider)에 붙이는데, 그 막대도 같은 태그·퍼센트라
    // 라이브 미리보기('100%')가 '다 본 영상'으로 잡혀 항목이 숨었다 나타나기를 0.7초마다 되풀이했음 (폰 CDP 기록: none:bar=100%:video ↔ inline-block)
    var HWP = [];
    // 다 본 영상 막대도 yt-progress-bar·role=slider 라 태그·역할로는 못 가름 → 미리보기 플레이어 칸 안인지로만
    var HW_NOT = ':not(#video-preview-portal *, ytm-video-preview *, yt-inline-player-controls *, #movie_player *, ytm-inline-playback-renderer *)';
    // 90~99%·100% 를 조건 두 개로 (예전엔 11개 → 항목마다 안쪽 요소 전부를 22가지로 검사해, 위 탭 강조색 규칙과 합쳐 전체화면 전환 때
    // 스타일 계산이 약 15% 더 걸렸음, 2026-12-01 폰 측정). '9%'·'9.5%' 는 안 걸리게
    HWP.push('[aria-valuetext^="9"][aria-valuetext$="%"]:not([aria-valuetext="9%"]):not([aria-valuetext^="9."])' + HW_NOT, '[aria-valuetext="100%"]' + HW_NOT);
    for (var hw = 90; hw <= 100; hw++) HWP.push('.thumbnail-overlay-resume-playback-progress[style*="width: ' + hw + '"]' + HW_NOT);
    css += 'html.glide-hw :is(ytm-rich-item-renderer,ytm-video-with-context-renderer,ytm-compact-video-renderer,ytm-media-item,yt-lockup-view-model):has(:is(' + HWP.join(',') + ')){display:none!important}\n';
    css += 'h2.ytVideoMetadataViewModelTitle .ytAttributedStringHost{white-space:normal!important;line-height:inherit!important}' +
      // 유튜브가 제목 칸 높이를 45px로 고정해 둘째 줄 아래가 잘렸음(줄 높이 26px × 2 = 52px, 실기 확인) → 줄 높이를 유튜브 앱처럼 줄이고 높이는 2줄만큼
      'html h2.ytVideoMetadataViewModelTitle{max-height:none!important;height:auto!important;line-height:1.3!important;display:-webkit-box!important;-webkit-box-orient:vertical!important;-webkit-line-clamp:2!important;overflow:hidden!important}\n';
    // 두 번 탭 이동 표시: 유튜브 앱과 같게 '+10 ›' / '‹ -10'만 (2026-11-20 같은 폰 비교: 숫자는 영상 1/4·3/4 지점, 화살표는 바깥 끝, 배경 원 없음)
    css += '#glide-dt{position:fixed;z-index:2147483647;pointer-events:none;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.5)}#glide-dt[hidden]{display:none}' +
      '#glide-dt i,#glide-dt b{position:absolute;top:50%;transform:translate(-50%,-50%);font-style:normal;font:500 19px/1 Roboto,system-ui,sans-serif}' +
      '#glide-dt i{font-size:30px;font-weight:300}#glide-dt.r b{left:75%}#glide-dt.r i{left:91%}#glide-dt.l b{left:25%}#glide-dt.l i{left:9%}' +
      'html.glide-dt-on #player-control-overlay{opacity:0!important;transition:none!important}\n';
    css += A.pipCss.join('\n') + '\n' + A.fullCss.join('\n') + '\n' + A.zoomCss.join('\n');
    // 유튜브 앱처럼 목록 구분선·간격 (설정 '유튜브 앱처럼 구분선', 기본 켜짐)
    var st = G.settings();
    // 앱 화면 다듬기(항상): 모바일 웹 특유의 어색함을 앱처럼 (예: 추천 썸네일 칸이 16:9보다 길어 좌우가 잘리던 것)
    if (st.enabled) css += '\n' + A.appCss.join('\n');
    if (st.enabled && st.appStyle !== false) css += '\n' + A.polishCss.join('\n');
    style.textContent = css;
    mountStyle();
  }
  // 문서 시작 시점에는 <head>가 없어 <html>에 붙이는데, 파서가 지울 수 있어 문서 준비 때 다시 붙임
  function mountStyle() {
    var parent = document.head || document.documentElement;
    if (parent && style.parentNode !== parent) parent.appendChild(style);
  }
  updateStyle();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountStyle, { once: true });

  // ===========================================================================
  // 상단 바 Glide 버튼
  //   모바일 유튜브 상단 바는 상황마다 구조가 달라서(검색 버튼 / 펼친 검색창 / 검색 결과) 기준 후보를 순서대로 찾음
  // ===========================================================================
  var injected = false, placedRank = Infinity;
  function inject(anchor, rank) {
    if (!anchor) return;
    var existing = document.getElementById(BTN);
    if (existing && existing.isConnected) {
      if (rank < placedRank) { place(existing, anchor); placedRank = rank; }
      return;
    }
    var b = document.createElement('button');
    b.id = BTN;
    b.type = 'button';
    b.setAttribute('aria-label', 'Glide 메뉴');
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); G.send('openPanel', {}); }, true);
    place(b, anchor);
    placedRank = rank;
    if (!injected) { injected = true; G.send('headerButton', { ok: true }); log('info', '상단 바에 Glide 버튼 추가 (기준 ' + rank + ')'); }
  }
  // 기준이 상단 바 자체면 맨 끝에, 버튼이면 그 앞에
  function place(b, anchor) {
    if (anchor.matches && anchor.matches('header, .mobile-topbar-header-content')) anchor.appendChild(b);
    else if (anchor.parentNode) anchor.parentNode.insertBefore(b, anchor);
  }
  function findAnchor() {
    for (var i = 0; i < A.headerAnchors.length; i++) {
      var el = null;
      try { el = document.querySelector(A.headerAnchors[i]); } catch (err) { continue; }
      if (el) { inject(el, i); return; }
    }
  }
  document.addEventListener('animationstart', function (e) { if (e.animationName === ANIM) findAnchor(); }, true);
  G.setTimeout.call(W, function () {
    // 영상 웹뷰는 상단 바를 숨기고 버튼 줄에 Glide 버튼을 넣으므로 '못 찾음'을 알리지 않음
    if (!injected && role() !== 'player') { G.send('headerButton', { ok: false }); log('warn', '상단 바를 찾지 못해 앱의 떠 있는 버튼을 씀 (filters.json android.headerAnchors 확인)'); }
  }, A.headerTimeoutMs);

  // ===========================================================================
  // 손동작
  // ===========================================================================
  var hintEl = null, hintTimer = 0;
  function hint(text, ms) {
    if (!hintEl) {
      hintEl = document.createElement('div');
      hintEl.id = 'glide-gesture-hint';
    }
    // 브라우저 전체화면에서는 전체화면 요소 안에 있어야 보임
    var parent = fullscreenEl() || document.body || document.documentElement;
    if (hintEl.parentNode !== parent) parent.appendChild(hintEl);
    hintEl.textContent = text;
    hintEl.hidden = false;
    if (hintTimer) G.clearTimeout.call(W, hintTimer);
    if (ms) hintTimer = G.setTimeout.call(W, function () { hintEl.hidden = true; }, ms);
  }
  function hideHint() { if (hintEl) hintEl.hidden = true; }
  // 손 흔들어 멈춤: 앱이 근접 센서로 재생·일시정지를 바꾼 뒤 알림
  G.onCommand('waveHint', function (a) { hint(a && a.play ? '✋ 재생' : '✋ 일시정지', 1200); });

  // ---- 전체화면 상태 ----
  // 원칙: 유튜브 자체 전체화면(브라우저 전체화면, 또는 유튜브의 '가짜 전체화면' body[faux-fullscreen])을 그대로 씀.
  //       유튜브 전체화면이 열리지 않을 때만 앱 대체 전체화면(html.glide-full: 유튜브 가짜 전체화면과 같은 배치, 조작부 그대로)
  function fullscreenEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function fauxFull() { return !!(document.body && document.body.getAttribute('faux-fullscreen') === 'true'); }
  function appFull() { return document.documentElement.classList.contains('glide-full'); }
  function inFull() { return !!fullscreenEl() || fauxFull() || appFull(); }
  function mainPlayer() { return document.getElementById('movie_player') || document.querySelector('.html5-video-player'); }
  // 플레이어 영역: 모바일 유튜브는 조작부(#player-control-container)가 #movie_player 바깥, 같은 상자 안에 있음
  function playerArea() { return document.getElementById('player-container-id') || mainPlayer(); }
  // 손동작·앱 전체화면은 모바일 유튜브 영상 화면에서만 (유튜브 뮤직·쇼츠는 각자의 조작을 그대로)
  function onYT() { return location.hostname === 'm.youtube.com'; }
  function onWatch() { return onYT() && location.pathname === '/watch'; }
  function videoIsPortrait() {
    var v = (mainPlayer() || document).querySelector('video');
    return !!(v && v.videoWidth && v.videoHeight > v.videoWidth);
  }
  function ytFullButton() {
    for (var i = 0; i < A.fullscreenButtons.length; i++) {
      var b = null;
      try { b = document.querySelector(A.fullscreenButtons[i]); } catch (e) { continue; }
      if (b) return b;
    }
    return null;
  }
  function resized() { try { W.dispatchEvent(new Event('resize')); } catch (e) { /* ignore */ } }
  // ---- 전체화면을 오가도 보던 자리 그대로 (2026-12-01 폰 측정, 사용자: "전체모드·일반모드 바꿀 때 버벅일 때가 있어") ----
  // 전체화면 동안 화면 폭이 바뀌면(가로) 아래 추천 목록의 배치가 달라져 브라우저가 스크롤 위치를 옮김 → 나오면 전혀 다른 영상들이 보였음
  // (폴드2: 밀어서 전체화면 17412 → 21595 · 24844, 유튜브 전체화면 버튼 21595 → 12327, 그 사이 목록을 더 불러오기도 함).
  // 전체화면이 아닐 때의 위치를 폭·영상과 함께 기억했다가, 전체화면에서 나와 같은 폭이 되면 1.5초 동안 그 자리로 (손가락이 닿으면 그만)
  var FSP = { y: 0, w: 0, vid: '', wAt: 0, was: false, until: 0, lock: 0, rzAt: 0, exitAt: 0 };
  function fspVid() { return new URLSearchParams(location.search).get('v') || ''; }
  function fspNote() {
    if (!onWatch()) { FSP.was = false; FSP.until = 0; document.documentElement.classList.remove('glide-fsh'); return; }
    var now = Date.now();
    if (inFull()) {
      if (!FSP.was) { FSP.was = true; FSP.until = 0; }
      return;
    }
    if (FSP.was) {
      FSP.was = false;
      FSP.until = now + 1500;
      FSP.exitAt = now;
      [60, 200, 400, 700, 1000, 1400].forEach(function (ms) { G.setTimeout.call(W, fspNote, ms); });
      G.setTimeout.call(W, fspRelease, 1600);
    }
    if (now < FSP.until) {
      if (innerWidth === FSP.w && fspVid() === FSP.vid && Math.abs(W.scrollY - FSP.y) > 2) {
        // 배치가 바뀐 직후(나온 지 0.35초 안, 화면 크기가 바뀐 지 0.5초 안)에 생긴 차이만 되돌림.
        // 그 밖의 스크롤은 유튜브·사용자가 옮긴 것이라 그대로 두고 그만함 (나온 직후 페이지가 스크롤한 것까지 되돌렸음 — android-page 시험)
        if (now - FSP.exitAt < 350 || now - FSP.rzAt < 500) W.scrollTo(0, FSP.y);
        else FSP.until = 0;
      }
      return;
    }
    // 전체화면 버튼을 누른 직후는 기억하지 않음: 유튜브가 전체화면을 켜기 직전에 먼저 맨 위로 올림(폰 기록: 0.035초 전) → 0을 보던 자리로 기억했었음
    if (now < FSP.lock) return;
    if (document.documentElement.classList.contains('glide-fsh')) fspRelease(); // 버튼을 눌렀는데 전체화면이 안 열렸으면 붙잡은 높이를 풂
    // 폭이 막 바뀐 동안(폰을 돌려 전체화면으로 들어가는 중 등)은 기억하지 않음
    if (FSP.w && innerWidth !== FSP.w) { if (!FSP.wAt) FSP.wAt = now; if (now - FSP.wAt < 1500) return; }
    FSP.wAt = 0; FSP.w = innerWidth; FSP.vid = fspVid(); FSP.y = W.scrollY;
  }
  // 가로 전체화면에서는 목록 칸이 짧아져(폰: 문서 높이 25240 → 14112) 스크롤 위치가 맨 아래로 밀리고, 유튜브가 끝까지 내린 줄 알고
  // 목록을 12개씩 더 불러왔음(전환 중 쓸데없는 받기·그리기). 들어가는 순간의 문서 높이를 붙잡아 둠(html.glide-fsh, 나온 뒤 풂)
  function fspHold() {
    if (!onWatch() || inFull()) return;
    var de = document.documentElement;
    FSP.w = innerWidth; FSP.vid = fspVid(); FSP.y = W.scrollY; FSP.wAt = 0; FSP.lock = Date.now() + 1200;
    de.style.setProperty('--glide-fsh', de.scrollHeight + 'px');
    de.classList.add('glide-fsh');
  }
  function fspRelease() { if (!inFull() && Date.now() >= FSP.until) document.documentElement.classList.remove('glide-fsh'); }
  document.addEventListener('click', function (e) {
    var t = e.target, btn = null;
    try { btn = t && t.closest ? t.closest(A.fullscreenButtons.join(',')) : null; } catch (err) { btn = null; }
    if (btn) fspHold();
  }, true);
  W.addEventListener('scroll', fspNote, { passive: true });
  W.addEventListener('resize', function () { FSP.rzAt = Date.now(); fspNote(); }, true);
  document.addEventListener('fullscreenchange', fspNote);
  W.addEventListener('glide:fullstate', fspNote);
  W.addEventListener('touchstart', function () { FSP.until = 0; }, { capture: true, passive: true });

  // 앱에 페이지 안 전체화면(유튜브 가짜 전체화면·앱 대체 전체화면) 상태를 알림 → 앱이 시스템 바를 숨기고 화면 방향을 맞춤
  // (브라우저 전체화면은 앱이 직접 알게 되므로 제외)
  var reportedFull = false;
  function reportFull() {
    var on = fauxFull() || appFull();
    if (on === reportedFull) return;
    reportedFull = on;
    G.send('fullState', { on: on, portrait: videoIsPortrait(), kind: appFull() ? 'glide' : 'youtube', center: !!(on && CENTER) });
    try { W.dispatchEvent(new Event('glide:fullstate')); } catch (e) { /* ignore */ }
  }
  function watchFaux() {
    if (!document.body || typeof MutationObserver !== 'function') return;
    new MutationObserver(function () { if (!fauxFull()) (document.documentElement.classList.remove('glide-zoom'), zmScale(1)); reportFull(); })
      .observe(document.body, { attributes: true, attributeFilter: ['faux-fullscreen'] });
    reportFull();
  }
  if (document.body) watchFaux(); else document.addEventListener('DOMContentLoaded', watchFaux, { once: true });

  // ===========================================================================
  // 전체화면 밝기 (Glide만의 기능, 유튜브 앱엔 없음): 조작 버튼이 보일 때 왼쪽 가운데에 밝기 버튼.
  // 누르면 세로 밝기 바가 뜨고, 그 바 위에서만 위아래로 밀어 조절 (화면 위아래 손동작과 겹치지 않게).
  // 앱 창의 밝기만 바꾸고(폰 설정은 그대로), 전체화면을 나가면 원래 밝기로 돌아감
  // ===========================================================================
  var BR = { btn: null, bar: null, fill: null, v: -1, open: false, timer: 0, set: false };
  function brShow(v) { if (BR.fill) BR.fill.style.height = Math.round(Math.max(0, Math.min(1, v)) * 100) + '%'; }
  function brArm() { if (BR.timer) G.clearTimeout.call(W, BR.timer); BR.timer = G.setTimeout.call(W, function () { brClose(); }, 2500); }
  function brClose() { var was = BR.open; BR.open = false; if (BR.bar) BR.bar.hidden = true; if (BR.timer) { G.clearTimeout.call(W, BR.timer); BR.timer = 0; } if (was) { lastGeom = ''; reportGeom(); } }
  function brFromY(y) {
    var r = BR.bar.getBoundingClientRect(); if (!r.height) return;
    var v = Math.max(0.01, Math.min(1, (r.bottom - y) / r.height));
    BR.v = v; BR.set = true; BR.touched = true; brShow(v); G.send('brightness', { v: v }); brArm();
  }
  function ensureBrEls() {
    if (!BR.btn) {
      BR.btn = G.el('button', { id: 'glide-bright-btn', type: 'button', 'aria-label': '밝기', 'data-glide': 'bright', hidden: '' });
      BR.bar = G.el('div', { id: 'glide-bright-bar', 'data-glide': 'bright', role: 'slider', 'aria-label': '밝기', hidden: '' }, [G.el('i'), G.el('b')]);
      BR.fill = BR.bar.firstChild;
      var stop = function (e) { e.stopPropagation(); };
      BR.btn.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (BR.open) { brClose(); return; }
        BR.open = true; BR.touched = false; BR.bar.hidden = false; brShow(BR.v < 0 ? 0.5 : BR.v); G.send('brightness', { v: -2 }); brArm();
        lastGeom = ''; reportGeom();
      }, true);
      ['touchstart', 'touchmove'].forEach(function (t) {
        BR.bar.addEventListener(t, function (e) { e.preventDefault(); e.stopPropagation(); var p = e.touches && e.touches[0]; if (p) brFromY(p.clientY); }, { capture: true, passive: false });
      });
      ['touchend', 'click', 'pointerdown', 'pointerup', 'mousedown', 'mouseup'].forEach(function (t) { BR.bar.addEventListener(t, stop, true); BR.btn.addEventListener(t, stop, true); });
    }
    var parent = lockParent();
    if (BR.btn.parentNode !== parent) parent.appendChild(BR.btn);
    if (BR.bar.parentNode !== parent) parent.appendChild(BR.bar);
  }
  var BRZ = null;
  W.addEventListener('touchstart', function (e) {
    BRZ = null;
    if (!BR.open || !BR.bar || BR.bar.hidden || e.touches.length !== 1 || BR.bar.contains(e.target) || (BR.btn && BR.btn.contains(e.target))) return;
    var t = e.touches[0], r = BR.bar.getBoundingClientRect();
    if (!r.height || t.clientX < r.left - 64 || t.clientX > r.right + 64 || t.clientY < r.top - 48 || t.clientY > r.bottom + 48) return;
    BRZ = { y0: t.clientY, x0: t.clientX, v0: BR.v < 0 ? 0.5 : BR.v, h: r.height, on: false, target: e.target };
    brArm();
  }, { capture: true, passive: false });
  W.addEventListener('touchmove', function (e) {
    if (!BRZ) return;
    if (!BRZ.on) { // 세로로 8px 넘게 끌 때부터 밝기 (탭·가로 밀기는 원래대로)
      var mdy = Math.abs(e.touches[0].clientY - BRZ.y0), mdx = Math.abs(e.touches[0].clientX - BRZ.x0);
      if (mdx > 12 && mdx > mdy) { BRZ = null; return; }
      if (mdy < 8) return;
      BRZ.on = true; BRZ.y0 = e.touches[0].clientY; BRZ.v0 = BR.v < 0 ? 0.5 : BR.v; T = null; holdEnd();
      // 유튜브는 손가락이 닿을 때부터 '길게 누르기(2배속)'를 재므로, 여기서부터 밝기가 가져가는 터치는 유튜브에 '취소'로 끝냄
      // (안 하면 움직임·손 뗌을 못 받은 유튜브가 2배속을 켠 채로 둠 — 폰에서 2배속이 남았음)
      try {
        var tch = e.touches[0], tgt = BRZ.target || e.target;
        BRZ.canceling = true;
        tgt.dispatchEvent(new TouchEvent('touchcancel', { bubbles: true, cancelable: true, composed: true, touches: [], targetTouches: [], changedTouches: [tch] }));
      } catch (x) { /* ignore */ } finally { BRZ.canceling = false; }
    }
    e.stopPropagation(); if (e.cancelable) e.preventDefault();
    var y = e.touches[0].clientY, v = Math.max(0.01, Math.min(1, BRZ.v0 + (BRZ.y0 - y) / BRZ.h));
    BR.v = v; BR.set = true; BR.touched = true; brShow(v); G.send('brightness', { v: v }); brArm();
  }, { capture: true, passive: false });
  ['touchend', 'touchcancel'].forEach(function (t) { W.addEventListener(t, function (e) { if (BRZ && BRZ.canceling) return; var z = BRZ; BRZ = null; if (!z || !z.on) return; e.stopPropagation(); if (e.cancelable) e.preventDefault(); }, { capture: true, passive: false }); });
  function updateBrBtn() {
    if (!inFull() || LK.on) {
      if (BR.btn) BR.btn.hidden = true; brClose();
      if (ROT.btn) ROT.btn.hidden = true;
      if (!inFull() && BR.set) { BR.set = false; BR.v = -1; G.send('brightness', { v: -1 }); }
      return;
    }
    ensureBrEls();
    BR.btn.classList.toggle('with-lock', S().expLock === true);
    BR.btn.hidden = (!controlsShown() || vEnded()) && !BR.open;
    rotUpdate();
  }
  // ===========================================================================
  // 전체화면 가로·세로 바꾸기 (2026-11-21 사용자 요청): 오른쪽 가운데 버튼 → 앱이 화면 방향을 반대로 고정 (전체화면은 그대로).
  // 폰을 실제로 그 방향으로 들면 고정이 풀려 다시 자동 회전 (앱 lockOrientation)
  // ===========================================================================
  var ROT = { btn: null };
  function rotUpdate() {
    if (!role() && !S().role) return; // 예전 앱(회전 명령 없음)
    if (!ROT.btn) {
      ROT.btn = G.el('button', { id: 'glide-rot-btn', type: 'button', 'aria-label': '가로·세로 바꾸기', 'data-glide': 'rot', hidden: '' });
      ROT.btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); G.send('fullRotate', {}); log('info', '전체화면 가로·세로 바꾸기'); }, true);
      ['touchstart', 'touchend', 'pointerdown', 'pointerup', 'mousedown', 'mouseup'].forEach(function (t) { ROT.btn.addEventListener(t, function (e) { e.stopPropagation(); }, true); });
    }
    var parent = lockParent();
    if (ROT.btn.parentNode !== parent) parent.appendChild(ROT.btn);
    // 조작부가 사라지는 순간 누른 것도 받게 0.8초 더 남겨 둠 (예전: 사라지는 찰나에 누르면 조작부만 다시 뜨고 안 돌아감 — 2026-11-23 사용자)
    var shown = controlsShown();
    if (shown) ROT.seen = Date.now();
    var grace = !shown && Date.now() - (ROT.seen || 0) < 800;
    // 큰 화면(최소 폭 600 이상)의 가로 전체화면이면 숨김: 안드로이드 16 폴드5 펼침 실기에서 세로 고정 요청만 무시됨(가로 고정은 됨) → 가로 → 세로 버튼이 헛돎 (앱 rotBigBlock·rotBlocked)
    var big = (S().rotBigBlock || ROT.blocked) && Math.min(W.innerWidth, W.innerHeight) >= 600 && W.innerWidth > W.innerHeight;
    ROT.btn.hidden = big || !inFull() || LK.on || vEnded() || !(shown || grace);
    if (grace) { clearTimeout(ROT.t); ROT.t = G.setTimeout.call(W, function () { try { rotUpdate(); } catch (e) { /* ignore */ } }, 820); }
  }
  G.onCommand('rotBlocked', function () { ROT.blocked = true; try { rotUpdate(); } catch (e) { /* ignore */ } });
  G.onCommand('brightness', function (arg) { if (arg && typeof arg.v === 'number' && arg.v >= 0 && !BR.touched) { BR.v = arg.v; if (BR.open) brShow(arg.v); } });
  document.addEventListener('fullscreenchange', function () { if (!fullscreenEl()) (document.documentElement.classList.remove('glide-zoom'), zmScale(1)); });

  // 유튜브 전체화면 조작부 (1.8.9): Glide 손동작·회전 전체화면(html.glide-full)에서도 유튜브가 '전체화면'으로 알게 해서
  // 유튜브가 전체화면 조작부를 그리게 함 — 맨 아래 좋아요·싫어요·공유·저장 줄과 '동영상 더보기', 그 위로 올라간 진행 막대·시간·'동영상 정보'
  // (유튜브 앱 전체화면과 같은 배치. 전에는 유튜브 전체화면 버튼으로 들어갈 때만 나왔음).
  //  - 플레이어 setFauxFullscreen(true): 브라우저 전체화면 없이 조작부만 전체화면 → 사용자 손동작이 필요 없어 회전에도 됨
  //  - body[faux-fullscreen=true]: 유튜브 자체 전체화면 때 유튜브가 붙이는 값. 유튜브 CSS가 이것으로 아래 조작부를 올림
  //    (setFauxFullscreen만 하면 아래 줄이 시간·진행 막대를 덮었음 — 2026-11-20 실제 사이트 가로 화면 시험)
  //  - 이 상태의 유튜브 '전체 화면 종료' 버튼은 진짜 전체화면을 열려고 함 → Glide가 가로채 전체화면을 나감
  var YTFS = false;
  // 전체화면 '동영상 더보기' 창 (유튜브 전체화면 조작부 아래에서 올라오는 추천 영상 줄): 열리면 .fullscreen-controls.expanded, 닫기 ✕는 위 조작부
  function fsPanel() { var p = document.querySelector('.fullscreen-controls.expanded'); return p && p.getClientRects().length ? p : null; }
  function fsPanelClose() {
    var b = document.querySelector('.ytwPlayerFullscreenTopControlsFullscreenCloseButtonWrapper button, player-fullscreen-top-controls .icon-close button');
    if (b) b.click();
    G.setTimeout.call(W, function () { lastGeom = ''; reportGeom(); }, 450);
    return !!b;
  }
  // 위로 밀기로 엶 (유튜브 앱: 전체화면에서 위로 밀면 추천 영상 줄이 올라옴. 모바일 웹은 밀기로는 안 열려 버튼을 대신 누름)
  function fsPanelOpen() {
    var b = document.querySelector('player-fullscreen-controls button[aria-label="동영상 더보기"], player-fullscreen-controls button[aria-label="More videos"]');
    if (!b) return false;
    b.click();
    G.setTimeout.call(W, function () { lastGeom = ''; reportGeom(); }, 450);
    return true;
  }
  function ytFsUi(on) {
    if (on ? (YTFS || !onWatch()) : !YTFS) return;
    YTFS = on;
    var p = mainPlayer();
    try { if (p && typeof p.setFauxFullscreen === 'function' && !fullscreenEl()) p.setFauxFullscreen(on); } catch (e) { /* ignore */ }
    if (!document.body) return;
    if (on) document.body.setAttribute('faux-fullscreen', 'true');
    else if (!fullscreenEl()) document.body.removeAttribute('faux-fullscreen');
  }
  // 다음 영상으로 넘어가며 유튜브가 상태를 되돌렸으면 다시 (아래 '전체화면 제목 줄' 확인 때 함께 부름)
  function ytFsKeep() {
    if (!YTFS || !appFull() || fullscreenEl() || !document.body) return;
    // 유튜브가 되돌렸을 때(속성이 사라짐)만 다시: 매번 setFauxFullscreen 을 부르면 조작부가 다시 계산될 수 있음 (검토 반영)
    if (document.body.getAttribute('faux-fullscreen') === 'true') return;
    document.body.setAttribute('faux-fullscreen', 'true');
    var p = mainPlayer();
    try { if (p && typeof p.setFauxFullscreen === 'function') p.setFauxFullscreen(true); } catch (e) { /* ignore */ }
  }
  document.addEventListener('click', function (e) {
    if (!YTFS || !appFull()) return;
    var t = e.target, btn = null;
    try { btn = t && t.closest ? t.closest(A.fullscreenButtons.join(',')) : null; } catch (err) { btn = null; }
    if (!btn) return;
    e.preventDefault(); e.stopImmediatePropagation();
    leaveFull('유튜브 전체 화면 종료 버튼');
  }, true);
  function setAppFull(on) {
    if (on === appFull()) return;
    if (on) fspHold();
    document.documentElement.classList.toggle('glide-full', on);
    if (!on) { (document.documentElement.classList.remove('glide-zoom'), zmScale(1)); CENTER = false; } // 페이지가 스스로 끈 경우에도 (다음 위로 밀기 전체화면이 곧바로 풀렸음 — 전수조사 반영)
    ytFsUi(on);
    reportFull();
    // 플레이어가 새 크기에 맞춰 영상·자막 크기를 다시 계산하게
    resized();
    G.setTimeout.call(W, resized, 350);
  }
  // 전체화면으로: 유튜브 전체화면 버튼(사용자 손동작 안에서 눌러야 브라우저가 허용) → 열리지 않으면 앱 대체 전체화면
  // 손동작 전체화면은 앱이 직접 (html.glide-full + 앱의 시스템 바 숨김·방향 처리).
  // 1.5.2~1.5.4는 유튜브 전체화면 버튼을 대신 누르려고 영상을 먼저 눌렀는데, 상황에 따라 재생/일시정지가 토글되고
  // (손동작 때 영상이 멈춤) 버튼 클릭도 자주 실패했음 (폴드5 실기). 유튜브 전체화면 버튼을 사용자가 직접 누르면 그대로 유튜브 것을 씀
  function goFull(why) {
    if (inFull() || !onWatch()) return;
    if (!A.appFullscreen) { log('warn', why + ' → 앱 전체화면이 꺼져 있음'); return; }
    setAppFull(true);
    log('info', why + ' → 앱 전체화면');
  }
  // 앱 '가운데 영상'의 세로 전체화면 배치(1.8.9, 앱이 full {on, center}로 켬)면 앱이 화면을 움직여 나가게 맡김 (⌄·유튜브 종료 버튼)
  var CENTER = false;
  function leaveFull(why) {
    if (!inFull()) return;
    if (CENTER && appFull()) { G.send('centerExit', { why: why }); log('info', why + ' → 가운데 영상 나가기 (앱이 움직임)'); return; }
    if (appFull()) setAppFull(false);
    else if (fullscreenEl()) { var p = document.exitFullscreen ? document.exitFullscreen() : null; if (p && p.catch) p.catch(function () {}); }
    else if (fauxFull()) { var b = ytFullButton(); if (b) b.click(); else document.body.removeAttribute('faux-fullscreen'); }
    log('info', why + ' → 전체화면 해제');
  }
  // 전체화면 제목 줄 (1.8.9, 사용자: "유튜브 앱은 전체화면에서 한 번 탭하면 제목 같은 게 자연스럽게 보이는데 여기는 일시정지·영상 길이만").
  // 유튜브 앱(같은 폰 캡처): 왼쪽 위 ⌄(전체화면 나가기) · 제목(굵게) · 그 아래 채널 이름(회색). 모바일 웹은 유튜브 자체 전체화면에서도
  // 위 조작부의 제목 칸(.ytwPlayerTopControlsTitleWrapper)을 비워 둠 → 그 칸에 Glide 줄을 넣어 조작부와 함께 나타나고 사라지게
  // (조작부 안이라 보임·숨김을 따로 맞출 필요 없음. 유튜브가 칸을 다시 만들면 다음 확인 때 다시 넣음). 광고 중에는 숨김
  //  제목 칸(.ytwPlayerTopControlsTitleWrapper)은 '유료 프로모션 포함' 표시가 있는 영상에만 있음(실기·실제 사이트 확인) → 없으면
  //  조작부 안(.player-controls-content) 왼쪽 위에 겹쳐 둠(오른쪽 버튼 자리 176px 비움). 유튜브 버튼 칸(.player-controls-top)에는 넣지 않음(배치가 깨짐)
  // 전체화면 아래 버튼 줄을 유튜브 앱처럼 [좋아요][싫어요][댓글][저장][⋯][동영상 더보기] (2026-12-02 같은 폰 비교: 웹은 [좋아요][싫어요][공유][저장]).
  // 댓글 = 앱처럼 전체화면에서 나와 보통 화면에 댓글 창, ⋯ = 영상 ⋯ 메뉴(공유는 이 안에). 웹의 공유 버튼은 숨김
  function fsRow() {
    var fc = inFull() && document.querySelector('player-fullscreen-controls');
    if (!fc) return;
    var share = [].find.call(fc.querySelectorAll('button'), function (b) { return /^(공유|Share)$/.test(b.getAttribute('aria-label') || ''); });
    var save = [].find.call(fc.querySelectorAll('button'), function (b) { return /재생목록에 저장|Save/.test(b.getAttribute('aria-label') || ''); });
    if (!share || !save || fc.querySelector('#glide-fs-cm')) return;
    var wrapOf = function (b) { var w = b; while (w.parentElement && w.parentElement.children.length === 1 && !w.parentElement.matches('player-fullscreen-controls')) w = w.parentElement; return w; };
    var shareW = wrapOf(share), saveW = wrapOf(save);
    var mk = function (id, label, icon, fn) {
      var c = shareW.cloneNode(true); c.id = id;
      var b = c.matches('button') ? c : c.querySelector('button');
      b.setAttribute('aria-label', label);
      var ic = b.querySelector('c3-icon, yt-icon, .yt-icon-shape');
      if (ic) { while (ic.firstChild) ic.removeChild(ic.firstChild); ic.appendChild(G.el('i', { 'class': 'glide-fsi ' + icon })); }
      c.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); fn(); }, true);
      return c;
    };
    var cm = mk('glide-fs-cm', '댓글', 'cm', function () {
      leaveFull('전체화면 댓글 버튼');
      var n = 0;
      (function open() { // 보통 화면이 된 뒤 댓글 카드를 눌러 댓글 창
        var card = !inFull() && csEntry && csEntry();
        if (card) { card.click(); return; }
        if (n++ < 20) G.setTimeout.call(W, open, 100);
      })();
    });
    var more = mk('glide-fs-more', '추가 작업', 'more', function () {
      var bar = document.querySelector(BAR_SEL), m = bar && moreSlot(bar);
      var b = m && (m.querySelector('button') || m);
      if (b) b.click();
      // 웹 ⋯ 메뉴에는 공유가 없음 → 맨 위에 '공유' 넣기 (누르면 숨긴 웹 공유 버튼)
      var n = 0;
      (function add() {
        var items = [].filter.call(document.querySelectorAll('bottom-sheet-container yt-list-item-view-model, bottom-sheet-container ytm-menu-service-item-renderer'), function (x) { return !x.classList.contains('glide-vm') && x.getBoundingClientRect().height > 0; });
        if (!items.length) { if (n++ < 20) G.setTimeout.call(W, add, 50); return; }
        var first = items[0];
        if (first.parentNode.querySelector('#glide-fs-share')) return;
        var c = first.cloneNode(true); c.id = 'glide-fs-share';
        var leaves = [].filter.call(c.querySelectorAll('*'), function (x) { return !x.children.length && (x.textContent || '').trim(); });
        if (leaves[0]) leaves[0].textContent = '공유';
        var ic = c.querySelector('c3-icon, yt-icon');
        if (ic) { while (ic.firstChild) ic.removeChild(ic.firstChild); ic.appendChild(G.el('i', { 'class': 'glide-fsi share' })); }
        c.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); try { quCloseMenu(); } catch (x) { /* ignore */ } G.setTimeout.call(W, function () {
          // 기억한 버튼은 유튜브가 버튼 줄을 다시 만들면 사라짐 → 누르는 순간 새로 찾음 (영상 아래 '공유' 버튼, 없으면 전체화면 줄의 것)
          var cand = [].filter.call(document.querySelectorAll('button[aria-label="공유"], button[aria-label="Share"]'), function (x) { return x.isConnected && !x.closest('#glide-fs-share'); });
          var bb = cand.find(function (x) { return x.closest('yt-compactify-video-action-bar-view-model, ytm-slim-video-action-bar-renderer'); }) || cand[0];
          if (bb) bb.click(); else log('warn', '전체화면 ⋯ 공유: 공유 버튼을 못 찾음');
        }, 150); }, true);
        first.parentNode.insertBefore(c, first);
      })();
    });
    // 질문하기 (가로에서만 보임, 앱처럼): 전체화면에서 나와 영상 아래 '질문하기'를 누름
    var ask = mk('glide-fs-ask', '질문하기', 'ask', function () {
      leaveFull('전체화면 질문하기 버튼');
      var n = 0;
      (function open() {
        var b = !inFull() && document.querySelector('button[aria-label="질문하기"], button[aria-label="Ask"]');
        if (b) { b.click(); return; }
        if (n++ < 20) G.setTimeout.call(W, open, 100);
      })();
    });
    shareW.classList.add('glide-fs-shareW'); // 세로에서는 숨김(⋯ 안), 가로에서는 저장 다음 (앱과 같음)
    saveW.parentNode.insertBefore(cm, saveW);
    saveW.parentNode.insertBefore(shareW, saveW.nextSibling);
    saveW.parentNode.insertBefore(ask, shareW.nextSibling);
    saveW.parentNode.insertBefore(more, ask.nextSibling);
  }
  function fsTitle() {
    try { fsRow(); } catch (e) { /* ignore */ }
    var ov = onWatch() && inFull() ? document.getElementById('player-control-overlay') : null;
    var tw = ov ? ov.querySelector('.ytwPlayerTopControlsTitleWrapper') : null;
    var slot = tw || (ov ? ov.querySelector('.player-controls-content') : null);
    var row = document.getElementById('glide-fstitle');
    if (!slot) { if (row) row.hidden = true; return; }
    var p = mainPlayer(), d = null;
    try { d = p && p.getVideoData ? p.getVideoData() : null; } catch (e) { /* ignore */ }
    var ad = !!(p && p.classList && p.classList.contains('ad-showing'));
    var title = (d && d.title) || '', author = (d && d.author) || '';
    if (!row || row.parentNode !== slot) {
      if (row) row.remove();
      var down = G.el('button', { type: 'button', 'class': 'gf-down', 'aria-label': '전체화면 나가기' });
      down.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); leaveFull('전체화면 제목 줄 ⌄'); });
      row = G.el('div', { id: 'glide-fstitle' }, [down, G.el('div', { 'class': 'gf-t' }, [G.el('b'), G.el('span')])]);
      slot.appendChild(row);
    }
    row.classList.toggle('gf-abs', !tw);
    var tb = row.querySelector('b'), ts = row.querySelector('span');
    if (tb.textContent !== title) tb.textContent = title;
    if (ts.textContent !== author) ts.textContent = author;
    row.hidden = !title || ad;
  }
  ['fullscreenchange', 'glide:fullstate', 'yt-navigate-finish'].forEach(function (n) { (n === 'fullscreenchange' ? document : W).addEventListener(n, function () { try { fsTitle(); } catch (e) { /* ignore */ } }); });
  (function fsLoop() { // 다음 영상으로 넘어가 제목이 바뀌거나 유튜브가 조작부를 다시 만든 경우
    var t = 2000;
    try { fsTitle(); ytFsKeep(); if (inFull()) { t = 800; watchControls(); } } catch (e) { /* <html> 생기기 전(문서 시작)이면 다음에 */ }
    G.setTimeout.call(W, fsLoop, t);
  })();
  // 세로 영상 칸을 유튜브 앱처럼 (2026-12-02): 조작부 왼쪽 위 ⌄(누르면 작은 플레이어), 조작부가 숨어 있을 때 영상 맨 아래 얇은 진행 막대.
  // 영상 웹뷰의 영상 화면에서만, 전체화면·PIP·작은 플레이어·음악·광고·라이브(길이 없음)는 빼고
  function vpDecor() {
    var h = document.documentElement, pc = document.getElementById('player-container-id');
    var ov = document.getElementById('player-control-overlay');
    var on = role() === 'player' && onWatch() && !inFull() && !h.classList.contains('glide-pip') && !h.classList.contains('glide-mini') && !h.hasAttribute('data-glide-music');
    // 왼쪽 위에: 위 버튼 줄의 왼쪽 칸, 없으면 조작부 전체 칸 (위 버튼 칸은 화면에 따라 오른쪽에만 있음 — PC 실제 사이트)
    // (폰은 위 버튼 줄의 왼쪽 칸이 그 자리를 덮어 거기 넣어야 눌림 — 폰 확인)
    var top = ov && (ov.querySelector('.ytwPlayerTopControlsLeftContent') || ov.querySelector('.player-controls-content'));
    var btn = document.getElementById('glide-vdown');
    if (on && top) {
      if (!btn || btn.parentNode !== top) {
        if (btn) btn.remove();
        btn = G.el('button', { type: 'button', id: 'glide-vdown', 'aria-label': '작은 플레이어로' });
        btn.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation();
          // 유튜브 앱처럼 누르는 순간 조작부를 감춤 (작은 플레이어 표시가 붙기 전 0.1~1초 동안 조작부가 작은 화면 위에 남았음)
          h.classList.add('glide-vdown-hide'); G.setTimeout.call(W, function () { h.classList.remove('glide-vdown-hide'); }, 1500);
          G.send('minimize', {}); // 기다려도(두 프레임·0.08·0.15초) 작아지는 0.1~0.2초 동안은 누르기 전 화면(조작부 보임)이 쓰여 바로 보냄 — 앱 쪽 그리기라 남은 차이
        }, true);
        top.appendChild(btn);
      }
      if (btn.hidden) btn.hidden = false;
    } else if (btn && !btn.hidden) btn.hidden = true;
    if (!pc) return;
    var bar = document.getElementById('glide-pbar');
    if (!bar || bar.parentNode !== pc) { if (bar) bar.remove(); bar = G.el('div', { id: 'glide-pbar' }, [G.el('i')]); bar.hidden = true; pc.appendChild(bar); }
    var p = mainPlayer(), v = p && p.querySelector('video');
    var show = on && !!v && v.duration > 0 && isFinite(v.duration) && !(ov && ov.classList.contains('fadein')) && !(p && p.classList.contains('ad-showing'));
    if (bar.hidden !== !show) bar.hidden = !show;
    if (show) { var w = Math.min(100, v.currentTime / v.duration * 100).toFixed(2) + '%'; if (bar.firstChild.style.width !== w) bar.firstChild.style.width = w; }
  }
  (function vpLoop() {
    try { vpDecor(); } catch (e) { /* 문서 시작이면 다음에 */ }
    G.setTimeout.call(W, vpLoop, 250);
  })();
  // 앱 → 페이지
  G.onCommand('full', function (arg) {
    if (arg && arg.on) {
      CENTER = !!arg.center;
      if (!inFull()) setAppFull(true);
      else if (CENTER) { reportedFull = false; reportFull(); } // 이미 전체화면이어도 가운데 영상 요청에는 답함 (안 하면 앱이 기다리다 시간 초과)
    }
    else if (arg && arg.only === 'glide') { CENTER = false; setAppFull(false); } // 유튜브 전체화면으로 바뀜: 앱 대체 전체화면만 끔
    else { CENTER = false; leaveFull('앱 요청'); }
  });
  // 폰을 가로로 돌림 (1.5.1 이하 앱만 보냄. 1.5.2부터는 앱이 회전 때 바로 앱 전체화면을 켬). 원격 스크립트 호환용으로 남김
  G.onCommand('rotated', function (arg) {
    if (!arg || !arg.landscape) return;
    G.setTimeout.call(W, function () {
      if (inFull() || !onWatch() || innerWidth <= innerHeight) return;
      setAppFull(true);
      log('info', '가로로 돌림 → 앱 전체화면');
    }, 700);
  });

  // 영상 화면을 벗어나면 앱 대체 전체화면을 풂 (앱이 모르는 사이에 켜진 경우 대비)
  function leftWatch() { if (appFull() && !onWatch()) setAppFull(false); }
  W.addEventListener('yt-navigate-finish', leftWatch, true);
  W.addEventListener('popstate', leftWatch, true);

  // 반쯤 접기 (테이블 모드): 앱이 접힌 선 위치(영상 웹뷰 기준 CSS 픽셀)를 알려 주면 영상을 접힌 선 위쪽에 맞춤 — 유튜브 앱과 같음 (2026-12-05 사용자 요청)
  //  · 영상 화면: 영상 칸 = 접힌 선 위까지, 제목·댓글은 접힌 선 아래부터  · 전체화면: 영상을 위쪽 절반에. 음악 화면은 그대로
  G.onCommand('flex', function (a) {
    var h = document.documentElement, on = !!(a && a.on && a.top > 120 && a.top < innerHeight - 60);
    if (on) { h.style.setProperty('--glide-flex-top', a.top + 'px'); h.style.setProperty('--glide-flex-bottom', Math.max(a.top, a.bottom || 0) + 'px'); }
    if (h.classList.contains('glide-flex') !== on) {
      h.classList.toggle('glide-flex', on); FX.closed = false; h.classList.remove('glide-flexx'); log('info', on ? '반쯤 접음 → 영상을 접힌 선(' + a.top + 'px) 위로' : '반쯤 접기 끝 → 원래 배치');
      // 유튜브 앱처럼 영상을 보다 반쯤 접으면 전체화면(위 영상 + 아래 동영상 컨트롤)으로, 다시 펴면 원래 화면으로 (2026-12-05 2차 사용자: 나눠지기는 하는데 전체화면으로 안 바뀜)
      // 접은 채 사용자가 직접 전체화면을 나가면 그대로 둠 (접는 순간에만 바꿈). 음악 화면은 그대로
      if (on && !inFull() && onWatch() && !h.hasAttribute('data-glide-music')) { goFull('반쯤 접음'); FX.auto = appFull(); }
      else if (!on && FX.auto) { FX.auto = false; if (appFull()) setAppFull(false); }
    }
    fxSync();
    // 유튜브가 영상 크기를 다시 계산하게
    [60, 400].forEach(function (ms) { G.setTimeout.call(W, function () { W.dispatchEvent(new Event('resize')); }, ms); });
  });
  // 반쯤 접은 전체화면: 접힌 선 아래 '동영상 컨트롤' 창 (유튜브 앱 실기 녹화 그대로: 제목·채널, 이전·10초 뒤로·재생·10초 앞으로·다음, 시간, 진행 막대, ✕)
  // ✕ = 창을 닫고 영상을 다시 화면 전체로 (다시 접었다 펴면 또 나옴)
  var FX = { el: null, closed: false, drag: false, auto: false };
  var FX_ICON = {
    prev: 'M6 6h2v12H6zm3.5 6l8.5 6V6z', next: 'M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z',
    play: 'M8 5v14l11-7z', pause: 'M6 19h4V5H6v14zm8-14v14h4V5h-4z',
    replay: 'M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z',
    close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z'
  };
  function fxIcon(d, flip) { return G.el('svg', { viewBox: '0 0 24 24', 'class': flip ? 'fl' : '' }, [G.el('path', { d: d })]); }
  function fxVideo() { return (mainPlayer() || document).querySelector('video'); }
  function fxOn() { return document.documentElement.classList.contains('glide-flex') && inFull() && !FX.closed && !document.documentElement.hasAttribute('data-glide-music') && onWatch(); }
  function fxAct(k) {
    var v = fxVideo(), p = mainPlayer();
    if (!v) return;
    if (k === 'play') { if (v.ended) v.currentTime = 0; if (v.paused || v.ended) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } else v.pause(); }
    else if (k === 'back' || k === 'fwd') { var end = isFinite(v.duration) && v.duration > 0 ? v.duration - 0.5 : Infinity; v.currentTime = Math.max(0, Math.min(end, v.currentTime + (k === 'back' ? -10 : 10))); }
    else if (k === 'next') { if (p && typeof p.nextVideo === 'function') p.nextVideo(); }
    else if (k === 'prev') { if (v.currentTime > 3) v.currentTime = 0; else if (p && typeof p.previousVideo === 'function') p.previousVideo(); else v.currentTime = 0; }
    fxTick();
  }
  function fxBuild() {
    var mk = function (k, label, icon, flip, big) {
      var b = G.el('button', { type: 'button', 'class': 'b ' + k + (big ? ' big' : ''), 'aria-label': label }, [fxIcon(icon, flip)]);
      if (k === 'back' || k === 'fwd') b.appendChild(G.el('span', { text: '10' }));
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fxAct(k); });
      return b;
    };
    var close = G.el('button', { type: 'button', 'class': 'x', 'aria-label': '닫기' }, [fxIcon(FX_ICON.close)]);
    close.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); FX.closed = true; log('info', '반쯤 접기: 동영상 컨트롤 닫음 → 영상 화면 전체'); fxSync(); W.dispatchEvent(new Event('resize')); });
    var bar = G.el('div', { 'class': 'bar' }, [G.el('div', { 'class': 'tr' }, [G.el('i', { 'class': 'ld' }), G.el('i', { 'class': 'pl' }), G.el('b')])]);
    var el = G.el('div', { id: 'glide-flexctl', 'data-glide': 'flex' }, [
      G.el('div', { 'class': 'hd' }, [G.el('i', { 'class': 'grip' }), G.el('span', { text: '동영상 컨트롤' }), close]),
      G.el('div', { 'class': 'bd' }, [
        G.el('div', { 'class': 'tt' }), G.el('div', { 'class': 'ch' }),
        G.el('div', { 'class': 'row' }, [mk('prev', '이전 동영상', FX_ICON.prev), mk('back', '10초 뒤로', FX_ICON.replay), mk('play', '재생', FX_ICON.pause, false, true), mk('fwd', '10초 앞으로', FX_ICON.replay, true), mk('next', '다음 동영상', FX_ICON.next)]),
        G.el('div', { 'class': 'tm' }), bar
      ])
    ]);
    // 진행 막대: 누르거나 끌어서 이동
    var seekAt = function (x) { var v = fxVideo(), r = bar.getBoundingClientRect(); if (!v || !isFinite(v.duration) || !r.width) return; v.currentTime = Math.max(0, Math.min(1, (x - r.left) / r.width)) * v.duration; fxTick(); };
    bar.addEventListener('pointerdown', function (e) { FX.drag = true; bar.setPointerCapture(e.pointerId); el.classList.add('drag'); seekAt(e.clientX); e.preventDefault(); e.stopPropagation(); });
    bar.addEventListener('pointermove', function (e) { if (FX.drag) seekAt(e.clientX); });
    ['pointerup', 'pointercancel'].forEach(function (t) { bar.addEventListener(t, function () { FX.drag = false; el.classList.remove('drag'); }); });
    // 창 안의 손동작이 영상 손동작(밀기·두 번 탭)으로 가지 않게
    ['touchstart', 'touchmove', 'touchend', 'pointerdown', 'click', 'dblclick'].forEach(function (t) { el.addEventListener(t, function (e) { e.stopPropagation(); }, false); });
    return el;
  }
  function fxTick() {
    if (!FX.el || FX.el.hidden) return;
    var v = fxVideo(), p = mainPlayer(), d = {};
    try { d = (p && p.getVideoData && p.getVideoData()) || {}; } catch (e) { d = {}; }
    var q = function (s) { return FX.el.querySelector(s); };
    if (q('.tt').textContent !== (d.title || '')) q('.tt').textContent = d.title || '';
    if (q('.ch').textContent !== (d.author || '')) q('.ch').textContent = d.author || '';
    if (!v) return;
    var dur = isFinite(v.duration) ? v.duration : 0, t = v.currentTime || 0;
    q('.tm').textContent = sbFmt(t) + ' / ' + sbFmt(dur);
    q('.bar .pl').style.width = q('.bar b').style.left = (dur ? Math.min(100, t / dur * 100) : 0) + '%';
    var bf = 0; try { if (v.buffered.length) bf = v.buffered.end(v.buffered.length - 1); } catch (e) { /* ignore */ }
    q('.bar .ld').style.width = (dur ? Math.min(100, bf / dur * 100) : 0) + '%';
    var st = v.ended ? 'replay' : v.paused ? 'play' : 'pause', pb = q('.b.play');
    if (pb.getAttribute('data-st') !== st) { pb.setAttribute('data-st', st); pb.setAttribute('aria-label', st === 'pause' ? '일시정지' : st === 'replay' ? '다시 보기' : '재생'); pb.querySelector('path').setAttribute('d', FX_ICON[st]); }
  }
  function fxSync() {
    var on = fxOn(), h = document.documentElement;
    h.classList.toggle('glide-flexx', document.documentElement.classList.contains('glide-flex') && FX.closed);
    if (!on) { if (FX.el) FX.el.hidden = true; return; }
    if (!FX.el) FX.el = fxBuild();
    var parent = fullscreenEl() || document.body;
    if (FX.el.parentNode !== parent) parent.appendChild(FX.el);
    FX.el.hidden = false; fxTick();
  }
  ['timeupdate', 'play', 'pause', 'ended', 'durationchange', 'loadedmetadata', 'progress'].forEach(function (t) { document.addEventListener(t, function () { if (FX.el && !FX.el.hidden) fxTick(); }, true); });
  // 전체화면 켜고 끔·영상 화면 이동에 맞춰 (반쯤 접힌 동안만 0.5초마다 확인)
  (function fxLoop() { try { if (document.documentElement.classList.contains('glide-flex') || (FX.el && !FX.el.hidden)) fxSync(); } catch (e) { /* ignore */ } G.setTimeout.call(W, fxLoop, 500); })();
  // 영상 확대 (전체화면 두 손가락): 유튜브 앱처럼 벌리는 동안 영상이 손가락을 따라 커지고, 손을 떼면 '화면 채우기'나 '원래 크기'로 부드럽게 맞춰짐
  // (2026-12-05 사용자: 확대 모션·기능을 유튜브 앱 수준으로. 예전엔 손을 뗄 때 한 번에 바뀌기만 했음). 크기 = --glide-zs (영상 칸을 꽉 채우는 배율까지)
  // (2026-12-05 2차 사용자: 화면 채우기까지만 커지고 유튜브 앱처럼 5배 넘게 안 커짐, 확대한 뒤 초점(보는 자리)도 옮길 수 있어야 함)
  //  → 최대 8배, 두 손가락 가운데를 기준으로 커지고, 두 손가락을 함께 옮기거나 한 손가락으로 끌면 보는 자리가 움직임. 영상 밖 빈칸은 안 보이게 막음
  var ZMAX = 8, ZM = { s: 1, x: 0, y: 0 };
  function zmGeom() {
    var v = (mainPlayer() || document).querySelector('video'), p = mainPlayer();
    if (!v || !p || !v.videoWidth || !v.videoHeight) return null;
    var r = p.getBoundingClientRect(), ar = v.videoWidth / v.videoHeight;
    if (!r.width || !r.height) return null;
    var cw = Math.min(r.width, r.height * ar), ch = cw / ar;
    return { w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2, cw: cw, ch: ch, fill: Math.max(1, Math.max(r.width / cw, r.height / ch)) };
  }
  function zmFill() { var g = zmGeom(); return g ? g.fill : 1; }
  // 옮긴 거리 제한: 커진 영상이 화면보다 클 때 그 넘친 만큼만 (작으면 가운데)
  function zmClamp(g, s, x, y) {
    var mx = g ? Math.max(0, (s * g.cw - g.w) / 2) : 0, my = g ? Math.max(0, (s * g.ch - g.h) / 2) : 0;
    return { x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
  }
  function zmScale(s, x, y) {
    ZM.s = s; ZM.x = x || 0; ZM.y = y || 0;
    var st = document.documentElement.style;
    st.setProperty('--glide-zs', String(Math.round(s * 1000) / 1000));
    st.setProperty('--glide-zx', Math.round(ZM.x) + 'px'); st.setProperty('--glide-zy', Math.round(ZM.y) + 'px');
  }
  function zmOn() { return document.documentElement.classList.contains('glide-zoom'); }
  // 채우기보다 더 커져 있음 = 한 손가락 끌기가 보는 자리 옮기기
  function zmPanning() { return zmOn() && ZM.s > zmFill() * 1.02; }
  function zmLabel(s) { return (Math.round(s * 10) / 10).toFixed(1) + '배'; }
  // 손을 뗐을 때: 1.08배 아래 = 원래 크기, 채우기 아래 = 벌렸으면 채우기·오므렸으면 원래 크기, 채우기 근처 = 채우기, 그 위 = 그 배율 그대로(최대 8배)
  function zmSettle(out, quiet) {
    var h = document.documentElement, g = zmGeom(), fill = g ? g.fill : 1, s = ZM.s, t;
    h.classList.remove('glide-zlive');
    if (s < 1.08 || (s < fill * 0.97 && !out)) { h.classList.remove('glide-zoom'); zmScale(1); if (!quiet) hint('원래 크기', 900); return; }
    if (s < fill * 1.06) { h.classList.add('glide-zoom'); zmScale(fill); if (!quiet) hint('화면 채우기', 900); return; }
    s = Math.min(ZMAX, s); t = zmClamp(g, s, ZM.x, ZM.y);
    h.classList.add('glide-zoom'); zmScale(s, t.x, t.y);
    if (!quiet) hint(zmLabel(s), 900);
  }
  function setZoom(on, quiet) {
    var h = document.documentElement;
    h.classList.remove('glide-zlive');
    h.classList.toggle('glide-zoom', on);
    zmScale(on ? zmFill() : 1);
    if (!quiet) hint(on ? '화면 채우기' : '원래 크기', 900);
  }
  // 화면 크기·영상이 바뀌면: 채우기였으면 새 채우기 배율로, 더 크게 본 중이면 배율은 두고 옮긴 거리만 다시 제한
  function zmRefit() { if (!zmOn()) return; var g = zmGeom(); if (!g) return; if (ZM.s <= g.fill * 1.06) zmScale(g.fill); else { var t = zmClamp(g, ZM.s, ZM.x, ZM.y); zmScale(ZM.s, t.x, t.y); } }
  W.addEventListener('resize', zmRefit);
  document.addEventListener('loadedmetadata', zmRefit, true);

  // 누르는 동안 2배속: 원래 배속은 손을 떼면 그대로 돌려놓고, 코어·편의 기능이 이 변화를 사용자 배속으로 기억하지 않게 표시
  var hold = { timer: 0, active: false, prev: 1, video: null };
  // 스마트 듣기가 말 없는 틈에 잠깐 올린 배속이면 원래 배속 (길게 눌러 2배속·밀어서 탐색이 그 값을 사용자 배속으로 보지 않게)
  function ssReal(v) { var h = document.documentElement, r = h.getAttribute('data-glide-ss'); return r && +r === v.playbackRate ? (+h.getAttribute('data-glide-ssb') || 1) : v.playbackRate; }
  function holdStart(v) {
    if (!v || v.paused || G.inAd()) return;
    hold.active = true;
    hold.video = v;
    hold.prev = ssReal(v);
    if (hold.prev >= A.holdRate) { hold.active = false; return; } // 이미 빠르면 그대로 (유튜브가 직접 처리한 경우 포함)
    document.documentElement.dataset.glideHold = '1';
    v.playbackRate = A.holdRate;
    // 표시는 모바일 유튜브 자체의 '2배 ▶▶'만 (Glide 표시까지 띄우면 두 개가 겹쳐 보였음, 유튜브 앱과 비교)
  }
  function holdEnd() {
    if (hold.timer) { G.clearTimeout.call(W, hold.timer); hold.timer = 0; }
    if (!hold.active) return;
    hold.active = false;
    var v = hold.video, prev = hold.prev;
    if (v && v.playbackRate === A.holdRate) v.playbackRate = prev;
    // 모바일 유튜브 자체의 '길게 눌러 2배속'과 겹쳐 2배속이 남으면 한 번 더 되돌림
    G.setTimeout.call(W, function () { if (!hold.active && v && v.playbackRate === A.holdRate && prev !== A.holdRate) { v.playbackRate = prev; log('info', '손동작: 남은 2배속을 ' + prev + 'x로 되돌림'); } }, 700);
    // 배속 변화 이벤트가 처리된 뒤에 표시를 지움
    G.setTimeout.call(W, function () { delete document.documentElement.dataset.glideHold; }, 300);
    hideHint();
  }

  var T = null; // 진행 중인 터치
  function onPlayer(target) {
    if (!target) return false;
    var fs = fullscreenEl();
    if (fs) return fs.contains(target); // 전체화면에서는 화면 전체가 플레이어
    var a = playerArea();
    if (fauxFull() || appFull()) return !!(a && a.contains(target));
    return !!(a && a.contains(target) && a.getBoundingClientRect().height > 40);
  }
  function isControl(target) {
    // 진행 막대·메뉴 같은 조작부 위에서는 유튜브 동작을 우선
    return !!(target && target.closest && target.closest('.ytp-progress-bar-container, .ytProgressBarLineHost, ytm-progress-bar, .ytm-progress-bar, .watch-page-progress-bar, .player-controls-bottom, .ytp-settings-menu, .ytp-popup, [role="slider"], .player-settings-icon, .ytp-chrome-bottom input, bottom-sheet-container, [data-glide]'));
  }
  // 버튼 위에서 길게 누르면 유튜브 버튼 동작이 우선 (밀기는 방향으로 구분되므로 허용)
  function isButton(target) { return !!(target && target.closest && target.closest('button, a, [role="button"], input')); }
  // 진행 막대는 플레이어 아래쪽 띠에 있음. 클래스 이름이 바뀌어도 막대 위에서는 2배속이 끼어들지 않게 위치로도 판단
  function nearScrubber(t) {
    var p = fullscreenEl() || (inFull() ? null : playerArea());
    var bottom = p ? p.getBoundingClientRect().bottom : innerHeight;
    return t.clientY > bottom - (inFull() ? 72 : 40);
  }

  // ---------------------------------------------------------------------------
  // 영상 아래쪽 띠를 좌우로 밀어 탐색 (2026-11-21, 사용자: 유튜브 앱은 영상 아래 끝에서 좌우로 밀면 위치가 자연스럽게 넘어감).
  // 세로 화면(전체화면 아님)에서 플레이어 아래 48px 안에서 시작한 가로 밀기 → 손가락을 따라 시간 표시·막대가 움직이고, 손을 떼면 그 위치로.
  // 플레이어 폭 전체 = 영상 길이 전체 (상대 이동). 조작부가 숨어 있어도 됨. 광고 중·전체화면은 제외(전체화면은 유튜브 진행 막대)
  // ---------------------------------------------------------------------------
  var SB = null, sbEl = null;
  function sbFmt(t) { t = Math.max(0, Math.floor(t)); var h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, x = t % 60; return (h ? h + ':' + (m < 10 ? '0' : '') + m : m) + ':' + (x < 10 ? '0' : '') + x; }
  function sbShow(r, t, d) {
    if (!sbEl) {
      sbEl = G.el('div', { id: 'glide-scrub', 'data-glide': 'scrub', style: 'position:fixed;z-index:2147483647;pointer-events:none' }, [
        G.el('div', { style: 'position:absolute;left:50%;bottom:16px;transform:translateX(-50%);padding:6px 14px;border-radius:16px;background:rgba(0,0,0,.72);color:#fff;font:600 15px/1.2 Roboto,"Noto Sans KR",sans-serif;white-space:nowrap' }),
        G.el('div', { style: 'position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(255,255,255,.35)' }, [G.el('div', { style: 'height:100%;background:#f03;width:0' })])
      ]);
    }
    if (sbEl.parentNode !== document.body) document.body.appendChild(sbEl);
    sbEl.style.left = r.left + 'px'; sbEl.style.width = r.width + 'px'; sbEl.style.top = (r.bottom - 80) + 'px'; sbEl.style.height = '80px';
    sbEl.firstChild.textContent = sbFmt(t) + ' / ' + sbFmt(d);
    sbEl.lastChild.firstChild.style.width = (d > 0 ? Math.min(100, t / d * 100) : 0) + '%';
    sbEl.hidden = false;
  }
  document.addEventListener('touchstart', function (e) {
    SB = null;
    if (!S().enabled || !onWatch() || inFull() || LK.on || e.touches.length !== 1 || (S().role && role() !== 'player')) return;
    var area = playerArea(), t = e.touches[0];
    if (!area || !area.contains(e.target)) return;
    var r = area.getBoundingClientRect();
    if (r.height < 80 || t.clientY < r.bottom - 48 || t.clientY > r.bottom + 4) return;
    var v = (mainPlayer() || document).querySelector('video');
    if (!v || !isFinite(v.duration) || v.duration <= 0 || document.querySelector('#movie_player.ad-showing')) return;
    SB = { x: t.clientX, y: t.clientY, t0: v.currentTime, d: v.duration, v: v, r: r, on: false, to: v.currentTime, ts: Date.now(), rate: ssReal(v) };
  }, { capture: true, passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!SB) return;
    var t = e.touches[0], dx = t.clientX - SB.x, dy = t.clientY - SB.y;
    if (!SB.on) {
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { SB = null; return; } // 세로 밀기는 원래 손동작(작게·전체화면)
      if (Math.abs(dx) < 12) return;
      if (Date.now() - SB.ts > 450 || ssReal(SB.v) !== SB.rate) { SB = null; return; } // 길게 눌러 2배속 중 (유튜브 몫)
      SB.on = true; T = null; holdEnd(); 
    }
    // 움직임은 유튜브에도 넘김: 안 넘기면 유튜브가 '꾹 누르는 중'으로 보고 길게 눌러 2배속을 켰음(실기)
    if (e.cancelable) e.preventDefault();
    SB.to = Math.max(0, Math.min(SB.d - 0.5, SB.t0 + dx / SB.r.width * SB.d));
    sbShow(SB.r, SB.to, SB.d);
  }, { capture: true, passive: false });
  document.addEventListener('touchend', function (e) {
    var sb = SB; SB = null;
    if (!sb || !sb.on) return;
    // 손 뗌도 유튜브에 넘김 (길게 눌러 2배속이 켜졌다면 유튜브가 스스로 풀게)
    try { sb.v.currentTime = sb.to; } catch (x) { /* ignore */ }
    if (sbEl) G.setTimeout.call(W, function () { if (!SB && sbEl) sbEl.hidden = true; }, 350);
    // 손을 뗄 때 생기는 클릭이 조작부를 켜고 끄지 않게
    var until = Date.now() + 400;
    var h = function (ev) { document.removeEventListener('click', h, true); if (Date.now() < until) { ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); } };
    document.addEventListener('click', h, true);
    G.setTimeout.call(W, function () { document.removeEventListener('click', h, true); }, 400);
    log('info', '영상 아래 밀어 탐색: ' + sbFmt(sb.t0) + ' → ' + sbFmt(sb.to));
  }, { capture: true, passive: false });
  // 확대 도중 손이 취소되면(시스템이 가로챔) 하던 상태로 되돌림
  document.addEventListener('touchcancel', function () { if (document.documentElement.classList.contains('glide-zlive')) zmSettle(true, true); }, { capture: true, passive: true });
  document.addEventListener('touchcancel', function () { SB = null; if (sbEl) sbEl.hidden = true; }, { capture: true, passive: true });

  // ---------------------------------------------------------------------------
  // 두 번 탭 10초 이동 (유튜브 앱처럼 멈추지 않고).
  // 모바일 유튜브 웹은 두 번 탭 때 '일시정지 → 이동 → 0.6초 뒤 재생'을 해서 매번 끊겼음(실기, 받아 둔 구간 안이라 데이터 문제 아님).
  // 두 번째 탭부터는 Glide가 가로채서(유튜브는 첫 탭만 봄 = 조작부 표시) 재생을 멈추지 않고 currentTime만 옮김.
  // 이어서 같은 쪽을 탭하면 계속 누적(유튜브 앱과 같음). 포인터 이벤트가 터치 이벤트보다 먼저 오므로 pointerdown에서 판단
  // ---------------------------------------------------------------------------
  var DT = { lastUp: 0, lastX: 0, lastSide: 0, downX: 0, downY: 0, moved: false, series: 0, side: 0, total: 0, gesture: false, el: null, hideTimer: 0 };
  function dtBox() { var fs = fullscreenEl(); return (fs || playerArea() || document.documentElement).getBoundingClientRect(); }
  function dtSide(x) {
    var r = dtBox();
    var rel = (x - r.left) / (r.width || 1);
    return rel < 0.4 ? -1 : rel > 0.6 ? 1 : 0;
  }
  function dtTarget(e) {
    if (!A.enabled || !A.doubleTapSeek || !S().enabled || !onYT() || LK.on || G.inAd()) return false;
    if (e.pointerType && e.pointerType !== 'touch') return false;
    if (!(onWatch() || inFull()) || !onPlayer(e.target) || isControl(e.target)) return false;
    var p = mainPlayer();
    return !!(p && !p.classList.contains('ad-showing'));
  }
  function dtBlock(e) { e.stopImmediatePropagation(); e.stopPropagation(); if (e.cancelable && e.type !== 'touchstart' && e.type !== 'touchmove') e.preventDefault(); }
  function dtShow(side, secs) {
    if (!DT.el) DT.el = G.el('div', { id: 'glide-dt' }, [G.el('i'), G.el('b')]);
    var parent = fullscreenEl() || document.body || document.documentElement;
    if (DT.el.parentNode !== parent) parent.appendChild(DT.el);
    var r = dtBox();
    DT.el.style.top = r.top + 'px';
    DT.el.style.height = r.height + 'px';
    DT.el.style.left = r.left + 'px';
    DT.el.style.width = r.width + 'px';
    DT.el.className = side < 0 ? 'l' : 'r';
    DT.el.firstChild.textContent = side < 0 ? '‹' : '›';
    DT.el.lastChild.textContent = (side < 0 ? '-' : '+') + secs;
    DT.el.hidden = false;
    if (DT.hideTimer) G.clearTimeout.call(W, DT.hideTimer);
    DT.hideTimer = G.setTimeout.call(W, function () { DT.el.hidden = true; DT.total = 0; }, 650);
  }
  function dtSeek(side) {
    var p = mainPlayer(), v = p && p.querySelector('video');
    if (!v || !isFinite(v.currentTime)) return;
    if (DT.side !== side || !DT.total) DT.total = 0;
    DT.side = side;
    DT.total += A.doubleTapSec;
    var end = isFinite(v.duration) && v.duration > 0 ? v.duration - 0.3 : Infinity;
    v.currentTime = Math.max(0, Math.min(end, v.currentTime + side * A.doubleTapSec));
    dtShow(side, DT.total);
    // 유튜브 앱은 두 번 탭 때 조작 버튼을 안 띄움. 모바일 웹은 첫 탭에 조작 버튼을, Glide가 영상을 옮기면 로딩 표시와 함께 또 띄움
    // → 연속 탭 동안은 화면에서만 감추고(glide-dt-on), 끝나면 유튜브가 직접 닫게 함
    document.documentElement.classList.add('glide-dt-on');
    if (DT.ctlTimer) G.clearTimeout.call(W, DT.ctlTimer);
    DT.ctlTimer = G.setTimeout.call(W, dtEndControls, 800);
  }
  // 연속 탭이 끝나면(마지막 탭 0.8초 뒤) 조작 버튼이 떠 있으면 조작부 배경을 한 번 눌러 유튜브가 닫게 함 (재생 상태는 그대로, 실기 확인).
  // 주의(실기 2026-11-20): 탭 직후(유튜브의 두 번 탭 판단 시간 안)에 스크립트로 누르면 유튜브가 이어진 탭으로 보고
  // 좌표 0(왼쪽)이라 10초씩 되감았음 → 충분히 지난 뒤 한 번만, 가운데 좌표로
  // 연속 탭이 아닌 손가락: 감춘 조작부(opacity 0)를 바로 보이게 (안 보이는 재생·설정 버튼이 눌려 영상이 몰래 멈췄음 — 전수조사 반영)
  function dtUnhide() {
    if (!document.documentElement.classList.contains('glide-dt-on')) return;
    if (DT.ctlTimer) { G.clearTimeout.call(W, DT.ctlTimer); DT.ctlTimer = 0; }
    document.documentElement.classList.remove('glide-dt-on');
  }
  function dtEndControls() {
    DT.ctlTimer = 0;
    var o = document.getElementById('player-control-overlay');
    if (o && o.classList.contains('fadein')) {
      var b = o.querySelector('.player-controls-background') || o, r = b.getBoundingClientRect();
      try { b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: W, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); } catch (e) { /* ignore */ }
    }
    G.setTimeout.call(W, function () { if (!DT.ctlTimer) document.documentElement.classList.remove('glide-dt-on'); }, 60);
  }
  W.addEventListener('pointerdown', function (e) {
    DT.gesture = false;
    if (!e.isPrimary || !dtTarget(e)) { DT.series = 0; return; }
    var now = Date.now(), side = dtSide(e.clientX);
    DT.downX = e.clientX; DT.downY = e.clientY; DT.moved = false;
    if (!side) { DT.series = 0; dtUnhide(); return; }
    var inSeries = DT.series && now - DT.series < 700 && side === DT.side;
    var isDouble = now - DT.lastUp < 320 && side === DT.lastSide && Math.abs(e.clientX - DT.lastX) < 90;
    if (!inSeries && !isDouble) { dtUnhide(); return; }
    DT.gesture = true;
    DT.series = now;
    holdEnd();
    dtBlock(e);
    dtSeek(side);
  }, { capture: true, passive: false });
  W.addEventListener('pointermove', function (e) {
    if (Math.abs(e.clientX - DT.downX) > 12 || Math.abs(e.clientY - DT.downY) > 12) DT.moved = true;
    if (DT.gesture) dtBlock(e);
  }, { capture: true, passive: false });
  W.addEventListener('pointerup', function (e) {
    if (DT.gesture) { DT.series = Date.now(); dtBlock(e); return; }
    if (!DT.moved && e.isPrimary) { DT.lastUp = Date.now(); DT.lastX = e.clientX; DT.lastSide = dtSide(e.clientX); }
  }, { capture: true, passive: false });
  // 두 번째 탭의 나머지 이벤트(터치·마우스 호환·클릭)도 유튜브에 가지 않게. 클릭은 손을 뗀 뒤 오므로 잠깐 더 막음
  // 사람이 낸 이벤트(isTrusted)만 막음: 코어의 건너뛰기 버튼 click() 같은 스크립트 클릭은 그대로
  function dtGuard(type) {
    return function (e) {
      if (!e.isTrusted) return;
      if (DT.gesture) { dtBlock(e); if (type === 'touchend' || type === 'touchcancel' || type === 'pointercancel') DT.gesture = false; return; }
      if ((type === 'click' || type === 'dblclick' || type === 'mouseup' || type === 'mousedown') && DT.series && Date.now() - DT.series < 350) dtBlock(e);
    };
  }
  // touchstart·touchmove는 passive (막을 수 없는 처리기여야 브라우저가 스크롤을 기다리지 않음. 전파 막기는 그대로 됨)
  ['touchstart', 'touchmove'].forEach(function (type) { W.addEventListener(type, dtGuard(type), { capture: true, passive: true }); });
  ['touchend', 'touchcancel', 'pointercancel', 'mousedown', 'mouseup', 'click', 'dblclick'].forEach(function (type) { W.addEventListener(type, dtGuard(type), { capture: true, passive: false }); });

  document.addEventListener('touchstart', function (e) {
    if (!A.enabled || !S().enabled || !onYT() || LK.on) { if (LK.on) { T = null; holdEnd(); } return; }
    attachMove();
    if (e.touches.length === 2 && inFull()) {
      // 두 번째 손가락이 닿음 (두 손가락이 동시에 닿은 경우 포함)
      if (!T) T = { x: 0, y: 0, t: Date.now(), onPlayer: onPlayer(e.target), moved: true, dir: null };
      if (!T.onPlayer) return;
      T.pinch = dist(e.touches[0], e.touches[1]);
      T.pinchNow = T.pinch;
      T.multi = true;
      T.zg = zmGeom(); T.z0 = zmOn() ? ZM.s : 1; T.zx = zmOn() ? ZM.x : 0; T.zy = zmOn() ? ZM.y : 0;
      T.zm = { x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 };
      T.pan = null;
      holdEnd();
      return;
    }
    if (e.touches.length !== 1) { T = null; holdEnd(); return; }
    var t = e.touches[0];
    // 전체화면 맨 위 가장자리에서 내리는 건 알림창을 여는 시스템 동작 (28px은 좁아 상태 표시줄을 내리려다 전체화면이 풀렸음 — 사용자 제보로 56px)
    var edge = inFull() && (t.clientY < A.edgeTopPx || t.clientY > innerHeight - A.edgeBottomPx);
    var on = !edge && onPlayer(e.target) && !isControl(e.target) && (onWatch() || inFull());
    T = { x: t.clientX, y: t.clientY, t: Date.now(), onPlayer: on, moved: false, dir: null, multi: false, pinch: 0, pinchNow: 0 };
    if (on && inFull() && zmPanning()) T.pan = { x: ZM.x, y: ZM.y };
    // 전체화면에 창(동영상 더보기·설정·화질·메뉴)이 떠 있으면 아래로 밀기는 그 창 몫: 유튜브 앱은 창만 내려가는데 Glide는 전체화면을 꺼 버렸음 (사용자 제보)
    if (inFull()) {
      T.panel = !!fsPanel(); T.sheet = T.panel || anySheet();
      // 위로 밀기 → 동영상 더보기: 가로 전체화면은 유튜브 아래 조작부 칸(.player-controls-bottom)이 화면 아래 절반을 덮어 onPlayer 가 아니어도 받음 (진행 막대·가장자리·열린 창만 제외)
      // 진행 막대 위에서 시작해도 세로로 분명히 민 것이면 연다(fsBar: 손을 뗄 때 가로 이동이 거의 없어야 함). 조작부가 떠 있으면 막대의 터치 범위가
      // 아래 칸까지 넓어서, 예전처럼 막대 시작을 빼면 창을 닫은 뒤의 위로 밀기가 자주 무시됐음 (폴드2 실기, 2026-11-25)
      T.fsUp = !edge && !T.sheet && !T.pan;
      T.fsBar = !!(e.target && e.target.closest && e.target.closest('[role="slider"], .ytProgressBarLineHost, ytm-progress-bar, .ytm-progress-bar, .ytp-progress-bar-container, .watch-page-progress-bar'));
    }
    if (on && !nearScrubber(t) && !isButton(e.target)) {
      var v = (mainPlayer() || document).querySelector('video');
      hold.timer = G.setTimeout.call(W, function () { hold.timer = 0; if (T && !T.moved && !T.multi) holdStart(v); }, A.holdMs);
    }
  }, { capture: true, passive: true });

  // ---------------------------------------------------------------------------
  // 길게 눌러 메뉴 (유튜브 앱처럼): 영상 목록 항목을 길게 누르면 그 항목의 ⋮(추가 작업) 메뉴를 엶 + 짧은 진동.
  // 메뉴 자체는 유튜브 것(나중에 볼 동영상·재생목록·공유·관심 없음 …). 길게 누른 뒤 손을 떼도 영상이 열리지 않게 그 클릭은 막음.
  // 영상 화면의 플레이어 위 길게 누르기는 2배속 손동작이 씀
  // ---------------------------------------------------------------------------
  var LPS = null; // 이름 주의: 아래 '반복 재생'이 LP를 씀 (1.5.3에서 겹쳐 반복이 망가졌었음)
  function lpClear() { if (LPS && LPS.timer) clearTimeout(LPS.timer); LPS = null; }
  function itemMenuButton(item) {
    for (var i = 0; i < A.itemMenuButtons.length; i++) {
      var b = null;
      try { b = item.querySelector(A.itemMenuButtons[i]); } catch (e) { continue; }
      if (b) return b;
    }
    return null;
  }
  var swallowUntil = 0; // 길게 누른 뒤 손을 뗄 때의 클릭: 웹뷰 2개 연결(영상 열기)도 이 클릭은 건드리지 않음
  function swallowNextClick() {
    var until = Date.now() + 900;
    swallowUntil = until;
    var h = function (e) {
      document.removeEventListener('click', h, true);
      if (Date.now() < until) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); }
    };
    document.addEventListener('click', h, true);
    G.setTimeout.call(W, function () { document.removeEventListener('click', h, true); }, 900);
  }
  document.addEventListener('touchstart', function (e) {
    lpClear();
    if (!S().enabled || !onYT() || e.touches.length !== 1 || inFull() || LK.on) return;
    var tg = e.target, item = null;
    try { item = tg && tg.closest ? tg.closest(A.longPressItems.join(',')) : null; } catch (x) { return; }
    if (!item || (onWatch() && onPlayer(tg))) return;
    var t = e.touches[0];
    LPS = { item: item, x: t.clientX, y: t.clientY };
    LPS.timer = G.setTimeout.call(W, function () {
      var it = LPS && LPS.item;
      LPS.timer = 0;
      var b = it && it.isConnected ? itemMenuButton(it) : null;
      if (!b) return;
      LPS.fired = true;
      G.send('haptic', { kind: 'long' });
      b.click();
      swallowNextClick(); // 메뉴 버튼 클릭 다음, 손을 뗄 때 생기는 항목 클릭만 막음
      log('info', '길게 눌러 영상 메뉴 열기');
    }, A.longPressMs);
  }, { capture: true, passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!LPS || !LPS.timer) return;
    var t = e.touches[0];
    if (t && (Math.abs(t.clientX - LPS.x) > 10 || Math.abs(t.clientY - LPS.y) > 10)) lpClear();
  }, { capture: true, passive: true });
  document.addEventListener('touchend', function () { if (LPS && LPS.timer) lpClear(); }, { capture: true, passive: true });
  document.addEventListener('touchcancel', lpClear, { capture: true, passive: true });
  // 길게 누르면 웹뷰가 띄우는 링크·이미지 메뉴(웹 느낌)를 막음
  // 입력칸(검색·댓글·추천 주제 검색)은 그대로: 막으면 붙여넣기·글자 선택이 안 됨 (전수조사 반영)
  // 게시판(커뮤니티·멤버십) 글 본문도 그대로: 길게 눌러 글을 골라 복사할 수 있게 (2026-12-03 사용자: "멤버십 게시판도 복사")
  //  — 이 contextmenu 를 막으면 안드로이드 웹뷰는 글 선택도 시작하지 않음
  var POST_TEXT = '.ytmBackstagePostRendererHostContentText, ytm-backstage-post-renderer #content-text, ytm-post-renderer #content-text';
  document.addEventListener('contextmenu', function (e) { var t = e.target; if (t && t.closest && t.closest('input, textarea, [contenteditable=""], [contenteditable="true"], ' + POST_TEXT)) return; if (S().enabled && onYT()) e.preventDefault(); }, true);

  // ---------------------------------------------------------------- 누른 순간 반응 (2026-11-20 사용자: "유튜브 앱은 누르면 바로 반응하는데 Glide는 둔탁")
  // 안드로이드 앱(유튜브 앱)처럼: 손가락이 닿고 90ms 동안 거의 안 움직이면 그 항목 위에 옅은 누름 표시, 움직이면(스크롤) 바로 지움, 아주 빠른 탭은 뗄 때 잠깐 보임.
  // 1.8.8에서 유튜브 웹의 누름 막(손 뗄 때·스크롤 뒤에도 깜빡임)을 숨긴 뒤로 누름 표시가 아예 없어 눌렀는지 모르는 둔한 느낌이었음.
  // 유튜브 요소에는 class·position 을 붙이지 않고(목록 항목은 position static → 배치가 흔들릴 수 있음) 문서 위 고정 칸 하나를 항목 자리에 띄움
  var PRESS_SEL = 'yt-lockup-view-model, ytm-video-with-context-renderer, ytm-compact-video-renderer, ytm-compact-playlist-renderer, ytm-playlist-renderer, ytm-compact-channel-renderer, .gr-card';
  // 2026-12-13 유튜브 앱 녹화(같은 폰): 누르고 약 0.1초에 항목 바탕만 흰 10%(#0f0f0f→#272727), 썸네일 그림은 그대로, 떼면 약 0.25초 감속하며 사라짐, 빠른 탭은 안 보임.
  // 예전엔 항목 위에 막을 덮어 썸네일까지 밝아져 '영상 전체가 눌리는' 느낌 → 항목 바탕색만(속성 하나라 배치는 그대로)
  var PR = { item: null, timer: 0, x: 0, y: 0 };
  function prShow() { PR.timer = 0; if (PR.item && PR.item.isConnected) PR.item.setAttribute('data-glide-pr', 'on'); }
  function prHide() {
    if (PR.timer) { G.clearTimeout.call(W, PR.timer); PR.timer = 0; }
    var it = PR.item; PR.item = null;
    if (!it || it.getAttribute('data-glide-pr') !== 'on') return;
    it.setAttribute('data-glide-pr', 'off');
    G.setTimeout.call(W, function () { if (it.getAttribute('data-glide-pr') === 'off') it.removeAttribute('data-glide-pr'); }, 300);
  }
  document.addEventListener('touchstart', function (e) {
    prHide();
    if (e.touches.length !== 1 || !S().enabled || !onYT()) return;
    var de = document.documentElement;
    if (de.classList.contains('glide-full') || de.classList.contains('glide-pip')) return;
    var t = e.target;
    if (!t || !t.closest) return;
    var it = t.closest(PRESS_SEL);
    // 항목 안 버튼(⋮ 메뉴 등)·입력칸은 그 버튼의 누름 표시를 씀
    if (!it || (t.closest('button, input, textarea, [role="button"], [role="slider"]') && it.contains(t.closest('button, input, textarea, [role="button"], [role="slider"]')))) return;
    PR.item = it; PR.x = e.touches[0].clientX; PR.y = e.touches[0].clientY;
    PR.timer = G.setTimeout.call(W, prShow, 90);
  }, { capture: true, passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!PR.item) return;
    var t = e.touches[0];
    if (!t || Math.abs(t.clientX - PR.x) > 8 || Math.abs(t.clientY - PR.y) > 8) prHide();
  }, { capture: true, passive: true });
  document.addEventListener('touchend', prHide, { capture: true, passive: true });
  document.addEventListener('touchcancel', prHide, { capture: true, passive: true });
  W.addEventListener('scroll', function () { if (PR.item) prHide(); }, { capture: true, passive: true });

  // 스크롤을 막아야 하는 touchmove는 플레이어 상자에만 '막을 수 있는' 처리기로 붙임.
  // 문서 전체에 붙이면 페이지 어디서 스크롤하든 브라우저가 이 처리기를 기다려 스크롤 시작이 느려질 수 있음
  var moveHost = null;
  function attachMove() {
    var a = document.getElementById('player-container-id');
    if (!a || a === moveHost) return;
    if (moveHost) moveHost.removeEventListener('touchmove', onMove, { capture: true });
    a.addEventListener('touchmove', onMove, { capture: true, passive: false });
    moveHost = a;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', attachMove, { once: true }); else attachMove();
  W.addEventListener('yt-navigate-finish', attachMove, true);
  document.addEventListener('playing', attachMove, true);

  function onMove(e) {
    if (!T || !T.onPlayer) return;
    if (T.multi && e.touches.length === 2) {
      T.pinchNow = dist(e.touches[0], e.touches[1]);
      if (e.cancelable) e.preventDefault(); // 페이지 확대 대신 영상 확대
      // 손가락을 따라 크기 바꾸기 (원래 크기 아래·채우기 위로는 살짝만 더 가고 고무줄처럼 버팀)
      // 두 손가락 가운데 아래의 영상 자리가 손가락을 따라가게 (함께 옮기면 보는 자리도 움직임)
      if (T.pinch && T.zg) {
        var g = T.zg, zs = T.z0 * T.pinchNow / T.pinch;
        if (zs > ZMAX) zs = ZMAX + (zs - ZMAX) * 0.25; else if (zs < 1) zs = 1 - (1 - zs) * 0.25;
        var mx = (e.touches[0].clientX + e.touches[1].clientX) / 2, my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        var lx = (T.zm.x - g.cx - T.zx) / T.z0, ly = (T.zm.y - g.cy - T.zy) / T.z0;
        var zt = zmClamp(g, Math.max(1, zs), mx - g.cx - zs * lx, my - g.cy - zs * ly);
        document.documentElement.classList.add('glide-zlive');
        zmScale(zs, zt.x, zt.y);
        if (zs > g.fill * 1.06) { var lb = zmLabel(Math.min(ZMAX, zs)); if (lb !== T.zlb) { T.zlb = lb; hint(lb, 900); } }
      }
      return;
    }
    var t = e.touches[0];
    var dx = t.clientX - T.x, dy = t.clientY - T.y;
    var adx = Math.abs(dx), ady = Math.abs(dy);
    if (!T.moved && (adx > 10 || ady > 10)) {
      T.moved = true;
      holdEnd();
      T.dir = ady > adx * 1.4 ? (dy < 0 ? 'up' : 'down') : 'side';
    }
    // 크게 확대한 동안 한 손가락으로 끌기 = 보는 자리 옮기기 (밀기 손동작 대신)
    if (T.pan) {
      if (e.cancelable) e.preventDefault();
      if (T.moved && inFull() && zmOn()) { var pt2 = zmClamp(zmGeom(), ZM.s, T.pan.x + dx, T.pan.y + dy); document.documentElement.classList.add('glide-zlive'); zmScale(ZM.s, pt2.x, pt2.y); }
      return;
    }
    // 세로 화면에서 위로, 전체화면에서 아래로 미는 동작은 페이지 스크롤 대신 손동작으로.
    // 브라우저는 처음 취소할 수 있는 touchmove 하나로 스크롤 여부를 정하므로, 방향이 확정되기 전이라도 맞는 쪽이면 막음
    var want = T.dir || (ady > adx ? (dy < 0 ? 'up' : dy > 0 ? 'down' : null) : null);
    // 세로 화면 영상 위에서 아래로 = 작게(화면 속 화면) — 유튜브 앱처럼
    // 이미 전체화면으로 바꾼 손동작(T.fired)은 손을 뗄 때까지 계속 막음: 안 막으면 남은 움직임이 페이지를 굴려 다음 탭이 씹혔음(페이지 테스트)
    if (e.cancelable && (T.fired || (want === 'up' && !inFull()) || (want === 'down' && !T.sheet && (inFull() || onWatch())))) e.preventDefault();
    // 전체화면으로 바꾼 뒤 남은 움직임은 유튜브에도 안 넘김: 회전이 없는 펼친 폴드 세로에서는 유튜브 전체화면 조작부가 같은 위로 밀기를 받아
    // '동영상 더보기' 창까지 열었음(폴드2 펼침 실기 2026-12-18. 휴대폰 가로는 회전이 손가락을 끊어 안 생김)
    if (T.fired) e.stopPropagation();
    // 위로 밀기 → 전체화면은 손을 떼기 전, 기준 거리를 넘는 순간 (유튜브 앱과 비교: 유튜브는 밀기 시작 약 40ms 뒤 회전,
    // 손을 뗄 때까지 기다리던 Glide는 약 0.3초 늦었음 — 2026-11-20 같은 폰 녹화)
    if (T.dir === 'up' && !T.fired && dy < -A.swipeMinPx && !inFull() && onWatch()) {
      T.fired = true;
      goFull('손동작: 위로 밀기');
    }
  }

  document.addEventListener('touchend', function (e) {
    var cur = T;
    if (e.touches.length === 0) T = null;
    holdEnd();
    if (cur && cur.fired) e.stopPropagation(); // 위로 밀어 전체화면을 켠 손가락: 위 touchmove 와 같은 까닭
    if (PD && PD.on) return; // 동영상 더보기 창을 끄는 중: 아래 pdEnd 가 마무리 (예전 0.3초 뒤 닫기·위로 밀기 열기와 겹치지 않게)
    if (cur && cur.fsUp && !cur.multi && e.changedTouches[0] && Date.now() - cur.t < 900 && inFull()) {
      var ut = e.changedTouches[0], udx = ut.clientX - cur.x, udy = ut.clientY - cur.y;
      // 유튜브도 아래 조작부에서 시작한 위로 밀기에는 스스로 창을 엶 → 같이 누르면 두 번 눌려 닫혔음(실제 사이트). 0.3초 뒤에도 안 열렸을 때만 버튼을 누름
      if (udy < -A.swipeMinPx && Math.abs(udy) > Math.abs(udx) * 1.4 && !(cur.fsBar && Math.abs(udx) > 16)) { G.setTimeout.call(W, function () { if (!fsPanel()) fsPanelOpen(); else { lastGeom = ''; reportGeom(); } }, 70); log('info', '손동작: 위로 밀기 → 동영상 더보기'); return; } // 0.3초 기다림이 버벅임으로 느껴졌음(사용자) → 유튜브가 같은 touchend 에서 이미 열었는지만 볼 만큼
    }
    // 동영상 더보기 창이 열린 채 추천 줄 바깥(영상·제목 자리)을 가볍게 탭하면 창이 내려감 — 유튜브 앱과 같게 (사용자 요청 2026-11-25).
    // 모바일 웹은 아무 일도 안 했음. 그 탭이 만드는 클릭(조작부 켜기·일시정지)은 막음. 추천 영상·버튼·링크를 누른 것은 그대로
    if (cur && cur.panel && !cur.moved && !cur.multi && Date.now() - cur.t < 450 && inFull() && fsPanel()) {
      var pt = e.target;
      if (!(pt && pt.closest && pt.closest('.ytFullscreenVideoRecommendationsRecommendation, button, a, [role="button"], [role="slider"], #glide-fstitle'))) {
        var pUntil = Date.now() + 400;
        var ph = function (ev) { document.removeEventListener('click', ph, true); if (Date.now() < pUntil) { ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); } };
        fsPanelClose(); // 먼저 ✕를 누르고 나서 클릭 막기를 걺 (거꾸로 하면 ✕ 클릭이 막혀 창이 안 닫혔음 — 실기)
        document.addEventListener('click', ph, true);
        if (e.cancelable) e.preventDefault();
        log('info', '손동작: 동영상 더보기 바깥 탭 → 창 닫기');
        return;
      }
    }
    if (!cur || !cur.onPlayer) return;
    if (cur.multi) {
      if (cur.pinch && cur.pinchNow) {
        var r = cur.pinchNow / cur.pinch;
        cur.pinch = 0; // 손가락마다 touchend가 오므로 한 번만 적용
        // 조금만 벌려도(8%) 채우기, 조금만 오므려도 원래대로. 그 사이면 하던 상태로 되돌아감
        var was = zmOn(), s0 = cur.z0 || 1;
        zmSettle(r > 1, Math.abs(r - 1) < 0.04 && was === (s0 > 1));
      }
      return;
    }
    var t = e.changedTouches[0];
    if (cur.pan) { document.documentElement.classList.remove('glide-zlive'); if (cur.moved) return; }
    if (cur.fired) {
      // 밀기 도중 전체화면으로 바꾸면 화면 배치가 바뀌어, 손을 뗄 때 브라우저가 클릭을 하나 만들어 조작 버튼을 켰다 껐다 함 (페이지 테스트에서 확인) → 그 클릭만 막음
      var until = Date.now() + 350;
      var h = function (ev) { document.removeEventListener('click', h, true); if (Date.now() < until) { ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); } };
      document.addEventListener('click', h, true);
      G.setTimeout.call(W, function () { document.removeEventListener('click', h, true); }, 350);
      return;
    }
    if (!t || Date.now() - cur.t > 900) return;
    var dy = t.clientY - cur.y;
    // 손동작이 인식되면 짧은 진동으로 알림 (앱 느낌)
    if (cur.dir === 'up' && dy < -A.swipeMinPx && !inFull()) { goFull('손동작: 위로 밀기'); }
    // 동영상 더보기 창 → 창만 닫음, 다른 창(설정 등) → 그 창이 알아서 (전체화면은 그대로)
    // 유튜브는 창 위(영상 쪽)에서 민 것은 스스로 닫음 → 같이 누르면 다시 열렸음(실제 사이트). 0.3초 뒤에도 열려 있을 때만(창 안에서 민 경우) 닫음
    else if (cur.dir === 'down' && dy > A.swipeMinPx && inFull() && cur.panel) { G.setTimeout.call(W, function () { if (fsPanel()) fsPanelClose(); else { lastGeom = ''; reportGeom(); } }, 300); log('info', '손동작: 아래로 밀기 → 동영상 더보기 창 닫음'); }
    else if (cur.dir === 'down' && dy > A.swipeMinPx && inFull() && !cur.sheet) { leaveFull('손동작: 아래로 밀기'); }
    // 웹뷰 2개(1.6+ 앱)에서는 앱이 손가락을 따라 직접 작게 만듦 (페이지는 관여하지 않음)
    else if (cur.dir === 'down' && dy > A.swipeMinPx && onWatch() && !S().role) { G.send('minimize', {}); log('info', '손동작: 아래로 밀기 → 작은 화면'); }
  }, { capture: true, passive: true });
  document.addEventListener('touchcancel', function () { T = null; holdEnd(); }, { capture: true, passive: true });

  // ---------------------------------------------------------------------------
  // 전체화면 '동영상 더보기' 창을 손가락으로 끌기 — 유튜브 앱과 같은 움직임·속도 (폴드2에서 두 앱을 녹화해 프레임별로 비교, 2026-11-25)
  //  유튜브 앱: 끄는 동안 추천 줄이 손가락을 그대로 따라감(제목 줄은 제자리), 놓으면 닫기 약 0.22초·열기 약 0.25초 감속, 제목 줄은 닫을 때 흐려지고 열 때 조금 늦게 나타남.
  //  예전 Glide: 끄는 동안 창이 안 움직이다가 손을 떼고 0.3초 뒤 ✕를 눌러 닫았고(멈칫), 열 때는 어두운 배경·제목이 한 번에 툭 나타났음.
  //  창은 유튜브 것 그대로: 위치만 잠깐 inline transform 으로 옮기고, 끝나면 유튜브 ✕·동영상 더보기 버튼으로 실제 상태를 바꾼 뒤 지움
  var PD = null, PD_EASE = 'cubic-bezier(0.2, 0, 0, 1)';
  function pdEls() { return { panel: document.querySelector('.fullscreen-controls'), top: document.querySelector('player-fullscreen-top-controls'), bg: document.querySelector('.player-controls-background') }; }
  function pdStyle(el, tr, prop, val) { if (!el) return; el.style.transition = tr; el.style.setProperty(prop, val, 'important'); }
  function pdClear(els) {
    [els.panel, els.top, els.bg].forEach(function (el) { if (el) { el.style.transition = 'none'; el.style.removeProperty('transform'); el.style.removeProperty('opacity'); } });
    G.setTimeout.call(W, function () { [els.panel, els.top, els.bg].forEach(function (el) { if (el) el.style.removeProperty('transition'); }); lastGeom = ''; reportGeom(); }, 60);
  }
  document.addEventListener('touchstart', function (e) {
    PD = null;
    if (e.touches.length !== 1 || !S().enabled || !inFull() || !onWatch()) return;
    var t = e.touches[0], panel = fsPanel();
    if (t.clientY < A.edgeTopPx) return; // 맨 위 = 알림창
    if (panel) PD = { mode: 'close', x: t.clientX, y: t.clientY, s: [], on: false };
    else if (T && T.fsUp && !(T.y > innerHeight - A.edgeBottomPx)) PD = { mode: 'open', x: t.clientX, y: t.clientY, s: [], on: false, bar: T.fsBar };
  }, { capture: true, passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!PD || e.touches.length !== 1) return;
    var t = e.touches[0], dx = t.clientX - PD.x, dy = t.clientY - PD.y;
    if (!PD.on) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      var vert = Math.abs(dy) > Math.abs(dx) * 1.4 && (PD.mode === 'close' ? dy > 0 : dy < 0);
      if (!vert || (PD.mode === 'open' && dy > -A.swipeMinPx * 0.5)) { if (!vert) PD = null; return; }
      PD.els = pdEls();
      if (!PD.els.panel) { PD = null; return; }
      if (PD.mode === 'open') { if (!fsPanelOpen()) { PD = null; return; } }
      PD.on = true; PD.y0 = t.clientY;
      PD.h = PD.els.panel.getBoundingClientRect().height || Math.round(innerHeight * 0.67);
      pdStyle(PD.els.panel, 'none', 'transform', PD.mode === 'open' ? 'translateY(' + PD.h + 'px)' : 'translateY(0px)');
      if (PD.mode === 'open') { pdStyle(PD.els.top, 'none', 'opacity', '0'); pdStyle(PD.els.bg, 'none', 'opacity', '0'); }
    }
    e.stopPropagation(); // 끄는 동안은 유튜브·다른 손동작이 같은 움직임으로 창을 또 열고 닫지 않게
    var now = Date.now();
    PD.s.push({ t: now, y: t.clientY }); while (PD.s.length > 2 && now - PD.s[0].t > 90) PD.s.shift();
    var d = t.clientY - PD.y0;
    if (PD.mode === 'close') PD.els.panel.style.setProperty('transform', 'translateY(' + Math.max(0, d) + 'px)', 'important');
    else {
      var shown = Math.min(PD.h, Math.max(0, -d));
      PD.els.panel.style.setProperty('transform', 'translateY(' + (PD.h - shown) + 'px)', 'important');
      PD.els.bg && PD.els.bg.style.setProperty('opacity', String(shown / PD.h), 'important');
    }
  }, { capture: true, passive: true });
  function pdEnd(e) {
    var p = PD;
    PD = null;
    if (!p || !p.on) return;
    if (e) e.stopPropagation();
    var els = p.els, s = p.s, last = s[s.length - 1] || { t: Date.now(), y: p.y0 }, first = s[0] || last;
    var v = (last.y - first.y) / Math.max(1, last.t - first.t); // px/ms, 아래가 +
    var d = last.y - p.y0;
    // 손을 뗄 때 G.setTimeout 쓴 다른 처리(예전 0.3초 닫기·위로 밀기 열기)가 다시 누르지 않게 T 도 지움
    T = null;
    if (p.mode === 'close') {
      if (d > p.h * 0.3 || v > 0.35) {
        pdStyle(els.panel, 'transform 220ms ' + PD_EASE, 'transform', 'translateY(' + (p.h + 8) + 'px)');
        pdStyle(els.top, 'opacity 200ms linear', 'opacity', '0');
        pdStyle(els.bg, 'opacity 200ms linear', 'opacity', '0');
        G.setTimeout.call(W, function () { if (fsPanel()) fsPanelClose(); G.setTimeout.call(W, function () { pdClear(els); }, 260); }, 220);
        log('info', '손동작: 동영상 더보기 끌어내려 닫음');
      } else {
        pdStyle(els.panel, 'transform 200ms ' + PD_EASE, 'transform', 'translateY(0px)');
        G.setTimeout.call(W, function () { pdClear(els); }, 220);
      }
    } else {
      if (-d > p.h * 0.3 || v < -0.35) {
        pdStyle(els.panel, 'transform 250ms ' + PD_EASE, 'transform', 'translateY(0px)');
        pdStyle(els.bg, 'opacity 200ms linear', 'opacity', '1');
        pdStyle(els.top, 'opacity 180ms linear 120ms', 'opacity', '1');
        G.setTimeout.call(W, function () { if (!fsPanel()) fsPanelOpen(); G.setTimeout.call(W, function () { pdClear(els); }, 60); }, 320);
        log('info', '손동작: 동영상 더보기 끌어올려 엶');
      } else {
        pdStyle(els.panel, 'transform 200ms ' + PD_EASE, 'transform', 'translateY(' + p.h + 'px)');
        pdStyle(els.bg, 'opacity 200ms linear', 'opacity', '0');
        G.setTimeout.call(W, function () { if (fsPanel()) fsPanelClose(); G.setTimeout.call(W, function () { pdClear(els); }, 260); }, 210);
      }
    }
  }
  document.addEventListener('touchend', pdEnd, { capture: true, passive: true });
  document.addEventListener('touchcancel', pdEnd, { capture: true, passive: true });

  function dist(a, b) { var x = a.clientX - b.clientX, y = a.clientY - b.clientY; return Math.sqrt(x * x + y * y); }
  function S() { return G.settings(); }

  // ===========================================================================
  // 공유: 유튜브는 브라우저 공유 기능(navigator.share)이 있으면 그걸 쓰는데 웹뷰엔 없어서 링크 복사 창만 뜸.
  // 앱이 안드로이드 공유 창을 대신 띄움 (유튜브가 시작할 때 확인하므로 문서 시작 시점에 넣어야 함)
  // ===========================================================================
  (function sharePolyfill() {
    try {
      // 이 기능을 아는 앱(1.5.0+)에서만: 예전 앱에 새 스크립트만 원격으로 오면 공유 버튼이 아무 반응 없게 되므로
      if (typeof navigator.share === 'function' || S().nativeShare !== true) return;
      var nativeLike = Function.prototype.bind.call(function share() {}, null);
      var share = G.disguise(function share(data) {
        data = data || {};
        G.send('share', { title: String(data.title || ''), text: String(data.text || ''), url: String(data.url || '') });
        return Promise.resolve();
      }, nativeLike);
      var canShare = G.disguise(function canShare(data) { return !!data && !!(data.url || data.text || data.title); }, Function.prototype.bind.call(function canShare() {}, null));
      try { Object.defineProperty(share, 'name', { value: 'share' }); Object.defineProperty(canShare, 'name', { value: 'canShare' }); } catch (e) { /* ignore */ }
      Object.defineProperty(Navigator.prototype, 'share', { value: share, configurable: true, writable: true });
      if (typeof navigator.canShare !== 'function') Object.defineProperty(Navigator.prototype, 'canShare', { value: canShare, configurable: true, writable: true });
    } catch (e) { /* ignore */ }
  })();

  // ===========================================================================
  // 반복 재생 (지금 영상 하나). 유튜브의 setLoop는 재생목록 반복이라 따로 구현.
  // 끝나기 직전에 처음으로 되돌림 → 'ended'가 안 나서 자동 다음 영상으로 넘어가지 않음.
  // 수면 타이머 '영상 끝나면'이 켜져 있으면 그쪽이 먼저(0.6초 전)에 멈춤
  // ===========================================================================
  var LP = { on: false, vid: null };
  function loopReport() { G.send('loopState', { on: LP.on, videoId: LP.vid }); }
  G.onCommand('loop', function (arg) { lpSet(!!(arg && arg.on)); });
  function lpSet(on) {
    var p = mainPlayer(), v = p && p.querySelector('video');
    LP.on = on && onWatch();
    LP.vid = LP.on ? G.currentVideoId(p) : null;
    if (v) v.loop = false; // 유튜브 플레이어와 부딪히지 않게 요소 자체 반복은 쓰지 않음
    log('info', '반복 재생 ' + (LP.on ? '켜짐 [' + LP.vid + ']' : '꺼짐'));
    loopReport();
  }
  document.addEventListener('timeupdate', function (e) {
    if (!LP.on) return;
    var v = e.target, p = mainPlayer();
    if (!p || !p.contains(v) || G.inAd() || v.paused) return;
    if (G.currentVideoId(p) !== LP.vid) { LP.on = false; LP.vid = null; loopReport(); return; } // 다른 영상으로 바뀌면 끔
    // timeupdate는 약 0.25초마다 오므로 빠른 배속에서는 끝 직전 구간을 건너뛸 수 있음 → 배속만큼 넓게
    var near = Math.max(0.35, 0.25 * v.playbackRate + 0.15);
    if (isFinite(v.duration) && v.duration > 1 && v.duration - v.currentTime < near) loopBack(p, v);
  }, true);
  function loopBack(p, v) {
    try { if (typeof p.seekTo === 'function') p.seekTo(0, true); else v.currentTime = 0; } catch (err) { v.currentTime = 0; }
    if (v.paused) v.play().catch(function () {});
  }
  // 그래도 끝까지 가 버리면(끝남) 처음으로 (유튜브의 자동 다음 영상보다 먼저)
  document.addEventListener('ended', function (e) {
    if (!LP.on) return;
    var p = mainPlayer();
    if (p && p.contains(e.target) && G.currentVideoId(p) === LP.vid) loopBack(p, e.target);
  }, true);

  // ===========================================================================
  // 전체화면 화면 잠금 (유튜브 앱처럼): 전체화면에서 조작 버튼이 보일 때 왼쪽에 자물쇠 버튼.
  // 잠그면 화면 터치가 모두 막히고, 화면을 누르면 '잠금 해제' 버튼이 잠깐 보임. 전체화면을 나가면 자동으로 풀림
  // ===========================================================================
  var LK = { on: false, btn: null, shield: null, pill: null, pillTimer: 0, ctlObs: null };
  function lockParent() { return fullscreenEl() || document.body || document.documentElement; }
  function ensureLockEls() {
    if (!LK.btn) {
      LK.btn = G.el('button', { id: 'glide-lock-btn', type: 'button', 'aria-label': '화면 잠금', 'data-glide': 'lock', hidden: '' });
      LK.btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); setLock(true); }, true);
      LK.shield = G.el('div', { id: 'glide-lock-shield', 'data-glide': 'lock', hidden: '' }, [G.el('button', { type: 'button', hidden: '', text: '잠금 해제' })]);
      LK.pill = LK.shield.firstChild;
      var block = function (e) { if (e.target === LK.pill) return; e.preventDefault(); e.stopPropagation(); };
      ['touchstart', 'touchmove', 'touchend', 'click', 'dblclick', 'pointerdown', 'pointerup', 'contextmenu'].forEach(function (t) { LK.shield.addEventListener(t, block, { capture: true, passive: false }); });
      LK.shield.addEventListener('touchend', function (e) { if (e.target !== LK.pill) showPill(); }, true);
      LK.shield.addEventListener('click', function (e) { if (e.target !== LK.pill) showPill(); }, true);
      LK.pill.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); setLock(false); }, true);
    }
    var parent = lockParent();
    if (LK.btn.parentNode !== parent) parent.appendChild(LK.btn);
    if (LK.shield.parentNode !== parent) parent.appendChild(LK.shield);
  }
  function showPill() {
    LK.pill.hidden = false;
    if (LK.pillTimer) G.clearTimeout.call(W, LK.pillTimer);
    LK.pillTimer = G.setTimeout.call(W, function () { LK.pill.hidden = true; }, 2500);
  }
  function setLock(on) {
    if (on === LK.on) return;
    if (on && !inFull()) return;
    ensureLockEls();
    LK.on = on;
    LK.shield.hidden = !on;
    LK.btn.hidden = true;
    if (on) { holdEnd(); T = null; showPill(); hint('화면 잠금', 900); } else { LK.pill.hidden = true; hint('잠금 해제', 700); }
    try { updateBrBtn(); } catch (e) { /* ignore */ }
    log('info', '화면 잠금 ' + (on ? '켜짐' : '꺼짐'));
  }
  // 유튜브 조작 버튼이 보일 때(#player-control-overlay.fadein)만 자물쇠 버튼을 보임
  function controlsShown() { var o = document.getElementById('player-control-overlay'); return !!(o && o.classList.contains('fadein')); }
  // 영상이 끝나 '다음 동영상' 화면이면 밝기·회전 버튼을 숨김: 다음 영상 썸네일·'지금 재생' 칸 위에 겹쳤음(펼친 폴드 세로 전체화면, 2026-12-18)
  function vEnded() { var p = document.getElementById('movie_player'); return !!(p && p.classList.contains('ended-mode')); }
  function updateLockBtn() {
    if (!inFull() || S().expLock !== true) { if (LK.on) setLock(false); if (LK.btn) LK.btn.hidden = true; return; }
    if (LK.on) return;
    ensureLockEls();
    LK.btn.hidden = !controlsShown();
  }
  function watchControls() {
    var o = document.getElementById('player-control-overlay');
    if (!o || (LK.ctlObs && LK.ctlObs.target === o) || typeof MutationObserver !== 'function') return;
    if (LK.ctlObs) LK.ctlObs.disconnect();
    LK.ctlObs = new MutationObserver(function () { updateLockBtn(); updateBrBtn(); });
    LK.ctlObs.observe(o, { attributes: true, attributeFilter: ['class'] });
    LK.ctlObs.target = o;
  }
  document.addEventListener('fullscreenchange', function () { watchControls(); G.setTimeout.call(W, function () { updateLockBtn(); updateBrBtn(); }, 50); });
  W.addEventListener('glide:fullstate', function () { watchControls(); updateLockBtn(); updateBrBtn(); });

  // ===========================================================================
  // 오프라인 저장: 앱이 이 영상을 '저장 표시(glide_save)'를 붙여 다시 열면, 플레이어가 재생하려고 받는 영상·소리 데이터를
  // 그대로 앱에 넘김(앱이 MP4로 합침). 주소로 직접 받는 방식은 유튜브가 막아(SABR·토큰) 자주 깨지므로 쓰지 않음.
  //  - 소리 없이 빠르게(16배속) 한 번 재생하면서 0초부터 끝까지 빈 곳 없이 모였는지 직접 계산, 빈 곳이 있으면 그리로 돌아가 채움
  //  - 화질이 중간에 바뀌면(시작 정보가 달라짐) 그 트랙을 처음부터 다시 받음 → 한 파일 안에 한 화질만
  //  - 저장 중에는 협찬 건너뛰기·채널 배속·배속 안전장치·화질 자동 맞춤이 꺼짐 (html[data-glide-capture])
  // ===========================================================================
  var CAP = null;
  var sbInfo = new WeakMap(); // SourceBuffer → { kind, pending, held, initHead, ts, trexDur }
  var mcInfo = new WeakMap(); // 음악 저장용: 소리(audio/mp4) SourceBuffer → { pending, held, initHead, ts, trexDur }
  (function capBoot() {
    var q = new URLSearchParams(location.search);
    var token = q.get('glide_save');
    if (!token || !/^[A-Za-z0-9]{6,40}$/.test(token) || location.hostname !== 'm.youtube.com' || location.pathname !== '/watch') return;
    CAP = { token: token, vid: q.get('v'), quality: q.get('glide_q') || 'hd720', attempt: Math.max(1, +(q.get('glide_try') || 1)), rate: 16,
      active: true, done: false, failed: false, acked: false, inits: {}, meta: {}, ranges: { video: [], audio: [] },
      bytes: 0, lastGrowth: Date.now(), started: Date.now(), ui: null, seeking: false, gapSeeks: 0, sentPct: 0 };
    var mark = function () { if (!CAP) return; if (document.documentElement) document.documentElement.dataset.glideCapture = '1'; else G.setTimeout.call(W, mark, 0); };
    mark();
    log('info', '오프라인 저장 시작 [' + CAP.vid + '] 화질 ' + CAP.quality + (CAP.attempt > 1 ? ' (' + CAP.attempt + '번째 시도)' : ''));
    G.send('cap:start', { token: token, vid: CAP.vid, attempt: CAP.attempt });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', capUi, { once: true }); else capUi();
    G.setTimeout.call(W, capWatchdog, 5000);
    // 앱이 이 저장을 모르면(예전 주소를 다시 연 경우 등) 저장 모드를 풀고 보통 재생으로
    G.setTimeout.call(W, function () { if (CAP && !CAP.acked && !CAP.done) { G.send('cap:error', { token: CAP.token, msg: '앱과 연결되지 않아 저장을 멈췄어요' }); capTeardown('앱이 이 저장을 알지 못함'); } }, 8000);
    capEarlyQuality();
  })();
  G.onCommand('cap:ack', function (arg) { if (CAP && arg && arg.token === CAP.token) CAP.acked = true; });
  G.onCommand('cap:abort', function () { capTeardown('앱이 저장을 멈춤'); });
  // 첫 영상 조각을 받기 전에 화질을 정해야 중간에 바뀌지 않음 → 플레이어가 준비되는 대로 바로 고름
  function capEarlyQuality() {
    var tries = 0;
    (function tick() {
      if (!CAP || CAP.inits.video || tries++ > 150) return;
      var p = mainPlayer();
      if (p && typeof p.setPlaybackQualityRange === 'function') {
        try { p.setPlaybackQualityRange(CAP.quality, CAP.quality); if (p.setPlaybackQuality) p.setPlaybackQuality(CAP.quality); } catch (e) { /* ignore */ }
      }
      G.setTimeout.call(W, tick, 100);
    })();
  }
  function capTag(sb, kind) {
    if (!CAP || !sb) return;
    sbInfo.set(sb, { kind: kind, pending: null, held: null, initHead: null, ts: 0, trexDur: 0 });
    if (kind === 'audio') CAP.hasAudio = true;
  }
  (function capHook() {
    try {
      var SBp = W.SourceBuffer && W.SourceBuffer.prototype;
      if (!SBp || !SBp.appendBuffer) return;
      var orig = SBp.appendBuffer;
      SBp.appendBuffer = G.disguise(function appendBuffer(data) {
        var r = orig.apply(this, arguments); // 브라우저가 받아들인 데이터만 저장 (용량 초과 등으로 거절되면 유튜브가 다시 넣음)
        if (CAP && CAP.active) { try { capChunk(this, data); } catch (e) { capFail('저장 중 오류: ' + e.message); } }
        else if (!CAP) { var mi = mcInfo.get(this); if (mi) { try { mcChunk(mi, data); } catch (e) { if (MC) MC.bad = true; } } }
        if (!CAP) { try { if (G.musicNow && G.musicNow() && data) mcDataAdd(data.byteLength || 0); } catch (e) { /* ignore */ } }
        return r;
      }, orig);
      // 유튜브가 넣던 조각을 취소하면(탐색 등) 덜 받은 부분은 버림
      if (SBp.abort) {
        var origAbort = SBp.abort;
        SBp.abort = G.disguise(function abort() { var i = sbInfo.get(this) || mcInfo.get(this); if (i) { i.pending = null; i.held = null; } return origAbort.apply(this, arguments); }, origAbort);
      }
    } catch (e) { /* ignore */ }
  })();

  // ---- 조각 MP4 상자 읽기 (완전한 상자만 앱에 넘김) ----
  function u32(b, o) { return ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3]; }
  function btype(b, o) { return String.fromCharCode(b[o + 4], b[o + 5], b[o + 6], b[o + 7]); }
  var KNOWN = { ftyp: 1, moov: 1, moof: 1, mdat: 1, styp: 1, sidx: 1, emsg: 1, prft: 1, free: 1, skip: 1, uuid: 1, mfra: 1, meta: 1 };
  function concat(a, b) { var c = new Uint8Array(a.length + b.length); c.set(a, 0); c.set(b, a.length); return c; }
  function sameBytes(a, b) { if (a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
  // 상자 안의 하위 상자 찾기
  function child(b, start, end, type) {
    for (var o = start; o + 8 <= end;) { var sz = u32(b, o); if (sz < 8 || o + sz > end) return -1; if (btype(b, o) === type) return o; o += sz; }
    return -1;
  }
  function children(b, start, end, type, fn) {
    for (var o = start; o + 8 <= end;) { var sz = u32(b, o); if (sz < 8 || o + sz > end) return; if (btype(b, o) === type) fn(o, sz); o += sz; }
  }
  // 시작 정보에서 시간 단위(mdhd timescale)와 기본 샘플 길이(trex) 읽기
  function readInit(info, init) {
    var mv = child(init, 0, init.length, 'moov'); if (mv < 0) return;
    var mvEnd = mv + u32(init, mv);
    var trak = child(init, mv + 8, mvEnd, 'trak');
    if (trak >= 0) {
      var mdia = child(init, trak + 8, trak + u32(init, trak), 'mdia');
      var mdhd = mdia >= 0 ? child(init, mdia + 8, mdia + u32(init, mdia), 'mdhd') : -1;
      if (mdhd >= 0) info.ts = init[mdhd + 8] === 1 ? u32(init, mdhd + 28) : u32(init, mdhd + 20);
    }
    var mvex = child(init, mv + 8, mvEnd, 'mvex');
    var trex = mvex >= 0 ? child(init, mvex + 8, mvex + u32(init, mvex), 'trex') : -1;
    if (trex >= 0) info.trexDur = u32(init, trex + 20);
  }
  // 조각(moof)의 시작·끝 시각(초)
  function fragRange(info, moof) {
    var traf = child(moof, 8, moof.length, 'traf'); if (traf < 0 || !info.ts) return null;
    var tEnd = traf + u32(moof, traf), defDur = info.trexDur, base = -1, total = 0;
    var tfhd = child(moof, traf + 8, tEnd, 'tfhd');
    if (tfhd >= 0) {
      var fl = u32(moof, tfhd + 8) & 0xffffff, o = tfhd + 16;
      if (fl & 1) o += 8; if (fl & 2) o += 4;
      if (fl & 8) defDur = u32(moof, o);
    }
    var tfdt = child(moof, traf + 8, tEnd, 'tfdt');
    if (tfdt >= 0) base = moof[tfdt + 8] === 1 ? u32(moof, tfdt + 12) * 4294967296 + u32(moof, tfdt + 16) : u32(moof, tfdt + 12);
    if (base < 0) return null;
    children(moof, traf + 8, tEnd, 'trun', function (tr) {
      var fl = u32(moof, tr + 8) & 0xffffff, n = u32(moof, tr + 12), o = tr + 16;
      if (fl & 1) o += 4; if (fl & 4) o += 4;
      var per = ((fl & 0x100) ? 4 : 0) + ((fl & 0x200) ? 4 : 0) + ((fl & 0x400) ? 4 : 0) + ((fl & 0x800) ? 4 : 0);
      if (fl & 0x100) { for (var i = 0; i < n; i++) total += u32(moof, o + i * per); } else total += n * defDur;
    });
    return [base / info.ts, (base + total) / info.ts];
  }

  // 받은 데이터를 MP4 상자 단위로 (덜 받은 상자는 다음 조각과 합침). fn 이 false 를 돌려주면 멈춤
  function boxWalk(info, data, fn) {
    var src = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    if (!src.length) return;
    var buf = info.pending ? concat(info.pending, src) : src.slice();
    var o = 0;
    while (o + 8 <= buf.length) {
      var size = u32(buf, o), type = btype(buf, o), hdr = 8;
      if (!KNOWN[type]) { // 줄이 어긋남: 다음 moof/ftyp를 찾아 다시 맞춤
        var next = -1;
        for (var i = o + 1; i + 8 <= buf.length; i++) { var t = btype(buf, i); if (t === 'moof' || t === 'ftyp') { next = i; break; } }
        if (next < 0) { o = Math.max(o, buf.length - 7); break; }
        o = next; continue;
      }
      if (size === 1) { if (o + 16 > buf.length) break; size = u32(buf, o + 8) * 4294967296 + u32(buf, o + 12); hdr = 16; }
      if (size === 0) break; // '끝까지' 크기는 유튜브가 쓰지 않음: 다음 조각과 합쳐 다시 봄
      if (size < hdr) { o += 8; continue; }
      if (o + size > buf.length) break; // 덜 받은 상자: 다음 조각과 합쳐서
      if (fn(type, buf.subarray(o, o + size)) === false) return;
      o += size;
    }
    info.pending = o < buf.length ? buf.slice(o) : null;
  }
  function capChunk(sb, data) {
    var info = sbInfo.get(sb);
    if (!info) return;
    if (G.inAd()) { info.pending = null; info.held = null; return; } // 광고 조각은 저장하지 않음
    boxWalk(info, data, function (type, box) { capBox(info, type, box); return !!(CAP && CAP.active); });
  }
  function capBox(info, type, box) {
    var kind = info.kind;
    if (type === 'ftyp') { info.initHead = box.slice(); return; }
    if (type === 'moov') {
      if (!info.initHead) return;
      var init = concat(info.initHead, box);
      info.initHead = null;
      var prev = CAP.inits[kind];
      if (prev) {
        if (sameBytes(prev, init)) return; // 같은 시작 정보를 다시 넣은 것
        return capRestart((kind === 'video' ? '영상' : '소리') + ' 화질·형식이 바뀜');
      }
      CAP.inits[kind] = init;
      readInit(info, init);
      capSend(kind === 'video' ? 1 : 2, init);
      if (kind === 'video' && CAP.attempt >= 3) { // 마지막 시도: 지금 화질로 고정해 더 바뀌지 않게
        var p = mainPlayer();
        try { var cur = p.getPlaybackQuality(); if (cur) p.setPlaybackQualityRange(cur, cur); } catch (e) { /* ignore */ }
      }
      return;
    }
    if (!CAP.inits[kind]) return; // 시작 정보 전의 조각은 쓸 수 없음
    if (type === 'moof') { info.held = box.slice(); return; }
    if (type === 'mdat' && info.held) {
      var r = fragRange(info, info.held);
      capSend(kind === 'video' ? 1 : 2, concat(info.held, box));
      info.held = null;
      if (r) { addRange(CAP.ranges[kind], r[0], r[1]); capProgress(); }
    }
  }
  function capSend(track, u8) {
    CAP.bytes += u8.length;
    CAP.lastGrowth = Date.now();
    if (S().binMsg !== false) {
      var out = new Uint8Array(u8.length + 1);
      out[0] = track; out.set(u8, 1);
      if (G.sendBinary(out.buffer)) return;
    }
    // 바이너리 메시지를 못 쓰는 웹뷰: 문자열로 (느리지만 동작)
    for (var off = 0; off < u8.length; off += 262144) {
      var part = u8.subarray(off, Math.min(u8.length, off + 262144)), bin = '';
      for (var i = 0; i < part.length; i += 32768) bin += String.fromCharCode.apply(null, part.subarray(i, i + 32768));
      G.send('capb64', { token: CAP.token, t: track, d: btoa(bin) });
    }
  }
  function addRange(list, s, e) {
    list.push([s, e]);
    list.sort(function (a, b) { return a[0] - b[0]; });
    for (var i = 0; i < list.length - 1;) {
      if (list[i + 1][0] <= list[i][1] + 0.15) { list[i][1] = Math.max(list[i][1], list[i + 1][1]); list.splice(i + 1, 1); } else i++;
    }
  }
  // 0초부터 빈 곳 없이 앱에 넘긴 끝 지점
  function coveredUntil(list) { return list.length && list[0][0] <= 0.3 ? list[0][1] : 0; }
  function capVideo() { var p = mainPlayer(); return { p: p, v: p && p.querySelector('video') }; }
  function capProgress() {
    if (!CAP || CAP.done || !CAP.active) return;
    var pv = capVideo(), v = pv.v;
    if (!v || !isFinite(v.duration) || v.duration <= 0) return;
    var d = v.duration;
    var cv = coveredUntil(CAP.ranges.video), ca = CAP.hasAudio ? coveredUntil(CAP.ranges.audio) : d;
    var upto = Math.min(cv, ca);
    if (upto > (CAP.lastUpto || 0) + 0.5) { CAP.lastUpto = upto; CAP.gapSeeks = 0; } // 앞으로 나아가면 빈 곳 재시도 횟수 초기화
    var pct = Math.min(100, Math.floor(upto / d * 100));
    capShow(pct);
    if (pct >= CAP.sentPct + 5 && pct < 100) { CAP.sentPct = pct; G.send('cap:progress', { token: CAP.token, pct: pct }); } // 앱 알림용 (5%마다)
    if (upto >= d - 0.35) return capFinish(v, d);
    // 끝까지 재생됐고 영상·소리 모두 0초부터 한 덩어리면, 소리가 영상보다 조금 먼저 끝나는 경우도 완료로
    if (v.ended && CAP.ranges.video.length === 1 && (!CAP.hasAudio || CAP.ranges.audio.length === 1) && upto >= d - 1.5) return capFinish(v, d);
    // 재생이 넘긴 구간 끝을 한참 지나쳤으면(빈 곳) 그 지점으로 돌아가 채움
    if (!CAP.seeking && (v.currentTime > upto + 3 || v.ended) && !G.inAd()) {
      if (++CAP.gapSeeks > 8) return capFail('일부 구간을 받지 못했어요');
      capSeek(Math.max(0, upto - 1));
    }
  }
  function capSeek(t) {
    var pv = capVideo();
    if (!pv.v) return;
    CAP.seeking = true;
    try { if (pv.p && typeof pv.p.seekTo === 'function') pv.p.seekTo(t, true); else pv.v.currentTime = t; } catch (e) { pv.v.currentTime = t; }
    if (pv.v.paused) pv.v.play().catch(function () {});
    G.setTimeout.call(W, function () { if (CAP) CAP.seeking = false; }, 1500);
  }
  // 재생 조건 유지: 음소거·빠른 배속, 처음 재생 때 0초부터. 다른 영상으로 넘어가면 저장 모드를 풂
  function capKeep(e) {
    if (!CAP || CAP.done || CAP.failed) return;
    var pv = capVideo(), v = pv.v, p = pv.p;
    if (!v || e.target !== v) return;
    // 광고 중에는 플레이어가 광고의 영상 ID를 알려 주므로 판단하지 않음 (진짜 이동은 주소로도 따로 확인)
    var cur = G.inAd() || G.isAdShowing(p) ? null : G.currentVideoId(p);
    if (cur && CAP.vid && cur !== CAP.vid) { G.send('cap:error', { token: CAP.token, msg: '다른 영상으로 넘어가 저장을 멈췄어요' }); return capTeardown('다른 영상으로 넘어감'); }
    if (CAP.userMuted === undefined) { try { CAP.userMuted = p && typeof p.isMuted === 'function' ? !!p.isMuted() : v.muted; } catch (err) { CAP.userMuted = false; } }
    if (!v.muted) v.muted = true;
    if (e.type === 'loadedmetadata' || e.type === 'playing') {
      // 길이는 조각 재생에서 나중에 정해질 수 있음 → 몇 초 뒤에도 끝이 없으면 실시간 방송
      if (!isFinite(v.duration) && !CAP.liveCheck) CAP.liveCheck = G.setTimeout.call(W, function () {
        var x = capVideo();
        var d = x.p && typeof x.p.getDuration === 'function' ? x.p.getDuration() : NaN;
        if (x.v && !isFinite(x.v.duration) && !(d > 0 && isFinite(d))) capFail('실시간 방송은 저장할 수 없어요');
      }, 6000);
      if (!CAP.startedAt0) { CAP.startedAt0 = true; if (v.currentTime > 0.5) capSeek(0); }
    }
    if (v.playbackRate !== CAP.rate && !G.inAd()) { try { v.playbackRate = CAP.rate; } catch (err) { /* ignore */ } }
    if (e.type === 'pause' && !v.ended) G.setTimeout.call(W, function () { if (CAP && CAP.active && !CAP.done && v.paused) v.play().catch(function () {}); }, 300);
    if (e.type === 'ended' || e.type === 'timeupdate') capProgress();
  }
  ['loadedmetadata', 'playing', 'ratechange', 'pause', 'ended', 'timeupdate', 'volumechange'].forEach(function (t) { document.addEventListener(t, capKeep, true); });
  W.addEventListener('yt-navigate-finish', function () {
    if (!CAP || CAP.done) return;
    var v = new URLSearchParams(location.search).get('v');
    if (location.pathname !== '/watch' || (v && v !== CAP.vid)) { G.send('cap:error', { token: CAP.token, msg: '다른 화면으로 이동해 저장을 멈췄어요' }); capTeardown('다른 화면으로 이동'); }
  }, true);
  function capFinish(v, d) {
    if (CAP.done) return;
    CAP.done = true; CAP.active = false;
    try { v.pause(); } catch (e) { /* ignore */ }
    capRestoreSound(v);
    capShow(100, '파일로 만드는 중…');
    if (CAP.ui) CAP.ui.cancel.hidden = true; // 여기서부터는 앱이 파일을 만드는 중이라 취소하지 않음
    log('info', '오프라인 저장: 데이터 다 받음 (' + Math.round(CAP.bytes / 1048576) + 'MB, ' + Math.round((Date.now() - CAP.started) / 1000) + '초) → 앱이 파일로 만듦');
    var pv = capVideo(), vd = null;
    try { vd = pv.p && pv.p.getVideoData && pv.p.getVideoData(); } catch (e) { /* ignore */ }
    G.send('cap:done', { token: CAP.token, vid: CAP.vid, duration: d, height: v.videoHeight, width: v.videoWidth, bytes: CAP.bytes,
      title: (vd && vd.title) || document.title.replace(/ - YouTube$/, ''), author: (vd && vd.author) || '' });
  }
  // 저장하느라 끈 소리를 되돌려 둠 (유튜브가 음소거 상태를 기억해 다음 재생이 무음이 되지 않게)
  function capRestoreSound(v, c) {
    c = c || CAP;
    if (c && c.userMuted) return; // 원래 음소거해 두었으면 그대로
    try { if (v) v.muted = false; var p = mainPlayer(); if (p && typeof p.unMute === 'function') p.unMute(); } catch (e) { /* ignore */ }
  }
  function capRestart(reason) {
    if (!CAP || !CAP.active) return;
    CAP.active = false;
    var pv = capVideo();
    try { if (pv.v) pv.v.pause(); } catch (e) { /* ignore */ }
    if (CAP.attempt >= 3) { CAP.active = true; return capFail('화질이 계속 바뀌어 저장하지 못했어요'); }
    log('info', '오프라인 저장: ' + reason + ' → 처음부터 다시 (' + (CAP.attempt + 1) + '번째 시도)');
    capShow(0, '화질을 맞추는 중… 처음부터 다시 받아요');
    G.send('cap:restart', { token: CAP.token, attempt: CAP.attempt, reason: reason });
    // 앱이 20초 안에 새로 열지 않으면 실패로 (멈춘 채 남지 않게)
    var c = CAP;
    G.setTimeout.call(W, function () { if (CAP === c && !c.done && !c.failed) { c.active = true; capFail('다시 받기를 시작하지 못했어요'); } }, 20000);
  }
  function capFail(msg) {
    if (!CAP || CAP.failed || CAP.done) return;
    CAP.failed = true; CAP.active = false;
    var pv = capVideo();
    try { if (pv.v) pv.v.pause(); } catch (e) { /* ignore */ }
    capRestoreSound(pv.v);
    log('warn', '오프라인 저장 실패: ' + msg);
    capShow(-1, msg);
    G.send('cap:error', { token: CAP.token, msg: msg });
  }
  // 저장 모드를 완전히 풂 (보통 재생으로): 화면·표시 제거, 소리·배속 원래대로
  function capTeardown(reason) {
    if (!CAP) return;
    var c = CAP;
    c.active = false;
    CAP = null;
    try { if (c.ui && c.ui.box) c.ui.box.remove(); } catch (e) { /* ignore */ }
    try { delete document.documentElement.dataset.glideCapture; } catch (e) { /* ignore */ }
    var p = mainPlayer(), v = p && p.querySelector('video');
    if (v) { try { if (v.playbackRate === c.rate) v.playbackRate = 1; } catch (e) { /* ignore */ } capRestoreSound(v, c); }
    log('info', '오프라인 저장 모드 해제 (' + reason + ')');
  }
  function capWatchdog() {
    if (!CAP || CAP.done || CAP.failed || !CAP.active) return;
    var still = Date.now() - CAP.lastGrowth;
    if (still > 90000) return capFail(CAP.bytes ? '데이터가 더 오지 않아요 (네트워크 확인)' : '영상을 불러오지 못했어요');
    G.setTimeout.call(W, capWatchdog, 5000);
  }
  G.onCommand('cap:finished', function (arg) {
    if (!CAP) return;
    if (!(arg && arg.ok) && !CAP.failed) {
      // 앱 쪽에서 실패: 페이지도 바로 멈춤 (다시 알리지는 않음)
      CAP.failed = true; CAP.active = false;
      var pv = capVideo(); try { if (pv.v) pv.v.pause(); } catch (e) { /* ignore */ }
      capRestoreSound(pv.v);
    }
    if (CAP.ui) CAP.ui.cancel.hidden = false;
    capShow(arg && arg.ok ? 100 : -1, (arg && arg.msg) || '');
  });
  // 저장 화면 (플레이어를 덮어 조작을 막고 진행률을 보여 줌)
  function capUi() {
    if (!CAP || CAP.ui) return;
    var bar = G.el('div', { 'class': 'b' }, [G.el('div', { 'class': 'f' })]);
    var cancel = G.el('button', { type: 'button', text: '취소' });
    cancel.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (!CAP) return;
      var finished = CAP.failed || CAP.done;
      if (!finished) G.send('cap:cancel', { token: CAP.token }); // 앱이 받은 데이터를 지우고 보통 화면으로 다시 엶
      var pv = capVideo(); try { if (pv.v) pv.v.pause(); } catch (err) { /* ignore */ }
      capTeardown(finished ? '닫기' : '취소');
    }, true);
    var box = G.el('div', { id: 'glide-cap', 'data-glide': 'cap' }, [
      G.el('div', { 'class': 'c' }, [G.el('div', { 'class': 't', text: '오프라인 저장 중' }), bar, G.el('div', { 'class': 'm', text: '준비 중…' }),
        G.el('div', { 'class': 'n', text: '소리 없이 빠르게 한 번 재생하며 저장해요. 다른 앱을 써도 계속돼요.' }), cancel])
    ]);
    var st = document.createElement('style');
    st.textContent = '#glide-cap{position:fixed;inset:0;z-index:2147483647;background:rgba(10,10,14,.82);display:flex;align-items:center;justify-content:center;touch-action:none}' +
      '#glide-cap .c{width:min(86vw,360px);padding:22px;border-radius:18px;background:#1c1d24;color:#eee;font:500 14px/1.45 Pretendard,Roboto,system-ui,sans-serif;text-align:center}' +
      '#glide-cap .t{font-size:17px;font-weight:800;margin-bottom:14px}#glide-cap .b{height:8px;border-radius:4px;background:#33353f;overflow:hidden}#glide-cap .f{height:100%;width:0;background:#7d8fff;transition:width .3s}' +
      '#glide-cap .m{margin-top:10px;font-weight:700}#glide-cap .n{margin-top:6px;font-size:12.5px;color:#aab}#glide-cap button{all:unset;margin-top:16px;padding:9px 22px;border-radius:20px;background:#33353f;color:#fff;font-weight:700;cursor:pointer}';
    box.appendChild(st);
    ['touchstart', 'touchmove', 'touchend', 'click', 'pointerdown'].forEach(function (t) { box.addEventListener(t, function (e) { if (e.target !== cancel) { e.stopPropagation(); if (t !== 'touchstart' && e.cancelable) e.preventDefault(); } }, { capture: true, passive: false }); });
    (document.body || document.documentElement).appendChild(box);
    CAP.ui = { box: box, fill: bar.firstChild, msg: box.querySelector('.m'), cancel: cancel, title: box.querySelector('.t') };
  }
  function capShow(pct, text) {
    if (!CAP || !CAP.ui) return;
    var u = CAP.ui;
    if (pct >= 0) u.fill.style.width = pct + '%';
    var mb = (CAP.bytes / 1048576).toFixed(1) + 'MB';
    if (pct < 0) { u.title.textContent = '저장하지 못했어요'; u.msg.textContent = text || ''; u.cancel.textContent = '닫기'; }
    else if (text) { u.msg.textContent = text; if (CAP.done && pct === 100 && /완료|저장했/.test(text)) { u.title.textContent = '저장 완료'; u.cancel.textContent = '닫기'; } }
    else u.msg.textContent = pct + '% · ' + mb;
  }

  // ===========================================================================
  // 링크로 연 영상의 음소거 자동 해제
  //   모바일 유튜브는 화면을 누르지 않고 열린 영상(다른 앱에서 연 링크, 새로고침)을 '탭하여 음소거 해제' 상태로 시작함 (브라우저 자동 재생 정책).
  //   앱 웹뷰는 소리 있는 자동 재생이 허용되므로(mediaPlaybackRequiresUserGesture=false) 유튜브의 그 버튼을 대신 눌러 줌.
  //   실기 확인(폴드5): 스크립트 click으로 유튜브 상태까지 풀림. 영상 화면의 본 플레이어만, 오프라인 저장 중(일부러 음소거)은 제외.
  //   한 영상에 한 번만 (같은 영상에서 다시 음소거 상태가 되면 그대로 둠)
  // ===========================================================================
  var unmutedFor = '';
  function autoUnmute() {
    if (!onWatch() || CAP || !S().enabled || G.inAd()) return;
    var mp = mainPlayer();
    if (mp && mp.classList.contains('ad-showing')) return;
    var b = null;
    for (var i = 0; i < A.unmuteButtons.length && !b; i++) { try { b = document.querySelector(A.unmuteButtons[i]); } catch (e) { /* ignore */ } }
    if (!b || !b.getClientRects().length) return;
    var id = new URLSearchParams(location.search).get('v') || '';
    if (id === unmutedFor) return;
    unmutedFor = id;
    b.click();
    log('info', '링크로 연 영상의 음소거를 풀었어요 (유튜브 자동 재생 음소거)');
  }
  document.addEventListener('playing', function (e) {
    var p = mainPlayer();
    if (p && e.target && p.contains(e.target)) [150, 900].forEach(function (ms) { G.setTimeout.call(W, autoUnmute, ms); });
  }, true);

  // ===========================================================================
  // 화면 테마: 유튜브 화면이 실제로 어두운지 앱에 알림 (앱이 상태 표시줄·배경색을 맞추고, 앱 테마 설정과 다르면 바로잡음)
  // ===========================================================================
  // 상단 바 색: 상태 표시줄을 같은 색으로 칠해 한 줄로 이어 보이게 (영상 화면은 위쪽 바가 검은색인데 상태 표시줄만 흰색이라 웹처럼 보였음)
  var lastTopbar = '';
  function solidColor(el) {
    if (!el) return null;
    var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(getComputedStyle(el).backgroundColor || '');
    if (!m || (m[4] !== undefined && +m[4] < 0.5)) return null; // 투명
    return [+m[1], +m[2], +m[3]];
  }
  // 영상 화면의 상단 바는 배경색이 없고, 뒤의 '앰비언트 모드' 캔버스(영상 색을 흐리게 칠함)가 비침 (실기 확인).
  // 상단 바 높이 가운데의 캔버스 색을 겹친 순서·투명도대로 합쳐 근사함 (캔버스는 2d이고 읽기 가능)
  function ambientColor() {
    var c = document.querySelector('ytm-cinematic-container-renderer');
    if (!c || !onWatch()) return null;
    var r = c.getBoundingClientRect();
    if (r.height < 10 || r.bottom < 24) return null;
    var cv = c.querySelectorAll('canvas'), rgb = null;
    for (var i = 0; i < cv.length; i++) {
      var k = cv[i], op = +getComputedStyle(k).opacity, d;
      try {
        var ctx = k.getContext('2d');
        if (!ctx || !k.width || !k.height) continue;
        var y = Math.max(0, Math.min(k.height - 1, Math.round((24 - r.top) / r.height * k.height)));
        d = ctx.getImageData(k.width >> 1, y, 1, 1).data;
      } catch (e) { continue; }
      if (!rgb) rgb = [d[0], d[1], d[2]];
      else rgb = [0, 1, 2].map(function (j) { return Math.round(rgb[j] * (1 - op) + d[j] * op); });
    }
    return rgb;
  }
  function reportTopbar() {
    if (inFull()) return;
    // 상단 바를 숨긴 영상 화면: 상태 표시줄 아래가 바로 영상이라 검게 (유튜브 앱과 같음)
    var rgb = document.documentElement.classList.contains('glide-notop') ? [0, 0, 0] : ambientColor() || solidColor(document.querySelector('ytm-mobile-topbar-renderer header.mobile-topbar-header')) || solidColor(document.querySelector('ytm-mobile-topbar-renderer')) || solidColor(document.body) || solidColor(document.documentElement);
    if (!rgb) return;
    var hex = '#' + rgb.map(function (n) { return ('0' + n.toString(16)).slice(-2); }).join('');
    if (hex === lastTopbar) return;
    lastTopbar = hex;
    G.send('topbar', { color: hex });
  }
  // 앰비언트 색은 장면 따라 바뀌고, 모바일 유튜브는 화면 이동 때 yt-navigate-finish를 보내지 않을 수 있어(영상→홈에서 어두운 색이 남았음)
  // 모든 화면에서 가끔 다시 봄 (바뀔 때만 알림. 1픽셀 읽기라 부담 적음)
  // 영상 아래 버튼 줄에 '저장(오프라인)' 버튼: 다운로드를 어디서 하는지 찾지 않아도 되게 (유튜브 앱의 '오프라인 저장' 자리)
  // 아이콘은 mask + currentColor라 라이트·다크 테마 글자색을 그대로 따름
  function chip(id, label, aria, onClick) {
    var b = document.createElement('button');
    b.id = id;
    b.type = 'button';
    b.className = 'glide-chip';
    b.setAttribute('aria-label', aria);
    b.appendChild(document.createElement('i'));
    b.appendChild(document.createTextNode(label));
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); onClick(); }, true);
    return b;
  }
  // 영상 아래 버튼 줄: 예전 모양(ytm-slim-video-action-bar-renderer)과 새 모양(yt-compactify-video-action-bar-view-model, 2026-12 유튜브 A/B 시험 —
  // 사진·구독 버튼만 있고 채널 이름·구독자 수가 없음, 버튼은 아이콘만). 두 모양 모두 Glide 채널 줄·글자 버튼을 붙임
  var ABAR = 'ytm-slim-video-action-bar-renderer, yt-compactify-video-action-bar-view-model';
  var BAR_SEL = 'ytm-slim-video-action-bar-renderer .slim-video-action-bar-actions, yt-compactify-video-action-bar-view-model .ytCompactifyVideoActionBarViewModelActionButtons';
  // 버튼 줄의 '더보기(⋯)' 버튼 칸: Glide 버튼은 그 앞에 (유튜브 앱처럼 ⋯가 맨 끝)
  function moreSlot(bar) {
    var m = bar.querySelector('button[aria-label="더보기"], button[aria-label="More actions"], button[aria-label="추가 작업"]');
    if (!m) return null;
    while (m.parentElement && m.parentElement !== bar) m = m.parentElement;
    return m.parentElement === bar ? m : null;
  }
  (function ownerFast() {
    try {
      if (role() === 'player' && document.documentElement) {
        var h = document.documentElement, want = onWatch() && S().enabled && !CAP;
        if (want && location.href !== OWN.href) { OWN.href = location.href; OWN.until = Date.now() + 4000; OWN.miss = 0; h.classList.add('glide-owner'); }
        if (!want && h.classList.contains('glide-owner')) { h.classList.remove('glide-owner'); OWN.href = ''; }
        if (want && Date.now() < (OWN.until || 0)) ensureSaveButton();
      }
    } catch (e) { /* 다음에 */ }
    G.setTimeout.call(W, ownerFast, 150);
  })();
  function ensureSaveButton() {
    if (!onWatch() || !S().enabled || CAP) return;
    var bar = document.querySelector(BAR_SEL);
    if (!bar) return;
    var slot = moreSlot(bar);
    if (S().saveButton && !bar.querySelector('#glide-save-btn')) {
      var b = chip('glide-save-btn', '오프라인 저장', '저장 (인터넷 없이 보기)', function () {
        var id = new URLSearchParams(location.search).get('v');
        if (id) { G.send('save', { videoId: id }); }
      });
      if (slot) bar.insertBefore(b, slot); else bar.appendChild(b);
    }
    if (!S().saveButton) { var oldSave = bar.querySelector('#glide-save-btn'); if (oldSave) oldSave.remove(); }
    // '저장'(재생목록에 저장): 유튜브 앱은 버튼 줄에 바로 있음, 모바일 웹은 ⋯ 메뉴 안 → 같은 자리(질문하기 다음)에 버튼, 누르면 ⋯ 메뉴의 '저장'을 대신 누름 (2026-12-02 비교)
    if (slot && !bar.querySelector('#glide-wl-btn')) {
      var wl = chip('glide-wl-btn', '저장', '재생목록에 저장', function () { var m = moreSlot(bar); menuPick(m && (m.querySelector('button') || m), '저장'); });
      var firstG = bar.querySelector('#glide-save-btn, #glide-frame-btn, #glide-row-btn');
      bar.insertBefore(wl, firstG || slot);
    }
    // 장면 저장 (1.8.6): 지금 영상 화면을 조작 버튼 없이 사진으로 (앱이 갤러리 '사진 › Glide'에 저장)
    if (role() === 'player' && !bar.querySelector('#glide-frame-btn')) {
      var fb = chip('glide-frame-btn', '장면 저장', '지금 장면을 사진으로 저장', grabFrame);
      var after = bar.querySelector('#glide-save-btn');
      if (after) bar.insertBefore(fb, after.nextSibling); else if (slot) bar.insertBefore(fb, slot); else bar.appendChild(fb);
    }
    // 순간 북마크 (2026-12-16): 장면 저장 바로 뒤
    if (role() === 'player' && !bar.querySelector('#glide-bm-btn')) {
      var bmb = chip('glide-bm-btn', '북마크', '이 순간 북마크', bmAdd), fr = bar.querySelector('#glide-frame-btn');
      if (fr) bar.insertBefore(bmb, fr.nextSibling); else if (slot) bar.insertBefore(bmb, slot); else bar.appendChild(bmb);
    }
    // 상단 바를 숨긴 영상 화면(영상 웹뷰)에서는 Glide 메뉴 버튼을 여기에
    if (document.documentElement.classList.contains('glide-notop') && !bar.querySelector('#glide-row-btn')) {
      var g = chip('glide-row-btn', 'Glide', 'Glide 메뉴', function () { G.send('openPanel', {}); });
      if (slot) bar.insertBefore(g, slot); else bar.appendChild(g);
      if (!injected) { injected = true; G.send('headerButton', { ok: true }); log('info', '영상 아래 버튼 줄에 Glide 버튼 추가'); }
    }
    // ⋯ 가 Glide 버튼보다 늦게 그려지면 앞에 끼어 있었음(새 모양, 실제 사이트) → Glide 버튼(우리 것)만 ⋯ 앞으로 옮김
    if (slot) ['glide-wl-btn', 'glide-save-btn', 'glide-frame-btn', 'glide-bm-btn', 'glide-row-btn'].forEach(function (id) {
      var c = document.getElementById(id);
      if (c && c.parentNode === bar && (slot.compareDocumentPosition(c) & 4)) bar.insertBefore(c, slot);
    });
    labelActions(bar);
    ensureOwnerRow(bar);
    subDedupe();
    if (QU) quRow();
  }
  // 지금 영상의 채널 {channelId, author}: 코어가 받아 둔 영상 정보, 없으면 플레이어 영상 정보(getPlayerResponse) — 실기: 앱 안에서 옮겨 간 영상은 코어 정보가 없었음
  function curChannel() {
    var m = G.videoMeta(G.currentVideoId());
    if (m && /^UC[\w-]{20,}$/.test(m.channelId || '')) return { channelId: m.channelId, author: m.author || '' };
    try {
      var p = mainPlayer(), r = p && p.getPlayerResponse && p.getPlayerResponse(), d = r && r.videoDetails;
      if (d && d.videoId === G.currentVideoId() && /^UC[\w-]{20,}$/.test(d.channelId || '')) return { channelId: d.channelId, author: d.author || '' };
    } catch (e) { /* ignore */ }
    return null;
  }
  // 장면 저장: 영상 요소의 지금 프레임을 그대로 그림 (조작 버튼·자막 글자 없이). 유튜브 영상은 MSE(blob:)라 캔버스가 막히지 않을 것으로 보지만
  // 막히면(보안 오류) 앱에 실패를 알림. 광고 중·영상이 아직 없으면 안 함
  function grabFrame() {
    var p = mainPlayer(), v = p && p.querySelector('video');
    if (!v || !v.videoWidth || G.inAd()) { G.send('frame', { error: v && v.videoWidth ? 'ad' : 'novideo' }); return; }
    var c = document.createElement('canvas');
    // 4K 같은 큰 영상은 폭 1920으로 줄여 저장 (앱으로 넘기는 글자 덩어리가 수 MB면 잠깐 멈칫함 — 독립 검토 반영)
    var k = Math.min(1, 1920 / v.videoWidth);
    c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
    var url;
    try { c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); url = c.toDataURL('image/jpeg', 0.93); } catch (e) { G.send('frame', { error: 'blocked' }); log('warn', '장면 저장: 영상을 그림으로 못 바꿈 ' + e.message); return; }
    var vd = null;
    try { vd = p.getVideoData && p.getVideoData(); } catch (e) { /* ignore */ }
    G.send('frame', { data: url.slice(url.indexOf(',') + 1), w: c.width, h: c.height, title: (vd && vd.title) || document.title || '', id: (vd && vd.video_id) || '', t: Math.floor(v.currentTime || 0) });
    log('info', '장면 저장 ' + c.width + 'x' + c.height + ' ' + Math.floor(v.currentTime || 0) + '초');
  }
  // 채널 줄: 유튜브 앱처럼 [사진 채널 이름 구독자 수 ......... 구독] 한 줄 (모바일 웹은 사진·구독 버튼이 버튼 줄 맨 앞에 끼어 있고 이름이 없음).
  // 유튜브 요소는 옮기지 않고(유튜브가 다시 그리면 깨짐) Glide 줄을 따로 만들어 보여 주고, 원래 사진·구독 버튼은 숨김.
  // 구독 버튼은 유튜브 구독 버튼을 대신 누름(구독 취소 확인 창 등 유튜브 동작 그대로). 글자·상태는 유튜브 버튼을 따라감
  var OWN = { miss: 0, href: '' };
  // 새 모양의 채널 사진(유튜브 버튼)을 누르면 유튜브가 영상 웹뷰 안에서 채널로 옮겨 감 → 이름을 누를 때와 같이 Glide 채널 링크로
  W.addEventListener('click', function (e) {
    var t = e.target, h = t && t.closest && t.closest('yt-compactify-video-action-bar-view-model yt-channel-bar-header-view-model');
    var link = h && document.querySelector('#glide-owner .gw-ch');
    if (!link || link.getAttribute('href') === '#') return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    link.click();
  }, true);
  function ensureOwnerRow(bar) {
    var host = bar.closest(ABAR);
    var compact = !!host && host.tagName === 'YT-COMPACTIFY-VIDEO-ACTION-BAR-VIEW-MODEL';
    var icon = compact ? host.querySelector('yt-channel-bar-header-view-model') : bar.querySelector('a.slim-video-owner-icon');
    var subWrap = compact ? host.querySelector('yt-subscribe-button-view-model') : bar.querySelector('.slim-subscribe-button');
    var row = document.getElementById('glide-owner');
    if (!host) return;
    if (!icon) {
      // 사진(채널 정보)이 끝내 없는 영상이면 비워 둔 자리를 거둠 (잠깐 빠진 것은 그대로 둠)
      if (!row || !row.isConnected) { if (!OWN.miss) OWN.miss = Date.now(); else if (Date.now() - OWN.miss > 2500) document.documentElement.classList.remove('glide-owner'); }
      return;
    }
    OWN.miss = 0;
    // '김치와 마라탕, 구독자 1.46만명. 채널로 이동합니다.' → 이름, 구독자 수 (유튜브 앱은 '1.46만'처럼 짧게)
    var m = /^(.*?),?\s*구독자\s*([\d.,]+\s*[천만억]?)\s*명/.exec(icon.getAttribute('aria-label') || '');
    var en = !m && /^(.*?),?\s*([\d.,]+[KMB]?)\s*subscribers/i.exec(icon.getAttribute('aria-label') || '');
    var name = m ? m[1] : en ? en[1] : (icon.getAttribute('aria-label') || '').split(',')[0];
    var count = m ? m[2] : en ? en[2] : '';
    // 구독자 수 옆 올린 때('1.46만 · 3일 전')는 뺌 (2026-12-04 사용자: 시간이 잘못 나옴 → 삭제)
    var img = icon.querySelector('img'), src = img && img.getAttribute('src');
    var vm0 = compact ? curChannel() : null;
    var href = icon.getAttribute('href') || (vm0 && vm0.channelId ? '/channel/' + vm0.channelId : '#');
    var subBtn = subWrap && subWrap.querySelector('button');
    var subText = subBtn ? (subBtn.textContent || '').trim() : '';
    if (!row || row.parentNode !== host) {
      if (row) row.remove();
      // 새 모양의 채널 사진은 링크가 아닌 유튜브 버튼이라 주소가 없음 → 채널 ID 로 만든 주소(예전 모양처럼 링크 가로채기가 둘러보기로 보냄)
      var a = G.el('a', { 'class': 'gw-ch', href: href }, [G.el('img', { alt: '' }), G.el('b'), G.el('span')]);
      var sb = G.el('button', { type: 'button', 'class': 'gw-sub' });
      sb.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var real = document.querySelector('ytm-slim-video-action-bar-renderer .slim-subscribe-button button, yt-compactify-video-action-bar-view-model yt-subscribe-button-view-model button');
        // 구독 중이면 유튜브 앱처럼 알림·구독 취소 아래 창 (예전엔 바로 '구독을 취소하시겠습니까?')
        if (real && /^(구독중|Subscribed)$/i.test((real.textContent || '').trim())) { subSheet(real); return; }
        if (real) real.click();
        G.setTimeout.call(W, function () { ensureSaveButton(); }, 400);
      }, true);
      // 🔔 새 영상 알림 (Glide, 1.8.6): 이 채널에 새 영상이 올라오면 폰 알림 (유튜브 구독·알림과 별개, 앱이 2시간마다 확인)
      var bell = G.el('button', { type: 'button', 'class': 'gw-bell', 'aria-label': '새 영상 알림' }, [G.el('i')]);
      bell.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var m = curChannel();
        if (!m) { log('warn', '새 영상 알림: 채널 ID를 아직 모름'); return; }
        G.send('notifyToggle', { id: m.channelId, name: m.author || (row.querySelector('.gw-ch b') || {}).textContent || '' });
      }, true);
      row = G.el('div', { id: 'glide-owner' }, [a, bell, sb]);
      host.insertBefore(row, host.firstChild);
    }
    var vm = curChannel();
    var bellOn = !!vm &&(S().notifyChannels || []).some(function (x) { return x && x.id === vm.channelId; });
    var bellBtn = row.querySelector('.gw-bell');
    if (bellBtn) { bellBtn.hidden = !vm; bellBtn.setAttribute('aria-pressed', String(bellOn)); bellBtn.setAttribute('aria-label', bellOn ? '새 영상 알림 끄기' : '새 영상 알림 켜기'); }
    var link = row.firstChild;
    if (link.getAttribute('href') !== href) link.setAttribute('href', href);
    if (src && link.firstChild.getAttribute('src') !== src) link.firstChild.setAttribute('src', src);
    if (link.children[1].textContent !== name) link.children[1].textContent = name;
    if (link.children[2].textContent !== count) link.children[2].textContent = count;
    var sbtn = row.lastChild;
    sbtn.hidden = !subBtn;
    if (subBtn && sbtn.textContent !== subText) sbtn.textContent = subText || '구독';
    sbtn.className = 'gw-sub' + (subBtn && !/^(구독|Subscribe)$/i.test(subText) ? ' on' : '');
    var cm = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(host).color);
    var dk = !!cm && (+cm[1] + +cm[2] + +cm[3]) / 3 > 128; // 글자색이 밝으면 어두운 테마
    if (row.classList.contains('d') !== dk) row.classList.toggle('d', dk);
    document.documentElement.classList.add('glide-owner');
  }
  // 유튜브 버튼에 글자 붙이기 (좋아요 수·공유·질문하기). 이미 붙였으면 좋아요 수만 갱신
  function labelActions(bar) {
    var like = bar.querySelector('like-button-view-model button');
    var dislike = bar.querySelector('dislike-button-view-model button');
    if (like) {
      var n = likeCount(like);
      if (n && like.getAttribute('data-glide-label') !== n) like.setAttribute('data-glide-label', n);
      // 유튜브가 버튼 하나만 다시 그리기도 해서(실기: 싫어요만 새 요소) 둘을 따로 확인
      if (dislike && like.getAttribute('data-glide-pill') !== 'l') like.setAttribute('data-glide-pill', 'l');
      if (dislike && dislike.getAttribute('data-glide-pill') !== 'r') dislike.setAttribute('data-glide-pill', 'r');
    }
    var names = { '공유': '공유', 'Share': '공유', '질문하기': '질문하기', 'Ask': '질문하기', '재생목록에 저장': '저장', 'Save to playlist': '저장', '신고': '신고', 'Report': '신고' };
    var bs = bar.querySelectorAll('button-view-model > button[aria-label]');
    for (var i = 0; i < bs.length; i++) {
      var t = names[bs[i].getAttribute('aria-label')];
      if (t && bs[i].getAttribute('data-glide-label') !== t) bs[i].setAttribute('data-glide-label', t);
    }
  }
  // 제목 아래 정보 줄 (2026-11-26 폰에서 유튜브 앱과 비교): 모바일 웹은 '@채널아이디 · 좋아요 N개 · 조회수 · 날짜'라 좁은 화면에서 날짜가 '더보기'에 잘렸음.
  // 유튜브 앱은 '조회수 · 날짜 · #태그'만. → 채널 줄(이름)·좋아요 버튼과 겹치는 @아이디·좋아요 수를 숨기고, 날짜는 채널 줄에 이미 보일 때(사용자 요청 2026-11-23)만 숨김
  function subDedupe() {
    // 채널 줄 날짜가 좁은 화면에서 '…'로 잘리면(폴드 바깥 화면 320px, 알림 종 + 구독 버튼) 날짜가 어디에도 안 보이므로 그때는 정보 줄 날짜를 남김
    var row = document.getElementById('glide-owner'), cnt = row && row.querySelector('.gw-ch span');
    var ownTxt = cnt && cnt.scrollWidth <= cnt.clientWidth + 1 ? cnt.textContent || '' : '';
    var ss = document.querySelectorAll('.ytVideoSubtitleViewModelSubtitleContent > .ytVideoSubtitleViewModelSubstring');
    for (var i = 0; i < ss.length; i++) {
      var t = (ss[i].textContent || '').trim(), dup = false;
      if (/^@\S+$/.test(t) || /^좋아요\s/.test(t) || /^[\d.,]+[KMB]?\s+likes?$/i.test(t)) dup = true;
      else if (/^(방금|오늘|\d+\s*(초|분|시간|일|주|개월|년)\s*전)$/.test(t) && ownTxt.indexOf(t) >= 0) dup = true;
      if (dup !== ss[i].hasAttribute('data-glide-dup')) { if (dup) ss[i].setAttribute('data-glide-dup', ''); else ss[i].removeAttribute('data-glide-dup'); }
    }
  }
  // 좋아요 수: 영상 정보 줄의 '좋아요 2.6천개'를 그대로, 없으면 버튼 설명의 숫자를 유튜브 앱처럼 줄여서
  function likeCount(btn) {
    var subs = document.querySelectorAll('.ytVideoSubtitleViewModelHost span');
    for (var i = 0; i < subs.length; i++) {
      var m = /^좋아요\s*(.+?)개?$/.exec((subs[i].textContent || '').trim());
      if (m) return m[1];
    }
    var d = /([\d,]+)/.exec(btn.getAttribute('aria-label') || '');
    if (!d) return '';
    var n = +d[1].replace(/,/g, '');
    if (!isFinite(n)) return '';
    if (n < 1000) return String(n);
    if (n < 10000) return (Math.floor(n / 100) / 10) + '천';
    if (n < 1e8) return (n < 1e5 ? Math.floor(n / 1000) / 10 : Math.floor(n / 1e4)) + '만';
    return (Math.floor(n / 1e7) / 10) + '억';
  }
  // 버튼 줄 옆으로 넘기기: 글자를 붙여 줄이 화면보다 길어졌는데, 유튜브의 영상 아래 영역 처리기(.watch-below-the-player ontouchmove)가
  // 모든 손가락 움직임을 preventDefault 해서 웹 엔진이 옆으로 넘기지 않았음 (실기 확인) → 이 줄에서 시작한 가로 움직임은 Glide가 직접 넘김
  var RS = null;
  var rsGlide = 0; // 관성 세대: 다시 잡으면 앞 관성을 멈춤 (손가락과 번갈아 움직여 떨렸음 — 전수조사 반영)
  W.addEventListener('touchstart', function (e) {
    RS = null;
    rsGlide++;
    var t = e.target, bar = t && t.closest ? t.closest(BAR_SEL) : null;
    if (!bar || e.touches.length !== 1 || bar.scrollWidth <= bar.clientWidth + 2) return;
    var p = e.touches[0];
    RS = { bar: bar, x: p.clientX, y: p.clientY, sl: bar.scrollLeft, dir: null, lx: p.clientX, lt: Date.now(), v: 0 };
  }, { capture: true, passive: true });
  W.addEventListener('touchmove', function (e) {
    if (!RS || !e.touches[0]) return;
    var p = e.touches[0], dx = p.clientX - RS.x, dy = p.clientY - RS.y;
    if (!RS.dir) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      RS.dir = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (RS.dir !== 'x') return;
    RS.bar.scrollLeft = RS.sl - dx;
    var now = Date.now();
    RS.v = (p.clientX - RS.lx) / Math.max(1, now - RS.lt);
    RS.lx = p.clientX; RS.lt = now;
  }, { capture: true, passive: true });
  W.addEventListener('touchend', function () {
    var r = RS; RS = null;
    if (!r || r.dir !== 'x' || Date.now() - r.lt > 80) return;
    var v = r.v * 16; // 튕긴 속도만큼 조금 더 미끄러짐
    var gen = ++rsGlide;
    (function glide() {
      if (gen !== rsGlide || Math.abs(v) < 0.5) return;
      r.bar.scrollLeft -= v; v *= 0.92;
      W.requestAnimationFrame(glide);
    })();
  }, { capture: true, passive: true });

  // 영상 웹뷰의 영상 화면이면 상단 바를 숨김 (유튜브 앱처럼). 둘러보기 웹뷰·예전 앱(role 없음)·전체화면은 그대로
  // 다 본 영상 숨기기를 적용할 화면: 홈·구독(둘러보기), 영상 아래 추천(영상 화면). 화면을 옮길 때마다 바로 다시 판단
  function updateHideWatched() {
    var p = location.pathname;
    var on = !!S().enabled && S().hideWatched !== false && onYT() && (p === '/' || p === '/feed/subscriptions' || p === '/watch');
    var h = document.documentElement;
    if (h && h.classList.contains('glide-hw') !== on) h.classList.toggle('glide-hw', on);
  }
  ['yt-navigate-start', 'yt-navigate-finish', 'popstate', 'yt-page-data-updated'].forEach(function (n) { W.addEventListener(n, function () { try { updateHideWatched(); } catch (e) { /* ignore */ } }, true); });
  G.onSettings(function () { try { updateHideWatched(); } catch (e) { /* ignore */ } });
  function updateNoTop() {
    updateHideWatched();
    var on = !!S().enabled && role() === 'player' && onWatch();
    var h = document.documentElement;
    if (h && h.classList.contains('glide-notop') !== on) { h.classList.toggle('glide-notop', on); resized(); }
  }
  var APPVIS = true; // 앱이 화면에 보이는지 (앱이 'appvis'로 알림. 화면 꺼짐·다른 앱에서는 반복 확인을 쉼)
  // 앱이 안 보이는 채로 불러온 영상 화면 (위젯 ▶ 로 새로 연 곡): 앱을 한 번 열기 전까지 유튜브 앱 안 이동(SPA)이 플레이어에 새 곡을 넣지 않아
  // 다음 곡이 앞 곡에 멈춰 있다가 2.5초 뒤 다시 불러오기로 약 4.5초 걸렸음 (2026-12-12 폰) → 그동안은 다음 곡을 새로 불러옴 (약 1~2초)
  var BG_BORN = false;
  G.onCommand('appvis', function (arg) {
    APPVIS = !(arg && arg.on === false);
    if (!APPVIS && performance.now() < 5000) BG_BORN = true; else if (APPVIS) BG_BORN = false;
    // 코어의 듣기 모드가 '앱이 안 보이는 중'을 알 수 있게 표시 (코어는 이 명령을 직접 받지 않음)
    if (document.documentElement) { if (APPVIS) document.documentElement.removeAttribute('data-glide-bg'); else document.documentElement.setAttribute('data-glide-bg', ''); }
    G.setTimeout.call(W, ensureLiveChat, 0);
  });
  (function topbarLoop() {
    // 문서 시작 직후에는 <html> 요소가 아직 없을 수 있음: 여기서 오류가 나면 이 아래 스크립트 전체가 실행되지 않음 (테스트 브라우저에서 확인)
    // 오류가 한 번 나면 다시 예약되지 않아 상단 바·버튼 줄·채널 줄 갱신이 영영 멈췄을 수 있음 → try (전수조사 반영)
    try { if (APPVIS && document.documentElement && !document.documentElement.classList.contains('glide-pip')) {
      updateNoTop();
      reportTopbar();
      reportPull();
      reportGeom();
      ensureSaveButton();
      if (CS && onWatch() && role() === 'player') { csWatch(); csEnsure(); } // CS는 아래에서 만들어짐(첫 실행 때는 아직 없음)
    } } catch (e) { /* 다음 회차에 다시 */ }
    G.setTimeout.call(W, topbarLoop, onWatch() ? 1500 : 1000);
  })();
  // ---------------------------------------------------------------------------
  // 당겨서 새로고침: 앱이 웹뷰를 당김 동작으로 감싸고, 페이지는 '지금 당겨도 되는지'만 알림 (바뀔 때만).
  // 맨 위일 때, 영상·쇼츠 화면이 아닐 때, 메뉴·대화상자·검색창이 열려 있지 않을 때만
  // ---------------------------------------------------------------------------
  var lastPull = null, pullTick = false;
  function pullable() {
    // 추천 탭이 열려 있으면 그 목록이 맨 위일 때 (당기면 추천을 새로 고름)
    if (REC && REC.open) return !!S().enabled && !REC.editor && !!REC.el && REC.el.scrollTop <= 0;
    if (GM && GM.open) return !!S().enabled && !!GM.el && GM.el.scrollTop <= 0 && !GM.dragging && !GM.hsw && !GM.menu;
    if (!S().enabled || !onYT() || onWatch() || location.pathname.indexOf("/shorts/") === 0 || inFull() || LK.on) return false;
    if ((W.scrollY || (document.scrollingElement && document.scrollingElement.scrollTop) || 0) > 0) return false;
    return !anySheet();
  }
  // 메뉴·대화상자·검색창·댓글 같은 아래 창이 열려 있는지.
  // 같은 이름의 빈 껍데기가 여럿 있을 수 있어(bottom-sheet-container) 모두 보고, 하나라도 화면에 있으면 열림
  // 화면에 실제로 열린 창만 (목록마다 있는 ⋮ 버튼 껍데기(ytm-bottom-sheet-renderer 48x48)는 창이 아님 → 크기·보임으로 거름)
  function openSheets() {
    var out = [];
    // 추천 탭·주제 편집 창도 '열린 창': 앱의 뒤로 가기가 먼저 닫게
    if (QU && QU.sheet) out.push(QU.sheet);
    if (SUBS && SUBS.el) out.push(SUBS.el);
    var rm = document.getElementById('glide-rec-menu');
    if (rm) out.push(rm);
    if (SG && SG.sheet) out.push(SG.sheet.box);
    if (BM && BM.sheet) out.push(BM.sheet.box);
    if (BM && BM.note) out.push(BM.note.box);
    if (REC && REC.editor) out.push(REC.editor);
    else if (REC && REC.open && REC.el) out.push(REC.el);
    if (GM && GM.open && GM.el) out.push(GM.el);
    if (GM && GM.menu) out.push(GM.menu.sh);
    if (GM && GM.sug) out.push(GM.sug);
    var fp = fsPanel(); if (fp) out.push(fp);
    for (var i = 0; i < A.pullBlockers.length; i++) {
      var els = [];
      try { els = document.querySelectorAll(A.pullBlockers[i]); } catch (e) { continue; }
      for (var j = 0; j < els.length; j++) {
        var el = els[j], r = el.getBoundingClientRect();
        if (r.width < 120 || r.height < 40 || r.bottom <= 0 || r.top >= innerHeight) continue;
        if (getComputedStyle(el).visibility === 'hidden') continue;
        out.push(el);
      }
    }
    return out;
  }
  function anySheet() { return openSheets().length > 0; }
  // (2026-11-26 폰 프로파일: 홈을 스크롤하는 동안 0.08초마다 geom 알림이 openSheets 를 두 번 불러, 목록 항목마다 있는 ⋮ 껍데기의 위치를 재느라
  // 배치 계산을 강제했음 → 스크롤 잔렉) 스크롤 중에는 창이 새로 열리지 않으므로 0.6초 안의 결과를 다시 씀. 멈춰 있으면 늘 새로
  var SHC = { t: 0, v: null, scrollAt: 0 };
  function openSheetsLite() {
    var now = Date.now();
    if (now - SHC.scrollAt < 250 && SHC.v && now - SHC.t < 600) return SHC.v;
    SHC.v = openSheets(); SHC.t = now;
    return SHC.v;
  }
  // 앱의 뒤로 가기: 열린 창(댓글·설명·메뉴·검색)부터 닫음 (유튜브 앱과 같음)
  // ===========================================================================
  // 창을 아래로 휙 밀면 닫힘 (2026-11-21, 사용자: "모든 팝업창에서 아래로 확 슬라이드하면 내려가야 하는데 안 내려가는 경우가 많음").
  // 유튜브 웹은 창 위쪽 손잡이에서만 끌어 닫거나 아예 안 닫히는 창이 많음 → 창 안 어디서든 빠르게 아래로 밀면 닫음(유튜브 앱처럼).
  //  - 창 안 목록이 내려가 있으면(scrollTop > 0) 그 밀기는 목록 올리기 몫이라 닫지 않음
  //  - 유튜브가 스스로 닫는 창도 있어 0.3초 뒤에도 열려 있을 때만 닫음 (같이 닫으면 두 번 눌려 다시 열렸음 — 동영상 더보기 창에서 겪음)
  //  - 검색 중 상단 바·추천 탭 화면은 창이 아님(제외), 전체화면 동영상 더보기 창은 손동작 쪽에서 따로 처리
  // ===========================================================================
  // 댓글·설명 창(ytm-engagement-panel)을 천천히 끌다 놓을 때: 유튜브 앱 21.47은 창 높이의 약 60%(1000px/1650)까지 끌어도 제자리로 돌아가고
  // 거의 바닥까지(약 80%) 끌어야 닫힘. 모바일 웹은 320px만 끌어도 닫았음 (폴드2 실측, 2026-11-25).
  // → 느리게 놓았고 70% 미만이면 웹에 손 뗌을 넘기지 않고, 시작 위치로 되돌린 움직임 + 손 뗌을 대신 보내 웹이 제자리로 돌리게 함. 빠르게 쓸면 그대로(닫힘)
  var ED = null, edSynth = false;
  // 넓은 가로 화면(Glide '넓은 가로 화면' 규칙과 같은 조건)과 그때 오른쪽에 붙은 옆 칸(댓글·설명 창)
  function wideLand() { if (!wideLand.mq) wideLand.mq = W.matchMedia('(min-width:931px) and (orientation:landscape)'); return wideLand.mq.matches; }
  function sideCol(el) { return !!(el && el.matches && el.matches('ytm-engagement-panel') && wideLand() && el.getBoundingClientRect().left > 40); }
  function edPanelOf(t) { var p = t && t.closest && t.closest('ytm-engagement-panel'); return p && p.getClientRects().length ? p : null; }
  W.addEventListener('touchstart', function (e) {
    if (edSynth) return;
    ED = null;
    if (!S().enabled || !onYT() || e.touches.length !== 1) return;
    var p = edPanelOf(e.target);
    if (!p || sideCol(p)) return;
    var t = e.touches[0];
    ED = { el: p, target: e.target, id: t.identifier, x: t.clientX, y: t.clientY, s: [{ t: Date.now(), y: t.clientY }], top: p.getBoundingClientRect().top, scrolled: false };
  }, { capture: true, passive: true });
  W.addEventListener('touchmove', function (e) {
    if (edSynth || !ED) return;
    var t = e.touches[0], now = Date.now();
    if (!t) return;
    ED.s.push({ t: now, y: t.clientY }); while (ED.s.length > 2 && now - ED.s[0].t > 100) ED.s.shift();
    if (!ED.scrolled && flScrolled(e.target, ED.el)) ED.scrolled = true;
  }, { capture: true, passive: true });
  W.addEventListener('touchend', function (e) {
    if (edSynth) return;
    var d = ED; ED = null;
    if (!d || d.scrolled || !e.changedTouches[0] || e.touches.length) return;
    var t = e.changedTouches[0], dy = t.clientY - d.y;
    var a = d.s[0], b = d.s[d.s.length - 1], v = (b.y - a.y) / Math.max(1, b.t - a.t);
    var h = innerHeight - d.top;
    // (웹은 창 겉 상자(ytm-engagement-panel)는 그대로 두고 안쪽을 옮김 → 창 위치로 '끄는 중'을 판단할 수 없음)
    if (dy < 40 || v > 0.5 || dy > h * 0.7) return;
    e.stopImmediatePropagation(); e.stopPropagation();
    edSynth = true;
    try {
      var mk = function (y) { return new Touch({ identifier: d.id, target: d.target, clientX: t.clientX, clientY: y, pageX: t.clientX, pageY: y + scrollY, screenX: t.screenX, screenY: t.screenY - (t.clientY - y) }); };
      var back = mk(d.y);
      d.target.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, cancelable: true, composed: true, touches: [back], targetTouches: [back], changedTouches: [back] }));
      d.target.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, composed: true, touches: [], targetTouches: [], changedTouches: [back] }));
    } catch (x) { /* ignore */ }
    edSynth = false;
    log('info', '댓글·설명 창 천천히 끌다 놓음 → 제자리 (유튜브 앱처럼, ' + Math.round(dy) + 'px)');
  }, { capture: true, passive: false });

  var FL = null;
  function flSheetOf(target) {
    // 손잡이(≡)·진행 막대를 잡은 끌기는 창 닫기 아님. 음악 탭 아래 창은 스스로 밀어 닫음
    if (target.closest && target.closest('.qd, .pl-hdl, .gm-sheet, #glide-mp')) return null;
    var open = openSheets();
    for (var i = open.length - 1; i >= 0; i--) {
      var el = open[i];
      if (REC && el === REC.el) continue;
      if (GM && el === GM.el) continue;
      if (el.matches && el.matches('.mobile-topbar-header, ytm-search, .fullscreen-controls')) continue;
      // 넓은 가로 화면의 옆 댓글·설명 칸은 아래 창이 아님 (목록을 빠르게 쓸면 닫혔음). 머리 줄(제목·✕)에서 시작한 빠른 쓸기만 닫음 — 유튜브 앱과 같음 (2026-12-18 폴드5 가로 실기)
      if (sideCol(el) && !(target.closest && target.closest('.engagement-panel-section-list-header'))) continue;
      if (el.contains(target)) return el;
    }
    return null;
  }
  function flScrolled(target, sheet) {
    for (var e = target; e && e !== sheet.parentNode; e = e.parentElement) {
      if (e.scrollTop > 2 && e.scrollHeight > e.clientHeight + 4) return true;
    }
    return false;
  }
  function flClose(el) {
    if (SUBS && el === SUBS.el) { subSheetClose(); return; }
    if (QU && el === QU.sheet) { quSheetClose(); return; }
    if (BM && BM.note && el === BM.note.box) { bmNoteClose(); return; }
    if (BM && BM.sheet && el === BM.sheet.box) { bmClose(); return; }
    if (REC && el === REC.editor) { recEditorClose(); return; }
    if (el.id === 'glide-rec-menu') { recMenuClose(); return; }
    var b = el.querySelector('button[aria-label="닫기"], button[aria-label="Close"]');
    if (b) { b.click(); return; }
    var scrims = document.querySelectorAll('ytw-scrim, .ytWebScrimHost, .bottom-sheet-overlay, .modal-overlay');
    for (var k = scrims.length - 1; k >= 0; k--) if (scrims[k].getClientRects().length) { scrims[k].click(); return; }
    var cancel = [].filter.call(el.querySelectorAll('button'), function (x) { return /^(취소|Cancel)$/.test((x.textContent || '').trim()); })[0];
    if (cancel) { cancel.click(); return; }
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
  }
  // 창이 열렸는데 앱이 아직 '당겨서 새로고침 가능'으로 알고 있으면 아래로 미는 손가락을 앱(새로고침)이 가져가 창이 안 내려가고 목록이 새로고침됐음(실기).
  // 1초마다 알리던 것을 창을 여는 탭 직후·손가락이 닿는 순간에도 바로 알림
  W.addEventListener('click', function () {
    [120, 350, 700].forEach(function (ms) { G.setTimeout.call(W, function () { try { reportPull(); } catch (x) { /* ignore */ } }, ms); });
  }, true);
  document.addEventListener('touchstart', function (e) {
    try { if (lastPull && !pullable()) reportPull(); } catch (x) { /* ignore */ }
    FL = null;
    if (!S().enabled || !onYT() || e.touches.length !== 1 || !e.target || !e.target.closest) return;
    var sheet = flSheetOf(e.target);
    if (!sheet) return;
    var t = e.touches[0];
    FL = { el: sheet, x: t.clientX, y: t.clientY, t: Date.now(), scrolled: flScrolled(e.target, sheet) };
  }, { capture: true, passive: true });
  document.addEventListener('touchmove', function (e) {
    // 밀기 도중 목록이 굴러 내려가 있으면(위로 갔다 내려온 경우) 닫기 아님
    if (FL && !FL.scrolled && e.target && flScrolled(e.target, FL.el)) FL.scrolled = true;
  }, { capture: true, passive: true });
  document.addEventListener('touchend', function (e) {
    var f = FL; FL = null;
    if (!f || f.scrolled || !e.changedTouches[0]) return;
    var t = e.changedTouches[0], dy = t.clientY - f.y, dx = t.clientX - f.x, ms = Date.now() - f.t;
    // 빠른 아래 밀기: 70px 넘게, 0.4px/ms 넘게, 세로 위주
    if (dy < 70 || ms > 600 || dy / Math.max(ms, 1) < 0.4 || Math.abs(dx) > dy * 0.7) return;
    var el = f.el;
    G.setTimeout.call(W, function () {
      if (!el.isConnected || !el.getClientRects().length) return;
      var r = el.getBoundingClientRect();
      if (r.height < 40 || r.top >= innerHeight) return;
      if (openSheets().indexOf(el) < 0) return; // 유튜브가 이미 닫음
      flClose(el);
      lastGeom = ''; G.setTimeout.call(W, function () { lastGeom = ''; reportGeom(); }, 450);
      log('info', '창 아래로 밀기 → 닫음 (' + (el.tagName || '').toLowerCase() + ')');
    }, 300);
  }, { capture: true, passive: true });

  // 홈 탭으로 (유튜브 앱처럼 탭 첫 화면에서 뒤로 가기 = 홈 탭). 아래 메뉴의 홈 칸을 누름 (앱 안 이동, 보던 자리 기억 그대로)
  function goHomeTab() {
    if (location.pathname === '/') return true;
    var items = [].slice.call(document.querySelectorAll('ytm-pivot-bar-item-renderer'));
    var home = items.filter(function (x) { return /^(홈|Home)$/.test(((x.querySelector('.pivot-bar-item-title') || {}).textContent || '').trim()); })[0] || items[0];
    var t = home && (home.querySelector('.pivot-bar-item-tab') || home);
    if (!t) return false;
    t.click();
    return true;
  }
  G.onCommand('goHome', function () { if (role() === 'browse') goHomeTab(); }); // 못 누르면 앱이 0.9초 뒤 홈을 바로 불러옴
  var SSO = { busy: false };
  function sheetSlideOut(then) {
    if (SSO.busy) return false;
    var hs = [].filter.call(document.querySelectorAll('bottom-sheet-container .ytSpecBottomSheetLayoutHost'), function (h) { return h.getBoundingClientRect().height > 40 && !h.closest('html.glide-cmauto') && !h.closest('html.glide-cmpop') && !h.closest('html.glide-lpop'); });
    var h = hs[hs.length - 1];
    if (!h || !h.animate) return false;
    SSO.busy = true;
    var anims = [];
    try { anims.push(h.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(100%)' }], { duration: 130, easing: 'cubic-bezier(.3,0,1,1)', fill: 'forwards' })); } catch (e) { /* ignore */ }
    var sc = h.closest('bottom-sheet-container'); sc = sc && sc.querySelector('ytw-scrim, .ytWebScrimHost');
    if (sc && sc.animate) { try { anims.push(sc.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, fill: 'forwards' })); } catch (e) { /* ignore */ } }
    // 유튜브는 닫은 창 요소를 다시 씀 → 닫힌 뒤 움직임을 걷어 내야 다음 창이 보임 (독립 검토)
    G.setTimeout.call(W, function () { try { then(); } finally { SSO.busy = false; G.setTimeout.call(W, function () { anims.forEach(function (a) { try { a.cancel(); } catch (e) { /* ignore */ } }); }, 250); } }, 130);
    return true;
  }
  // 어두운 막을 눌러 닫을 때도 내려가며
  W.addEventListener('click', function (e) {
    if (SSO.busy || SSO.pass) return;
    var t = e.target, sc = t && t.closest && t.closest('bottom-sheet-container ytw-scrim, bottom-sheet-container .ytWebScrimHost');
    if (!sc) return;
    var target = t;
    if (!sheetSlideOut(function () { SSO.pass = true; try { target.click(); } finally { SSO.pass = false; } })) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
  }, true);
  G.onCommand('closeSheet', function closeSheetCmd() {
    // 앱은 닫기를 보내며 '닫힘'으로 바꿔 둠 → 어떤 갈래로 닫든 지금 상태를 다시 알려야 다음 뒤로 가기가 한 단계씩 감
    // (예전: 고르기 끝·가수 화면에서 돌아가기 뒤에 알리지 않아 다음 뒤로 가기가 두 단계를 한꺼번에 건너뜀)
    lastGeom = '';
    G.setTimeout.call(W, function () { lastGeom = ''; reportGeom(); }, 450);
    if (BR && BR.open) { brClose(); return; } // 전체화면 밝기 바
    // 유튜브 아래 창(⚙ 설정·⋮ 메뉴)은 앱처럼 아래로 0.13초 내려가며 닫힘 (2026-12-02 녹화 비교: 웹은 바로 사라졌음)
    if (sheetSlideOut(function () { closeSheetCmd(); })) return;
    if (typeof CMS !== 'undefined' && CMS) { mpCmClose(); return; }
    if (typeof LY !== 'undefined' && LY.el) { lyClose(); return; }
    if (MP && MP.sl) { mpSleepClose(); return; }
    if (QU && QU.sheet) { quSheetClose(); return; }
    if (SUBS && SUBS.el) { subSheetClose(); return; } // 구독중 아래 창
    if (SG && SG.sheet) { sgSheetClose(); return; } // 구독 채널 묶음 창
    if (BM && BM.note) { bmNoteClose(); return; } // 북마크 메모 창 (목록 창보다 먼저)
    if (BM && BM.sheet) { bmClose(); return; } // 북마크한 순간 창
    if (document.getElementById('glide-rec-menu')) { recMenuClose(); return; }
    if (REC && REC.editor) { recEditorClose(); return; }
    if (REC && REC.open && REC.view !== 'all') { recGo('all'); return; } // 추천의 다른 보기 → 전체 보기 먼저
    if (REC && REC.open) { recClose(); goHomeTab(); return; } // 추천 탭 첫 화면 → 홈 탭
    if (GM && GM.sug) { gmSugClose(); if (GM.input) GM.input.blur(); if (GM.view !== 'search' && GM.input && !GM.input.value) gmSrch(false); return; } // 검색 연관 검색어 목록
    if (GM && GM.open && GM.top && GM.top.classList.contains('srch') && GM.view !== 'search') { gmSrch(false); return; } // 빈 검색 모드
    if (GM && GM.menu) { gmMenuClose(); return; }
    if (GM && GM.open && GM.sel) { gmSelEnd(); return; }
    if (GM && GM.open && GM.stack && GM.stack.length) { gmBack(); return; } // 음악 탭 안의 이전 화면 (장르 상세·검색·가수·플레이리스트)
    if (GM && GM.open && (GM.view === 'artist' || GM.view === 'pl' || GM.view === 'vpl')) { gmArtistBack(); return; }
    // 음악 탭 첫 화면 → 앱 나감 (2026-11-25 사용자: 뒤로 가기가 유튜브 동영상 쪽으로 가면 안 됨, 멜론처럼). 음악 탭은 열어 둔 채라 다시 열면 그대로, 노래는 계속.
    // (예전: 홈 탭으로 → 듣던 노래가 동영상용 작은 플레이어로 떴음)
    // 다른 버튼(차트·최신·장르·내 음악) 화면이면 먼저 '전체'로 (시안 A 첫 화면, 2026-11-30)
    if (GM && GM.open && GM.view !== 'home' && GM.view !== 'search') { GM.view = 'home'; GM.genre = ''; gmRender(); GM.el.scrollTop = 0; return; }
    if (GM && GM.open) { G.send('leaveApp', {}); return; }
    var open = openSheets();
    // 유튜브 메뉴·대화상자가 다른 창(댓글 등) 위에 떠 있으면 그것부터 (예전: 아래 댓글 창의 닫기를 눌러 메뉴가 남았음)
    var menuSel = '.ytSpecBottomSheetLayoutHost, .menu-container .menu-content, dialog[open]';
    if (open.some(function (x) { try { return x.matches(menuSel); } catch (e) { return false; } }) && open.length > 1) { quCloseMenu(); return; }
    // 전체화면 동영상 더보기 창은 그 위에 다른 창(설정·화질)이 없을 때만 먼저
    var fpOpen = fsPanel();
    if (fpOpen && open.length <= 1 && fsPanelClose()) return; // (닫기 ✕가 창 밖 위 조작부에 있음)
    if (!open.length) { lastGeom = ''; reportGeom(); G.send('backNext', {}); return; } // 이미 닫혀 있음 → 앱이 다음 뒤로 가기 동작을 함
    for (var i = open.length - 1; i >= 0; i--) {
      var b = open[i].querySelector('button[aria-label="닫기"], button[aria-label="Close"], button[aria-label="뒤로"], button[aria-label="Back"]');
      if (b) { b.click(); return; }
    }
    var scrims = document.querySelectorAll('ytw-scrim, .ytWebScrimHost, .bottom-sheet-overlay, .modal-overlay');
    for (var k = scrims.length - 1; k >= 0; k--) if (scrims[k].getClientRects().length) { scrims[k].click(); return; }
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
  });
  function reportPull() {
    var p = pullable();
    if (p === lastPull) return;
    lastPull = p;
    G.send("pullable", { on: p });
  }
  W.addEventListener("scroll", function () {
    SHC.scrollAt = Date.now();
    if (pullTick) return;
    pullTick = true;
    G.setTimeout.call(W, function () { pullTick = false; reportPull(); reportGeom(); }, 80);
  }, { capture: true, passive: true });
  G.onCommand("refresh", function () {
    if (GM && GM.open) { log("info", "당겨서 새로고침 → 음악 목록 다시 받기"); GM.cache = {}; gmRender(); G.setTimeout.call(W, function () { G.send("refreshDone", {}); }, 600); return; }
    if (REC && REC.open) { log("info", "당겨서 새로고침 → 추천 다시 고르기"); recLoad(true); return; }
    log("info", "당겨서 새로고침"); location.reload();
  });

  var lastTheme = null;
  function reportTheme() {
    reportTopbar();
    if (!document.body) return;
    var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(document.body).color);
    if (!m) return;
    var dark = (+m[1] + +m[2] + +m[3]) / 3 > 128; // 글자색이 밝으면 어두운 테마
    if (dark === lastTheme) return;
    lastTheme = dark;
    G.send('theme', { dark: dark });
  }
  // 유튜브 테마 CSS가 늦게 붙을 수 있어 몇 번 더 확인 (바뀔 때만 알림)
  document.addEventListener('animationstart', function (e) { if (e.animationName === ANIM) [50, 1000, 3000].forEach(function (ms) { G.setTimeout.call(W, reportTheme, ms); }); }, true);
  try { W.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { G.setTimeout.call(W, reportTheme, 300); }); } catch (e) { /* ignore */ }
  W.addEventListener('yt-navigate-finish', function () { [100, 700].forEach(function (ms) { G.setTimeout.call(W, reportTheme, ms); }); }, true);
  // 불러온 뒤 테마 바꾸기 (2026-11-26 사용자: 영상 보는 중 다크 모드로 바꿔도 흰 화면 그대로). 유튜브 색은 이름이 섞인 변수(약 165개)이고
  // 값은 테마마다 다른 스타일 파일(link#c3-css, 주소의 am= 가 다름)의 :root 규칙에 있음(실제 사이트 확인).
  // 스타일 파일 통째로 바꾸면 안 됨: 화면을 옮겨 다니며 붙은 부분(영상 화면 댓글 칸 등)이 빠져 화면이 깨졌음(폰, 로그인). 그래서
  // 앱이 PREF 쿠키를 먼저 고친 뒤 이 명령을 보내면, 첫 화면·지금 화면 HTML 에서 새 테마 파일 주소를 읽어 그 파일의 :root 규칙(변수 값)만
  // 'html' 을 붙여 한 단계 높게 덮어씀(:root:root 규칙도 있음). 새로 불러오지 않아 영상·보던 자리 그대로. 결과는 테마·버전별로 보관해 다음엔 바로
  var TLV = { gen: 0 };
  function tlvParts(cssTexts) {
    var parts = [], seen = {};
    var take = function (rules, wrap) {
      for (var i = 0; i < rules.length; i++) {
        var r = rules[i], sel = r.selectorText ? r.selectorText.replace(/\s+/g, '') : '';
        if (sel && /^(:root)+$/.test(sel)) { var t = 'html' + sel + '{' + r.style.cssText + '}'; t = wrap ? wrap(t) : t; if (!seen[t]) { seen[t] = 1; parts.push(t); } }
        else if (r.media && r.cssRules) { (function (mt) { take(r.cssRules, function (t) { return '@media ' + mt + '{' + t + '}'; }); })(r.media.mediaText); }
      }
    };
    cssTexts.forEach(function (c) { try { var sh = new CSSStyleSheet(); sh.replaceSync(c); take(sh.cssRules); } catch (e) { /* ignore */ } });
    return parts.join('\n');
  }
  G.onCommand('themeLive', function (arg) {
    var want = !!(arg && arg.dark), gen = ++TLV.gen;
    var cur = document.getElementById('c3-css'), ver = cur ? (/\/k=([^/]+)/.exec(cur.href) || [])[1] : '';
    var key = 'glide:themeVars:' + (want ? 'd' : 'l') + ':' + ver + ':' + (location.pathname === '/watch' ? 'w' : 'b');
    var apply = function (txt, how) {
      if (gen !== TLV.gen || !txt) return false;
      var st = document.getElementById('glide-theme-live');
      if (!st) { st = document.createElement('style'); st.id = 'glide-theme-live'; (document.head || document.documentElement).appendChild(st); }
      st.textContent = txt;
      // 믹스·재생목록 막대는 유튜브 스크립트가 만들 때의 테마 색을 style 에 박아 둠 → 지워서 변수 색을 따르게
      document.querySelectorAll('ytm-playlist-panel-entry-point[style*="background"]').forEach(function (e) { e.style.removeProperty('background-color'); });
      lastTheme = null;
      [30, 300, 1000].forEach(function (ms) { G.setTimeout.call(W, function () { reportTheme(); try { recTheme(); } catch (e) { /* ignore */ } }, ms); });
      log('info', '테마 바로 바꿈 (' + (want ? '어둡게' : '밝게') + ', ' + how + ')');
      // 채널·내 페이지 머리 칸은 유튜브가 프로필 색에서 만든 그 테마의 색을 style 에 직접 넣음(폰: 다크로 바꿔도 머리 칸만 밝게 남아 이름이 안 보였음)
      // → 둘러보기 화면에 그런 칸이 있으면 그 화면만 새로 불러옴. 음악·추천 탭이 열려 있으면 닫을 때까지 기다림. 영상 화면은 해당 없음
      if (role() === 'browse' && document.querySelector('.ytLightContainerShapeCone, yt-page-header-view-model [style*="color"]')) {
        var waitClose = function () {
          if (gen !== TLV.gen) return;
          if ((GM && GM.open) || (REC && REC.open)) { G.setTimeout.call(W, waitClose, 700); return; }
          log('info', '테마: 머리 칸 색이 박힌 화면이라 새로 불러옴'); location.reload();
        };
        G.setTimeout.call(W, waitClose, 200);
      }
      return true;
    };
    var saved = null; try { saved = localStorage.getItem(key); } catch (e) { /* ignore */ }
    if (saved && apply(saved, '보관본')) return;
    var hrefOf = function (u) { return fetch(u, { credentials: 'include', cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (h) { var m = /<link id="c3-css" href="([^"]+)"/.exec(h); return m ? m[1].replace(/&amp;/g, '&') : null; }, function () { return null; }); };
    var pages = ['/']; if (location.pathname !== '/') pages.push(location.pathname + location.search);
    Promise.all(pages.map(hrefOf)).then(function (hs) {
      var u = hs.filter(function (h, i) { return h && hs.indexOf(h) === i; });
      if (!u.length) throw new Error('스타일 파일 주소를 못 찾음');
      return Promise.all(u.map(function (h) { return fetch(h).then(function (r) { return r.text(); }); }));
    }).then(function (texts) {
      var txt = tlvParts(texts);
      if (!txt) throw new Error('색 값을 못 찾음');
      try { localStorage.setItem(key, txt); } catch (e) { /* ignore */ }
      apply(txt, '스타일 파일에서');
    }).catch(function (e) { log('warn', '테마 바로 바꾸기 실패: ' + (e && e.message)); });
  });

  // ===========================================================================
  // 음악은 동영상 추천에 섞이지 않게 (2026-11-27 사용자: 뮤직을 들었더니 홈 추천이 노래로 바뀜): 음악 재생 중(영상 웹뷰, musicNow)에는
  // 유튜브가 보내는 시청·활동 기록(/api/stats/* 재생·시청 시간·품질, /ptracking, /youtubei/v1/log_event)을 계정으로 보내지 않음.
  // 앱(shouldInterceptRequest)도 재생·시청 시간을 막지만, 서비스 워커를 거치면 앱이 못 볼 수 있어 페이지에서도 막음: XHR 은 앱이 204 로 답하는 /glide-quiet 로 돌리고,
  // fetch 는 바로 204, sendBeacon 은 보낸 척. 동영상(음악 아님)·둘러보기 웹뷰는 그대로
  var MQNAV = { id: '', at: 0 }; // 곡으로 넘어가는 중 (navigateTo 가 적음, musicQuiet 가 봄)
  (function musicQuiet() {
    var RX = /^https?:\/\/(?:m|www)\.youtube\.com\/(?:api\/stats\/|ptracking|youtubei\/v1\/log_event)/;
    var quiet = function (u) {
      try { return role() === 'player' && !!(G.musicNow && G.musicNow()) && RX.test(new URL(String(u && u.url || u), location.href).href); } catch (e) { return false; }
    };
    var XP = W.XMLHttpRequest && W.XMLHttpRequest.prototype;
    if (XP && XP.open) {
      var oOpen = XP.open;
      XP.open = G.disguise(function (m, u) {
        if (quiet(u)) { var args = [].slice.call(arguments); args[0] = 'GET'; args[1] = '/glide-quiet'; return oOpen.apply(this, args); }
        return oOpen.apply(this, arguments);
      }, oOpen);
    }
    // 곡 화면 정보(player·next)도 로그인 없이 (2026-12-13 다시, 1.0.23 때 지금 주소로 판단해 뺐던 것): 유튜브가 '이 계정이 이 곡을 열었다'를 모르게.
    // 판단은 요청 본문의 영상 번호 — 음악 목록(glide:gm) 곡이고, 곡 화면이거나 곡으로 넘어가는 중(MQNAV, 8초)일 때만. 노래 → 보통 영상은 번호가 달라 로그인 그대로.
    // 로그인 없이 받은 재생 정보가 '재생 가능'이 아니면(연령 제한 등) 로그인한 채로 다시 받음. filters android.musicAnon false 면 끔
    var RX2 = /^https?:\/\/(?:m|www)\.youtube\.com\/youtubei\/v1\/(player|next)(?:\?|$)/;
    var LOGIN_H = /^(authorization|x-goog-authuser|x-goog-pageid|x-youtube-identity-token)$/i;
    var anonSeen = {};
    var anonKind = function (u, init) {
      if (init && init.glideOwn) return '';
      if (role() !== 'player' || (G.filters().android || {}).musicAnon === false) return '';
      try { var m = RX2.exec(new URL(String(u && u.url || u), location.href).href); return m ? m[1] : ''; } catch (e) { return ''; }
    };
    var anonSong = function (id) {
      if (!id) return false;
      var on = (G.musicNow && G.musicNow()) || (MQNAV.id === id && Date.now() - MQNAV.at < 8000);
      if (!on) return false;
      try { return (JSON.parse(localStorage.getItem('glide:gm') || '{}').items || []).some(function (x) { return x && x.id === id; }); } catch (e) { return false; }
    };
    if (typeof W.fetch === 'function') {
      var oFetch = W.fetch;
      W.fetch = G.disguise(function (u, init) {
        if (quiet(u)) { try { return Promise.resolve(new Response(null, { status: 204 })); } catch (e) { /* 아래로 */ } }
        var kind = anonKind(u, init);
        if (kind && !((G.musicNow && G.musicNow()) || (MQNAV.id && Date.now() - MQNAV.at < 8000))) kind = '';
        if (kind) {
          var self = this, args = arguments, req;
          try { req = new Request(u, init); } catch (e) { return oFetch.apply(self, args); }
          var keep = req.clone();
          return tcBodyText(init && init.body != null ? init.body : null).then(function (t) {
            if (t == null) return req.clone().arrayBuffer().then(function (b) { return tcBodyText(new Uint8Array(b)); });
            return t;
          }).then(function (t) {
            var id = ''; try { id = (JSON.parse(t || '{}') || {}).videoId || ''; } catch (e) { /* ignore */ }
            if (!anonSong(id)) return oFetch.call(self, req);
            var h = new Headers(); req.headers.forEach(function (v, k) { if (!LOGIN_H.test(k)) h.append(k, v); });
            if (!anonSeen[id + kind]) { anonSeen[id + kind] = 1; log('info', '곡 화면 정보(' + kind + ') 로그인 없이 [' + id + ']'); }
            return oFetch.call(self, new Request(req, { credentials: 'omit', headers: h })).then(function (r) {
              if (kind !== 'player') return r;
              return r.clone().json().then(function (j) {
                var st = j && j.playabilityStatus && j.playabilityStatus.status;
                if (st === 'OK') return r;
                log('warn', '곡 화면 정보: 로그인 없이는 ' + st + ' → 로그인한 채로 다시 받음 [' + id + ']');
                return oFetch.call(self, keep);
              }, function () { return r; });
            });
          }).catch(function (e) { try { return oFetch.call(self, keep.clone()); } catch (x) { throw e; } });
        }
        return oFetch.apply(this, arguments);
      }, oFetch);
    }
    var N = W.navigator;
    if (N && typeof N.sendBeacon === 'function') {
      var oBeacon = N.sendBeacon;
      N.sendBeacon = G.disguise(function (u) { if (quiet(u)) return true; return oBeacon.apply(this, arguments); }, oBeacon);
    }
  })();
  // 영상 코덱: 이 기기에 AV1 하드웨어 디코더가 없으면(앱이 기기에서 확인해 알려 줌) 유튜브가 AV1을 고르지 않게.
  // 소프트웨어 AV1 재생은 화면 끊김·발열·배터리 소모의 흔한 원인. 유튜브 앱도 하드웨어로 재생할 수 있는 코덱을 고름
  // ===========================================================================
  // ===========================================================================
  // 음악 저장: 음악 탭에서 튼 곡의 소리(AAC)를 처음부터 끝까지 빈 곳 없이 다 받으면 앱에 넘겨 이 폰에 보관 (MusicCache.kt)
  //  - 따로 받지 않음: 플레이어가 재생하려고 받은 데이터를 그대로 모음 → 추가 데이터 0
  //  - 음악 재생 중에는 소리 형식을 AAC(MP4)로 고름 (opus 대신. 둘 다 약 128kbps라 음질·데이터 비슷, 폰이 바로 재생할 수 있는 형식)
  //  - 건너뛰기 등으로 빈 곳이 있으면 저장 안 함. 20분 넘는 곡·30MB 넘는 데이터도 저장 안 함
  // ===========================================================================
  var MC = null;
  function mcOn() {
    if (CAP) return false;
    var s = S(); if (!s || !s.enabled) return false;
    var lim = s.musicCacheMB === undefined ? 2048 : +s.musicCacheMB;
    return lim > 0 && !!(G.musicNow && G.musicNow());
  }
  function mcAudioBlock(t) { return typeof t === 'string' && /^audio\//i.test(t) && /webm|opus|vorbis/i.test(t) && mcOn(); }
  function mcVid() { var p = mainPlayer(); try { var d = p && p.getVideoData && p.getVideoData(); return (d && d.video_id) || ''; } catch (e) { return ''; } }
  function mcSong(vid) {
    try { var g = JSON.parse(localStorage.getItem('glide:gm') || 'null'); var it = g && g.items && g.items.filter(function (x) { return x && x.id === vid; })[0]; if (it) return it; } catch (e) { /* ignore */ }
    return { title: (document.title || '').replace(/ - YouTube$/, ''), artist: '' };
  }
  function mcNew(vid) {
    mcCheck(); // 앞 곡이 다 받아졌는데 아직 안 보냈으면 지금
    MC = { vid: vid, init: null, frags: {}, ranges: [], bytes: 0, dur: 0, bad: false, sent: false };
    G.send('mc:touch', { vid: vid }); // 이미 저장된 곡이면 '최근에 들음'으로
  }
  function mcChunk(info, data) {
    if (!mcOn() || G.inAd()) { info.pending = null; info.held = null; return; } // 광고는 저장 안 함
    var vid = mcVid(); if (!vid) return;
    if (!MC || MC.vid !== vid) mcNew(vid);
    if (MC.bad || MC.sent) { info.pending = null; info.held = null; return; }
    boxWalk(info, data, function (type, box) { mcBox(info, type, box); return !MC.bad; });
  }
  function mcBox(info, type, box) {
    if (type === 'ftyp') { info.initHead = box.slice(); return; }
    if (type === 'moov') {
      if (!info.initHead) return;
      var init = concat(info.initHead, box); info.initHead = null;
      if (MC.init && sameBytes(MC.init, init)) { if (!info.ts) readInit(info, init); return; }
      if (MC.init) { MC.frags = {}; MC.ranges = []; MC.bytes = 0; } // 소리 형식이 바뀜 → 새 형식으로 처음부터
      MC.init = init; readInit(info, init);
      return;
    }
    if (!MC.init || !info.ts) return; // 시작 정보 전의 조각은 쓸 수 없음
    if (type === 'moof') { info.held = box.slice(); return; }
    if (type === 'mdat' && info.held) {
      var r = fragRange(info, info.held), fr = concat(info.held, box);
      info.held = null;
      if (!r) return;
      var k = Math.round(r[0] * 1000);
      if (!MC.frags[k]) { MC.frags[k] = fr; MC.bytes += fr.length; }
      addRange(MC.ranges, r[0], r[1]);
      if (MC.bytes > 30 * 1048576) { MC.bad = true; MC.frags = {}; }
    }
  }
  // 다 받았으면 앱에 보냄 (재생 중 2초마다 · 다른 곡으로 넘어갈 때)
  function mcCheck() {
    if (!MC || MC.sent || MC.bad || !MC.init) return;
    var p = mainPlayer();
    if (p && mcVid() === MC.vid) { try { var d = p.getDuration(); if (d > 0) MC.dur = d; } catch (e) { /* ignore */ } }
    var dur = MC.dur, r = MC.ranges;
    if (!(dur > 20 && dur <= 1200)) return;
    if (!(r.length === 1 && r[0][0] <= 0.3 && r[0][1] >= dur - 1.5)) return;
    mcSend(dur);
  }
  function mcPut(u8) {
    if (S().binMsg !== false) { var out = new Uint8Array(u8.length + 1); out[0] = 3; out.set(u8, 1); if (G.sendBinary(out.buffer)) return; }
    for (var off = 0; off < u8.length; off += 262144) {
      var part = u8.subarray(off, Math.min(u8.length, off + 262144)), bin = '';
      for (var i = 0; i < part.length; i += 32768) bin += String.fromCharCode.apply(null, part.subarray(i, i + 32768));
      G.send('mcb64', { d: btoa(bin) });
    }
  }
  function mcSend(dur) {
    var c = MC; c.sent = true;
    var song = mcSong(c.vid), keys = Object.keys(c.frags).map(Number).sort(function (a, b) { return a - b; });
    G.send('mc:begin', { vid: c.vid, title: song.title || '', artist: song.artist || '', duration: dur, bytes: c.bytes });
    mcPut(c.init);
    keys.forEach(function (k) { mcPut(c.frags[k]); });
    G.send('mc:end', { vid: c.vid });
    log('info', '음악 저장: ' + (song.title || c.vid) + ' (' + (c.bytes / 1048576).toFixed(1) + 'MB) → 앱에 보냄');
    c.frags = {};
  }
  (function mcWatch() {
    var last = 0;
    var on = function (e) {
      if (!MC || !e.target || e.target.tagName !== 'VIDEO') return;
      var now = Date.now(); if (e.type === 'timeupdate' && now - last < 2000) return; last = now;
      mcCheck();
    };
    document.addEventListener('timeupdate', on, true);
    document.addEventListener('ended', on, true);
  })();

  var codecs = { video: '' };
  (function codecGuard() {
    var noAv1 = function () { var s = S(); return s.enabled && s.hwAv1 === false; };
    // 오프라인 저장 중에는 폰이 그대로 합칠 수 있는 MP4(H.264 영상 + AAC 소리)만 고르게 함
    var isAv1 = function (t) { return typeof t === 'string' && (/av01/i.test(t) || (!!CAP && /webm|vp0?9|vp8|opus|vorbis|ec-3|ac-3/i.test(t))); };
    try {
      var MS = W.MediaSource;
      if (MS && MS.isTypeSupported) {
        var origIts = MS.isTypeSupported;
        MS.isTypeSupported = G.disguise(function isTypeSupported(t) { if ((isAv1(t) && (noAv1() || CAP)) || mcAudioBlock(t)) return false; return origIts.apply(this, arguments); }, origIts);
      }
      if (MS && MS.prototype.addSourceBuffer) {
        var origAdd = MS.prototype.addSourceBuffer;
        MS.prototype.addSourceBuffer = G.disguise(function addSourceBuffer(t) {
          if (typeof t === 'string' && /^video\//.test(t)) codecs.video = t.replace(/^video\//, '');
          var sb = origAdd.apply(this, arguments);
          if (typeof t === 'string' && /^(video|audio)\//.test(t)) capTag(sb, t.slice(0, 5));
          if (typeof t === 'string' && /^audio\/mp4/i.test(t)) mcInfo.set(sb, { pending: null, held: null, initHead: null, ts: 0, trexDur: 0 });
          return sb;
        }, origAdd);
      }
    } catch (e) { /* ignore */ }
    try {
      var origCpt = HTMLMediaElement.prototype.canPlayType;
      HTMLMediaElement.prototype.canPlayType = G.disguise(function canPlayType(t) { if ((isAv1(t) && (noAv1() || CAP)) || mcAudioBlock(t)) return ''; return origCpt.apply(this, arguments); }, origCpt);
    } catch (e) { /* ignore */ }
    try {
      var mc = navigator.mediaCapabilities;
      if (mc && mc.decodingInfo) {
        var origDi = mc.decodingInfo;
        mc.decodingInfo = G.disguise(function decodingInfo(cfg) {
          var ct = (cfg && cfg.video && cfg.video.contentType) || (cfg && cfg.audio && cfg.audio.contentType);
          if (ct && isAv1(ct) && (noAv1() || CAP)) return Promise.resolve({ supported: false, smooth: false, powerEfficient: false, configuration: cfg });
          return origDi.apply(this, arguments);
        }, origDi);
      }
    } catch (e) { /* ignore */ }
  })();

  // 재생 중 프레임 저하 확인 (20초마다, 화면에 보일 때만): 많이 버려지면 코덱·해상도와 함께 로그로 남김
  var frameTimer = 0, frameLast = null, codecLogged = '';
  function frameCheck() {
    frameTimer = 0;
    var p = mainPlayer(), v = p && p.querySelector('video');
    if (!v || v.paused || !v.getVideoPlaybackQuality) { frameLast = null; return; }
    var q = v.getVideoPlaybackQuality();
    if (frameLast && q.totalVideoFrames > frameLast.total && !document.documentElement.classList.contains('glide-pip')) {
      var total = q.totalVideoFrames - frameLast.total, dropped = q.droppedVideoFrames - frameLast.dropped;
      if (total > 200 && dropped / total > 0.05 && !G.inAd() && !document.documentElement.hasAttribute('data-glide-capture')) {
        log('warn', '영상 프레임 저하: 20초 동안 ' + dropped + '/' + total + '프레임 버림 (' + Math.round(dropped / total * 100) + '%) · 코덱 ' + (codecs.video || '?') + ' · ' + v.videoWidth + 'x' + v.videoHeight + ' · 배속 ' + v.playbackRate + ' · 화면 ' + innerWidth + 'x' + innerHeight + ' · AV1 하드웨어 ' + (S().hwAv1 === false ? '없음' : '있음'));
      }
    }
    frameLast = { total: q.totalVideoFrames, dropped: q.droppedVideoFrames };
    frameTimer = G.setTimeout.call(W, frameCheck, 20000);
  }
  document.addEventListener('playing', function (e) {
    var p = mainPlayer();
    if (!p || !p.contains(e.target) || !onWatch()) return;
    if (codecs.video && codecs.video !== codecLogged) { codecLogged = codecs.video; log('info', '영상 코덱 ' + codecs.video + ' · ' + e.target.videoWidth + 'x' + e.target.videoHeight + (S().hwAv1 === false ? ' (AV1 하드웨어 없음 → AV1 제외)' : '')); }
    if (!frameTimer) { frameLast = null; frameTimer = G.setTimeout.call(W, frameCheck, 3000); }
  }, true);

  // ===========================================================================
  // 화면 속 화면: 플레이어만 꽉 차게. 들어갈 때 상태를 기록해 문제를 찾을 수 있게
  // ===========================================================================
  G.onCommand('pip', function (arg) {
    var on = !!(arg && arg.on);
    document.documentElement.classList.toggle('glide-pip', on);
    if (on) try { bmNoteClose(); } catch (e) { /* ignore */ } // 작은 창 안에서는 메모 창을 닫을 수 없음
    G.setTimeout.call(W, ensureLiveChat, 0); // 작은 창에서는 라이브 채팅을 내려 둠
    // 유튜브는 창 크기가 바뀌면 영상 크기를 다시 계산함. 작은 창을 나온 뒤 이 계산이 빠지면 영상이 작은 창 크기로 남음
    // → 들어갈 때·나올 때 모두 몇 번에 걸쳐 크기 변경을 알림
    [0, 120, 400, 1000, 2000].forEach(function (ms) { G.setTimeout.call(W, resized, ms); });
    var report = function (when) {
      var p = mainPlayer(), v = p && p.querySelector('video');
      var r = p ? p.getBoundingClientRect() : null, vr = v ? v.getBoundingClientRect() : null;
      var tf = v ? getComputedStyle(v).transform : '';
      log('info', (on ? 'PIP 화면' : 'PIP 해제 후') + '(' + when + '): 창 ' + innerWidth + 'x' + innerHeight + ', 플레이어 ' + (r ? [r.left, r.top, r.width, r.height].map(Math.round).join(',') : '없음') +
        ', 영상 ' + (vr ? [vr.left, vr.top, vr.width, vr.height].map(Math.round).join(',') : '없음') + (tf && tf !== 'none' ? ', 변형 ' + tf : '') +
        (v ? ', ' + (v.paused ? '멈춤' : '재생') + ', readyState ' + v.readyState : ''));
    };
    G.setTimeout.call(W, function () { report('0.4초'); }, 400);
    G.setTimeout.call(W, function () { report('2초'); if (!on) fixVideoSize(); }, 2000);
  });
  // 작은 창을 나온 뒤에도 영상이 작은 창 크기로 남아 있으면(유튜브가 다시 계산하지 않은 경우) 플레이어에 맞게 직접 맞춤
  function fixVideoSize() {
    var p = mainPlayer(), v = p && p.querySelector('video');
    if (!p || !v || document.documentElement.classList.contains('glide-pip') || !v.videoWidth) return;
    var pr = p.getBoundingClientRect(), vr = v.getBoundingClientRect();
    if (pr.width < 50 || vr.width * vr.height >= pr.width * pr.height * 0.6) return;
    var k = Math.min(pr.width / v.videoWidth, pr.height / v.videoHeight), w = Math.round(v.videoWidth * k), h = Math.round(v.videoHeight * k);
    v.style.width = w + 'px'; v.style.height = h + 'px'; v.style.left = Math.round((pr.width - w) / 2) + 'px'; v.style.top = Math.round((pr.height - h) / 2) + 'px';
    log('info', '작은 창을 나온 뒤 영상 크기를 플레이어에 맞춤 (' + Math.round(vr.width) + 'x' + Math.round(vr.height) + ' → ' + w + 'x' + h + ')');
  }
  // ===========================================================================
  // 웹뷰 2개 (1.6+ 앱): 앱이 영상 전용 웹뷰(role 'player')와 둘러보기 웹뷰(role 'browse')를 따로 띄움.
  // 모바일 유튜브는 영상 화면을 떠나면 영상이 끊기므로, 영상은 영상 웹뷰에서만 열고 나머지는 둘러보기 웹뷰에서 엶.
  // → 앱이 영상 웹뷰를 오른쪽 아래로 작게 줄여(앱 안 작은 플레이어) 둘러보는 동안에도 영상이 계속 나옴 (유튜브 앱과 같은 구조)
  // 예전 앱(role 없음)에서는 아무것도 하지 않음
  // ===========================================================================
  function role() { return S().role || ''; }
  function ytUrl(href) {
    var u;
    try { u = new URL(href, location.href); } catch (e) { return null; }
    if (!/(^|\.)youtube\.com$/.test(u.hostname) || u.hostname === 'music.youtube.com') return null;
    return u;
  }
  // 영상 열기 움직임(1.9.1, 유튜브 앱처럼 누른 썸네일 자리에서 영상 화면이 올라옴)용: 누른 항목의 썸네일 위치(CSS px)·제목
  function openFrom(a) {
    try {
      var sel = typeof PRESS_SEL === 'string' ? PRESS_SEL : 'yt-lockup-view-model, ytm-video-with-context-renderer, ytm-compact-video-renderer, .gr-card';
      var it = a.closest(sel) || a;
      var th = it.querySelector('yt-thumbnail-view-model, .media-item-thumbnail-container, ytm-thumbnail-cover, .gr-thumb, img') || a;
      var r = th.getBoundingClientRect();
      if (r.width < 60 || r.height < 30 || r.bottom < 0 || r.top > innerHeight) return null;
      var tt = it.querySelector('h3, h4, .media-item-headline, .gr-t, [role="heading"]');
      return { rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], iw: innerWidth, title: tt ? tt.textContent.replace(/\s+/g, ' ').trim().slice(0, 200) : '' };
    } catch (e) { return null; }
  }
  function stopAll(e) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); }
  // 링크 누름을 유튜브보다 먼저 봄 (window 캡처 단계)
  W.addEventListener('click', function (e) {
    var r = role();
    if (!r || !onYT() || Date.now() < swallowUntil) return;
    var t = e.target;
    if (!t || !t.closest) return;
    var a = t.closest('a[href]');
    if (a && a.hasAttribute('data-glide-nav')) return; // 앱이 시킨 이동
    if (t.closest('.gr-more')) return; // 추천 탭 카드의 ⋮ (카드 링크 안에 있음 — 버튼이 기본 동작을 막음)
    if (r === 'player' && !a) {
      // 영상 화면 상단 바의 유튜브 로고·검색 → 둘러보기 화면에서 (영상은 작은 플레이어로 계속)
      var hb = t.closest('header button');
      if (hb && hb.classList.contains('mobile-topbar-header-endpoint')) { stopAll(e); G.send('openBrowse', { url: location.origin + '/' }); return; }
      if (hb && hb.classList.contains('topbar-button-search-button')) { stopAll(e); G.send('openBrowse', { search: true }); return; }
    }
    if (!a || a.target === '_blank') return;
    var u = ytUrl(a.getAttribute('href'));
    if (!u || u.pathname === '/redirect') return;
    var lv = liveWatchUrl(u);
    if (lv) { stopAll(e); if (r === 'browse') G.send('openVideo', { url: lv, from: openFrom(a) }); else navigateTo(lv); return; }
    if (r === 'browse' && u.pathname === '/watch') { stopAll(e); G.send('openVideo', { url: u.href, from: openFrom(a) }); }
    else if (r === 'player' && u.pathname !== '/watch') { stopAll(e); G.send('openBrowse', { url: u.href }); }
  }, true);

  // ===========================================================================
  // 댓글·설명의 바깥 링크 (2026-12-03 사용자: "댓글에 링크가 안 눌려")
  // 유튜브 웹은 바깥 링크(www.youtube.com/redirect?q=…)를 누르면 기본 이동을 막고 window.open(새 창)으로 엶.
  // 앱 웹뷰는 새 창을 안 만들어서(javaScriptCanOpenWindowsAutomatically false) 아무 일도 안 일어났음.
  // → 새 창 대신 진짜 주소(q)로 이동하는 링크를 그 자리에서 누름: 사용자가 누른 직후라 앱(shouldOverrideUrlLoading)이 브라우저 등 다른 앱으로 엶
  // ===========================================================================
  (function () {
    var orig = W.open;
    if (typeof orig !== 'function') return;
    W.open = function (url) {
      try {
        var u = new URL(String(url || ''), location.href);
        if (/(^|\.)youtube\.com$/.test(u.hostname) && u.pathname === '/redirect' && u.searchParams.get('q')) u = new URL(u.searchParams.get('q'));
        var yt = /(^|\.)(youtube\.com|youtu\.be)$/.test(u.hostname);
        if (!yt && /^(https?|mailto|tel|sms|market):$/.test(u.protocol)) {
          var a = document.createElement('a');
          a.href = u.href; a.setAttribute('data-glide-nav', '1'); a.style.display = 'none';
          (document.body || document.documentElement).appendChild(a);
          a.click(); a.remove();
          log('info', '바깥 링크 열기: ' + u.hostname);
          return null;
        }
      } catch (e) { /* 아래 원래 동작 */ }
      return orig.apply(this, arguments);
    };
  })();

  // ===========================================================================
  // 시청 기록은 지문 뒤로 (2026-11-21, 사용자: "기록은 계속 저장되되, 개인정보니까 내 지문이 있어야만 볼 수 있게").
  // 유튜브 계정 기록은 사용자가 꺼 둠(10월 27일까지만 있음) → 기록은 Glide가 이 폰에 남기고(HistoryActivity), 유튜브의 기록 입구는 그리로 보냄:
  //  - '내 페이지'의 기록 칸(썸네일이 그대로 보여 남이 볼 수 있음)은 숨기고 그 자리에 '시청 기록 · 지문으로 열기' 줄
  //  - 기록 링크(/feed/history)를 누르거나 그 주소로 가면 → 앱이 지문 확인 뒤 Glide 시청 기록
  // ===========================================================================
  var HI = { at: 0, row: null };
  function hiOpen(why) {
    if (Date.now() - HI.at < 1500) return;
    HI.at = Date.now();
    G.send('openHistory', {});
    log('info', '시청 기록 → Glide 시청 기록(지문) · ' + why);
  }
  W.addEventListener('click', function (e) {
    if (role() !== 'browse' || !onYT() || !e.target || !e.target.closest) return;
    if (e.target.closest('#glide-hist-row')) { stopAll(e); hiOpen('내 페이지 줄'); return; }
    if (e.target.closest('#glide-bm-row')) { stopAll(e); bmOpen(); return; }
    var a = e.target.closest('a[href]');
    var u = a && ytUrl(a.getAttribute('href'));
    if (u && /^\/feed\/history/.test(u.pathname)) { stopAll(e); hiOpen('기록 링크'); }
  }, true);
  function hiSection(link) {
    // 기록 링크에서 위로: 영상 링크를 품은 가장 가까운 칸 (내 페이지의 '기록' 가로 줄)
    // (2026-11-26 폰: 새 내 페이지는 제목 링크가 줄 칸에서 9단계 아래라 8단계까지만 보던 예전 방식이 못 찾았음) 가로 줄 칸을 먼저, 아니면 12단계까지.
    // 다른 줄 제목까지 품은 큰 칸(내 페이지 전체)은 고르지 않음
    var shelf = link.closest && link.closest('horizontal-shelf-view-model, ytm-shelf-renderer, ytm-horizontal-card-list-renderer');
    if (shelf && shelf.querySelector('a[href*="watch?v="], a[href*="/shorts/"]')) return shelf;
    var el = link;
    for (var i = 0; i < 12 && el && el.parentElement && el.parentElement !== document.body; i++) {
      el = el.parentElement;
      if (el.querySelectorAll('h2, yt-section-header-view-model').length > 1) return null;
      if (el.querySelector('a[href*="watch?v="], a[href*="/shorts/"]')) return el;
    }
    return null;
  }
  function hiTick() {
    if (role() !== 'browse' || !onYT()) return;
    var p = location.pathname;
    if (/^\/feed\/history/.test(p)) {
      // 링크가 아닌 길(유튜브 버튼·주소)로 들어온 경우: 유튜브 기록 화면을 보이지 않고 되돌린 뒤 Glide 기록을 엶
      document.documentElement.classList.add('glide-hist-away');
      if (Date.now() - (HI.backAt || 0) > 1500) { HI.backAt = Date.now(); if (history.length > 1) history.back(); else location.replace(location.origin + '/'); }
      hiOpen('기록 주소');
      return;
    }
    document.documentElement.classList.remove('glide-hist-away');
    var you = /^\/feed\/(you|library)/.test(p);
    if (document.documentElement.hasAttribute('data-glide-you') !== you) document.documentElement.toggleAttribute('data-glide-you', you);
    if (!you) return;
    var links = [].slice.call(document.querySelectorAll('a[href^="/feed/history"]'));
    // 새 내 페이지(2026-11-26 사용자 제보: 기록 줄이 다시 보임)는 '모두 보기'가 링크가 아니라 버튼이라 링크로 못 찾음 → 줄 제목 '기록'/'History' 글자로도 찾음
    [].forEach.call(document.querySelectorAll('h2, h3, [role=heading], .yt-core-attributed-string, ytm-shelf-header-layout span, yt-section-header-view-model span'), function (h) { if (h.closest('[data-glide]')) return; if (h.children.length === 0 && /^(기록|시청 기록|History|Watch history)$/.test((h.textContent || '').trim())) links.push(h); });
    for (var i = 0; i < links.length; i++) {
      var sec = hiSection(links[i]);
      if (!sec || sec.getAttribute('data-glide-fb')) continue;
      sec.setAttribute('data-glide-fb', '1'); // 숨김 (관심 없음과 같은 표시)
      if (!HI.row || !HI.row.isConnected) {
        HI.row = G.el('button', { id: 'glide-hist-row', type: 'button', 'data-glide': 'hist', style: 'all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;width:calc(100% - 24px);margin:8px 12px;padding:14px 16px;border-radius:12px;' +
          'background:var(--yt-spec-badge-chip-background,rgba(127,127,127,.12));color:inherit;font:500 15px/1.3 Roboto,"Noto Sans KR",sans-serif;cursor:pointer;pointer-events:auto' },
          [G.el('span', { text: '🔒', style: 'font-size:18px' }), G.el('span', { text: '시청 기록', style: 'flex:1;font-weight:600' }), G.el('span', { text: '지문으로 열기 ›', style: 'opacity:.7;font-size:13px' })]);
      }
      sec.parentNode.insertBefore(HI.row, sec);
    }
  }
  (function hiLoop() { try { hiTick(); bmRowTick(); } catch (e) { /* ignore */ } G.setTimeout.call(W, hiLoop, 300); })();
  // ===========================================================================
  // 스피커 모드 (2026-11-21 사용자 요청): 전체화면 ⚙ 설정 메뉴(유튜브 player-settings-menu)에 '스피커 모드 (소리만)'.
  // 누르면 앱이 작은 창 없이 뒤로 가고 소리만 계속 (PIP의 🎧와 같은 이어폰 모드). 알림을 누르면 돌아옴
  // ===========================================================================
  function spkTick() {
    if (role() !== 'player' || !onWatch()) return;
    var menu = document.querySelector('player-settings-menu');
    if (!menu || menu.querySelector('#glide-spk') || !menu.getClientRects().length) return;
    var rows = menu.querySelectorAll('yt-list-item-view-model');
    if (!rows.length) return;
    var tpl = null;
    for (var i = 0; i < rows.length; i++) if (/^(속도|Playback speed)/.test((rows[i].textContent || '').trim())) { tpl = rows[i]; break; }
    tpl = tpl || rows[rows.length - 1];
    var c = tpl.cloneNode(true);
    c.id = 'glide-spk';
    var leaves = [].filter.call(c.querySelectorAll('*'), function (x) { return !x.children.length && (x.textContent || '').trim(); });
    if (!leaves.length) return;
    leaves[0].textContent = '스피커 모드';
    for (var j = 1; j < leaves.length; j++) leaves[j].textContent = j === 1 ? '소리만' : '';
    var ic = c.querySelector('c3-icon, yt-icon');
    if (ic) { while (ic.firstChild) ic.removeChild(ic.firstChild); ic.appendChild(G.el('i', { 'class': 'glide-spk' })); }
    [].forEach.call(c.querySelectorAll('[aria-label]'), function (x) { x.setAttribute('aria-label', '스피커 모드'); });
    c.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      try { quCloseMenu(); } catch (x) { /* ignore */ }
      G.send('audioOnly', {});
      log('info', '스피커 모드: 소리만 계속 (전체화면 설정)');
    }, true);
    // 맨 아래에 (2026-12-02: 유튜브 앱 ⚙ 메뉴는 화질·재생 속도·자막이 먼저 → 예전엔 맨 위에 끼어 있었음)
    tpl.parentNode.appendChild(c);
  }
  // ⚙ 메뉴의 개발자용 항목('디버그 정보 복사'·'전문 통계')은 유튜브 앱 ⚙ 메뉴에 없음 → 숨김 (2026-12-02 같은 폰 비교)
  function gearTidy() {
    var menu = document.querySelector('player-settings-menu');
    if (!menu || !menu.getClientRects().length) return;
    [].forEach.call(menu.querySelectorAll('yt-list-item-view-model'), function (x) {
      if (/^(디버그 정보 복사|전문 통계|Copy debug info|Stats for nerds)/.test((x.textContent || '').trim()) && x.style.display !== 'none') x.style.display = 'none';
    });
  }
  (function spkLoop() { try { spkTick(); abMenuTick(); ssMenuTick(); bmMenuTick(); nsMenuTick(); gearTidy(); } catch (e) { /* ignore */ } G.setTimeout.call(W, spkLoop, 300); })();

  // ===========================================================================
  // 구간 반복 A–B (2026-11-27 사용자): 영상은 ⚙ 설정 메뉴 '구간 반복', 노래는 재생 화면 ⋮ 메뉴 '구간 반복'.
  // 처음 누르면 지금 자리가 시작(A), 작은 알약의 'B'를 누르면 끝(B) → 그 사이를 계속 반복. 알약 ✕ 또는 메뉴를 한 번 더 누르면 끝.
  // 영상이 바뀌면 저절로 끝. 노래는 재생 화면 진행 막대에 반복 구간을 칠함. 알약은 영상 칸 위 가운데(노래는 진행 막대 바로 위)
  // ===========================================================================
  var AB = { vid: '', a: -1, b: -1, el: null };
  function abMusic() { return !!(typeof MP !== 'undefined' && MP && MP.on && MP.el && !MP.el.hidden); }
  function abMedia() { try { if (abMusic()) return mpVideo(); var p = mainPlayer(); return p && p.querySelector('video'); } catch (e) { return null; } }
  function abVid() { try { return abMusic() ? mpVid() : (G.currentVideoId() || new URLSearchParams(location.search).get('v') || ''); } catch (e) { return ''; } }
  function abFmt(t) { t = Math.max(0, Math.floor(t || 0)); var h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), x = t % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x; }
  function abOn() { return !!AB.vid && AB.a >= 0; }
  function abLabel() { return !abOn() ? '끔' : AB.b < 0 ? 'A ' + abFmt(AB.a) : abFmt(AB.a) + '–' + abFmt(AB.b); }
  // 메뉴에서 누름: 끔 → A 찍기 → B 찍기(반복 시작) → 끔
  function abStep() {
    var v = abMedia(), vid = abVid();
    if (!v || !vid || G.inAd()) return;
    if (!abOn() || AB.vid !== vid) { AB.vid = vid; AB.a = v.currentTime || 0; AB.b = -1; hint('구간 반복: 시작(A) ' + abFmt(AB.a) + ' · 끝낼 곳에서 B', 2600); log('info', '구간 반복 A ' + abFmt(AB.a)); }
    else if (AB.b < 0) abSetB();
    else abClear(true);
    abDraw();
  }
  function abSetB() {
    var v = abMedia(); if (!v) return;
    var t = v.currentTime || 0, d = isFinite(v.duration) ? v.duration : 0;
    if (t < AB.a + 1) { hint('A보다 1초 넘게 뒤에서 B를 눌러요', 2000); return; }
    AB.b = d ? Math.min(t, d - 0.4) : t; // 곡 끝에 바로 붙으면 다음 곡으로 넘어가 버려 조금 앞
    v.currentTime = AB.a;
    hint('구간 반복 ' + abFmt(AB.a) + '–' + abFmt(AB.b), 1800);
    log('info', '구간 반복 ' + abFmt(AB.a) + '–' + abFmt(AB.b));
    abDraw();
  }
  function abClear(say) { if (!abOn()) return; AB.vid = ''; AB.a = AB.b = -1; if (say) hint('구간 반복을 끝냈어요', 1400); abDraw(); }
  function abPill() {
    if (AB.el && AB.el.isConnected) return AB.el;
    AB.el = G.el('div', { id: 'glide-ab', 'data-glide': 'ab', hidden: '' });
    ['touchstart', 'pointerdown', 'mousedown', 'click', 'dblclick', 'pointerup', 'touchend'].forEach(function (t) { AB.el.addEventListener(t, function (e) { e.stopPropagation(); }, false); });
    (document.body || document.documentElement).appendChild(AB.el);
    return AB.el;
  }
  function abBtn(label, cls, fn) {
    var b = G.el('button', { type: 'button', 'class': cls, text: label, 'aria-label': cls === 'x' ? '구간 반복 끝내기' : '끝 지점 B' });
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); }, true);
    return b;
  }
  function abDraw() {
    // 노래 진행 막대의 반복 구간
    try {
      if (typeof MP !== 'undefined' && MP && MP.bar) {
        var seg = MP.abSeg;
        if (!seg || !seg.isConnected) { seg = MP.abSeg = G.el('div', { 'class': 'abseg' }); MP.bar.insertBefore(seg, MP.bar.firstChild ? MP.bar.firstChild.nextSibling : null); }
        var v = abMedia(), d = v && isFinite(v.duration) ? v.duration : 0;
        if (abOn() && abMusic() && d) { var b = AB.b >= 0 ? AB.b : AB.a; seg.style.left = (AB.a / d * 100) + '%'; seg.style.width = Math.max(0.6, (b - AB.a) / d * 100) + '%'; seg.hidden = false; } else seg.hidden = true;
      }
    } catch (e) { /* ignore */ }
    var el = abPill();
    while (el.firstChild) el.removeChild(el.firstChild);
    if (!abOn()) { el.hidden = true; return; }
    el.appendChild(G.el('i'));
    el.appendChild(G.el('span', { text: AB.b < 0 ? 'A ' + abFmt(AB.a) : abFmt(AB.a) + '–' + abFmt(AB.b) }));
    if (AB.b < 0) el.appendChild(abBtn('B', 'b', abSetB));
    el.appendChild(abBtn('', 'x', function () { abClear(true); }));
    abPlace();
  }
  // 자리: 영상은 플레이어 칸 위 가운데(위에서 10px, 전체화면은 제목 줄 아래), 노래는 재생 화면 진행 막대 바로 위. 작은 플레이어·작은 창이면 숨김
  function abPlace() {
    var el = AB.el; if (!el) return;
    var h = document.documentElement, show = abOn() && !h.classList.contains('glide-pip') && !h.classList.contains('glide-mini');
    var r = null;
    var abm = !!(show && abMusic() && MP.bar), ti = abm && MP.title && MP.title.parentNode, tr = ti && ti.getBoundingClientRect();
    if (MP.el) MP.el.classList.toggle('abon', abm); // 노래: 알약이 제목·가수 자리를 대신함 (제목 위에 겹쳐 글자가 삐져나왔음, 2026-12-16)
    if (abm && tr && tr.width) r = { x: tr.left + tr.width / 2, y: tr.top + tr.height / 2 - 19 };
    else if (abm) { var br = MP.bar.getBoundingClientRect(); if (br.width) r = { x: br.left + br.width / 2, y: br.top - 42 }; } // 진행 막대 바로 위 (화면이 짧아 원판이 막대에 붙으면 원판 아래쪽에 조금 겹침 — 진행 막대를 가리는 것보다 나음)
    else if (show && onWatch() && !abMusic()) {
      var host = document.querySelector('#player-container-id') || document.querySelector('#movie_player');
      var pc = inFull() ? { left: 0, top: 0, width: innerWidth } : (host ? host.getBoundingClientRect() : { width: 0 });
      if (pc.width) r = { x: pc.left + pc.width / 2, y: pc.top + (inFull() ? 56 : 10) };
    }
    if (!r) { el.hidden = true; return; }
    el.style.left = Math.round(r.x) + 'px'; el.style.top = Math.round(r.y) + 'px';
    el.hidden = false;
  }
  (function abLoop() {
    try {
      if (abOn()) {
        if (abVid() !== AB.vid) abClear(false);
        else {
          var v = abMedia();
          // B 를 지나면 A 로 (사용자가 A 앞으로 옮긴 경우는 그 자리에서 다시 B 까지)
          if (v && AB.b >= 0 && !v.paused && !G.inAd() && v.currentTime >= AB.b) v.currentTime = AB.a;
          abPlace();
        }
      }
    } catch (e) { /* ignore */ }
    G.setTimeout.call(W, abLoop, abOn() ? 120 : 600);
  })();
  // 동영상 ⚙ 설정 메뉴의 '구간 반복' 항목 (스피커 모드 항목을 복제해 바로 아래, 지금 상태를 둘째 줄에)
  function abMenuTick() {
    if (role() !== 'player' || !onWatch() || abMusic()) return;
    var menu = document.querySelector('player-settings-menu');
    if (!menu || !menu.getClientRects().length) return;
    var have = menu.querySelector('#glide-ab-item');
    if (have) { var sub = have.querySelector('[data-glide-ab-sub]'); if (sub && sub.textContent !== abLabel()) sub.textContent = abLabel(); return; }
    var spk = menu.querySelector('#glide-spk');
    if (!spk) return;
    var c = spk.cloneNode(true);
    c.id = 'glide-ab-item';
    var leaves = [].filter.call(c.querySelectorAll('*'), function (x) { return !x.children.length && (x.textContent || '').trim(); });
    if (!leaves.length) return;
    leaves[0].textContent = '구간 반복';
    if (leaves[1]) { leaves[1].textContent = abLabel(); leaves[1].setAttribute('data-glide-ab-sub', ''); }
    var ic = c.querySelector('.glide-spk'); if (ic) ic.className = 'glide-spk glide-abi';
    [].forEach.call(c.querySelectorAll('[aria-label]'), function (x) { x.setAttribute('aria-label', '구간 반복'); });
    c.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      try { quCloseMenu(); } catch (x) { /* ignore */ }
      G.setTimeout.call(W, abStep, 120);
    }, true);
    spk.parentNode.insertBefore(c, spk.nextSibling);
  }

  // ===========================================================================
  // 스마트 듣기 (2026-12-16 사용자: 강의·토크 영상을 듣기 좋게). 영상 ⚙ 설정 메뉴 '스마트 듣기'로 켜고 끔 (이 폰 전체, localStorage glide:smart)
  //  ① 말 없는 틈 빠르게: 영상 소리를 captureStream 으로 엿들음(소리가 나가는 길은 그대로 — 동영상 소리는 Web Audio 를 거치지 않는다는 원칙 유지).
  //     0.25초 넘게 조용하면 그동안만 배속을 원래의 2.5배(최대 4배)로, 소리가 나는 순간 원래 배속. 조용함 = 최근 말소리 크기보다 24dB 아래(-62~-36dB 사이)
  //     올린 배속은 html[data-glide-ss]=그 값으로 표시 → 코어(알림 보고·배속 기억·안전장치)와 채널 배속 기억이 무시함. 유튜브 플레이어의 배속 값은 그대로(실제 사이트 확인)
  //  ② 챕터 넘기기: 이어폰 두 번·잠금화면 ⏭ = 다음 챕터, 세 번·⏮ = 지금 챕터 처음(3초 안이면 앞 챕터). 마지막 챕터의 ⏭·첫 챕터 3초 안의 ⏮ 는 예전처럼 다음·이전 영상
  //  음악·광고·저장 중·길게 눌러 2배속 중에는 안 함. 영상마다 줄인 시간을 ⚙ 메뉴 둘째 줄에
  // ===========================================================================
  var SS = { el: null, stream: null, track: null, srcN: null, ctx: null, an: null, buf: null, boost: 0, base: 1, quiet: 0, lv: -30, at: 0, idleAt: 0, vid: '', saved: 0, n: 0, ch: {}, gAt: -1e9, music: false, gVid: '', live: false };
  var SS_KEY = 'glide:smart';
  function ssOn() { try { return localStorage.getItem(SS_KEY) === '1'; } catch (e) { return false; } }
  function ssVideo() { var p = mainPlayer(); return p && p.querySelector('video'); }
  function ssMark(r) { var h = document.documentElement; if (r) { h.setAttribute('data-glide-ss', String(r)); h.setAttribute('data-glide-ssb', String(SS.base)); } else { h.removeAttribute('data-glide-ss'); h.removeAttribute('data-glide-ssb'); } }
  // 올린 배속을 놓음. restore: 아직 우리가 올린 값이면 원래 배속으로 (광고 처리 중이면 배속은 코어 몫이라 안 건드림)
  function ssEnd(v, restore) {
    if (!SS.boost) return;
    var b = SS.boost; SS.boost = 0; ssMark(0);
    // 되돌린 것도 표시(data-glide-ssd): 코어가 말 없는 틈마다 알림·위젯을 다시 그리지 않게 15초에 한 번만 보고
    if (restore && v && v.playbackRate === b) { try { document.documentElement.setAttribute('data-glide-ssd', String(SS.base)); v.playbackRate = SS.base; } catch (e) { /* ignore */ } }
  }
  // 엿듣기 그만 (영상 소리에는 영향 없음)
  function ssDrop() {
    if (SS.srcN) { try { SS.srcN.disconnect(); } catch (e) { /* ignore */ } }
    if (SS.stream) { try { SS.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* ignore */ } }
    SS.srcN = SS.track = SS.stream = SS.el = null;
  }
  // 엿듣기 준비: 영상 요소마다 captureStream 한 번, 소리 트랙이 바뀌면(새 영상) 다시 이음
  function ssTap(v) {
    if (!SS.ctx) {
      var AC = W.AudioContext || W.webkitAudioContext; if (!AC) return false;
      SS.ctx = new AC({ latencyHint: 'interactive' });
      SS.an = SS.ctx.createAnalyser(); SS.an.fftSize = 1024; SS.buf = new Float32Array(SS.an.fftSize); // 48kHz 에서 약 21ms 창 (소리가 돌아오는 걸 빨리 알아채게)
    }
    if (SS.ctx.state !== 'running') { try { SS.ctx.resume(); } catch (e) { /* ignore */ } return false; }
    if (SS.el !== v) {
      ssDrop(); SS.el = v;
      try { SS.stream = v.captureStream(); } catch (e) { SS.stream = null; log('warn', '스마트 듣기: 영상 소리를 읽지 못함 ' + e.message); }
    }
    if (!SS.stream) return false;
    // 영상 트랙은 안 씀: 두면 쓰는 곳이 없어도 화면을 계속 떠 냄(배터리) → 멈추고 뺌 (소리 트랙과 따로라 소리엔 영향 없음)
    SS.stream.getVideoTracks().forEach(function (t) { try { t.stop(); SS.stream.removeTrack(t); } catch (e) { /* ignore */ } });
    // 영상이 끝나지 않고 바뀌면(다음 영상·화질 바꿈) 예전 소리 트랙은 살아 있는 채 조용해지고 새 트랙이 뒤에 붙음 → 늘 마지막 것
    var live = SS.stream.getAudioTracks().filter(function (t) { return t.readyState === 'live'; }), tr = live[live.length - 1];
    if (!tr) return false;
    // 조용해진 예전 소리 트랙은 정리 (영상마다 하나씩 쌓이지 않게)
    live.forEach(function (t) { if (t !== tr) { try { t.stop(); SS.stream.removeTrack(t); } catch (e) { /* ignore */ } } });
    if (tr !== SS.track) {
      if (SS.srcN) { try { SS.srcN.disconnect(); } catch (e) { /* ignore */ } }
      SS.track = tr; SS.srcN = SS.ctx.createMediaStreamSource(new MediaStream([tr])); SS.srcN.connect(SS.an);
    }
    return true;
  }
  // 한 번 보고 다음에 볼 때까지 기다릴 ms 를 돌려줌
  function ssTick() {
    var now = performance.now();
    // 음악 여부·영상 ID·라이브는 0.5초마다만 (musicNow 는 대기열 세션을 읽어서 25ms 마다 부르기엔 무거움)
    if (now - SS.gAt > 500) {
      SS.gAt = now; var de = document.documentElement; SS.music = G.musicNow() || !!(de && de.hasAttribute('data-glide-mv')); // 문서 시작 때는 html 이 아직 없음
      if (!G.inAd()) { var vd = null; try { vd = mainPlayer().getVideoData(); } catch (e) { /* ignore */ } SS.gVid = G.currentVideoId(mainPlayer()) || ''; SS.live = !!(vd && vd.isLive); }
    }
    var on = S().enabled && ssOn() && role() === 'player' && onWatch() && !SS.music && !G.capturing();
    var v = on ? ssVideo() : null;
    if (SS.boost) {
      // 남이 배속을 바꿈(사용자·유튜브·광고 처리·새 영상): 올린 상태만 놓음. 끄거나 다른 요소로 바뀌면 원래 배속으로
      if (!SS.el || SS.el.playbackRate !== SS.boost) { SS.boost = 0; ssMark(0); }
      else if (!on || v !== SS.el) ssEnd(SS.el, !G.inAd());
    }
    if (on && v && !G.inAd()) { // 중간 광고 동안은 영상 ID 가 광고 것이라 안 봄 (줄인 시간이 처음부터 다시 세지 않게)
      var vid = SS.gVid;
      if (vid !== SS.vid) {
        if (SS.vid && SS.n) log('info', '스마트 듣기: 말 없는 틈 ' + SS.n + '번 빠르게, ' + Math.round(SS.saved) + '초 줄임');
        SS.vid = vid; SS.saved = 0; SS.n = 0; SS.lv = -30; SS.quiet = 0;
      }
    }
    // 라이브는 안 함: 앞당겨 틀 버퍼가 거의 없어 빨리 틀면 곧 멈춰 불러오기를 되풀이함
    var busy = !v || v.paused || v.seeking || v.ended || v.readyState < 3 || G.inAd() || SS.live || !!document.documentElement.dataset.glideHold;
    if (!on || busy) {
      ssEnd(SS.el, !G.inAd());
      SS.quiet = 0; SS.at = 0;
      if (!on && SS.el) ssDrop();
      // 멈춘 지 20초면 소리 읽기도 쉼 (배터리)
      if (SS.ctx && SS.ctx.state === 'running') { if (!SS.idleAt) SS.idleAt = Date.now(); else if (Date.now() - SS.idleAt > 20000) { try { SS.ctx.suspend(); } catch (e) { /* ignore */ } } }
      return on ? 150 : 700;
    }
    SS.idleAt = 0;
    if (!ssTap(v)) { ssEnd(v, true); SS.quiet = 0; SS.at = 0; return 250; } // 소리를 못 읽는 동안 올린 배속을 남겨 두지 않음
    var dt = SS.at ? now - SS.at : 0; SS.at = now;
    // 확인이 늦게 돌면(화면 꺼짐 등으로 타이머가 느려짐) 말소리를 빠르게 틀 수 있으니 올린 배속을 놓고 이번엔 안 봄
    if (dt > 150) { ssEnd(v, true); SS.quiet = 0; return 25; }
    SS.an.getFloatTimeDomainData(SS.buf);
    var s = 0, b = SS.buf; for (var i = 0; i < b.length; i++) s += b[i] * b[i];
    var db = 10 * Math.log10(s / b.length + 1e-12);
    // 말소리 크기: 커지면 빨리 따라가고 작아지면 천천히(초당 1.5dB)
    SS.lv = db > SS.lv ? SS.lv + (db - SS.lv) * 0.3 : Math.max(-50, SS.lv - dt * 0.0015);
    var th = Math.max(-62, Math.min(-36, SS.lv - 24));
    if (!SS.boost) SS.base = v.playbackRate;
    SS.quiet = db < th ? SS.quiet + dt : 0;
    if (SS.boost) {
      if (!SS.quiet) ssEnd(v, true);
      else SS.saved += dt / 1000 * (SS.boost / SS.base - 1);
    } else if (SS.quiet >= 250) {
      var r = Math.min(4, Math.round(SS.base * 250) / 100);
      if (r > SS.base + 0.1) { SS.boost = r; ssMark(r); try { v.playbackRate = r; SS.n++; } catch (e) { SS.boost = 0; ssMark(0); } }
    }
    return 25;
  }
  (function ssLoop() { var ms = 700; try { ms = ssTick() || 700; } catch (e) { ms = 700; try { ssEnd(SS.el, !G.inAd()); } catch (x) { /* ignore */ } if (!SS.err) { SS.err = 1; log('warn', '스마트 듣기 멈춤: ' + e.message); } } G.setTimeout.call(W, ssLoop, ms); })();
  // 챕터: 플레이어가 가진 영상 정보(getWatchNextResponse — 모바일은 /watch?pbj=1 로 받아 next 요청이 따로 없음)의
  // 진행 막대 챕터 (playerOverlays…multiMarkersPlayerBarRenderer.markersMap[].value.chapters[].chapterRenderer). 누를 때만 읽고 영상마다 기억
  function ssChapters(vid) {
    if (SS.ch[vid]) return SS.ch[vid];
    var root = null, mm = null, list = [];
    try { root = mainPlayer().getWatchNextResponse(); } catch (e) { return null; }
    try { if (root.currentVideoEndpoint.watchEndpoint.videoId !== vid) return null; } catch (e) { return null; }
    try { mm = root.playerOverlays.playerOverlayRenderer.decoratedPlayerBarRenderer.decoratedPlayerBarRenderer.playerBar.multiMarkersPlayerBarRenderer.markersMap; } catch (e) { mm = null; }
    (mm || []).some(function (m) {
      var cs = m && m.value && m.value.chapters;
      if (!Array.isArray(cs) || cs.length < 2) return false;
      list = cs.map(function (c) { c = c.chapterRenderer || {}; var tt = c.title || {}; return { t: (+c.timeRangeStartMillis || 0) / 1000, title: tt.simpleText || (tt.runs || []).map(function (x) { return x.text; }).join('') }; }).filter(function (c) { return isFinite(c.t); });
      return list.length > 1;
    });
    if (list.length < 2) return null;
    SS.ch = {}; // 지금 영상 것만
    return (SS.ch[vid] = list.sort(function (a, b) { return a.t - b.t; }));
  }
  // 이어폰·잠금화면의 이전·다음 → 챕터. 넘길 챕터가 없으면 false (예전처럼 영상)
  function ssChapterGo(cmd) {
    if (!S().enabled || !ssOn() || role() !== 'player' || !onWatch() || G.musicNow() || G.inAd() || G.capturing()) return false;
    var v = ssVideo(), ch = ssChapters(G.currentVideoId(mainPlayer()) || '');
    if (!v || !ch) return false;
    var t = v.currentTime || 0, i = 0;
    for (var k = 0; k < ch.length; k++) if (ch[k].t <= t + 0.1) i = k; // 방금 챕터 처음으로 옮긴 자리도 그 챕터로 (경계 바로 앞에서 누르면 한 챕터를 건너뛰지 않게 짧게)
    var to = cmd === 'next' ? (i + 1 < ch.length ? i + 1 : -1) : t - ch[i].t > 3 ? i : i - 1;
    if (to < 0) return false;
    ssEnd(v, true);
    v.currentTime = ch[to].t;
    hint((to > i ? '다음 챕터 · ' : '챕터 · ') + ch[to].title, 1800);
    log('info', '스마트 듣기: 챕터 ' + (to + 1) + '/' + ch.length + ' ' + ch[to].title);
    return true;
  }
  if (G.setVideoKeys) G.setVideoKeys(ssChapterGo);
  function ssLabel() { return !ssOn() ? '끔' : SS.saved >= 1 && SS.vid === (G.currentVideoId(mainPlayer()) || '') ? '켜짐 · ' + Math.round(SS.saved) + '초 줄임' : '켜짐'; }
  // ⚙ 설정 메뉴 '스마트 듣기' (구간 반복 항목을 복제해 그 아래, 지금 상태를 둘째 줄에)
  function ssMenuTick() {
    if (!S().enabled || role() !== 'player' || !onWatch() || G.musicNow()) return;
    var menu = document.querySelector('player-settings-menu');
    if (!menu || !menu.getClientRects().length) return;
    var have = menu.querySelector('#glide-ss-item');
    if (have) { var sub = have.querySelector('[data-glide-ss-sub]'); if (sub && sub.textContent !== ssLabel()) sub.textContent = ssLabel(); return; }
    var after = menu.querySelector('#glide-ab-item') || menu.querySelector('#glide-spk');
    if (!after) return;
    var c = after.cloneNode(true);
    c.id = 'glide-ss-item';
    var leaves = [].filter.call(c.querySelectorAll('*'), function (x) { return !x.children.length && (x.textContent || '').trim(); });
    if (!leaves.length) return;
    leaves[0].textContent = '스마트 듣기';
    if (leaves[1]) { leaves[1].textContent = ssLabel(); leaves[1].removeAttribute('data-glide-ab-sub'); leaves[1].setAttribute('data-glide-ss-sub', ''); }
    var ic = c.querySelector('.glide-spk'); if (ic) ic.className = 'glide-spk glide-ssi';
    [].forEach.call(c.querySelectorAll('[aria-label]'), function (x) { x.setAttribute('aria-label', '스마트 듣기'); });
    c.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      try { quCloseMenu(); } catch (x) { /* ignore */ }
      var on = !ssOn();
      try { if (on) localStorage.setItem(SS_KEY, '1'); else localStorage.removeItem(SS_KEY); } catch (x) { /* ignore */ }
      if (!on) { ssEnd(SS.el, true); ssDrop(); }
      hint(on ? '스마트 듣기 켬' : '스마트 듣기 끔', 1600);
      log('info', '스마트 듣기 ' + (on ? '켬' : '끔'));
    }, true);
    after.parentNode.insertBefore(c, after.nextSibling);
  }

  // ---- 밤 소리 고르게 (2026-12-16 사용자가 고름): 동영상 ⚙ 메뉴에서 켜고 끔(glide:night, 영상이 바뀌어도 유지).
  //  작은 대사는 키우고 큰 소리(폭발·웃음·음악)는 눌러 음량을 자주 안 만져도 되게. 소리 처리는 아래 이퀄라이저(eqTick)의 압축기를 같이 씀 ----
  var NS_KEY = 'glide:night';
  function nsOn() { try { return localStorage.getItem(NS_KEY) === '1'; } catch (e) { return false; } }
  function nsWant() { return S().enabled && nsOn() && role() === 'player' && onWatch(); }
  function nsMenuTick() {
    if (!S().enabled || role() !== 'player' || !onWatch() || G.musicNow()) return;
    var menu = document.querySelector('player-settings-menu');
    if (!menu || !menu.getClientRects().length) return;
    var lb = nsOn() ? '켬' : '끔', have = menu.querySelector('#glide-ns-item');
    if (have) { var s2 = have.querySelector('[data-glide-ns-sub]'); if (s2 && s2.textContent !== lb) s2.textContent = lb; return; }
    var after = menu.querySelector('#glide-bm-item') || menu.querySelector('#glide-ss-item') || menu.querySelector('#glide-ab-item') || menu.querySelector('#glide-spk');
    if (!after) return;
    var c = after.cloneNode(true);
    c.id = 'glide-ns-item';
    var leaves = [].filter.call(c.querySelectorAll('*'), function (x) { return !x.children.length && (x.textContent || '').trim(); });
    if (!leaves.length) return;
    leaves[0].textContent = '밤 소리 고르게';
    if (leaves[1]) { leaves[1].textContent = lb; ['data-glide-ab-sub', 'data-glide-ss-sub', 'data-glide-bm-sub'].forEach(function (a) { leaves[1].removeAttribute(a); }); leaves[1].setAttribute('data-glide-ns-sub', ''); }
    var ic = c.querySelector('.glide-spk'); if (ic) ic.className = 'glide-spk glide-nsi';
    [].forEach.call(c.querySelectorAll('[aria-label]'), function (x) { x.setAttribute('aria-label', '밤 소리 고르게'); });
    c.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      try { quCloseMenu(); } catch (x) { /* ignore */ }
      var on = !nsOn();
      try { if (on) localStorage.setItem(NS_KEY, '1'); else localStorage.removeItem(NS_KEY); } catch (x) { /* ignore */ }
      try { eqTick(MP.on); } catch (x) { /* ignore */ }
      hint(on ? '밤 소리 고르게 켬' : '밤 소리 고르게 끔', 1600);
      log('info', '밤 소리 고르게 ' + (on ? '켬' : '끔'));
    }, true);
    after.parentNode.insertBefore(c, after.nextSibling);
  }

  // ---- 순간 북마크 (2026-12-16 사용자가 고름): 영상 아래 버튼 줄 '북마크'(전체화면은 ⚙ 메뉴 '이 순간 북마크') → 지금 영상·시각을 이 폰에 기억(glide:bm, 300개, 백업 포함).
  //  '내 페이지'(시청 기록 줄 아래) '북마크한 순간' → 아래 창 목록, 누르면 그 시각부터(주소 t + 영상 웹뷰가 한 번 더 맞춤), ✕ 로 지움(실행 취소) ----
  var BM_KEY = 'glide:bm', BM_GO = 'glide:bmGo', BM = { sheet: null, row: null, note: null };
  function bmAll() { var a = gmLsGet(BM_KEY); return Array.isArray(a) ? a.filter(function (x) { return x && /^[\w-]{11}$/.test(x.id) && x.t >= 0; }) : []; }
  function bmSay(text, undo, more) { if (fullscreenEl() || inFull()) hint(text, 1800); else fbToast(text, undo, more); }
  function bmAdd() {
    var p = mainPlayer(), v = p && p.querySelector('video'), id = G.currentVideoId(p);
    if (!v || !id || G.inAd() || !(v.duration > 0)) { bmSay('영상이 나오면 다시 눌러 주세요'); return; }
    var t = Math.floor(v.currentTime || 0), list = bmAll();
    if (list.some(function (x) { return x.id === id && Math.abs(x.t - t) < 3; })) { bmSay('이미 북마크한 순간이에요'); return; }
    var vd = null; try { vd = p.getVideoData && p.getVideoData(); } catch (e) { /* ignore */ }
    var ch = curChannel(), it = { id: id, t: t, title: (vd && vd.title) || '', ch: (ch && ch.author) || (vd && vd.author) || '', d: Math.round(v.duration), at: Date.now() };
    list.unshift(it); if (list.length > 300) list.length = 300;
    gmLsSet(BM_KEY, list);
    log('info', '순간 북마크 ' + abFmt(t) + ' [' + id + ']');
    bmSay(abFmt(t) + ' 북마크했어요', function () { gmLsSet(BM_KEY, bmAll().filter(function (x) { return !(x.id === id && x.at === it.at); })); }, { text: '메모', fn: function () { bmNote(it); } });
  }
  function bmMenuTick() {
    if (!S().enabled || role() !== 'player' || !onWatch() || G.musicNow()) return;
    var menu = document.querySelector('player-settings-menu');
    if (!menu || !menu.getClientRects().length) return;
    var v = mainPlayer() && mainPlayer().querySelector('video'), sub = '지금 ' + abFmt(v ? v.currentTime : 0);
    var have = menu.querySelector('#glide-bm-item');
    if (have) { var s2 = have.querySelector('[data-glide-bm-sub]'); if (s2 && s2.textContent !== sub) s2.textContent = sub; return; }
    var after = menu.querySelector('#glide-ss-item') || menu.querySelector('#glide-ab-item') || menu.querySelector('#glide-spk');
    if (!after) return;
    var c = after.cloneNode(true);
    c.id = 'glide-bm-item';
    var leaves = [].filter.call(c.querySelectorAll('*'), function (x) { return !x.children.length && (x.textContent || '').trim(); });
    if (!leaves.length) return;
    leaves[0].textContent = '이 순간 북마크';
    if (leaves[1]) { leaves[1].textContent = sub; leaves[1].removeAttribute('data-glide-ab-sub'); leaves[1].removeAttribute('data-glide-ss-sub'); leaves[1].setAttribute('data-glide-bm-sub', ''); }
    var ic = c.querySelector('.glide-spk'); if (ic) ic.className = 'glide-spk glide-bmi';
    [].forEach.call(c.querySelectorAll('[aria-label]'), function (x) { x.setAttribute('aria-label', '이 순간 북마크'); });
    c.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      try { quCloseMenu(); } catch (x) { /* ignore */ }
      bmAdd();
    }, true);
    after.parentNode.insertBefore(c, after.nextSibling);
  }
  // 내 페이지 줄: Glide 시청 기록 줄 바로 아래 (그 줄이 없으면 내 페이지 목록 맨 위)
  function bmRowTick() {
    if (role() !== 'browse' || !onYT() || !/^\/feed\/(you|library)/.test(location.pathname)) return;
    if (!BM.row) {
      BM.row = G.el('button', { id: 'glide-bm-row', type: 'button', 'data-glide': 'bm', style: 'all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;width:calc(100% - 24px);margin:8px 12px;padding:14px 16px;border-radius:12px;' +
        'background:var(--yt-spec-badge-chip-background,rgba(127,127,127,.12));color:inherit;font:500 15px/1.3 Roboto,"Noto Sans KR",sans-serif;cursor:pointer;pointer-events:auto' },
        [G.el('span', { text: '🔖', style: 'font-size:18px' }), G.el('span', { text: '북마크한 순간', style: 'flex:1;font-weight:600' }), G.el('span', { style: 'opacity:.7;font-size:13px' })]);
    }
    var n = bmAll().length, txt = (n ? n + '개 ' : '') + '›';
    if (BM.row.lastChild.textContent !== txt) BM.row.lastChild.textContent = txt;
    var hr = HI.row && HI.row.isConnected ? HI.row : null;
    if (hr) { if (hr.nextSibling !== BM.row) hr.parentNode.insertBefore(BM.row, hr.nextSibling); return; }
    if (BM.row.isConnected) return;
    var host = document.querySelector('ytm-browse ytm-section-list-renderer, ytm-browse .page-container, ytm-browse');
    if (host) host.insertBefore(BM.row, host.firstChild);
  }
  function bmOpen() {
    if (BM.sheet) return;
    try { recTheme(); } catch (x) { /* ignore */ }
    var scrim = G.el('div', { id: 'glide-bms-scrim', 'data-glide': 'bm' });
    var cnt = G.el('span'), list = G.el('div', { 'class': 'ls' });
    var box = G.el('div', { id: 'glide-bms', 'data-glide': 'bm', role: 'dialog', 'aria-label': '북마크한 순간' }, [G.el('div', { 'class': 'gr' }), G.el('div', { 'class': 'hd' }, [G.el('b', { text: '북마크한 순간' }), cnt]), list]);
    var draw = function () {
      var items = bmAll();
      cnt.textContent = items.length ? items.length + '개' : '';
      while (list.firstChild) list.removeChild(list.firstChild);
      if (!items.length) { list.appendChild(G.el('div', { 'class': 'ld', text: '북마크한 순간이 없어요' })); return; }
      items.forEach(function (it) {
        var th = G.el('div', { 'class': 'th' }, [G.el('img', { src: 'https://i.ytimg.com/vi/' + it.id + '/mqdefault.jpg', alt: '', loading: 'lazy' }), G.el('s', { text: abFmt(it.t) })]);
        if (it.d > 0) th.appendChild(G.el('i', { style: 'width:' + Math.min(100, it.t / it.d * 100).toFixed(1) + '%' }));
        var ago = gmAgo((Date.now() - (it.at || 0)) / 1000);
        var go = G.el('button', { type: 'button', 'class': 'go' }, [th, G.el('div', { 'class': 'tx' + (it.note ? ' nt' : '') }, [G.el('b', { text: it.note || it.title || '제목 없음' }), G.el('span', { text: (it.note ? [it.title, ago] : [it.ch, ago]).filter(Boolean).join(' · ') })])]);
        var x = G.el('button', { type: 'button', 'class': 'x', 'aria-label': '북마크 지우기' });
        var ed = G.el('button', { type: 'button', 'class': 'ed', 'aria-label': it.note ? '메모 고치기' : '메모 쓰기' });
        go.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); bmGo(it); }, true);
        ed.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); bmNote(it, draw); }, true);
        x.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation();
          var all = bmAll(), at = -1;
          all.forEach(function (y, k) { if (at < 0 && y.id === it.id && y.at === it.at) at = k; });
          if (at < 0) return;
          all.splice(at, 1); gmLsSet(BM_KEY, all); draw();
          fbToast('북마크를 지웠어요', function () { var now = bmAll(); now.splice(Math.min(at, now.length), 0, it); gmLsSet(BM_KEY, now); if (BM.sheet && BM.sheet.draw) BM.sheet.draw(); });
        }, true);
        list.appendChild(G.el('div', { 'class': 'it' }, [go, G.el('div', { 'class': 'bt' }, [ed, x])]));
      });
    };
    scrim.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); bmClose(); }, true);
    ['touchstart', 'pointerdown', 'click'].forEach(function (t) { box.addEventListener(t, function (e) { e.stopPropagation(); }, false); });
    document.body.appendChild(scrim); document.body.appendChild(box);
    BM.sheet = { box: box, scrim: scrim, draw: draw };
    draw();
    G.setTimeout.call(W, function () { box.classList.add('in'); scrim.classList.add('in'); }, 10);
    lastGeom = ''; reportGeom();
  }
  function bmClose() {
    var s = BM.sheet; if (!s) return; BM.sheet = null;
    s.box.classList.remove('in'); s.scrim.classList.remove('in');
    G.setTimeout.call(W, function () { if (s.box.parentNode) s.box.parentNode.removeChild(s.box); if (s.scrim.parentNode) s.scrim.parentNode.removeChild(s.scrim); }, 220);
    lastGeom = ''; reportGeom();
  }
  // 한 줄 메모 (2026-12-16 사용자가 고름): 북마크한 뒤 알림의 '메모', 또는 목록의 ✎ → 아래 입력 창. 비우고 저장하면 메모 지움.
  //  목록에는 메모가 제목 자리에(제목은 아래 작은 줄로)
  function bmNote(it, done) {
    bmNoteClose();
    try { recTheme(); } catch (x) { /* ignore */ }
    var input = G.el('input', { type: 'text', value: it.note || '', placeholder: '메모 (예: 여기서 양파 넣기)', maxlength: '60', enterkeyhint: 'done', autocomplete: 'off', 'aria-label': '메모' });
    var ok = G.el('button', { type: 'button', 'class': 'ok', text: '저장' });
    var box = G.el('div', { id: 'glide-bmn', 'data-glide': 'bm', role: 'dialog', 'aria-label': '메모' }, [
      G.el('div', { 'class': 'hd' }, [G.el('b', { text: abFmt(it.t) + ' 메모' }), G.el('span', { text: it.title || '' })]), G.el('div', { 'class': 'rw' }, [input, ok])]);
    var scrim = G.el('div', { id: 'glide-bmn-scrim', 'data-glide': 'bm' });
    var save = function () {
      var v = input.value.replace(/\s+/g, ' ').trim().slice(0, 60), all = bmAll(), hit = false;
      all.forEach(function (y) { if (y.id === it.id && y.at === it.at) { hit = true; if (v) y.note = v; else delete y.note; } });
      if (hit) gmLsSet(BM_KEY, all);
      if (v) it.note = v; else delete it.note;
      try { input.blur(); } catch (x) { /* ignore */ }
      bmNoteClose();
      if (!hit) { bmSay('북마크가 지워져 메모를 남기지 못했어요'); if (done) done(); } // 목록이면 지워진 줄도 없앰
      else if (done) done();
      else bmSay(v ? '메모를 남겼어요' : '메모를 지웠어요');
    };
    ok.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); save(); }, true);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    scrim.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); bmNoteClose(); }, true);
    ['touchstart', 'pointerdown', 'click'].forEach(function (t) { box.addEventListener(t, function (e) { e.stopPropagation(); }, false); });
    document.body.appendChild(scrim); document.body.appendChild(box);
    BM.note = { box: box, scrim: scrim };
    G.setTimeout.call(W, function () { box.classList.add('in'); scrim.classList.add('in'); }, 10);
    G.setTimeout.call(W, function () { if (BM.note && BM.note.box === box) try { input.focus(); var n = input.value.length; input.setSelectionRange(n, n); } catch (x) { /* ignore */ } }, 260);
    lastGeom = ''; reportGeom();
  }
  function bmNoteClose() {
    var s = BM.note; if (!s) return; BM.note = null;
    s.box.classList.remove('in'); s.scrim.classList.remove('in');
    G.setTimeout.call(W, function () { if (s.box.parentNode) s.box.parentNode.removeChild(s.box); if (s.scrim.parentNode) s.scrim.parentNode.removeChild(s.scrim); }, 200);
    lastGeom = ''; reportGeom();
  }
  function bmGo(it) {
    bmClose();
    try { localStorage.setItem(BM_GO, JSON.stringify({ id: it.id, t: it.t, at: Date.now() })); } catch (e) { /* ignore */ }
    G.send('openVideo', { url: location.origin + '/watch?v=' + it.id + '&t=' + it.t + 's' });
    log('info', '북마크한 순간 열기 ' + abFmt(it.t) + ' [' + it.id + ']');
  }
  // 영상 웹뷰: 북마크에서 연 영상이 그 시각에서 시작하지 않으면 한 번 맞춤 (앱 안 이동은 주소의 t 를 안 따를 수 있음)
  (function bmGoLoop() {
    try {
      var raw = role() === 'player' && localStorage.getItem(BM_GO);
      if (raw) {
        var g = JSON.parse(raw) || {}, p = mainPlayer(), v = p && p.querySelector('video');
        if (!(Date.now() - g.at < 60000)) localStorage.removeItem(BM_GO);
        else if (v && G.currentVideoId(p) === g.id && v.readyState >= 1 && !G.inAd()) {
          if (Math.abs(v.currentTime - g.t) > 2) v.currentTime = g.t;
          localStorage.removeItem(BM_GO);
        }
      }
    } catch (e) { /* ignore */ }
    G.setTimeout.call(W, bmGoLoop, 500);
  })();

  // ===========================================================================
  // 낚시 제목·썸네일 바꾸기 (DeArrow, 2026-11-27 사용자): 사람들이 고친 제목·장면으로 목록·영상 화면 제목을 바꿔 보여 줌.
  // 협찬 건너뛰기(SponsorBlock)와 같은 곳의 무료 공개 서비스(sponsor.ajay.app). 영상 ID 대신 해시 앞 4글자만 보냄(같은 앞자리 영상들을 한꺼번에 받음).
  // 설정 deArrow: 'off' · 'title'(기본) · 'both'(썸네일도). 유튜브 글자 노드는 건드리지 않음(목록 칸을 다른 영상에 다시 씀):
  // 제목 칸(h3·h2)에 data-gda(바꾼 제목)를 붙이고 원래 자식은 CSS 로 숨긴 뒤 ::before 로 같은 글꼴에 보여 줌. 칸이 다른 영상으로 바뀌면 다음 훑기에서 다시 맞춤
  // ===========================================================================
  var DA = { mem: {}, pend: {}, busy: 0, q: [], t: 0, saved: 0 };
  var DA_KEY = 'glide:da', DA_TTL = 24 * 3600e3;
  function daMode() { var m = S().deArrow; return m === 'off' || m === 'both' ? m : 'title'; }
  function daOn() { return S().enabled && daMode() !== 'off' && onYT() && !inFull(); }
  function daLoad() { if (DA.loaded) return; DA.loaded = true; try { DA.mem = JSON.parse(localStorage.getItem(DA_KEY) || '{}') || {}; } catch (e) { DA.mem = {}; } }
  function daSave() {
    if (Date.now() - DA.saved < 3000) return; DA.saved = Date.now();
    try { var ks = Object.keys(DA.mem); if (ks.length > 2500) { ks.sort(function (a, b) { return (DA.mem[a].at || 0) - (DA.mem[b].at || 0); }).slice(0, ks.length - 2000).forEach(function (k) { delete DA.mem[k]; }); } localStorage.setItem(DA_KEY, JSON.stringify(DA.mem)); } catch (e) { /* ignore */ }
  }
  // DeArrow 고르는 규칙(확장 프로그램과 같게): 맨 앞 후보가 원래 것이 아니고(잠김 또는 표 0 이상)일 때만
  function daPick(v) {
    var o = { t: '', th: -1, at: Date.now() };
    var ts = (v && v.titles) || [], t0 = ts[0];
    if (t0 && !t0.original && (t0.locked || t0.votes >= 0) && t0.title) o.t = String(t0.title).replace(/^>\s*/, '').trim().slice(0, 200);
    var th = (v && v.thumbnails) || [], h0 = th[0];
    if (h0 && !h0.original && (h0.locked || h0.votes >= 0) && typeof h0.timestamp === 'number') o.th = Math.round(h0.timestamp * 1000) / 1000;
    return o;
  }
  function daHex(id) {
    return W.crypto.subtle.digest('SHA-256', new TextEncoder().encode(id)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b).slice(0, 2), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); });
  }
  function daNeed(id) {
    var m = DA.mem[id];
    if ((m && Date.now() - m.at < DA_TTL) || DA.pend[id]) return;
    DA.pend[id] = 1; DA.q.push(id); daPump();
  }
  function daPump() {
    while (DA.busy < 3 && DA.q.length) {
      var id = DA.q.shift(); DA.busy++;
      (function (id) {
        daHex(id).then(function (pre) {
          return fetch('https://sponsor.ajay.app/api/branding/' + pre, { credentials: 'omit' }).then(function (r) { return r.status === 404 ? {} : r.ok ? r.json() : Promise.reject(r.status); }).then(function (all) {
            // 같은 앞자리의 다른 영상도 같이 담아 둠 (화면에 곧 나올 수 있음)
            Object.keys(all || {}).forEach(function (vid) { DA.mem[vid] = daPick(all[vid]); delete DA.pend[vid]; });
            if (!DA.mem[id]) DA.mem[id] = { t: '', th: -1, at: Date.now() };
          });
        }).catch(function () { DA.mem[id] = { t: '', th: -1, at: Date.now() - DA_TTL + 600e3 }; /* 실패는 10분 뒤 다시 */ }).then(function () {
          delete DA.pend[id]; DA.busy--; daSave(); daSoon(); daPump();
        });
      })(id);
    }
  }
  function daSoon() { if (DA.t) return; DA.t = G.setTimeout.call(W, function () { DA.t = 0; try { daScan(); } catch (e) { /* ignore */ } }, 250); }
  var DA_ITEM = 'yt-lockup-view-model, ytm-video-with-context-renderer, ytm-compact-video-renderer, ytm-video-card-renderer';
  function daSetTitle(h, id, t) {
    if (!h) return;
    if (t) {
      if (h.getAttribute('data-gda') !== t || h.getAttribute('data-gda-id') !== id) {
        var sp = h.querySelector('span') || h, cs = getComputedStyle(sp);
        h.style.setProperty('--gda-fs', cs.fontSize); h.style.setProperty('--gda-fw', cs.fontWeight); h.style.setProperty('--gda-lh', cs.lineHeight);
        h.setAttribute('data-gda', t); h.setAttribute('data-gda-id', id);
      }
    } else if (h.hasAttribute('data-gda')) { h.removeAttribute('data-gda'); h.removeAttribute('data-gda-id'); }
  }
  function daSetThumb(box, id, th) {
    if (!box) return;
    if (th >= 0 && daMode() === 'both') {
      if (box.getAttribute('data-gdath') !== id) {
        box.style.setProperty('--gda-th', 'url("https://dearrow-thumb.ajay.app/api/v1/getThumbnail?videoID=' + id + '&time=' + th + '")');
        box.setAttribute('data-gdath', id);
      }
    } else if (box.hasAttribute('data-gdath')) { box.removeAttribute('data-gdath'); box.style.removeProperty('--gda-th'); }
  }
  function daIdOf(host) {
    var a = host.querySelector('a[href*="/watch?v="], a[href*="/shorts/"]');
    if (!a) return '';
    var h = a.getAttribute('href') || '', m = /[?&]v=([\w-]{11})/.exec(h) || /\/shorts\/([\w-]{11})/.exec(h);
    return m ? m[1] : '';
  }
  function daScan() {
    var on = daOn();
    if (!on) { // 꺼지면 붙여 둔 것 걷기
      [].forEach.call(document.querySelectorAll('[data-gda]'), function (h) { h.removeAttribute('data-gda'); h.removeAttribute('data-gda-id'); });
      [].forEach.call(document.querySelectorAll('[data-gdath]'), function (b) { b.removeAttribute('data-gdath'); b.style.removeProperty('--gda-th'); });
      return;
    }
    daLoad();
    var vh = innerHeight;
    [].forEach.call(document.querySelectorAll(DA_ITEM), function (host) {
      if (host.closest('[data-glide]')) return; // Glide 화면(음악·추천 탭)은 제외
      var r = host.getBoundingClientRect();
      if (!r.height || r.bottom < -vh || r.top > vh * 2.5) return;
      var id = daIdOf(host); if (!id) return;
      var h = host.querySelector('h3, .yt-lockup-metadata-view-model__title, [class*="LockupMetadataViewModelTitle"]');
      var img = host.querySelector('img'), box = img && (img.closest('ytm-thumbnail-cover, yt-thumbnail-view-model, .video-thumbnail-container-large') || img.parentElement);
      var m = DA.mem[id];
      if (!m || Date.now() - m.at > DA_TTL) { daNeed(id); if (h && h.getAttribute('data-gda-id') !== id) daSetTitle(h, id, ''); if (box && box.getAttribute('data-gdath') !== id) daSetThumb(box, id, -1); return; }
      daSetTitle(h, id, m.t); daSetThumb(box, id, m.th);
    });
    // 영상 화면 제목 (영상 웹뷰)
    if (role() === 'player' && onWatch()) {
      var wid = new URLSearchParams(location.search).get('v'), wh = document.querySelector('h2.ytVideoMetadataViewModelTitle, .slim-video-information-title');
      if (wid && wh) { var wm = DA.mem[wid]; if (!wm || Date.now() - wm.at > DA_TTL) daNeed(wid); else daSetTitle(wh, wid, wm.t); }
    }
  }
  (function daLoop() { try { daScan(); } catch (e) { /* ignore */ } G.setTimeout.call(W, daLoop, 700); })();
  W.addEventListener('scroll', function () { if (daOn()) daSoon(); }, { capture: true, passive: true });

  // ===========================================================================
  // 구독 채널 묶음 (2026-11-27 사용자): 구독 탭 채널 사진 줄 아래에 유튜브 칩과 같은 모양의 한 줄 [전체] [안 본 것] [내 묶음…] [＋].
  // 묶음을 고르면 그 채널들의 영상만 (쇼츠 줄은 숨김), '안 본 것'은 Glide 가 이 폰에 남긴 기록(이어보기·시청 기록·추천 기록)에 없는 영상만.
  // ＋ = 새 묶음(이름 + 구독 채널 고르기), 묶음 칩 길게 누르기 = 고치기·지우기. 묶음은 앱 설정 subGroups (백업에 같이 들어감)
  // ===========================================================================
  var SG = { el: null, sel: 'all', sheet: null, seen: null, seenAt: 0, subs: null, tick: 0, empty: null };
  try { SG.sel = sessionStorage.getItem('glide:sgSel') || 'all'; } catch (e) { /* ignore */ }
  function sgOn() { return role() === 'browse' && onYT() && !!S().enabled && location.pathname === '/feed/subscriptions'; }
  function sgGroups() { var g = S().subGroups; return Array.isArray(g) ? g.filter(function (x) { return x && x.id && x.name; }) : []; }
  function sgKeyNorm(h) { try { h = decodeURIComponent(h || ''); } catch (e) { /* ignore */ } return h.split(/[?#]/)[0].replace(/\/(videos|shorts|streams|featured)$/, '').toLowerCase(); }
  function sgSave(groups) { G.send('subGroupsSave', { groups: groups }); }
  function sgPick(sel) { SG.sel = sel; try { sessionStorage.setItem('glide:sgSel', sel); } catch (e) { /* ignore */ } sgDraw(); sgFilter(); try { W.scrollTo(0, 0); } catch (e) { /* ignore */ } }
  // 칩 줄 (유튜브 홈 칩과 같은 크기·모양: 높이 32, 모서리 8, 글자 14 굵게 500)
  function sgDraw() {
    if (!SG.el) {
      SG.el = G.el('div', { id: 'glide-sg', 'data-glide': 'sg' });
      ['touchstart', 'pointerdown', 'click'].forEach(function (t) { SG.el.addEventListener(t, function (e) { e.stopPropagation(); }, false); });
    }
    var el = SG.el, groups = sgGroups();
    if (SG.sel !== 'all' && SG.sel !== 'new' && !groups.some(function (g) { return g.id === SG.sel; })) SG.sel = 'all';
    while (el.firstChild) el.removeChild(el.firstChild);
    var chip = function (key, label, cls) {
      var b = G.el('button', { type: 'button', 'class': 'sgc' + (SG.sel === key ? ' on' : '') + (cls ? ' ' + cls : ''), text: label });
      var lp = 0, moved = false, sx = 0;
      b.addEventListener('touchstart', function (e) { moved = false; b._lpDone = false; sx = e.touches[0].clientX; if (key.indexOf('g') === 0) lp = G.setTimeout.call(W, function () { lp = 0; b._lpDone = true; G.send('haptic', { kind: 'long' }); sgEdit(key); }, 480); }, { passive: true });
      b.addEventListener('touchmove', function (e) { if (Math.abs(e.touches[0].clientX - sx) > 8) { moved = true; if (lp) { clearTimeout(lp); lp = 0; } } }, { passive: true });
      b.addEventListener('touchend', function () { if (lp) { clearTimeout(lp); lp = 0; } }, { passive: true });
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (moved || b._lpDone) return;
        if (key === 'add') { sgEdit(null); return; }
        sgPick(key);
      }, true);
      el.appendChild(b);
    };
    chip('all', '전체'); chip('new', '안 본 것');
    groups.forEach(function (g) { chip(g.id, g.name); });
    chip('add', '＋', 'add');
    el.lastChild.setAttribute('aria-label', '묶음 만들기');
  }
  // 채널 사진 아래 이름 (모바일 웹은 '>'가 있으면 이름을 안 그림 → 링크의 읽어 주기 이름을 글자로). 가로로 넘기게 했으니 읽어 주기 숨김도 풂
  function sgBarNames() {
    var box = document.querySelector('.YtmChannelListSubMenuRendererAvatars');
    if (!box) return;
    if (box.getAttribute('aria-hidden') === 'true') box.removeAttribute('aria-hidden');
    [].forEach.call(box.querySelectorAll('.YtmChannelListSubMenuAvatarRendererHost a'), function (a) {
      if (a.parentNode.querySelector('h4')) return;
      var n = String(a.getAttribute('aria-label') || '').replace(/\s*[,·•-]?\s*(새 (콘텐츠|동영상|영상)|라이브|실시간|live now|new content)[^]*$/i, '').trim();
      if (n && a.getAttribute('data-glide-nm') !== n) a.setAttribute('data-glide-nm', n);
    });
  }
  function sgPlace() {
    var row = document.querySelector('ytm-channel-list-sub-menu-renderer');
    if (!row || !SG.el) return false;
    if (SG.el.previousElementSibling !== row || SG.el.parentNode !== row.parentNode) row.parentNode.insertBefore(SG.el, row.nextSibling);
    return true;
  }
  // 이 폰에서 본 영상 (앱에 물음, 1분 보관)
  function sgSeen() {
    if (SG.seen && Date.now() - SG.seenAt < 60e3) return SG.seen;
    if (!SG.asked || Date.now() - SG.asked > 5000) { SG.asked = Date.now(); G.send('watchedAsk', {}); }
    return SG.seen || {};
  }
  G.onCommand('watchedIds', function (arg) { var m = {}; ((arg && arg.ids) || []).forEach(function (id) { m[id] = 1; }); SG.seen = m; SG.seenAt = Date.now(); if (sgOn()) sgFilter(); });
  function sgItemInfo(it) {
    var ch = it.querySelector('a[href^="/@"], a[href^="/channel/"]'), v = it.querySelector('a[href*="/watch?v="]');
    var vid = v ? (/[?&]v=([\w-]{11})/.exec(v.getAttribute('href') || '') || [])[1] : '';
    return { ch: ch ? sgKeyNorm(ch.getAttribute('href')) : '', vid: vid || '' };
  }
  function sgFilter() {
    if (!sgOn()) return;
    var sel = SG.sel, g = null;
    if (sel !== 'all' && sel !== 'new') g = sgGroups().filter(function (x) { return x.id === sel; })[0] || null;
    var keys = {}; if (g) (g.ch || []).forEach(function (c) { if (c.k) keys[sgKeyNorm(c.k)] = 1; if (c.id) keys['/channel/' + String(c.id).toLowerCase()] = 1; });
    var seen = sel === 'new' ? sgSeen() : null, shown = 0, total = 0;
    // 폰(로그인)은 격자(ytm-rich-grid-renderer), PC 로그아웃은 목록(ytm-section-list-renderer) 구조
    var items = document.querySelectorAll('ytm-rich-grid-renderer ytm-rich-item-renderer, ytm-rich-grid-renderer ytm-rich-section-renderer, ytm-section-list-renderer ytm-rich-item-renderer, ytm-section-list-renderer ytm-item-section-renderer > ytm-video-with-context-renderer, ytm-section-list-renderer ytm-reel-shelf-renderer, ytm-section-list-renderer ytm-rich-section-renderer');
    [].forEach.call(items, function (it) {
      if (it.parentElement && it.parentElement.closest('ytm-rich-item-renderer')) return;
      var hide = false;
      if (sel !== 'all') {
        if (/reel-shelf|rich-section/i.test(it.tagName)) hide = true;
        else {
          var inf = sgItemInfo(it);
          if (g) hide = !inf.ch || !keys[inf.ch];
          else if (seen) hide = !!(inf.vid && seen[inf.vid]);
        }
      }
      if (!/reel-shelf|rich-section/i.test(it.tagName)) { total++; if (!hide) shown++; }
      if (hide !== it.hasAttribute('data-glide-sgx')) { if (hide) it.setAttribute('data-glide-sgx', ''); else it.removeAttribute('data-glide-sgx'); }
    });
    // 걸러서 남은 게 없을 때 한 줄 안내 (유튜브가 더 불러오면 사라짐)
    if (!SG.empty) SG.empty = G.el('div', { id: 'glide-sg-empty', 'data-glide': 'sg' });
    var msg = sel === 'all' || shown || !total ? '' : g ? '이 묶음 채널의 새 영상이 아직 없어요' : '모두 본 영상이에요';
    SG.empty.textContent = msg; SG.empty.hidden = !msg;
    if (SG.el && SG.empty.parentNode !== SG.el.parentNode) SG.el.parentNode.insertBefore(SG.empty, SG.el.nextSibling);
  }
  // 구독 채널 목록 (내 계정 구독 목록 읽기: 시청 기록과 무관. 실패하면 지금 피드에 보이는 채널들로)
  function sgSubs() {
    if (SG.subs && Date.now() - SG.subs.t < 10 * 60e3) return Promise.resolve(SG.subs.v);
    var fromFeed = function () {
      var m = {}, out = [];
      [].forEach.call(document.querySelectorAll('ytm-channel-list-sub-menu-renderer a[href^="/@"], ytm-section-list-renderer a[href^="/@"]'), function (a) {
        var k = sgKeyNorm(a.getAttribute('href')); if (!k || m[k]) return; m[k] = 1;
        var img = a.querySelector('img'), nm = (a.getAttribute('aria-label') || a.textContent || '').trim() || k.replace(/^\/@/, '');
        out.push({ k: k, id: '', n: nm.slice(0, 40), img: img ? img.src : '' });
      });
      return out;
    };
    return gmYtAuth('browse', { browseId: 'FEchannels' }).then(function (j) {
      if (!j) return fromFeed();
      var out = [];
      (function walk(o, d) { if (!o || typeof o !== 'object' || d > 40) return; if (o.channelListItemRenderer) { var x = o.channelListItemRenderer, url = ((x.navigationEndpoint || {}).commandMetadata || {}).webCommandMetadata; var t = x.title && (x.title.runs ? x.title.runs.map(function (r) { return r.text; }).join('') : x.title.simpleText); var th = x.thumbnail && x.thumbnail.thumbnails && x.thumbnail.thumbnails.slice(-1)[0]; out.push({ k: url && url.url ? sgKeyNorm(url.url) : '', id: x.channelId || '', n: String(t || '').slice(0, 40), img: th ? (th.url.indexOf('//') === 0 ? 'https:' + th.url : th.url) : '' }); return; } for (var k in o) walk(o[k], d + 1); })(j, 0);
      return out.length ? out : fromFeed();
    }, fromFeed).then(function (v) { SG.subs = { v: v, t: Date.now() }; return v; });
  }
  // 묶음 만들기·고치기 (아래에서 올라오는 창: 이름 · 채널 목록 체크 · 저장 / 고칠 때는 지우기)
  function sgEdit(id) {
    if (SG.sheet) sgSheetClose();
    var groups = sgGroups(), g = id ? groups.filter(function (x) { return x.id === id; })[0] : null;
    var pick = {}; (g ? g.ch || [] : []).forEach(function (c) { pick[c.k || c.id] = c; });
    var scrim = G.el('div', { id: 'glide-sgs-scrim', 'data-glide': 'sg' });
    var name = G.el('input', { type: 'text', 'class': 'nm', placeholder: '묶음 이름 (예: 공부)', maxlength: '20', value: g ? g.name : '', enterkeyhint: 'done' });
    var list = G.el('div', { 'class': 'ls' }, [G.el('div', { 'class': 'ld', text: '구독 채널을 불러오는 중…' })]);
    var count = G.el('span', { 'class': 'ct' });
    var save = G.el('button', { type: 'button', 'class': 'sv', text: '저장' });
    var del = g ? G.el('button', { type: 'button', 'class': 'dl', text: '지우기' }) : null;
    var head = G.el('div', { 'class': 'hd' }, [G.el('b', { text: g ? '묶음 고치기' : '새 묶음' }), count]);
    var foot = G.el('div', { 'class': 'ft' }, [del, G.el('span', { 'class': 'sp' }), G.el('button', { type: 'button', 'class': 'cn', text: '취소' }), save].filter(Boolean));
    var box = G.el('div', { id: 'glide-sgs', 'data-glide': 'sg' }, [G.el('div', { 'class': 'gr' }), head, name, list, foot]);
    var upd = function () { var n = Object.keys(pick).length; count.textContent = n ? n + '개 채널' : ''; save.disabled = !n || !name.value.trim(); };
    name.addEventListener('input', upd);
    scrim.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); sgSheetClose(); }, true);
    foot.querySelector('.cn').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); sgSheetClose(); }, true);
    save.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var nm = name.value.trim().slice(0, 20), ch = Object.keys(pick).map(function (k) { var c = pick[k]; return { k: c.k || '', id: c.id || '', n: c.n || '' }; });
      if (!nm || !ch.length) return;
      var nid = g ? g.id : 'g' + Date.now().toString(36);
      var next = sgGroups().filter(function (x) { return x.id !== nid; });
      var item = { id: nid, name: nm, ch: ch };
      if (g) next.splice(groups.indexOf(g), 0, item); else next.push(item);
      sgSave(next); 
      sgSheetClose(); SG.sel = nid; try { sessionStorage.setItem('glide:sgSel', nid); } catch (x) { /* ignore */ }
      G.setTimeout.call(W, function () { sgDraw(); sgFilter(); }, 250); // 앱이 설정을 돌려준 뒤
    }, true);
    if (del) del.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = '정말 지우기'; return; }
      sgSave(sgGroups().filter(function (x) { return x.id !== g.id; })); sgSheetClose(); if (SG.sel === g.id) SG.sel = 'all';
      G.setTimeout.call(W, function () { sgDraw(); sgFilter(); }, 250);
    }, true);
    ['touchstart', 'pointerdown', 'click'].forEach(function (t) { box.addEventListener(t, function (e) { e.stopPropagation(); }, false); });
    document.body.appendChild(scrim); document.body.appendChild(box);
    SG.sheet = { box: box, scrim: scrim };
    G.setTimeout.call(W, function () { box.classList.add('in'); scrim.classList.add('in'); }, 10);
    upd(); lastGeom = ''; reportGeom();
    sgSubs().then(function (subs) {
      if (!SG.sheet || SG.sheet.box !== box) return;
      while (list.firstChild) list.removeChild(list.firstChild);
      if (!subs.length) { list.appendChild(G.el('div', { 'class': 'ld', text: '구독 채널을 찾지 못했어요' })); return; }
      subs.forEach(function (c) {
        var key = c.k || c.id, on = !!(pick[key] || (c.id && pick[c.id]));
        if (on && !pick[key]) { pick[key] = pick[c.id]; delete pick[c.id]; }
        var row = G.el('button', { type: 'button', 'class': 'ch' + (on ? ' on' : '') }, [G.el('img', { src: c.img || '', alt: '', loading: 'lazy' }), G.el('span', { text: c.n || key }), G.el('i')]);
        row.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (pick[key]) delete pick[key]; else pick[key] = c; row.classList.toggle('on', !!pick[key]); upd(); }, true);
        list.appendChild(row);
      });
      upd();
    });
  }
  function sgSheetClose() {
    var s = SG.sheet; if (!s) return; SG.sheet = null;
    s.box.classList.remove('in'); s.scrim.classList.remove('in');
    G.setTimeout.call(W, function () { if (s.box.parentNode) s.box.parentNode.removeChild(s.box); if (s.scrim.parentNode) s.scrim.parentNode.removeChild(s.scrim); }, 220);
    lastGeom = ''; reportGeom();
  }
  (function sgLoop() {
    try {
      if (sgOn()) { try { recTheme(); } catch (x) { /* ignore */ } if (!SG.el || !SG.el.isConnected) sgDraw(); if (sgPlace()) sgFilter(); sgBarNames(); }
      else {
        if (SG.sheet && location.pathname !== '/feed/subscriptions') sgSheetClose();
        // 구독 탭을 떠나면 칩 줄을 뺌 (유튜브가 같은 칸을 홈에서도 써서 홈 위에 '전체·안 본 것·＋'가 남았음, 2026-12-13 폰)
        if (SG.el && SG.el.parentNode) {
          SG.el.parentNode.removeChild(SG.el);
          if (SG.empty && SG.empty.parentNode) SG.empty.parentNode.removeChild(SG.empty);
          [].forEach.call(document.querySelectorAll('[data-glide-sgx]'), function (x) { x.removeAttribute('data-glide-sgx'); });
        }
      }
    } catch (e) { /* ignore */ }
    G.setTimeout.call(W, sgLoop, sgOn() ? 500 : 1000);
  })();

  // ---- 검색 결과 필터 칩 (2026-12-12, 유튜브 앱처럼 결과 맨 위 한 줄. 웹은 위 '검색 필터' 아이콘 창뿐이었음) ----
  // 1.1.1 (2026-12-17 사용자: 최신순·조회수순·구독자순): 종류 칩(전체·동영상·라이브·재생목록) + 오른쪽 끝 정렬 ▾ 한 줄 (단추 줄 두 개 싫음)
  // 유튜브 검색 주소의 sp(필터) 값을 바꿔 앱 안 이동. sp = 정렬(1번 칸: 2 업로드 날짜 · 3 조회수) + 거르기 묶음(2번 칸 안: 유형 2번 칸 1 동영상 · 3 재생목록, 라이브 8번 칸)
  // 구독자순은 유튜브에 없음 → 결과 앞쪽 영상의 채널 구독자 수를 받아 Glide가 줄 세운 목록을 유튜브 목록 대신 보여 줌. 쇼츠는 Glide가 숨기고, 시청함/안 함은 웹 필터에 없어 뺌
  var SF_TYPES = [['', '전체'], ['video', '동영상'], ['live', '라이브'], ['playlist', '재생목록']];
  var SF_SORTS = [[0, '관련순'], [2, '최신순'], [3, '조회수순'], ['subs', '구독자순']];
  var SF = { subs: '' }; // 구독자순으로 보는 검색 '검색어|종류'
  function sfSp() { var v = new URLSearchParams(location.search).get('sp') || ''; try { for (var i = 0; i < 3 && /%/.test(v); i++) v = decodeURIComponent(v); } catch (e) { /* ignore */ } return v; }
  function sfQ() { return new URLSearchParams(location.search).get('search_query') || ''; }
  // sp ↔ { sort, type, rest(모르는 거르기 칸: 유튜브 '검색 필터' 창에서 고른 기간·길이 등은 그대로 둠) }
  function sfParse(sp) {
    var o = { sort: 0, type: '', rest: [] };
    try {
      var b = atob(sp || ''), i = 0;
      if (b.charCodeAt(0) === 8) { o.sort = b.charCodeAt(1); i = 2; }
      if (b.charCodeAt(i) === 0x12) {
        var f = b.substr(i + 2, b.charCodeAt(i + 1));
        for (var j = 0; j + 1 < f.length; j += 2) {
          var t = f.charCodeAt(j), v = f.charCodeAt(j + 1);
          if (t === 0x10 && v === 1) o.type = 'video'; else if (t === 0x10 && v === 3) o.type = 'playlist'; else if (t === 0x40 && v === 1) o.type = 'live'; else o.rest.push(t, v);
        }
      }
    } catch (e) { /* 모르는 값: 처음부터 */ }
    return o;
  }
  function sfBuild(o) {
    var f = o.rest.slice();
    if (o.type === 'video') f.push(0x10, 1); else if (o.type === 'playlist') f.push(0x10, 3); else if (o.type === 'live') f.push(0x40, 1);
    var b = (o.sort ? [8, o.sort] : []).concat(f.length ? [0x12, f.length].concat(f) : []);
    return b.length ? btoa(String.fromCharCode.apply(null, b)) : '';
  }
  function sfCur() { var o = sfParse(sfSp()); if (SF.subs && SF.subs === sfQ() + '|' + o.type) o.sort = 'subs'; return o; }
  function sfMark(bar, o) {
    o = o || sfCur();
    [].forEach.call(bar.querySelectorAll('[data-t]'), function (b) { var on = b.getAttribute('data-t') === o.type; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    var lab = (SF_SORTS.filter(function (x) { return x[0] === o.sort; })[0] || SF_SORTS[0])[1], sb = bar.querySelector('.sort');
    if (sb.firstChild.textContent !== lab) { sb.firstChild.textContent = lab; sb.setAttribute('aria-label', '정렬: ' + lab); }
  }
  function sfEnsure() {
    var bar = document.getElementById('glide-sfc');
    if (role() !== 'browse' || !S().enabled || location.pathname !== '/results') { ['glide-sfc', 'glide-sfs'].forEach(function (id) { var x = document.getElementById(id); if (x && x.parentNode) x.parentNode.removeChild(x); }); return; }
    var sl = document.querySelector('ytm-search ytm-section-list-renderer');
    if (!sl) return;
    if (!bar) {
      recCss(); // 정렬 창·구독자순 카드 모양 (추천 탭과 같음)
      var sortB = G.el('button', { type: 'button', 'class': 'sgc sort', 'aria-haspopup': 'menu' }, [G.el('span'), G.el('i')]);
      sortB.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); sfSortMenu(); }, true);
      bar = G.el('div', { id: 'glide-sfc', role: 'toolbar', 'aria-label': '검색 필터' }, [G.el('div', { 'class': 'sfx' }, SF_TYPES.map(function (c) {
        var b = G.el('button', { type: 'button', 'class': 'sgc', 'data-t': c[0], text: c[1] });
        b.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation();
          var o = sfCur(); if (o.type !== c[0]) sfGo(o.sort === 'subs' && c[0] === 'playlist' ? 0 : o.sort, c[0]);
        }, true);
        return b;
      })), sortB]);
    }
    var list = null;
    for (var i = 0; i < sl.children.length; i++) if (sl.children[i].tagName === 'LAZY-LIST') { list = sl.children[i]; break; }
    if (bar.parentNode !== sl || (list && bar.nextElementSibling !== list && bar.nextElementSibling !== document.getElementById('glide-sfs'))) sl.insertBefore(bar, list || sl.firstChild);
    var q = sfQ();
    if (bar.getAttribute('data-q') !== q) { bar.setAttribute('data-q', q); bar.firstChild.scrollLeft = 0; }
    sfMark(bar);
    sfSubs(bar, list);
  }
  function sfGo(sort, type) {
    var o = sfParse(sfSp()), q = sfQ(), cur = sfSp();
    SF.subs = sort === 'subs' ? q + '|' + type : '';
    var bar = document.getElementById('glide-sfc'); if (bar) sfMark(bar, { type: type, sort: sort }); // 누른 순간 표시
    log('info', '검색 필터: ' + SF_TYPES.filter(function (c) { return c[0] === type; })[0][1] + ' · ' + SF_SORTS.filter(function (c) { return c[0] === sort; })[0][1]);
    if (sort === 'subs' && type === o.type) { sfEnsure(); return; } // 구독자순은 주소 그대로 (Glide 목록)
    o.type = type; o.sort = sort === 'subs' ? 0 : sort;
    var sp = sfBuild(o);
    if (sp === cur) { sfEnsure(); return; }
    navigateTo('/results?search_query=' + encodeURIComponent(q) + (sp ? '&sp=' + encodeURIComponent(sp) : ''));
  }
  function sfSortMenu() {
    var o = sfCur();
    recSheet([G.el('div', { 'class': 'mt', text: '정렬' })].concat(SF_SORTS.filter(function (x) { return x[0] !== 'subs' || o.type !== 'playlist'; }).map(function (x) {
      return recBtn('', x[1], function () { recMenuClose(); if (o.sort !== x[0]) sfGo(x[0], o.type); }, { role: 'menuitemradio', 'aria-checked': String(o.sort === x[0]) });
    })));
  }
  // 구독자순: 유튜브 목록을 숨기고 Glide 목록 (검색어·종류가 바뀌면 다시 셈)
  function sfSubs(bar, list) {
    var o = sfCur(), key = o.sort === 'subs' ? sfQ() + '|' + o.type : '', box = document.getElementById('glide-sfs');
    if (list) { if (key) list.setAttribute('data-glide-sfh', ''); else list.removeAttribute('data-glide-sfh'); }
    if (!key) { if (box) box.remove(); return; }
    if (!box || box.getAttribute('data-k') !== key) { if (box) box.remove(); box = G.el('div', { id: 'glide-sfs', 'data-k': key }); sfSubsLoad(box, sfQ(), o); }
    if (box.previousElementSibling !== bar) bar.parentNode.insertBefore(box, bar.nextSibling);
  }
  function sfSubsLoad(box, q, o) {
    var note = recNote('구독자 수를 세는 중…', '검색 결과 앞쪽 영상의 채널을 하나씩 확인해요');
    box.appendChild(note);
    var params = sfBuild({ sort: 0, type: o.type === 'live' ? 'live' : 'video', rest: o.rest }), items = [], seen = {};
    var add = function (j) { var w = recWalk(j); w.items.forEach(function (x) { if (!seen[x.id]) { seen[x.id] = 1; items.push(x); } }); return w.cont; };
    yti('search', { query: q, params: params }).then(function (j) {
      var c = add(j);
      return c ? yti('search', { continuation: c }).then(add, function () { /* 첫 묶음만 */ }) : null;
    }).then(function () {
      return sfSubsCount(items.map(function (x) { return x.chId; }), function (n, m) { note.firstChild.textContent = '구독자 수를 세는 중… ' + n + '/' + m; });
    }).then(function (subs) {
      items.forEach(function (x, i) { var s = subs[x.chId]; x.rank = i; x.subN = s ? s[0] : -1; x.subT = s && s[0] >= 0 ? s[1] : ''; });
      items.sort(function (a, b) { return (b.subN - a.subN) || (a.rank - b.rank); });
      recClear(box);
      if (!items.length) { box.appendChild(recNote('영상이 없어요', '다른 검색어나 종류로 찾아보세요')); return; }
      items.forEach(function (x) { box.appendChild(sfCard(x)); });
      box.appendChild(G.el('p', { 'class': 'ft', text: '검색 결과 앞쪽 영상 ' + items.length + '개를 채널 구독자 수로 줄 세웠어요' }));
      log('info', '검색 구독자순: 영상 ' + items.length + '개');
    }).catch(function (e) {
      recClear(box);
      box.appendChild(recNote('불러오지 못했어요', '인터넷 연결을 확인해 주세요', '다시 시도', function () { box.remove(); sfEnsure(); }));
      log('warn', '검색 구독자순 실패: ' + (e && e.message));
    });
  }
  // 채널 구독자 수: 채널 첫 화면 머리의 '구독자 12만명'. 7일 보관(최대 500개), 한 번에 6개씩 받음. 못 받거나 비공개면 -1 (맨 뒤로)
  function sfSubsCount(ids, prog) {
    var cache = {}; try { cache = JSON.parse(localStorage.getItem('glide:chSubs') || '{}') || {}; } catch (e) { cache = {}; }
    var now = Date.now(), need = ids.filter(function (id, i) { return id && ids.indexOf(id) === i && !(cache[id] && now - cache[id][2] < 7 * 864e5); }), all = need.length, done = 0;
    prog(0, all);
    var next = function () {
      var id = need.shift(); if (!id) return Promise.resolve();
      return yti('browse', { browseId: id }).then(function (j) { var s = sfSubsText(j); cache[id] = [s[0], s[1], now]; }, function () { /* 못 받은 채널은 뒤로 */ })
        .then(function () { prog(++done, all); return next(); });
    };
    return Promise.all([1, 2, 3, 4, 5, 6].map(function () { return next(); })).then(function () {
      var keys = Object.keys(cache);
      if (keys.length > 500) keys.sort(function (a, b) { return cache[a][2] - cache[b][2]; }).slice(0, keys.length - 500).forEach(function (k) { delete cache[k]; });
      try { localStorage.setItem('glide:chSubs', JSON.stringify(cache)); } catch (e) { /* ignore */ }
      return cache;
    });
  }
  function sfSubsText(j) {
    var s = JSON.stringify((j && j.header) || {}), m = /구독자\s*([\d.,]+)\s*(천|만|억)?\s*명/.exec(s) || /([\d.,]+)\s*([KMB])?\s*subscribers/i.exec(s);
    if (!m) return [-1, ''];
    return [Math.round(parseFloat(m[1].replace(/,/g, '')) * ({ '천': 1e3, '만': 1e4, '억': 1e8, K: 1e3, M: 1e6, B: 1e9 }[(m[2] || '').toUpperCase()] || 1)), m[1] + (m[2] || '')];
  }
  function sfCard(it) {
    return G.el('a', { 'class': 'gr-big', href: '/watch?v=' + it.id }, [recThumb(it), G.el('div', { 'class': 'gr-info' }, [
      it.avatar ? G.el('img', { 'class': 'gr-av', src: it.avatar, alt: '', loading: 'lazy' }) : G.el('div', { 'class': 'gr-av' }),
      G.el('div', { 'class': 'gr-text' }, [G.el('div', { 'class': 'gr-t', text: it.title }), recMeta([it.ch, it.subT ? '구독자 ' + it.subT : '', it.views, it.age])])
    ])]);
  }
  (function sfLoop() {
    try { if (location.pathname === '/results') recTheme(); sfEnsure(); } catch (e) { /* ignore */ }
    G.setTimeout.call(W, sfLoop, location.pathname === '/results' ? 400 : 1000);
  })();

  // 라이브 공유 주소 /live/영상ID → /watch?v=영상ID. 유튜브도 연 뒤에 이렇게 바꾸지만, 그 전에 둘러보기 화면에서 열려 한 번 돌아 들어왔음
  function liveWatchUrl(u) {
    var m = /^\/live\/([\w-]{11})\/?$/.exec(u.pathname);
    if (!m) return null;
    var q = new URLSearchParams(u.search);
    q.delete('v');
    var rest = q.toString();
    return u.origin + '/watch?v=' + m[1] + (rest ? '&' + rest : '');
  }

  // 화면을 새로 불러오지 않고 이동 (유튜브 앱 안 이동과 같음. 빠르고 로그인·재생 상태 유지): 문서 안 링크를 만들어 누름
  function navigateTo(href) {
    var u = ytUrl(href);
    if (!u) return;
    // 동영상 화면에서 첫 곡으로 넘어갈 때도(아직 음악 화면 아님) 곡으로 넘어가는 중 표시 (2026-12-13)
    if (role() === 'player' && u.pathname === '/watch' && (MP.on || u.searchParams.get('glide_music') === '1')) { var nv = u.searchParams.get('v'); if (nv) { LM.want = null; if (LM.el) lmStop(); MQNAV.id = nv; MQNAV.at = Date.now(); G.send('musicNav', { vid: nv }); } }
    // 화면 없는 음악 재생(앱이 꺼진 채 위젯 ▶): 웹뷰가 화면을 그리지 않아 유튜브 앱 안 이동이 약 10초 걸림 → 새로 불러옴 (약 2초)
    if ((S().headless || BG_BORN) && role() === 'player' && u.pathname === '/watch') { location.assign(u.pathname + u.search + u.hash); return; }
    // 이퀄라이저가 유튜브 영상 요소를 잡은 페이지에서 보통 영상을 열면 새로 불러옴 (동영상 소리는 Web Audio 를 거치지 않게)
    if (typeof EQ !== 'undefined' && EQ.yt && role() === 'player' && u.pathname === '/watch' && !/[?&]glide_(music|mv)=1/.test(u.search)) { log('info', '이퀄라이저 → 보통 영상은 새로 불러옴'); location.assign(u.pathname + u.search + u.hash); return; }
    var a = document.createElement('a');
    a.href = u.pathname + u.search + u.hash;
    a.setAttribute('data-glide-nav', '1');
    a.style.display = 'none';
    (document.querySelector('ytm-app') || document.body || document.documentElement).appendChild(a);
    a.click();
    G.setTimeout.call(W, function () { if (a.parentNode) a.parentNode.removeChild(a); }, 0);
  }
  // 앱 → 페이지 이동
  G.onCommand('navigate', function (arg) { if (arg && arg.url) navigateTo(arg.url); });

  // 채널 라이브 주소(/@채널/live 등)는 주소에 영상 ID가 없어 둘러보기 화면에서 그대로 영상 화면이 열림 (주소도 안 바뀜, 1.6.0 폴드5 실기).
  // 플레이어가 라이브 영상을 알게 되면 영상 칸으로 넘기고, 앱이 둘러보기를 이전 화면으로 되돌림 (leave)
  var CHANNEL_LIVE = /^\/(@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)\/live\/?$/;
  var liveHandedOff = '';
  function channelLiveHandoff() {
    if (liveHandedOff && liveHandedOff !== location.href) liveHandedOff = ''; // 다른 화면으로 가면 풂 (같은 채널 라이브를 두 번째로 열면 안 넘겼음 — 전수조사 반영)
    if (role() !== 'browse' || !onYT() || !CHANNEL_LIVE.test(location.pathname) || liveHandedOff === location.href) return;
    var p = mainPlayer(), d = null;
    try { d = p && p.getVideoData && p.getVideoData(); } catch (e) { return; }
    // 라이브인 것이 확실할 때만 (방송이 없는 채널은 다른 화면이 뜸 → 그대로 둠)
    if (!d || !d.isLive || !/^[\w-]{11}$/.test(d.video_id || '')) return;
    liveHandedOff = location.href;
    var vs = document.querySelectorAll('video');
    for (var i = 0; i < vs.length; i++) if (!vs[i].paused) vs[i].pause();
    log('info', '채널 라이브 주소 → 영상 칸에서 엶 [' + d.video_id + ']');
    G.send('openVideo', { url: location.origin + '/watch?v=' + d.video_id, leave: true });
  }
  (function liveLoop() {
    try { channelLiveHandoff(); } catch (e) { /* ignore */ }
    G.setTimeout.call(W, liveLoop, CHANNEL_LIVE.test(location.pathname) ? 500 : 2000);
  })();
  // 둘러보기 화면: 영상 화면에서 누른 검색을 여기서 엶
  G.onCommand('openSearch', function () {
    var b = document.querySelector('header button.topbar-button-search-button') || document.querySelector('header button[aria-label="YouTube 검색"]');
    if (b) b.click();
    G.setTimeout.call(W, function () { lastGeom = ''; reportGeom(); }, 400); // 검색창이 열린 것을 앱에 바로 알림 (뒤로 가기로 닫게)
  });

  // 둘러보기 화면: 영상 칸(펼침·작은 플레이어)이 떠 있는 동안 피드 미리보기(소리 없는 자동 재생)를 멈춤.
  // 영상 두 개가 함께 돌면 화면을 매 프레임 두 번 그려 작은 플레이어가 끊겼음 (폴드5 실기 측정). 쇼츠·뮤직은 사용자가 보는 것이라 그대로
  // 영상 화면 웹뷰: 영상 칸이 숨겨진 동안(앱이 off를 보냄) 어떤 영상도 재생하지 않음.
  // 웹뷰를 숨겨도(INVISIBLE) 웹 엔진은 숨긴 뒤 새로 시작하는 재생을 소리까지 그대로 둠 (1.6.1 폴드5 실기: 미리 띄운 홈의 미리보기가 화면 밖에서 돌고,
  // 닫은 뒤 늦게 뜬 영상이 소리와 함께 자동 재생됐음)
  var NOPREVIEW = false;
  function previewTarget() {
    if (!onYT()) return false;
    if (role() === 'player') return true;
    return role() === 'browse' && location.pathname.indexOf('/shorts/') !== 0;
  }
  G.onCommand('previews', function (arg) {
    NOPREVIEW = !(arg && arg.on);
    if (!NOPREVIEW || !previewTarget()) return;
    var vs = document.querySelectorAll('video');
    for (var i = 0; i < vs.length; i++) if (!vs[i].paused) vs[i].pause();
  });
  document.addEventListener('playing', function (e) {
    if (!NOPREVIEW || !previewTarget()) return;
    var v = e.target;
    if (v && typeof v.pause === 'function') v.pause();
  }, true);

  // 영상 웹뷰: 플레이어 위치를 앱에 알림 (앱이 손가락을 따라 영상을 줄이고 늘릴 때, 어디를 잡으면 작게 할지 정함)
  var lastGeom = '';
  // 전체화면에서 손가락이 닿으면 지금 상태(창 열림·전체화면)를 바로 다시 알림: 앱은 손가락이 조금 움직인 순간 이 값으로 끌기를 다시 판단함.
  // (드물게 앱이 '창 없음·전체화면 아님'으로 잘못 알고 동영상 더보기 창 끌기를 가져가 전체화면이 풀리고 가운데 영상이 됐음 — 폴드2 실기 2026-11-25)
  W.addEventListener('touchstart', function () { if (role() === 'player' && inFull()) { lastGeom = ''; try { reportGeom(); } catch (e) { /* ignore */ } } }, { capture: true, passive: true });
  function reportGeom() {
    if (!role()) return;
    var a = role() === 'player' && onWatch() && !inFull() ? playerArea() : null;
    // 음악 재생 화면이 떠 있으면 원판 칸이 '플레이어 칸' (작은 플레이어에 그 칸만, 펼치면 그 자리에서 커짐).
    // 앨범 그림(MP.img)은 레코드판과 함께 돌아서 크기가 계속 바뀌므로 쓰지 않음
    if (a && MP && MP.on && MP.el && !MP.el.hidden && MP.disc && MP.disc.getBoundingClientRect().width > 40) a = MP.disc;
    var r = a ? a.getBoundingClientRect() : null;
    var rect = r && r.width > 0 && r.height > 0 ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] : null;
    var shs = openSheetsLite();
    var sheet = shs.length > 0 || !!(MP && MP.el && !MP.el.hidden) || !!(BR && BR.open);
    var top = ((W.scrollY || (document.scrollingElement && document.scrollingElement.scrollTop) || 0) <= 0);
    // 라이브 채팅 칸: 앱은 이 안에서 아래로 끌어도 영상을 작게 만들지 않음 (지난 채팅을 보려는 손동작). CHAT은 아래에서 선언(첫 호출 때는 아직 없음)
    var chat = null;
    if (CHAT && CHAT.frame && CHAT.frame.isConnected) {
      var fr = CHAT.frame.getBoundingClientRect();
      if (fr.width > 0 && fr.height > 0) chat = [Math.round(fr.left), Math.round(fr.top), Math.round(fr.width), Math.round(fr.height)];
    }
    // 음악 탭의 아래 창(곡 메뉴·담기 등)이 떠 있음: 앱이 작은 플레이어를 잠깐 숨김 (창 아래쪽을 가리지 않게)
    // 검색어를 치는 동안(유튜브 검색 제안·음악 검색 키보드)도 숨김: 펼친 폴드에서 작은 플레이어가 제안 목록 오른쪽 절반(채우기 ↖)을 가렸음 (2026-12-18)
    var pop = role() === 'browse' && (!!document.querySelector('.mobile-topbar-header[data-mode=searching]') || document.documentElement.classList.contains('glide-gm-kb') || !!(GM && GM.menu) || !!document.getElementById('glide-rec-menu') || !!(REC && REC.editor) || shs.some(function (x) { return !(x.matches && x.matches('.mobile-topbar-header, ytm-search, #glide-rec, #glide-music')); }));
    // 추천 설정 창·유튜브 ⋮ 메뉴 같은 둘러보기 창도: 작은 플레이어가 창 위에 겹쳐 메뉴 항목을 가렸음 (폴드2 실기 2026-11-25. 유튜브 앱은 창이 맨 위). 검색 중 상단 바는 창이 아님
    var np = role() === 'browse' && !!(GM && GM.open && NP && NP.shown && npActive());
    var gmo = role() === 'browse' && !!(GM && GM.open);
    var hold = role() === 'player' && !!((typeof LY !== 'undefined' && LY.el) || (MP && MP.sl) || (typeof CMS !== 'undefined' && CMS) || (typeof QU !== 'undefined' && QU.sheet && MP && MP.on)); // 음악 다음 곡 창도 (폰: ≡ 끌기를 앱이 '작게'로 가져가 touchcancel)
    var full = role() === 'player' && inFull();
    var mpOn = role() === 'player' && !!(MP && MP.on && MP.el && !MP.el.hidden); // 음악 재생 화면(턴테이블)이 떠 있음 — 앱은 이때만 작은 플레이어를 숨김
    // 넓은 가로 화면: 영상 오른쪽 칸(추천 목록·옆 댓글 창)이 시작하는 x → 앱은 거기서 시작한 끌기를 가져가지 않음 (2026-12-17 폴드 조사)
    var side = rect && !full && wideLand() && rect[0] + rect[2] < innerWidth - 100 ? rect[0] + rect[2] : 0;
    var sig = JSON.stringify([rect, innerWidth, innerHeight, sheet, top, chat, pop, hold, np, gmo, full, mpOn, side]);
    if (sig === lastGeom) return;
    lastGeom = sig;
    G.send('geom', { rect: rect, iw: innerWidth, ih: innerHeight, sheet: sheet, top: top, chat: chat, pop: pop, hold: hold, np: np, gm: gmo, full: full, mp: mpOn, side: side });
  }
  // 누른 뒤 열리는 창(댓글·설명·메뉴)을 앱이 빨리 알게: 창이 열린 직후 아래로 끌면 창 대신 영상이 작아졌음
  W.addEventListener('click', function () { [350, 900].forEach(function (ms) { G.setTimeout.call(W, reportGeom, ms); }); }, true);
  W.addEventListener('resize', function () { G.setTimeout.call(W, reportGeom, 120); }, true);
  W.addEventListener('yt-navigate-finish', function () { G.setTimeout.call(W, reportGeom, 300); }, true);
  document.addEventListener('touchstart', function () { reportGeom(); }, { capture: true, passive: true });
  // 누른 뒤 유튜브 창(설정 메뉴 등)이 열리면 바로 알림: 앱이 가운데 영상을 풀어 창이 보이게 하고, 뒤로 가기가 그 창부터 닫게
  document.addEventListener('click', function () { G.setTimeout.call(W, reportGeom, 250); G.setTimeout.call(W, reportGeom, 700); }, { capture: true, passive: true });
  document.addEventListener('playing', function () { reportGeom(); }, true);
  W.addEventListener('glide:fullstate', function () { G.setTimeout.call(W, reportGeom, 300); });
  // ===========================================================================
  // 라이브 채팅: 모바일 유튜브 웹에는 채팅이 없어서, 유튜브 채팅 화면(www.youtube.com/live_chat)을 영상 정보 바로 아래 칸에 붙임.
  // 로그인된 채로 채팅 입력까지 됨 (폴드5 실기 확인). 칸은 맨 위에서 화면의 남은 부분을 채움 (유튜브 앱처럼). '숨기기'로 접을 수 있음.
  // 앱이 화면 밖(화면 꺼짐·다른 앱)·작은 창(PIP)·전체화면·앱 안 작은 플레이어이면 채팅을 내려 둠 (배터리·데이터)
  // 채팅 프레임은 주소를 바꾸지 않고 없앴다가 새로 만듦: 주소를 about:blank ↔ 채팅으로 바꿀 때마다 방문 기록이 쌓여
  // 뒤로 가기(history.back·웹뷰 goBack)가 채팅 프레임만 되돌릴 수 있었음 (1.6.0 폴드5 실기: 숨기기·보기 한 번에 기록 3 → 5)
  // ===========================================================================
  var CHAT = { el: null, frame: null, btn: null, vid: null, hidden: false };
  var chatStyle = null;
  // 앱이 알려 주는 영상 칸 상태 ('expanded' | 'mini' | 'hidden'). 예전 앱은 알리지 않음 → ''
  var SHEETMODE = '';
  // 작은 플레이어에서는 유튜브 조작부(CC·설정·시간·큰 재생 버튼)를 숨김: 유튜브 앱의 작은 플레이어는 영상만 보임. 조작은 앱의 ⏸·✕ 층이 함 (폴드2 실기, 2026-11-25)
  G.onCommand('sheetMode', function (arg) { SHEETMODE = (arg && arg.mode) || ''; try { document.documentElement.classList.toggle('glide-mini', SHEETMODE === 'mini'); } catch (e) { /* ignore */ } G.setTimeout.call(W, ensureLiveChat, 0); if (SHEETMODE !== 'expanded' && QU && QU.sheet) quSheetClose(); });
  function liveVideoId() {
    if (!onWatch() || A.liveChat === false) return null;
    var p = mainPlayer(), vd = null;
    try { vd = p && p.getVideoData && p.getVideoData(); } catch (e) { return null; }
    if (!vd || !vd.isLive || !vd.video_id) return null;
    var id = new URLSearchParams(location.search).get('v');
    return id && id === vd.video_id ? id : null;
  }
  function chatActive() { return APPVIS && !CHAT.hidden && SHEETMODE !== 'mini' && SHEETMODE !== 'hidden' && !document.documentElement.classList.contains('glide-pip') && !inFull(); }
  function chatCss() {
    if (chatStyle) return;
    chatStyle = document.createElement('style');
    chatStyle.setAttribute('data-glide', 'chat');
    chatStyle.textContent =
      '#glide-chat{border-top:1px solid rgba(128,128,128,.22)}' +
      '#glide-chat .glide-chat-bar{display:flex;align-items:center;justify-content:space-between;height:44px;padding:0 10px 0 16px;box-sizing:border-box;' +
      'font:500 15px/1.2 Roboto,"Noto Sans KR",sans-serif;color:var(--yt-spec-text-primary,currentColor)}' +
      '#glide-chat .glide-chat-toggle{all:unset;pointer-events:auto;cursor:pointer;padding:8px 14px;border-radius:18px;background:rgba(128,128,128,.16);font:500 13px/1 Roboto,"Noto Sans KR",sans-serif;color:inherit}' +
      '#glide-chat .glide-chat-frame{display:block;width:100%;border:0;background:transparent}' +
      '#glide-chat.glide-chat-hidden .glide-chat-frame{display:none}' +
      'html.glide-pip #glide-chat,html.glide-full #glide-chat{display:none!important}';
    (document.head || document.documentElement).appendChild(chatStyle);
  }
  function chatRemove() {
    if (CHAT.el && CHAT.el.parentNode) CHAT.el.parentNode.removeChild(CHAT.el);
    CHAT.el = CHAT.frame = CHAT.btn = null;
    CHAT.vid = null;
  }
  function chatBuild(id, meta) {
    chatCss();
    var box = document.createElement('div');
    box.id = 'glide-chat';
    var bar = document.createElement('div');
    bar.className = 'glide-chat-bar';
    var label = document.createElement('span');
    label.textContent = '실시간 채팅';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'glide-chat-toggle';
    btn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      CHAT.hidden = !CHAT.hidden;
      ensureLiveChat();
    }, true);
    bar.appendChild(label); bar.appendChild(btn);
    box.appendChild(bar);
    meta.parentNode.insertBefore(box, meta.nextSibling);
    CHAT.el = box; CHAT.frame = null; CHAT.btn = btn; CHAT.vid = id;
    log('info', '라이브 채팅 칸을 붙임 [' + id + ']');
  }
  // 채팅 프레임 넣기·빼기. 주소는 붙이기 전에 정해 둠 (새 프레임의 첫 주소는 방문 기록을 늘리지 않음)
  function chatFrame(src, h) {
    if (CHAT.frame && (!src || CHAT.frame.getAttribute('src') !== src || !CHAT.frame.isConnected)) {
      if (CHAT.frame.parentNode) CHAT.frame.parentNode.removeChild(CHAT.frame);
      CHAT.frame = null;
      lastGeom = ''; G.setTimeout.call(W, reportGeom, 0);
    }
    if (!src || CHAT.frame) return;
    var frame = document.createElement('iframe');
    frame.className = 'glide-chat-frame';
    frame.setAttribute('title', '실시간 채팅');
    frame.setAttribute('allow', 'clipboard-write');
    frame.style.height = h + 'px';
    frame.setAttribute('src', src);
    CHAT.el.appendChild(frame);
    CHAT.frame = frame;
    G.setTimeout.call(W, reportGeom, 300);
  }
  function ensureLiveChat() {
    if (!role()) return; // 웹뷰 2개 앱(1.6+)에서만: 예전 앱은 채팅 프레임 안의 스크립트 메시지를 거르지 않았음
    var id = liveVideoId();
    if (CHAT.el && (CHAT.vid !== id || !CHAT.el.isConnected)) chatRemove();
    if (!id) return;
    var meta = document.querySelector('ytm-slim-video-metadata-section-renderer');
    if (!meta || !meta.parentNode) return;
    if (!CHAT.el) chatBuild(id, meta);
    CHAT.el.classList.toggle('glide-chat-hidden', CHAT.hidden);
    CHAT.btn.textContent = CHAT.hidden ? '채팅 보기' : '숨기기';
    // 높이: 페이지 맨 위에서 볼 때 이 칸이 화면 아래 끝까지 오게 (작아도 320px)
    var top = CHAT.el.getBoundingClientRect().top + (W.scrollY || 0);
    var h = Math.max(320, Math.round(innerHeight - top - 44));
    chatFrame(chatActive() ? 'https://www.youtube.com/live_chat?v=' + encodeURIComponent(id) + '&embed_domain=' + location.hostname : null, h);
    if (CHAT.frame && CHAT.frame.style.height !== h + 'px') CHAT.frame.style.height = h + 'px';
  }
  (function chatLoop() {
    try { ensureLiveChat(); } catch (e) { /* ignore */ }
    G.setTimeout.call(W, chatLoop, onWatch() ? 1500 : 3000);
  })();
  W.addEventListener('glide:fullstate', function () { G.setTimeout.call(W, ensureLiveChat, 0); });
  W.addEventListener('resize', function () { G.setTimeout.call(W, ensureLiveChat, 200); }, true);

  // ===========================================================================
  // 댓글 정렬 (1.8.2, 영상 웹뷰): 유튜브 앱처럼 댓글 창 위에 '인기순 · 최신순'
  // 모바일 웹은 정렬 메뉴도 데이터도 주지 않음(실기 2026-11-20: 댓글 next 응답에 sort 항목 없음). 대신 댓글 첫 쪽 요청의
  // continuation 토큰(protobuf) 안 '영상 ID(필드 4) 다음 필드 6'이 정렬(0 인기, 1 최신)이라, 보낼 때 1로 바꾸면 최신순이 옴(실기 확인).
  // 모바일 웹은 댓글 창을 닫으면 창을 지우고 열 때마다 첫 쪽을 새로 받음 → 칩을 누르면 닫았다가 다시 열어 새로 받음(영상은 그대로).
  // 같은 주소로 다시 이동하는 방법은 영상이 처음부터 다시 재생돼서 안 씀. 다음 쪽 토큰은 서버가 정렬을 담아 주므로 첫 쪽만 바꿈. 영상이 바뀌면 인기순
  // ===========================================================================
  var CS = { sort: 'top', vid: null, obs: null, pc: null, busy: false };
  function csFlip(tok) {
    var std = /[+/]/.test(tok), pad = /%3D/i.test(tok) ? '%3D' : (/=/.test(tok) ? '=' : '');
    var bin = atob(decodeURIComponent(tok).replace(/-/g, '+').replace(/_/g, '/'));
    if (bin.indexOf('engagement-panel-comments-section') < 0 || bin.indexOf('comment-replies') >= 0) return null;
    var vid = CS.vid;
    for (var i = 0; i + 14 < bin.length; i++) {
      // 0x22 0x0b = 필드 4(길이 11: 영상 ID), 0x30 = 필드 6(정수)
      if (bin.charCodeAt(i) !== 0x22 || bin.charCodeAt(i + 1) !== 0x0b || bin.charCodeAt(i + 13) !== 0x30) continue;
      if (vid && bin.substr(i + 2, 11) !== vid) continue;
      if (bin.charCodeAt(i + 14) !== 0) return null;
      var out = btoa(bin.slice(0, i + 14) + '\x01' + bin.slice(i + 15));
      if (!std) out = out.replace(/\+/g, '-').replace(/\//g, '_');
      return out.replace(/=/g, pad);
    }
    return null;
  }
  (function hookCommentSort() {
    var prev = JSON.stringify;
    try {
      JSON.stringify = G.disguise(function stringify(value) {
        if (CS.sort === 'new' && value && typeof value === 'object' && typeof value.continuation === 'string' && value.context) {
          try {
            var nt = csFlip(value.continuation);
            if (nt) {
              var args = Array.prototype.slice.call(arguments);
              args[0] = Object.assign({}, value, { continuation: nt }); // 유튜브가 가진 원본 객체는 그대로
              log('info', '댓글 최신순으로 요청');
              return prev.apply(this, args);
            }
          } catch (e) { /* 토큰 모양이 다르면 그대로 보냄 */ }
        }
        return prev.apply(this, arguments);
      }, prev);
    } catch (e) { /* ignore */ }
  })();
  // 댓글 👍·👎·💬 (2026-11-22 사용자: "추천·비추천 누르면 그 기능만 돼야 하는데 팝업이 떠. 유튜브 앱은 안 그래"):
  // 모바일 웹 새 댓글은 아이콘이 그림이고 댓글 전체가 버튼이라 어디를 눌러도 메뉴(답글·좋아요·싫어요·신고)가 뜸 (폰 확인) →
  // 아이콘 근처를 누르면 메뉴를 보이지 않게 열고 같은 이름의 항목을 대신 누름. 아이콘이 아닌 곳은 그대로 메뉴
  var CMA = { want: null };
  W.addEventListener('click', function (e) {
    if (role() !== 'player' || !S().enabled || CMA.want) return;
    var c = e.target && e.target.closest && e.target.closest('ytm-engagement-panel .YtmCommentRendererContent');
    if (!c) return;
    var icons = c.querySelectorAll('.YtmCommentRendererActionIcon');
    if (icons.length < 2) return;
    var x = e.clientX, y = e.clientY, best = -1, bd = 1e9;
    var first = icons[0].getBoundingClientRect(), last = icons[Math.min(2, icons.length - 1)].getBoundingClientRect();
    if (Math.abs(y - (first.top + first.height / 2)) > 22 || x < first.left - 24 || x > last.right + 24) return;
    for (var i = 0; i < icons.length && i < 3; i++) { var r = icons[i].getBoundingClientRect(), d = Math.abs(x - (r.left + r.width / 2)); if (i === 0 && x > r.right && x < r.right + 26) d = 0; if (d < bd) { bd = d; best = i; } }
    if (best < 0) return;
    CMA.want = ['좋아요', '싫어요', '답글'][best];
    document.documentElement.classList.add('glide-cmauto');
    var n = 0;
    (function tick() {
      var items = document.querySelectorAll('bottom-sheet-container ytm-menu-item, bottom-sheet-container yt-list-item-view-model'); // 폰: ytm-toggle-menu-service-item-renderer > ytm-menu-item > button.menu-item-button
      // 앞서 닫힌 메뉴가 문서에 남아 있음(폰: bottom-sheet-container 2개) → 화면에 그려진 것 중 마지막(방금 연 메뉴)
      var cand = [].filter.call(items, function (x) { return (x.textContent || '').trim().indexOf(CMA.want) === 0 && x.getBoundingClientRect().height > 0; }), it = cand[cand.length - 1];
      if (it) {
        (it.querySelector('button.menu-item-button, button, [role=button], a') || it).click();
        log('info', '댓글 ' + CMA.want + ' (메뉴 없이)');
        CMA.want = null;
        G.setTimeout.call(W, function () { document.documentElement.classList.remove('glide-cmauto'); }, 400);
        return;
      }
      if (n++ > 50) { CMA.want = null; document.documentElement.classList.remove('glide-cmauto'); return; } // 메뉴를 못 찾으면 보이게 (1.5초)
      G.setTimeout.call(W, tick, 30);
    })();
  }, true);
  // 댓글·설명·질문하기 창이 열릴 때 아래에서 올라옴 (2026-12-02 폰 녹화 비교: 유튜브 앱은 약 0.1초 동안 아래에서 올라오는데 웹은 제자리에 바로 나타났음).
  // 누른 뒤 0.8초 동안 매 프레임 살펴 새로 보이게 된 창 칸을 한 번 올림 (창 칸의 transform 은 웹이 끌기에 쓰므로 Web Animations 로 잠깐만)
  var EPA = { seen: typeof WeakSet === 'function' ? new WeakSet() : null, until: 0, run: false };
  function epaVisible(p) { var r = p.getBoundingClientRect(); return r.height > 100 && getComputedStyle(p).visibility !== 'hidden'; }
  function epaTick() {
    epaCheck();
    if (Date.now() < EPA.until) W.requestAnimationFrame(epaTick); else EPA.run = false;
  }
  function epaCheck() {
    var ps = document.querySelectorAll('ytm-engagement-panel');
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i], vis = !p.hasAttribute('data-glide-clone') && epaVisible(p);
      if (!vis) { if (EPA.seen) EPA.seen.delete(p); continue; }
      if (EPA.seen.has(p)) continue;
      var c = p.querySelector('.engagement-panel-container');
      if (!c && Date.now() <= EPA.until) continue; // 창 칸이 아직 없으면 다음에
      EPA.seen.add(p);
      if (Date.now() > EPA.until) continue; // 누르지 않았는데 보이는 창(화면 처음 그릴 때 등)은 그대로
      if (c && c.animate) { try { c.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], { duration: 110, easing: 'cubic-bezier(.2,0,0,1)', fill: 'backwards' }); } catch (e) { /* ignore */ } }
      // 질문하기 창은 웹이 입력칸에 바로 커서를 둬 키보드가 올라왔음 (유튜브 앱은 안 올라옴) → 열린 직후 저절로 잡힌 커서는 풂
      (function (pp) { [60, 250, 600].forEach(function (ms) { G.setTimeout.call(W, function () { var ae = document.activeElement; if (ae && pp.contains(ae) && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && Date.now() - (EPA.typedAt || 0) > 1000) ae.blur(); }, ms); }); })(p);
      var bg = p.querySelector('.engagement-panel-section-list-background');
      if (bg && bg.animate) { try { bg.animate([{ backgroundColor: 'rgba(0,0,0,0)' }, { backgroundColor: getComputedStyle(bg).backgroundColor }], { duration: 110, easing: 'ease-out', fill: 'backwards' }); } catch (e) { /* ignore */ } }
    }
  }
  function epaWatch() {
    if (!EPA.seen || role() !== 'player' || !onWatch()) return;
    if (!EPA.run) { // 지금 보이는 창은 '이미 본 것'으로 (누르기 전부터 열린 창을 다시 올리지 않게)
      [].forEach.call(document.querySelectorAll('ytm-engagement-panel'), function (p) { if (epaVisible(p)) EPA.seen.add(p); else EPA.seen.delete(p); });
    }
    EPA.until = Date.now() + 800;
    if (!EPA.run) { EPA.run = true; W.requestAnimationFrame(epaTick); }
    // 화면에 그려지기 전에 잡음 (rAF 만으로는 웹이 빈 창을 한 번 그린 뒤라 검은 화면이 먼저 보였음)
    if (!EPA.mo && typeof MutationObserver === 'function') {
      EPA.mo = new MutationObserver(function () { if (Date.now() > EPA.until) { EPA.mo.disconnect(); EPA.on = false; return; } try { epaCheck(); } catch (e) { /* ignore */ } });
    }
    if (EPA.mo && !EPA.on) { EPA.on = true; EPA.mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] }); }
  }
  // 창을 여는 것(댓글 카드·설명·질문하기·동영상 정보)을 눌렀을 때만 살핌 (아무 데나 누를 때마다 문서 전체를 지켜보면 무거움, 독립 검토)
  W.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest || !t.closest('yt-video-metadata-carousel-view-model, yt-video-subtitle-view-model, .ytVideoMetadataViewModelSubtitle, button[aria-label="질문하기"], button[aria-label="Ask"], .ytwPlayerTimeDisplayPlayerBarButton, #glide-fs-cm, #glide-fs-ask, ytm-comments-entry-point-header-renderer')) return;
    if (CS.busy || CS.cover) return; // 정렬 때 다시 여는 것
    try { epaWatch(); } catch (err) { /* ignore */ }
  }, true);
  W.addEventListener('touchstart', function (e) { var t = e.target; if (t && t.closest && t.closest('input, textarea, [contenteditable]')) EPA.typedAt = Date.now(); }, { capture: true, passive: true });
  // 댓글 ⋯ 메뉴: 유튜브 앱은 버튼 옆 작은 팝업(움직임 없이 바로), 모바일 웹은 아래에서 올라오는 창 → 버튼 아래 오른쪽에 붙은 팝업으로 (2026-12-02 녹화 비교)
  W.addEventListener('click', function (e) {
    var t = e.target, b = t && t.closest && t.closest('ytm-engagement-panel button.icon-button[aria-label="옵션 더보기"], ytm-engagement-panel button.icon-button[aria-label="Action menu"]');
    if (!b || !b.closest('ytm-engagement-panel')) return;
    var r = b.getBoundingClientRect(), h = document.documentElement;
    var below = r.bottom + 4, room = innerHeight - below;
    h.style.setProperty('--gcp-top', (room > 220 ? below : Math.max(8, r.top - 230)) + 'px');
    h.classList.add('glide-cmpop');
    var n = 0;
    (function off() { // 메뉴가 닫히면 풂
      var open = [].some.call(document.querySelectorAll('bottom-sheet-container .ytSpecBottomSheetLayoutHost'), function (x) { return x.getBoundingClientRect().height > 20; });
      if (open || n++ < 10) { G.setTimeout.call(W, off, 150); return; }
      h.classList.remove('glide-cmpop');
    })();
  }, true);
  // 목록(홈·구독·검색·영상 아래 추천·채널)의 ⋮ 메뉴도 유튜브 앱처럼 버튼 바로 아래 팝업 (2026-12-02 녹화 비교: 앱은 움직임 없이 버튼 아래, 웹은 아래 창)
  W.addEventListener('click', function (e) {
    if (!S().enabled || !onYT()) return;
    var t = e.target, b = t && t.closest && t.closest('.ytLockupMetadataViewModelMenuButton button, ytm-media-item .media-item-menu button, ytm-compact-video-renderer .YtmCompactMediaItemMenu button, ytm-playlist-video-renderer .YtmCompactMediaItemMenu button');
    if (!b || b.closest('ytm-engagement-panel')) return;
    var r = b.getBoundingClientRect(), h = document.documentElement;
    h.style.setProperty('--glp-top', (r.bottom + 2) + 'px');
    h.classList.add('glide-lpop');
    var n = 0;
    (function fit() { // 화면 아래로 넘치면 버튼 위로 올림
      var hs = [].filter.call(document.querySelectorAll('bottom-sheet-container .ytSpecBottomSheetLayoutHost'), function (x) { return x.getBoundingClientRect().height > 20; });
      var host = hs[hs.length - 1];
      // 아래 메뉴 막대(약 56) 위까지만 쓰고, 넘치면 버튼 위로. 항목이 늦게 채워지므로 0.6초 동안 계속 맞춤
      var bottomLimit = innerHeight - 64;
      if (host) { var hh = host.getBoundingClientRect().height; var top = r.bottom + 2 > bottomLimit - hh ? Math.max(8, Math.min(r.top - hh - 2, bottomLimit - hh)) : r.bottom + 2; h.style.setProperty('--glp-top', top + 'px'); }
      if (n++ < 20) G.setTimeout.call(W, fit, 30); else if (host) lpOff(); else h.classList.remove('glide-lpop');
    })();
  }, true);
  function lpOff() {
    var h = document.documentElement, n = 0;
    (function off() {
      var open = [].some.call(document.querySelectorAll('bottom-sheet-container .ytSpecBottomSheetLayoutHost'), function (x) { return x.getBoundingClientRect().height > 20; });
      if (open || n++ < 3) { G.setTimeout.call(W, off, 150); return; }
      h.classList.remove('glide-lpop');
    })();
  }
  // 팝업 안 항목을 누르면 바로 팝업 모양을 풂 (다음 창 — 신고 등 — 이 작은 팝업에 끼지 않게, 독립 검토)
  W.addEventListener('click', function (e) {
    var h = document.documentElement;
    if (!h.classList.contains('glide-cmpop')) return;
    var t = e.target;
    if (t && t.closest && t.closest('bottom-sheet-container .ytSpecBottomSheetLayoutHost')) G.setTimeout.call(W, function () { h.classList.remove('glide-cmpop'); }, 0);
  }, true);
  W.addEventListener('click', function (e) {
    var h = document.documentElement;
    if (!h.classList.contains('glide-lpop')) return;
    var t = e.target;
    if (t && t.closest && t.closest('bottom-sheet-container .ytSpecBottomSheetLayoutHost')) G.setTimeout.call(W, function () { h.classList.remove('glide-lpop'); }, 0);
  }, true);
  // 메뉴를 보이지 않게 열고 그 이름의 항목을 대신 누름 (위 댓글 아이콘과 같은 방식). 다음 창(예: 저장 위치)은 보이게 0.15초 뒤 숨김을 풂
  function menuPick(openBtn, label) {
    if (!openBtn || CMA.want) return;
    CMA.want = label;
    document.documentElement.classList.add('glide-cmauto');
    openBtn.click();
    var n = 0;
    (function tick() {
      var items = document.querySelectorAll('bottom-sheet-container ytm-menu-item, bottom-sheet-container yt-list-item-view-model, bottom-sheet-container ytm-menu-service-item-renderer');
      var cand = [].filter.call(items, function (x) { return (x.textContent || '').trim().indexOf(label) === 0 && x.getBoundingClientRect().height > 0; }), it = cand[cand.length - 1];
      if (it) {
        (it.querySelector('button.menu-item-button, button, [role=button], a') || it).click();
        CMA.want = null;
        G.setTimeout.call(W, function () { document.documentElement.classList.remove('glide-cmauto'); }, 150);
        return;
      }
      if (n++ > 50) { CMA.want = null; document.documentElement.classList.remove('glide-cmauto'); return; }
      G.setTimeout.call(W, tick, 30);
    })();
  }
  function csPanel() {
    var ss = document.querySelectorAll('ytm-engagement-panel .engagement-panel-comments-section');
    for (var i = 0; i < ss.length; i++) { var p = ss[i].closest('ytm-engagement-panel'); if (p && !p.hasAttribute('data-glide-clone')) return p; }
    return null;
  }
  function csChip(k, label) {
    var b = G.el('button', { type: 'button', 'data-sort': k, text: label });
    b.addEventListener('click', function (e) { e.stopPropagation(); csPick(k); });
    return b;
  }
  function csEnsure() {
    if (role() !== 'player' || !S().enabled || !onWatch()) return;
    var vid = G.currentVideoId && G.currentVideoId();
    if (vid !== CS.vid) { CS.vid = vid; CS.sort = 'top'; }
    var p = csPanel(), wrap = p && p.querySelector('.engagement-panel-section-list-header-wrapper');
    if (!wrap) return;
    // 머리 줄(제목·✕가 가로로 놓인 줄) 안이 아니라 그 아래 줄에 (안에 넣으면 ✕ 옆에 끼어 여백이 어색하고 ✕가 잘 안 눌렸음)
    var bar = p.querySelector('#glide-csort');
    if (!bar) bar = G.el('div', { id: 'glide-csort' }, [csChip('top', '인기순'), csChip('new', '최신순')]);
    if (bar.previousElementSibling !== wrap) wrap.parentNode.insertBefore(bar, wrap.nextSibling);
    var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(wrap).color);
    bar.className = m && (+m[1] + +m[2] + +m[3]) / 3 > 128 ? 'd' : ''; // 글자색이 밝으면 어두운 테마
    [].forEach.call(bar.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-sort') === CS.sort)); });
  }
  function csEntry() { // 영상 아래 '댓글' 카드
    var hosts = document.querySelectorAll('yt-video-metadata-carousel-view-model');
    for (var i = 0; i < hosts.length; i++) {
      var t = hosts[i].querySelector('.ytCarouselTitleViewModelTitle, h2');
      if (t && /^(댓글|Comments)/i.test(t.textContent.trim())) return t;
    }
    return null;
  }
  function csPick(k) {
    if (k === CS.sort || CS.busy) return;
    var p = csPanel(), close = p && p.querySelector('.close-button button'), entry = csEntry();
    CS.sort = k;
    csEnsure();
    log('info', '댓글 정렬: ' + (k === 'new' ? '최신순' : '인기순'));
    if (!close || !entry) {
      log('warn', '댓글 정렬: 댓글 창을 다시 열지 못함 (닫기 ' + !!close + ', 댓글 칸 ' + !!entry + ')');
      // 칩만 바뀌고 목록은 그대로였음 → 되돌리고 알림 (전수조사 반영)
      CS.sort = k === 'new' ? 'top' : 'new'; csEnsure();
      try { hint('댓글 창을 닫았다 다시 열어 주세요', 1800); } catch (e) { /* ignore */ }
      return;
    }
    CS.busy = true;
    csCover(p);
    close.click();
    // 닫히는 대로 바로 다시 엶 (예전: 0.45초 고정). 0.6초 넘게 안 닫혀도 엶
    var t0 = Date.now();
    (function reopen() {
      var q = csPanel(), open = q && q.getBoundingClientRect().height > 100 && getComputedStyle(q).visibility !== 'hidden';
      if (open && Date.now() - t0 < 600) { G.setTimeout.call(W, reopen, 16); return; }
      try { var en = csEntry(); if (en) en.click(); else csUncover(); } finally { CS.busy = false; }
      csUncoverWhenReady();
    })();
  }
  // 정렬을 바꾸는 동안(닫았다 다시 여는 0.3~0.6초) 창이 사라졌다 올라오지 않게: 옛 창을 그대로 복사해 같은 자리에 덮어 두고(칩은 새 정렬, 목록은 흐리게)
  // 새 목록이 그려지면 걷음. 사본은 같은 부모 안에 둬야 유튜브 CSS(ytm-engagement-panel 아래 규칙)가 그대로 맞음. 사본 안 요소는 누르지 않음
  function csCover(p) {
    csUncover();
    try {
      var r = p.getBoundingClientRect(), c = p.cloneNode(true);
      c.setAttribute('data-glide-clone', '');
      c.removeAttribute('id');
      var cb = c.querySelector('#glide-csort'); if (cb) { cb.removeAttribute('id'); cb.classList.add('gcs'); }
      var place = function (x, y) { c.style.setProperty('position', 'fixed', 'important'); c.style.setProperty('left', x + 'px', 'important'); c.style.setProperty('top', y + 'px', 'important'); c.style.setProperty('width', r.width + 'px', 'important'); c.style.setProperty('height', r.height + 'px', 'important'); c.style.setProperty('margin', '0', 'important'); c.style.setProperty('transform', 'none', 'important'); c.style.setProperty('z-index', '2147483000', 'important'); c.style.setProperty('visibility', 'visible', 'important'); };
      place(r.left, r.top);
      c.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); }, true);
      p.parentNode.insertBefore(c, p.nextSibling);
      var r2 = c.getBoundingClientRect(); // 조상에 transform 이 있으면 fixed 기준이 달라짐 → 차이만큼 맞춤
      if (Math.abs(r2.top - r.top) > 0.5 || Math.abs(r2.left - r.left) > 0.5) place(r.left * 2 - r2.left, r.top * 2 - r2.top);
      CS.cover = c; CS.coverTop = r.top;
    } catch (e) { csUncover(); }
  }
  function csUncover() { var c = CS.cover; CS.cover = null; if (c && c.parentNode) c.parentNode.removeChild(c); }
  function csUncoverWhenReady() {
    var t0 = Date.now();
    (function wait() {
      if (!CS.cover) return;
      var q = csPanel(), ok = false;
      if (q) { var r = q.getBoundingClientRect(); ok = r.height > 100 && Math.abs(r.top - CS.coverTop) < 3 && !!q.querySelector('ytm-comment-thread-renderer'); }
      if (ok || Date.now() - t0 > 4000 || !onWatch()) { csUncover(); return; }
      G.setTimeout.call(W, wait, 16);
    })();
  }
  function csWatch() {
    var pc = document.querySelector('panel-container');
    if (!pc || pc === CS.pc) return;
    if (CS.obs) CS.obs.disconnect();
    CS.pc = pc;
    CS.obs = new MutationObserver(function () { G.setTimeout.call(W, csEnsure, 30); G.setTimeout.call(W, csEnsure, 400); });
    CS.obs.observe(pc, { childList: true });
  }

  // ===========================================================================
  // 목록 정보 줄 (1.8.7, 유튜브 앱과 같게): 조회수 칸 "조회수 12만회" → "▷12만" ("N명 시청 중"은 ▷만 붙임).
  // 유튜브 글자(텍스트 노드)는 바꾸지 않고 data-gv(보일 글자)·data-gsrc(원래 글자)만 붙임 → 유튜브가 목록 칸을 다른 영상에
  // 다시 써서(재활용) 원래 글자가 바뀌면 다음 훑기에서 다시 계산. 화면 변화가 있으면 0.15초 모아서 한 번 훑음
  // ===========================================================================
  var GV_SEL = 'yt-lockup-view-model .ytContentMetadataViewModelMetadataText,ytm-media-item .ytmBadgeAndBylineRendererItemByline .ytAttributedStringHost,ytm-compact-video-renderer .YtmCompactMediaItemStats .ytAttributedStringHost';
  var GV = { t: 0, obs: null };
  function gvText(t) {
    var m = /^조회수\s*(.+?)회$/.exec(t) || /^(.+?)\s+views?$/i.exec(t);
    if (m) return m[1];
    return /(시청\s*중|watching)$/i.test(t) ? t : null;
  }
  function gvScan() {
    GV.t = 0;
    var list = document.querySelectorAll(GV_SEL);
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      // 채널 이름 칸(인증 배지 아이콘이 든 칸)은 그대로. 재활용된 칸이면 예전 속성을 지움 (채널 이름이 가려지고 앞 영상 조회수가 보였음 — 전수조사 반영)
      if (e.children.length) { if (e.hasAttribute('data-gsrc')) { e.removeAttribute('data-gv'); e.removeAttribute('data-gst'); e.removeAttribute('data-gsrc'); } continue; }
      var t = (e.textContent || '').trim();
      if (e.getAttribute('data-gsrc') === t) continue;
      // 생방송 다시보기의 '스트리밍 시간: 7분 전'은 길어서 한 줄 정보 줄에서 채널 이름이 '오' 한 글자로 줄었음(펼친 폴드 2열, 2026-12-18) → '7분 전'만
      var v = gvText(t), st = v ? null : /^(?:스트리밍 시간:|Streamed)\s*(.+)$/i.exec(t);
      e.removeAttribute('data-gv'); e.removeAttribute('data-gst'); e.removeAttribute('data-gsrc');
      if (v) { e.setAttribute('data-gv', v); e.setAttribute('data-gsrc', t); } else if (st) { e.setAttribute('data-gst', st[1]); e.setAttribute('data-gsrc', t); }
    }
    try { gaScan(); } catch (err) { /* ignore */ }
    try { plInfoScan(); } catch (err) { /* ignore */ }
    try { wpScan(); } catch (err) { /* ignore */ }
  }
  // 썸네일 아래 빨간 줄 (2026-12-12 사용자: "홈 썸네일에도 어디까지 봤는지, 누르면 그 지점부터"): 계정 시청 기록을 꺼 둬서 유튜브 줄이 안 나옴 →
  // 앱이 폰에 남긴 본 위치(이어보기·Glide 시청 기록, 'progressAsk' → 'progressMap')로 그림. 누르면 이어보기(resume:get)가 그 자리부터 틂.
  // 유튜브가 자기 줄을 그린 항목·쇼츠·미리보기는 건너뜀, 목록 칸 재사용은 data-gwp 로 다시 맞춤
  var WP = { m: null, asked: 0 };
  G.onCommand('progressMap', function (arg) { WP.m = (arg && arg.m) || {}; try { wpScan(); } catch (e) { /* ignore */ } });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) WP.asked = 0; });
  function wpScan() {
    if (!role() || S().resume === false && S().history === false) return;
    if (!document.hidden && Date.now() - WP.asked > 8000) { WP.asked = Date.now(); G.send('progressAsk', {}); }
    if (!WP.m) return;
    var its = document.querySelectorAll('yt-lockup-view-model, ytm-media-item, ytm-compact-video-renderer');
    for (var i = 0; i < its.length; i++) {
      var it = its[i];
      if (it.closest('#video-preview-portal, ytm-video-preview, ytm-shorts-lockup-view-model, ytm-reel-item-renderer') || (it.tagName === 'YTM-MEDIA-ITEM' && it.parentNode && it.parentNode.closest('ytm-media-item'))) continue;
      var th = it.querySelector('ytm-thumbnail-cover, yt-thumbnail-view-model'), bar = it.querySelector('.glide-wp');
      var a = it.querySelector('a[href*="watch?v="]'), m = a && /[?&]v=([\w-]{11})/.exec(a.getAttribute('href') || '');
      var e = m && WP.m[m[1]], yt = th && th.querySelector('yt-progress-bar, yt-thumbnail-overlay-progress-bar-view-model, .thumbnail-overlay-resume-playback-progress, ytm-thumbnail-overlay-resume-playback-renderer');
      var pct = e && e[1] > 0 && !yt ? Math.min(100, e[0] / e[1] * 100) : 0;
      if (pct >= 90 || (e && e[1] - e[0] <= 20)) pct = 100; // 다 본 영상은 끝까지(유튜브 앱과 같음)
      if (pct < 2 || !th) { if (bar) bar.remove(); continue; }
      if (!bar || bar.parentNode !== th) {
        if (bar) bar.remove();
        bar = G.el('div', { class: 'glide-wp' }, [G.el('i')]);
        var cs = getComputedStyle(th);
        if (cs.position === 'static') th.style.position = 'relative';
        bar.style.borderRadius = '0 0 ' + cs.borderBottomRightRadius + ' ' + cs.borderBottomLeftRadius;
        th.appendChild(bar);
      }
      var w = pct.toFixed(1) + '%';
      if (bar.firstChild.style.width !== w) bar.firstChild.style.width = w;
    }
  }
  // 재생목록 화면 항목 (2026-12-02 같은 폰 비교): 유튜브 앱은 '채널 / ▷12만 6일 전' 두 줄인데 모바일 웹은 조회수·날짜를 안 그림(데이터 videoInfo 에는 있음)
  function plInfoScan() {
    var its = document.querySelectorAll('ytm-playlist-video-renderer');
    for (var i = 0; i < its.length; i++) {
      var d = its[i].data, sub = its[i].querySelector('.YtmCompactMediaItemSubhead');
      if (!sub) continue;
      var runs = d && d.videoInfo && d.videoInfo.runs, txt = '';
      if (runs) {
        var parts = runs.map(function (r) { return (r.text || '').trim(); }).filter(function (t) { return t && t !== '•'; });
        var v = parts.length ? gvText(parts[0]) : null;
        txt = (v ? '▷' + v : parts[0] || '') + (parts[1] ? '  ' + parts[1] : '');
      }
      if ((sub.getAttribute('data-gpli') || '') !== txt) { if (txt) sub.setAttribute('data-gpli', txt); else sub.removeAttribute('data-gpli'); }
    }
  }
  // 올린 때 (2026-12-02 사용자: "몇 시간 전 같은 글씨가 내 앱에는 안 보일 때가 있어"): 모바일 웹은 새 영상에 날짜 대신 '새 동영상' 표시만 줌
  // (데이터·접근성 설명에도 날짜 없음, 폰 확인). 유튜브 앱은 '채널 ▷11만 1일 전' → 그 영상의 올린 시각을 로그인 없이 영상 정보(player, 약 7KB)로 받아
  // '새 동영상' 자리에 'N시간 전'을 보여 줌(조회수 뒤). glide:vAge 에 7일 기억, 한 번에 2개씩
  var GA = { cache: null, busy: 0, queue: [], want: {} };
  function gaCache() {
    if (GA.cache) return GA.cache;
    try { GA.cache = JSON.parse(localStorage.getItem('glide:vAge') || '{}') || {}; } catch (e) { GA.cache = {}; }
    return GA.cache;
  }
  function gaSave() {
    var c = gaCache(), ks = Object.keys(c), now = Date.now();
    ks.forEach(function (k) { if (!c[k] || now - c[k][1] > 7 * 864e5) delete c[k]; });
    ks = Object.keys(c);
    if (ks.length > 600) ks.sort(function (a, b) { return c[a][1] - c[b][1]; }).slice(0, ks.length - 600).forEach(function (k) { delete c[k]; });
    try { localStorage.setItem('glide:vAge', JSON.stringify(c)); } catch (e) { /* ignore */ }
  }
  function gaRel(ms) {
    var s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 60) return '방금 전';
    var u = [[31536000, '년'], [2592000, '개월'], [604800, '주'], [86400, '일'], [3600, '시간'], [60, '분']];
    for (var i = 0; i < u.length; i++) if (s >= u[i][0]) return Math.floor(s / u[i][0]) + u[i][1] + ' 전';
    return '방금 전';
  }
  function gaFetch() {
    // 페이지마다 최대 25개, 실패(429·봇 확인 등)가 오면 10분 쉼 — 영상 정보(player)는 유튜브가 가장 엄하게 보는 주소 (독립 검토)
    if (Date.now() < (GA.pauseUntil || 0)) return;
    // 화면마다(영상 화면은 영상마다 — 예전엔 주소 경로 /watch 하나로 세서 영상을 몇 개 넘기면 더 안 받았음)
    var pk = location.pathname + (/^\/watch/.test(location.pathname) ? location.search.replace(/.*[?&]v=([\w-]{11}).*/, '$1') : '');
    if (GA.pagePath !== pk) { GA.pagePath = pk; GA.pageN = 0; }
    while (GA.busy < 2 && GA.queue.length && GA.pageN < 25) {
      GA.pageN++;
      var id = GA.queue.shift();
      GA.busy++;
      (function (id) {
        var ver = '';
        try { ver = W.ytcfg && W.ytcfg.get && W.ytcfg.get('INNERTUBE_CONTEXT').client.clientVersion; } catch (e) { ver = ''; }
        fetch('/youtubei/v1/player?prettyPrint=false', { method: 'POST', credentials: 'omit', glideOwn: true, headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ context: { client: { clientName: 'MWEB', clientVersion: ver || '2.20251201.01.00', hl: 'ko', gl: 'KR' } }, videoId: id }) })
          .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
          .then(function (j) {
            if (!j || (j.playabilityStatus && /LOGIN_REQUIRED/.test(j.playabilityStatus.status) && !j.microformat)) throw new Error('blocked');
            var m = j && j.microformat && j.microformat.playerMicroformatRenderer;
            var t = m && Date.parse(m.publishDate || m.uploadDate || '');
            gaCache()[id] = [isFinite(t) ? t : 0, Date.now()];
            gaSave();
          })
          .catch(function () { GA.pauseUntil = Date.now() + 600000; GA.queue.length = 0; GA.want = {}; }) // 실패는 기억하지 않고 10분 쉼
          .then(function () { GA.busy--; delete GA.want[id]; gaFetch(); if (!GA.queue.length) gaScan(); });
      })(id);
    }
  }
  // 새 홈에 섞은 Glide 영상 칸은 유튜브 데이터(.data)가 없음(폰 확인) → 링크 주소의 영상 번호로
  function gaLinkId(el) {
    var a = el && el.querySelector('a[href*="/watch?v="], a[href^="/watch?"]');
    var m = a && /[?&]v=([\w-]{11})/.exec(a.getAttribute('href') || '');
    return m ? m[1] : '';
  }
  function gaScan() {
    var bs = document.querySelectorAll('ytm-media-item .ytmBadgeAndBylineRendererItemBadge');
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i], t = (b.textContent || '').trim();
      var item = b.closest('ytm-video-with-context-renderer, ytm-compact-video-renderer, ytm-media-item');
      var d = item && (item.data || (item.closest('ytm-video-with-context-renderer') || {}).data);
      var id = (d && d.videoId) || gaLinkId(item);
      // 조회수 칸(data-gv)이 있으면 날짜는 아래 '날짜가 없는 항목'처럼 조회수 뒤에 붙이고 배지는 숨김
      //  (폰 2026-12-13: '자동 더빙' 줄이 따로 있는 영상은 배지 자리 날짜가 아래 줄에 떨어져 보였음)
      var isNew = /^(새 동영상|New)$/i.test(t), vsx = item && item.querySelector('[data-gv]'), cx = isNew && id ? gaCache()[id] : null;
      var off = !!(vsx && cx && cx[0]);
      if (b.hasAttribute('data-gage-off') !== off) { if (off) b.setAttribute('data-gage-off', ''); else b.removeAttribute('data-gage-off'); }
      if (!isNew || !id || vsx) { if (b.hasAttribute('data-gage')) { b.removeAttribute('data-gage'); b.style.color = ''; b.style.opacity = ''; } continue; }
      var c = cx;
      if (c && c[0]) {
        var rel = gaRel(c[0]); if (b.getAttribute('data-gage') !== rel) b.setAttribute('data-gage', rel);
        // 표시(배지) 글자색이 조회수보다 밝았음 → 옆 조회수 글자와 같은 색
        var BY = '.ytmBadgeAndBylineRendererItemByline', by = (b.parentNode && b.parentNode.querySelector(BY)) || (item && item.querySelector(BY)); // 배지만 있는 줄이면 항목 안 다른 줄 글자
        // 회색은 글자색이 아니라 투명도(0.6)라 투명도도 같이 (폰: '12시간 전'만 밝게 보였음, 2026-12-13)
        if (by) { var bcs = getComputedStyle(by), col = bcs.color; if (b.style.color !== col) b.style.color = col; if (b.style.opacity !== bcs.opacity) b.style.opacity = bcs.opacity; }
      }
      else {
        if (b.hasAttribute('data-gage')) { b.removeAttribute('data-gage'); b.style.color = ''; b.style.opacity = ''; } // 다른 영상에 다시 쓰인 칸
        if (!c && !GA.want[id]) { GA.want[id] = 1; GA.queue.push(id); }
      }
    }
    // 날짜가 아예 없는 항목 (2026-12-12 사용자: "관련 영상 조회수 옆에 몇 시간 전이 안 써 있어 언제 영상인지 모르겠음"):
    // 영상 아래 추천은 '새 동영상'이 아닌 영상도 데이터·접근성 설명에 날짜가 없음(실제 사이트) → 같은 방법으로 받아 조회수 뒤에 붙임
    var its = document.querySelectorAll('ytm-media-item');
    for (var k = 0; k < its.length; k++) {
      var it = its[k], vs = it.querySelector('[data-gv]');
      var dd = it.data || (it.closest('ytm-video-with-context-renderer') || {}).data, vid = (dd && dd.videoId) || gaLinkId(it);
      var bl = it.querySelectorAll('.ytmBadgeAndBylineRendererItemByline, .ytmBadgeAndBylineRendererItemBadge'), has = false;
      for (var j = 0; j < bl.length; j++) { var tx = (bl[j].textContent || '').trim(); if (/전$|ago$|시청 중|watching|스트리밍|Streamed|예정|Premieres/i.test(tx)) { has = true; break; } } // '새 동영상'은 날짜가 아님
      var want = !has && vs && vid ? gaCache()[vid] : null;
      var add = want && want[0] ? gaRel(want[0]) : '';
      if ((vs && vs.getAttribute('data-gadd') || '') !== add && vs) { if (add) vs.setAttribute('data-gadd', add); else vs.removeAttribute('data-gadd'); }
      if (!has && vs && vid && !want && !GA.want[vid]) { GA.want[vid] = 1; GA.queue.push(vid); }
    }
    gaFetch();
  }
  function gvStart() {
    if (GV.obs || !document.body || typeof MutationObserver !== 'function') return;
    GV.obs = new MutationObserver(function () { if (!GV.t) GV.t = G.setTimeout.call(W, function () { try { gvScan(); } catch (e) { GV.t = 0; } }, 150); });
    GV.obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    try { gvScan(); } catch (e) { /* ignore */ }
  }
  if (W.top === W) { if (document.body) gvStart(); else document.addEventListener('DOMContentLoaded', gvStart, { once: true }); }

  // ===========================================================================
  // 다음에 재생 (1.8.6, 재생 대기열): 영상 ⋮ 메뉴 맨 위에 '다음에 재생' → 앱이 대기열에 넣음(아무것도 안 보고 있으면 바로 재생).
  // 영상 웹뷰는 지금 영상이 끝나면(ended) 대기열 첫 영상으로 바로 이동(유튜브 자동 재생보다 먼저, 문서 캡처 단계).
  // 영상 화면 버튼 줄 아래 '다음에 재생 N개' 줄 → 누르면 목록 창(누르면 바로 재생, ✕로 빼기, 모두 지우기)
  // 메뉴는 유튜브 메뉴 항목(yt-list-item-view-model)을 복제해 같은 모양으로 (실기: bottom-sheet-container > yt-sheet-view-model)
  // ===========================================================================
  var QU = { items: [], hold: false, menuFor: null, menuAt: 0, row: null, sheet: null, scrim: null };
  // 메뉴 항목: 새 모양(yt-list-item-view-model, 홈·추천) / 예전 모양(ytm-menu-*-item-renderer, 검색 결과 — PC 실제 사이트 확인)
  var QU_MI = 'yt-list-item-view-model, ytm-menu-service-item-renderer, ytm-menu-navigation-item-renderer';
  var QU_ITEM = 'yt-lockup-view-model, ytm-video-with-context-renderer, ytm-compact-video-renderer, ytm-rich-item-renderer, ytm-media-item, ytm-playlist-video-renderer';
  function quInfo(item) {
    if (!item || item.closest('ytm-shorts-lockup-view-model, ytm-reel-item-renderer')) return null;
    var a = item.querySelector('a[href*="watch?v="]');
    var m = a && /[?&]v=([\w-]{11})/.exec(a.getAttribute('href') || '');
    if (!m) return null;
    var t = item.querySelector('.ytLockupMetadataViewModelTitle, h3, [role=heading], .media-item-headline');
    var meta = item.querySelector('.ytContentMetadataViewModelMetadataRow .ytAttributedStringHost, .media-item-byline, .ytm-badge-and-byline-item-byline');
    return {
      id: m[1],
      title: ((t && t.textContent) || a.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 150),
      ch: ((meta && meta.textContent) || '').trim().slice(0, 60),
      ch2: fbChannel(item)
    };
  }
  // ⋮ 버튼(길게 누르기도 이것을 누름)을 누른 항목을 기억하고, 뜨는 메뉴에 '다음에 재생'을 넣음
  document.addEventListener('click', function (e) {
    if (!S().enabled || !onYT() || !e.target || !e.target.closest) return;
    var b = null;
    try { b = e.target.closest(A.itemMenuButtons.concat(['button[aria-label="작업 메뉴"]']).join(',')); } catch (x) { return; }
    var info = b && quInfo(b.closest(QU_ITEM));
    // 영상이 아닌 메뉴(재생목록·채널·쇼츠 등): 앞 영상의 '다음에 재생'이 다시 쓰인 메뉴 칸에 남아 엉뚱한 영상을 넣었음 (전수조사 반영)
    if (!info) { if (b) { QU.menuFor = null; FB.info = null; var old = document.getElementById('glide-qnext'); if (old) old.remove(); } return; }
    QU.menuFor = info; QU.menuAt = Date.now();
    quWaitMenu(0);
  }, true);
  function quWaitMenu(n) {
    if (!QU.menuFor || Date.now() - QU.menuAt > 2500) return;
    // 아래에서 올라오는 메뉴(홈·검색) / 가운데 뜨는 메뉴(영상 화면 아래 추천 목록: div.menu-content[role=dialog], 실기)
    var list = null, hosts = document.querySelectorAll('bottom-sheet-container yt-sheet-view-model, .ytSpecBottomSheetLayoutHost, .menu-container .menu-content');
    for (var i = hosts.length - 1; i >= 0 && !list; i--) if (hosts[i].getBoundingClientRect().height > 40 && hosts[i].querySelector(QU_MI)) list = hosts[i];
    if (!list) { G.setTimeout.call(W, function () { quWaitMenu(n + 1); }, 80); return; }
    if (list.querySelector('#glide-qnext')) { try { fbMenu(list, QU.menuFor, list.querySelector('#glide-qnext')); } catch (x) { /* ignore */ } return; }
    var tpl = [].filter.call(list.querySelectorAll(QU_MI), function (x) { return !x.classList.contains('glide-vm'); })[0] || list.querySelector(QU_MI);
    var c = tpl.cloneNode(true);
    c.id = 'glide-qnext';
    // 글자: 복제한 항목의 첫 글자 칸만 바꿈, 아이콘: 유튜브 아이콘 대신 Glide 아이콘
    var leaf = null;
    [].some.call(c.querySelectorAll('*'), function (x) { if (!x.children.length && (x.textContent || '').trim()) { leaf = x; return true; } return false; });
    if (leaf) leaf.textContent = '다음에 재생'; else return;
    var ic = c.querySelector('c3-icon, yt-icon');
    // 아이콘이 있는 메뉴에만 아이콘 (가운데 뜨는 메뉴는 아이콘 칸이 비어 있음)
    if (ic) {
      var hadIcon = !!ic.querySelector('svg, img');
      while (ic.firstChild) ic.removeChild(ic.firstChild);
      if (hadIcon) ic.appendChild(G.el('i', { 'class': 'glide-qi' }));
      // 유튜브는 메뉴 아이콘(svg)을 조금 늦게 채움 → 복제 순간엔 비어 '아이콘 없는 메뉴'로 보고 아이콘을 안 넣었음 (폴드2 실기 2026-11-25).
      // 다른 항목에 아이콘이 생기면 그때 넣음 (가운데 뜨는 메뉴는 끝까지 비어 있어 안 넣음)
      else [250, 700, 1500].forEach(function (ms) { G.setTimeout.call(W, function () { if (ic.isConnected && !ic.querySelector('.glide-qi') && list.querySelector(QU_MI.split(',').map(function (x) { return x.trim() + ' svg'; }).join(','))) ic.appendChild(G.el('i', { 'class': 'glide-qi' })); }, ms); });
    }
    [].forEach.call(c.querySelectorAll('[aria-label]'), function (x) { x.setAttribute('aria-label', '다음에 재생'); });
    c.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      // 누르는 순간의 영상 (유튜브가 메뉴 칸을 다른 영상 메뉴에 다시 써도 맞게 — 독립 검토 반영)
      var info = QU.menuFor;
      if (!info) return;
      QU.menuFor = null;
      G.send('queueAdd', info);
      log('info', '다음에 재생에 추가 [' + info.id + '] ' + info.title.slice(0, 40));
      quCloseMenu();
    }, true);
    tpl.parentNode.insertBefore(c, tpl);
    try { fbMenu(list, QU.menuFor, tpl); } catch (x) { /* ignore */ }
  }
  function quCloseMenu() {
    // 가운데 뜨는 메뉴는 '취소' 항목으로 닫음
    var pop = document.querySelector('.menu-container .menu-content');
    var cancel = pop && [].filter.call(pop.querySelectorAll('button'), function (b) { return /^(취소|Cancel)$/.test((b.textContent || '').trim()); })[0];
    if (cancel) { cancel.click(); return; }
    // 맨 위(마지막) 막을 누름: 댓글 창 위에 메뉴가 뜨면 막이 2개라, 첫 번째(댓글 창 것)를 누르면 메뉴는 남고 댓글 창이 닫혔음 (2026-11-25 실기)
    var scs = [].filter.call(document.querySelectorAll('ytw-scrim'), function (x) { return x.getClientRects().length; });
    var sc = scs[scs.length - 1];
    if (sc) (sc.querySelector('button') || sc).click();
    else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
  }
  // ===========================================================================
  // 관심 없음 · 채널 차단 (2026-11-21, 사용자: "채널 차단, 관심 없음도 잘 만들어줘")
  //  - 영상 ⋮ 메뉴의 유튜브 '관심 없음'·'채널 추천 안함'은 유튜브 것대로 계정에 알리고(알고리즘), Glide가 그 자리에서 바로 항목을 치움
  //    (유튜브 웹은 항목 자리에 안내 카드만 남김). 메뉴에 그 항목이 없으면(로그아웃·다른 모양 메뉴) Glide 항목을 넣음
  //  - 앱이 목록(hiddenVideos·blockChannels)에 저장 → 다음 목록부터 데이터 단계(glide-plus 'block')에서 빠지고, 이미 그려진 것은 훑어서 숨김
  //  - 아래 알림의 '실행 취소'는 Glide 목록에서만 되돌림
  //  - 홈 피드의 커뮤니티 글(구독 안 한 채널 글 추천)도 여기서 숨김 (데이터 단계는 glide-plus 'homePosts')
  // ===========================================================================
  var FB = { info: null, toast: null, timer: 0, sweepAt: 0 };
  var FB_POSTS = 'ytm-backstage-post-thread-renderer, ytm-backstage-post-renderer, ytm-post-renderer, ytm-shared-post-renderer';
  function fbChannel(item) {
    if (!item) return null;
    var a = item.querySelector('a[href^="/@"], a[href^="/channel/UC"]');
    var href = a ? (a.getAttribute('href') || '') : '';
    var key = '';
    var m = /^\/(@[^/?#]+)/.exec(href);
    if (m) { try { key = decodeURIComponent(m[1]); } catch (e) { key = m[1]; } }
    else if ((m = /^\/channel\/(UC[\w-]{20,})/.exec(href))) key = m[1];
    var row = item.querySelector('.ytContentMetadataViewModelMetadataRow, .media-item-byline, .ytm-badge-and-byline-item-byline');
    var name = row ? (row.textContent || '').split(/[•·]/)[0].replace(/\s+/g, ' ').trim() : '';
    if (!key && !name) return null;
    return { key: key || name, name: name || key };
  }
  function fbBox(item) { return (item.closest && item.closest('ytm-rich-item-renderer, ytm-video-with-context-renderer, ytm-compact-video-renderer')) || item; }
  function fbItems() { return document.querySelectorAll('yt-lockup-view-model, ytm-video-with-context-renderer, ytm-compact-video-renderer, ytm-media-item'); }
  function fbHide(box, on) { if (on) box.setAttribute('data-glide-fb', '1'); else box.removeAttribute('data-glide-fb'); }
  function fbVid(item) { var a = item.querySelector('a[href*="watch?v="]'); var m = a && /[?&]v=([\w-]{11})/.exec(a.getAttribute('href') || ''); return m ? m[1] : ''; }
  // 이미 그려진 목록에서 숨길 것 숨기기 (목록·탭 보관본은 데이터 단계를 거치지 않았을 수 있음)
  function fbSweep() {
    var s = S();
    if (!s.enabled || !onYT()) return;
    var vids = {}, chs = {};
    (s.hiddenVideos || []).forEach(function (v) { vids[v] = 1; });
    (s.blockChannels || []).forEach(function (c) { c = String(c || '').trim().toLowerCase(); if (c) chs[c] = 1; });
    var anyList = Object.keys(vids).length || Object.keys(chs).length;
    if (anyList) [].forEach.call(fbItems(), function (it) {
      var box = fbBox(it);
      if (box.getAttribute('data-glide-fb')) return;
      var v = fbVid(it);
      var ch = fbChannel(it);
      if ((v && vids[v]) || (ch && (chs[ch.key.toLowerCase()] || chs[ch.name.toLowerCase()]))) fbHide(box, true);
    });
    // 홈 피드 커뮤니티 글
    if (s.hideHomePosts !== false && location.pathname === '/' && G.mobileSite) [].forEach.call(document.querySelectorAll(FB_POSTS), function (p) {
      var box = p.closest('ytm-rich-item-renderer, ytm-rich-section-renderer') || p;
      if (!box.getAttribute('data-glide-fb')) fbHide(box, true);
    });
  }
  (function fbLoop() { try { fbSweep(); } catch (e) { /* ignore */ } G.setTimeout.call(W, fbLoop, 700); })();
  function fbToast(text, undo, more) { // more: {text, fn} 실행 취소 앞 단추 하나 더 (북마크 '메모')
    if (FB.toast && FB.toast.isConnected) FB.toast.remove();
    var btn = G.el('button', { type: 'button', text: '실행 취소', style: 'all:unset;color:#3ea6ff;font-weight:600;padding:4px 2px;cursor:pointer' });
    var mb = more ? G.el('button', { type: 'button', text: more.text, style: 'all:unset;color:#3ea6ff;font-weight:600;padding:4px 2px;cursor:pointer' }) : null;
    if (mb) mb.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (FB.toast) FB.toast.remove(); more.fn(); }, true);
    FB.toast = G.el('div', { id: 'glide-fbtoast', 'data-glide': 'fb', style: 'position:fixed;left:12px;right:12px;bottom:72px;z-index:2147483647;display:flex;align-items:center;justify-content:space-between;gap:12px;' +
      'padding:12px 16px;border-radius:10px;background:#323232;color:#fff;font:400 14px/1.35 Roboto,"Noto Sans KR",sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.3);pointer-events:auto' },
      [G.el('span', { text: text }), mb || undo ? G.el('span', { style: 'display:flex;gap:18px;flex:none' }, [mb, undo ? btn : null]) : null]);
    btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (FB.toast) FB.toast.remove(); undo(); }, true);
    (document.body || document.documentElement).appendChild(FB.toast);
    if (FB.timer) G.clearTimeout.call(W, FB.timer);
    FB.timer = G.setTimeout.call(W, function () { if (FB.toast) FB.toast.remove(); }, 5000);
  }
  function fbAct(kind, info) {
    if (!info) return;
    var boxes = [];
    if (kind === 'video') {
      [].forEach.call(fbItems(), function (it) { if (fbVid(it) === info.id) boxes.push(fbBox(it)); });
      G.send('blockAdd', { kind: 'video', value: info.id, label: info.title || '' });
      boxes.forEach(function (b) { fbHide(b, true); });
      log('info', '관심 없음 [' + info.id + '] ' + (info.title || '').slice(0, 40));
      fbToast('관심 없음으로 표시했어요', function () { G.send('blockRemove', { kind: 'video', value: info.id }); boxes.forEach(function (b) { fbHide(b, false); }); });
    } else {
      var ch = info.ch2;
      if (!ch) return;
      [].forEach.call(fbItems(), function (it) { var c = fbChannel(it); if (c && (c.key === ch.key || c.name === ch.name)) boxes.push(fbBox(it)); });
      G.send('blockAdd', { kind: 'channel', value: ch.key, label: ch.name });
      boxes.forEach(function (b) { fbHide(b, true); });
      log('info', '채널 차단 ' + ch.key + ' (' + ch.name + ')');
      fbToast('\'' + ch.name + '\' 채널을 차단했어요', function () { G.send('blockRemove', { kind: 'channel', value: ch.key }); boxes.forEach(function (b) { fbHide(b, false); }); });
    }
  }
  // 메뉴가 뜨면(quWaitMenu가 찾은 목록): 유튜브 항목에 Glide 동작을 붙이거나, 없으면 Glide 항목을 넣음
  function fbMenu(list, info, tpl) {
    FB.info = info;
    var items = [].slice.call(list.querySelectorAll(QU_MI));
    var find = function (re) { return items.filter(function (x) { return re.test((x.textContent || '').replace(/\s+/g, ' ').trim()); })[0]; };
    [['video', /^관심 없음$|^Not interested$/, '관심 없음'], ['channel', /^채널 추천 안함$|^Don.t recommend channel$/, '이 채널 차단']].forEach(function (d) {
      if (d[0] === 'channel' && !(info && info.ch2)) return;
      var own = find(d[1]);
      if (own) {
        if (!own._glideFb) {
          own._glideFb = d[0];
          // 유튜브 동작은 그대로 두고(계정에 알림), 누르는 순간의 영상으로 Glide 쪽도
          own.addEventListener('click', function () { var i = FB.info; FB.info = null; var kind = /채널|channel/i.test(own.textContent || '') ? 'channel' : 'video'; if (i) G.setTimeout.call(W, function () { fbAct(kind, i); }, 0); }, true);
        }
        return;
      }
      var id = 'glide-fb-' + d[0];
      if (list.querySelector('#' + id)) return;
      var c = tpl.cloneNode(true);
      c.id = id;
      var leaf = null;
      [].some.call(c.querySelectorAll('*'), function (x) { if (!x.children.length && (x.textContent || '').trim()) { leaf = x; return true; } return false; });
      if (!leaf) return;
      leaf.textContent = d[2];
      var ic = c.querySelector('c3-icon, yt-icon');
      if (ic) while (ic.firstChild) ic.removeChild(ic.firstChild);
      [].forEach.call(c.querySelectorAll('[aria-label]'), function (x) { x.setAttribute('aria-label', d[2]); });
      c.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        var i = FB.info; FB.info = null;
        quCloseMenu();
        fbAct(d[0], i);
      }, true);
      tpl.parentNode.appendChild(c);
    });
  }
  // 앱이 대기열을 알려 줌 (영상 웹뷰). hold: 수면 타이머 '영상 끝나면 정지' 중 (넘기지 않음)
  // 음악·동영상 대기열은 앱이 따로 저장하고, 지금 쪽 것만 보내 줌 (music). 영상 화면의 대기열 줄·창은 받은 쪽에 그대로 고침
  function quSend(t, d) { d = d || {}; d.music = !!QU.music; G.send(t, d); }
  function gmQSend(t, d) { d = d || {}; d.music = true; G.send(t, d); } // 음악 탭·음악 재생 화면: 늘 음악 대기열
  G.onCommand('queue', function (arg) {
    QU.music = !!(arg && arg.music);
    QU.items = (arg && Array.isArray(arg.items)) ? arg.items.filter(function (x) { return x && /^[\w-]{11}$/.test(x.id || ''); }) : [];
    QU.hold = !!(arg && arg.hold);
    quRow();
    // 끄는 중(≡·밀어 빼기)에 다시 그리면 잡고 있던 줄이 사라짐(폰: 음원 바꾸기가 대기열을 보내는 사이 끌기가 안 먹었음) → 끝날 때 그림
    if (QU.sheet && !QU.busy) quSheet();
  });
  // 대기열 다음 영상으로 (영상이 끝남·알림/잠금화면의 '다음'). 지금 영상과 같은 항목은 건너뜀
  function quAdvance(why) {
    if (role() !== 'player' || !onWatch() || CAP || G.inAd() || !S().enabled) return false;
    var cur = G.currentVideoId();
    while (QU.items.length && QU.items[0].id === cur) quSend('queuePop', { id: QU.items.shift().id });
    if (!QU.items.length) { quRow(); return false; }
    var n = QU.items.shift();
    QU.advancedAt = Date.now(); // 같은 'ended' 를 음악 재생 화면이 또 처리하지 않게 (독립 검토 반영)
    log('info', '다음에 재생(' + why + '): 대기열의 다음 영상으로 [' + n.id + '] ' + (n.title || '').slice(0, 40));
    quSend('queuePop', { id: n.id });
    navigateTo('/watch?v=' + n.id + (QU.music || MP.on ? '&glide_music=1' : ''));
    quRow();
    return true;
  }
  // 지금 영상이 끝나면 대기열 첫 영상으로. 반복 재생(빠른 배속이면 ended가 실제로 옴)·수면 타이머 '영상 끝나면'은 제외 — 독립 검토 반영
  document.addEventListener('ended', function (e) {
    if (!QU.items.length || LP.on || QU.hold || LM.el) return;
    var p = mainPlayer();
    if (!p || !p.contains(e.target)) return;
    quAdvance('영상 끝');
  }, true);
  // 알림·잠금화면·이어폰의 '다음' (앱은 대기열이 있을 때만 이것을 보냄). 넘길 수 없으면(저장 중 등) 아무것도 안 함
  G.onCommand('queueNext', function () { if (ssChapterGo('next')) return; quAdvance('다음 버튼'); }); // 스마트 듣기면 다음 챕터 먼저
  // 영상 화면: 버튼 줄 아래 '다음에 재생 N개' 줄
  function quRow() {
    var host = role() === 'player' && onWatch() ? document.querySelector(ABAR) : null;
    // 영상 화면을 벗어나면(작은 플레이어를 닫아 홈으로 옮김 등) 목록 창도 닫음 — 다음 영상 위에 남아 있었음 (독립 검토 반영)
    if (!host && QU.sheet) quSheetClose();
    if (!host || !QU.items.length || !S().enabled) { if (QU.row) { QU.row.remove(); QU.row = null; } return; }
    if (!QU.row || QU.row.previousElementSibling !== host) {
      if (QU.row) QU.row.remove();
      QU.row = G.el('button', { type: 'button', id: 'glide-queue' }, [G.el('i'), G.el('b'), G.el('span')]);
      QU.row.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); quSheet(); }, true);
      host.parentNode.insertBefore(QU.row, host.nextSibling);
    }
    QU.row.children[1].textContent = '다음에 재생 ' + QU.items.length + '개';
    QU.row.children[2].textContent = QU.items[0].title || '';
    QU.row.classList.toggle('d', quDark());
  }
  function quDark() {
    var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(document.body || document.documentElement).color);
    return !!m && (+m[1] + +m[2] + +m[3]) / 3 > 128;
  }
  // 구독 중인 채널의 '구독중' 버튼 (2026-12-02 같은 폰 비교): 유튜브 앱은 '🔔 구독중 ⌄' 를 누르면 알림·구독 취소를 고르는 아래 창,
  // 모바일 웹은 누르자마자 '구독을 취소하시겠습니까?' 확인 창 → 앱처럼 아래 창(새 영상 알림 켜기/끄기 · 구독 취소). 구독 취소는 원래 버튼(웹 확인 창 그대로)
  var SUBS = { el: null, scrim: null };
  function subSheetClose() {
    // 유튜브 앱처럼 아래로 내려가며 닫힘 (0.13초)
    var el = SUBS.el, sc = SUBS.scrim;
    SUBS.el = null; SUBS.scrim = null;
    if (el && el.animate) { try { el.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(110%)' }], { duration: 130, easing: 'cubic-bezier(.3,0,1,1)', fill: 'forwards' }); } catch (e) { /* ignore */ } }
    if (sc && sc.animate) { try { sc.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, fill: 'forwards' }); } catch (e) { /* ignore */ } }
    G.setTimeout.call(W, function () { if (el) el.remove(); if (sc) sc.remove(); lastGeom = ''; reportGeom(); }, 130);
  }
  function subChannel(btn) {
    var vm = role() === 'player' && onWatch() ? curChannel() : null;
    if (vm) return { id: vm.channelId, name: vm.author || '' };
    var m = /\/channel\/(UC[\w-]{22})/.exec(location.pathname);
    var id = m && m[1];
    // ytInitialData 는 처음 불러온 페이지 것이라 앱 안에서 다른 채널로 옮기면 틀림 → 그 데이터의 주소가 지금 주소와 같을 때만 (독립 검토)
    if (!id) { try { var md = W.ytInitialData || null, cm = md && md.metadata && md.metadata.channelMetadataRenderer; var vu = cm && (cm.vanityChannelUrl || '').replace(/^https?:\/\/[^/]+/, ''); if (cm && vu && decodeURIComponent(location.pathname).indexOf(decodeURIComponent(vu)) === 0) id = cm.externalId; } catch (e) { id = null; } }
    var nm = (document.querySelector('.page-header-view-model-wiz__page-header-title, yt-page-header-view-model h1, .ytPageHeaderViewModelTitle') || {}).textContent || '';
    return id ? { id: id, name: nm.trim() } : null;
  }
  // Glide 아래 창 (구독중 창과 같은 모양): rows = [{icon, label, sub, fn}]. 뒤로 가기·열린 창 목록은 SUBS 로 연결돼 있음
  function glSheet(title, rows) {
    subSheetClose();
    var els = rows.map(function (r) {
      var b = G.el('button', { type: 'button', 'class': 'sr' }, [G.el('i', { 'class': r.icon || 'no' }), G.el('span', {}, [G.el('b', { text: r.label }), r.sub ? G.el('small', { text: r.sub }) : null])]);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); subSheetClose(); r.fn(); });
      return b;
    });
    SUBS.el = G.el('div', { id: 'glide-subsheet', 'data-glide': 'sheet', role: 'dialog', 'aria-label': title }, [G.el('div', { 'class': 'qg' }), G.el('h3', { text: title })].concat(els));
    SUBS.el.classList.toggle('d', quDark());
    SUBS.scrim = G.el('div', { id: 'glide-qscrim', 'data-glide': 'sheet' });
    SUBS.scrim.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); subSheetClose(); });
    // 유튜브 전체화면(브라우저 전체화면)이면 그 요소 밖은 안 그려짐 → 그 안에 (전체화면 ⋯ 의 수면 타이머·대본)
    var host = document.fullscreenElement || document.body;
    host.appendChild(SUBS.scrim);
    host.appendChild(SUBS.el);
    lastGeom = ''; reportGeom();
  }
  // 창이 열린 채 전체화면이 바뀌면 창이 그려지지 않는 쪽에 남음 → 닫음
  document.addEventListener('fullscreenchange', function () { if (SUBS.el) subSheetClose(); });
  function subSheet(realBtn) {
    var ch = subChannel(realBtn);
    var on = !!ch && (S().notifyChannels || []).some(function (x) { return x && x.id === ch.id; });
    var rows = [];
    if (ch) rows.push({ icon: on ? 'bell-on' : 'bell', label: on ? '새 영상 알림 끄기' : '새 영상 알림 받기', sub: 'Glide가 2시간마다 확인해 알려 줘요', fn: function () {
      G.send('notifyToggle', { id: ch.id, name: ch.name });
    } });
    rows.push({ icon: 'unsub', label: '구독 취소', fn: function () { SUBS.pass = true; realBtn.click(); SUBS.pass = false; } });
    glSheet('알림', rows);
  }
  // 영상 ⋯ 메뉴의 Glide 항목 (2026-12-17 사용자: 빠른 메뉴 맨 위 '이 영상' 칸을 영상 ⋯ 메뉴로 — 쓰는 자리에서 바로)
  //  반복 재생 · 수면 타이머 · 대본 · 많이 본 구간. 음악 재생 화면·저장 중·저장 버튼이 숨겨 대신 연 메뉴(CMA)에는 안 넣음
  function vmIcon(k) {
    var d = {
      loop: "<path d='M17 2l3 3-3 3'/><path d='M4 11V9a4 4 0 0 1 4-4h12'/><path d='M7 22l-3-3 3-3'/><path d='M20 13v2a4 4 0 0 1-4 4H4'/>",
      sleep: "<circle cx='12' cy='13' r='8'/><path d='M12 9v4l2.5 2.5M10 2h4'/>",
      script: "<path d='M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z'/><path d='M14 2.5V8h5.5M8.5 13h7M8.5 17h5'/>",
      peak: "<path d='M3 17l6-6 4 4 8-8'/><path d='M14.5 7H21v6.5'/>",
      chk: "<path d='M5 12.5l4.5 4.5L19 7.5'/>"
    }[k] || '';
    return 'data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'>" + d + '</svg>');
  }
  var VM = { at: 0 };
  function vmLoopOn() { return LP.on && LP.vid === G.currentVideoId(mainPlayer()); }
  function vmSleepLabel() {
    var s = MP.sleep || {};
    if (s.mode === 'end') return '수면 타이머 · 영상 끝나면';
    if (s.mode === 'minutes' && s.until > Date.now()) return '수면 타이머 · ' + Math.ceil((s.until - Date.now()) / 60000) + '분 남음';
    return '수면 타이머';
  }
  document.addEventListener('click', function (e) {
    // 유튜브는 메뉴 칸을 다른 메뉴(목록 ⋮·댓글 ⋯)에 다시 씀 → 다른 버튼을 누르면 남은 Glide 항목을 지움
    var bb = e.target && e.target.closest && e.target.closest('button');
    if (bb && !bb.closest('.glide-vm')) [].forEach.call(document.querySelectorAll('.glide-vm'), function (x) { x.remove(); });
    if (!S().enabled || role() !== 'player' || !onWatch() || G.musicNow() || CAP || CMA.want || !e.target || !e.target.closest) return;
    var b = e.target.closest('button'), bar = b && b.closest(BAR_SEL), m = bar && moreSlot(bar);
    if (!m || !m.contains(b)) return;
    VM.at = Date.now();
    vmWait();
  }, true);
  function vmWait() {
    if (!VM.at || Date.now() - VM.at > 2500) return;
    var list = null, hosts = document.querySelectorAll('bottom-sheet-container yt-sheet-view-model, .ytSpecBottomSheetLayoutHost');
    for (var i = hosts.length - 1; i >= 0 && !list; i--) if (hosts[i].getBoundingClientRect().height > 40 && hosts[i].querySelector(QU_MI)) list = hosts[i];
    if (!list) { G.setTimeout.call(W, vmWait, 60); return; }
    VM.at = 0;
    [].forEach.call(list.querySelectorAll('.glide-vm'), function (x) { x.remove(); }); // 유튜브가 메뉴 칸을 다시 쓸 때 남은 것
    var tpl = [].filter.call(list.querySelectorAll(QU_MI), function (x) { return !/^glide-/.test(x.id || ''); })[0];
    if (!tpl) return;
    [['loop', vmLoopOn() ? '반복 재생 끄기' : '반복 재생', vmLoop], ['sleep', vmSleepLabel(), vmSleep], ['script', '대본', vmScript], ['peak', '많이 본 구간', function () { G.run('peak'); }]].forEach(function (it) {
      var c = tpl.cloneNode(true), leaf = null;
      c.removeAttribute('id'); c.classList.add('glide-vm');
      [].some.call(c.querySelectorAll('*'), function (x) { if (!x.children.length && (x.textContent || '').trim()) { leaf = x; return true; } return false; });
      if (!leaf) return;
      leaf.textContent = it[1];
      var ic = c.querySelector('c3-icon, yt-icon');
      if (ic) { while (ic.firstChild) ic.removeChild(ic.firstChild); ic.appendChild(G.el('i', { 'class': 'glide-vmi ' + it[0] })); }
      [].forEach.call(c.querySelectorAll('[aria-label]'), function (x) { x.setAttribute('aria-label', it[1]); });
      c.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        quCloseMenu();
        G.setTimeout.call(W, it[2], 160); // 메뉴가 닫힌 뒤 (아래 창이 겹치지 않게)
      }, true);
      tpl.parentNode.insertBefore(c, tpl);
    });
  }
  function vmLoop() {
    var on = !vmLoopOn();
    lpSet(on);
    hint(on ? '이 영상을 반복 재생해요' : '반복 재생 끔', 1800);
  }
  function vmSleep() {
    var s = MP.sleep || {}, pk = MP.sleepPick, live = s.mode === 'minutes' && s.until > Date.now();
    var left = live ? Math.ceil((s.until - Date.now()) / 60000) + '분 남음' : '';
    glSheet('수면 타이머', [[0, '끄기'], [15, '15분'], [30, '30분'], [45, '45분'], [60, '1시간'], [-1, '이 영상이 끝나면']].map(function (o) {
      var on = o[0] === 0 ? !live && s.mode !== 'end' : o[0] === -1 ? s.mode === 'end' : live && !!pk && pk.min === o[0] && Math.abs(s.until - pk.until) < 5000;
      return { icon: on ? 'chk' : 'nochk', label: o[1], sub: on && o[0] > 0 ? left : '', fn: function () {
        G.send('sleepSet', { min: o[0] });
        MP.sleep = o[0] === 0 ? { mode: 'off', until: 0 } : o[0] === -1 ? { mode: 'end', until: 0 } : { mode: 'minutes', until: Date.now() + o[0] * 60000 };
        MP.sleepPick = o[0] > 0 ? { min: o[0], until: MP.sleep.until } : null;
        hint(o[0] === 0 ? '수면 타이머 끔' : o[0] === -1 ? '이 영상이 끝나면 멈춰요' : o[1] + ' 뒤 멈춰요', 1800);
      } };
    }));
  }
  function vmScript() {
    var av = /Android (\d+)/.exec(navigator.userAgent), rows = [['copy', '대본 복사', '시간 표시 포함'], ['summary', '요약용으로 복사', '제목·주소 포함'], ['share', '다른 앱으로 보내기', '']];
    if (!av || +av[1] >= 10) rows.push(['file', '파일로 저장', '다운로드 폴더']); // 파일 저장은 안드로이드 10부터 (앱 MediaStore)
    glSheet('대본', rows.map(function (r) { return { label: r[1], sub: r[2], fn: function () { G.run('transcript', { mode: r[0] }); } }; }));
  }
  // 채널 화면 '구독중' 버튼 모양도 앱처럼 '🔔 구독중 ⌄' (글자 앞뒤 아이콘만 ::before/::after, 유튜브 글자는 그대로)
  function subLook() {
    var bs = document.querySelectorAll('yt-subscribe-button-view-model button');
    for (var i = 0; i < bs.length; i++) {
      var on = /^(구독중|Subscribed)$/i.test((bs[i].textContent || '').trim());
      if (on !== bs[i].hasAttribute('data-glide-subbed')) { if (on) bs[i].setAttribute('data-glide-subbed', ''); else bs[i].removeAttribute('data-glide-subbed'); }
    }
  }
  (function subLoop() { try { if (onYT() && S().enabled) subLook(); } catch (e) { /* ignore */ } G.setTimeout.call(W, subLoop, 700); })();
  W.addEventListener('click', function (e) {
    if (SUBS.pass || !S().enabled || !onYT()) return;
    var t = e.target, b = t && t.closest && t.closest('yt-subscribe-button-view-model button, .slim-subscribe-button button, ytm-subscribe-button-renderer button');
    if (!b) return;
    var txt = (b.textContent || '').trim();
    if (!/^(구독중|Subscribed)$/i.test(txt)) return; // 아직 구독 안 함 = 구독 버튼 그대로
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    subSheet(b);
  }, true);
  // 목록 창 (아래에서 올라옴)
  function quSheetClose() {
    if (QU.scrim) { QU.scrim.remove(); QU.scrim = null; }
    if (QU.sheet) { QU.sheet.remove(); QU.sheet = null; lastGeom = ''; reportGeom(); }
  }
  // 대기열 끌어서 순서 바꾸기: ≡ 손잡이를 잡고 위아래로. 놓으면 앱 대기열도 같은 순서로
  function quDrag(e, row, from, list) {
    var rows = [].slice.call(list.children), h = row.getBoundingClientRect().height || 64, y0 = e.touches[0].clientY, to = from;
    var ls = list.scrollTop;
    QU.dragged = false; QU.busy = true;
    row.classList.add('drag');
    rows.forEach(function (r) { if (r !== row) r.classList.add('mv'); });
    G.send('haptic', { kind: 'long' }); // 끌어 옮기기 시작: 안드로이드 목록 끌기와 같은 길게 누르기 진동
    var move = function (ev) {
      if (ev.cancelable) ev.preventDefault();
      var dy = ev.touches[0].clientY - y0 + (list.scrollTop - ls);
      if (Math.abs(dy) > 4) QU.dragged = true;
      row.style.transform = 'translateY(' + dy + 'px)';
      var t = Math.max(0, Math.min(rows.length - 1, from + Math.round(dy / h)));
      if (t !== to) { to = t; G.send('haptic', { kind: 'tick' }); }
      rows.forEach(function (r, j) { if (r === row) return; var sh = (from < to && j > from && j <= to) ? -h : (from > to && j < from && j >= to) ? h : 0; r.style.transform = sh ? 'translateY(' + sh + 'px)' : ''; });
    };
    var end = function () {
      document.removeEventListener('touchmove', move, true); document.removeEventListener('touchend', end, true); document.removeEventListener('touchcancel', end, true);
      G.setTimeout.call(W, function () { QU.dragged = false; }, 300);
      QU.busy = false;
      if (to !== from) {
        var x = QU.items.splice(from, 1)[0]; QU.items.splice(to, 0, x);
        quSend('queueSet', { items: QU.items.map(function (q) { return { id: q.id, title: q.title, ch: q.ch }; }) });
      }
      quSheet(); quRow();
    };
    document.addEventListener('touchmove', move, { capture: true, passive: false });
    document.addEventListener('touchend', end, true); document.addEventListener('touchcancel', end, true);
  }
  // 음악 '다음 곡' 창 (2026-12-12 사용자: "뮤직 다음곡 내부 ux도 개선") — 동영상 대기열 창을 그대로 써서 '지금 영상이 끝나면…'·16:9 썸네일·✕·
  // 바로 지워지는 빨간 '모두 지우기'였음 → 음악 앱처럼: 지금 재생 중 줄 · 셔플·반복 · 정사각 표지 · 오른쪽 ≡ 끌기 · 왼쪽으로 밀어 빼기(되돌리기) ·
  // 끝나면 무엇이 나오는지 한 줄. 다음 곡이 없어도 열림(예전엔 알림만)
  function quSheetMusic() {
    var fresh = !QU.sheet;
    if (QU.sheet) QU.sheet.remove();
    var v = mpVid(), cur = mpInfo(v), s = mpSession(), rep = mpRepeatMode();
    var art = function (id) { return G.el('img', { src: 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg', alt: '', loading: 'lazy' }); };
    var txt = function (t, a, ch) { return G.el('div', { 'class': 'qt' }, [koT(G.el('b'), t, a || ch), G.el('span', { text: a || ch || '' })]); };
    var list = G.el('div', { 'class': 'ql' });
    var vv = mpVideo(), playing = !!(vv && !vv.paused && !vv.ended);
    list.appendChild(G.el('div', { 'class': 'qs' }, ['지금 재생 중']));
    list.appendChild(G.el('div', { 'class': 'qr now' + (playing ? ' pl' : '') }, [art(v), txt(cur.title || v, cur.artist), G.el('i', { 'class': 'eq', 'aria-hidden': 'true' }, [G.el('u'), G.el('u'), G.el('u')])]));
    list.appendChild(G.el('div', { 'class': 'qs' }, [QU.items.length ? '다음 곡 · ' + QU.items.length + '곡' : '다음 곡']));
    var rows = G.el('div', { 'class': 'qrs' });
    QU.items.forEach(function (it, i) {
      var hd = G.el('div', { 'class': 'qd', 'aria-label': '끌어서 순서 바꾸기' }, [G.el('i')]);
      var row = G.el('div', { 'class': 'qr', role: 'button', 'aria-label': (it.title || '') + ' 재생 · 왼쪽으로 밀어 빼기' }, [art(it.id), txt(it.title || it.id, '', it.ch), hd]);
      var wrap = G.el('div', { 'class': 'qw' }, [G.el('em', { text: '빼기' }), row]);
      row.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (QU.dragged || QU.swiped || (e.target.closest && e.target.closest('.qd'))) return; QU.items.splice(i, 1); quSend('queuePlay', { id: it.id }); quSheetClose(); quRow(); });
      hd.addEventListener('touchstart', function (e) { e.stopPropagation(); quDrag(e, wrap, i, rows); }, { capture: true, passive: true });
      row.addEventListener('touchstart', function (e) { if (!(e.target.closest && e.target.closest('.qd'))) quSwipe(e, wrap, row, it); }, { passive: true });
      rows.appendChild(wrap);
    });
    if (!QU.items.length) rows.appendChild(G.el('p', { 'class': 'qe', text: '다음 곡이 없어요' }));
    list.appendChild(rows);
    // 끝나면 무엇이 나오는지 (반복·비슷한 곡 이어 듣기 규칙을 그대로 글로)
    var endTxt = rep === 'one' ? '한 곡 반복 중이에요' : mpRadioOn(s) ? '목록이 끝나면 비슷한 곡을 이어서 들려 드려요' : rep === 'all' && s && !s.single ? '목록이 끝나면 처음 곡부터 다시 들어요' : '목록이 끝나면 멈춰요';
    list.appendChild(G.el('p', { 'class': 'qn', text: endTxt }));
    var ib = function (icon, label, on, fn) {
      var b = G.el('button', { type: 'button', 'class': 'qi' + (on ? ' on' : ''), 'aria-label': label, 'aria-pressed': on ? 'true' : 'false' }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon(icon) + '")' })]);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); quSheet(); });
      return b;
    };
    var repB = ib('repeat', rep === 'one' ? '한 곡 반복' : rep === 'all' ? '전체 반복' : '반복 안 함', rep !== 'off', mpRepeat);
    if (rep === 'one') repB.appendChild(G.el('span', { 'class': 'one', text: '1' }));
    var close = G.el('button', { type: 'button', 'class': 'qz', 'aria-label': '닫기', text: '✕' });
    close.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); quSheetClose(); });
    var foot = null;
    if (QU.items.length) {
      var clear = G.el('button', { type: 'button', 'class': 'qc', text: '다음 곡 비우기' });
      clear.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var old = QU.items.slice(); QU.items = []; quSend('queueClear', {}); quSheet(); quRow();
        gmToast('다음 곡 ' + old.length + '곡을 비웠어요', function () { QU.items = old; quSend('queueSet', { items: old.map(function (q) { return { id: q.id, title: q.title, ch: q.ch }; }) }); if (QU.sheet) quSheet(); quRow(); });
      });
      foot = G.el('div', { 'class': 'qf' }, [clear]);
    }
    QU.sheet = G.el('div', { id: 'glide-qsheet', 'class': 'm', role: 'dialog', 'aria-label': '다음 곡', 'data-v': v }, [
      G.el('div', { 'class': 'qg' }),
      G.el('div', { 'class': 'qh' }, [G.el('h3', { text: '다음 곡' }), ib('shuffle', '셔플', !!(s && s.shuffle), mpShuffle), repB, close]),
      list, foot
    ]);
    if (!fresh) QU.sheet.style.animation = 'none';
    if (!QU.scrim) {
      QU.scrim = G.el('div', { id: 'glide-qscrim' });
      QU.scrim.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); quSheetClose(); });
      document.body.appendChild(QU.scrim);
    }
    document.body.appendChild(QU.sheet);
    lastGeom = ''; reportGeom();
  }
  // 줄을 왼쪽으로 밀어 빼기 (음악 앱처럼). 가로로 분명할 때만(세로는 목록 스크롤), 30% 또는 빠르게 → 빼고 5초 되돌리기
  function quSwipe(e, wrap, row, it) {
    var t0 = e.touches[0], x0 = t0.clientX, y0 = t0.clientY, at = Date.now(), lock = 0, dx = 0, w = wrap.getBoundingClientRect().width || 320;
    QU.swiped = false;
    var move = function (ev) {
      var t = ev.touches[0], mx = t.clientX - x0, my = t.clientY - y0;
      if (!lock) { if (Math.abs(mx) < 10 && Math.abs(my) < 10) return; lock = Math.abs(mx) > Math.abs(my) * 1.5 && mx < 0 ? 1 : -1; if (lock > 0) { QU.swiped = true; QU.busy = true; wrap.classList.add('sw'); } }
      if (lock < 0) return;
      if (ev.cancelable) ev.preventDefault();
      dx = Math.min(0, mx); row.style.transform = 'translateX(' + dx + 'px)';
    };
    var end = function () {
      document.removeEventListener('touchmove', move, true); document.removeEventListener('touchend', end, true); document.removeEventListener('touchcancel', end, true);
      if (lock <= 0) return;
      G.setTimeout.call(W, function () { QU.swiped = false; QU.busy = false; }, 200);
      var fast = -dx / Math.max(1, Date.now() - at) > 0.6 && dx < -40;
      row.style.transition = 'transform .18s cubic-bezier(.2,0,0,1)';
      if (dx > -w * 0.3 && !fast) { row.style.transform = ''; G.setTimeout.call(W, function () { wrap.classList.remove('sw'); row.style.transition = ''; }, 190); return; }
      row.style.transform = 'translateX(-105%)';
      G.setTimeout.call(W, function () {
        var i = QU.items.indexOf(it); if (i < 0) return;
        QU.items.splice(i, 1); quSend('queueRemove', { id: it.id }); quSheet(); quRow();
        gmToast('다음 곡에서 뺐어요', function () { var j = Math.min(i, QU.items.length); QU.items.splice(j, 0, it); quSend('queueSet', { items: QU.items.map(function (q) { return { id: q.id, title: q.title, ch: q.ch }; }) }); if (QU.sheet) quSheet(); quRow(); });
      }, 180);
    };
    document.addEventListener('touchmove', move, { capture: true, passive: false });
    document.addEventListener('touchend', end, true); document.addEventListener('touchcancel', end, true);
  }
  function quSheet() {
    if (QU.music && MP.on && role() === 'player') { quSheetMusic(); return; }
    var fresh = !QU.sheet;
    if (QU.sheet) QU.sheet.remove();
    if (!QU.items.length) { quSheetClose(); return; }
    var list = G.el('div', { 'class': 'ql' });
    QU.items.forEach(function (it, i) {
      var x = G.el('button', { type: 'button', 'class': 'qx', 'aria-label': (it.title || '') + ' 빼기', text: '✕' });
      x.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); QU.items.splice(i, 1); quSend('queueRemove', { id: it.id }); quRow(); quSheet(); });
      var hd = G.el('div', { 'class': 'qd', 'aria-label': '끌어서 순서 바꾸기' }, [G.el('i')]);
      var row = G.el('div', { 'class': 'qr', role: 'button' }, [
        hd,
        G.el('img', { src: 'https://i.ytimg.com/vi/' + it.id + '/mqdefault.jpg', alt: '', loading: 'lazy' }),
        G.el('div', { 'class': 'qt' }, [QU.music ? koT(G.el('b'), it.title || it.id, it.ch) : G.el('b', { text: it.title || it.id }), G.el('span', { text: it.ch || '' })]),
        x
      ]);
      row.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (QU.dragged || (e.target.closest && e.target.closest('.qd'))) return; QU.items.splice(i, 1); quSend('queuePlay', { id: it.id }); quSheetClose(); quRow(); });
      hd.addEventListener('touchstart', function (e) { e.stopPropagation(); quDrag(e, row, i, list); }, { capture: true, passive: true });
      list.appendChild(row);
    });
    var clear = G.el('button', { type: 'button', 'class': 'qc', text: '모두 지우기' });
    clear.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); QU.items = []; quSend('queueClear', {}); quSheetClose(); quRow(); });
    var close = G.el('button', { type: 'button', 'class': 'qz', 'aria-label': '닫기', text: '✕' });
    close.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); quSheetClose(); });
    QU.sheet = G.el('div', { id: 'glide-qsheet', role: 'dialog', 'aria-label': '다음에 재생' }, [
      G.el('div', { 'class': 'qg' }),
      G.el('div', { 'class': 'qh' }, [G.el('h3', { text: '다음에 재생' }), G.el('span', { text: QU.items.length + '개 · 지금 영상이 끝나면 차례로 재생해요' }), close]),
      list,
      G.el('div', { 'class': 'qf' }, [clear])
    ]);
    QU.sheet.classList.toggle('d', quDark());
    if (!fresh) QU.sheet.style.animation = 'none';
    if (!QU.scrim) {
      QU.scrim = G.el('div', { id: 'glide-qscrim' });
      QU.scrim.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); quSheetClose(); });
      document.body.appendChild(QU.scrim);
    }
    document.body.appendChild(QU.sheet);
    lastGeom = ''; reportGeom();
  }

  // ===========================================================================
  // 추천 탭 (1.8, 둘러보기 웹뷰): 아래 메뉴 '추천'. 유튜브 홈 알고리즘 대신
  //   내가 고른 주제·키워드 + 많이 본 영상과 비슷한 영상(자동) + 구글 트렌드(앱이 받아 줌) + 가끔 '새 주제'(N개 중 1개)
  // 영상은 유튜브 검색(innertube search)·관련 영상(next)을 페이지 안에서 직접 받음. 쿠키 없이 요청해 유튜브 검색 기록에 남지 않음.
  // 주제·기록은 폰 안에만 (앱 설정 recTopics… / 앱 Store recHistory). 유튜브 시청 기록·추천 학습과 별개
  // ===========================================================================
  var REC = { el: null, list: null, chips: null, status: null, more: null, editor: null, open: false, loading: false, items: [], seen: {}, histIds: {}, hist: [], srcs: [],
    filter: '', cacheAt: 0, cacheKey: '', dataCb: null, override: null, homeY: 0, path: '', rounds: 0, moreBusy: false, moreIdx: 0 };
  var REC_NEW_DEFAULT = ['우주 과학 다큐', '세계사 이야기', '자연 다큐멘터리', '건축 이야기', '세계 여행 브이로그', '요리 레시피', '클래식 음악 해설', '미술 작품 해설', '심리학 강의', '경제 기초 강의', '최신 기술 리뷰', '동물 다큐', '철학 강의', '역사 미스터리', '등산 캠핑', '재즈 라이브', '인문학 강연', '바다 생물 다큐', '고대 문명', '과학 실험'];
  var SP_MONTH = 'EgQIBBAB', SP_WEEK = 'EgQIAxAB', SP_ANY = 'EgIQAQ%3D%3D'; // 검색 필터: 이번 달·이번 주 업로드 + 동영상만 / 기간 없이 동영상만
  var REC_TOPIC_LOAD = 8; // 한 번에 검색하는 주제 수. 더 고르면 새로고침마다 돌아가며 (예전에는 앞 8개만 쓰고 9~20번째 주제는 끝내 안 나왔음)
  var SPARK = "M12 2.5l2.3 6.6 6.7 2.4-6.7 2.4L12 20.5l-2.3-6.6L3 11.5l6.7-2.4z";
  var SPARK_O = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.7' stroke-linejoin='round'%3E%3Cpath d='" + SPARK + "'/%3E%3C/svg%3E";
  // 돋보기(설정 창 검색칸)·조절 막대(추천 설정 칩) 아이콘
  var SEARCH_I = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round'%3E%3Ccircle cx='10.5' cy='10.5' r='6.5'/%3E%3Cpath d='M15.5 15.5 21 21'/%3E%3C/svg%3E";
  var TUNE_I = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round'%3E%3Cpath d='M4 7h9M17 7h3M4 17h3M11 17h9'/%3E%3Ccircle cx='15' cy='7' r='2.2'/%3E%3Ccircle cx='9' cy='17' r='2.2'/%3E%3C/svg%3E";
  var SPARK_F = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='" + SPARK + "'/%3E%3C/svg%3E";
  var REC_STOP = {};
  ['ep', 'the', 'and', 'for', 'official', 'mv', 'full', 'live', 'shorts', 'vlog', '영상', '공식', '오늘', '이번', '진짜', '정말', '모음', '하는', '있는', '없는', '합니다', '입니다', '그리고', '에서', '으로',
    '라이브', '풀버전', '최신', '방송', '브이로그', '하이라이트', '완벽', '정리', '이유', '방법', '뉴스', '속보', '단독', '반응', '시즌', '편', '회', '화'].forEach(function (w) { REC_STOP[w] = 1; });

  function recSt() { var s = S(); return REC.override ? Object.assign({}, s, REC.override) : s; }
  function recOn() { return role() === 'browse' && onYT() && !!S().enabled && S().recTab !== false; }
  G.onSettings(function () { REC.override = null; G.setTimeout.call(W, recTick, 0); });
  function recTokens(s) { return (String(s || '').toLowerCase().match(/[가-힣a-z0-9]{2,}/g) || []).filter(function (w) { return !REC_STOP[w] && !/^\d+$/.test(w); }); }
  function recText(t) {
    if (!t) return '';
    if (typeof t === 'string') return t;
    if (t.simpleText) return t.simpleText;
    if (t.runs) return t.runs.map(function (r) { return r.text || ''; }).join('');
    return typeof t.content === 'string' ? t.content : '';
  }
  function recUrl(u) { return u && u.indexOf('//') === 0 ? 'https:' + u : (u || ''); }

  // ---- 유튜브에서 받기 ----
  function yti(ep, body) {
    var c = W.ytcfg;
    if (!c || !c.get) return Promise.reject(new Error('ytcfg 없음'));
    return fetch('/youtubei/v1/' + ep + '?prettyPrint=false', {
      method: 'POST', credentials: 'omit', glideOwn: 1,
      headers: { 'content-type': 'application/json', 'x-youtube-client-name': String(c.get('INNERTUBE_CONTEXT_CLIENT_NAME') || 2), 'x-youtube-client-version': String(c.get('INNERTUBE_CLIENT_VERSION') || '') },
      body: JSON.stringify(Object.assign({ context: c.get('INNERTUBE_CONTEXT') }, body))
    }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  function recItem(v) {
    var nav = v.navigationEndpoint || {};
    var url = (nav.commandMetadata && nav.commandMetadata.webCommandMetadata && nav.commandMetadata.webCommandMetadata.url) || '';
    if (nav.reelWatchEndpoint || url.indexOf('/shorts/') === 0) return null; // 쇼츠 제외
    var len = recText(v.lengthText);
    var secs = len ? len.split(':').reduce(function (a, n) { return a * 60 + (+n || 0); }, 0) : 0;
    if (len && secs <= 60) return null; // 1분 이하
    var th = (v.thumbnail && v.thumbnail.thumbnails) || [];
    var big = null;
    for (var i = 0; i < th.length; i++) if (th[i].width >= 480 && th[i].width / Math.max(1, th[i].height) > 1.6) big = th[i];
    var cht = v.channelThumbnail && (v.channelThumbnail.channelThumbnailWithLinkRenderer || v.channelThumbnail);
    var av = cht && cht.thumbnail && cht.thumbnail.thumbnails && cht.thumbnail.thumbnails[0];
    // 채널 ID·핸들 (채널 차단 목록과 맞춰 보려고: 목록에는 @핸들 · UC… · 이름이 섞여 있음)
    var by = v.shortBylineText || v.longBylineText || v.ownerText, run = by && by.runs && by.runs[0], be = run && run.navigationEndpoint && run.navigationEndpoint.browseEndpoint;
    var handle = be && /^\/@[^/?#]+/.exec(be.canonicalBaseUrl || '');
    var views = recText(v.shortViewCountText || v.viewCountText), age = recText(v.publishedTimeText);
    return {
      id: v.videoId, title: recText(v.headline || v.title), ch: recText(by),
      chId: be && /^UC/.test(be.browseId || '') ? be.browseId : '', handle: handle ? decodeURIComponentSafe(handle[0].slice(1)) : '',
      len: len, secs: secs, views: views, age: age, v: gmViews(views), a: gmAge(age), live: recLiveN(views),
      thumb: big ? recUrl(big.url) : 'https://i.ytimg.com/vi/' + v.videoId + '/hqdefault.jpg', avatar: av ? recUrl(av.url) : '',
      raw: v // 새 홈이 유튜브 홈 목록에 그대로 넣음
    };
  }
  // 라이브 '217명 시청 중' · '1.2천명 시청 중' → 지금 보는 사람 수 (라이브가 아니면 -1)
  function recLiveN(t) {
    var m = /([\d.,]+)\s*(천|만)?\s*명\s*시청\s*중|([\d.,]+)\s*(K|M)?\s*watching/i.exec(String(t || '')); if (!m) return -1;
    return Math.round(parseFloat((m[1] || m[3]).replace(/,/g, '')) * ({ '천': 1e3, '만': 1e4, K: 1e3, M: 1e6 }[(m[2] || m[4] || '').toUpperCase()] || 1));
  }
  function decodeURIComponentSafe(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }

  // ---- 거르기 (1.0.1, 사용자: "조회수 1900·1500인데 원본을 무단 복제한 영상이 뜬다") ----
  // 조회수 기준은 올린 날짜에 맞춤: 갓 올린 정상 영상은 조회수가 적은 게 당연해서 고정 1만은 새 영상을 다 지움.
  //   보통 = 하루 200회 꼴(최소 1천 · 최대 5천), 강하게 = 3배(최소 3천 · 최대 1만 5천). 실측: 하루 300회·최대 1만은 작은 클래식 해설 채널 같은 정상 영상까지 많이 뺐음, 끄기 = 안 거름. 조회수 표시가 없으면(라이브 등) 그대로
  function recMinViews(ageSec, q) {
    if (q === 'off') return 0;
    var days = ageSec >= 0 ? ageSec / 86400 : 365, k = q === 'strong' ? 3 : 1;
    return Math.min(5000 * k, Math.max(1000 * k, Math.round(200 * k * days)));
  }
  // 걸러야 하는 이유 (없으면 '') — 'low': 조회수가 날짜에 비해 너무 적음 · 'farm': 일본어 이름 채널이 한국어 제목 영상 (실측: 복제·자동 생성 채널)
  function recJunk(x, q) {
    if (q === 'off') return '';
    if (x.v >= 0 && x.v < recMinViews(x.a, q)) return 'low';
    // 라이브는 보는 사람 수로 (실측: 시청자 몇백 명짜리 24시간 '재방송' 라이브가 주제 검색에 섞임)
    if (x.live >= 0 && x.live < (q === 'strong' ? 1000 : 300)) return 'low';
    if (/[぀-ヿ]/.test(x.ch || '') && /[가-힣]/.test(x.title || '') && !/[぀-ヿ]/.test(x.title || '')) return 'farm';
    return '';
  }
  // 같은 영상을 여러 채널이 올린 것 묶기: 괄호·해시태그·이모지·기호·띄어쓰기를 빼고 앞 20글자
  function recTitleKey(t) {
    var s = String(t || '').toLowerCase().replace(/\[[^\]]*\]|【[^】]*】|\([^)]*\)|#[^\s#]+/g, ' ').replace(/[^가-힣a-z0-9]+/g, '');
    return s.length >= 8 ? s.slice(0, 20) : '';
  }
  // 둘 중 원본일 가능성이 큰 쪽: 조회수 많은 쪽, 같으면 먼저 올린 쪽
  function recBetter(a, b) { var va = a.v < 0 ? 0 : a.v, vb = b.v < 0 ? 0 : b.v; return va !== vb ? va > vb : (a.a >= 0 ? a.a : 0) >= (b.a >= 0 ? b.a : 0); }
  function recWalk(json) {
    var out = [], cont = null;
    (function walk(o, d) {
      if (!o || typeof o !== 'object' || d > 20) return;
      if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) walk(o[i], d + 1); return; }
      for (var k in o) {
        var v = o[k];
        if ((k === 'videoWithContextRenderer' || k === 'videoRenderer' || k === 'compactVideoRenderer') && v && v.videoId) { var it = recItem(v); if (it && it.title) out.push(it); continue; }
        if (k === 'continuationCommand' && v && v.token && !cont) cont = v.token;
        walk(v, d + 1);
      }
    })(json, 0);
    return { items: out, cont: cont };
  }
  function recItems(json) {
    var w = recWalk(json), out = w.items, cont = w.cont;
    // 조회수가 날짜에 비해 너무 적은 영상 · 복제 채널 영상은 뺌 (recJunk). 뺀 것은 '거른 영상 보기'에서 확인할 수 있게 모아 둠
    var q = recSt().recQuality || 'normal', good = [];
    out.forEach(function (x, i) {
      x.rank = i; x.rankN = out.length;
      var why = recJunk(x, q);
      if (why) recHide(x, why === 'low' ? '조회수가 적음' : '복제 의심 채널'); else good.push(x);
    });
    return { items: good, cont: cont };
  }
  // 거른 영상 기록 (설정 창의 '거른 영상 보기', 최근 200개)
  function recHide(x, why) {
    REC.hidden = REC.hidden || [];
    if (REC.hidden.some(function (h) { return h.id === x.id; })) return;
    REC.hidden.push(Object.assign({}, x, { why: why }));
    if (REC.hidden.length > 200) REC.hidden.shift();
  }
  function recSearch(q, sp, tag) {
    return yti('search', { query: q, params: sp }).then(function (j) { var r = recItems(j); return { tag: tag, items: r.items, cont: r.cont }; })
      .catch(function (e) { log('warn', '추천 탭: 검색 실패 [' + q + '] ' + e.message); return { tag: tag, items: [], cont: null }; });
  }
  // 내 주제: 이번 달 영상 + 기간 제한 없는 검색을 번갈아 섞음 (1.0.1). 이번 달만 찾으면 오래된 인기 원본은 빠지고 그걸 최근에 퍼 온 복제가 들어왔음
  //   (실측 '우주 과학 다큐': 이번 달만 → 조회수 4회·463회 영상, 기간 없음 → EBS·히스토리 등 원본). 더 불러오기는 두 검색을 번갈아 (cont · cont2)
  function recTopicSearch(t) {
    var tag = { kind: 'topic', label: t };
    return Promise.all([recSearch(t, SP_MONTH, tag), recSearch(t, SP_ANY, tag)]).then(function (r) {
      var a = r[0].items, b = r[1].items, out = [], have = {};
      for (var i = 0; i < Math.max(a.length, b.length); i++) [a[i], b[i]].forEach(function (x) { if (x && !have[x.id]) { have[x.id] = 1; x.rank = out.length; out.push(x); } });
      out.forEach(function (x) { x.rankN = out.length; });
      return { tag: tag, items: out, cont: r[0].cont, cont2: r[1].cont };
    });
  }
  function recRelated(id, tag) {
    return yti('next', { videoId: id }).then(function (j) { return { tag: tag, items: recItems(j).items.filter(function (x) { return x.id !== id; }), cont: null }; })
      .catch(function (e) { log('warn', '추천 탭: 관련 영상 실패 ' + e.message); return { tag: tag, items: [], cont: null }; });
  }
  // 앱에 트렌드·많이 본 영상 기록 요청 (예전 앱은 답이 없음 → 6초 뒤 빈 값)
  function recAskData() {
    return new Promise(function (res) {
      var done = false;
      (REC.dataCb = REC.dataCb || []).push(function (d) { if (!done) { done = true; res(d || {}); } }); // 추천 탭·새 홈이 같이 물을 수 있어 여럿
      G.send('recData', {});
      G.setTimeout.call(W, function () { if (!done) { done = true; res({}); } }, 6000);
    });
  }
  G.onCommand('recData', function (arg) { var cbs = REC.dataCb || []; REC.dataCb = null; cbs.forEach(function (cb) { cb(arg); }); });

  // ---- 고르기·섞기 ----
  // 차단 목록(관심 없음 영상 · 채널 @핸들/UC…/이름 · 키워드) · 보기 싫은 주제. 예전에는 채널 이름만 봐서 ⋮ 메뉴로 막은 채널(@핸들)이 추천 탭에는 그대로 나왔음
  function recBlockReason(it, tag) {
    var s = recSt(), ch = (it.ch || '').toLowerCase(), t = (it.title || '').toLowerCase(), i;
    if ((s.hiddenVideos || []).indexOf(it.id) >= 0) return '관심 없음';
    var bc = s.blockChannels || [], bk = s.blockKeywords || [];
    for (i = 0; i < bc.length; i++) {
      var c = String(bc[i] || '').trim(), cl = c.toLowerCase();
      if (!c) continue;
      if ((it.chId && c === it.chId) || (it.handle && cl === it.handle.toLowerCase()) || ch === cl || ch === cl.replace(/^@/, '')) return '차단한 채널';
    }
    for (i = 0; i < bk.length; i++) { var k = String(bk[i] || '').trim().toLowerCase(); if (k && (t.indexOf(k) >= 0 || ch.indexOf(k) >= 0)) return '키워드 ' + k; }
    // 보기 싫은 주제: 내가 고른 주제로 찾은 영상은 빼지 않음 (직접 찾은 것과 같음 — 예: '부동산 시장 해설'을 고르고 부동산 묶음을 켠 경우)
    if (tag && tag.kind === 'topic') return '';
    var tw = recTopicWords(s.hideTopics), tc = t + ' ' + ch;
    for (i = 0; i < tw.length; i++) if (recTopicHit(tc, tw[i])) return '주제 ' + tw[i].name;
    return '';
  }
  function recTopicHit(t, x) {
    for (var i = 0; i < x.ex.length; i++) if (x.ex[i] && t.indexOf(x.ex[i]) !== -1) return false;
    var at = t.indexOf(x.w);
    while (at !== -1) { if (!x.lb || at === 0 || !/[가-힣a-z0-9]/.test(t[at - 1])) return true; at = t.indexOf(x.w, at + 1); }
    return false;
  }
  function recBlocked(it, tag) { var why = recBlockReason(it, tag || it.tag); if (why) recHide(it, why); return !!why; }
  var REC_TW = { key: '', list: [] };
  function recTopicWords(ids) {
    var key = JSON.stringify(ids || []) + (G.filters().version || '');
    if (REC_TW.key === key) return REC_TW.list;
    var on = {}, out = [];
    (ids || []).forEach(function (id) { on[id] = 1; });
    (G.filters().topicPacks || []).forEach(function (p) {
      if (!p || !on[p.id]) return;
      var ex = (p.except || []).map(function (x) { return String(x || '').toLowerCase(); });
      (p.words || []).forEach(function (w) { w = String(w || '').trim().toLowerCase(); var lb = w[0] === '^'; if (lb) w = w.slice(1); if (w) out.push({ w: w, lb: lb, ex: ex, name: p.name }); });
    });
    REC_TW = { key: key, list: out };
    return out;
  }
  // 추천 점수 (추천순): 유튜브 검색 순위 · 제목이 주제와 맞는 정도 · 날짜에 비한 조회수 · 새 영상 (2026-11-25 사용자: "추천순대로 안 나온다" — 예전에는 점수 없이 받은 순서였음)
  function recScore(it, tag) {
    tag = tag || it.tag;
    var r = it.rankN ? 1 - it.rank / Math.max(10, it.rankN) : 0.5;
    var sc = 2 * r;
    if (tag && (tag.kind === 'topic' || tag.kind === 'trend' || tag.kind === 'new')) {
      var tw = recTokens(tag.label), tl = (it.title || '').toLowerCase();
      if (tw.length) sc += 1.5 * tw.filter(function (w) { return tl.indexOf(w) >= 0; }).length / tw.length;
    }
    if (it.v >= 0) {
      var days = it.a >= 0 ? Math.max(1, it.a / 86400) : 365;
      sc += 1.5 * Math.max(0, Math.min(1, (Math.log(it.v / days + 1) / Math.LN10 - 2) / 3)); // 하루 100회 → 0 · 10만 회 → 1.5
    } else sc += 0.5;
    if (it.a >= 0) sc += it.a < 7 * 86400 ? 0.4 : it.a < 31 * 86400 ? 0.2 : 0;
    return sc;
  }
  // 이미 점수(sc)가 매겨진 것 정렬 (분류 보기·더 불러온 묶음). 위에 보이던 것은 다시 섞지 않음
  function recBySc(items) { return items.map(function (it, i) { return { it: it, i: i }; }).sort(function (a, b) { return (b.it.sc || 0) - (a.it.sc || 0) || a.i - b.i; }).map(function (o) { return o.it; }); }
  function recByScore(items, tag) { return items.map(function (it, i) { return { it: it, s: recScore(it, tag), i: i }; }).sort(function (a, b) { return b.s - a.s || a.i - b.i; }).map(function (o) { return o.it; }); }
  // 한 채널이 몰리지 않게: 같은 채널이 이미 2개 나왔으면 뒤로 미룸
  function recSpread(items) {
    var n = {}, out = [], later = [];
    items.forEach(function (it) { var k = (it.chId || it.ch || '').toLowerCase(); if (k && (n[k] || 0) >= 2) later.push(it); else { n[k] = (n[k] || 0) + 1; out.push(it); } });
    return out.concat(later);
  }
  // 같은 제목(여러 채널이 올린 같은 영상)은 원본일 가능성이 큰 하나만: have = 이미 화면에 있는 것 (그것은 그대로 둠)
  // (실측: 같은 채널의 시리즈 '… | 정승제'·'… | 이지영'은 다른 영상이라 같은 채널끼리는 묶지 않음 — 퍼 온 것은 다른 채널이 올림)
  function recChKey(it) { return (it.chId || it.handle || it.ch || '').toLowerCase(); }
  function recDedupe(srcs, have) {
    var best = {}, lose = {};
    (have || []).forEach(function (it) { var k = recTitleKey(it.title); if (k && !best[k]) best[k] = { it: it, fixed: true }; });
    srcs.forEach(function (s) {
      s.items.forEach(function (it) {
        var k = recTitleKey(it.title), b = k && best[k];
        if (!k || lose[it.id]) return;
        if (!b) { best[k] = { it: it }; return; }
        if (b.it.id === it.id || recChKey(b.it) === recChKey(it)) return;
        if (!b.fixed && recBetter(it, b.it)) { lose[b.it.id] = 1; recHide(b.it, '같은 영상 (다른 채널)'); best[k] = { it: it }; }
        else { lose[it.id] = 1; recHide(it, '같은 영상 (다른 채널)'); }
      });
    });
    srcs.forEach(function (s) { s.items = s.items.filter(function (it) { return !lose[it.id]; }); });
  }

  // 자주 본 주제: 많이 본 영상 제목에서 두 번 넘게 나온 낱말
  function recAutoWords(hist) {
    var n = {};
    hist.slice(0, 40).forEach(function (h) { var seen = {}; recTokens(h.title).forEach(function (w) { if (!seen[w]) { seen[w] = 1; n[w] = (n[w] || 0) + 1; } }); });
    return Object.keys(n).filter(function (w) { return n[w] >= 2; }).sort(function (a, b) { return n[b] - n[a]; }).slice(0, 8);
  }
  // 트렌드는 내 주제·본 영상과 겹치는 것 먼저, 합쳐 3개
  function recPickTrends(trends, topics, hist) {
    var mine = {};
    topics.concat(hist.slice(0, 30).map(function (h) { return h.title; })).forEach(function (s) { recTokens(s).forEach(function (w) { mine[w] = 1; }); });
    var qs = trends.map(function (t) { return t && (t.q || t); }).filter(function (q) { return typeof q === 'string' && q; });
    var hit = qs.filter(function (q) { return recTokens(q).some(function (w) { return mine[w]; }); }).slice(0, 2);
    return hit.concat(qs.filter(function (q) { return hit.indexOf(q) < 0; }).slice(0, 3 - hit.length));
  }
  // 새 주제: 내 주제와 겹치지 않는 것 중 날마다·새로고침마다 돌아가며 2개
  function recPickNew(topics, n) {
    var a = G.filters().android || {};
    var list = (a.recNewTopics && a.recNewTopics.length ? a.recNewTopics : REC_NEW_DEFAULT).filter(function (q) {
      var tw = recTokens(q);
      return !topics.some(function (t) { return recTokens(t).some(function (w) { return tw.indexOf(w) >= 0; }); });
    });
    if (!list.length) return [];
    var start = (Math.floor(Date.now() / 864e5) * 3 + REC.rounds * 3) % list.length;
    var out = [];
    for (var i = 0; i < (n || 2) && i < list.length; i++) out.push(list[(start + i) % list.length]);
    return out;
  }
  // 받은 출처 정리: 같은 영상 묶기 → 출처마다 추천 점수 순 → 한 채널 몰림 풀기 (have = 이미 화면에 있는 것)
  function recPrepare(srcs, have) {
    recDedupe(srcs, have);
    srcs.forEach(function (s) { s.items = recSpread(recByScore(s.items, s.tag)); s.items.forEach(function (it) { it.sc = recScore(it, s.tag); }); });
  }
  var REC_LIM = { topic: 10, like: 5, trend: 3, 'new': 6 };
  function recCompose(srcs, every) {
    var seen = REC.seen, main = [], fresh = [];
    var qs = srcs.map(function (s) { return { s: s, i: 0, n: 0 }; });
    function take(q) {
      while (q.i < q.s.items.length) {
        var it = q.s.items[q.i++];
        if (seen[it.id] || REC.histIds[it.id] || recBlocked(it, q.s.tag)) continue;
        seen[it.id] = 1; q.n++;
        return Object.assign({ tag: q.s.tag }, it);
      }
      return null;
    }
    function round(list, out) {
      var moved = true;
      while (moved) { moved = false; list.forEach(function (q) { if (q.n >= REC_LIM[q.s.tag.kind]) return; var it = take(q); if (it) { out.push(it); moved = true; } }); }
    }
    round(qs.filter(function (q) { return q.s.tag.kind !== 'new'; }), main);
    round(qs.filter(function (q) { return q.s.tag.kind === 'new'; }), fresh);
    return recMix(main, fresh, every);
  }
  // 새 주제를 every개 중 1개 꼴로 끼워 넣음 (끄기면 안 넣음)
  function recMix(main, fresh, every) {
    var out = [], k = 0;
    main.forEach(function (it) { out.push(it); if (every > 1 && out.length % every === every - 1 && k < fresh.length) out.push(fresh[k++]); });
    return main.length ? out : fresh;
  }
  // 출처별로 하나씩 돌아가며 (한 주제만 몰려 나오지 않게)
  function recRR(items) {
    var by = {}, keys = [], out = [], more = true;
    items.forEach(function (it) { var k = it.tag.kind + '|' + it.tag.label; if (!by[k]) { by[k] = []; keys.push(k); } by[k].push(it); });
    for (var i = 0; more; i++) { more = false; keys.forEach(function (k) { if (by[k][i]) { out.push(by[k][i]); more = true; } }); }
    return out;
  }

  // 화면 상태: 보기(전체·내 주제·비슷한 영상·트렌드·새 주제)와 그 안의 세부(주제 이름 등)
  //   REC.srcs: 출처별 첫 쪽(가로 줄에 씀) / REC.all: 받은 영상 전부(분류 보기) / REC.items: '맞춤 추천'·'더 많은 추천' 섞은 순서
  REC.view = 'all'; REC.sub = ''; REC.all = [];
  var REC_VIEWS = [['all', '전체'], ['topic', '내 주제'], ['like', '비슷한 영상'], ['trend', '트렌드'], ['new', '새 주제']];
  var REC_SORTS = [['rec', '추천순'], ['new', '최신순'], ['view', '조회수순']];
  function recAddAll(srcs) {
    var have = {};
    REC.all.forEach(function (it) { have[it.id] = 1; });
    srcs.forEach(function (s) {
      s.items.forEach(function (it) {
        if (have[it.id] || REC.histIds[it.id] || recBlocked(it, s.tag)) return;
        have[it.id] = 1;
        REC.all.push(Object.assign({ tag: s.tag }, it));
      });
    });
  }
  function recLoad(force) {
    if (REC.loading) { if (force) REC.again = true; return; } // 고르는 중에 주제를 바꿈 → 끝나면 다시
    var st = recSt();
    var key = JSON.stringify([st.recTopics, st.recAuto, st.recTrends, st.recNewEvery, st.recQuality, st.hideTopics, st.blockChannels, st.blockKeywords]);
    if (!force && REC.items.length && REC.cacheKey === key && Date.now() - REC.cacheAt < 30 * 60e3) { recRender(); return; }
    REC.loading = true; REC.rounds++; REC.hidden = [];
    recRender();
    var allTopics = st.recTopics || [], every = +st.recNewEvery || 0, topics = allTopics.slice();
    if (topics.length > REC_TOPIC_LOAD) { var off = ((REC.rounds - 1) * REC_TOPIC_LOAD) % topics.length; topics = topics.slice(off).concat(topics.slice(0, off)).slice(0, REC_TOPIC_LOAD); }
    recAskData().then(function (data) {
      var hist = Array.isArray(data.history) ? data.history : [];
      REC.hist = hist; REC.histIds = {};
      hist.forEach(function (h) { if (h && h.id) REC.histIds[h.id] = 1; });
      (Array.isArray(data.seenIds) ? data.seenIds : []).forEach(function (id) { if (id) REC.histIds[id] = 1; });
      REC.trendWords = (Array.isArray(data.trends) ? data.trends : []).map(function (t) { return t && (t.q || t); }).filter(function (q) { return typeof q === 'string' && q; })
        .map(function (q) { return q.replace(/&(amp|quot|#39|apos|lt|gt);/g, function (m, e) { return { amp: '&', quot: '"', '#39': "'", apos: "'", lt: '<', gt: '>' }[e]; }); }).slice(0, 12);
      var jobs = topics.map(recTopicSearch);
      if (st.recAuto !== false) hist.filter(function (h) { return h && h.id && Date.now() - (h.at || 0) < 21 * 864e5; }).slice(0, 4)
        .forEach(function (h) { jobs.push(recRelated(h.id, { kind: 'like', label: '본 영상과 비슷', from: h.title })); });
      if (st.recTrends !== false) recPickTrends(REC.trendWords, allTopics, hist).forEach(function (q) { jobs.push(recSearch(q, SP_WEEK, { kind: 'trend', label: q })); });
      // 새 주제 줄 수는 섞는 비율대로 (10개 중 1 → 1줄, 5개 중 1 → 2줄, 3개 중 1 → 3줄)
      if (every > 1) recPickNew(allTopics, every <= 3 ? 3 : every <= 5 ? 2 : 1).forEach(function (q) { jobs.push(recSearch(q, SP_MONTH, { kind: 'new', label: q })); });
      return Promise.all(jobs);
    }).then(function (srcs) {
      REC.loading = false;
      if (REC.again) { REC.again = false; recLoad(true); return; }
      REC.seen = {}; REC.srcs = srcs; REC.all = [];
      recPrepare(srcs, null);
      recAddAll(srcs);
      REC.items = recCompose(srcs, every);
      REC.cacheAt = Date.now(); REC.cacheKey = key;
      log('info', '추천 탭: ' + REC.all.length + '개 (주제 ' + topics.length + '/' + allTopics.length + ', 출처 ' + srcs.length + ', 거름 ' + (REC.hidden || []).length + ')');
      recRender();
      G.send('refreshDone', {});
    }).catch(function (e) {
      REC.loading = false;
      if (REC.again) { REC.again = false; recLoad(true); return; }
      REC.failed = true; recRender(); REC.failed = false;
      log('warn', '추천 탭: 불러오기 실패 ' + e.message);
      G.send('refreshDone', {});
    });
  }
  // 아래로 내리면 더: 지금 보기에 맞는 출처(다음 쪽이 있는 검색) 3개씩 돌아가며
  function recLoadMore() {
    if (REC.moreBusy || REC.loading) return;
    var cands = REC.srcs.filter(function (s) { return (s.cont || s.cont2) && (REC.view === 'all' || (s.tag.kind === REC.view && (!REC.sub || s.tag.label === REC.sub))); });
    if (!cands.length) { if (REC.more) REC.more.textContent = REC.all.length ? '여기까지예요 · 아래로 당기면 새로 골라요' : ''; return; }
    REC.moreBusy = true;
    if (REC.more) REC.more.textContent = '더 불러오는 중…';
    var every = +recSt().recNewEvery || 0, pick = [], i;
    if (REC.view === 'all') {
      // 전체 보기: 평소 출처 2개 + 새 주제 1개 → 더 불러와도 새 주제가 같은 비율로 섞임
      var main = cands.filter(function (s) { return s.tag.kind !== 'new'; }), nw = cands.filter(function (s) { return s.tag.kind === 'new'; });
      for (i = 0; i < Math.min(2, main.length); i++) pick.push(main[(REC.moreIdx + i) % main.length]);
      if (every > 1 && nw.length) pick.push(nw[REC.moreIdx % nw.length]);
      REC.moreIdx += Math.max(1, Math.min(2, main.length));
    }
    if (!pick.length) {
      for (i = 0; i < Math.min(3, cands.length); i++) pick.push(cands[(REC.moreIdx + i) % cands.length]);
      REC.moreIdx += pick.length;
    }
    var view0 = REC.view, list0 = REC.moreList;
    Promise.all(pick.map(function (s) {
      // 내 주제는 이번 달 검색(cont)과 기간 없는 검색(cont2)을 번갈아
      var two = !!(s.cont && s.cont2), use2 = two ? !!s.alt : !s.cont;
      if (two) s.alt = !s.alt;
      return yti('search', { continuation: use2 ? s.cont2 : s.cont }).then(function (j) { var r = recItems(j); return { tag: s.tag, items: r.items, cont: r.cont, src: s, use2: use2 }; })
        .catch(function () { return { tag: s.tag, items: [], cont: null, src: s, use2: use2 }; });
    })).then(function (rs) {
      rs.forEach(function (r) { if (r.use2) r.src.cont2 = r.cont; else r.src.cont = r.cont; });
      var before = REC.all.length;
      REC.all.forEach(function (it) { REC.seen[it.id] = 1; }); // 이미 화면에 있는 영상은 다시 안 넣음
      recPrepare(rs, REC.all);
      recAddAll(rs);
      var add = recCompose(rs, every);
      REC.items = REC.items.concat(add);
      REC.moreBusy = false;
      // 지금 보기의 목록 끝에 붙임
      var list = REC.moreList;
      // 최신순·조회수순이면 새로 받은 것까지 다시 정렬해 그림 (뒤에 붙이면 순서가 틀어짐). 보던 자리는 그대로
      if (list && list === list0 && REC.view === view0 && (REC.sort || 'rec') !== 'rec') { var keepY = REC.el.scrollTop; recRender(); REC.el.scrollTop = keepY; }
      else if (list && list === list0 && REC.view === view0) (REC.view === 'all' ? add : recSpread(recBySc(REC.all.slice(before).filter(recInView)))).forEach(function (it) { list.appendChild(recBig(it, REC.view === 'all')); });
      if (REC.more) REC.more.textContent = '';
    });
  }

  // ---- 화면 ----
  function recCss() {
    if (document.getElementById('glide-rec-style')) return;
    // 색은 Glide가 정한 변수로 (유튜브 색 변수는 이 페이지에서 비어 있어 예전에는 어두운 테마 색이 늘 쓰였음 → 밝은 테마에서 '추천' 탭이 흰 바탕에 흰 글자)
    var C = 'var(--gr-chip)', T1 = 'var(--gr-t1)', T2 = 'var(--gr-t2)';
    var BG = 'var(--gr-bg)', RAISED = 'var(--gr-raised)', BLUE = 'var(--gr-blue)';
    var F = 'Roboto,"Noto Sans KR",sans-serif';
    var st = G.el('style', { id: 'glide-rec-style', 'data-glide': 'rec' });
    st.textContent =
      // 테마별 색 (html.glide-rec-dark: 페이지 글자색이 밝으면 어두운 테마. recTheme가 붙임)
      ':root{--gr-t1:#0f0f0f;--gr-t2:#606060;--gr-bg:#fff;--gr-raised:#fff;--gr-chip:rgba(0,0,0,.06);--gr-blue:#065fd4;--gr-green:#2e7d32;--gr-red:#cc0000;--gr-yellow:#a86f00;--gr-shadow:rgba(0,0,0,.18)}' +
      'html.glide-rec-dark{--gr-t1:#f1f1f1;--gr-t2:#aaa;--gr-bg:#0f0f0f;--gr-raised:#212121;--gr-chip:rgba(255,255,255,.1);--gr-blue:#3ea6ff;--gr-green:#6cc36c;--gr-red:#ff6b62;--gr-yellow:#e8b000;--gr-shadow:rgba(0,0,0,.45)}' +
      // 아래 메뉴 '추천' 칸: 글자·아이콘 색은 유튜브 아래 메뉴를 그대로 따름
      '#glide-rec-tab{flex:1 1 0;min-width:0;display:flex;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent;color:inherit}' +
      '#glide-rec-tab .pivot-bar-item-tab{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;width:100%;height:100%}' +
      '#glide-rec-tab i{display:block;width:24px;height:24px;background-color:currentColor;-webkit-mask:url("' + SPARK_O + '") center/24px 24px no-repeat}' +
      'html.glide-rec-open #glide-rec-tab i{-webkit-mask-image:url("' + SPARK_F + '")}' +
      // 로그인하면 홈·구독 피드 위에 유튜브 칩 줄(고정, z 3)이 있어 추천 화면의 분류 칩을 덮음 (폰에서 확인) → 열려 있는 동안 숨김. 자리는 그대로(닫을 때 피드가 안 밀리게)
      'html.glide-rec-open ytm-feed-filter-chip-bar-renderer{visibility:hidden!important}' +
      'html.glide-rec-open ytm-pivot-bar-item-renderer [aria-selected=true] c3-icon[icon-state-filled]{display:none!important}' +
      'html.glide-rec-open ytm-pivot-bar-item-renderer [aria-selected=true] c3-icon[icon-state-outline]{display:inline-flex!important}' +
      // 추천 화면
      '#glide-rec{position:fixed;left:0;right:0;z-index:2;overflow-y:auto;overscroll-behavior:contain;background:' + BG + ';color:' + T1 + ';font-family:' + F + '}' +
      '#glide-rec[hidden]{display:none}#glide-rec button,#glide-rec-editor button{white-space:nowrap}#glide-rec,#glide-rec-editor,#glide-music,#glide-mp{word-break:keep-all;overflow-wrap:anywhere}' + // 한글을 낱말 단위로 줄바꿈 ('골라 보세/요'처럼 꺾였음, 폴드2 실기)
      '.gr-top{position:sticky;top:0;z-index:2;background:' + BG + '}' +
      '.gr-chips{display:flex;gap:8px;overflow-x:auto;padding:10px 12px;scrollbar-width:none}.gr-chips::-webkit-scrollbar,.gr-shelf::-webkit-scrollbar{display:none}' +
      '.gr-chip{all:unset;flex:none;padding:8px 12px;border-radius:8px;background:' + C + ';color:' + T1 + ';font:500 14px/1.2 ' + F + ';white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
      '.gr-chip[aria-pressed=true]{background:' + T1 + ';color:' + BG + '}' +
      '.gr-chip.icon{display:flex;align-items:center;justify-content:center;width:40px;padding:0;align-self:stretch}.gr-chip.icon i{width:20px;height:20px;background-color:currentColor;-webkit-mask:url("' + TUNE_I + '") center/20px 20px no-repeat}' +
      // 1.1.0: 분류 칩 + 오른쪽 끝 정렬 단추 한 줄 (정렬·세부 칩 줄을 없앰 — 사용자: 단추 밑에 또 단추 줄 싫음) · 분류 안 세부(주제 이름)는 고른 칩 ▾ → 창
      '.gr-bar{display:flex;align-items:center}.gr-bar .gr-chips{position:relative;flex:1;min-width:0}' +
      '.gr-chip.gr-sortb{position:relative;display:flex;align-items:center;gap:6px;margin-right:6px;padding:8px 10px 8px 6px;background:' + BG + '}' +
      '.gr-sortb::before{content:"";position:absolute;right:100%;top:0;bottom:0;width:36px;background:linear-gradient(to right,transparent,' + BG + ' 80%);pointer-events:none}' +
      '.gr-sortb i,.gr-dd i{flex:none;border:4.5px solid transparent;border-top:5px solid currentColor;border-bottom:0}' +
      '.gr-chip.gr-dd{display:flex;align-items:center;gap:6px}.gr-dd span{max-width:140px;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-rec-menu button[aria-checked]{display:flex;align-items:center;justify-content:space-between}#glide-rec-menu button[aria-checked=true]{font-weight:700}#glide-rec-menu button[aria-checked=true]::after{content:"✓";color:var(--gr-blue);font-weight:700}' +
      // 영역 머리
      '.gr-sec{padding:6px 0 10px}' +
      '.gr-sh{display:flex;align-items:flex-end;gap:12px;padding:14px 12px 10px}' +
      '.gr-sh div{flex:1;min-width:0}.gr-sh h2{margin:0;font:700 18px/1.3 ' + F + ';color:' + T1 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.gr-sh p{margin:2px 0 0;font:400 12px/1.4 ' + F + ';color:' + T2 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.gr-sh button{all:unset;flex:none;padding:6px 10px;border-radius:16px;font:500 13px/1 ' + F + ';color:' + BLUE + ';cursor:pointer}' +
      '.gr-sh button.add{background:rgba(62,166,255,.14)}' +
      '.gr-line{height:1px;margin:6px 0 0;background:rgba(128,128,128,.16)}' +
      // 가로 줄 (작은 카드)
      '.gr-shelf{display:flex;gap:10px;overflow-x:auto;padding:0 12px;scroll-padding:0 12px;scroll-snap-type:x proximity;scrollbar-width:none}' +
      '.gr-small{flex:none;width:68%;max-width:300px;scroll-snap-align:start;text-decoration:none;color:inherit}' +
      '.gr-small .gr-thumb{border-radius:12px}' +
      '.gr-small .gr-t{margin-top:8px;font:400 14px/1.35 ' + F + '}' +
      // 큰 카드 (유튜브 앱 홈처럼 가장자리까지, 둥근 모서리 12 · 제목 보통 굵기 — 유튜브 목록 다듬기와 같은 값)
      '.gr-big{display:block;text-decoration:none;color:inherit;margin:0 0 14px}' +
      // 넓은 화면(펼친 폴드 등 600 이상): 큰 카드를 유튜브 앱 넓은 홈처럼 여러 칸 격자로 (2026-12-18 폴드5 펼침: 썸네일 하나가 화면을 다 덮었음)
      '@media (min-width:600px){.gr-sec:has(>.gr-big),.gr-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));column-gap:16px;padding-left:12px;padding-right:12px}.gr-sec>:not(.gr-big){grid-column:1/-1}.gr-sec:has(>.gr-big)>.gr-sh{padding-left:0;padding-right:0}.gr-sec>.gr-big .gr-info,.gr-grid>.gr-big .gr-info{padding-left:0;padding-right:0}}' +
      '.gr-thumb{position:relative;width:100%;aspect-ratio:16/9;border-radius:12px;background:rgba(128,128,128,.2);overflow:hidden}' +
      '.gr-thumb img{width:100%;height:100%;object-fit:cover;display:block}' +
      '.gr-len{position:absolute;right:8px;bottom:8px;padding:1px 6px;border-radius:6px;background:rgba(0,0,0,.8);color:#fff;font:500 12px/1.5 ' + F + '}' +
      '.gr-info{display:flex;gap:12px;padding:14px 12px 0}' +
      '.gr-av{width:36px;height:36px;border-radius:50%;flex:none;object-fit:cover;background:rgba(128,128,128,.25)}' +
      '.gr-text{min-width:0;flex:1}' +
      '.gr-t{font:400 16px/19px ' + F + ';color:' + T1 + ';word-break:keep-all;overflow-wrap:break-word;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
      '.gr-m{margin-top:3px;font:400 12px/1.45 ' + F + ';color:' + T2 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gr-m span+span{margin-left:8px}' +
      '.gr-vw::before{content:"";display:inline-block;width:9px;height:10px;margin:calc((1lh - 10px) / 2) 2px 0 0;vertical-align:top;background-color:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 10 12%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%271.3%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M1.7 1.5 8.7 6l-7 4.5z%27/%3E%3C/svg%3E") center/9px 10px no-repeat}' +
      '.gr-why{margin-top:3px;font:500 12px/1.4 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.gr-why.topic{color:' + BLUE + '}.gr-why.like{color:var(--gr-green)}.gr-why.trend{color:var(--gr-red)}.gr-why.new{color:var(--gr-yellow)}' +
      // 트렌드 검색어
      '.gr-words{display:flex;gap:6px;padding:0 12px 12px;overflow-x:auto;scrollbar-width:none}.gr-words::-webkit-scrollbar{display:none}' +
      '.gr-word{all:unset;flex:none;white-space:nowrap;padding:5px 10px;border-radius:14px;background:rgba(255,78,69,.12);color:var(--gr-red);font:500 13px/1.3 ' + F + ';cursor:pointer}' +
      // 안내 카드·상태
      '.gr-tip{display:flex;align-items:center;gap:10px;margin:2px 12px 4px;padding:10px 10px 10px 14px;border-radius:12px;background:' + C + ';font:500 14px/1.4 ' + F + '}' +
      '.gr-tip i{flex:none;width:20px;height:20px;background-color:' + BLUE + ';-webkit-mask:url("' + SPARK_F + '") center/18px 18px no-repeat}.gr-tip span{flex:1;min-width:0}' +
      '.gr-tip button{all:unset;flex:none;padding:8px 12px;border-radius:16px;background:' + T1 + ';color:' + BG + ';font:600 13px/1 ' + F + ';cursor:pointer}' +
      '.gr-card{margin:8px 12px 4px;padding:16px;border-radius:14px;background:' + C + '}' +
      '.gr-card b{display:block;font:600 15px/1.4 ' + F + '}.gr-card span{display:block;margin-top:4px;font:400 13px/1.5 ' + F + ';color:' + T2 + '}' +
      '.gr-card button{all:unset;margin-top:12px;padding:9px 14px;border-radius:18px;background:' + T1 + ';color:' + BG + ';font:500 14px/1 ' + F + ';cursor:pointer}' +
      '.gr-skel{margin:0 0 16px}.gr-skel .gr-thumb{animation:grp 1.2s ease-in-out infinite}.gr-skel i{display:block;height:12px;margin:12px 12px 0 60px;border-radius:6px;background:rgba(128,128,128,.2)}' +
      '@keyframes grp{50%{opacity:.5}}' +
      '.gr-more{padding:20px;text-align:center;color:' + T2 + ';font:400 13px/1.5 ' + F + '}' +
      // 설정 창 (아래에서 올라옴, 상용 앱 설정 화면처럼): 머리 · 묶음(굵은 제목 + 목록, 묶음 사이 회색 띠) · 아래 고정 저장 버튼
      '#glide-rec-editor{position:fixed;left:0;right:0;bottom:0;z-index:5;max-height:90%;display:flex;flex-direction:column;border-radius:20px 20px 0 0;background:' + RAISED + ';color:' + T1 + ';' +
      'box-shadow:0 -6px 24px var(--gr-shadow);font:400 14px/1.5 ' + F + ';animation:grup .24s cubic-bezier(.2,0,0,1)}' +
      '#glide-rec-scrim{position:fixed;inset:0;z-index:4;background:rgba(0,0,0,.45);animation:grfade .2s ease-out}' +
      '@keyframes grup{from{transform:translateY(100%)}}@keyframes grfade{from{opacity:0}}' +
      '#glide-rec-editor .grab{width:36px;height:4px;margin:8px auto 0;border-radius:2px;background:rgba(128,128,128,.45)}' +
      '#glide-rec-editor .eh{display:flex;align-items:center;padding:6px 6px 2px 20px}#glide-rec-editor .eh h3{flex:1;margin:0;font:700 20px/1.3 ' + F + '}' +
      '#glide-rec-editor .x{all:unset;width:44px;height:44px;border-radius:22px;text-align:center;font:400 20px/44px ' + F + ';color:' + T2 + ';cursor:pointer}' +
      '#glide-rec-editor .eb{flex:1;overflow-y:auto;overscroll-behavior:contain}' +
      '#glide-rec-editor .sec{padding:14px 20px 8px}#glide-rec-editor .sec+.sec{border-top:8px solid var(--gr-chip)}' +
      '#glide-rec-editor .st{display:flex;align-items:baseline;gap:8px;margin:0 0 10px}#glide-rec-editor .st h4{flex:1;margin:0;font:700 16px/1.3 ' + F + '}' +
      '#glide-rec-editor .st span{font:500 13px/1 ' + F + ';color:' + T2 + '}#glide-rec-editor .st span.warn{color:var(--gr-red)}' +
      // 검색칸
      '#glide-rec-editor .search{display:flex;align-items:center;gap:8px;height:44px;padding:0 6px 0 14px;border-radius:22px;background:var(--gr-chip)}' +
      '#glide-rec-editor .search i{flex:none;width:18px;height:18px;background-color:currentColor;opacity:.55;-webkit-mask:url("' + SEARCH_I + '") center/18px 18px no-repeat}' +
      '#glide-rec-editor .search input{all:unset;flex:1;min-width:0;font:400 15px/1.3 ' + F + ';color:inherit}#glide-rec-editor .search input::-webkit-search-cancel-button{display:none}' +
      '#glide-rec-editor .search input::placeholder{color:' + T2 + '}' +
      '#glide-rec-editor .clr{all:unset;width:32px;height:32px;border-radius:16px;text-align:center;font:400 14px/32px ' + F + ';color:' + T2 + ';cursor:pointer}#glide-rec-editor .clr[hidden]{display:none}' +
      // 고른 주제: 진한 알약, 누르면 빠짐
      '#glide-rec-editor .picked{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 2px}' +
      '#glide-rec-editor .pk{all:unset;display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 10px 0 14px;border-radius:16px;background:' + T1 + ';color:' + RAISED + ';font:500 14px/1 ' + F + ';cursor:pointer}' +
      '#glide-rec-editor .pk::after{content:"✕";font-size:11px;opacity:.7}' +
      '#glide-rec-editor .hint{margin:2px 0;color:' + T2 + ';font:400 13px/1.5 ' + F + '}' +
      // 분류 탭 (밑줄) + 주제 칩 (✓로 켜고 끔)
      '#glide-rec-editor .tabs{display:flex;gap:2px;margin:14px -20px 0;padding:0 14px;overflow-x:auto;scrollbar-width:none;box-shadow:inset 0 -1px 0 rgba(128,128,128,.2)}#glide-rec-editor .tabs::-webkit-scrollbar{display:none}#glide-rec-editor .tabs[hidden]{display:none}' +
      '#glide-rec-editor .tabs button{all:unset;flex:none;padding:10px 8px 9px;font:500 14px/1.2 ' + F + ';color:' + T2 + ';border-bottom:2px solid transparent;cursor:pointer;white-space:nowrap}' +
      '#glide-rec-editor .tabs button[aria-selected=true]{color:' + T1 + ';border-bottom-color:' + T1 + ';font-weight:700}' +
      '#glide-rec-editor .grid{display:flex;flex-wrap:wrap;gap:8px;padding:14px 0 6px;min-height:84px;align-content:flex-start}' +
      '#glide-rec-editor .opt{all:unset;display:inline-flex;align-items:center;gap:5px;height:36px;padding:0 14px;border-radius:18px;box-shadow:inset 0 0 0 1px rgba(128,128,128,.35);font:500 14px/1 ' + F + ';cursor:pointer;-webkit-tap-highlight-color:transparent}' +
      '#glide-rec-editor .opt[aria-pressed=true]{box-shadow:none;background:' + T1 + ';color:' + RAISED + '}#glide-rec-editor .opt[aria-pressed=true]::before{content:"✓";font-weight:700}' +
      '#glide-rec-editor .opt.addq{box-shadow:inset 0 0 0 1px ' + BLUE + ';color:' + BLUE + '}' +
      // 목록 줄 (제목·설명 + 스위치/버튼)
      '#glide-rec-editor .li{display:flex;align-items:center;gap:16px;min-height:52px;padding:8px 0}#glide-rec-editor .li+.li{box-shadow:inset 0 1px 0 rgba(128,128,128,.14)}' +
      '#glide-rec-editor .li>div{flex:1;min-width:0}#glide-rec-editor .li b{display:block;font:500 15px/1.4 ' + F + '}#glide-rec-editor .li span{display:block;margin-top:1px;font:400 13px/1.45 ' + F + ';color:' + T2 + '}' +
      '#glide-rec-editor .li.col{display:block}' +
      '#glide-rec-editor .li input[type=checkbox]{appearance:none;-webkit-appearance:none;flex:none;width:46px;height:28px;margin:0;border-radius:14px;background:rgba(128,128,128,.4);position:relative;cursor:pointer;transition:background .15s}' +
      '#glide-rec-editor .li input[type=checkbox]::before{content:"";position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s}' +
      '#glide-rec-editor .li input[type=checkbox]:checked{background:' + BLUE + '}#glide-rec-editor .li input[type=checkbox]:checked::before{transform:translateX(18px)}' +
      // 섞는 정도: 한 덩어리 선택 막대
      '#glide-rec-editor .seg{display:flex;margin:10px 0 4px;padding:3px;border-radius:12px;background:var(--gr-chip)}' +
      '#glide-rec-editor .seg button{all:unset;flex:1;padding:8px 2px;border-radius:9px;text-align:center;font:500 14px/1.2 ' + F + ';color:' + T2 + ';cursor:pointer}' +
      '#glide-rec-editor .seg button[aria-pressed=true]{background:' + RAISED + ';color:' + T1 + ';font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.18)}' +
      '#glide-rec-editor .danger{all:unset;flex:none;padding:8px 14px;border-radius:18px;color:var(--gr-red);font:500 14px/1 ' + F + ';cursor:pointer}#glide-rec-editor .danger.on{background:rgba(255,78,69,.12)}' +
      '#glide-rec-editor .note{margin:0;padding:6px 20px 18px;color:' + T2 + ';font:400 12px/1.5 ' + F + '}' +
      '#glide-rec-editor .ef{padding:10px 16px 14px;box-shadow:0 -1px 0 rgba(128,128,128,.16)}' +
      '#glide-rec-editor .save{all:unset;display:block;box-sizing:border-box;width:100%;height:48px;border-radius:24px;background:' + T1 + ';color:' + RAISED + ';font:600 16px/48px ' + F + ';text-align:center;cursor:pointer}' +
      '#glide-rec-editor .save:active,#glide-rec-editor .opt:active,#glide-rec-editor .pk:active{opacity:.7}' +
      // 카드 ⋮ 메뉴 (1.0.1): 유튜브 앱처럼 제목 오른쪽 · 누르는 칸 40dp
      'button.gr-more{all:unset;flex:none;width:32px;height:40px;margin:-8px -8px 0 -4px;display:flex;align-items:flex-start;justify-content:center;padding-top:8px;box-sizing:border-box;color:' + T1 + ';cursor:pointer;-webkit-tap-highlight-color:transparent}' +
      'button.gr-more::before{content:"";width:4px;height:18px;background:radial-gradient(circle,currentColor 1.6px,transparent 1.9px) 0 0/4px 6px repeat-y}' +
      '.gr-small .gr-row{display:flex;align-items:flex-start;gap:4px}.gr-small .gr-row>div{flex:1;min-width:0}.gr-small button.gr-more{margin-top:0}' +
      '#glide-rec-menu{position:fixed;left:8px;right:8px;bottom:8px;z-index:6;max-height:70vh;overflow-y:auto;padding:8px 0;border-radius:16px;background:' + RAISED + ';color:' + T1 + ';box-shadow:0 6px 24px var(--gr-shadow);font:400 15px/1.4 ' + F + ';animation:grup .2s cubic-bezier(.2,0,0,1)}' +
      '#glide-rec-menu .mt{padding:8px 20px 10px;color:' + T2 + ';font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-rec-menu button{all:unset;display:block;box-sizing:border-box;width:100%;min-height:48px;padding:13px 20px;cursor:pointer}#glide-rec-menu button:active{background:var(--gr-chip)}' +
      '#glide-rec-editor .opt.off[aria-pressed=true]{background:var(--gr-red);color:#fff}#glide-rec-editor .opt.off[aria-pressed=true]::before{content:"⊘"}' +
      '#glide-rec-editor .link{all:unset;display:flex;align-items:center;gap:8px;width:100%;min-height:48px;cursor:pointer;color:' + BLUE + ';font:500 14px/1.4 ' + F + '}' +
      '.gr-why.hid{color:var(--gr-red)}' +
      '#glide-rec-editor .tg{margin-top:10px;font:600 13px/1.3 ' + F + ';color:' + T2 + '}';
    (document.head || document.documentElement).appendChild(st);
  }
  function recEnsureTab() {
    var tab = document.getElementById('glide-rec-tab');
    if (!recOn()) { if (tab) tab.parentNode.removeChild(tab); if (REC.open) recClose(); return; }
    var bar = document.querySelector('ytm-pivot-bar-renderer');
    if (!bar) return;
    var items = bar.querySelectorAll('ytm-pivot-bar-item-renderer');
    if (!items.length) return;
    // 홈 · 구독 · 추천 · (음악) · 내 페이지: 음악 탭이 있으면 그 앞, 없으면 마지막 칸(내 페이지) 바로 앞
    var music = document.getElementById('glide-music-tab');
    var last = music && music.parentNode === bar ? music : items[items.length - 1];
    if (tab && tab.parentNode === bar && tab.nextElementSibling === last) return;
    recCss();
    if (!tab) {
      tab = G.el('div', { id: 'glide-rec-tab', role: 'tab', 'aria-label': '추천' }, [G.el('div', { 'class': 'pivot-bar-item-tab' }, [G.el('i'), G.el('div', { 'class': 'pivot-bar-item-title', text: '추천' })])]);
      tab.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (REC.open) recTop(); else recOpen(); }, true);
    }
    bar.insertBefore(tab, last);
  }
  function recBuildDom() {
    if (REC.el && REC.el.isConnected) return;
    recCss();
    REC.top = G.el('div', { 'class': 'gr-top' });
    REC.body = G.el('div', {});
    REC.more = G.el('div', { 'class': 'gr-more' });
    REC.el = G.el('div', { id: 'glide-rec', hidden: '' }, [REC.top, REC.body, REC.more]);
    document.body.appendChild(REC.el);
    REC.el.addEventListener('scroll', function () {
      if (REC.el.scrollTop + REC.el.clientHeight > REC.el.scrollHeight - 900) recLoadMore();
      reportPull();
    }, { passive: true });
  }
  function recPlace() {
    if (!REC.el) return;
    var tb = gmBars(true);
    REC.el.style.top = tb[0] + 'px'; REC.el.style.bottom = tb[1] + 'px';
  }
  G.onCommand('openRec', function () { if (role() !== 'browse') return; try { if (GM && GM.open) gmClose(); if (!REC.open) recOpen(); } catch (e) { /* ignore */ } });
  function recOpen() {
    if (!recOn()) return;
    if (GM && GM.open) gmClose();
    recBuildDom();
    REC.open = true; REC.path = location.pathname + location.search;
    // 뒤의 홈 목록은 맨 위로 (앱의 당겨서 새로고침은 웹 화면이 맨 위일 때만 됨). 닫으면 원래 위치로
    REC.homeY = W.scrollY || 0;
    if (REC.homeY) W.scrollTo(0, 0);
    document.documentElement.classList.add('glide-rec-open');
    recPlace();
    REC.el.hidden = false;
    lastGeom = ''; reportGeom(); lastPull = null; reportPull();
    log('info', '추천 탭 열기');
    // 설정 창을 먼저 띄우지 않고 바로 영상 목록 (사용자 요청). 주제가 없어도 본 영상과 비슷한·트렌드·새 주제로 채우고, 설정은 위의 ⚙로
    recTheme();
    recLoad(false);
    // 목록을 다시 받지 않았으면(30분 안) 닫기 전 위치로
    if (REC.keepTop && !REC.loading && Date.now() - (REC.keepAt || 0) < 30 * 60e3) {
      var kt = REC.keepTop;
      W.requestAnimationFrame(function () { if (REC.open && REC.el) REC.el.scrollTop = kt; });
    }
  }
  function recClose() {
    if (!REC.open) return;
    REC.open = false;
    recEditorClose(); recMenuClose();
    // 다시 열 때 보던 자리로 (유튜브 앱처럼 탭마다 위치 유지, 2026-11-20 사용자 요청)
    if (REC.el) { REC.keepTop = REC.el.scrollTop; REC.keepAt = Date.now(); }
    if (REC.el) REC.el.hidden = true;
    document.documentElement.classList.remove('glide-rec-open');
    if (REC.homeY && location.pathname + location.search === REC.path) W.scrollTo(0, REC.homeY);
    lastGeom = ''; reportGeom(); lastPull = null; reportPull();
  }
  function recTop() { if (REC.el) REC.el.scrollTo({ top: 0, behavior: 'smooth' }); }
  function recClear(el) { while (el && el.firstChild) el.removeChild(el.firstChild); }
  function recBtn(cls, text, onClick, attrs) {
    var b = G.el('button', Object.assign({ type: 'button', 'class': cls, text: text }, attrs || {}));
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); onClick(); });
    return b;
  }
  function recWhy(it) {
    var k = it.tag.kind;
    return k === 'topic' ? '내 주제 · ' + it.tag.label : k === 'like' ? '본 영상과 비슷' : k === 'trend' ? '트렌드 · ' + it.tag.label : '새 주제 · ' + it.tag.label;
  }
  function recThumb(it) { return G.el('div', { 'class': 'gr-thumb' }, [G.el('img', { src: it.thumb, alt: '', loading: 'lazy', decoding: 'async' }), it.len ? G.el('span', { 'class': 'gr-len', text: it.len }) : null]); }
  // 채널  ▷12만  5일 전 (유튜브 앱 목록과 같은 모양, 위 '목록 정보 줄')
  function recMeta(parts) {
    return G.el('div', { 'class': 'gr-m' }, parts.filter(Boolean).map(function (p) { var v = gvText(p); return G.el('span', v ? { 'class': 'gr-vw', text: v } : { text: p }); }));
  }
  // 큰 카드: 유튜브 앱 홈처럼 썸네일 · 채널 사진 · 제목 · 채널·조회수·날짜 (섞인 목록이면 왜 골랐는지 한 줄)
  function recBig(it, why) {
    var text = G.el('div', { 'class': 'gr-text' }, [
      G.el('div', { 'class': 'gr-t', text: it.title }),
      recMeta([it.ch, it.views, it.age]),
      it.why ? G.el('div', { 'class': 'gr-why hid', text: '거른 이유: ' + it.why }) : why ? G.el('div', { 'class': 'gr-why ' + it.tag.kind, text: recWhy(it) }) : null
    ]);
    var info = G.el('div', { 'class': 'gr-info' }, [it.avatar ? G.el('img', { 'class': 'gr-av', src: it.avatar, alt: '', loading: 'lazy' }) : G.el('div', { 'class': 'gr-av' }), text, it.why ? null : recMoreBtn(it)]);
    // 누르면 둘러보기 웹뷰의 링크 가로채기(위 '웹뷰 2개')가 영상 칸에서 엶
    return G.el('a', { 'class': 'gr-big', href: '/watch?v=' + it.id, 'data-sc': it.sc ? it.sc.toFixed(2) : '' }, [recThumb(it), info]);
  }
  // 작은 카드: 가로 줄 안
  function recSmall(it) {
    return G.el('a', { 'class': 'gr-small', href: '/watch?v=' + it.id }, [recThumb(it), G.el('div', { 'class': 'gr-row' }, [G.el('div', {}, [G.el('div', { 'class': 'gr-t', text: it.title }), recMeta([it.ch, it.views, it.age])]), recMoreBtn(it)])]);
  }
  // ⋮ 메뉴 (1.0.1): 관심 없음 · 이 채널 안 보기 — 홈의 ⋮ 메뉴와 같은 목록(hiddenVideos · blockChannels)에 저장, 아래 알림에서 실행 취소
  function recMoreBtn(it) {
    var b = G.el('button', { type: 'button', 'class': 'gr-more', 'aria-label': '메뉴' });
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); recMenu(it); });
    return b;
  }
  function recMenuClose() { var had = false; ['glide-rec-menu', 'glide-rec-mscrim'].forEach(function (id) { var x = document.getElementById(id); if (x) { x.remove(); had = true; } }); if (had) { lastGeom = ''; reportGeom(); } }
  // 아래에서 올라오는 작은 메뉴 창 (카드 ⋮ · 정렬). 뒤로 가기·바깥 누르기로 닫힘
  function recSheet(kids) {
    recMenuClose();
    if (FB.toast && FB.toast.isConnected) FB.toast.remove(); // 앞서 뜬 알림이 메뉴를 가리지 않게
    var scrim = G.el('div', { id: 'glide-rec-mscrim', style: 'position:fixed;inset:0;z-index:6;background:rgba(0,0,0,.4)' });
    scrim.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); recMenuClose(); });
    document.body.appendChild(scrim); document.body.appendChild(G.el('div', { id: 'glide-rec-menu', role: 'menu' }, kids));
    lastGeom = ''; reportGeom();
  }
  function recMenu(it) {
    var chKey = it.handle || it.chId || it.ch;
    recSheet([
      G.el('div', { 'class': 'mt', text: it.title }),
      recBtn('', '관심 없음', function () { recMenuClose(); recDrop('video', it); }, { role: 'menuitem' }),
      chKey ? recBtn('', '‘' + (it.ch || chKey) + '’ 채널 안 보기', function () { recMenuClose(); recDrop('channel', it); }, { role: 'menuitem' }) : null,
      recBtn('', '취소', recMenuClose, { role: 'menuitem' })
    ]);
  }
  // 분류 안 세부(내 주제의 주제 이름 등): 고른 칩을 다시 누르면 창에서 고름
  function recSubMenu(v, labels) {
    recSheet([G.el('div', { 'class': 'mt', text: v[1] })].concat([''].concat(labels).map(function (l) {
      return recBtn('', l || '모두', function () { recMenuClose(); if ((REC.sub || '') !== l) recGo(v[0], l); }, { role: 'menuitemradio', 'aria-checked': String((REC.sub || '') === l) });
    })));
  }
  // 정렬: 추천순(기본, 아래 구성 그대로) · 최신순 · 조회수순 (2026-11-23 사용자) — 고르면 지금 보기의 영상을 한 목록으로 정렬
  function recSortMenu() {
    var cur = REC.sort || 'rec';
    recSheet([G.el('div', { 'class': 'mt', text: '정렬' })].concat(REC_SORTS.map(function (o) {
      return recBtn('', o[1], function () { recMenuClose(); if (cur === o[0]) return; REC.sort = o[0]; recRender(); if (REC.el) REC.el.scrollTop = 0; }, { role: 'menuitemradio', 'aria-checked': String(cur === o[0]) });
    })));
  }
  // 화면·목록에서 빼고 앱 목록에 저장. 실행 취소하면 목록에서 지우고 그 자리로 되돌림 (다시 그림)
  function recDrop(kind, it) {
    var match = kind === 'video' ? function (x) { return x.id === it.id; }
      : function (x) { return (it.chId && x.chId === it.chId) || (it.handle && x.handle === it.handle) || (x.ch && x.ch === it.ch); };
    var value = kind === 'video' ? it.id : (it.handle || it.chId || it.ch);
    var saved = { all: REC.all.slice(), items: REC.items.slice(), srcs: REC.srcs.map(function (s) { return s.items.slice(); }) };
    REC.all = REC.all.filter(function (x) { return !match(x); });
    REC.items = REC.items.filter(function (x) { return !match(x); });
    REC.srcs.forEach(function (s) { s.items = s.items.filter(function (x) { return !match(x); }); });
    var st = recSt(), key = kind === 'video' ? 'hiddenVideos' : 'blockChannels', list = (st[key] || []).slice();
    if (list.indexOf(value) < 0) list.push(value);
    var patch = {}; patch[key] = list;
    REC.override = Object.assign({}, REC.override || {}, patch); // 앱이 새 설정을 보내기 전에도 바로 반영
    G.send('blockAdd', { kind: kind, value: value, label: kind === 'video' ? it.title : it.ch });
    log('info', '추천 탭: ' + (kind === 'video' ? '관심 없음 [' + it.id + ']' : '채널 안 보기 ' + value));
    var y = REC.el ? REC.el.scrollTop : 0;
    recRender(); if (REC.el) REC.el.scrollTop = y;
    fbToast(kind === 'video' ? '관심 없음으로 표시했어요' : '‘' + (it.ch || value) + '’ 채널을 안 보여 드려요', function () {
      G.send('blockRemove', { kind: kind, value: value });
      var p = {}; p[key] = (recSt()[key] || []).filter(function (v) { return v !== value; });
      REC.override = Object.assign({}, REC.override || {}, p);
      REC.all = saved.all; REC.items = saved.items; REC.srcs.forEach(function (s, i) { if (saved.srcs[i]) s.items = saved.srcs[i]; });
      var y2 = REC.el ? REC.el.scrollTop : 0; recRender(); if (REC.el) REC.el.scrollTop = y2;
    });
  }
  function recHead(title, sub, action, onAction, addStyle) {
    return G.el('div', { 'class': 'gr-sh' }, [G.el('div', {}, [G.el('h2', { text: title }), sub ? G.el('p', { text: sub }) : null]), action ? recBtn(addStyle ? 'add' : '', action, onAction) : null]);
  }
  function recShelf(title, sub, items, action, onAction, addStyle) {
    if (!items.length) return null;
    return G.el('section', { 'class': 'gr-sec' }, [recHead(title, sub, action, onAction, addStyle), G.el('div', { 'class': 'gr-shelf' }, items.slice(0, 10).map(recSmall))]);
  }
  function recGo(view, sub) { REC.view = view; REC.sub = sub || ''; recRender(); if (REC.el) REC.el.scrollTop = 0; }
  function recInView(it) { return it.tag.kind === REC.view && (!REC.sub || it.tag.label === REC.sub); }
  function recAddTopic(q) {
    var st = recSt(), t = (st.recTopics || []).slice();
    if (t.indexOf(q) >= 0) { fbToast('이미 내 주제에 있어요 · ' + q, null); return; }
    // 예전에는 12개에서 말없이 안 됐음(고를 수 있는 건 20개)
    if (t.length >= REC_MAX_TOPICS) { fbToast('내 주제는 ' + REC_MAX_TOPICS + '개까지예요 · 설정에서 하나를 빼 주세요', null); return; }
    t.push(q);
    REC.override = Object.assign({}, REC.override || {}, { recTopics: t });
    G.send('recSave', { recTopics: t });
    log('info', '추천 탭: 새 주제를 내 주제에 추가 [' + q + ']');
    fbToast('내 주제에 넣었어요 · ' + q, null);
    recLoad(true);
  }
  function recRender() {
    if (!REC.el) return;
    var st = recSt(), topics = st.recTopics || [];
    var chipX = (REC.top.querySelector('.gr-chips') || {}).scrollLeft || 0; // 다시 그려도 칩 줄이 맨 앞으로 튀지 않게
    // 위 한 줄: 분류 칩 (⚙ · 전체 · 내 주제 · 비슷한 영상 · 트렌드 · 새 주제, 고른 칩에 세부가 있으면 ▾) + 오른쪽 끝 정렬
    recClear(REC.top);
    var setBtn = recBtn('gr-chip icon', '', function () { recEditor(false); }, { 'aria-label': '추천 설정' });
    setBtn.appendChild(G.el('i'));
    var chips = G.el('div', { 'class': 'gr-chips' }, [setBtn]);
    REC_VIEWS.forEach(function (v) {
      var on = REC.view === v[0], labels = [];
      if (on && v[0] !== 'all') REC.all.forEach(function (it) { if (it.tag.kind === v[0] && it.tag.kind !== 'like' && labels.indexOf(it.tag.label) < 0) labels.push(it.tag.label); });
      if (labels.length < 2) { chips.appendChild(recBtn('gr-chip', v[1], function () { recGo(v[0]); }, { 'aria-pressed': String(on) })); return; }
      var b = recBtn('gr-chip gr-dd', '', function () { recSubMenu(v, labels); }, { 'aria-pressed': 'true', 'aria-haspopup': 'menu', 'aria-label': v[1] + (REC.sub ? ': ' + REC.sub : '') });
      b.appendChild(G.el('span', { text: REC.sub || v[1] })); b.appendChild(G.el('i'));
      chips.appendChild(b);
    });
    var bar = G.el('div', { 'class': 'gr-bar' }, [chips]);
    if (REC.view !== 'hidden') {
      var sortL = REC_SORTS.filter(function (o) { return o[0] === (REC.sort || 'rec'); })[0][1];
      var sortB = recBtn('gr-chip gr-sortb', sortL, recSortMenu, { 'aria-label': '정렬: ' + sortL, 'aria-haspopup': 'menu' });
      sortB.appendChild(G.el('i'));
      bar.appendChild(sortB);
    }
    REC.top.appendChild(bar);
    // 고른 칩(▾로 세부를 고름)이 정렬 단추 밑이나 화면 밖에 숨지 않게
    chips.scrollLeft = chipX;
    var selC = chips.querySelector('[aria-pressed=true]');
    if (selC) chips.scrollLeft = Math.min(Math.max(chips.scrollLeft, selC.offsetLeft + selC.offsetWidth + 40 - chips.clientWidth), selC.offsetLeft - 12);
    recClear(REC.body); REC.moreList = null; REC.more.textContent = '';
    // 거른 영상 보기 (설정 창에서): 무엇이 왜 빠졌는지 확인 (보기 싫은 주제가 엉뚱한 영상을 거르지 않는지)
    if (REC.view === 'hidden') {
      var hl = REC.hidden || [];
      REC.body.appendChild(recHead('거른 영상 ' + hl.length + '개', '이번에 불러온 추천에서 뺀 영상이에요 · 뒤로 가면 추천으로'));
      hl.slice().reverse().forEach(function (it) { REC.body.appendChild(recBig(it, false)); });
      if (!hl.length) REC.body.appendChild(recNote('거른 영상이 없어요', '조회수가 적거나 보기 싫은 주제인 영상이 있으면 여기에 모여요'));
      return;
    }
    if ((REC.sort || 'rec') !== 'rec' && REC.all.length && !REC.failed) {
      var pool = REC.view === 'all' ? REC.all.slice() : REC.all.filter(recInView), seenS = {};
      pool = pool.filter(function (it) { if (seenS[it.id]) return false; seenS[it.id] = 1; return true; });
      var key = REC.sort === 'new' ? function (it) { var a = gmAge(it.age); return a < 0 ? Infinity : a; } : function (it) { var v = gmViews(it.views); return v < 0 ? -1 : -v; };
      pool = pool.map(function (it, i) { return { it: it, k: key(it), i: i }; }).sort(function (a, b) { return a.k - b.k || a.i - b.i; }).map(function (o) { return o.it; });
      var sl = G.el('div', { 'class': 'gr-grid' });
      pool.forEach(function (it) { sl.appendChild(recBig(it, REC.view === 'all')); });
      REC.body.appendChild(sl);
      REC.moreList = sl;
      if (!pool.length) REC.body.appendChild(recNote('여기에 보여 드릴 영상이 아직 없어요', '추천순으로 바꿔 보세요'));
      return;
    }
    if (REC.loading && !REC.all.length) { // 불러오는 동안 빈 카드 모양
      for (var s = 0; s < 3; s++) REC.body.appendChild(G.el('div', { 'class': 'gr-skel' }, [G.el('div', { 'class': 'gr-thumb' }), G.el('i'), G.el('i', { style: 'width:40%' })]));
      return;
    }
    if (REC.failed) { REC.body.appendChild(recNote('영상을 불러오지 못했어요', '인터넷 연결을 확인하고 다시 시도해 주세요', '다시 시도', function () { recLoad(true); })); return; }
    if (REC.view === 'all') recRenderAll(st, topics);
    else {
      var list = G.el('div', { 'class': 'gr-grid' });
      // 추천순: 점수 순 (주제가 여럿이면 주제마다 돌아가며, 한 채널 몰림 풀기)
      var shown = recSpread(recRR(recBySc(REC.all.filter(recInView))));
      shown.forEach(function (it) { list.appendChild(recBig(it, false)); });
      REC.body.appendChild(list);
      REC.moreList = list;
      if (!shown.length) REC.body.appendChild(REC.view === 'topic' && !topics.length
        ? recNote('아직 고른 주제가 없어요', '좋아하는 주제나 키워드를 고르면 그 영상만 모아 보여 드려요', '주제 고르기', function () { recEditor(true); })
        : recNote('여기에 보여 드릴 영상이 아직 없어요', REC.view === 'like' ? 'Glide에서 영상을 끝까지 보면 그와 비슷한 영상을 골라 드려요' : '설정에서 이 항목이 꺼져 있는지 확인해 주세요', '설정', function () { recEditor(false); }));
    }
  }
  function recNote(title, text, b, onB) { return G.el('div', { 'class': 'gr-card' }, [G.el('b', { text: title }), G.el('span', { text: text }), b ? recBtn('', b, onB) : null]); }
  // '전체' 보기: 맞춤 추천(큰 카드 5개) → 내 주제별 줄 → 본 영상과 비슷한 → 요즘 트렌드 → 새로운 주제 → 더 많은 추천
  function recRenderAll(st, topics) {
    var B = REC.body, used = {};
    var mix = REC.items.slice(0, 5);
    mix.forEach(function (it) { used[it.id] = 1; });
    // 줄에 실제로 보이는 것만 '쓴 것'으로 (나머지는 아래 '더 많은 추천'으로)
    function fresh(items, n) { var out = []; items.forEach(function (it) { if (out.length < (n || 10) && !used[it.id]) { used[it.id] = 1; out.push(it); } }); return out; }
    function bySrc(kind) { return REC.srcs.filter(function (s) { return s.tag.kind === kind; }); }
    function ofSrc(s) { var ids = {}; s.items.forEach(function (x) { ids[x.id] = 1; }); return REC.all.filter(function (it) { return ids[it.id] && it.tag.kind === s.tag.kind && it.tag.label === s.tag.label; }); }
    if (!topics.length) B.appendChild(G.el('div', { 'class': 'gr-tip' }, [G.el('i'), G.el('span', { text: '관심 주제를 골라 보세요' }), recBtn('', '주제 고르기', function () { recEditor(true); })]));
    if (mix.length) {
      B.appendChild(G.el('section', { 'class': 'gr-sec' }, [recHead('맞춤 추천', '내 주제·본 영상·트렌드에서 골라 섞었어요')].concat(mix.map(function (it) { return recBig(it, true); }))));
      B.appendChild(G.el('div', { 'class': 'gr-line' }));
    }
    bySrc('topic').forEach(function (s) { var el = recShelf(s.tag.label, '내 주제', fresh(ofSrc(s)), '전체 ›', function () { recGo('topic', s.tag.label); }); if (el) B.appendChild(el); });
    var like = []; bySrc('like').forEach(function (s) { like = like.concat(ofSrc(s)); });
    var last = REC.hist[0] && REC.hist[0].title;
    var le = recShelf('본 영상과 비슷한', last ? '‘' + last.slice(0, 24) + (last.length > 24 ? '…' : '') + '’ 등을 보고 골랐어요' : '', fresh(like), '전체 ›', function () { recGo('like'); });
    if (le) B.appendChild(le);
    if (st.recTrends !== false && (REC.trendWords || []).length) {
      var tr = []; bySrc('trend').forEach(function (s) { tr = tr.concat(ofSrc(s).slice(0, 4)); });
      var sec = G.el('section', { 'class': 'gr-sec' }, [recHead('요즘 트렌드', '구글 트렌드 · 한국 실시간 검색어', '전체 ›', function () { recGo('trend'); })]);
      var words = G.el('div', { 'class': 'gr-words' });
      REC.trendWords.slice(0, 10).forEach(function (w) {
        var have = bySrc('trend').some(function (s) { return s.tag.label === w; });
        words.appendChild(recBtn('gr-word', '# ' + w, function () { if (have) recGo('trend', w); else recSearchWord(w); }));
      });
      sec.appendChild(words);
      var shelf = fresh(tr);
      if (shelf.length) sec.appendChild(G.el('div', { 'class': 'gr-shelf' }, shelf.slice(0, 10).map(recSmall)));
      B.appendChild(sec);
    }
    bySrc('new').forEach(function (s) {
      var el = recShelf('새로운 주제 · ' + s.tag.label, '평소와 다른 주제도 가끔 섞어 드려요', fresh(ofSrc(s), 6), '+ 내 주제', function () { recAddTopic(s.tag.label); }, true);
      if (el) B.appendChild(el);
    });
    // 더 많은 추천: 줄에 안 나온 나머지를 출처별로 돌아가며, 새 주제는 같은 비율로
    var lm = [], ln = [];
    REC.all.forEach(function (it) { if (!used[it.id]) (it.tag.kind === 'new' ? ln : lm).push(it); });
    var rest = recMix(recRR(lm), recRR(ln), +st.recNewEvery || 0);
    B.appendChild(G.el('div', { 'class': 'gr-line' }));
    B.appendChild(recHead('더 많은 추천', '아래로 내리면 계속 골라 드려요'));
    var list = G.el('div', { 'class': 'gr-grid' });
    rest.forEach(function (it) { list.appendChild(recBig(it, true)); });
    B.appendChild(list);
    REC.moreList = list;
  }
  // 트렌드 검색어 중 아직 영상을 받지 않은 것: 받아서 트렌드 보기로
  function recSearchWord(w) {
    REC.more.textContent = '‘' + w + '’ 영상을 찾는 중…';
    recSearch(w, SP_WEEK, { kind: 'trend', label: w }).then(function (s) { REC.srcs.push(s); recAddAll([s]); recGo('trend', w); });
  }

  // ---- 설정 (아래에서 올라오는 창): 내 주제 · 골라 보기(묶음별) · 섞는 방법 ----
  // 1.9.0 (사용자: '관심 주제를 더 폭넓고 세분화해서'): 4개 분류 20개 → 15개 분류. 각 주제는 그대로 유튜브 검색어로 쓰이므로 검색이 잘 되는 말로
  var REC_GROUPS = [
    ['과학·우주', ['우주 과학 다큐', '천문학 강의', '블랙홀 설명', '물리학 쉽게', '화학 실험', '과학 실험', '생명과학 이야기', '양자역학 입문', '지구과학 지진 화산', '과학 뉴스 해설']],
    ['역사·사회', ['세계사 이야기', '한국사 강의', '역사 미스터리', '고대 문명', '전쟁사 다큐', '조선시대 이야기', '근현대사 해설', '지정학 해설', '사회 이슈 해설', '인물 다큐']],
    ['인문·교양', ['철학 강의', '심리학 강의', '인문학 강연', '책 리뷰 북튜브', '언어학 이야기', '신화 이야기', '종교 역사 해설', '교양 강연 TED']],
    ['경제·돈', ['경제 기초 강의', '주식 투자 공부', '부동산 시장 해설', '재테크 절약', '창업 성공 스토리', '기업 분석', '세계 경제 뉴스 해설', '가계부 돈 관리']],
    ['IT·테크', ['최신 기술 리뷰', '스마트폰 리뷰', '인공지능 AI 소식', '코딩 강의', '컴퓨터 조립', '전자기기 언박싱', '앱 추천 꿀팁', '반도체 이야기', '전기차 리뷰']],
    ['자연·동물', ['자연 다큐멘터리', '동물 다큐', '바다 생물 다큐', '야생동물 다큐', '곤충 다큐', '반려견 훈련', '고양이 영상', '식물 키우기', '날씨 기후 다큐']],
    ['여행·아웃도어', ['세계 여행 브이로그', '국내 여행 추천', '일본 여행', '유럽 여행', '등산 캠핑', '차박 캠핑', '낚시', '도시 걷기 영상', '오지 탐험']],
    ['요리·음식', ['요리 레시피', '집밥 반찬', '자취 요리', '베이킹 디저트', '맛집 탐방', '세계 음식 문화', '술 칵테일', '커피 홈카페', '먹방']],
    ['건강·운동', ['홈트레이닝', '요가 스트레칭', '러닝 마라톤', '헬스 근력운동', '다이어트 식단', '건강 정보 의사', '수면 명상', '자세 교정']],
    ['스포츠', ['축구 하이라이트', '야구 하이라이트', '농구 NBA', '테니스', '골프 레슨', 'F1 모터스포츠', '격투기 UFC', '스포츠 분석', '올림픽 명장면']],
    ['게임', ['게임 리뷰', '신작 게임 소개', '게임 공략', '인디 게임', '레트로 게임', 'e스포츠 하이라이트', '롤 리그오브레전드', '마인크래프트', '닌텐도 스위치 게임']],
    ['음악', ['클래식 음악 해설', '재즈 라이브', '케이팝 무대', '인디 음악 라이브', '피아노 연주', '기타 연주 강좌', '작곡 음악 이론', '노래 커버', '플레이리스트 카페 음악']],
    ['영화·드라마·예능', ['영화 리뷰', '영화 결말 해석', '드라마 리뷰', '애니메이션 리뷰', '예능 하이라이트', '다큐멘터리 추천', '명작 영화 해설', '배우 인터뷰']],
    ['예술·디자인·만들기', ['미술 작품 해설', '그림 그리기 강좌', '건축 이야기', '인테리어 집꾸미기', '디자인 영감', '사진 촬영 강좌', '영상 편집 강좌', '목공 DIY', '패션 스타일링']],
    ['생활·자기계발', ['공부 자극 동기부여', '공부법', '영어 회화', '일본어 공부', '자기계발 습관', '정리 정돈 미니멀', '육아 정보', '자동차 정비 상식', '생활 꿀팁']]
  ];
  function recEditorClose() {
    var sc = document.getElementById('glide-rec-scrim');
    if (sc) sc.remove();
    if (REC.editor) { if (REC.editor.parentNode) REC.editor.parentNode.removeChild(REC.editor); REC.editor = null; lastGeom = ''; reportGeom(); }
  }
  // 설정 창 (1.8.5 다시 배치): 관심 주제(검색 · 고른 주제 · 분류 탭 · 체크 칩) → 추천에 섞기(스위치 목록) → 기록 → 안내 → 저장
  //  - 예전 '골라 보기'는 분류별 '+ 주제' 칩을 길게 늘어놓아 스크롤이 길고, 고르면 칩이 위로 옮겨 가 자리가 바뀌었음(사용자: '별로')
  //  - 이제 칩은 제자리에서 ✓로 켜고 끄며, 검색하면 모든 분류에서 찾고 없으면 그 말 그대로 추가
  var REC_MAX_TOPICS = 20; // 1.9.0: 주제가 많아져 12 → 20
  var REC_QUALITY = [['off', '끄기', '조회수와 상관없이 다 보여 줘요'], ['normal', '보통', '올린 날짜에 비해 조회수가 너무 적은 영상·같은 영상을 퍼 온 영상을 빼요'], ['strong', '강하게', '보통보다 3배 엄격하게 빼요 (작은 채널 영상도 많이 빠져요)']];
  var REC_EVERY = [[0, '끄기', '새로운 주제를 섞지 않아요'], [10, '가끔', '10개 중 1개 정도'], [5, '보통', '5개 중 1개 정도'], [3, '자주', '3개 중 1개 정도']];
  function recEditor(first) {
    recEditorClose();
    var st = recSt();
    var topics = (st.recTopics || []).slice();
    var auto = st.recAuto !== false, trends = st.recTrends !== false, every = +st.recNewEvery || 0, wipe = false;
    var quality = st.recQuality || 'normal', hideT = (st.hideTopics || []).slice();
    var autoW = recAutoWords(REC.hist).filter(function (q) { return q; });
    var groups = (autoW.length ? [['자주 본 주제', autoW]] : []).concat(REC_GROUPS);
    var tab = 0, query = '';
    var count = G.el('span'), picked = G.el('div', { 'class': 'picked' }), tabs = G.el('div', { 'class': 'tabs', role: 'tablist' }), grid = G.el('div', { 'class': 'grid' });
    function has(q) { return topics.indexOf(q) >= 0; }
    function toggle(q) {
      if (has(q)) topics.splice(topics.indexOf(q), 1);
      else if (topics.length < REC_MAX_TOPICS) topics.push(q);
      else { count.textContent = '최대 ' + REC_MAX_TOPICS + '개까지 고를 수 있어요'; count.className = 'warn'; return; }
      draw();
    }
    function opt(q) { return recBtn('opt', q, function () { toggle(q); }, { 'aria-pressed': String(has(q)) }); }
    function draw() {
      count.className = '';
      count.textContent = topics.length + ' / ' + REC_MAX_TOPICS;
      // 고른 주제: 누르면 빠짐
      recClear(picked);
      if (!topics.length) picked.appendChild(G.el('p', { 'class': 'hint', text: '아래에서 고르거나 검색해서 추가해 주세요. 고른 주제의 영상만 모아 보여 드려요' }));
      topics.forEach(function (t) { picked.appendChild(recBtn('pk', t, function () { toggle(t); }, { 'aria-label': t + ' 빼기' })); });
      // 검색 중이면 분류 탭을 숨기고 모든 분류에서 찾음
      recClear(tabs); recClear(grid);
      var q = query.trim();
      tabs.hidden = !!q;
      if (q) {
        var seen = {}, found = [];
        groups.forEach(function (g) { g[1].forEach(function (x) { if (!seen[x] && x.toLowerCase().indexOf(q.toLowerCase()) >= 0) { seen[x] = 1; found.push(x); } }); });
        topics.forEach(function (x) { if (!seen[x] && x.toLowerCase().indexOf(q.toLowerCase()) >= 0) { seen[x] = 1; found.push(x); } });
        found.forEach(function (x) { grid.appendChild(opt(x)); });
        if (!seen[q]) grid.appendChild(recBtn('opt addq', '‘' + q + '’ 추가', function () { if (!has(q)) toggle(q); query = ''; input.value = ''; clearBtn.hidden = true; draw(); }));
        return;
      }
      groups.forEach(function (g, i) {
        tabs.appendChild(recBtn('', g[0], function () { tab = i; draw(); }, { role: 'tab', 'aria-selected': String(i === tab) }));
      });
      (groups[tab] || groups[0])[1].forEach(function (x) { grid.appendChild(opt(x)); });
    }
    var input = G.el('input', { type: 'search', placeholder: '주제·키워드 검색 또는 직접 추가', enterkeyhint: 'done', maxlength: '30', 'aria-label': '주제 검색' });
    var clearBtn = recBtn('clr', '✕', function () { input.value = ''; query = ''; clearBtn.hidden = true; draw(); input.focus(); }, { 'aria-label': '검색어 지우기' });
    clearBtn.hidden = true;
    input.addEventListener('input', function () { query = input.value || ''; clearBtn.hidden = !query; draw(); });
    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      var v = (input.value || '').trim();
      if (v && !has(v)) toggle(v);
      input.value = ''; query = ''; clearBtn.hidden = true; draw();
    });
    function li(title, desc, control) { return G.el('div', { 'class': 'li' }, [G.el('div', {}, [G.el('b', { text: title }), desc ? G.el('span', { text: desc }) : null]), control]); }
    function sw(val, set, label) {
      var c = G.el('input', { type: 'checkbox', role: 'switch', 'aria-label': label }); c.checked = val;
      c.addEventListener('change', function () { set(c.checked); });
      return c;
    }
    // 새로운 주제: 끄기 · 가끔 · 보통 · 자주 (설명은 고른 값에 맞게)
    var segNote = G.el('span');
    var seg = G.el('div', { 'class': 'seg', role: 'radiogroup', 'aria-label': '새로운 주제 섞기' });
    function drawSeg() {
      [].forEach.call(seg.children, function (x, i) { x.setAttribute('aria-pressed', String(REC_EVERY[i][0] === every)); });
      var cur = REC_EVERY.filter(function (o) { return o[0] === every; })[0] || REC_EVERY[0];
      segNote.textContent = '평소 안 보던 주제를 섞어요 · ' + cur[2];
    }
    REC_EVERY.forEach(function (o) { seg.appendChild(recBtn('', o[1], function () { every = o[0]; drawSeg(); })); });
    drawSeg();
    // 거르기 (1.0.1): 조회수 적은 영상 · 보기 싫은 주제 · 거른 영상 보기
    var qNote = G.el('span'), qSeg = G.el('div', { 'class': 'seg', role: 'radiogroup', 'aria-label': '조회수 적은 영상 거르기' });
    function drawQ() {
      [].forEach.call(qSeg.children, function (x, i) { x.setAttribute('aria-pressed', String(REC_QUALITY[i][0] === quality)); });
      qNote.textContent = (REC_QUALITY.filter(function (o) { return o[0] === quality; })[0] || REC_QUALITY[1])[2];
    }
    REC_QUALITY.forEach(function (o) { qSeg.appendChild(recBtn('', o[1], function () { quality = o[0]; drawQ(); })); });
    drawQ();
    var packs = G.filters().topicPacks || [], tGrid = G.el('div', {}), lastG = null, gGrid = null;
    packs.forEach(function (p) {
      // 묶음 이름(group)별로 작은 제목 + 칩 (25개를 한 줄로 늘어놓으면 찾기 어려움)
      if (!gGrid || (p.group || '') !== lastG) {
        lastG = p.group || '';
        if (lastG) tGrid.appendChild(G.el('div', { 'class': 'tg', text: lastG }));
        gGrid = G.el('div', { 'class': 'grid', style: 'min-height:0;padding:6px 0 4px' });
        tGrid.appendChild(gGrid);
      }
      var b = recBtn('opt off', p.name, function () { var i = hideT.indexOf(p.id); if (i >= 0) hideT.splice(i, 1); else hideT.push(p.id); b.setAttribute('aria-pressed', String(hideT.indexOf(p.id) >= 0)); }, { 'aria-pressed': String(hideT.indexOf(p.id) >= 0), title: p.desc || '' });
      gGrid.appendChild(b);
    });
    var hidN = (REC.hidden || []).length;
    var hidBtn = hidN ? recBtn('link', '이번에 거른 영상 ' + hidN + '개 보기 ›', function () { recEditorClose(); recGo('hidden'); }) : null;
    var histN = (REC.hist || []).length;
    var wipeBtn = recBtn('danger', '지우기', function () {
      wipe = !wipe;
      wipeBtn.textContent = wipe ? '되돌리기' : '지우기';
      wipeBtn.className = 'danger' + (wipe ? ' on' : '');
      histDesc.textContent = wipe ? '저장하면 기록을 지워요' : (histN ? '본 영상 ' + histN + '개 · 비슷한 영상 추천에 쓰여요' : '아직 없어요 · Glide에서 끝까지 본 영상이 쌓여요');
    });
    var histDesc = G.el('span', { text: histN ? '본 영상 ' + histN + '개 · 비슷한 영상 추천에 쓰여요' : '아직 없어요 · Glide에서 끝까지 본 영상이 쌓여요' });
    var save = recBtn('save', '저장', function () {
      var v = (input.value || '').trim();
      if (v && !has(v) && topics.length < REC_MAX_TOPICS) topics.push(v);
      var patch = { recTopics: topics, recAuto: auto, recTrends: trends, recNewEvery: every, recQuality: quality, hideTopics: hideT };
      REC.override = patch;
      G.send('recSave', Object.assign({ clearHistory: wipe }, patch));
      if (wipe) { REC.hist = []; REC.histIds = {}; }
      recEditorClose();
      log('info', '추천 탭: 주제 ' + topics.length + '개 저장');
      recLoad(true);
    });
    REC.editor = G.el('div', { id: 'glide-rec-editor', role: 'dialog', 'aria-label': '추천 설정' }, [
      G.el('div', { 'class': 'grab' }),
      G.el('div', { 'class': 'eh' }, [G.el('h3', { text: '추천 설정' }), recBtn('x', '✕', recEditorClose, { 'aria-label': '닫기' })]),
      G.el('div', { 'class': 'eb' }, [
        G.el('section', { 'class': 'sec' }, [
          G.el('div', { 'class': 'st' }, [G.el('h4', { text: '관심 주제' }), count]),
          G.el('label', { 'class': 'search' }, [G.el('i'), input, clearBtn]),
          picked, tabs, grid
        ]),
        G.el('section', { 'class': 'sec' }, [
          G.el('div', { 'class': 'st' }, [G.el('h4', { text: '추천에 섞기' })]),
          li('본 영상과 비슷한 영상', 'Glide에서 끝까지 본 영상을 바탕으로 골라요', sw(auto, function (v) { auto = v; }, '본 영상과 비슷한 영상')),
          li('요즘 트렌드', '구글 트렌드 한국 실시간 검색어', sw(trends, function (v) { trends = v; }, '요즘 트렌드')),
          G.el('div', { 'class': 'li col' }, [G.el('div', {}, [G.el('b', { text: '새로운 주제' }), segNote]), seg])
        ]),
        G.el('section', { 'class': 'sec' }, [
          G.el('div', { 'class': 'st' }, [G.el('h4', { text: '거르기' })]),
          G.el('div', { 'class': 'li col' }, [G.el('div', {}, [G.el('b', { text: '조회수 적은 영상 거르기' }), qNote]), qSeg]),
          G.el('div', { 'class': 'li col' }, [G.el('div', {}, [G.el('b', { text: '보기 싫은 주제' }), G.el('span', { text: '고른 주제는 추천 탭·홈·영상 아래 추천에서 빠져요. 직접 검색한 결과에는 그대로 나와요' })]), tGrid]),
          hidBtn
        ]),
        G.el('section', { 'class': 'sec' }, [
          G.el('div', { 'class': 'st' }, [G.el('h4', { text: '기록' })]),
          G.el('div', { 'class': 'li' }, [G.el('div', {}, [G.el('b', { text: '본 영상 기록' }), histDesc]), wipeBtn])
        ]),
        G.el('p', { 'class': 'note', text: '관심 주제와 기록은 이 폰에만 저장되고, 유튜브 시청 기록·추천과는 따로예요' })
      ]),
      G.el('div', { 'class': 'ef' }, [save])
    ]);
    draw();
    // 뒤를 어둡게 덮는 막 (누르면 닫힘, 상용 앱의 아래 창처럼)
    var scrim = G.el('div', { id: 'glide-rec-scrim' });
    scrim.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); recEditorClose(); });
    document.body.appendChild(scrim);
    document.body.appendChild(REC.editor);
    lastGeom = ''; reportGeom();
    if (first) G.setTimeout.call(W, function () { try { input.focus(); } catch (e) { /* ignore */ } }, 250);
  }

  // ---- 연결: 하단 탭 유지·닫기·뒤로 가기·당겨서 새로고침 ----
  // 페이지 글자색이 밝으면 어두운 테마 (유튜브 테마는 앱 설정·기기 테마를 따라 바뀜)
  function recTheme() {
    if (!document.body) return;
    var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(document.body).color);
    var dk = !!m && (+m[1] + +m[2] + +m[3]) / 3 > 128;
    if (document.documentElement.classList.contains('glide-rec-dark') !== dk) document.documentElement.classList.toggle('glide-rec-dark', dk);
  }
  function recTick() {
    try {
      recTheme();
      recEnsureTab();
      if (!REC.open) return;
      // 다른 화면으로 이동(검색·채널 등)하면 닫음
      if (location.pathname + location.search !== REC.path) { recClose(); return; }
      recPlace();
    } catch (e) { /* ignore */ }
  }
  (function recLoop() { recTick(); G.setTimeout.call(W, recLoop, REC.open ? 700 : 1500); })();
  // ===========================================================================
  // 새 홈 (2026-12-12, 사용자: "한 영상을 보면 몇 년 전 그 주제 영상까지 나와 새로고침을 많이 한다 — 더 다양하지만 내 취향, 질 좋은 영상으로. 유튜브에만 기대지 말고")
  //  정한 것: docs/research/home-feed-plan.md. 홈(주소 '/') 목록 데이터를 Glide 가 다시 짬:
  //   유튜브 홈 목록(로그인 그대로 받은 것)은 재료로만 + Glide 가 로그인 없이(credentials omit) 찾은 영상(추천 탭 재료: 내 주제·본 영상과 비슷한·가끔 새 주제)을 절반씩
  //   유튜브가 그대로 그리게 데이터에 넣음(richItemRenderer > videoWithContextRenderer — 구독 피드와 같은 칸, 실제 사이트 확인) → ⋮ 메뉴·다 본 영상 숨기기·탭 보관·당겨서 새로고침 그대로
  //   다양함: 같은 채널은 6칸 안에 다시 안 나옴 · 제목 낱말이 절반 넘게 같은 영상(같은 사건·같은 게임 회차)도 6칸 띄움 · 지난번에 보여 준 영상은 다음 새로고침에서 뺌(Glide 영상은 6시간)
  //   질: 추천 탭과 같은 조회수 기준(recJunk), 구독 채널은 안 거름. 기간은 안 자르고 순서만 새 영상을 살짝 위로
  //  화면을 그리기 전에 바로(동기) 고쳐야 해서 Glide 쪽 영상은 미리 모아 둠(glide:homePool, 45분). 처음 한 번은 유튜브 홈 그대로
  //  설정 glideHome(기본 켬, 설정 › 동영상). 홈 칩(음악·게임 등)을 고른 목록은 그대로
  // ===========================================================================
  var HF = { pool: null, cur: null, prev: [], prevSet: {}, curSet: {}, used: {}, at: 0, chip: false, fed: false, building: false, tried: 0 };
  var HF_POOL = 'glide:homePool', HF_SEEN = 'glide:homeSeen', HF_SUBS = 'glide:homeSubs';
  var HF_POOL_MS = 45 * 60e3, HF_POOL_MAX = 90, HF_POOL_BYTES = 400e3, HF_USED_MS = 6 * 3600e3; // 저장소(약 5MB)를 플레이리스트·음악 기록과 같이 써서 크기를 고정
  function hfOn() { var s = S(); return role() === 'browse' && !!s && !!s.enabled && s.glideHome !== false && !!G.mobileSite; }
  function hfLs(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function hfSet(list) { var o = {}; (list || []).forEach(function (id) { o[id] = 1; }); return o; }
  function hfPool() { if (!HF.pool) HF.pool = hfLs(HF_POOL) || { at: 0, items: [], hist: [] }; return HF.pool; }
  function hfSeenLoad() {
    if (HF.cur) return;
    var s = hfLs(HF_SEEN) || {}, now = Date.now();
    HF.cur = s.cur || []; HF.prev = s.prev || []; HF.at = s.at || 0; HF.used = {};
    Object.keys(s.used || {}).forEach(function (id) { if (now - s.used[id] < HF_USED_MS) HF.used[id] = s.used[id]; });
    HF.prevSet = hfSet(HF.prev); HF.curSet = hfSet(HF.cur);
  }
  function hfSeenSave() {
    try { localStorage.setItem(HF_SEEN, JSON.stringify({ cur: HF.cur.slice(-300), prev: HF.prev.slice(-300), at: HF.at, used: HF.used })); } catch (e) { /* ignore */ }
  }
  // 새 목록(앱을 켬·당겨서 새로고침·홈을 맨 위에서 다시 누름): 지난번에 보여 준 것을 '지난 목록'으로 (6시간 넘게 지났으면 버림)
  function hfNewRound() {
    hfSeenLoad();
    var now = Date.now();
    if (now - HF.at > 6 * 3600e3) HF.prev = []; else if (HF.cur.length) HF.prev = HF.cur;
    HF.cur = []; HF.at = now; HF.chip = false; HF.prevSet = hfSet(HF.prev); HF.curSet = {}; HF.relax = {};
  }
  // 목록 칸 → 영상 정보 (영상이 아니면 null: 쇼츠 줄·검색칸·안내·이어 받기 등은 그 자리 그대로)
  function hfBody(e) {
    var c = e && e.richItemRenderer && e.richItemRenderer.content;
    if (!c) return null;
    if (c.videoWithContextRenderer && c.videoWithContextRenderer.videoId) return { k: 'v', b: c.videoWithContextRenderer };
    var l = c.lockupViewModel;
    if (l && l.contentId && /VIDEO/.test(String(l.contentType || 'VIDEO')) && !/^(RD|PL|OLAK|VL)/.test(l.contentId)) return { k: 'l', b: l };
    return null;
  }
  function hfInfo(e) {
    var x = hfBody(e); if (!x) return null;
    if (x.k === 'v') return recItem(x.b) || { id: x.b.videoId, title: recText(x.b.headline || x.b.title), ch: '', v: -1, a: -1, live: -1 };
    var l = x.b, info = { id: l.contentId, title: '', ch: '', chId: '', handle: '', v: -1, a: -1, live: -1 }, parts = [];
    (function walk(o, d) {
      if (!o || typeof o !== 'object' || d > 16) return;
      if (o.lockupMetadataViewModel && o.lockupMetadataViewModel.title && !info.title) info.title = o.lockupMetadataViewModel.title.content || '';
      if (Array.isArray(o.metadataParts)) o.metadataParts.forEach(function (p) { var t = p && p.text && p.text.content; if (t) parts.push(String(t)); });
      if (o.browseEndpoint && /^UC/.test(o.browseEndpoint.browseId || '') && !info.chId) {
        info.chId = o.browseEndpoint.browseId;
        var h = /^\/@[^/?#]+/.exec(o.browseEndpoint.canonicalBaseUrl || ''); if (h) info.handle = decodeURIComponentSafe(h[0].slice(1));
      }
      for (var k in o) if (k !== 'metadataParts' && o[k] && typeof o[k] === 'object') walk(o[k], d + 1);
    })(l, 0);
    parts.forEach(function (t) {
      if (info.v < 0 && gmViews(t) >= 0) info.v = gmViews(t);
      else if (info.live < 0 && recLiveN(t) >= 0) info.live = recLiveN(t);
      else if (info.a < 0 && /전|ago/i.test(t) && gmAge(t) >= 0) info.a = gmAge(t);
      else if (!info.ch) info.ch = t;
    });
    return info;
  }
  function hfSubbed(it, subs) {
    if (!subs) return false;
    return !!((it.chId && subs.ids[it.chId]) || (it.handle && subs.keys['/@' + String(it.handle).toLowerCase().replace(/^@/, '')]) || (it.ch && subs.names[String(it.ch).toLowerCase()]));
  }
  function hfChK(it) { return String(it.chId || (it.handle ? '@' + it.handle : '') || it.ch || '').toLowerCase(); }
  function hfToks(it) { if (!it._tk) it._tk = recTokens(it.title); return it._tk; }
  // 같은 이야기(같은 사건·같은 게임 회차): 제목 낱말 2개 넘게, 짧은 쪽의 절반 넘게 겹침
  function hfSimilar(a, b) {
    var ta = hfToks(a), tb = hfToks(b);
    if (ta.length < 2 || tb.length < 2) return false;
    var n = 0; ta.forEach(function (w) { if (tb.indexOf(w) >= 0) n++; });
    return n >= 2 && n / Math.min(ta.length, tb.length) >= 0.5;
  }
  // 새 영상을 살짝 위로 (자르지는 않음): 사흘 안 1.2칸 · 2주 안 0.6칸 위, 2년 넘으면 0.8칸 아래
  function hfNudge(q) {
    return q.map(function (x, i) { var a = x.info.a; return { x: x, k: i + (a < 0 ? 0 : a < 3 * 86400 ? -1.2 : a < 14 * 86400 ? -0.6 : a > 730 * 86400 ? 0.8 : 0) }; })
      .sort(function (p, q2) { return p.k - q2.k; }).map(function (o) { return o.x; });
  }
  // 유튜브·Glide 를 번갈아, 같은 채널·같은 이야기는 6칸 띄움 (앞쪽 5개 안에서 맞는 것을 고름, 없으면 그대로)
  function hfCompose(yq, gq) {
    var out = [], want = yq.length ? 'y' : 'g';
    var ok = function (it) {
      var k = hfChK(it);
      for (var i = Math.max(0, out.length - 6); i < out.length; i++) { var o = out[i].info; if ((k && hfChK(o) === k) || hfSimilar(o, it)) return false; }
      return true;
    };
    var take = function (q) { for (var i = 0; i < q.length && i < 5; i++) if (ok(q[i].info)) return q.splice(i, 1)[0]; return null; };
    while (yq.length || gq.length) {
      var a = want === 'y' ? yq : gq, b = want === 'y' ? gq : yq;
      var x = (a.length && take(a)) || (b.length && take(b)) || (a.length ? a.shift() : b.shift());
      out.push(x);
      want = x.src === 'y' ? 'g' : 'y';
    }
    return out;
  }
  // Glide 쪽 영상 고르기 (모아 둔 순서 = 추천 점수·출처 돌아가며): 6시간 안에 보여 준 것·지난 목록·이 목록에 있는 것·본 영상·차단·노래 빼고
  function hfPick(n, have) {
    var p = hfPool(), out = [], hist = hfSet(p.hist), music = W[Symbol.for('glide.homeMusic')];
    for (var i = 0; i < p.items.length && out.length < n; i++) {
      var it = p.items[i];
      if (!it || !it.raw || have[it.id] || HF.used[it.id] || HF.prevSet[it.id] || HF.curSet[it.id] || hist[it.id]) continue;
      if (recBlockReason(it, it.tag)) continue;
      if (typeof music === 'function') { try { if (music({ videoWithContextRenderer: it.raw })) continue; } catch (e) { /* ignore */ } }
      have[it.id] = 1; out.push(it);
    }
    return out;
  }
  function hfAvail() {
    hfSeenLoad();
    var p = hfPool(), hist = hfSet(p.hist), n = 0;
    p.items.forEach(function (it) { if (it && !HF.used[it.id] && !HF.prevSet[it.id] && !hist[it.id]) n++; });
    return n;
  }
  // 홈 칩 줄에서 첫 칩('전체')이 골라져 있는지 (칩 줄이 없으면 전체, 칩은 있는데 어느 것인지 모르면 섞지 않는 쪽)
  // 칩을 누른 순간 기억: 유튜브는 새 목록을 받은 뒤에야 칩 선택 표시를 바꿈 → 받는 순간 화면을 보면 아직 예전 칩
  //  (폰 2026-12-13: '음악' → '전체'로 돌아온 목록을 칩 목록으로 봐서 안 섞고, 뒤 목록은 아까 본 것이라 다 뺐음)
  W.addEventListener('click', function (ev) {
    var c = ev.target && ev.target.closest && ev.target.closest('ytm-feed-filter-chip-bar-renderer ytm-chip-cloud-chip-renderer');
    if (!c || c.classList.contains('more-drawer')) return;
    var all = [].filter.call(c.parentNode.children, function (x) { return !x.classList.contains('more-drawer'); });
    HF.tap = { all: c.classList.contains('all-chip-renderer') || all[0] === c, at: Date.now() };
  }, true);
  function hfAllChip() {
    if (HF.tap && Date.now() - HF.tap.at < 5000) return HF.tap.all;
    try {
      var bar = document.querySelector('ytm-feed-filter-chip-bar-renderer, ytm-chip-cloud-renderer');
      if (!bar) return true;
      // 로그인 홈 칩 줄은 맨 앞이 탐색(나침반, .more-drawer), '전체'는 .all-chip-renderer (폰 확인 2026-12-13)
      var chips = [].filter.call(bar.querySelectorAll('ytm-chip-cloud-chip-renderer, [role=tab]'), function (c) { return !c.classList.contains('more-drawer'); });
      if (!chips.length) return true;
      for (var i = 0; i < chips.length; i++) {
        var c = chips[i];
        if (c.getAttribute('aria-selected') === 'true' || c.classList.contains('selected') || c.hasAttribute('selected') || c.querySelector('[aria-selected=true], [aria-pressed=true], .selected')) return c.classList.contains('all-chip-renderer') || i === 0;
      }
      return false;
    } catch (e) { /* ignore */ }
    return true;
  }
  function hfIsNudge(e) { var c = e && e.richSectionRenderer && e.richSectionRenderer.content; return !!(c && c.feedNudgeRenderer); }
  function hfRun(root, src) {
    var arr = null, holder = null, key = '', first = false, chipAll = false, i;
    var tabs = root && root.contents && root.contents.singleColumnBrowseResultsRenderer && root.contents.singleColumnBrowseResultsRenderer.tabs;
    if (Array.isArray(tabs)) for (i = 0; i < tabs.length && !arr; i++) {
      // 첫 목록은 응답에 적힌 탭 이름으로 (주소는 탭을 옮기는 중이면 아직 예전 것 — 구독 피드에 섞이거나 홈을 놓쳤음)
      var tr = tabs[i] && tabs[i].tabRenderer, g = tr && tr.content && tr.content.richGridRenderer;
      if (g && Array.isArray(g.contents) && tr.tabIdentifier === 'FEwhat_to_watch') { holder = g; key = 'contents'; arr = g.contents; first = true; }
    }
    if (!arr) (root.onResponseReceivedActions || root.onResponseReceivedCommands || []).forEach(function (a) {
      if (arr || !a) return;
      // 다음 목록: 다른 목록(구독·검색·댓글 등)이라고 적혀 있으면 안 건드림, 안 적혀 있으면 지금 주소가 홈일 때만
      var tid = String(a.targetId || (a.appendContinuationItemsAction || a.reloadContinuationItemsCommand || {}).targetId || '');
      if (!/what_to_watch/.test(tid) && (location.pathname !== '/' || /FE\w|search|watch|comment|engagement/i.test(tid))) return;
      if (a.appendContinuationItemsAction && Array.isArray(a.appendContinuationItemsAction.continuationItems)) { holder = a.appendContinuationItemsAction; key = 'continuationItems'; arr = holder[key]; }
      else if (a.reloadContinuationItemsCommand && Array.isArray(a.reloadContinuationItemsCommand.continuationItems) && !/HEADER/.test(a.reloadContinuationItemsCommand.slot || '')) {
        // 목록을 보여 준 뒤의 '다시 받기' = 홈 칩을 고름: 음악·게임 등은 그대로, '전체'(첫 칩)로 돌아오면 새 첫 목록. 칩 줄(머리 칸) 다시 받기는 건너뜀
        HF.chip = HF.fed && !hfAllChip();
        if (!HF.chip) { holder = a.reloadContinuationItemsCommand; key = 'continuationItems'; arr = holder[key]; first = true; chipAll = HF.fed; }
      }
    });
    if (!arr) return false;
    if (HF.chip && !first) { if (!hfAllChip()) return false; HF.chip = false; chipAll = true; } // 탭 보관본으로 돌아오면 칩 표시가 남을 수 있어 화면으로 다시 봄 (= '전체' 복귀)
    for (i = 0; i < arr.length; i++) if (arr[i] && arr[i].richItemRenderer && arr[i].richItemRenderer.glideHome) return false; // 이미 고친 목록(탭 보관본)
    hfSeenLoad();
    if (first && !chipAll) hfNewRound(); // '전체' 칩으로 돌아온 것은 같은 목록이 이어지는 것 (본 것 기록 유지)
    // '전체' 칩 복귀: 화면을 새로 채우고 유튜브가 아까 보여 준 영상을 처음부터 다시 줌 → 아까 것은 '지난 목록'으로 (절반까지만 뺌)
    //  (폰 2026-12-13: 같은 목록으로 봐서 다 빼니 이어 받은 목록이 '유튜브 0 + Glide 4'였음)
    if (chipAll) HF.relax = Object.assign({}, HF.curSet); // 칩 전에 보여 준 것은 이번 목록에서 한 번 더 나와도 됨 (절반까지만 뺌, 새로고침 때는 '지난 목록'에 그대로 들어감)
    var subs = hfLs(HF_SUBS), q = recSt().recQuality || 'normal';
    var ents = arr.map(function (e) { return { e: e, info: hfInfo(e) }; });
    var vids = ents.filter(function (x) { return x.info && x.info.id; });
    var drop = {}, nLow = 0, nSeen = 0, have = {};
    vids.forEach(function (x) { have[x.info.id] = 1; });
    // 질: 조회수가 날짜에 비해 너무 적은 영상·복제 의심 채널 (구독 채널은 안 거름)
    vids.forEach(function (x) { if (x.info.title && x.info.a >= 0 && !hfSubbed(x.info, subs) && recJunk(x.info, q)) { drop[x.info.id] = 1; nLow++; } }); // 날짜 모르면(새 동영상 칸) 안 거름
    // 지난 목록에서 보여 준 영상·이 목록에 이미 나온 영상은 뺌 (유튜브 영상을 절반 넘게 빼지는 않음)
    var left = vids.filter(function (x) { return !drop[x.info.id]; }).length, keepMin = Math.ceil(vids.length / 2);
    vids.forEach(function (x) {
      if (drop[x.info.id]) return;
      // 이 목록에 이미 나온 것은 늘 뺌(같은 화면에 두 번), 지난 목록에 나온 것은 절반까지만
      var rx = HF.relax && HF.relax[x.info.id];
      if ((HF.curSet[x.info.id] && !rx) || (left > keepMin && (HF.prevSet[x.info.id] || rx))) { drop[x.info.id] = 1; left--; nSeen++; }
    });
    // 홈 추천 새로 시작 뒤(hfResetNow): 유튜브 영상은 구독 채널 · 새로 본 채널 · 새로 본 영상과 비슷한 것만, 나머지는 새로 본 수만큼 조금씩(40개면 다) — 빈자리는 Glide 쪽
    var rs = hfResetNow(), nRs = 0;
    if (rs && hfAvail() >= 10) { // Glide 쪽이 모자라면 빈 홈이 되므로 거르지 않음
      var others = vids.filter(function (x) { return !drop[x.info.id] && !hfSubbed(x.info, subs) && !rs.ch[String(x.info.ch || '').toLowerCase()] && !rs.t.some(function (t) { return hfSimilar(t, x.info); }); });
      others.slice(Math.floor(others.length * rs.n / 40)).forEach(function (x) { drop[x.info.id] = 1; nRs++; });
    }
    var yq = hfNudge(vids.filter(function (x) { return !drop[x.info.id]; }).map(function (x) { return { src: 'y', e: x.e, info: x.info }; }));
    // 첫 목록에 영상이 하나도 없을 때: 빈 홈(로그아웃 안내)이면 Glide 16개, 로그인 홈이 쇼츠 줄만 주고 영상은 다음 목록으로 미룬 것이면 2개만
    //  (폰 2026-12-13: 첫 화면이 Glide 16개로만 차서 유튜브 영상이 한참 아래로 밀렸음)
    var later = !vids.length && ents.some(function (x) { return x.e && x.e.continuationItemRenderer; }) && !ents.some(function (x) { return hfIsNudge(x.e); });
    var gq = hfPick((yq.length + nRs) || vids.length || (first ? (later ? 2 : 16) : 0), have).map(function (it) {
      return { src: 'g', info: it, e: { richItemRenderer: { content: { videoWithContextRenderer: it.raw }, glideHome: 1 } } };
    });
    if (!gq.length && !nLow && !nSeen && !nRs && !first) return false;
    var nY = yq.length, nG = gq.length; // hfCompose 가 두 목록을 비우므로 수는 먼저
    var merged = hfCompose(yq.slice(), gq.slice()), out = [], k = 0, j = 0, L = merged.length;
    var put = function (list) {
      var at = out.length;
      for (var z = 0; z < out.length; z++) if (out[z] && out[z].continuationItemRenderer) { at = z; break; }
      out.splice.apply(out, [at, 0].concat(list));
    };
    if (!vids.length) {
      // 빈 홈(로그아웃 등): '시청을 시작해 보세요' 안내 대신 Glide 영상
      ents.forEach(function (x) { if (!(nG && hfIsNudge(x.e))) out.push(x.e); });
      put(merged.map(function (m) { return m.e; }));
    } else {
      ents.forEach(function (x) {
        if (!x.info || !x.info.id) { out.push(x.e); return; }
        var to = Math.round((++j) * L / vids.length);
        while (k < to) out.push(merged[k++].e);
      });
      if (k < L) put(merged.slice(k).map(function (m) { return m.e; }));
    }
    holder[key] = out;
    var now = Date.now();
    merged.forEach(function (m) { if (HF.relax) delete HF.relax[m.info.id]; HF.cur.push(m.info.id); HF.curSet[m.info.id] = 1; if (m.src === 'g') HF.used[m.info.id] = now; });
    if (merged.length) HF.fed = true;
    hfSeenSave();
    log('info', '새 홈: 유튜브 ' + nY + ' + Glide ' + nG + (nLow ? ', 조회수 적어 뺌 ' + nLow : '') + (nSeen ? ', 지난번에 본 것 뺌 ' + nSeen : '') + (nRs ? ', 새로 시작 뒤라 뺌 ' + nRs : '') + (first ? ' (첫 목록)' : '') + ' [' + String(src).slice(0, 30) + ']');
    if (first || hfAvail() < 30) G.setTimeout.call(W, hfMaybeBuild, 8000);
    return true;
  }
  G.addTransformer({
    name: 'glideHome',
    active: hfOn, // 홈인지는 run 이 응답으로 가림
    run: function (root, src) {
      if (/\/next|\/player|\/search|#glide/.test(String(src))) return false;
      try { return hfRun(root, src); } catch (e) { log('warn', '새 홈: 목록 고치기 실패 ' + e.message); return false; }
    }
  });
  // 구독 채널 (조회수로 거르지 않으려고, 하루 한 번)
  function hfSubsRefresh() {
    var s = hfLs(HF_SUBS);
    if (s && Date.now() - s.t < 24 * 3600e3) return Promise.resolve();
    return sgSubs().then(function (list) {
      var o = { t: list && list.length ? Date.now() : Date.now() - 23 * 3600e3, ids: {}, keys: {}, names: {} }; // 비었으면(실패·로그아웃) 1시간 뒤 다시
      (list || []).forEach(function (c) { if (c.id) o.ids[c.id] = 1; if (c.k) o.keys[c.k] = 1; if (c.n) o.names[String(c.n).toLowerCase()] = 1; });
      try { localStorage.setItem(HF_SUBS, JSON.stringify(o)); } catch (e) { /* ignore */ }
    }, function () {});
  }
  // 넣을 영상 데이터 줄이기 (움직이는 미리보기·바로 재생 정보는 뺌 — 피드 미리보기는 기본 꺼짐)
  function hfStrip(raw) {
    // 화면에 안 쓰는 추적 값은 안쪽까지 모두 (영상 하나 약 5.4KB → 저장 칸에 더 많이)
    var drop = { richThumbnail: 1, inlinePlaybackEndpoint: 1, trackingParams: 1, clickTrackingParams: 1, loggingDirectives: 1 };
    try { return JSON.parse(JSON.stringify(raw, function (k, v) { return drop[k] ? undefined : v; })); } catch (e) { return raw; }
  }
  // Glide 쪽 영상 모으기: 추천 탭과 같은 재료(내 주제 6개씩 돌아가며 · 3주 안에 본 영상과 비슷한 · 섞는 비율대로 새 주제), 로그인 없이
  function hfBuild() {
    if (HF.building) return;
    HF.building = true;
    var st = recSt(), all = st.recTopics || [], every = +st.recNewEvery || 0, topics = all.slice();
    var round = (+(hfLs('glide:homeRound') || 0)) + 1;
    try { localStorage.setItem('glide:homeRound', String(round)); } catch (e) { /* ignore */ }
    if (topics.length > 6) { var off = (round * 6) % topics.length; topics = topics.slice(off).concat(topics.slice(0, off)).slice(0, 6); }
    var hist = [], seenIds = [];
    hfSubsRefresh();
    var rsAt = +(S() || {}).homeResetAt || 0;
    recAskData().then(function (data) {
      hist = Array.isArray(data.history) ? data.history : [];
      seenIds = Array.isArray(data.seenIds) ? data.seenIds : [];
      var jobs = topics.map(recTopicSearch);
      // 새로 시작 뒤 기록이 적을 때: 요즘 트렌드(설정을 따름)·새 주제 2개로 채움 (주제를 안 골랐으면 Glide 쪽이 비어 홈을 못 바꿈)
      if (rsAt && hist.filter(function (h) { return h && (h.at || 0) > rsAt; }).length < 10) {
        if (st.recTrends !== false) recPickTrends(Array.isArray(data.trends) ? data.trends : [], all, []).forEach(function (q) { jobs.push(recSearch(q, SP_WEEK, { kind: 'trend', label: q })); });
        if (every <= 1) recPickNew(all, 2).forEach(function (q) { jobs.push(recSearch(q, SP_MONTH, { kind: 'new', label: q })); });
      }
      if (st.recAuto !== false) hist.filter(function (h) { return h && h.id && Date.now() - (h.at || 0) < 21 * 864e5; }).slice(0, 5)
        .forEach(function (h) { jobs.push(recRelated(h.id, { kind: 'like', label: '본 영상과 비슷', from: h.title })); });
      if (every > 1) recPickNew(all, every <= 3 ? 2 : 1).forEach(function (q) { jobs.push(recSearch(q, SP_MONTH, { kind: 'new', label: q })); });
      return Promise.all(jobs);
    }).then(function (srcs) {
      var histIds = hfSet(hist.map(function (h) { return h && h.id; }).concat(seenIds));
      hfSeenLoad();
      recDedupe(srcs, null);
      var main = [], fresh = [];
      srcs.forEach(function (s) {
        recSpread(recByScore(s.items, s.tag)).forEach(function (it) {
          if (!it.raw || histIds[it.id] || HF.used[it.id]) return;
          var x = Object.assign({}, it, { tag: s.tag, sc: recScore(it, s.tag) });
          (s.tag.kind === 'new' ? fresh : main).push(x);
        });
      });
      var seen = {}, order = recMix(recRR(main), recRR(fresh), every).filter(function (it) { if (seen[it.id]) return false; seen[it.id] = 1; return true; });
      var items = order.slice(0, HF_POOL_MAX).map(function (it) {
        return { id: it.id, raw: hfStrip(it.raw), title: it.title, ch: it.ch, chId: it.chId, handle: it.handle, v: it.v, a: it.a, live: it.live, tag: it.tag };
      });
      var pool = { at: Date.now(), items: items, hist: Object.keys(histIds).slice(0, 120),
        rh: rsAt ? hist.filter(function (h) { return h && (h.at || 0) > rsAt; }).slice(0, 40).map(function (h) { return { title: String(h.title || '').slice(0, 120), ch: String(h.ch || '').slice(0, 60) }; }) : [] };
      HF.pool = pool;
      var txt = JSON.stringify(pool);
      while (txt.length > HF_POOL_BYTES && pool.items.length > 10) { pool.items = pool.items.slice(0, Math.floor(pool.items.length * 0.8)); txt = JSON.stringify(pool); }
      // 자리가 없으면 줄여서 밀어 넣지 않고 비움 (메모리에만 — 다른 기록이 저장될 자리를 남김)
      try { localStorage.setItem(HF_POOL, txt); } catch (e) { try { localStorage.removeItem(HF_POOL); } catch (x) { /* ignore */ } }
      HF.building = false;
      if (hfAvail() < 30) HF.tried = Date.now() + 57 * 60e3; // 주제가 적어 더 모아도 모자라면 1시간 쉼 (10분마다 검색 19개씩 나가지 않게)
      log('info', '새 홈: Glide 쪽 영상 ' + pool.items.length + '개 모음 (주제 ' + topics.length + '/' + all.length + ', 출처 ' + srcs.length + ')' + (rsAt ? ', 새로 시작 뒤 본 영상 ' + pool.rh.length : ''));
      if (HF.reload) { HF.reload = false; hfReloadHome(); }
    }).catch(function (e) { HF.building = false; HF.reload = false; log('warn', '새 홈: 영상 모으기 실패 ' + (e && e.message)); });
  }
  // 홈 추천 새로 시작 (2026-12-13, 사용자: "지금의 알고리즘을 아예 리셋, 스타일을 벗어나지 않고 자연스럽게"): 설정 › 동영상 '홈 추천 새로 시작'
  //  앱이 추천 기록(recHistory)을 비우고(되돌리기용 한 벌은 앱에) homeResetAt 을 바꿈 → 여기서 모아 둔 Glide 영상·본 것 기록을 비우고 다시 모은 뒤 홈을 새로 받음
  //  유튜브 계정의 추천은 건드리지 않음(계정 설정) → 30일 동안 또는 새로 본 영상 40개까지 유튜브 영상을 거름(hfRun)
  var HF_RS = 'glide:homeResetSeen';
  function hfResetCheck() {
    var st = S(); if (!st || !st.enabled || role() !== 'browse') return;
    var at = String(+st.homeResetAt || 0), prev = null;
    try { prev = localStorage.getItem(HF_RS); localStorage.setItem(HF_RS, at); } catch (e) { return; }
    if (prev === at || (prev === null && at === '0')) return;
    [HF_POOL, HF_SEEN, 'glide:homeRound'].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } });
    HF.pool = null; HF.cur = null; HF.rs = null; HF.tried = 0;
    if (typeof TC === 'object' && TC) { TC.map = {}; TC.keys = []; } // 탭 보관본에 예전 홈이 남지 않게
    HF.reload = at !== '0' && role() === 'browse';
    log('info', '새 홈: ' + (at === '0' ? '새로 시작을 되돌림' : '추천을 새로 시작') + ' → 다시 모음');
    if (hfOn() && !HF.building) hfBuild(); else HF.reload = false;
  }
  G.onSettings(function () { try { hfResetCheck(); } catch (e) { /* ignore */ } });
  function hfResetNow() {
    var at = +(S() || {}).homeResetAt || 0, p = hfPool(), rh = p.rh || [];
    if (!at || Date.now() - at > 30 * 864e5 || rh.length >= 40 || p.at < at) return null;
    if (!HF.rs || HF.rs.p !== p) {
      var ch = {}; rh.forEach(function (h) { if (h.ch) ch[h.ch.toLowerCase()] = 1; });
      HF.rs = { p: p, n: rh.length, ch: ch, t: rh.map(function (h) { return { title: h.title }; }) };
    }
    return HF.rs;
  }
  // 홈을 보고 있으면 당겨서 새로고침과 같이 다시 불러옴 (홈 탭을 맨 위에서 다시 눌러도 이 웹뷰에서는 새로 받지 않았음, 폰). 추천·음악 화면이 떠 있으면 다음에 홈을 새로 받을 때
  function hfReloadHome() {
    if (location.pathname !== '/' || (REC && REC.open) || (GM && GM.open)) return;
    log('info', '새 홈: 새로 시작 → 홈 다시 불러옴');
    location.reload();
  }
  function hfMaybeBuild() {
    if (!hfOn()) {
      // 설정에서 끄면 모아 둔 것도 지움 (설정을 아직 모를 때는 그대로)
      var st = S();
      if (st && st.glideHome === false && hfPool().at) { HF.pool = null; HF.cur = null; try { localStorage.removeItem(HF_POOL); localStorage.removeItem(HF_SEEN); } catch (e) { /* ignore */ } }
      return;
    }
    if (!APPVIS || HF.building || (REC && REC.loading)) return; // 앱이 안 보이면(화면 끔·다른 앱) 모으지 않음
    var p = hfPool(), age = Date.now() - p.at;
    if (age < HF_POOL_MS && (hfAvail() >= 30 || age < 10 * 60e3)) return;
    if (Date.now() - HF.tried < 3 * 60e3) return;
    HF.tried = Date.now();
    hfBuild();
  }
  (function hfLoop() { try { if (role() === 'browse' && W.ytcfg && W.ytcfg.get) hfMaybeBuild(); } catch (e) { /* ignore */ } G.setTimeout.call(W, hfLoop, HF.pool && HF.pool.at ? 60e3 : 6000); })();
  // ===========================================================================
  // Glide Music (2026-11-22, 사용자: "음악 탭을 멜론처럼 음악에 특화된 Glide만의 앱으로. 동영상을 보는 게 아니니 음질은 그대로, 데이터는 최소로")
  //  - 둘러보기 웹뷰: 아래 메뉴 '음악' 탭 → 페이지 위에 Glide 화면(#glide-music)을 덮음 (추천 탭과 같은 방식)
  //    차트(유튜브 공식 한국·글로벌 인기곡 Top100, 매주 갱신) · 최신 · 장르 · 내 음악(최근 들은 곡·좋아요한 곡) · 검색
  //  - 곡을 누르면: 그 곡부터 목록 끝까지 '다음에 재생' 대기열(queueSet) + 영상 웹뷰에서 첫 곡 (&glide_music=1)
  //  - 영상 웹뷰: 음악으로 연 곡이면 html[data-glide-music] → 코어가 영상 화질을 144p로 고정(소리는 유튜브가 따로 받는 오디오 그대로) +
  //    영상 대신 음악 재생 화면(#glide-mp: 앨범 이미지·제목·가수·진행 막대·셔플·이전·재생·다음·반복·다음 곡)
  //  - 음악 세션(어떤 곡들을 음악으로 듣는 중인지)은 두 웹뷰가 같이 보는 localStorage 'glide:gm'
  // ===========================================================================
  var GM = { el: null, body: null, top: null, open: false, view: 'home', chart: 'melon', cache: {}, loading: false, q: '', genre: '', path: '' };
  // 멜론 TOP100 (2026-11-26 사용자: 멜론 차트로): 멜론 일간 차트를 매일 옮겨 두는 유튜브 재생목록 'Melon Daily Top 100 / 멜론 일간차트'(음원 위주).
  // 못 받으면 같은 채널의 주간 차트 → 유튜브 공식 한국 차트 순서로. 유튜브 공식 차트(국내·해외)는 그대로 남김
  var GM_CHARTS = [
    { id: 'melon', name: '멜론 TOP100', list: 'PLnlxKMP5GzKCXJ3Cw99qSWgC01cuhTFxG', alt: ['PLnlxKMP5GzKCLJGF7P0tUl_44CV7-vdUC', 'PL4fGSI1pDJn6jXS_Tv_N9B8Z0HTRVJE0m'], cap: '멜론 일간 차트 · 매일 갱신' },
    { id: 'kr', name: '유튜브 TOP100', list: 'PL4fGSI1pDJn6jXS_Tv_N9B8Z0HTRVJE0m', cap: '유튜브 공식 차트 · 이번 주 가장 많이 들은 노래', sub: '유튜브 공식 · 국내 인기곡' },
    { id: 'global', name: '해외 TOP100', list: 'PL4fGSI1pDJn6O1LS0XSdF3RyO0Rq_LDeI', alt: ['PL4fGSI1pDJn6puJdseH2Rt9sMvt9E2M4i'], cap: '유튜브 미국 차트 · 이번 주 가장 많이 들은 노래', sub: '유튜브 공식 · 미국 인기곡' } // 2026-12-02: 글로벌 차트는 1·2위가 인도(펀자브) 노래라 한국 사용자가 기대하는 '해외'와 달라 미국 차트로
  ];
  // 차트 재생목록 받기: 50곡 미만이면(지워짐·비공개) 다음 후보로
  function gmChartList(ch) {
    var ids = [ch.list].concat(ch.alt || []), i = 0;
    var next = function () { var id = ids[i++]; if (!id) return Promise.resolve([]); return gmPlaylist(id, 100).then(function (l) { return l && l.length >= 50 ? l : next(); }, next); };
    if (ch.id === 'melon') return gmMelonChart().catch(function (e) { log('warn', '멜론 차트 원본 못 받음 → 재생목록으로: ' + (e && e.message || e)); return next(); });
    return next();
  }
  // ---- 멜론 TOP100 원본 (2026-12-04 사용자: 멜론 앱과 순위가 아예 다르고 이상한 노래가 들어옴) ----
  // 옮겨 둔 재생목록은 '일간' 차트(멜론 앱 TOP100은 24시간 이용량)이고, 곡을 옮기다 다른 가수 커버·같은 이름 다른 곡이 섞였음.
  // 앱(1.0.18~)이 멜론 차트 페이지를 /glide-melon 으로 넘겨 주면 그 순위·제목·가수대로, 곡마다 유튜브에서 찾아 붙임
  // (찾은 결과는 멜론 곡 번호로 30일 기억 → 다음부터는 새로 들어온 곡만 찾음). 예전 앱이면 재생목록 그대로
  var GM_MELON_MAP = 'glide:gmMelonMap';
  function gmMelonRows(path) {
    return fetch(path || '/glide-melon', { cache: 'no-store', credentials: 'omit' }).then(function (r) { if (!r.ok) { var er = new Error('HTTP ' + r.status); er.status = r.status; throw er; } return r.text(); }).then(function (h) {
      // 글자로 읽음 (유튜브 페이지는 Trusted Types 때문에 DOMParser 로 HTML 을 못 읽음)
      // 글자 기호: &#39; · &#x27; · &Eacute;(ROSÉ) 같은 악센트 글자는 글자+기호를 합쳐서
      var ACC = { acute: '́', grave: '̀', uml: '̈', circ: '̂', tilde: '̃', cedil: '̧', ring: '̊' };
      var out = [], txt = function (s) { return String(s || '').replace(/<[^>]*>/g, '').replace(/&#(\d+);/g, function (a, n) { return String.fromCharCode(+n); }).replace(/&#x([0-9a-f]+);/gi, function (a, n) { return String.fromCharCode(parseInt(n, 16)); })
        .replace(/&([A-Za-z])(acute|grave|uml|circ|tilde|cedil|ring);/g, function (a, c, k) { return (c + ACC[k]).normalize('NFC'); }).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#039;/g, "'").replace(/&nbsp;| /g, ' ').replace(/\s+/g, ' ').trim(); };
      String(h).split(/<tr\b/).forEach(function (tr) {
        var no = /^[^>]*data-song-no="(\d+)"/.exec(tr), t = /class="ellipsis rank01">[\s\S]*?<a\b[^>]*>([\s\S]*?)<\/a>/.exec(tr); if (!no || !t) return;
        var rk = /class="rank\s*">\s*(\d+)/.exec(tr), r2 = /class="ellipsis rank02">([\s\S]*?)<span class="checkEllipsis"/.exec(tr) || /class="ellipsis rank02">([\s\S]*?)<\/div>/.exec(tr);
        var ar = r2 ? (r2[1].match(/<a\b[^>]*>[\s\S]*?<\/a>/g) || []).map(txt).filter(Boolean) : [];
        var w = /class="rank_wrap">([\s\S]*?)<\/span>\s*<\/div>/.exec(tr), wc = w ? w[1] : '', n = parseInt((txt(wc).match(/\d+/g) || ['0']).pop(), 10) || 0;
        var chg = !w ? null : /rank_new/.test(wc) ? 'new' : /rank_up/.test(wc) ? n : /rank_down/.test(wc) ? -n : 0;
        var al = /class="ellipsis rank03">[\s\S]*?<a\b[^>]*>([\s\S]*?)<\/a>/.exec(tr);
        out.push({ no: no[1], rank: rk ? +rk[1] : out.length + 1, title: txt(t[1]), artist: ar.join(', '), album: al ? txt(al[1]) : '', chg: chg });
      });
      if (out.length < 50) throw new Error('곡 ' + out.length + '개');
      var dt = /class="year">\s*([\d.]+)\s*<\/span>[\s\S]{0,400}?class="hour">\s*(\d+)/.exec(h); // '2026.12.13' · '10:00' (매시간 갱신)
      if (dt) out.hour = { d: dt[1], h: +dt[2] };
      var pr = /class="yyyymmdd">\s*(\d{4}\.\d{2}(?:\.\d{2}\s*~\s*\d{4}\.\d{2}\.\d{2})?)\s*</.exec(h); // 주간 '2026.12.07 ~ 2026.12.13' · 월간 '2026.11' (최신 페이지에만)
      if (pr) out.period = pr[1].replace(/\s+/g, ' ');
      return out;
    });
  }
  // 멜론 인기 검색어: 앱(1.0.23~)이 멜론 웹 위쪽 '인기 검색어' 10개 조각을 /glide-melon-kw 로 넘김. [{t, chg}] (chg 숫자 +오름 −내림 · 'new' · 0)
  function gmMelonKw() {
    return fetch('/glide-melon-kw', { cache: 'no-store', credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then(function (h) {
      var out = [], seen = {};
      String(h).split(/<li\b/).forEach(function (li) {
        var m = /goTotalSearch\('((?:[^'\\]|\\.)*)'/.exec(li); if (!m) return;
        var t = m[1].replace(/\\(.)/g, '$1').replace(/&#39;|&#039;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
        if (!t || seen[t]) return; seen[t] = 1;
        var w = /class="wrap_rank\s*([a-z]*)"[\s\S]*?class="num">\s*(\d*)/.exec(li), k = w ? w[1] : '', n = w ? +w[2] || 0 : 0;
        out.push({ t: t, chg: k === 'new' || /rank_new/.test(li) ? 'new' : k === 'up' ? n : k === 'down' ? -n : 0 });
      });
      if (!out.length) throw new Error('검색어 0개');
      return out.slice(0, 10);
    });
  }
  // 인기 검색어 칸 (첫 화면·검색 빈칸 같이): 1~5 왼쪽, 6~10 오른쪽. 누르면 그 말로 검색
  function gmKwGrid(kw) {
    var g = G.el('div', { 'class': 'gm-kw' });
    kw.forEach(function (k, i) {
      var d = k.chg === 'new' ? G.el('span', { 'class': 'gm-d nw', text: 'NEW' }) : k.chg > 0 ? G.el('span', { 'class': 'gm-d up', text: '▲' + k.chg }) : k.chg < 0 ? G.el('span', { 'class': 'gm-d dn', text: '▼' + (-k.chg) }) : G.el('span', { 'class': 'gm-d eq', text: '–' });
      // 'ATEEZ(에이티즈)'·'세븐틴 (SEVENTEEN)' → 화면엔 한글 이름만(좁은 화면에서 잘리지 않게), 검색은 원래 말 그대로
      var pm = /^(.+?)\s*\(([^()]+)\)$/.exec(k.t), shown = pm ? (/[가-힣]/.test(pm[2]) && !/[가-힣]/.test(pm[1]) ? pm[2] : pm[1]) : k.t;
      var b = G.el('button', { type: 'button', 'aria-label': (i + 1) + '위 ' + k.t + ' 검색' }, [G.el('em', { text: String(i + 1) }), G.el('span', { text: shown }), d]);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmDoSearch(k.t); }, true);
      g.appendChild(b);
    });
    return g;
  }
  // 멜론 차트 시각 → '오늘 10시 기준' / '12.12 23시 기준'
  function gmHourText(hr) {
    if (!hr) return '';
    var d = new Date(), today = d.getFullYear() + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + ('0' + d.getDate()).slice(-2);
    return (hr.d === today ? '오늘 ' : hr.d.slice(5) + ' ') + hr.h + '시 기준';
  }
  // 비교용: 괄호(피처링·영문 제목) 빼고 글자만. 가수는 'RESCENE (리센느)' → ['rescene', '리센느']
  function gmMlT(s) { return String(s || '').toLowerCase().replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^0-9a-z぀-ヿ一-鿿가-힣]/g, ''); }
  function gmMlA(s) { return String(s || '').split(/[,&()]|\s+x\s+|feat\.?/i).map(gmNorm).filter(function (x) { return x.length >= 2; }); }
  // 유튜브 곡이 이 멜론 곡인지: 2 = 제목·가수 둘 다, 1 = 가수만 (영문 제목으로 올라온 공식 음원), 0 = 아님
  // 제목은 '백화요란 (Inside Out)' 처럼 괄호 안 영문 제목으로 올라온 공식 음원도 맞음 (Narr.·Feat. 괄호는 제목 아님)
  function gmMlTs(t) {
    var a = [gmMlT(t)];
    (String(t || '').match(/\(([^)]*)\)/g) || []).forEach(function (x) { if (!/feat|narr|prod|with|sung by|inst|ver\.?/i.test(x)) a.push(gmMlT(x.slice(1, -1))); });
    return a.filter(function (x) { return x.length >= 1; });
  }
  // 곡이 아닌 영상(커버·직캠·예고·안무·리믹스·몇 시간 반복)은 안 붙임. 방송 무대·라이브·클립은 다른 게 없을 때만
  // (2026-12-04 검사: 2013년 음악 방송 무대, 'FILM' 예고, 불후의 명곡·런닝맨·스케치북 무대가 붙었음)
  var GM_MELON_BAD = /cover|커버|직캠|fancam|sped up|slowed|nightcore|피아노|piano|\binst\b|교차편집|teaser|티저|trailer|\bfilm\b|highlight|하이라이트|spoiler|dance practice|안무|performance video|choreography|remix|\b8d\b|1시간|1 hour|반복/i;
  var GM_MELON_SOFT = /\blive\b|라이브|stage|무대|방송|\bkbs\b|\bmbc|\bsbs\b|jtbc|\btvn\b|m\s?countdown|엠카|음악중심|music\s?core|인기가요|뮤직뱅크|music bank|show champion|쇼챔|the show|더쇼|스케치북|sketchbook|불후의|immortal songs|더 시즌즈|the seasons|tonight show|런닝맨|스브스|야외녹음실|1thek live|killing voice|킬링보이스|clip|클립|풀버전|선공개|\bver\b|버전|reaction/i;
  // 점수: 3 = 제목·가수 맞는 보통 영상, 2 = 제목·가수 맞는 방송·라이브, 1 = 가수만 맞는 공식 채널 (영문 제목 음원). +0.5 공식 채널, +0.5 음원(- Topic)
  function gmMelonFit(m, x) {
    var tt = x.raw || x.title || '', hay = gmNorm(tt + ' ' + x.ch + ' ' + x.artist), raw = gmMlT(tt), yt = gmMlT(x.title);
    var aHit = gmMlA(m.artist).some(function (a) { return hay.indexOf(a) >= 0; });
    var tHit = gmMlTs(m.title).some(function (tn) { return raw.indexOf(tn) >= 0 || (yt.length >= 2 && tn.indexOf(yt) >= 0); });
    if (GM_NOISE.test(tt) || GM_MELON_BAD.test(tt)) return 0;
    var soft = GM_MELON_SOFT.test(tt + ' ' + (x.ch || ''));
    var s = aHit && tHit ? (soft ? 2 : 3) : aHit && gmOfficial(x) && !soft ? 1 : 0;
    if (s && gmOfficial(x)) s += 0.5;
    if (s && /-\s*Topic$/i.test(x.ch || '')) s += 0.5;
    return s;
  }
  function gmMelonFind(m) {
    return gmSearch(m.artist.replace(/\(.*?\)/g, ' ') + ' ' + m.title).then(function (r) {
      var best = null, bs = 0; // 같은 점수면 앞(유튜브가 더 맞다고 본 것)
      r.slice(0, 15).forEach(function (x) { var s = gmMelonFit(m, x); if (s > bs) { bs = s; best = x; } });
      return best;
    }, function () { return null; });
  }
  function gmMelonChart(path) {
    return gmMelonRows(path).then(function (rows) {
      var map = gmLsGet(GM_MELON_MAP) || {}, now = Date.now(), todo = [];
      rows.forEach(function (m) { var c = map[m.no]; if (!(c && c.it && now - c.at < 30 * 864e5)) todo.push(m); });
      var k = 0;
      function worker() { var m = todo[k++]; if (!m) return Promise.resolve(); return gmMelonFind(m).then(function (x) { if (x) map[m.no] = { it: x, at: now }; return worker(); }); }
      var ws = []; for (var j = 0; j < 6; j++) ws.push(worker());
      return Promise.all(ws).then(function () {
        var seen = {}, out = [];
        rows.forEach(function (m) {
          var c = map[m.no]; if (!c || !c.it || seen[c.it.id]) return; seen[c.it.id] = 1;
          var it = {}; for (var p in c.it) it[p] = c.it[p];
          it.title = m.title; it.artist = m.artist; it.rank = m.rank; it.chg = m.chg; it.melon = m.no; if (m.album) it.album = m.album;
          out.push(it);
        });
        // 기억 정리: 30일 지난 것만 지우고 최근 1500곡까지 (주간·월간 차트 곡도 같이 기억. 예전엔 이 차트에 없는 곡을 다 지워 차트를 오갈 때마다 다시 찾았을 것)
        var keep = {};
        Object.keys(map).filter(function (k) { return map[k] && map[k].it && now - map[k].at < 30 * 864e5; }).sort(function (a, b) { return map[b].at - map[a].at; }).slice(0, 1500).forEach(function (k) { keep[k] = map[k]; });
        gmLsSet(GM_MELON_MAP, keep);
        log('info', '멜론 ' + (path ? path.replace(/^.*\?/, '') : 'TOP100') + ' 원본: ' + rows.length + '곡 중 ' + out.length + '곡 찾음 (새로 찾음 ' + todo.length + ')');
        if (out.length < 50) throw new Error('찾은 곡 ' + out.length + '개');
        out.melon = true; out.hour = rows.hour; out.period = rows.period;
        return out;
      });
    });
  }
  var GM_GENRES = [['발라드', '#5B7CFA'], ['댄스', '#FF5A7A'], ['힙합', '#2B2B2B'], ['R&B', '#8B5CF6'], ['인디', '#22A06B'], ['록', '#E4572E'],
    ['트로트', '#F59E0B'], ['OST', '#0EA5E9'], ['팝송', '#EC4899'], ['재즈', '#7C5A3A'], ['클래식', '#64748B'], ['로파이', '#14B8A6']];
  // 무드·상황 (멜론 'Mood Play'·탐색 무드처럼): [이름, 색, 검색어]. 계절 것은 그 철에만
  var GM_MOODS = [['신나는', '#FF5A7A', '신나는 노래'], ['기분전환', '#F5A524', '기분 전환 노래'], ['드라이브', '#3B82F6', '드라이브 노래'], ['잔잔한', '#22A06B', '잔잔한 노래'],
    ['운동', '#E4572E', '운동할 때 듣는 노래'], ['공부·집중', '#8B5CF6', '공부할 때 듣는 노래'], ['잠잘 때', '#4B5BAA', '잠잘 때 듣는 노래'], ['비 오는 날', '#5F7C8A', '비 오는 날 노래'],
    ['카페', '#9C6B4E', '카페 노래'], ['여행', '#14B8A6', '여행 노래']];
  // 장르·무드 칸 대표 표지: 그 검색어 노래 목록에서 앞쪽 곡의 고화질 표지(maxres, 없으면 mq). 7일 기억, 칸끼리 같은 곡 안 겹침.
  // 한 번에 2개씩만 받음 (처음 열 때 22번 검색이 한꺼번에 나가지 않게)
  var GM_ART = 'glide:gmTileArt', ART_Q = [], ART_RUN = 0;
  function gmTileArtSet(b, id) {
    var img = G.el('img', { alt: '', decoding: 'async' });
    img.onload = function () { if (img.naturalWidth <= 120 && img.src.indexOf('maxres') > 0) { img.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'; return; } img.classList.add('ok'); };
    img.onerror = function () { if (img.src.indexOf('maxres') > 0) img.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'; };
    img.src = 'https://i.ytimg.com/vi/' + id + '/maxresdefault.jpg';
    b.insertBefore(img, b.firstChild);
  }
  // 칸 사진: 앱 안 무료 사진(Unsplash)이 있으면 그것 (2026-11-25 사용자: 선명하고 깨끗한 사진). 없으면(예전 앱) 대표곡 표지
  var GM_ART_FILE = { '발라드': 'ballad', '댄스': 'dance', '힙합': 'hiphop', 'R&B': 'rnb', '인디': 'indie', '록': 'rock', '트로트': 'trot', 'OST': 'ost', '팝송': 'pop', '재즈': 'jazz', '클래식': 'classic', '로파이': 'lofi',
    '가을': 'autumn', '크리스마스': 'christmas', '겨울 감성': 'winter', '봄': 'spring', '여름': 'summer', '신나는': 'exciting', '기분전환': 'refresh', '드라이브': 'drive', '잔잔한': 'calm', '운동': 'workout',
    '공부·집중': 'study', '잠잘 때': 'sleep', '비 오는 날': 'rain', '카페': 'cafe', '여행': 'travel' };
  function gmTileArtFile(b, name) {
    var key = GM_ART_FILE[name]; if (!key) return false;
    var img = G.el('img', { alt: '', decoding: 'async' });
    img.onload = function () { img.classList.add('ok'); };
    img.onerror = function () { img.remove(); gmTileArt(b, b.getAttribute('data-q') || name + ' 노래'); };
    img.src = '/glide-art/' + key + '.webp';
    b.insertBefore(img, b.firstChild);
    return true;
  }
  function gmTileArt(b, q) {
    var mem = gmLsGet(GM_ART) || {}, m = mem[q];
    if (m && Date.now() - m.at < 7 * 864e5) { gmTileArtSet(b, m.id); return; }
    ART_Q.push({ b: b, q: q }); gmTileArtRun();
  }
  function gmTileArtRun() {
    while (ART_RUN < 2 && ART_Q.length) {
      var job = ART_Q.shift(); ART_RUN++;
      (function (job) {
        gmGet('gtile:' + job.q, function () { return gmSearchSongs(job.q).then(gmDedupe); }).then(function (list) {
          var mem = gmLsGet(GM_ART) || {}, used = {};
          Object.keys(mem).forEach(function (k) { if (k !== job.q) used[mem[k].id] = 1; });
          var pick = (list || []).filter(function (x) { return x && x.id && !used[x.id]; })[0] || (list || [])[0];
          if (pick) { mem[job.q] = { id: pick.id, at: Date.now() }; gmLsSet(GM_ART, mem); if (job.b.isConnected) gmTileArtSet(job.b, pick.id); }
        }, function () { /* 색 칸 그대로 */ }).then(function () { ART_RUN--; gmTileArtRun(); });
      })(job);
    }
  }
  function gmMoods() {
    var m = new Date().getMonth() + 1, l = GM_MOODS.slice();
    if (m === 12 || m <= 2 || m === 11) l.unshift(['겨울 감성', '#7FB3D5', '겨울 감성 노래']);
    if (m === 11 || m === 12) l.unshift(['크리스마스', '#C0392B', '크리스마스 캐롤']);
    if (m >= 3 && m <= 5) l.unshift(['봄', '#F28AB2', '봄 노래']);
    if (m >= 6 && m <= 8) l.unshift(['여름', '#00A6D6', '여름 노래']);
    if (m >= 9 && m <= 11) l.unshift(['가을', '#D2691E', '가을 노래']);
    return l;
  }
  var GM_VIEWS = [['home', '전체'], ['chart', '차트'], ['new', '최신'], ['genre', '장르'], ['mine', '내 음악']];
  var GM_KEY = 'glide:gm', GM_RECENT = 'glide:gmRecent';
  var GM_KB = { w: 0, h: 0 };
  function gmKbCheck() {
    var w = W.innerWidth, h = W.innerHeight;
    if (w !== GM_KB.w) { GM_KB.w = w; GM_KB.h = h; }
    var inp = GM.input, foc = !!(inp && document.activeElement === inp && GM.el && !GM.el.hidden);
    if (!foc || h > GM_KB.h) GM_KB.h = Math.max(GM_KB.h, h);
    document.documentElement.classList.toggle('glide-gm-kb', foc && h < GM_KB.h - 120);
  }
  function gmLsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function gmLsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  function gmOn() { return role() === 'browse' && onYT() && !!S().enabled && S().musicTab !== false; }
  function gmIcon(name) {
    var P = {
      eq: "%3Cpath d='M6 3.5v4.1M6 12.4v8.1M12 3.5v9.7M12 18v2.5M18 3.5v2.1M18 10.4v10.1' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round'/%3E%3Ccircle cx='6' cy='10' r='2.4' fill='none' stroke='%23000' stroke-width='2'/%3E%3Ccircle cx='12' cy='15.6' r='2.4' fill='none' stroke='%23000' stroke-width='2'/%3E%3Ccircle cx='18' cy='8' r='2.4' fill='none' stroke='%23000' stroke-width='2'/%3E",
      abrep: "%3Cpath d='M4.5 6v12M19.5 6v12M8 12h8M10.4 9.6 8 12l2.4 2.4M13.6 9.6 16 12l-2.4 2.4' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E",
      rep1: "%3Cpath d='M17.4 2.9l2.8 2.6-2.8 2.6M3.8 11.3V10a4.5 4.5 0 0 1 4.5-4.5h11.9M6.6 21.1l-2.8-2.6 2.8-2.6M20.2 12.7V14a4.5 4.5 0 0 1-4.5 4.5H3.8' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cpath d='M10.9 10.6l1.5-1.1v5.2' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E",
      play: "%3Cpath d='M8 5.7v12.6c0 .8.9 1.3 1.6.9l9.8-6.3c.6-.4.6-1.4 0-1.8L9.6 4.8C8.9 4.4 8 4.9 8 5.7z' fill='%23000'/%3E",
      pause: "%3Crect x='6' y='5' width='4.2' height='14' rx='1.4' fill='%23000'/%3E%3Crect x='13.8' y='5' width='4.2' height='14' rx='1.4' fill='%23000'/%3E",
      next: "%3Cpath d='M5 6.6v10.8c0 .8.9 1.3 1.6.8l7.6-5.4c.6-.4.6-1.2 0-1.6L6.6 5.8C5.9 5.3 5 5.8 5 6.6z' fill='%23000'/%3E%3Crect x='16.4' y='5.5' width='2.6' height='13' rx='1.3' fill='%23000'/%3E",
      prev: "%3Cpath d='M19 6.6v10.8c0 .8-.9 1.3-1.6.8l-7.6-5.4c-.6-.4-.6-1.2 0-1.6l7.6-5.4c.7-.5 1.6 0 1.6.8z' fill='%23000'/%3E%3Crect x='5' y='5.5' width='2.6' height='13' rx='1.3' fill='%23000'/%3E",
      shuffle: "%3Cpath d='M3 17.6h2c1.6 0 3-.8 3.9-2.1l5.4-7.9c.9-1.3 2.3-2.1 3.9-2.1H20M17.4 3.2l2.8 2.4-2.8 2.4M3 6.4h2c1.6 0 3 .8 3.9 2.1l.8 1.2M14.3 14.3l.8 1.2c.9 1.3 2.3 2.1 3.9 2.1h1M17.4 15.2l2.8 2.4-2.8 2.4' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E",
      repeat: "%3Cpath d='M17.4 2.9l2.8 2.6-2.8 2.6M3.8 11.3V10a4.5 4.5 0 0 1 4.5-4.5h11.9M6.6 21.1l-2.8-2.6 2.8-2.6M20.2 12.7V14a4.5 4.5 0 0 1-4.5 4.5H3.8' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E",
      down: "%3Cpath d='M6 9l6 6 6-6' fill='none' stroke='%23000' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/%3E",
      list: "%3Cpath d='M4 6h16M4 12h10M4 18h10M17 14v6l4-3z' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E",
      video: "%3Crect x='3' y='6' width='13' height='12' rx='2' fill='none' stroke='%23000' stroke-width='2'/%3E%3Cpath d='M16 10l5-3v10l-5-3z' fill='none' stroke='%23000' stroke-width='2' stroke-linejoin='round'/%3E",
      search: "%3Ccircle cx='11' cy='11' r='7' fill='none' stroke='%23000' stroke-width='2'/%3E%3Cpath d='M20 20l-4-4' stroke='%23000' stroke-width='2' stroke-linecap='round'/%3E",
      note: "%3Cpath d='M9 18V5l12-2v13' fill='none' stroke='%23000' stroke-width='2' stroke-linejoin='round'/%3E%3Ccircle cx='6' cy='18' r='3' fill='none' stroke='%23000' stroke-width='2'/%3E%3Ccircle cx='18' cy='16' r='3' fill='none' stroke='%23000' stroke-width='2'/%3E",
      more: "%3Ccircle cx='12' cy='5' r='2' fill='%23000'/%3E%3Ccircle cx='12' cy='12' r='2' fill='%23000'/%3E%3Ccircle cx='12' cy='19' r='2' fill='%23000'/%3E",
      moon: "%3Cpath d='M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z' fill='none' stroke='%23000' stroke-width='2' stroke-linejoin='round'/%3E",
      drag: "%3Cpath d='M5 9h14M5 15h14' stroke='%23000' stroke-width='2' stroke-linecap='round'/%3E",
      add: "%3Cpath d='M4 6h12M4 12h12M4 18h8M18 15v6M15 18h6' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round'/%3E",
      person: "%3Ccircle cx='12' cy='8' r='4' fill='none' stroke='%23000' stroke-width='2'/%3E%3Cpath d='M4 21a8 8 0 0 1 16 0' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round'/%3E",
      close: "%3Cpath d='M6 6l12 12M18 6L6 18' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round'/%3E",
      trash: "%3Cpath d='M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E",
      qend: "%3Cpath d='M4 6h16M4 11h16M4 16h8M18 13v8M15.5 18.5 18 21l2.5-2.5' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E",
      plus: "%3Cpath d='M12 5v14M5 12h14' fill='none' stroke='%23000' stroke-width='2.2' stroke-linecap='round'/%3E",
      info: "%3Ccircle cx='12' cy='12' r='9' fill='none' stroke='%23000' stroke-width='2'/%3E%3Cpath d='M12 11v6M12 7.5v.5' stroke='%23000' stroke-width='2.2' stroke-linecap='round'/%3E",
      chat: "%3Cpath d='M4 5h16v11H9l-5 4z' fill='none' stroke='%23000' stroke-width='2' stroke-linejoin='round'/%3E",
      thumb: "%3Cpath d='M7 10v10H3V10zM9 20V10l4.5-7c1.3 0 2.2 1.1 1.9 2.4L14.6 9H20c1.1 0 1.9 1 1.7 2.1l-1.5 7.2c-.2.9-1 1.7-2 1.7z' fill='none' stroke='%23000' stroke-width='1.8' stroke-linejoin='round'/%3E",
      dl: "%3Cpath d='M12 4v10M7 10l5 5 5-5M5 20h14' fill='none' stroke='%23000' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/%3E",
      tune: "%3Cpath d='M4 7h10M18 7h2M4 17h4M12 17h8' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round'/%3E%3Ccircle cx='16' cy='7' r='2' fill='none' stroke='%23000' stroke-width='2'/%3E%3Ccircle cx='10' cy='17' r='2' fill='none' stroke='%23000' stroke-width='2'/%3E",
      heart: "%3Cpath d='M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z' fill='none' stroke='%23000' stroke-width='2' stroke-linejoin='round'/%3E",
      heartf: "%3Cpath d='M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z' fill='%23000'/%3E",
      mix: "%3Ccircle cx='9' cy='12' r='5' fill='none' stroke='%23000' stroke-width='2'/%3E%3Ccircle cx='15' cy='12' r='5' fill='none' stroke='%23000' stroke-width='2'/%3E",
      share: "%3Cpath d='M12 3v12M7 8l5-5 5 5M5 14v5h14v-5' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E",
      lyric: "%3Cpath d='M4 6h12M4 11h9M4 16h6' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round'/%3E%3Cpath d='M18 9v8' stroke='%23000' stroke-width='2' stroke-linecap='round'/%3E%3Ccircle cx='16' cy='17' r='2' fill='none' stroke='%23000' stroke-width='2'/%3E",
      back: "%3Cpath d='M15 5l-7 7 7 7' fill='none' stroke='%23000' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/%3E",
      check: "%3Cpath d='M5 12.5l4.5 4.5L19 7.5' fill='none' stroke='%23000' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/%3E"
    };
    return "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E" + P[name] + '%3C/svg%3E';
  }
  // ---- 곡 정보 다듬기: 제목의 (Official MV)·[MV] 같은 꼬리를 떼고, '가수 - 제목'이면 나눔 ----
  function gmClean(title, ch) {
    var t = String(title || '').replace(/^\s*[\[【][^\]】]{1,20}[\]】]\s*/, '') // 앞의 [MV]·【MV】
      .replace(/\s*[\(\[【](?:[^\)\]】]*?(?:official|m\/?v|music video|lyric|audio|visualizer|performance|teaser|가사|뮤직비디오|special|clip)[^\)\]】]*)[\)\]】]/gi, '')
      .replace(/\s*\|.*$/, '')
      .replace(/\s+(?:official\s+)?(?:m\/?v|music video|audio|video|lyric video|visualizer)\s*$/i, '').trim();
    var a = String(ch || '').replace(/\s*-\s*Topic$/i, '').replace(/\s*(official|vevo)\s*$/i, '').trim();
    var unq = function (x) { var u = /^['‘"“](.+)['’"”]$/.exec(x); return u ? u[1].trim() : x; };
    // '가수 - 제목', '가수 _ 제목'
    var m = /^(.{1,40}?)\s+[-–_]\s+(.+)$/.exec(t);
    var parsed = false;
    if (m) { a = m[1].trim(); t = unq(m[2].trim()); parsed = true; }
    else {
      // RESCENE (리센느) 'With' → 가수 RESCENE (리센느), 제목 With. 제목 안 따옴표(You’re)가 있어도 맨 끝 따옴표까지
      var q = /^(.{1,40}?)\s*['‘"“](.+)['’"”]\s*$/.exec(t);
      if (q && q[1].trim()) { a = q[1].trim(); t = q[2].trim(); parsed = true; }
    }
    return { title: t || String(title || ''), artist: a, parsed: parsed };
  }
  function gmSecs(len) { return len ? String(len).split(':').reduce(function (s, n) { return s * 60 + (+n || 0); }, 0) : 0; }
  function gmItems(json) {
    var out = [], cont = null, seen = {};
    (function walk(o, d) {
      if (!o || typeof o !== 'object' || d > 24) return;
      if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) walk(o[i], d + 1); return; }
      for (var k in o) {
        var v = o[k];
        if (k === 'lockupViewModel' && v && v.contentId && /VIDEO/.test(v.contentType || 'VIDEO')) {
          var md = v.metadata && v.metadata.lockupMetadataViewModel;
          var title = md && md.title && md.title.content;
          var part = md && md.metadata && md.metadata.contentMetadataViewModel && md.metadata.contentMetadataViewModel.metadataRows;
          var ch = part && part[0] && part[0].metadataParts && part[0].metadataParts[0] && part[0].metadataParts[0].text && part[0].metadataParts[0].text.content;
          var lm = /"text":"(\d+:\d\d(?::\d\d)?)"/.exec(JSON.stringify(v.contentImage || {}));
          var rows2 = part && part[1] && part[1].metadataParts ? part[1].metadataParts.map(function (p) { return p && p.text && p.text.content || ''; }).join(' ') : '';
          if (title && !seen[v.contentId]) { seen[v.contentId] = 1; out.push(gmMake(v.contentId, title, ch, lm && lm[1], rows2, rows2)); }
          continue;
        }
        if ((k === 'videoWithContextRenderer' || k === 'videoRenderer' || k === 'compactVideoRenderer' || k === 'playlistVideoRenderer' || k === 'playlistPanelVideoRenderer') && v && v.videoId) {
          var nav = v.navigationEndpoint || {};
          if (!nav.reelWatchEndpoint && !seen[v.videoId]) { seen[v.videoId] = 1; out.push(gmMake(v.videoId, recText(v.headline || v.title), recText(v.shortBylineText || v.longBylineText || v.ownerText), recText(v.lengthText), recText(v.viewCountText || v.shortViewCountText), recText(v.publishedTimeText))); }
          continue;
        }
        if (k === 'continuationCommand' && v && v.token && !cont) cont = v.token;
        walk(v, d + 1);
      }
    })(json, 0);
    return { items: out, cont: cont };
  }
  function gmMake(id, title, ch, len, views, age) {
    var c = gmClean(title, ch);
    var o = { id: id, title: c.title, artist: c.artist || String(ch || ''), raw: String(title || ''), ch: String(ch || ''), len: len || '', secs: gmSecs(len), ap: !!c.parsed };
    var vw = gmViews(views); if (vw >= 0) o.views = vw;
    var ag = gmAge(age); if (ag >= 0) o.age = ag;
    return o;
  }
  // '조회수 52만회' · '1.2M views' → 수 (없으면 -1)
  function gmViews(t) {
    var m = /([\d.,]+)\s*(천|만|억|K|M|B)?\s*(?:회|views?)/i.exec(String(t || '')); if (!m) return -1;
    var n = parseFloat(m[1].replace(/,/g, '')), u = (m[2] || '').toUpperCase();
    return Math.round(n * ({ '천': 1e3, '만': 1e4, '억': 1e8, K: 1e3, M: 1e6, B: 1e9 }[u] || 1));
  }
  // '3일 전' · '2 weeks ago' → 지난 초 (없으면 -1)
  function gmAge(t) {
    var m = /(\d+)\s*(초|분|시간|일|주|개월|달|년|second|minute|hour|day|week|month|year)/i.exec(String(t || '')); if (!m) return -1;
    var k = m[2].toLowerCase(), u = { '초': 1, second: 1, '분': 60, minute: 60, '시간': 3600, hour: 3600, '일': 86400, day: 86400, '주': 604800, week: 604800, '개월': 2592000, '달': 2592000, month: 2592000, '년': 31536000, year: 31536000 }[k] || 0;
    return (+m[1]) * u;
  }
  // 음악다운 길이만 (1분 30초 ~ 12분): 검색 결과의 쇼츠·몇 시간짜리 모음 영상 제외
  function gmSongLike(it) { return !it.secs || (it.secs >= 90 && it.secs <= 720); }
  // ---- 데이터 받기 (계정 정보 없이: 둘러보기 기록·추천 학습에 흔적을 남기지 않음) ----
  function gmPlaylist(listId, max) {
    var all = [];
    function step(body, n) {
      return yti('browse', body).then(function (j) {
        var r = gmItems(j);
        r.items.forEach(function (x) { if (all.length < max) all.push(x); });
        if (r.cont && all.length < max && n < 8) return step({ continuation: r.cont }, n + 1);
        return all;
      });
    }
    return step({ browseId: 'VL' + listId }, 0);
  }
  function gmSearch(q, sp) {
    return yti('search', { query: q, params: sp || 'EgIQAQ%3D%3D' }).then(function (j) { return gmItems(j).items.filter(gmSongLike); });
  }
  // 노래 찾기: 4분 이하·4~20분 영상을 따로 찾아 번갈아 합침 (그냥 찾으면 몇 시간짜리 모음 영상이 대부분이라 장르 목록이 거의 비었음 — 실제 사이트 검사)
  function gmSearchPage(q, sp, cont) {
    return yti('search', cont ? { continuation: cont } : { query: q, params: sp }).then(function (j) { var r = gmItems(j); if (!cont) { var cq = gmCorrected(j); if (cq) (GM.scorr = GM.scorr || {})[q] = cq; } return { items: r.items.filter(gmSongLike), cont: r.cont }; });
  }
  // 한 필터로 여러 묶음 (pages 만큼). 마지막 다음 묶음 토큰도 돌려줌 (더 불러오기용)
  function gmSearchDeep(q, sp, pages, cont0) {
    var all = [], seen = {};
    function step(cont, n) {
      return gmSearchPage(q, sp, cont).then(function (r) {
        r.items.forEach(function (x) { if (!seen[x.id]) { seen[x.id] = 1; all.push(x); } });
        if (r.cont && n + 1 < pages) return step(r.cont, n + 1);
        return { items: all, cont: r.cont || null };
      });
    }
    return step(cont0 || null, 0).catch(function () { return { items: all, cont: null }; });
  }
  function gmAlt(a, b) { var out = [], seen = {}, i = 0; while (i < a.length || i < b.length) { [a[i], b[i]].forEach(function (x) { if (x && !seen[x.id]) { seen[x.id] = 1; out.push(x); } }); i++; } return out; }
  var GM_SP = ['EgQQARgB', 'EgQQARgD']; // 4분 이하 · 4~20분
  var GM_NOISE = /직캠|fancam|리액션|reaction|반응|인터뷰|interview|수상|소감|speech|비하인드|behind|예능|몰아보기|모음|full\s?concert|콘서트|concert|뉴스|news|눈길|논란|근황|폭로|충격|진실|다큐|해명|사건|댓글|노래방|karaoke|\bmr\b|\binst\b|playlist|플레이리스트|연속\s?듣기|\d+\s?시간|#|@|…|\?!|!!|\bep\.?\s?\d|\d+\s?회(?![가-힣])|자막|sub\b|해외반응|분석/i;
  function gmNormQ(x) { return String(x || '').toLowerCase().replace(/[\s\-_.·()\[\]'"]/g, ''); }
  // 점수: 공식 음원·공식 채널·'가수 - 제목'·짧은 제목은 위로, 뉴스·예능·직캠·모음은 아래로 (같은 점수는 원래 순서)
  function gmRank(list, q) {
    var nq = gmNormQ(q);
    return list.map(function (x, i) {
      var ch = String(x.ch || ''), raw = String(x.raw || x.title || ''), sc = 0;
      if (/-\s*Topic$/i.test(ch)) sc += 4;
      if (/vevo$|official|공식/i.test(ch)) sc += 2;
      if (nq && (gmNormQ(ch).indexOf(nq) !== -1 || gmNormQ(x.artist).indexOf(nq) !== -1)) sc += 2;
      if (/\s[-–]\s|['‘"“].+['’"”]|\b(m\/?v|official|audio|lyrics?|가사)\b/i.test(raw)) sc += 1;
      if (raw.length <= 40) sc += 1; else if (raw.length > 70) sc -= 2;
      if (GM_NOISE.test(raw)) sc -= 5;
      return { x: x, s: sc, i: i };
    }).sort(function (a, b) { return b.s - a.s || a.i - b.i; }).map(function (o) { return o.x; });
  }
  // 한글·영어 이름 짝 배우기: 검색 결과 제목·채널의 '기립 (GiiiRIP)', 'BIGBANG (빅뱅)' 같은 괄호 → 빅뱅 ↔ bigbang, 기립 ↔ giiirip
  var GM_HAN = /[가-힣]/, GM_LAT = /[a-z]/;
  var GM_ALIAS_SKIP = /lyrics?|가사|ver|live|라이브|커버|cover|feat|원곡|^mv$|official|audio|가수전|방송|\d{4}/;
  function gmAliasLearn(al, list) {
    var add = function (a, b) {
      a = gmNorm(a); b = gmNorm(b);
      if (!a || !b || a === b || a.length > 24 || b.length > 24) return;
      if (!((GM_HAN.test(a) && GM_LAT.test(b)) || (GM_LAT.test(a) && GM_HAN.test(b)))) return; // 한글 ↔ 영어 짝만
      if (GM_ALIAS_SKIP.test(a) || GM_ALIAS_SKIP.test(b)) return; // '밤편지 [가사/Lyrics]' 같은 꼬리표
      // 두 번 넘게 나온 짝만 씀 (한 영상 제목의 우연한 괄호로 '밤편지 ↔ IU' 같은 엉뚱한 짝이 생겼었음 — 실제 사이트)
      var c = al['#c'] || (al['#c'] = {}), k = a < b ? a + '|' + b : b + '|' + a;
      c[k] = (c[k] || 0) + 1;
      if (c[k] < 2) return;
      (al[a] = al[a] || {})[b] = 1; (al[b] = al[b] || {})[a] = 1;
    };
    list.forEach(function (x) {
      [x.raw, x.ch].forEach(function (t) {
        var re = /([^()\[\]【】「」'"‘’“”|ㅣ\/:,_\-–]{1,40})[(\[]([^()\[\]]{1,30})[)\]]/g, m;
        t = String(t || '');
        while ((m = re.exec(t))) add(m[1], m[2]);
      });
    });
    return al;
  }
  function gmHas(text, tok, al) {
    if (text.indexOf(tok) !== -1) return true;
    var a = al[tok]; if (!a) return false;
    for (var k in a) if (text.indexOf(k) !== -1) return true;
    return false;
  }
  // 낱말 단위로 맞추기: '기립'은 '기립 (GiiiRIP)'에는 맞고 '기립성 저혈압'·'기립경 검사'에는 안 맞음. 띄어 쓴 '좋은 날'은 '좋은날'과 맞음
  function gmWords(t) { return String(t || '').toLowerCase().split(/[^0-9a-z가-힣]+/).filter(Boolean); }
  function gmHasW(words, tok, al) {
    var alt = al[tok] || {};
    for (var i = 0; i < words.length; i++) {
      var acc = '';
      for (var j = i; j < words.length && j < i + 5; j++) {
        if (words[j] === '|') break;
        acc += words[j];
        if (acc === tok || alt[acc]) return true;
        if (acc.length > 32) break;
      }
    }
    return false;
  }
  var GM_NOISE2 = /의혹|표절|리뷰|review|음감회|해석|tutorial|튜토리얼|강좌|배우기|악보|레슨|lesson|\btabs?\b|[★☆]{2}|기타\s?\d{2,}|다이어트|챌린지|challenge|축가|히든싱어|패러디|parody|먹방|브이로그|vlog|unboxing|언박싱|close\s?up|직캠/i;
  var GM_VARIANT = /원곡|original song|cover|커버|\b\d{6}\b|mama|in osaka|lyrics?|가사|버전|version|award|어워즈|시상식|축하공연|festival|가요제|가요대축제|performance|퍼포먼스|\bver\b|remix|리믹스|cover|커버|inst|instrumental|orchestra|오케스트라|국악|piano|피아노|acoustic|어쿠스틱|sped|slowed|reverb|nightcore|8d|loop|반복|1시간|1hour|live|라이브|무대|stage|edit|mashup|매시업/i;
  // 노래가 아닌 영상 (가수 채널의 예능·브이로그·촬영 안내 등, 2026-12-01 검색 점검: aespa 검색 3·4위가 11분짜리 예능)
  var GM_NONSONG = /camera\s?work|guide\b|가이드|behind|비하인드|teaser|티저|trailer|트레일러|예고|vlog|브이로그|\bep\.?\s?\d|episode|에피소드|reaction|리액션|챌린지|challenge|interview|인터뷰|asmr|unboxing|언박싱|making|메이킹|weverse|위버스|q\s?&\s?a|팬싸|fansign|자컨|recording\s+behind|1초\s?듣고|맞히기|퀴즈|quiz/i;
  function gmMinusQ(t, q) { String(q || '').split(/\s+/).forEach(function (w) { if (w.length >= 2) t = t.split(new RegExp(w.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'), 'gi')).join(' '); }); return t; }
  function gmNonSong(x, q) {
    var t = gmMinusQ(String(x.raw || x.title || ''), q);
    if (GM_NONSONG.test(t)) return true;
    // 7분 넘고 문장 같은 한글 제목(물음표·느낌표)이면 예능 영상 (메들리·콘서트는 무대로 따로)
    return (x.secs || 0) > 420 && /[?？!]/.test(t) && /[가-힣]/.test(t);
  }
  // 곡 종류: 무대(방송·공연·시상식) · 커버(다른 사람이 부름·연주·리믹스). 결과에 작은 표시로 보이고 원곡 아래로
  var GM_LIVEK = /performance|퍼포먼스|무대|\bstage\b|\blive\b|라이브|awards?|어워즈|시상식|count\s?down|가요대축제|가요대전|가요제|인기가요|음악중심|뮤직뱅크|music\s?bank|엠카|show\s?champion|쇼챔|the\s?show|더쇼|콘서트|concert|festival|페스티벌|fancam|직캠|교차편집|tour\b|투어|방송|\bjtbc\b|\bkbs\b|\bmbc\b|\bsbs\b|mnet/i;
  var GM_COVERK = /cover|커버|covered|노래방|karaoke|piano|피아노|guitar|기타\s?연주|연주|\bdrum|드럼|instrumental|\binst\b|remix|rem\/?x|리믹스|sped\s?up|slowed|nightcore|ai\s?cover|골든걸스|원곡\s?:/i;
  function gmKindOf(x, q) { var t = gmMinusQ(String(x.raw || x.title || ''), q); return GM_COVERK.test(t) ? 'cover' : GM_LIVEK.test(t) ? 'live' : ''; }
  // 한글 자모로 나눈 글자 거리 (아이율 ↔ 아이유 = 1, 뉴진즈 ↔ 뉴진스 = 1)
  function gmJamo(s) { var out = []; String(s || '').split('').forEach(function (c) { var k = c.charCodeAt(0) - 0xAC00; if (k >= 0 && k < 11172) { out.push('i' + Math.floor(k / 588), 'm' + Math.floor((k % 588) / 28)); if (k % 28) out.push('f' + (k % 28)); } else out.push(c); }); return out; }
  function gmEdit(a, b) { var A = gmJamo(a), B = gmJamo(b), d = [], i, j; for (i = 0; i <= A.length; i++) { d[i] = [i]; } for (j = 0; j <= B.length; j++) d[0][j] = j; for (i = 1; i <= A.length; i++) for (j = 1; j <= B.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1)); return d[A.length][B.length]; }
  // 결과 낱말 중 검색어와 가장 비슷한 것 (유튜브가 교정을 안 줄 때: '아이율' → 결과에 많이 나온 '아이유'). 두 번 넘게 나오고 거리 2 이하
  function gmGuessWord(q, list) {
    var qn = gmNorm(q); if (qn.length < 2) return '';
    var cnt = {};
    list.slice(0, 40).forEach(function (x) { var seen = {}; gmWords(String(x.raw || x.title || '') + ' ' + (x.artist || '') + ' ' + (x.ch || '')).forEach(function (w) { if (w.length >= 2 && !seen[w]) { seen[w] = 1; cnt[w] = (cnt[w] || 0) + 1; } }); });
    var best = '', bd = 99;
    Object.keys(cnt).forEach(function (w) {
      if (cnt[w] < 2 || w === qn || Math.abs(w.length - qn.length) > 1) return;
      var d = gmEdit(qn, w); if (d < bd || (d === bd && cnt[w] > cnt[best])) { bd = d; best = w; }
    });
    return bd <= (qn.length >= 4 ? 2 : 1) ? best : '';
  }
  // 장르·무드 낱말이면 그 장르 목록으로 ('발라드'·'드라마 OST'·'카페 음악'을 그냥 찾으면 예능 클립·퀴즈 영상이 나왔음)
  var GM_GALIAS = { '락': '록', 'rock': '록', 'hiphop': '힙합', 'rnb': 'R&B', 'jazz': '재즈', 'classic': '클래식', 'lofi': '로파이', 'pop': '팝송', '팝': '팝송', 'kpop': '댄스', '아이돌': '댄스', 'ost': 'OST', '드라마ost': 'OST', '영화ost': 'OST', 'ballad': '발라드', 'trot': '트로트', 'indie': '인디', 'dance': '댄스' };
  function gmGenreOf(q) {
    var n = gmNorm(String(q || '').replace(/\s*(노래|음악|곡|플리|플레이리스트|모음|추천|songs?|music|playlist)\s*$/i, ''));
    if (!n) return null;
    var g = GM_GENRES.filter(function (x) { return gmNorm(x[0]) === n; })[0];
    if (!g && GM_GALIAS[n]) g = GM_GENRES.filter(function (x) { return x[0] === GM_GALIAS[n]; })[0];
    if (g) return { name: g[0], q: g[0] + ' 노래', mood: false };
    var m = gmMoods().filter(function (x) { return gmNorm(x[0]) === n || gmNorm(x[2]) === gmNorm(q) || gmNorm(x[0]).replace(/할때|때/g, '') === n.replace(/할때|때/g, ''); })[0];
    return m ? { name: m[0], q: m[2], mood: true } : null;
  }
  // 장르 목록 다듬기: 예능·모음·퀴즈·노래 아닌 영상 빼고, 8분 넘는 것 빼고, 공식 채널 곡을 앞으로 (남는 게 적으면 그대로)
  function gmGenreClean(list) {
    // 모음(Best 100·광고 없이·1시간·플리)·방송 회차('8회'·251107)·길이 없는 생방송도 뺌, 채널 이름도 봄('스브스 예능맛집')
    var COMP = /best\s?\d+|top\s?\d+|광고\s?없|중간\s?광고|추천곡|노래\s?추천|그\s?시절|7080|메들리|medley|24\/7|카페\s?음악|bgm|하루\s?종일|\d+\s?시간|playlist|플레이리스트|플리|모음|\d+\s?회(?![가-힣])|\d{6}|\bep\.?\s?\d/i;
    // (𝐏𝐥𝐚𝐲𝐥𝐢𝐬𝐭 같은 꾸민 글자도 NFKC 로 풀어서 봄)
    list = (list || []).filter(gmNotAi);
    var l = gmPure(list).filter(function (x) { var t = String(x.raw || x.title || '').normalize('NFKC'), c = String(x.ch || ''); return !GM_NOISE.test(t) && !GM_NOISE2.test(t) && !GM_NOISE.test(c) && !COMP.test(t) && !gmNonSong(x) && x.secs > 0 && x.secs <= 480; });
    if (l.length < 3) return gmPure(list); // 거의 다 걸러지면(무드 '카페'처럼 모음 영상뿐) 원래 목록
    var off = l.filter(gmOfficial), rest = l.filter(function (x) { return !gmOfficial(x); });
    return off.length >= 6 ? off.concat(rest) : l;
  }
  // 유튜브가 고친 검색어 ('이것을 찾으셨나요? 뉴진스' · '수정된 검색어에 대한 결과: 블랙핑크')
  function gmCorrected(j) {
    var out = '';
    (function walk(o, d) { if (out || !o || typeof o !== 'object' || d > 24) return; var c = o.didYouMeanRenderer || o.showingResultsForRenderer; if (c && c.correctedQuery) { out = (c.correctedQuery.runs || []).map(function (x) { return x.text; }).join('') || c.correctedQuery.simpleText || ''; return; } for (var k in o) walk(o[k], d + 1); })(j, 0);
    return out.trim();
  }
  // 검색 결과 정확도 순서: 검색어 낱말이 모두 맞는 곡만 (하나도 없으면 원래 방식), 원곡(제목이 검색어와 같음·공식 채널·Topic)이 위, 가사·커버·다른 버전은 그 아래, 뉴스·직캠은 빼거나 맨 아래
  function gmRelevance(list, q, al, strict) {
    var toks = String(q || '').toLowerCase().split(/\s+/).map(gmNorm).filter(Boolean);
    if (!toks.length) return gmRank(list, q);
    // 1) 곡마다 낱말이 어디서 맞는지 (가수 칸 = 채널·가수 이름, 아니면 제목)
    var pre = list.map(function (x) {
      var raw = String(x.raw || x.title || ''), chN = gmNorm(x.ch), arN = gmNorm(x.artist), meta = chN + '|' + arN, all = gmNorm(raw) + '|' + meta;
      var wm = gmWords(String(x.ch || '') + ' ' + String(x.artist || '')), wa = gmWords(raw).concat(['|'], wm);
      var m = {}; toks.forEach(function (t) { m[t] = gmHasW(wm, t, al) ? 'a' : gmHasW(wa, t, al) ? 't' : ''; });
      return { raw: raw, chN: chN, arN: arN, m: m };
    });
    // 2) 가수 낱말: 맞는 곡들 중 40% 넘게 가수 칸에서 맞으면 (빅뱅·아이유·뉴진스). 나머지는 노래 제목 낱말
    var isArt = {};
    toks.forEach(function (t) { var n = 0, na = 0; pre.forEach(function (p) { if (p.m[t]) { n++; if (p.m[t] === 'a') na++; } }); isArt[t] = n > 0 && na / n >= 0.4; });
    var titleQ = toks.some(function (t) { return !isArt[t]; }); // 제목을 찾는 검색 (가수만 찾으면 유튜브 순서를 거의 그대로)
    var scored = list.map(function (x, i) {
      var p = pre[i], raw = p.raw, chN = p.chN, arN = p.arN;
      var hit = toks.filter(function (t) { return p.m[t]; }).length;
      var sc = 0;
      if (titleQ) {
        // 남는 글자: 제목에서 괄호·태그·검색어(와 짝 이름)·가수 이름을 지우고 남은 것 = 원곡과 다른 정도 (0 이면 원곡 그 자체)
        var bare = raw.replace(/[(\[【「][^()\[\]【】「」]*[)\]】」]/g, ' ').replace(/[|ㅣ].*$/, ' ');
        var rest = gmNorm(bare.replace(/official|audio|video|m\/?v|music|lyrics?|가사|뮤직비디오|visualizer|teaser|hd|4k/gi, ' '));
        // 태국어·일본어·중국어 같은 다른 글자 제목은 다른 곡 (gmNorm 은 한글·영어·숫자만 남겨 'Ditto ระฟ้าหล่นสวรรค์'가 'Ditto' 그 자체로 보였음, 2026-12-01)
        var foreign = /[฀-๿؀-ۿЀ-ӿ֐-׿぀-ヿ一-鿿]/;
        if (foreign.test(bare) && !foreign.test(q)) rest += 'xxxx';
        var cut = function (w) { if (w && w.length >= 2) rest = rest.split(w).join(''); };
        toks.forEach(function (t) { cut(t); if (al[t]) Object.keys(al[t]).forEach(cut); });
        [chN, arN].forEach(function (w) { cut(w); if (al[w]) Object.keys(al[w]).forEach(cut); });
        cut(gmNorm(String(x.ch || '').replace(/\s*-\s*Topic$/i, '')));
        gmWords(String(x.ch || '') + ' ' + String(x.artist || '')).forEach(function (w) { if (w !== 'topic') { cut(w); if (al[w]) Object.keys(al[w]).forEach(cut); } }); // 'NewJeans (뉴진스)'처럼 낱말로 나뉜 가수 이름
        var lyr = /lyrics?|가사/i.test(raw), vari = GM_VARIANT.test(raw.replace(/lyrics?|가사/gi, ''));
        if (!rest.length) sc += vari ? 3 : lyr ? 6 : 9; // 원곡 > 원곡 가사 영상 > 다른 버전
        else if (rest.length <= 4) sc += vari ? 1 : 3;
        sc -= Math.min(8, rest.length / 3);
        if (vari) sc -= 3;
      }
      // 찾는 가수가 제목에만 있고 가수 칸(채널·'가수 - 제목')에 없으면 남이 부른 것일 가능성 (커버·예능)
      toks.forEach(function (t) { if (isArt[t] && p.m[t] === 't') sc -= 4; });
      if (/-\s*Topic$/i.test(x.ch)) sc += 4;
      // 가수 공식 채널: 채널 이름에서 가수 낱말(과 짝 이름)을 지우면 남는 게 없음 (BIGBANG · BIGBANG (빅뱅) · IU Official)
      var chRest = gmNorm(String(x.ch || '').replace(/\s*-\s*Topic$/i, '').replace(/official|vevo|공식/gi, ''));
      var artHit = false;
      toks.forEach(function (t) { if (!isArt[t]) return; [t].concat(al[t] ? Object.keys(al[t]) : []).forEach(function (w) { if (w.length >= 2 && chRest.indexOf(w) !== -1) { chRest = chRest.split(w).join(''); artHit = true; } }); });
      if (artHit && chRest.length <= 2) sc += 4;
      var isOff = gmOfficial(x) || (artHit && chRest.length <= 2);
      if (/vevo$|official|공식/i.test(x.ch)) sc += 2;
      if (/official\s*(audio|m\/?v|video)|\bm\/?v\b|뮤직비디오/i.test(raw)) sc += 1;
      // 많이 들은 곡이 원곡일 가능성: 곡 제목을 찾을 때는 더 크게 (2026-12-01 점검: 'APT.'·'Golden'·'Ditto' 원곡이 커버·리액션·같은 제목 다른 곡보다 아래였음)
      if (x.views > 0) sc += titleQ ? Math.min(9, Math.max(0, (Math.log(x.views) / Math.LN10 - 4) * 1.6)) : Math.min(3, Math.max(0, Math.log(x.views) / Math.LN10 - 4));
      // 제목에 검색어가 그대로 있음 (짝 이름으로만 맞은 '아파트'보다 'APT.'가 위)
      // 짝 이름으로만 맞으면(APT. 를 찾았는데 '아파트') 조금 아래로
      if (titleQ) toks.forEach(function (t) { if (isArt[t] || !p.m[t]) return; if (gmWords(raw).some(function (w) { return gmNorm(w) === t; }) || gmNorm(raw).indexOf(t) >= 0) sc += 2; else sc -= 3; });
      var kind = gmKindOf(x, q), nonsong = gmNonSong(x, q);
      if (kind === 'live') sc -= 4; if (kind === 'cover') sc -= 5; if (nonsong) sc -= 10;
      var noise = GM_NOISE.test(raw) || GM_NOISE2.test(raw); if (noise) sc -= 8;
      if (gmOffOn() && isOff) sc += 3;
      return { x: x, s: sc, i: i, hit: hit, noise: noise || nonsong, kind: kind, off: isOff, rest: titleQ ? rest.length : 0, vari: titleQ ? vari : false, both: titleQ && toks.every(function (t) { return isArt[t] || !al[t] || Object.keys(al[t]).some(function (k) { return gmHasW(gmWords(raw), k, {}); }) && gmHasW(gmWords(raw), t, {}); }), ar: [chN, arN, gmNorm(String(x.ch || '').replace(/\s*-\s*Topic$/i, '').replace(/\s*[\[(].*$/, ''))] };
    });
    var full = scored.filter(function (o) { return o.hit === toks.length; });
    if (!full.length) return strict ? [] : gmRank(list, q); // 이름 짝을 못 배운 경우 등: 예전 방식 (더 불러오기는 빈 목록)
    var clean = full.filter(function (o) { return !o.noise; });
    if (clean.length >= 5) full = clean; // 노래가 충분하면 뉴스·직캠·반응 영상은 뺌
    var crew = null, inCrew = function () { return true; };
    if (titleQ) {
      crew = {};
      full.forEach(function (o) { if (!o.rest && !o.vari && !o.noise) o.ar.forEach(function (a) { if (a && a.length >= 2) crew[a] = 1; }); });
      inCrew = function (o) { return o.ar.some(function (a) { if (!a) return false; for (var c in crew) if (a === c || a.indexOf(c) !== -1 || c.indexOf(a) !== -1) return true; return false; }); };
      var song = full.filter(function (o) { return inCrew(o) || o.both || o.rest <= 4; });
      if (song.length >= 3) full = song;
    }
    // 공식 음원 먼저: 제목(한글·영어 짝 포함)과 가수가 같은 곡의 공식본이 있을 때만 그 곡의 일반 업로드(가사 영상·다시 올린 것)를 뺌.
    // 다른 곡·라이브·커버 같은 다른 버전·공식본이 없는 곡은 그대로 (노래가 갑자기 많이 사라지지 않게)
    if (gmOffOn()) {
      // 곡 이름만: 괄호(겹친 것까지)·'|' 뒤·가사/Lyrics/MV 같은 꼬리표를 걷어냄
      var core = function (o) {
        var t = String(o.x.title || ''), p0;
        do { p0 = t; t = t.replace(/[(\[【「][^()\[\]【】「」]*[)\]】」]/g, ' '); } while (t !== p0);
        return gmNorm(t.replace(/[|ㅣ].*$/, '').replace(/color\s*coded.*$|lyrics?|가사|official|audio|video|m\/?v|visualizer|\bhd\b|4k/gi, ' '));
      };
      var alt = function (t) { var r = {}; if (!t) return r; r[t] = 1; if (al[t]) for (var k in al[t]) r[k] = 1; return r; };
      var aw = function (o) {
        var r = {};
        gmWords(String(o.x.artist || '') + ' ' + String(o.x.ch || '').replace(/\s*-\s*Topic$/i, '')).forEach(function (w) {
          if (w.length < 2 || w === 'official' || w === 'topic') return;
          r[w] = 1; if (al[w]) for (var k in al[w]) r[k] = 1;
        });
        return r;
      };
      var offs = full.filter(function (o) { return o.off; }).map(function (o) { return { t: alt(core(o)), a: aw(o) }; });
      if (offs.length) {
        var kept = full.filter(function (o) {
          if (o.off || GM_VARIANT.test(String(o.x.raw || '').replace(/lyrics?|가사/gi, ''))) return true;
          var ct = core(o), a = aw(o);
          if (!ct) return true;
          return !offs.some(function (p) {
            // 제목에 가수 이름이 들어 있으면 떼고(그것도 같은 가수라는 뜻), 남은 것이 그 곡 이름(한글·영어 짝)뿐이면 같은 곡
            var r = ct, inTitle = false, k;
            for (k in p.a) if (k.length >= 2 && r.indexOf(k) !== -1) { inTitle = true; r = r.split(k).join(''); }
            for (k in p.t) if (k) r = r.split(k).join('');
            if (r !== '' || ct === r) return false;
            if (inTitle) return true;
            for (k in a) if (p.a[k]) return true;
            return false;
          });
        });
        if (kept.length) full = kept;
      }
    }
    full.forEach(function (o) { var k = o.kind; if (!k && titleQ && crew && Object.keys(crew).length && Object.keys(crew).length <= 3 && !inCrew(o) && !o.off && o.rest <= 2) { k = 'cover'; o.s -= 5; } o.x.kind = k || ''; });
    return full.sort(function (a, b) { return b.s - a.s || a.i - b.i; }).map(function (o) { return o.x; });
  }
  // 정렬 필터: 정확도(위 순서 그대로) · 최신순 · 조회수순 (정보가 없는 곡은 뒤로, 같으면 정확도 순)
  var GM_SORTS = [['rel', '정확도순'], ['new', '최신순'], ['view', '조회수순']];
  function gmSortList(rel, k) {
    if (k !== 'new' && k !== 'view') return rel.slice();
    return rel.map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) {
      var va = k === 'new' ? a.x.age : a.x.views, vb = k === 'new' ? b.x.age : b.x.views;
      var ha = va != null, hb = vb != null;
      if (ha !== hb) return ha ? -1 : 1;
      if (ha && va !== vb) return k === 'new' ? va - vb : vb - va;
      return a.i - b.i;
    }).map(function (o) { return o.x; });
  }
  // 노래 찾기: 4분 이하·4~20분 영상을 따로 찾아 번갈아 합침 (그냥 찾으면 몇 시간짜리 모음 영상이 대부분이라 장르 목록이 거의 비었음 — 실제 사이트 검사).
  // pages: 필터마다 몇 묶음까지 (검색 화면 3, 장르·가수 1). 다음 묶음 토큰은 GM.sconts[q] 에 (끝까지 내리면 더 불러오기)
  function gmSearchSongs(q, pages) {
    return Promise.all(GM_SP.map(function (sp) { return gmSearchDeep(q, sp, pages || 1); })).then(function (r) {
      (GM.sconts = GM.sconts || {})[q] = [r[0].cont, r[1].cont];
      return gmAlt(r[0].items, r[1].items);
    });
  }
  function gmSearchMore(q) {
    var c = (GM.sconts || {})[q]; if (!c || (!c[0] && !c[1])) return Promise.resolve([]);
    return Promise.all(GM_SP.map(function (sp, i) { return c[i] ? gmSearchDeep(q, sp, 2, c[i]) : Promise.resolve({ items: [], cont: null }); })).then(function (r) {
      GM.sconts[q] = [r[0].cont, r[1].cont];
      return gmAlt(r[0].items, r[1].items);
    });
  }
  // 장르·무드 목록 (2026-12-13 사용자: '신나는' 곡이 너무 적음): 유튜브 뮤직이 직접 고른 그 분위기 재생목록(RDCLAK…, 목록마다 50~150곡)
  // 앞 4개를 번갈아 섞고 + 예전 검색 결과. 재생목록 찾기는 유튜브 뮤직 '추천 재생목록' 검색(로그인 없이), 곡 받기는 모바일 browse(gmPlaylist).
  // 다른 나라 묶음(룩퉁·아랍·발리우드…)·가수 한 명 묶음(Presenting …)은 뺌. 못 받으면 예전처럼 검색만
  var GM_PL_OFF = /룩퉁|아랍|발리우드|인도|홍콩|대만|태국|베트남|인도네시아|필리핀|튀르키예|터키|러시아|브라질|sertanejo|bossa|아프로|펀자브|j-?pop|중국|c-?pop|^presenting\s/i;
  function gmMoodPls(q) {
    var kw = String(q || '').replace(/\s*(노래|캐롤)$/, '') || q;
    return ytm('search', { query: kw, params: 'EgeKAQQoADgBagwQDhAKEAMQBRAJEAQ%3D' }).then(function (j) {
      var out = [];
      (function walk(o, d) {
        if (!o || typeof o !== 'object' || d > 40) return;
        var x = o.musicResponsiveListItemRenderer;
        if (x) {
          var id = (/"browseId":"VL(RDCLAK[\w-]+)"/.exec(JSON.stringify(x)) || [])[1], t = ytmText(((x.flexColumns || [])[0] || {}).musicResponsiveListItemFlexColumnRenderer);
          if (id && !GM_PL_OFF.test(t)) out.push({ id: id, t: t });
          return;
        }
        for (var k in o) walk(o[k], d + 1);
      })(j, 0);
      return out;
    });
  }
  function gmGenreSongs(q) {
    var pls = gmMoodPls(q).then(function (pl) {
      // 국내 묶음 먼저 (해외 장르 팝송·재즈·클래식·로파이는 그대로): '잔잔한'이 해외 재즈·캐롤뿐이었음
      if (!/^(팝송|재즈|클래식|로파이)/.test(q)) { var kr = /국내|가요|케이팝|k-?pop|한국|트로트/i; pl = pl.filter(function (p) { return kr.test(p.t); }).concat(pl.filter(function (p) { return !kr.test(p.t); })); }
      return Promise.all(pl.slice(0, 4).map(function (p) { return gmPlaylist(p.id, 50).catch(function () { return []; }); }));
    }).catch(function () { return []; });
    return Promise.all([pls, gmSearchSongs(q).catch(function () { return []; })]).then(function (r) {
      var lists = r[0].filter(function (l) { return l && l.length; }), mix = [];
      for (var i = 0; lists.some(function (l) { return i < l.length; }); i++) lists.forEach(function (l) { if (l[i]) mix.push(l[i]); });
      var all = gmDedupe(mix.concat(r[1]));
      if (!all.length) throw new Error('곡 없음');
      // 같은 가수가 붙어 나오지 않게: 앞 2곡과 같은 가수면 뒤로 미룸
      var out = [], wait = [];
      all.forEach(function (x) {
        var bad = function (y) { var b = gmNorm(y.artist); return !!b && out.slice(-2).some(function (z) { return gmNorm(z.artist) === b; }); };
        while (wait.length && !bad(wait[0])) out.push(wait.shift());
        if (bad(x)) wait.push(x); else out.push(x);
      });
      return out.concat(wait).slice(0, 200);
    });
  }
  // 좋아요한 곡(유튜브 '좋아요 표시한 동영상' LL): 계정이 필요해 페이지의 로그인으로 받음 (SAPISIDHASH). 음악다운 길이만
  function gmAuthHeader() {
    var m = /(?:^|;\s*)(?:__Secure-3PAPISID|SAPISID)=([^;]+)/.exec(document.cookie || '');
    if (!m || !W.crypto || !W.crypto.subtle) return Promise.resolve(null);
    var ts = Math.floor(Date.now() / 1000), src = ts + ' ' + m[1] + ' ' + location.origin;
    return W.crypto.subtle.digest('SHA-1', new TextEncoder().encode(src)).then(function (b) {
      var hex = Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      return 'SAPISIDHASH ' + ts + '_' + hex;
    });
  }
  // 좋아요한 곡 ID (두 웹뷰가 같이 봄): 재생 화면 ♡ 상태를 곡마다 로그인 요청으로 묻지 않으려고 (2026-11-27 사용자: 노래를 들어서 홈 추천이 노래로 바뀜)
  function gmLikedGet() { try { var o = JSON.parse(localStorage.getItem('glide:gmLikedIds') || 'null'); return o && o.ids ? o : null; } catch (e) { return null; } }
  function gmLikedSave(ids) { try { localStorage.setItem('glide:gmLikedIds', JSON.stringify({ t: Date.now(), ids: ids.slice(0, 2000) })); } catch (e) { /* ignore */ } }
  function gmLikedMark(id, on) { var o = gmLikedGet() || { t: Date.now(), ids: [] }; var i = o.ids.indexOf(id); if (on && i < 0) o.ids.unshift(id); if (!on && i >= 0) o.ids.splice(i, 1); gmLikedSave(o.ids); }
  function gmLiked() {
    var c = W.ytcfg;
    if (!c || !c.get || !c.get('LOGGED_IN')) return Promise.resolve(null);
    return gmAuthHeader().then(function (auth) {
      if (!auth) return null;
      return fetch('/youtubei/v1/browse?prettyPrint=false', {
        method: 'POST', credentials: 'include', glideOwn: 1,
        headers: { 'content-type': 'application/json', authorization: auth, 'x-origin': location.origin, 'x-goog-authuser': '0',
          'x-youtube-client-name': String(c.get('INNERTUBE_CONTEXT_CLIENT_NAME') || 2), 'x-youtube-client-version': String(c.get('INNERTUBE_CLIENT_VERSION') || '') },
        body: JSON.stringify({ context: c.get('INNERTUBE_CONTEXT'), browseId: 'VLLL' })
      }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) { var all = gmItems(j).items; gmLikedSave(all.map(function (x) { return x.id; })); return all.filter(gmSongLike); });
    });
  }
  // ---- 재생: 고른 곡부터 목록 끝까지 대기열, 첫 곡은 영상 웹뷰에서 음악으로 ----
  function gmShuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // 첫 곡을 원곡 음원으로 바꿔서 엶 (모르는 곡이면 최대 1.2초만 기다림 — 뮤직비디오 소리가 잠깐 났다가 바뀌지 않게). 나머지는 재생 화면이 미리 바꿈
  function gmAudFirst(x, cb) {
    if (!gmOffOn() || !x || gmAltGet(x.id) || gmAudGet(x.id) !== undefined) { cb(gmAudApply(x)); return; }
    var done = false, fin = function (a) { if (done) return; done = true; cb(a ? Object.assign({}, x, { id: a }) : x); };
    G.setTimeout.call(W, function () { fin(''); }, 1200);
    gmAudFind(x).then(fin, function () { fin(''); });
  }
  // src: 위 줄 출처를 정해 줄 때(막대·위젯 이어 듣기 = 원래 목록의 출처). 없으면 지금 음악 탭 화면으로
  function gmPlay(list, index, shuffle, src) {
    list = (list || []).filter(function (x) { return x && /^[\w-]{11}$/.test(x.id); }).map(gmAltApply).map(gmAudApply); // 한국에서 막힌 곡은 기억해 둔 같은 곡의 다른 영상, 뮤직비디오는 기억해 둔 원곡
    if (!list.length) return;
    if (src === undefined) src = gmSrcName(list); // 누르는 순간의 화면 (음원 짝을 기다리는 1.2초 사이 다른 화면으로 가도 그대로)
    index = Math.max(0, Math.min(list.length - 1, index || 0));
    var x0 = list[index];
    gmAudFirst(x0, function (y) { if (y.id !== x0.id) { list = list.slice(); list[index] = y; } gmPlayGo(list, index, shuffle, src); });
  }
  // 재생 화면 위 줄 '어디서 재생 중' (세션 src {k 머리말, n 이름}): 곡을 누른 음악 탭 화면에서 정함. 탭 밖(위젯·막대 이어 듣기)이면 없음 → 남은 곡 수
  function gmSrcName(list) {
    if (!GM || !GM.open) return null;
    var v = GM.view, ch = function (id) { return (GM_CHARTS.filter(function (c) { return c.id === id; })[0] || GM_CHARTS[0] || {}).name || ''; };
    var h2 = GM.body && GM.body.querySelector('.gh-tx h2, .gm-ah h2'), ht = h2 ? h2.textContent.trim() : '';
    if (gmSrchOn() || v === 'search') { var q = (GM.input && GM.input.value.trim()) || GM.q || ''; return q ? { k: '검색에서 재생 중', n: q } : null; }
    if (v === 'chart' && GM.period) return { k: '차트에서 재생 중', n: gmPerName(GM.period, GM.chart === 'global') + ' ' + gmPerLabel(GM.period, GM.pkey || gmPerLatest(GM.period), 'title') };
    if (v === 'chart') return { k: '차트에서 재생 중', n: GM.year ? GM.year + '년 ' + (GM.chart === 'global' ? '해외' : '국내') : ch(GM.chart) };
    if (v === 'home') return { k: '차트에서 재생 중', n: ch(GM.homeCh || 'melon') }; // 첫 화면에서 곡을 트는 곳은 차트 줄뿐('지금 뜨는 곡' 카드는 출처를 직접 넘김)
    if (v === 'pl') { var p = plGet(GM.plId); return { k: '플레이리스트에서 재생 중', n: p ? p.name : ht }; }
    if (v === 'vpl') return { k: '내 음악에서 재생 중', n: GM_VPL[GM.vpl] || ht };
    if (v === 'artist') return { k: '가수에서 재생 중', n: GM.artist || ht };
    if (v === 'genre') return { k: (GM.genreQ ? '무드' : '장르') + '에서 재생 중', n: GM.genre || ht };
    if (v === 'new') return { k: '최신 음악에서 재생 중', n: ht || '최신 음악' };
    return ht ? { k: '재생 중', n: ht } : null;
  }
  function gmPlayGo(list, index, shuffle, src) {
    index = Math.max(0, Math.min(list.length - 1, index || 0));
    var order = shuffle ? (function () { var first = list[index]; var rest = gmShuffle(list.filter(function (x, i) { return i !== index; })); return index === 0 && shuffle === 'all' ? gmShuffle(list) : [first].concat(rest); })()
      : list.slice(index);
    var pick = function (x) { return { id: x.id, title: x.title, artist: x.artist }; };
    // items = 재생 순서, orig = 셔플을 끌 때 돌아갈 원래 순서, played = 실제로 들은 순서(이전 곡)
    var sess = { at: Date.now(), items: order.map(pick), orig: (shuffle ? list : list.slice(index)).map(pick), played: [], shuffle: !!shuffle, sid: Date.now(), src: src !== undefined ? src : gmSrcName(list) };
    gmLsSet(GM_KEY, sess);
    // 영상 열기를 먼저 보냄: 대기열이 먼저 가면 영상 웹뷰가 아직 예전(음악 아닌) 영상일 때 '음악 대기열 비우기'에 걸렸음 (독립 검토 반영)
    try { localStorage.removeItem('glide:gmPos'); } catch (e) { /* ignore */ } // 골라서 듣는 곡은 처음부터
    G.send('openVideo', { url: location.origin + '/watch?v=' + order[0].id + '&glide_music=1' });
    gmQSend('queueSet', { items: order.slice(1).map(function (x) { return { id: x.id, title: x.title, ch: x.artist }; }) });
    log('info', '음악 재생: ' + order[0].title + ' 외 ' + (order.length - 1) + '곡' + (shuffle ? ' (셔플)' : ''));
  }
  // 검색 결과에서 곡 하나: 그 곡만 세션에 넣고(single) 다음 곡은 비우면, 재생 화면이 비슷한 곡을 찾아 붙임(설정 musicRadio). 끄면 그 곡만 듣고 멈춤
  function gmPlayOne(it) {
    if (!it || !/^[\w-]{11}$/.test(it.id)) return;
    // 한 곡 + 비슷한 곡: 검색에서 눌렀으면 '검색', 아니면(곡 메뉴 바로 듣기·가수 믹스) 그 곡(가수 화면이면 가수) 믹스 — 누르는 순간 정함
    var src = GM && GM.open ? (gmSrchOn() || GM.view === 'search' ? gmSrcName() : { k: '믹스', n: (GM.view === 'artist' && GM.artist ? GM.artist : it.title || '') + ' 믹스' }) : null;
    gmAudFirst(gmAltApply({ id: it.id, title: it.title, artist: it.artist, raw: it.raw, ch: it.ch }), function (y) { gmPlayOneGo({ id: y.id, title: it.title, artist: it.artist }, src); });
  }
  function gmPlayOneGo(x, src) {
    gmLsSet(GM_KEY, { at: Date.now(), items: [x], orig: [x], played: [], shuffle: false, single: true, radio: S().musicRadio !== false, sid: Date.now(), src: src });
    try { localStorage.removeItem('glide:gmPos'); } catch (e) { /* ignore */ }
    G.send('openVideo', { url: location.origin + '/watch?v=' + x.id + '&glide_music=1' });
    gmQSend('queueSet', { items: [] });
    log('info', '음악 재생(검색에서 한 곡): ' + x.title + (S().musicRadio !== false ? ' · 비슷한 곡 이어 듣기' : ''));
  }
  function gmRecentAdd(it) {
    var r = (gmLsGet(GM_RECENT) || []).filter(function (x) { return x && x.id !== it.id; });
    r.unshift({ id: it.id, title: it.title, artist: it.artist, at: Date.now() });
    gmLsSet(GM_RECENT, r.slice(0, 100));
  }
  // ---- 차트 순위 변동 (멜론처럼 ▲3 ▼2 NEW): 차트가 바뀌면 지난 순위를 기억해 두고 비교 (이 폰에만) ----
  function gmChartDelta(id, list) {
    if (list.melon) { var mo = {}; list.forEach(function (x) { mo[x.id] = x.chg == null ? 0 : x.chg; }); return mo; } // 멜론 원본: 멜론이 알려 준 변동 그대로
    var key = 'glide:gmChart:' + id, st = gmLsGet(key) || {}, now = {};
    list.forEach(function (x, i) { now[x.id] = i + 1; });
    var sig = list.slice(0, 30).map(function (x) { return x.id; }).join(',');
    if (st.sig !== sig) { if (st.ranks) st.prev = st.ranks; st.ranks = now; st.sig = sig; st.at = Date.now(); gmLsSet(key, st); }
    if (!st.prev) return null;
    var out = {};
    list.forEach(function (x, i) { var p = st.prev[x.id]; out[x.id] = p ? p - (i + 1) : 'new'; });
    return out;
  }
  // ---- 같은 곡 정리: MV·음원·가사 영상처럼 같은 곡이 여러 번 나오면 하나만 ----
  function gmKey(it) {
    var t = String(it.title || '').toLowerCase().replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^0-9a-z぀-ヿ一-鿿가-힣]/g, '');
    var a = String(it.artist || '').toLowerCase().replace(/[^0-9a-z가-힣]/g, '').slice(0, 4);
    return t + '|' + a;
  }
  // ---- 공식 음원 먼저 (설정 musicOfficial, 기본 켬, 2026-11-23 사용자: "일반 사용자가 카피한 노래 말고 원작자가 올린 것", "노래가 갑자기 많이 사라지면 안 돼") ----
  // 모바일 검색 결과에는 공식 표시(배지)가 오지 않아 채널 이름으로 판단: '- Topic'(유튜브가 유통사 음원으로 만든 채널) · 가수 이름과 같은 채널 ·
  // Official/VEVO/공식 · 잘 알려진 기획사·유통사. 같은 곡에 공식본이 있을 때만 일반 업로드(가사 영상·다시 올린 것)를 빼고, 공식본이 없는 곡은 그대로 둠
  var GM_LABELS = /^(1thek|원더케이|hybelabels|bighit|smtown|jypentertainment|ygentertainment|stonemusic|geniemusic|kakaoentertainment|starship|cubeentertainment|theblacklabel|wakeone|istentertainment|woollim|pledis|belift|kqentertainment|rbw|antenna|mystic|fncent|ador|warnermusic|sonymusic|universalmusic|umg|emi|atlanticrecords|interscope|columbia|republicrecords|aomg|amoeba|ambition|p nation|pnation|cjenm|mnetkpop)/;
  function gmOffOn() { return S().musicOfficial !== false; }
  function gmOfficial(x) {
    var ch = String(x.ch || ''), cn = gmNorm(ch.replace(/\s*-\s*Topic$/i, '')), an = gmNorm(x.artist);
    if (/-\s*Topic$/i.test(ch)) return true;
    if (/official|vevo|공식/i.test(ch)) return true;
    if (cn && GM_LABELS.test(cn)) return true;
    // 가수 이름과 같은 채널 (BIGBANG · 폴킴 Paul Kim — 가수 칸 'BIGBANG (빅뱅)' 처럼 한쪽이 다른 쪽을 품으면)
    return !!(x.ap && cn.length >= 2 && an.length >= 2 && (cn === an || an.indexOf(cn) === 0 || cn.indexOf(an) === 0));
  }
  // 같은 곡(제목+가수)은 한 번만. 설정이 켜져 있으면 공식본을 남김 (자리는 먼저 나온 자리)
  function gmDedupe(list) {
    var at = {}, out = [], off = gmOffOn();
    (list || []).forEach(function (x) {
      var k = gmKey(x);
      if (!k || k === '|') { out.push(x); return; }
      if (at[k] === undefined) { at[k] = out.length; out.push(x); return; }
      // 같은 곡이면 원곡(무대·커버 아님)을, 그다음 공식본을 남김 — 'APT. (live from MAMA)'가 먼저 나와 원곡 뮤직비디오가 빠졌음 (2026-12-01 검색 점검)
      // 같으면 원곡 음원(Topic·audio)을 뮤직비디오보다 (2026-12-12)
      var sc = function (y) { return (gmKindOf(y) ? 0 : 4) + (off && gmOfficial(y) ? 2 : 0) + (off && gmAudKind(y) === 'aud' ? 1 : 0); };
      if (sc(x) > sc(out[at[k]])) out[at[k]] = x;
    });
    return out;
  }

  // ---- 곡 메뉴 (⋮): 다음에 재생 · 맨 뒤에 추가 · 가수 노래 더 보기 ----
  // 아래 창을 아래로 밀어 닫기 (목록을 굴린 상태에서 시작한 끌기는 스크롤)
  function gmSwipeClose(sh) {
    var y0 = null;
    sh.addEventListener('touchstart', function (e) {
      y0 = null;
      for (var n = e.target; n && n !== sh; n = n.parentElement) if (n.scrollTop > 0) return;
      if (e.target.closest && e.target.closest('input')) return;
      y0 = e.touches[0].clientY; sh.style.transition = 'none';
    }, { passive: true });
    sh.addEventListener('touchmove', function (e) { if (y0 === null) return; var dy = Math.max(0, e.touches[0].clientY - y0); sh.style.transform = 'translateY(' + dy + 'px)'; }, { passive: true });
    sh.addEventListener('touchcancel', function () { y0 = null; sh.style.transition = ''; sh.style.transform = ''; }, { passive: true });
    sh.addEventListener('touchend', function (e) {
      if (y0 === null) return;
      var dy = (e.changedTouches[0] || {}).clientY - y0; y0 = null; sh.style.transition = ''; sh.style.transform = '';
      if (dy > 70) gmMenuClose();
    }, { passive: true });
  }
  function gmMenuClose() {
    var m = GM.menu; if (!m) return;
    GM.menu = null;
    m.sh.classList.add('out'); m.scrim.classList.add('out');
    G.setTimeout.call(W, function () { m.sh.remove(); m.scrim.remove(); }, 200);
    lastGeom = ''; reportGeom();
  }
  // 시안 E: 위 큰 표지 카드(순위·좋아요) · 자주 쓰는 셋(다음에 재생·담기·공유)은 큰 단추 · 나머지는 목록
  function gmMenu(it, rank) {
    gmMenuClose();
    var mk = function (icon, text, fn) {
      var b = G.el('button', { type: 'button', 'class': 'gm-mi' }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon(icon) + '")' }), G.el('span', { text: text })]);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmMenuClose(); fn(); }, true);
      return b;
    };
    var tile = function (cls, icon, text, fn) {
      var b = G.el('button', { type: 'button', 'class': cls || '' }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon(icon) + '")' }), text]);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmMenuClose(); fn(); }, true);
      return b;
    };
    var q = { id: it.id, title: it.title, ch: it.artist };
    var chName = (GM_CHARTS.filter(function (c) { return c.id === GM.chart; })[0] || {}).name || '';
    if (GM.view === 'home') chName = (GM_CHARTS[0] || {}).name || chName;
    if (GM.view === 'chart' && GM.year) chName = GM.year + '년 ' + (GM.chart === 'global' ? '해외' : '국내');
    if (GM.view === 'chart' && GM.period) chName = gmPerName(GM.period, GM.chart === 'global');
    var eb = !rank ? '' : GM.view === 'artist' ? '인기 ' + rank + '위' : GM.view === 'vpl' ? '자주 듣는 곡 ' + rank + '위' : (chName ? chName + ' ' : '') + rank + '위';
    var liked = function () { var o = gmLikedGet(); return !!(o && o.ids.indexOf(it.id) >= 0); };
    var lk = G.el('button', { type: 'button', 'class': 'lk' + (liked() ? ' on' : ''), 'aria-label': '좋아요', 'aria-pressed': liked() ? 'true' : 'false' }, [G.el('i')]);
    lk.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var li = false; try { li = !!(W.ytcfg && W.ytcfg.get && W.ytcfg.get('LOGGED_IN')); } catch (x) { /* ignore */ }
      if (!li) { gmToast('로그인하면 좋아요를 누를 수 있어요'); return; }
      var want = !lk.classList.contains('on');
      lk.classList.toggle('on', want); lk.setAttribute('aria-pressed', want ? 'true' : 'false');
      gmYtAuth(want ? 'like/like' : 'like/removelike', { target: { videoId: it.id } }).then(function (j) {
        if (!j) throw new Error('no auth');
        gmLikedMark(it.id, want);
        var c = GM.cache && GM.cache.liked; if (c && c.v) c.v = want ? [{ id: it.id, title: it.title, artist: it.artist, len: it.len || '' }].concat(c.v.filter(function (x) { return x.id !== it.id; })) : c.v.filter(function (x) { return x.id !== it.id; });
        gmToast(want ? '좋아요한 곡에 담았어요' : '좋아요를 취소했어요');
      }).catch(function () { lk.classList.toggle('on', !want); lk.setAttribute('aria-pressed', !want ? 'true' : 'false'); gmToast('좋아요를 바꾸지 못했어요'); });
    }, true);
    var sh = G.el('div', { 'class': 'gm-sheet gm-msheet', role: 'dialog', 'data-glide': 'music' }, [
      G.el('div', { 'class': 'gm-sg' }),
      G.el('div', { 'class': 'gm-mhd' }, [G.el('img', { src: 'https://i.ytimg.com/vi/' + it.id + '/mqdefault.jpg', alt: '' }),
        G.el('div', { 'class': 'tx' }, [eb ? G.el('div', { 'class': 'gm-eb', text: eb }) : null, koT(G.el('b'), it.title, it.artist), G.el('span', { text: (it.artist || '') + (it.len ? ' · ' + it.len : '') })]), lk]),
      G.el('div', { 'class': 'gm-mt' }, [
        tile('p', 'list', '다음에 재생', function () { gmQSend('queueAdd', Object.assign({ front: true }, q)); }),
        tile('', 'plus', '담기', function () { plPick([it]); }),
        tile('', 'share', '공유', function () { gmShareSong(it.id, koShow(it.title, it.artist), it.artist, gmAudGet(it.id) || it.id); })]),
      mk('play', '바로 듣기', function () { gmPlayOne(it); }),
      mk('add', '맨 뒤에 추가 (재생 대기열)', function () { gmQSend('queueAdd', q); }),
      mk('mix', '비슷한 곡으로 이어 듣기', function () { gmPlayOne(it); }),
      it.artist ? mk('person', it.artist + ' 노래 더 보기', function () { gmArtist(it.artist); }) : null,
      mk('video', '뮤직비디오 보기', function () { G.send('openVideo', { url: location.origin + '/watch?v=' + it.id + '&glide_mv=1' }); }),
      GM.view === 'pl' && GM.plId ? mk('close', '이 플레이리스트에서 빼기', function () { var p = plGet(GM.plId); if (!p) return; var before = p.items.slice(); p.items = p.items.filter(function (x) { return x.id !== it.id; }); plPut(p); gmRerenderKeep(); gmToast('뺐어요', function () { plRestore(p.id, before, [it.id]); }); }) : null
    ]);
    var scrim = G.el('div', { 'class': 'gm-scrim', 'data-glide': 'music' });
    scrim.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmMenuClose(); }, true);
    gmSwipeClose(sh);
    GM.menu = { sh: sh, scrim: scrim };
    document.body.appendChild(scrim); document.body.appendChild(sh);
    lastGeom = ''; reportGeom();
  }

  // ---- 가수 화면: 인기곡 · 최신곡 ----
  function gmSnap() { return { qFrom: GM.qFrom || '', qExact: !!GM.qExact, view: GM.view, vpl: GM.vpl, genre: GM.genre, genreQ: GM.genreQ, q: GM.q, plId: GM.plId, artist: GM.artist, aTab: GM.aTab, y: GM.el ? GM.el.scrollTop : 0 }; }
  function gmPush() { if (!GM.open) { GM.stack = []; GM.fromOut = true; return; } GM.fromOut = false; (GM.stack = GM.stack || []).push(gmSnap()); if (GM.stack.length > 20) GM.stack.shift(); }
  function gmBack() {
    var st = GM.stack && GM.stack.pop(); if (!st) return false;
    var y = st.y; delete st.y; for (var k in st) GM[k] = st[k];
    if (GM.view !== 'search') gmSrch(false);
    else { if (GM.input) GM.input.value = GM.q || ''; gmSrch(true); } // 검색 결과로 돌아오면 검색칸도 그 검색어로
    gmRender(); if (GM.el) GM.el.scrollTop = y || 0;
    return true;
  }
  // ---- 가수 프로필 (2026-12-01 사용자: "가수 검색하면 상단에 가수 프로필, 정보"): 채널 검색(로그인 없이)에서 '공식 아티스트 채널'(♪ 배지 AUDIO_BADGE)을 찾음.
  //  검색어가 그 가수 이름일 때만(채널 이름·@핸들·'가수 - 주제' 이름·괄호 속 이름, 또는 곡 제목에서 배운 한글↔영어 짝 '뉴진스'↔'NewJeans') — '아이유 좋은날'처럼 곡을 찾을 땐 안 보임
  function gmArtistRaw(q) {
    return yti('search', { query: q, params: 'EgIQAg%3D%3D' }).then(function (j) {
      var out = [];
      (function walk(o, d) { if (!o || typeof o !== 'object' || d > 30 || out.length >= 6) return; if (o.compactChannelRenderer || o.channelRenderer) { out.push(o.compactChannelRenderer || o.channelRenderer); return; } for (var k in o) walk(o[k], d + 1); })(j, 0);
      var tx = function (x) { return x ? x.simpleText || (x.runs || []).map(function (r) { return r.text; }).join('') : ''; };
      return out.map(function (c) {
        var url = ((c.navigationEndpoint || {}).browseEndpoint || {}).canonicalBaseUrl || '';
        var th = ((c.thumbnail || {}).thumbnails || []).slice(-1)[0];
        var subs = [tx(c.subscriberCountText), tx(c.videoCountText)].filter(function (s) { return /구독자|subscriber/i.test(s); })[0] || '';
        return { id: c.channelId, title: tx(c.displayName || c.title), url: url, subs: subs, img: th ? String(th.url).replace(/^\/\//, 'https://').replace(/=s\d+-/, '=s320-') : '', art: JSON.stringify(c.ownerBadges || '').indexOf('AUDIO_BADGE') >= 0 };
      });
    });
  }
  function gmArtistPick(q, chs, al) {
    var a = (chs || []).slice(0, 4).filter(function (c) { return c.art; })[0];
    if (!a) return null;
    var topic = (chs || []).filter(function (c) { return /\s-\s*(Topic|주제)$/i.test(c.title); })[0];
    var tname = topic ? topic.title.replace(/\s*-\s*(Topic|주제)$/i, '') : '';
    var names = [a.title, a.url.replace(/^\/@/, '').replace(/_?official$/i, ''), tname];
    [a.title, tname].forEach(function (n) { var m = /^(.*?)[(\[](.+?)[)\]]/.exec(n || ''); if (m) names.push(m[1], m[2]); });
    var qn = gmNorm(q), alt = (al && al[qn]) || {};
    var hit = names.some(function (n) { n = gmNorm(n); return n && (n === qn || alt[n] || (n.length >= 3 && qn.length >= 2 && n.replace(/official$/, '') === qn)); });
    if (!hit) return null;
    return { name: tname || a.title, ch: a.title, id: a.id, url: a.url, subs: a.subs, img: a.img || (topic && topic.img) || '', names: names.map(gmNorm).filter(function (n) { return n.length >= 2; }) };
  }
  function gmArtistCard(info, onPlay) {
    // 카드 전체 = 가수 화면, 오른쪽 아래 ▶ = 그 가수 노래 셔플 (단추 안에 단추를 넣지 않게 겹쳐 둠)
    var go = G.el('button', { type: 'button', 'class': 'gm-acgo', 'aria-label': info.name + ' 가수 화면' });
    go.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); GM.ainfo = info; gmArtist(info.name); }, true);
    var pl = gmIb('gh-play', info.name + ' 노래 재생', 'play', function () { if (onPlay) onPlay(); });
    return G.el('div', { 'class': 'gm-acard' }, [
      G.el('img', { 'class': 'bg', src: info.img, alt: '' }),
      G.el('img', { 'class': 'av', src: info.img, alt: '' }),
      G.el('div', { 'class': 'tx' }, [G.el('b', { text: info.name }), G.el('span', { text: '공식 아티스트' }), info.subs ? G.el('span', { text: info.subs }) : null]),
      go, pl]);
  }
  function gmArtist(name) {
    gmPush();
    if (GM.view !== 'artist') GM.prevView = GM.view;
    GM.view = 'artist'; GM.artist = name; GM.aTab = 'top';
    gmSrch(false); // 검색 결과에서 가수로 가면 검색칸은 접음 (안 하면 뒤로 가기 한 번이 검색칸만 접었음)
    if (!GM.open) gmOpen(); else { gmRender(); GM.el.scrollTop = 0; }
  }
  G.onCommand('openMusic', function (a) {
    if (role() !== 'browse' || !gmOn()) return;
    // 위젯 ▶ (재생 중이 아닐 때): 마지막에 듣던 곡부터 바로 (음악 탭 아래 막대의 ▶와 같은 곡)
    if (a && a.resume) { var l = npLast(); if (l) { gmPlay(l.list, l.i, false, l.src); return; } }
    if (REC && REC.open) recClose();
    if (!GM.open) gmOpen();
    if (a && a.importPl) { G.setTimeout.call(W, function () { plImport(String(a.importPl)); }, 350); return; }
    if (a && a.search && GM.input) { GM.stack = []; G.setTimeout.call(W, function () { try { GM.input.focus(); GM.input.select(); gmSugShow(); } catch (e) { /* ignore */ } }, 150); }
  });
  G.onCommand('musicArtist', function (a) { if (a && a.name && gmOn()) gmArtist(String(a.name).slice(0, 80)); });
  function gmArtistBack() { if (gmBack()) return; if (GM.fromOut) { GM.fromOut = false; gmClose(); return; } /* 재생 화면에서 가수를 열었으면 뒤로 = 원래 화면 */ GM.view = GM.prevView && GM.prevView !== 'artist' && GM.prevView !== 'pl' && GM.prevView !== 'vpl' ? GM.prevView : (GM.view === 'pl' || GM.view === 'vpl' ? 'mine' : 'home'); gmRender(); GM.el.scrollTop = 0; }
  function gmNorm(s) { return String(s || '').toLowerCase().replace(/[^0-9a-z가-힣]/g, ''); }
  function gmByArtist(list, name) {
    var n = gmNorm(name).slice(0, 6), mine = list.filter(function (x) { return n && (gmNorm(x.artist).indexOf(n) >= 0 || gmNorm(x.title).indexOf(n) >= 0); });
    return mine.length >= 5 ? mine : list;
  }

  // ---- 내 음악 통계 · 자동 재생목록 (영상 웹뷰가 남긴 들은 기록 glide:gmLog, 이 폰에만) ----
  var GM_LOG = 'glide:gmLog', GM_DATA = 'glide:gmData';
  function gmMonth() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1); }
  // 분을 먼저 반올림한 뒤 시간으로 나눔 ('1시간 60분'으로 나왔음, 2026-12-01)
  function gmDur(s) { var t = Math.round((s || 0) / 60), h = Math.floor(t / 60), m = t % 60; return h ? h + '시간' + (m ? ' ' + m + '분' : '') : t + '분'; }
  function gmMb(b) { return b >= 1073741824 ? (b / 1073741824).toFixed(1) + 'GB' : Math.round((b || 0) / 1048576) + 'MB'; }
  function gmStats() {
    var lg = gmLsGet(GM_LOG) || [], now = Date.now(), day = 864e5;
    var song = {}, art = {}, weekN = 0, weekS = 0;
    lg.forEach(function (x) {
      if (!x || !x.id) return;
      var e = song[x.id] || (song[x.id] = { id: x.id, title: x.t, artist: x.a, all: 0, m: 0, q: 0, last: 0, d: x.d || 0 });
      e.all++; if (x.at > e.last) { e.last = x.at; e.title = x.t || e.title; e.artist = x.a || e.artist; } if (x.d) e.d = x.d;
      if (now - x.at < 30 * day) { e.m++; if (x.a) { var a = art[x.a] || (art[x.a] = { name: x.a, n: 0, id: x.id }); a.n++; } }
      if (now - x.at < 90 * day) e.q++;
      if (now - x.at < 7 * day) { weekN++; weekS += x.s || 0; }
    });
    var all = Object.keys(song).map(function (k) { return song[k]; });
    var row = function (e, n) { return { id: e.id, title: e.title || '', artist: e.artist || '', len: n }; };
    var top = all.filter(function (e) { return e.m > 0; }).sort(function (a, b) { return b.m - a.m || b.last - a.last; }).slice(0, 30).map(function (e) { return row(e, e.m + '번 들음'); });
    var again = all.filter(function (e) { return e.all >= 3 && now - e.last > 14 * day; }).sort(function (a, b) { return b.all - a.all; }).slice(0, 30).map(function (e) { return row(e, Math.round((now - e.last) / day) + '일 전에 들음'); });
    // 30분 믹스: 석 달 동안 자주 들은 곡을 섞어 30분 안쪽으로
    var pool = gmShuffle(all.filter(function (e) { return e.q >= 2 && e.d > 60; })), mix = [], tot = 0;
    for (var i = 0; i < pool.length && tot < 27 * 60; i++) { if (tot + pool[i].d <= 31 * 60) { mix.push(row(pool[i], '')); tot += pool[i].d; } }
    var arts = Object.keys(art).map(function (k) { return art[k]; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 8);
    var dt = gmLsGet(GM_DATA), mData = dt && dt.m === gmMonth() ? dt.b || 0 : 0;
    return { any: lg.length > 0, weekN: weekN, weekS: weekS, top: top, again: again, mix: mix, mixS: tot, arts: arts, data: mData };
  }
  function gmMine(body, token) {
    var st = gmStats();
    body.appendChild(G.el('div', { 'class': 'gm-head' }, [G.el('div', {}, [G.el('h2', { text: '내 기록' })])]));
    // 요약 카드
    body.appendChild(G.el('div', { 'class': 'gm-stat' }, [
      G.el('div', {}, [G.el('small', { text: '이번 주' }), G.el('b', { text: st.weekN + '곡' }), G.el('span', { text: gmDur(st.weekS) })]),
      G.el('div', {}, [G.el('small', { text: '이번 달 음악 데이터' }), G.el('b', { text: gmMb(st.data) }), G.el('span', { text: '영상은 144p로만 받아요' })])
    ]));
    if (!st.any) body.appendChild(G.el('div', { 'class': 'gm-note', text: '노래를 들으면 자주 듣는 곡·30분 믹스 같은 목록이 위에 저절로 생겨요' }));
    // 많이 들은 가수
    if (st.arts.length) {
      body.appendChild(G.el('div', { 'class': 'gm-head' }, [G.el('div', {}, [G.el('h2', { text: '많이 들은 가수' }), G.el('p', { text: '최근 30일' })])]));
      var ar = G.el('div', { 'class': 'gm-arts' });
      st.arts.forEach(function (a) {
        var b = G.el('button', { type: 'button' }, [G.el('img', { src: 'https://i.ytimg.com/vi/' + a.id + '/mqdefault.jpg', alt: '' }), G.el('b', { text: a.name }), G.el('span', { text: a.n + '번' })]);
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmArtist(a.name); }, true);
        ar.appendChild(b);
      });
      body.appendChild(ar);
    }
  }
  // ---- 시대별 차트 (멜론의 '시대별'처럼 연도를 골라 그해 TOP100): 유튜브에 올라온 연간 차트 재생목록을 찾아 씀.
  //  국내 '2015년 국내 연간차트 top100'(멜론 연간), 해외 'Billboard Year-End Hot 100 2015'. 그해만 담긴 40곡 이상 목록 중 100곡·연간·TOP100 에 가까운 것.
  //  고른 목록은 이 폰에 30일 기억 (매번 찾지 않게) ----
  var GM_YEARS = { kr: { from: 1990, to: 2025 }, global: { from: 1970, to: 2024 } };
  var GM_YEAR_PL = 'glide:gmYearPl';
  function gmYearScore(t, n, y, kind) {
    var yy = String(y);
    if (t.indexOf(yy) < 0) return -1;
    if (new RegExp(yy + '\\s*년대|' + yy + "'?s\\b", 'i').test(t)) return -1; // '2000년대', '1990s' 같은 10년 묶음
    var years = t.match(/(19|20)\d\d/g) || [];
    if (years.some(function (x) { return x !== yy; })) return -1; // 다른 해가 섞인 목록
    if (/[~&]|part|파트/i.test(t) || n < 40) return -1;
    var s = 100 - Math.min(60, Math.abs(100 - n));
    if (kind === 'kr') { if (/연간|year/i.test(t)) s += 30; if (/top\s?100/i.test(t)) s += 20; if (/멜론/.test(t)) s += 10; if (/해외|팝송|billboard/i.test(t)) s -= 80; }
    else { if (/year.?end/i.test(t)) s += 30; if (/hot 100|top 100/i.test(t)) s += 20; if (/billboard/i.test(t)) s += 15; if (/가요|kpop|k-pop|멜론/i.test(t)) s -= 80; }
    return s;
  }
  function gmYearPick(kind, y) {
    var mem = gmLsGet(GM_YEAR_PL) || {}, key = kind + ':' + y, m = mem[key];
    if (m && Date.now() - m.at < 30 * 864e5) return Promise.resolve(m);
    var qs = kind === 'kr' ? [y + '년 국내 연간차트 top100', y + ' 멜론 연간차트 TOP100', y + '년 가요 TOP100'] : ['Billboard Year-End Hot 100 ' + y, 'top 100 songs of ' + y];
    var all = [], i = 0;
    var bestOf = function () { return all.filter(function (x) { return x.s >= 0; }).sort(function (a, b) { return b.s - a.s; })[0] || null; };
    var next = function () {
      var b = bestOf();
      if (i >= qs.length || (b && b.s >= 130)) {
        if (b) { mem[key] = { id: b.id, t: b.t, n: b.n, at: Date.now() }; gmLsSet(GM_YEAR_PL, mem); return mem[key]; }
        return null;
      }
      return yti('search', { query: qs[i++], params: 'EgIQAw%3D%3D' }).then(function (j) {
        (function walk(o, d) {
          if (!o || typeof o !== 'object' || d > 22) return;
          if (Array.isArray(o)) { o.forEach(function (x) { walk(x, d + 1); }); return; }
          var c = o.compactPlaylistRenderer || o.playlistRenderer;
          if (c && c.playlistId) {
            var t = recText(c.title), n = parseInt(recText(c.videoCountShortText) || recText(c.videoCountText) || c.videoCount, 10) || 0;
            all.push({ id: c.playlistId, t: t, n: n, s: gmYearScore(t, n, y, kind) });
            return;
          }
          if (o.lockupViewModel && /PLAYLIST/.test(o.lockupViewModel.contentType || '')) {
            var lv = o.lockupViewModel, md = lv.metadata && lv.metadata.lockupMetadataViewModel, lt = md && md.title && md.title.content;
            var cnt = /"text":"(\d+)\s*(?:개|videos|동영상)/.exec(JSON.stringify(lv.contentImage || {}));
            if (lt) all.push({ id: lv.contentId, t: lt, n: cnt ? +cnt[1] : 0, s: gmYearScore(lt, cnt ? +cnt[1] : 0, y, kind) });
            return;
          }
          for (var k in o) walk(o[k], d + 1);
        })(j, 0);
        return next();
      }, function () { return next(); });
    };
    return next();
  }
  // ---- 멜론 주간·월간 차트 (2026-12-16 사용자: "시대별하고 묶어서 주간·월간도, 이런 단기 차트는 해당 년도만") ----
  // 시대별 창 맨 위 올해 칸에 주간·월간, 지난해는 아래 연간 TOP100. 앱(1.0.30~)이 /glide-melon-chart 로 멜론 차트 페이지를 넘겨 줌(해외 = 멜론 해외 종합).
  // 기간 열쇠: 주간 = 그 주 월요일 'YYYYMMDD', 월간 'YYYYMM', '' = 최신. 최신 기간은 멜론 페이지에 적힌 것으로 앎(갱신 시각을 짐작하지 않음, 처음 한 번만 날짜로 짐작)
  var GM_PER_LATEST = 'glide:gmPerLatest';
  function gmPerPath(p, key, glob) { return '/glide-melon-chart?p=' + p + (key ? (p === 'week' ? '&s=' : '&m=') + key : '') + (glob ? '&c=AB0000' : ''); }
  function gmPerD(key) { return new Date(Date.UTC(+key.slice(0, 4), +key.slice(4, 6) - 1, +key.slice(6, 8) || 1)); }
  function gmPerK(d, p) { var y = d.getUTCFullYear(), m = ('0' + (d.getUTCMonth() + 1)).slice(-2); return p === 'week' ? y + m + ('0' + d.getUTCDate()).slice(-2) : y + m; }
  function gmPerLearn(p, period) { // '2026.12.07 ~ 2026.12.13' · '2026.11'
    var k = String(period || '').replace(/\s*~.*$/, '').replace(/\./g, '');
    if (!(p === 'week' ? /^\d{8}$/ : /^\d{6}$/).test(k)) return false;
    var o = gmLsGet(GM_PER_LATEST) || {}; if (o[p] === k) return false;
    o[p] = k; gmLsSet(GM_PER_LATEST, o); return true;
  }
  function gmPerLatest(p) {
    var o = gmLsGet(GM_PER_LATEST) || {}; if (o[p]) return o[p];
    var n = new Date(), t = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
    if (p === 'week') return gmPerK(new Date(t - (((new Date(t).getUTCDay() + 6) % 7) + 7) * 864e5), 'week'); // 지난주 월요일
    return gmPerK(new Date(Date.UTC(n.getFullYear(), n.getMonth() - 1, 1)), 'month'); // 지난달
  }
  // 주차는 그 주 목요일 기준 (ISO 처럼): 이름 '12월 2주' = 목요일이 든 달·그 달 몇째 목요일, 올해 = 목요일이 든 해
  function gmPerThu(key) { return new Date(gmPerD(key).getTime() + 3 * 864e5); }
  // 올해 기간들(최신부터): 주간은 목요일이 그해인 주, 월간은 그해 1월부터
  function gmPerList(p) {
    var lk = gmPerLatest(p), out = [];
    if (p === 'week') {
      var d0 = gmPerD(lk).getTime(), y = gmPerThu(lk).getUTCFullYear();
      for (var i = 0; i < 54; i++) { var d = d0 - i * 7 * 864e5; if (new Date(d + 3 * 864e5).getUTCFullYear() !== y) break; out.push(gmPerK(new Date(d), 'week')); }
    } else for (var m = +lk.slice(4, 6); m >= 1; m--) out.push(lk.slice(0, 4) + ('0' + m).slice(-2));
    return out;
  }
  function gmPerYear() { return gmPerThu(gmPerLatest('week')).getUTCFullYear(); }
  // how: 'chip' 주 '12월 2주' · 달 '11월' / 'title' '12월 2주차' · '2026년 11월' / 'range' '12.07 ~ 12.13' · '11.01 ~ 11.30'
  function gmPerLabel(p, key, how) {
    var f = function (x) { return ('0' + (x.getUTCMonth() + 1)).slice(-2) + '.' + ('0' + x.getUTCDate()).slice(-2); };
    if (p !== 'week') {
      var d1 = gmPerD(key);
      if (how === 'range') return f(d1) + ' ~ ' + f(new Date(Date.UTC(d1.getUTCFullYear(), d1.getUTCMonth() + 1, 0)));
      return (how === 'title' ? key.slice(0, 4) + '년 ' : '') + (d1.getUTCMonth() + 1) + '월';
    }
    var d = gmPerD(key), t = gmPerThu(key);
    if (how === 'range') return f(d) + ' ~ ' + f(new Date(d.getTime() + 6 * 864e5));
    return (t.getUTCMonth() + 1) + '월 ' + Math.ceil(t.getUTCDate() / 7) + (how === 'title' ? '주차' : '주');
  }
  function gmPerName(p, glob) { return '멜론 ' + (glob ? '해외 ' : '') + (p === 'week' ? '주간' : '월간'); }
  function gmYSheet(title, sub, body) {
    var sh = G.el('div', { 'class': 'gm-sheet gm-ysheet', role: 'dialog', 'data-glide': 'music' }, [
      G.el('div', { 'class': 'gm-sg' }),
      G.el('div', { 'class': 'gm-sh' }, [G.el('div', {}, [G.el('b', { text: title }), G.el('span', { text: sub })])]),
      body
    ]);
    gmSwipeClose(sh);
    var scrim = G.el('div', { 'class': 'gm-scrim', 'data-glide': 'music' });
    scrim.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmMenuClose(); }, true);
    GM.menu = { sh: sh, scrim: scrim };
    document.body.appendChild(scrim); document.body.appendChild(sh);
    var on = sh.querySelector('.gm-yb.on'); if (on) G.setTimeout.call(W, function () { body.scrollTop = Math.max(0, on.offsetTop - 120); }, 0);
    lastGeom = ''; reportGeom();
  }
  // 최신 음악 고르기 창 (전체·국내·해외): 줄을 누르면 바뀌고 닫힘
  function gmNewSheet() {
    gmMenuClose();
    var list = G.el('div', { 'class': 'gm-ys gm-ckl' }), nk = GM.newKind || 'all';
    [['all', '전체'], ['kr', '국내'], ['global', '해외']].forEach(function (k) {
      var on = nk === k[0], b = G.el('button', { type: 'button', 'class': 'gm-ckr' + (on ? ' on' : ''), 'aria-pressed': String(on) }, [G.el('b', { text: k[1] }), G.el('i')]);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmMenuClose(); if (on) return; GM.newKind = k[0]; gmRender(); if (GM.el) GM.el.scrollTop = 0; }, true);
      list.appendChild(b);
    });
    gmYSheet('최신 음악', '', list);
    GM.menu.sh.classList.add('gm-nksh');
  }
  // 차트 고르기 창 (2026-12-16 사용자: 차트 위 단추 줄(차트 종류·기간·주) 3줄이 싫다 → 큰 제목 '12월 2주차 ⌄' 하나를 누르면 이 창에서 한꺼번에).
  // 위 두 줄(차트·기간)은 누르면 바로 바뀜(뒤 화면도 같이), 아래 목록(주·달·해·지금 차트)을 고르면 닫힘
  function gmChartSheet() {
    gmMenuClose();
    var kinds = G.el('div', { 'class': 'gm-ckk' }), pers = G.el('div', { 'class': 'gm-seg gm-ul gm-ckp' }), list = G.el('div', { 'class': 'gm-ys gm-ckl' });
    var pnow = function () { return GM.year ? 'year' : GM.period || ''; };
    var apply = function (close) { gmRender(); if (GM.el) GM.el.scrollTop = 0; if (close) gmMenuClose(); else draw(); };
    var btn = function (box, label, on, fn) {
      var b = G.el('button', { type: 'button', 'aria-pressed': String(on), text: label });
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); }, true);
      box.appendChild(b);
    };
    var row = function (title, sub, on, fn) {
      var b = G.el('button', { type: 'button', 'class': 'gm-ckr' + (on ? ' on' : ''), 'aria-pressed': String(on) }, [G.el('b', { text: title }), sub ? G.el('span', { text: sub }) : null, G.el('i')]);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); }, true);
      list.appendChild(b);
    };
    var draw = function () {
      var c = GM.chart, p = pnow(), cy = gmPerYear(), r = GM_YEARS[c === 'global' ? 'global' : 'kr'];
      recClear(kinds); recClear(pers); recClear(list);
      GM_CHARTS.forEach(function (ch) {
        btn(kinds, ch.name.replace(/\s*TOP100$/, ''), c === ch.id, function () {
          if (GM.chart === ch.id) return;
          GM.chart = ch.id;
          if (ch.id === 'kr' && GM.period) { GM.period = ''; GM.pkey = ''; } // 유튜브 TOP100 은 주간 차트라 주간·월간 없음
          var yr = GM_YEARS[ch.id === 'global' ? 'global' : 'kr']; if (GM.year) GM.year = Math.max(yr.from, Math.min(yr.to, GM.year));
          apply(false);
        });
      });
      [['', c === 'melon' ? '실시간' : '이번 주']].concat(c === 'kr' ? [] : [['week', '주간'], ['month', '월간']], [['year', '연도별']]).forEach(function (q) {
        btn(pers, q[1], p === q[0], function () {
          if (pnow() === q[0]) return;
          GM.period = q[0] === 'year' ? '' : q[0]; GM.pkey = ''; GM.year = q[0] === 'year' ? Math.min(r.to, cy - 1) : 0;
          apply(false);
        });
      });
      if (p === '') row(c === 'melon' ? '실시간 차트' : '이번 주 차트', c === 'melon' ? '최근 24시간 이용량' : (GM_CHARTS.filter(function (x) { return x.id === c; })[0] || {}).sub, true, function () { gmMenuClose(); });
      else if (p === 'year') {
        for (var dec = Math.floor(r.to / 10) * 10; dec >= Math.floor(r.from / 10) * 10; dec -= 10) {
          var g = G.el('div', { 'class': 'gm-yg' });
          for (var y = Math.min(r.to, dec + 9, cy - 1); y >= Math.max(r.from, dec); y--) (function (y) { // 올해는 주간·월간으로
            var b = G.el('button', { type: 'button', 'class': 'gm-yb' + (GM.year === y ? ' on' : ''), text: y + '년' });
            b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); GM.year = y; GM.period = ''; GM.pkey = ''; apply(true); }, true);
            g.appendChild(b);
          })(y);
          if (!g.firstChild) continue;
          list.appendChild(G.el('h4', { text: dec + '년대' }));
          list.appendChild(g);
        }
      } else {
        var all = gmPerList(p), cur = GM.pkey || all[0];
        list.appendChild(G.el('h4', { text: cy + '년' }));
        all.forEach(function (k) {
          row(gmPerLabel(p, k, p === 'week' ? 'title' : 'chip'), gmPerLabel(p, k, 'range'), k === cur, function () { GM.pkey = k === all[0] ? '' : k; apply(true); });
        });
      }
      G.setTimeout.call(W, function () { var on = list.querySelector('.on'); list.scrollTop = on ? Math.max(0, on.offsetTop - list.clientHeight / 2 + on.offsetHeight / 2) : 0; }, 0);
    };
    draw();
    gmYSheet('차트 고르기', '', G.el('div', { 'class': 'gm-ckw' }, [kinds, pers, list]));
    GM.menu.sh.classList.add('gm-cksh');
    GM.ckRedraw = function () { if (GM.menu && GM.menu.sh.classList.contains('gm-cksh')) draw(); }; // 멜론이 알려 준 최신 기간이 짐작과 다르면 목록 다시
  }
  // ---- 음원만 (설정 musicPure, 기본 켬): 라이브·콘서트·무대·직캠·커버·리믹스·1시간 반복 같은 영상은 노래 목록에서 뺌 ----
  // 영어 낱말은 낱말 단위로만 ('Alive'·'Live My Life' 같은 노래 제목은 안 걸리게: live 는 (Live)·- Live·live at/in/… 처럼 공연을 뜻할 때만)
  var GM_IMPURE = /([(\[|]\s*live\b|\s-\s*live\b|\blive\s+(at|in|from|on|stage|ver|version|clip|performance|session|concert)\b|라이브|\bconcert\b|콘서트|\btour\b|투어|\bstage\b|무대|직캠|fan\s?cam|\bcover\b|커버|불러\s?봤|reaction|리액션|\bremix\b|리믹스|sped\s?up|slowed|nightcore|\b8d\b|karaoke|노래방|instrumental|\binst\b|\bmr\b|1\s?시간|1\s?hour|\bloop\b|교차편집|music bank|뮤직뱅크|인기가요|inkigayo|엠카운트다운|m\s?countdown|음악중심|쇼!?\s?챔피언|show champion|더\s?시즌즈|스케치북|불후의|복면가왕|킬링보이스|killing voice|it'?s live|딩고|\bdingo\b|busking|버스킹|acoustic ver|piano ver|band ver|\bver\.|version\)|full ver|teaser|티저|\bbehind\b|비하인드|practice|안무)/i;
  function gmPureOn() { return S().musicPure !== false; }
  // AI 가 만든 노래 빼기 (2026-12-13 사용자: 추천 곡은 AI 노래가 아니었으면): 제목·채널에 AI 커버·AI 노래·Suno·Udio·인공지능 같은 말. 추천(장르·무드·믹스·이어 듣기)에만, 직접 검색은 그대로
  var GM_AI_T = /\b(suno|udio)\b|\bai\s?(cover|커버|노래|음악|music|songs?|singer|가수|버전|ver\b|vocal|보컬|remix|리믹스|generated|생성)|\bai\s?(로|가)\s?(만든|부른|불러)|인공지능|에이아이|[(\[]ai[)\]]|#ai\b|made\s(with|by)\sai\b/i;
  var GM_AI_C = /\b(suno|udio)\b|인공지능|에이아이|\bai\s?(music|음악|노래|cover|커버|songs?|가수|singer|vocal|보컬|studio|lab|플리|playlist)|(music|음악|노래|cover|커버)\s?ai\b/i;
  function gmNotAi(x) { return !GM_AI_T.test(String(x.raw || x.title || '')) && !GM_AI_C.test(String(x.ch || '')); }
  function gmPure(list) { return gmPureOn() ? (list || []).filter(function (x) { return !GM_IMPURE.test(x.raw || x.title || ''); }) : (list || []); }

  // ---- 내 플레이리스트 (이 폰에 저장, 두 웹뷰가 같이 씀): glide:gmPl [{ id, name, items:[{id,title,artist,len}], at, upd }] ----
  var GM_PL = 'glide:gmPl';
  function plAll() { var l = gmLsGet(GM_PL); return Array.isArray(l) ? l : []; }
  function plSaveAll(l) { gmLsSet(GM_PL, l); }
  function plGet(id) { return plAll().filter(function (p) { return p.id === id; })[0] || null; }
  function plPut(p) { var l = plAll(), i = -1; l.forEach(function (x, k) { if (x.id === p.id) i = k; }); p.upd = Date.now(); if (i >= 0) l[i] = p; else l.unshift(p); plSaveAll(l); return p; }
  function plNew(name) { return plPut({ id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: String(name || '').trim().slice(0, 40) || '내 플레이리스트', items: [], at: Date.now() }); }
  function plDel(id) { plSaveAll(plAll().filter(function (p) { return p.id !== id; })); }
  // ---- 플레이리스트 공유 (2026-11-27 사용자): 유튜브 링크 하나로. 앞 50곡은 유튜브 'watch_videos' 주소라 Glide 가 없는 친구도 유튜브에서 바로 재생,
  // 전체 목록(최대 100곡, 제목·가수)은 주소 # 뒤에 압축해 붙임(# 뒤는 서버로 가지 않음). Glide 로 열면 '담을까요?' → 이 폰 플레이리스트로
  function plB64(u8) { var s = ''; for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function plUnB64(t) { t = String(t || '').replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; var s = atob(t), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function plPack(p) {
    var data = JSON.stringify({ v: 1, n: p.name, i: p.items.slice(0, 100).map(function (x) { return [x.id, String(x.title || '').slice(0, 80), String(x.artist || '').slice(0, 40)]; }) });
    var cs = new CompressionStream('gzip'), w = cs.writable.getWriter(); w.write(new TextEncoder().encode(data)); w.close();
    return new Response(cs.readable).arrayBuffer().then(function (b) { return plB64(new Uint8Array(b)); });
  }
  function plUnpack(code) {
    var ds = new DecompressionStream('gzip'), w = ds.writable.getWriter(); w.write(plUnB64(code)); w.close();
    return new Response(ds.readable).text().then(function (t) { var o = JSON.parse(t); if (!o || !Array.isArray(o.i)) throw new Error('bad'); return o; });
  }
  function plShare(p) {
    if (!p || !p.items.length) { plToast('곡이 없어요'); return; }
    plPack(p).then(function (code) {
      var ids = p.items.slice(0, 50).map(function (x) { return x.id; }).join(',');
      var url = 'https://m.youtube.com/watch_videos?video_ids=' + ids + '#gpl=' + code;
      G.send('share', { title: p.name, text: '‘' + p.name + '’ · ' + p.items.length + '곡 플레이리스트', url: url });
      log('info', '플레이리스트 공유: ' + p.name + ' (' + p.items.length + '곡, 주소 ' + url.length + '자)');
    }).catch(function () { plToast('공유 주소를 만들지 못했어요'); });
  }
  // 받은 주소로 열림 (앱이 'openMusic' {importPl: # 뒤 글자})
  function plImport(code) {
    plUnpack(code).then(function (o) {
      var items = o.i.filter(function (x) { return x && /^[\w-]{11}$/.test(x[0]); }).map(function (x) { return { id: x[0], title: x[1] || '', artist: x[2] || '' }; });
      if (!items.length) throw new Error('empty');
      var name = String(o.n || '받은 플레이리스트').slice(0, 40);
      var yes = G.el('button', { type: 'button', 'class': 'pl-ok', text: '담기' });
      yes.addEventListener('click', function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        var have = plAll().map(function (q) { return q.name; }), nm = name, k = 2;
        while (have.indexOf(nm) >= 0) nm = name + ' (' + (k++) + ')';
        var np = plNew(nm); np.items = items; plPut(np);
        gmMenuClose(); GM.stack = []; GM.plId = np.id; GM.view = 'pl'; gmRender();
        plToast('‘' + nm + '’을 내 음악에 담았어요');
        log('info', '받은 플레이리스트 담음: ' + nm + ' (' + items.length + '곡)');
      }, true);
      var preview = G.el('div', { 'class': 'pl-imp' }, items.slice(0, 5).map(function (x) { return G.el('div', { text: (x.artist ? x.artist + ' - ' : '') + x.title }); }).concat(items.length > 5 ? [G.el('div', { 'class': 'more', text: '외 ' + (items.length - 5) + '곡' })] : []));
      gmSheet([G.el('div', { 'class': 'gm-sh' }, [G.el('div', {}, [G.el('b', { text: '‘' + name + '’ 플레이리스트' }), G.el('span', { text: items.length + '곡 · 받은 플레이리스트를 내 음악에 담을까요?' })])]), preview, G.el('div', { 'class': 'pl-btns' }, [yes])], 'pl-sheet');
    }).catch(function () { plToast('플레이리스트 주소를 읽지 못했어요'); });
  }
  // ---- 백업·복원 (2026-11-27 사용자): 이 폰에만 있는 음악 데이터(플레이리스트·최근 들은 곡·들은 기록·검색어·데이터 사용량·반복·자막 선택)를
  // 앱이 백업 파일에 담음. 가사·그림·한글 제목 같은 다시 받을 수 있는 보관본은 넣지 않음. 둘러보기 웹뷰가 답함(두 웹뷰는 같은 저장소)
  var BK_KEYS = ['glide:gmPl', 'glide:gmRecent', 'glide:gmLog', 'glide:gmSearchHist', 'glide:gmData', 'glide:gmRepeat', 'glide-cc-user', 'glide:smart', 'glide:gmLyrOff', 'glide:bm', 'glide:night'];
  G.onCommand('backupGet', function () {
    if (role() !== 'browse') return;
    var local = {};
    BK_KEYS.forEach(function (k) { try { var v = localStorage.getItem(k); if (v != null) local[k] = v; } catch (e) { /* ignore */ } });
    G.send('backupData', { local: local, pl: plAll().length });
  });
  G.onCommand('backupPut', function (arg) {
    if (role() !== 'browse') return;
    var local = (arg && arg.local) || {}, nPl = 0;
    Object.keys(local).forEach(function (k) {
      if (BK_KEYS.indexOf(k) < 0 || typeof local[k] !== 'string') return;
      if (k === GM_PL) {
        // 플레이리스트는 합침: 같은 것(id)은 백업 쪽으로, 이 폰에만 있는 것은 그대로
        var inc = []; try { inc = JSON.parse(local[k]) || []; } catch (e) { return; }
        var cur = plAll(), ids = {}; inc.forEach(function (p) { if (p && p.id) ids[p.id] = 1; });
        plSaveAll(inc.filter(function (p) { return p && p.id && Array.isArray(p.items); }).concat(cur.filter(function (p) { return !ids[p.id]; })));
        nPl = inc.length; return;
      }
      if (k === 'glide:bm' || k === 'glide:gmLyrOff') {
        // 북마크·가사 싱크도 합침 (백업 뒤에 새로 만든 것이 사라지지 않게)
        var bk; try { bk = JSON.parse(local[k]); } catch (e) { return; }
        var now = gmLsGet(k);
        if (k === 'glide:bm') {
          var seen = {}, all = (Array.isArray(now) ? now : []).concat(Array.isArray(bk) ? bk : []).filter(function (x) { var key = x && x.id + '|' + x.at; if (!x || seen[key]) return false; seen[key] = 1; return true; });
          all.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
          gmLsSet(k, all.slice(0, 300));
        } else gmLsSet(k, Object.assign({}, bk && typeof bk === 'object' ? bk : {}, now && typeof now === 'object' ? now : {}));
        return;
      }
      try { localStorage.setItem(k, local[k]); } catch (e) { /* ignore */ }
    });
    if (GM) { GM.cache = {}; if (GM.open) try { gmRender(); } catch (e) { /* ignore */ } }
    log('info', '백업에서 음악 데이터 불러옴 (플레이리스트 ' + nPl + '개)');
    G.send('backupPutDone', { pl: nPl });
  });
  // 담기: 이미 있는 곡은 건너뜀. 새로 담은 수
  function plAdd(id, items) {
    var p = plGet(id); if (!p) return 0;
    var have = {}; p.items.forEach(function (x) { have[x.id] = 1; });
    var n = 0;
    (items || []).forEach(function (x) { if (x && /^[\w-]{11}$/.test(x.id) && !have[x.id] && p.items.length < 1000) { have[x.id] = 1; p.items.push({ id: x.id, title: x.title || '', artist: x.artist || '', len: x.len || '', ad: Date.now() }); n++; } });
    plPut(p); return n;
  }
  // 플레이리스트 정렬 (멜론 담은순·최신순·가나다순·아티스트명순처럼). 정렬은 보기만 바꾸고 직접 정한 순서(p.items)는 그대로
  var GM_PLSORT = [['', '직접 정한 순서'], ['new', '최근 담은 순'], ['title', '제목순'], ['artist', '가수순']];
  var GM_COLL = W.Intl && Intl.Collator ? new Intl.Collator('ko', { numeric: true, sensitivity: 'base' }) : { compare: function (a, b) { return a < b ? -1 : a > b ? 1 : 0; } }; // 숫자 · 가나다 · ABC
  function plSorted(p) {
    var k = p.sort, l = p.items.map(function (x, i) { return [x, i]; });
    if (k === 'new') l.sort(function (a, b) { return (b[0].ad || 0) - (a[0].ad || 0) || b[1] - a[1]; }); // 담은 때가 없는 예전 곡은 뒤에 담은 것(목록 뒤쪽)이 먼저
    else if (k === 'title') l.sort(function (a, b) { return GM_COLL.compare(a[0].title || '', b[0].title || '') || a[1] - b[1]; });
    else if (k === 'artist') l.sort(function (a, b) { return GM_COLL.compare(a[0].artist || '', b[0].artist || '') || GM_COLL.compare(a[0].title || '', b[0].title || '') || a[1] - b[1]; });
    else return p.items;
    return l.map(function (a) { return a[0]; });
  }
  function plSetSort(id, k) { var l = plAll(); l.forEach(function (x) { if (x.id === id) { if (k) x.sort = k; else delete x.sort; } }); plSaveAll(l); } // plPut 은 '수정'으로 셈 → 직접 저장
  function plSecs(p) { return p.items.reduce(function (s, x) { return s + gmSecs(x.len); }, 0); }
  function plCover(p, size) {
    var ids = p.items.slice(0, 4).map(function (x) { return x.id; });
    var box = G.el('div', { 'class': 'pl-cv' + (ids.length >= 4 ? ' q' : ''), style: 'width:' + size + 'px;height:' + size + 'px' });
    if (!ids.length) box.appendChild(G.el('i'));
    (ids.length >= 4 ? ids : ids.slice(0, 1)).forEach(function (id) { box.appendChild(G.el('img', { src: 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg', alt: '', loading: 'lazy' })); });
    return box;
  }
  function plToast(text) { if (role() === 'player') gmToastPlayer(text); else gmToast(text); }
  function plAddedMsg(p, n, total) { return n ? '‘' + p.name + '’에 ' + (total > 1 ? n + '곡 ' : '') + '담았어요' + (total > n ? ' (이미 있던 ' + (total - n) + '곡 빼고)' : '') : '이미 ‘' + p.name + '’에 있어요'; }

  // 담기 창 (둘러보기): 맨 위 '새 플레이리스트' → 이름 쓰고 바로 담김, 아래는 플레이리스트 목록 (누르면 바로 담김)
  function plPick(items, done) {
    gmMenuClose();
    items = (items || []).filter(function (x) { return x && x.id; });
    if (!items.length) return;
    var body = G.el('div', { 'class': 'pl-pick' });
    var newRow = G.el('button', { type: 'button', 'class': 'pl-row nw' }, [G.el('div', { 'class': 'pl-cv' }, [G.el('i', { 'class': 'plus' })]), G.el('b', { text: '새 플레이리스트' })]);
    newRow.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      plAsk('새 플레이리스트', '', '만들고 담기', function (name) { var p = plNew(name); var n = plAdd(p.id, items); plToast(plAddedMsg(p, n, items.length)); if (done) done(); if (GM.open && GM.view === 'mine') gmRender(); });
    }, true);
    body.appendChild(newRow);
    plAll().forEach(function (p) {
      var r = G.el('button', { type: 'button', 'class': 'pl-row' }, [plCover(p, 48), G.el('div', {}, [G.el('b', { text: p.name }), G.el('span', { text: p.items.length + '곡' })])]);
      r.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var n = plAdd(p.id, items); gmMenuClose(); plToast(plAddedMsg(p, n, items.length)); if (done) done(); if (GM.open && GM.view === 'mine') gmRender(); }, true);
      body.appendChild(r);
    });
    gmSheet([G.el('div', { 'class': 'gm-sh' }, [G.el('div', {}, [G.el('b', { text: '플레이리스트에 담기' }), G.el('span', { text: items.length > 1 ? items.length + '곡' : (items[0].title || '') })])]), body], 'pl-sheet');
  }
  // 이름 쓰기 창 (만들기·이름 바꾸기)
  function plAsk(title, value, okText, cb) {
    gmMenuClose();
    var input = G.el('input', { type: 'text', value: value || '', placeholder: '플레이리스트 이름', maxlength: '40', enterkeyhint: 'done' });
    var ok = G.el('button', { type: 'button', 'class': 'pl-ok', text: okText });
    var done = function () { var v = input.value.trim(); if (!v) { input.focus(); return; } input.blur(); gmMenuClose(); cb(v); };
    ok.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); done(); }, true);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); done(); } });
    gmSheet([G.el('div', { 'class': 'gm-sh' }, [G.el('div', {}, [G.el('b', { text: title })])]), G.el('div', { 'class': 'pl-ask' }, [input, ok])], 'pl-sheet');
    G.setTimeout.call(W, function () { try { input.focus(); input.select(); } catch (e) { /* ignore */ } }, 280);
  }
  // 아래에서 올라오는 창 공통 (곡 메뉴와 같은 모양)
  function gmSheet(children, cls) {
    gmMenuClose();
    var sh = G.el('div', { 'class': 'gm-sheet ' + (cls || ''), role: 'dialog', 'data-glide': 'music' }, [G.el('div', { 'class': 'gm-sg' })].concat(children));
    gmSwipeClose(sh);
    var scrim = G.el('div', { 'class': 'gm-scrim', 'data-glide': 'music' });
    scrim.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmMenuClose(); }, true);
    GM.menu = { sh: sh, scrim: scrim };
    document.body.appendChild(scrim); document.body.appendChild(sh);
    lastGeom = ''; reportGeom();
    return sh;
  }
  // 내 음악 맨 위: 플레이리스트 칸 (새로 만들기 + 내 플레이리스트들)
  // 내 음악 (2026-11-25 사용자: "내 음악은 플레이리스트·좋아요한 곡처럼 간단하게. 듣고 싶은 곡을 어렵게 찾게 하면 더 힘들다"):
  // 플레이리스트 판 하나 — 새로 만들기 · 좋아요한 곡 · 내가 만든 목록 · 저절로 만든 목록(최근 들은·자주 듣는·30분 믹스·다시 듣기). 누르면 곡 목록(view 'vpl')
  var GM_VPL = { liked: '좋아요한 곡', recent: '최근 들은 곡', top: '자주 듣는 곡', mix: '30분 믹스', again: '다시 듣기' };
  function gmRecentList() { return (gmLsGet(GM_RECENT) || []).map(function (x) { return { id: x.id, title: x.title, artist: x.artist, len: '' }; }); }
  function gmVplList(k) {
    if (k === 'liked') return gmGet('liked', gmLiked);
    if (k === 'recent') return Promise.resolve(gmRecentList().slice(0, 100));
    var st = gmStats();
    return Promise.resolve(k === 'top' ? st.top : k === 'mix' ? st.mix : k === 'again' ? st.again : []);
  }
  function gmVplOpen(k) { gmPush(); if (GM.view !== 'vpl') GM.prevView = GM.view; GM.view = 'vpl'; GM.vpl = k; gmRender(); GM.el.scrollTop = 0; }
  function plShelf(body) {
    var l = plAll(), st = gmStats(), recent = gmRecentList();
    body.appendChild(G.el('div', { 'class': 'gm-head' }, [G.el('div', {}, [G.el('h2', { text: '플레이리스트' })])]));
    var grid = G.el('div', { 'class': 'pl-grid' });
    var add = G.el('button', { type: 'button', 'class': 'pl-card nw' }, [G.el('div', { 'class': 'pl-cv' }, [G.el('i', { 'class': 'plus' })]), G.el('b', { text: '새로 만들기' })]);
    add.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); plAsk('새 플레이리스트', '', '만들기', function (name) { var p = plNew(name); plOpen(p.id); }); }, true);
    grid.appendChild(add);
    var auto = function (k, items, sub, icon) {
      var cv = items && items.length ? plCover({ items: items }, 0) : G.el('div', { 'class': 'pl-cv' }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon(icon) + '")' })]);
      var c = G.el('button', { type: 'button', 'class': 'pl-card', 'data-vpl': k }, [cv, G.el('b', { text: GM_VPL[k] }), G.el('span', { text: sub })]);
      c.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmVplOpen(k); }, true);
      grid.appendChild(c);
    };
    // 좋아요한 곡: 받아 둔 목록이 있으면 표지·곡 수, 아니면 하트
    var lc = GM.cache && GM.cache.liked && GM.cache.liked.v;
    auto('liked', lc, lc ? lc.length + '곡' : '유튜브 좋아요', 'heartf');
    l.forEach(function (p) {
      var c = G.el('button', { type: 'button', 'class': 'pl-card' }, [plCover(p, 0), G.el('b', { text: p.name }), G.el('span', { text: p.items.length + '곡' })]);
      c.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); plOpen(p.id); }, true);
      grid.appendChild(c);
    });
    if (recent.length) auto('recent', recent, recent.length + '곡', 'note');
    if (st.top.length) auto('top', st.top, '최근 30일 · ' + st.top.length + '곡', 'note');
    if (st.mix.length >= 3) auto('mix', st.mix, st.mix.length + '곡 · ' + gmDur(st.mixS), 'mix');
    if (st.again.length) auto('again', st.again, '한동안 안 들은 곡', 'repeat');
    body.appendChild(grid);
  }
  // 좋아요한 곡·저절로 만든 목록 화면
  function gmVplView(body, token, load, fail) {
    var k = GM.vpl;
    var bk = (GM_VIEWS.filter(function (v) { return v[0] === GM.prevView; })[0] || [0, '내 음악'])[1];
    var back = G.el('button', { type: 'button', 'class': 'gm-back' }, [G.el('i'), bk]);
    back.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmArtistBack(); }, true);
    body.appendChild(back);
    body.appendChild(load);
    gmVplList(k).then(function (list) {
      if (token !== GM.token) return;
      load.remove();
      var sub = { liked: '유튜브에서 좋아요 표시한 노래', recent: 'Glide Music으로 들은 노래 (이 폰에만)', top: '최근 30일 동안 많이 들은 순서', mix: '많이 들은 곡으로 30분 안쪽 · 들을 때마다 새로 섞여요', again: '좋아했는데 한동안 안 들은 곡' }[k] || '';
      body.appendChild(gmHero({ eb: '내 음악', title: GM_VPL[k] || '', list: list && list.length ? list : [], noAdd: k === 'mix' ? false : false, play: k === 'mix' ? function () { var l = gmSelOr(gmStats().mix); gmSelEnd(); gmPlay(l, 0, false); } : null }));
      void sub;
      if (!list) { body.appendChild(G.el('div', { 'class': 'gm-note', text: '로그인하면 좋아요한 곡이 보여요' })); return; }
      if (!list.length) { body.appendChild(G.el('div', { 'class': 'gm-note', text: k === 'liked' ? '좋아요한 노래가 없어요' : '아직 들은 곡이 없어요' })); return; }
      body.appendChild(gmList(list, k === 'top'));
    }, function (e) {
      if (token !== GM.token) return;
      if (k !== 'liked') { fail(e); return; }
      load.remove(); body.appendChild(G.el('div', { 'class': 'gm-note', text: '좋아요한 곡을 받지 못했어요' })); log('warn', '음악 탭 좋아요: ' + (e && e.message));
    });
  }
  function plOpen(id) { gmPush(); if (GM.view !== 'pl') GM.prevView = GM.view; GM.view = 'pl'; GM.plId = id; if (!GM.open) gmOpen(); else { gmRender(); GM.el.scrollTop = 0; } }
  // 플레이리스트 화면: 표지·이름·곡 수·시간, 전체 듣기·셔플·⋮(이름 바꾸기·삭제), 곡은 ≡ 끌어 순서 바꾸기 · ⋮ 빼기
  function plView(body) {
    var p = plGet(GM.plId);
    var back = G.el('button', { type: 'button', 'class': 'gm-back' }, [G.el('i'), '내 음악']);
    back.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmArtistBack(); }, true);
    body.appendChild(back);
    if (!p) { body.appendChild(G.el('div', { 'class': 'gm-note', text: '플레이리스트가 없어요' })); return; }
    var more = G.el('button', { type: 'button', 'class': 'pl-more', 'aria-label': '플레이리스트 메뉴' }, [G.el('i')]);
    more.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var mk = function (label, fn, danger) { var b = G.el('button', { type: 'button', 'class': 'gm-mi' + (danger ? ' red' : '') }, [G.el('span', { text: label })]); b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); gmMenuClose(); fn(); }, true); return b; };
      gmSheet([G.el('div', { 'class': 'gm-sh' }, [G.el('div', {}, [G.el('b', { text: p.name }), G.el('span', { text: p.items.length + '곡' })])]),
        mk('공유', function () { plShare(p); }),
        mk('이름 바꾸기', function () { plAsk('이름 바꾸기', p.name, '저장', function (name) { var q = plGet(p.id); if (q) { q.name = name.slice(0, 40); plPut(q); gmRender(); } }); }),
        mk('플레이리스트 삭제', function () {
          var yes = G.el('button', { type: 'button', 'class': 'pl-ok red', text: '삭제' });
          yes.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); plDel(p.id); gmMenuClose(); gmArtistBack(); plToast('‘' + p.name + '’을 삭제했어요'); }, true);
          gmSheet([G.el('div', { 'class': 'gm-sh' }, [G.el('div', {}, [G.el('b', { text: '‘' + p.name + '’을 삭제할까요?' }), G.el('span', { text: '담긴 ' + p.items.length + '곡 목록이 사라져요' })])]), G.el('div', { 'class': 'pl-ask' }, [yes])], 'pl-sheet');
        }, true)], 'pl-sheet');
    }, true);
    var secs = plSecs(p);
    // 시안 E: 위 줄 뒤로·공유·⋮ · 가운데 큰 표지·머리말·이름 · 노래 추가·재생·셔플 · 아래 '이 목록에 어울리는 곡'
    var shareB = gmIb('gm-pib', '공유', 'share', function () { plShare(p); });
    back.remove();
    body.appendChild(G.el('div', { 'class': 'gm-pbar' }, [back, G.el('span', { 'class': 'gh-sp' }), shareB, more]));
    var addSongs = function () { gmSrch(true); G.setTimeout.call(W, function () { try { GM.input.focus(); gmSugShow(); } catch (e) { /* ignore */ } }, 120); };
    var cv = plCover(p, 196); cv.classList.add('gm-pcv');
    body.appendChild(G.el('div', { 'class': 'gm-phd' }, [cv, G.el('div', { 'class': 'gm-eb', text: '내 플레이리스트' }), G.el('h2', { text: p.name }),
      G.el('p', { text: p.items.length + '곡' + (secs ? ' · ' + gmDur(secs) : '') + (p.upd ? ' · ' + gmAgo((Date.now() - p.upd) / 1000).replace('오늘', '오늘') + ' 수정' : '') })]));
    var list = plSorted(p);
    body.appendChild(G.el('div', { 'class': 'gm-pacts' }, p.items.length ? [
      gmIb('', '노래 추가', 'plus', addSongs),
      gmPill('p gh-big sl', '재생', 'play', function () { var l = gmSelOr(list); gmSelEnd(); gmPlay(l, 0, false); }),
      gmIb('sl', '셔플', 'shuffle', function () { var l = gmSelOr(list); gmSelEnd(); gmPlay(l, 0, 'all'); })] : [gmPill('p gh-big', '노래 찾아 담기', 'search', addSongs)]));
    if (!p.items.length) return;
    // 정렬: 오른쪽 '직접 정한 순서 ⌄' → 고르기 창. ≡ 끌기는 직접 정한 순서일 때만
    var sortName = (GM_PLSORT.filter(function (o) { return o[0] === (p.sort || ''); })[0] || GM_PLSORT[0])[1];
    var sortB = G.el('button', { type: 'button', 'class': 'gm-sortb', 'aria-label': '정렬: ' + sortName }, [sortName, G.el('i')]);
    sortB.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation(); 
      gmSheet([G.el('div', { 'class': 'gm-sh' }, [G.el('div', {}, [G.el('b', { text: '정렬' })])])].concat(GM_PLSORT.map(function (o) {
        var on = (p.sort || '') === o[0];
        var b = G.el('button', { type: 'button', 'class': 'gm-mi' + (on ? ' on' : '') }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon(on ? 'check' : 'list') + '")' }), G.el('span', { text: o[1] })]);
        b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); gmMenuClose(); if (on) return; plSetSort(p.id, o[0]); gmRerenderKeep(); }, true);
        return b;
      })), 'pl-sheet');
    }, true);
    body.appendChild(G.el('div', { 'class': 'pl-srow' }, [sortB]));
    var box = G.el('div', { 'class': 'pl-list' + (p.sort ? ' sorted' : '') });
    list.forEach(function (x, i) {
      var row = gmRow(list, i, 0);
      if (!p.sort) {
        var hd = G.el('div', { 'class': 'pl-hdl', 'aria-label': '끌어서 순서 바꾸기' }, [G.el('i')]);
        row.insertBefore(hd, row.firstChild);
        hd.addEventListener('touchstart', function (e) { e.stopPropagation(); plDrag(e, row, i, box, p.id); }, { capture: true, passive: true });
        hd.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); }, true);
      }
      box.appendChild(row);
    });
    body.appendChild(box);
    plSuggest(body, p);
  }
  // 이 목록에 어울리는 곡: 마지막 곡의 유튜브 믹스에서 목록에 없는 곡 3개 (누르면 듣기, '담기' = 이 목록에 넣기)
  function plSuggest(body, p) {
    var seed = p.items[p.items.length - 1]; if (!seed) return;
    var token = GM.token;
    gmGet('plmix:' + seed.id, function () { return mpMixFetch(seed.id); }).then(function (l) {
      if (token !== GM.token || GM.view !== 'pl' || GM.plId !== p.id) return;
      var have = {}; p.items.forEach(function (x) { have[x.id] = 1; have[gmKey(x)] = 1; });
      var pick = (l || []).filter(function (x) { return !have[x.id] && !have[gmKey(x)]; }).slice(0, 3);
      if (!pick.length) return;
      var card = G.el('div', { 'class': 'gm-sugg' }, [G.el('div', { 'class': 'gm-eb', text: '이 목록에 어울리는 곡' })]);
      pick.forEach(function (x, i) {
        var add = G.el('button', { type: 'button', text: '담기', 'aria-label': x.title + ' 담기' });
        add.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var n = plAdd(p.id, [x]); gmToast(n ? '‘' + p.name + '’에 담았어요' : '이미 있어요'); gmRerenderKeep(); }, true);
        var row = G.el('div', { 'class': 'r', role: 'button' }, [G.el('img', { src: 'https://i.ytimg.com/vi/' + x.id + '/mqdefault.jpg', alt: '' }), G.el('div', {}, [koT(G.el('b'), x.title, x.artist), G.el('span', { text: x.artist })]), add]);
        row.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('button')) return; e.preventDefault(); e.stopPropagation(); gmPlayOne(x); }, true);
        card.appendChild(row);
      });
      body.appendChild(card);
    }, function () { /* 못 받으면 칸 없음 */ });
  }
  function plDrag(e, row, from, list, pid) {
    var rows = [].slice.call(list.children), h = row.getBoundingClientRect().height || 68, y0 = e.touches[0].clientY, to = from, sy = GM.el.scrollTop;
    GM.dragging = true; lastPull = null; reportPull();
    row.classList.add('drag'); rows.forEach(function (r) { if (r !== row) r.classList.add('mv'); });
    G.send('haptic', { kind: 'long' }); // 끌어 옮기기 시작: 안드로이드 목록 끌기와 같은 길게 누르기 진동
    var move = function (ev) {
      if (ev.cancelable) ev.preventDefault();
      var y = ev.touches[0].clientY, dy = y - y0 + (GM.el.scrollTop - sy);
      // 위·아래 끝에 닿으면 목록을 굴림
      var r = GM.el.getBoundingClientRect(); if (y > r.bottom - 60) GM.el.scrollTop += 12; else if (y < r.top + 60) GM.el.scrollTop -= 12;
      row.style.transform = 'translateY(' + dy + 'px)';
      var t = Math.max(0, Math.min(rows.length - 1, from + Math.round(dy / h)));
      if (t !== to) { to = t; G.send('haptic', { kind: 'tick' }); }
      rows.forEach(function (rr, j) { if (rr === row) return; var sh = (from < to && j > from && j <= to) ? -h : (from > to && j < from && j >= to) ? h : 0; rr.style.transform = sh ? 'translateY(' + sh + 'px)' : ''; });
    };
    var end = function () {
      document.removeEventListener('touchmove', move, true); document.removeEventListener('touchend', end, true); document.removeEventListener('touchcancel', end, true);
      GM.dragging = false; lastPull = null; reportPull();
      if (to !== from) { var p = plGet(pid); if (p) { var x = p.items.splice(from, 1)[0]; p.items.splice(to, 0, x); plPut(p); } }
      var keep = GM.el.scrollTop; gmRender(); GM.el.scrollTop = keep;
    };
    document.addEventListener('touchmove', move, { capture: true, passive: false });
    document.addEventListener('touchend', end, true); document.addEventListener('touchcancel', end, true);
  }
  // ---- 화면 ----
  function gmCss() {
    if (document.getElementById('glide-music-style')) return;
    recCss(); // --gr-* 색 변수
    var F = 'Pretendard,Roboto,"Noto Sans KR",sans-serif', T1 = 'var(--gr-t1)', T2 = 'var(--gr-t2)', BG = 'var(--gr-bg)', CH = 'var(--gr-chip)';
    var AC = '#3b5bff', LIME = '#DDF46A';
    var st = G.el('style', { id: 'glide-music-style', 'data-glide': 'music' });
    st.textContent =
      '#glide-music-tab{flex:1 1 0;min-width:0;display:flex;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent;color:inherit}' +
      '#glide-music-tab .pivot-bar-item-tab{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;width:100%;height:100%}' +
      '#glide-music-tab i{display:block;width:24px;height:24px;background-color:currentColor;-webkit-mask:url("' + gmIcon('note') + '") center/22px 22px no-repeat}' +
      'html.glide-gm-open ytm-feed-filter-chip-bar-renderer{visibility:hidden!important}' +
      'html.glide-gm-open ytm-pivot-bar-item-renderer [aria-selected=true] c3-icon[icon-state-filled]{display:none!important}' +
      'html.glide-gm-open ytm-pivot-bar-item-renderer [aria-selected=true] c3-icon[icon-state-outline]{display:inline-flex!important}' +
      'html.glide-gm-open #glide-music-tab{font-weight:700}' +
      '#glide-music{position:fixed;left:0;right:0;z-index:2;overflow-y:auto;overscroll-behavior:contain;background:' + BG + ';color:' + T1 + ';font-family:' + F + '}' +
      // 길게 누를 때 웹뷰가 글자를 선택하고(파란 막·손잡이) 자기 진동까지 내던 것 막음 (2026-12-01 사용자: "웹기반이라 글자도 선택됨"). 입력칸은 그대로
      '#glide-music,#glide-np,.gm-sheet,.gm-scrim{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}#glide-music input,.gm-sheet input,#glide-music textarea{-webkit-user-select:text;user-select:text;-webkit-touch-callout:default}' +
      '#glide-music[hidden]{display:none}' +
      '.gm-top{position:sticky;top:0;z-index:2;background:' + BG + ';padding:10px 0 0}' +
      '.gm-brand{display:flex;align-items:center;gap:10px;padding:0 16px 8px}' +
      '.gm-brand b{flex:none;white-space:nowrap;font:800 22px/1 ' + F + ';letter-spacing:-.5px}' +
      // 좁은 화면(폴드2 바깥 320px·글자 110%)에서 제목이 'Glid/e/Musi/c'로 꺾였음 → 한 줄, 좁으면 글자만 줄임 (2026-11-25)
      '@media (max-width:360px){.gm-brand b{font-size:19px}}.gm-brand b span{color:' + AC + '}' +
      '.gm-search{flex:1;min-width:0;display:flex;align-items:center;gap:8px;height:38px;padding:0 12px;border-radius:19px;background:' + CH + '}' +
      '.gm-search i{flex:none;width:18px;height:18px;background-color:' + T2 + ';-webkit-mask:url("' + gmIcon('search') + '") center/18px 18px no-repeat}' +
      '.gm-search input{all:unset;flex:1;min-width:0;font:400 14px/1 ' + F + ';color:' + T1 + '}' +
      '.gm-tabs{display:flex;gap:4px;padding:0 10px;border-bottom:1px solid rgba(128,128,128,.18)}' +
      '.gm-tabs button{all:unset;padding:10px 10px 11px;font:600 15px/1 ' + F + ';color:' + T2 + ';cursor:pointer;border-bottom:3px solid transparent}' +
      '.gm-tabs button[aria-pressed=true]{color:' + T1 + ';border-bottom-color:' + T1 + '}' +
      '.gm-seg{display:flex;gap:8px;padding:14px 16px 4px}.gm-seg:not(.gm-sort){overflow-x:auto;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 24px),transparent)}.gm-seg::-webkit-scrollbar{display:none}.gm-seg button{flex:none}.gm-empty{justify-content:center;padding:28px 16px!important}' +
      '.gm-seg button{all:unset;padding:7px 14px;border-radius:17px;background:' + CH + ';font:600 13px/1 ' + F + ';cursor:pointer}' +
      '.gm-seg button[aria-pressed=true]{background:' + T1 + ';color:' + BG + '}' +
      '.gm-seg.gm-sort{padding:2px 16px 6px}.gm-resort{animation:gmresort .22s cubic-bezier(.2,0,0,1) both}@keyframes gmresort{from{opacity:0;transform:translateY(6px)}}' +
      '.gm-head{display:flex;align-items:flex-end;gap:10px;padding:16px 16px 6px}' +
      '.gm-head div{flex:1;min-width:0}.gm-head h2{margin:0;font:800 20px/1.25 ' + F + '}.gm-head p{margin:3px 0 0;font:400 12px/1.4 ' + F + ';color:' + T2 + '}' +
      // 좁은 화면(폴드2 바깥 320px) + 폰 글자 크기 110%에서 버튼 글자가 한 글자씩 꺾였음('전체 듣/기', '셔/플', '시대/별') → 한 줄 고정, 넘치면 줄을 옆으로 밂 (2026-11-25 실기)
      '#glide-music button{white-space:nowrap}.gm-seg,.gm-acts{overflow-x:auto;scrollbar-width:none}.gm-seg::-webkit-scrollbar,.gm-acts::-webkit-scrollbar{display:none}.gm-seg button,.gm-acts button{flex:none}' +
      '.gm-acts{display:flex;align-items:center;gap:8px;padding:8px 16px 10px}' +
      // 머리 줄: 'Glide Music' + 🔍 아이콘. 누르면 줄 전체가 검색창(‹ 뒤로 · 입력 · ✕)이 되고 아래가 검색 목록 (유튜브 뮤직 방식)
      'html.glide-gm-open ytm-mobile-topbar-renderer,html.glide-gm-open .mobile-topbar-header{visibility:hidden!important}' +
      '.gm-top{padding-top:6px!important}.gm-glide{all:unset;flex:0 0 40px;width:40px;height:40px;border-radius:20px;cursor:pointer;background:url("' + LOGO + '") center/26px 26px no-repeat;-webkit-tap-highlight-color:transparent}.gm-glide:active{background-color:rgba(127,127,127,.2)}.gm-top.srch .gm-glide{display:none}' +
      // 제목 로고 (사용자 고름 C, 2026-11-25): 파랑 → 시트론 그라데이션 글자 한 덩어리
      '.gm-brand b{font-weight:900!important;font-size:23px!important;letter-spacing:-.8px!important;background:linear-gradient(90deg,#6F86FF 0%,#3b5bff 45%,#DDF46A 100%);-webkit-background-clip:text;background-clip:text;color:transparent}.gm-brand b span{color:transparent!important}' +
      '@media (max-width:360px){.gm-brand b{font-size:21px!important}}' +
      '.gm-brand{min-height:44px}.gm-brand .gm-search{flex:0 0 40px;width:40px;height:40px;padding:0;margin-left:auto;justify-content:center;background:transparent;border-radius:20px;cursor:pointer}.gm-brand .gm-search i{width:22px;height:22px;-webkit-mask-size:22px 22px;background-color:' + T1 + '}.gm-brand .gm-search input{position:absolute;width:1px;opacity:0;pointer-events:none}' +
      '.gm-sback,.gm-sclr{all:unset;display:none;flex:none;width:40px;height:40px;border-radius:20px;cursor:pointer;align-items:center;justify-content:center}.gm-sback i,.gm-sclr i{width:22px;height:22px;background-color:' + T1 + ';-webkit-mask:center/22px 22px no-repeat}.gm-sclr i{width:18px;height:18px;-webkit-mask-size:18px 18px;background-color:' + T2 + '}' +
      '.gm-top.srch .gm-brand b{display:none}.gm-top.srch .gm-sback{display:flex}.gm-top.srch .gm-brand{gap:4px;padding-left:6px}.gm-top.srch .gm-brand .gm-search{flex:1 1 auto;width:auto;padding:0 6px 0 12px;justify-content:flex-start;background:' + CH + ';cursor:text}.gm-top.srch .gm-brand .gm-search i{width:18px;height:18px;-webkit-mask-size:18px 18px;background-color:' + T2 + '}.gm-top.srch .gm-brand .gm-search input{position:static;width:auto;opacity:1;pointer-events:auto}.gm-top.srch .gm-sclr.on{display:flex}' +
      '.gm-top.srch .gm-tabs{display:none}' +
      // 검색 목록: 떠 있는 카드 대신 머리 줄 아래를 꽉 채운 목록
      '.gm-top.srch .gm-sug{left:0!important;right:0!important;top:100%!important;width:auto!important;border-radius:0;box-shadow:none;background:' + BG + ';max-height:none;height:calc(100vh - 100%);padding:6px 0 180px;box-sizing:border-box;animation:gmfade .12s both}.gm-top.srch .gm-sg-row{height:46px;padding-left:16px;font-size:15px}.gm-top.srch .gm-sg-hd{padding:8px 16px 4px}' +
      // 필터 알약·버튼: 작고 가볍게
      '.gm-seg{gap:6px!important;padding:12px 16px 2px!important}.gm-seg button{padding:6px 12px!important;font-size:12.5px!important;font-weight:600!important}' +
      '.gm-acts button{padding:8px 14px!important;font-size:13.5px!important}.gm-acts .ic{width:36px;height:36px;padding:0!important;justify-content:center;border-radius:18px!important}.gm-acts .ic i{width:18px;height:18px;-webkit-mask-size:18px 18px}' +
      '#glide-music input::-webkit-search-cancel-button{-webkit-appearance:none;display:none}' +
      // 탭: 화면 폭을 4칸으로 고르게 (오른쪽이 비지 않게)
      '.gm-tabs{gap:0!important;padding:0!important}.gm-tabs button{flex:1 1 0;text-align:center;padding:12px 0 11px!important;font-size:15px!important}' +
      // 여백 한 가지 규칙: 좌우 16px, 덩어리 사이 12px
      '.gm-seg{padding:12px 16px 0!important}.gm-cap{padding:10px 16px 0!important;font-size:12px}' +
      // 목록 머리 줄 (멜론 \'TOP100 전체듣기\' 막대처럼): 같은 높이·같은 바탕의 막대 하나 + 아이콘 칸, 아래 구분선
      '.gm-acts{margin:12px 16px 4px;padding:0 0 12px!important;gap:6px!important;border-bottom:1px solid rgba(128,128,128,.2)}' +
      '.gm-acts button{height:40px!important;box-sizing:border-box!important;display:flex!important;align-items:center!important;border-radius:10px!important;padding:0 14px!important;background:' + CH + '!important;color:' + T1 + '!important;font:700 14px/1 ' + F + '!important}' +
      '.gm-acts .p{flex:1 1 auto;justify-content:center}.gm-acts .p i{width:15px;height:15px}.gm-acts .ic{width:40px!important;flex:none;border-radius:10px!important}' +
      '.gm-head{padding:18px 16px 4px!important}.gm-head + .gm-acts{margin-top:10px}' +
      '.gm-row{padding:7px 8px 7px 12px!important;min-height:66px;box-sizing:border-box}' +
      // (2026-11-26 폰 측정: 차트 탭을 누를 때 100곡 줄을 한꺼번에 배치·그려 1~2장 밀림) 화면 밖 줄은 배치·그리기를 건너뜀. 높이는 한 번 그려진 값을 기억
      '.gm-row{content-visibility:auto;contain-intrinsic-size:auto 66px}' +
      // 장르·무드 칸: 대표곡 고화질 표지 + 아래쪽 어둡게 + 이름 (멜론 무드 타일처럼). 표지를 받기 전엔 색 칸
      '.gm-grid{gap:10px!important;padding:10px 16px 4px!important}.gm-grid button{height:auto!important;aspect-ratio:16/10!important;min-height:84px;padding:0!important;align-items:flex-end!important;background:var(--gc)!important;border-radius:12px!important;overflow:hidden}' +
      '.gm-grid button::before{display:none}.gm-grid button img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .25s}.gm-grid button img.ok{opacity:1}' +
      '.gm-grid button::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 35%,rgba(0,0,0,.72))}' +
      '.gm-grid button b{position:relative;z-index:1;padding:0 12px 10px;font:800 16px/1.2 ' + F + ';color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 3px rgba(0,0,0,.4)}' +
      '.gm-sub{padding:20px 16px 0!important;font-size:18px!important}' +
      '.gm-vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
      '.gm-cap{padding:12px 16px 0;font:400 12px/1.3 ' + F + ';color:' + T2 + '}.gm-cap + .gm-acts{padding-top:6px}' +
      '.gm-acts button{all:unset;display:flex;align-items:center;gap:6px;padding:9px 16px;border-radius:20px;font:700 14px/1 ' + F + ';cursor:pointer}' +
      '.gm-acts.on .p,.gm-acts.on .s{background:' + AC + '!important;color:#fff!important}' +
      '.gm-acts .p{background:' + T1 + ';color:' + BG + '}.gm-acts .s{background:' + CH + ';color:' + T1 + '}' +
      '.gm-acts i{width:16px;height:16px;background-color:currentColor;-webkit-mask:center/16px 16px no-repeat}' +
      '.gm-row{display:flex;align-items:center;gap:12px;padding:8px 8px 8px 12px;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
      '.gm-row:active{background:' + CH + '}' +
      '.gm-rank{flex:none;width:28px;text-align:center;font:800 16px/1 ' + F + '}.gm-rank.t{color:' + T1 + '}' +
      '.gm-art{flex:none;width:52px;height:52px;border-radius:6px;overflow:hidden;background:' + CH + '}' +
      // 지금 듣는 곡 표시 (멜론·유튜브 뮤직 앱처럼): 제목 강조색 + 썸네일 위 막대 그림 (2026-11-25)
      '.gm-art{position:relative}.gm-row.now .gm-txt b{color:' + AC + '}.gm-row.now .gm-art::after{content:"";position:absolute;inset:0;background:rgba(0,0,0,.5) url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27%23fff%27%3E%3Crect x=%274%27 y=%2710%27 width=%273.2%27 height=%2710%27 rx=%271.2%27/%3E%3Crect x=%2710.4%27 y=%274%27 width=%273.2%27 height=%2716%27 rx=%271.2%27/%3E%3Crect x=%2716.8%27 y=%278%27 width=%273.2%27 height=%2712%27 rx=%271.2%27/%3E%3C/svg%3E") center/22px 22px no-repeat}' +
      '.gm-art img{width:100%;height:100%;object-fit:cover;display:block}' +
      '.gm-txt{flex:1;min-width:0}.gm-txt b{display:block;font:600 15px/1.3 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.gm-txt span{display:block;margin-top:3px;font:400 13px/1.3 ' + F + ';color:' + T2 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.gm-row button{all:unset;flex:none;width:40px;height:40px;display:flex;align-items:center;justify-content:center;cursor:pointer;border-radius:20px}' +
      '.gm-row button i{width:20px;height:20px;background-color:' + T2 + ';-webkit-mask:url("' + gmIcon('more') + '") center/20px 20px no-repeat}' +
      '.gm-row button.pl i{background-color:' + T1 + ';-webkit-mask-image:url("' + gmIcon('play') + '")}' +
      '.gm-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;padding:14px 16px}' +
      '.gm-grid button{all:unset;position:relative;overflow:hidden;height:52px;border-radius:8px;padding:0 12px 0 20px;box-sizing:border-box;background:' + CH + ';color:' + T1 + ';font:700 15px/1.2 ' + F + ';cursor:pointer;display:flex;align-items:center;white-space:nowrap;text-overflow:ellipsis}' +
      '.gm-grid button::before{content:"";position:absolute;left:0;top:0;bottom:0;width:7px;background:var(--gc)}' +
      '.gm-sub{padding:18px 16px 2px;font:800 18px/1.25 ' + F + '}' +
      '.gm-note{padding:28px 20px;text-align:center;font:400 14px/1.5 ' + F + ';color:' + T2 + '}' +
      '.gm-load{padding:22px;text-align:center;font:400 13px/1 ' + F + ';color:' + T2 + '}' +
      '.gm-body>*{animation:gmin .26s cubic-bezier(.2,0,0,1) both}@keyframes gmin{from{opacity:0;transform:translateY(8px)}}' +
      '.gm-rank{display:flex;flex-direction:column;align-items:center;gap:3px}.gm-d{font:700 10px/1 ' + F + ';letter-spacing:-.2px}.gm-d.up{color:#ff4d5e}.gm-d.dn{color:#4d8bff}.gm-d.nw{color:' + AC + '}.gm-d.eq{color:' + T2 + ';opacity:.6}' +
      '.gm-row,.gm-card,.gm-arts button,.gm-grid button,.gm-acts button{transition:transform .15s cubic-bezier(.2,0,0,1),background-color .15s}.gm-row.hold{transform:scale(.975);background:' + CH + ';transition:transform .3s cubic-bezier(.3,0,.2,1),background-color .12s}.gm-card:active,.gm-arts button:active,.gm-grid button:active,.gm-acts button:active{transform:scale(.97)}' +
      '.gm-scrim{position:fixed;inset:0;z-index:2147483640;background:rgba(0,0,0,.45);animation:gmfade .2s both}.gm-scrim.out{animation:gmfade .2s reverse both}@keyframes gmfade{from{opacity:0}}' +
      '.gm-sheet{position:fixed;left:0;right:0;bottom:0;z-index:2147483641;padding:0 0 calc(10px + env(safe-area-inset-bottom));border-radius:20px 20px 0 0;background:' + BG + ';color:' + T1 + ';font-family:' + F + ';box-shadow:0 -6px 24px rgba(0,0,0,.25);animation:gmup .26s cubic-bezier(.2,0,0,1) both;transition:transform .2s cubic-bezier(.2,0,0,1)}' +
      '.gm-sheet.out{animation:gmdown .2s cubic-bezier(.4,0,1,1) both}@keyframes gmup{from{transform:translateY(100%)}}@keyframes gmdown{to{transform:translateY(100%)}}' +
      '.gm-sg{width:36px;height:4px;margin:8px auto 6px;border-radius:2px;background:rgba(128,128,128,.45)}' +
      '.gm-sh{display:flex;align-items:center;gap:12px;padding:8px 20px 12px;border-bottom:1px solid rgba(128,128,128,.18)}.gm-sh img{width:48px;height:48px;border-radius:6px;object-fit:cover}.gm-sh div{min-width:0}.gm-sh b{display:block;font:700 15px/1.3 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-sh span{font:400 13px/1.3 ' + F + ';color:' + T2 + '}' +
      '.gm-mi{all:unset;display:flex;align-items:center;gap:16px;width:100%;box-sizing:border-box;padding:14px 22px;font:500 15px/1.2 ' + F + ';cursor:pointer}.gm-mi:active{background:' + CH + '}.gm-mi i{flex:none;width:22px;height:22px;background-color:' + T1 + ';-webkit-mask:center/22px 22px no-repeat}' +
      '.gm-stat{display:flex;gap:10px;padding:14px 16px 2px}.gm-stat div{flex:1;padding:14px;border-radius:14px;background:' + CH + '}.gm-stat small{display:block;font:500 12px/1 ' + F + ';color:' + T2 + '}.gm-stat b{display:block;margin:8px 0 4px;font:800 22px/1 ' + F + '}.gm-stat span{font:400 11px/1.3 ' + F + ';color:' + T2 + '}' +
      '.gm-cards{display:flex;gap:10px;overflow-x:auto;padding:6px 16px 8px;scrollbar-width:none}.gm-cards::-webkit-scrollbar{display:none}' +
      '.gm-card{all:unset;position:relative;flex:none;width:148px;height:148px;border-radius:14px;padding:14px;box-sizing:border-box;color:#fff;display:flex;flex-direction:column;justify-content:flex-end;cursor:pointer;background-size:cover}' +
      '.gm-card b{font:800 17px/1.2 ' + F + '}.gm-card span{margin-top:4px;font:400 11px/1.3 ' + F + ';opacity:.85}.gm-card i{position:absolute;top:12px;right:12px;width:30px;height:30px;border-radius:15px;background:#fff;-webkit-mask:none}.gm-card i::after{content:"";position:absolute;inset:7px;background:#111;-webkit-mask:url("' + gmIcon('play') + '") center/16px 16px no-repeat}' +
      '.gm-arts{display:flex;gap:14px;overflow-x:auto;padding:6px 16px 8px;scrollbar-width:none}.gm-arts::-webkit-scrollbar{display:none}' +
      '.gm-arts button{all:unset;flex:none;width:76px;text-align:center;cursor:pointer}.gm-arts img{width:76px;height:76px;border-radius:38px;object-fit:cover;background:' + CH + '}.gm-arts b{display:block;margin-top:6px;font:600 13px/1.2 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-arts span{font:400 11px/1 ' + F + ';color:' + T2 + '}' +
      '.gm-back{all:unset;display:flex;align-items:center;gap:4px;padding:12px 12px 0;font:600 14px/1 ' + F + ';cursor:pointer}.gm-back i{width:20px;height:20px;background-color:' + T1 + ';-webkit-mask:url("' + gmIcon('back') + '") center/20px 20px no-repeat}' +
      // 시안 E 매거진 (2026-12-01): 머리말(밝은 화면 파랑·어두운 화면 시트론) · 큰 제목 · 표지 모자이크 · 둥근 ▶
      '.gm-eb{font:700 11px/1.3 ' + F + ';letter-spacing:.14em;color:' + AC + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}html.glide-rec-dark .gm-eb{color:' + LIME + '}' +
      '.gm-hero{padding:14px 20px 2px}.gh-top{display:flex;gap:16px;align-items:flex-end}.gh-tx{flex:1;min-width:0}' +
      '.gh-tx h2{margin:8px 0 0;font:900 32px/1.1 ' + F + ';letter-spacing:-1.2px;word-break:keep-all;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}@media (max-width:340px){.gh-tx h2{font-size:27px}.gh-mos{width:84px!important;height:84px!important}}' +
      '.gh-mos{flex:none;width:96px;height:96px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px;border-radius:14px;overflow:hidden;transform:rotate(4deg);box-shadow:0 12px 28px rgba(0,0,0,.35);background:' + CH + '}.gh-mos.one{grid-template-columns:1fr}.gh-mos img{width:100%;height:100%;object-fit:cover;display:block}' +
      '.gh-row{display:flex;align-items:center;gap:8px;margin-top:16px;min-width:0}.gh-sp{flex:1}' +
      '.gh-meta{min-width:0;padding:7px 10px;border-radius:8px;background:' + CH + ';font:500 12px/1.2 ' + F + ';color:' + T2 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background-color .15s,color .15s}.gh-row.on .gh-meta,.gm-hero:has(.gh-row.on) .gh-meta{background:' + AC + ';color:#fff}.gh-tx .gh-meta{display:inline-block;max-width:100%;box-sizing:border-box;margin-top:12px;vertical-align:top}.gh-row{margin-top:14px!important}' +
      '.gh-b{all:unset;flex:none;box-sizing:border-box;width:44px;height:44px;border-radius:22px;border:1px solid rgba(128,128,128,.38);display:flex;align-items:center;justify-content:center;cursor:pointer;color:' + T1 + ';-webkit-tap-highlight-color:transparent;transition:transform .15s cubic-bezier(.2,0,0,1)}.gh-b:active{transform:scale(.92)}' +
      '.gh-b i{width:18px;height:18px;background-color:currentColor;-webkit-mask:center/18px 18px no-repeat}' +
      '.gh-b.gh-play{width:56px;height:56px;border-radius:28px;border:0;background:' + LIME + ';color:#0b0b0d;box-shadow:0 8px 22px rgba(166,190,40,.3)}.gh-b.gh-play i{width:22px;height:22px;-webkit-mask-size:22px 22px}.gh-row.on .gh-play{background:' + AC + ';color:#fff}' +
      '.gh-pill{all:unset;flex:none;box-sizing:border-box;height:44px;padding:0 20px;border-radius:22px;display:flex;align-items:center;gap:8px;font:700 14px/1 ' + F + ';cursor:pointer;white-space:nowrap;-webkit-tap-highlight-color:transparent;transition:transform .15s cubic-bezier(.2,0,0,1)}.gh-pill:active{transform:scale(.95)}' +
      '.gh-pill i{width:16px;height:16px;background-color:currentColor;-webkit-mask:center/16px 16px no-repeat}.gh-pill.p{background:' + LIME + ';color:#0b0b0d}.gh-pill.o{border:1px solid rgba(128,128,128,.4);color:' + T1 + '}.gh-pill.s{height:36px;padding:0 14px;font-size:13px;background:' + CH + ';color:' + T1 + '}.gh-pill.gh-big{height:52px;padding:0 30px;font-size:15px;font-weight:900}' +
      '.gm-seg.gm-ul{gap:22px!important;padding:16px 20px 0!important;border-bottom:1px solid rgba(128,128,128,.18);-webkit-mask-image:none}.gm-seg.gm-ul button{background:none!important;padding:0 0 10px!important;border-radius:0!important;color:' + T2 + '!important;font:500 14px/1 ' + F + '!important}.gm-seg.gm-ul button[aria-pressed=true]{color:' + T1 + '!important;font-weight:700!important;box-shadow:inset 0 -2px 0 ' + T1 + '}' +
      '.gm-feat{all:unset;display:block;position:relative;box-sizing:border-box;width:calc(100% - 40px);margin:16px 20px 6px;height:120px;border-radius:14px;overflow:hidden;cursor:pointer;background:#222;-webkit-tap-highlight-color:transparent;transition:transform .15s}.gm-feat:active{transform:scale(.98)}' +
      '.gm-feat img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.gm-feat::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.78),rgba(0,0,0,.15) 80%)}' +
      '.gm-feat>div{position:absolute;left:16px;right:74px;bottom:14px;z-index:1;color:#fff}.gm-feat .gm-eb{color:' + LIME + '!important}.gm-feat b{display:block;margin-top:4px;font:900 19px/1.2 ' + F + ';letter-spacing:-.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-feat span{display:block;font:400 12px/1.3 ' + F + ';color:#e8e8ea;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.gm-feat>i{position:absolute;right:14px;bottom:14px;z-index:1;width:44px;height:44px;border-radius:22px;background:rgba(255,255,255,.92)}.gm-feat>i::before{content:"";position:absolute;inset:0;background:#0b0b0d;-webkit-mask:url("' + gmIcon('play') + '") center/18px 18px no-repeat}' +
      '.gm-sec{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:22px 20px 4px}.gm-sec h3{margin:0;font:900 20px/1.2 ' + F + ';letter-spacing:-.6px}.gm-sec button{all:unset;padding:10px 0 10px 12px;font:700 13px/1 ' + F + ';color:' + AC + ';cursor:pointer}html.glide-rec-dark .gm-sec button{color:' + LIME + '}' +
      '.gm-ah{position:relative;height:300px;overflow:hidden;background:' + CH + '}.gm-ah>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 30%}.gm-ah::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.15) 0%,rgba(0,0,0,0) 30%,' + BG + ' 100%)}' +
      '.gm-hb{all:unset;position:absolute;left:10px;top:10px;z-index:2;width:40px;height:40px;border-radius:20px;background:rgba(0,0,0,.38);display:flex;align-items:center;justify-content:center;cursor:pointer}.gm-hb i{width:22px;height:22px;background:#fff;-webkit-mask:url("' + gmIcon('back') + '") center/22px 22px no-repeat}' +
      '.gm-ahx{position:absolute;left:20px;right:20px;bottom:14px;z-index:1}.gm-ahx h2{margin:6px 0 0;font:900 40px/1.05 ' + F + ';letter-spacing:-1.5px;word-break:keep-all;overflow-wrap:anywhere}.gm-ahx p{margin:6px 0 0;font:400 13px/1.3 ' + F + ';color:' + T2 + '}' +
      '.gm-aacts{display:flex;align-items:center;gap:10px;padding:6px 20px 0}' +
      '.gm-pacts.on .sl,.gm-aacts.on .sl{background:' + AC + '!important;color:#fff!important}' +
      '.gm-rel{all:unset;box-sizing:border-box;display:flex;gap:14px;align-items:center;width:calc(100% - 40px);margin:6px 20px 4px;padding:12px;border-radius:14px;background:' + CH + ';cursor:pointer}.gm-rel img{flex:none;width:72px;height:72px;border-radius:8px;object-fit:cover}.gm-rel div{min-width:0}.gm-rel b{display:block;margin-top:4px;font:700 16px/1.3 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-rel span{display:block;font:400 12px/1.3 ' + F + ';color:' + T2 + '}' +
      '.gm-pbar{display:flex;align-items:center;padding-right:6px}.gm-pbar .gm-back{padding-top:0;min-height:44px}.gm-pbar .gh-b{border:0}.gm-pbar .pl-more{align-self:center}' +
      '.gm-phd{display:flex;flex-direction:column;align-items:center;text-align:center;padding:2px 20px 0}.gm-phd .gm-pcv{border-radius:16px;box-shadow:0 18px 40px rgba(0,0,0,.4);max-width:60vw;max-height:60vw}.gm-phd .gm-eb{margin-top:20px}' +
      '.gm-phd h2{margin:6px 0 0;font:900 26px/1.2 ' + F + ';letter-spacing:-.8px;word-break:keep-all;overflow-wrap:anywhere}.gm-phd p{margin:6px 0 0;font:400 13px/1.3 ' + F + ';color:' + T2 + '}' +
      '.gm-pacts{display:flex;justify-content:center;align-items:center;gap:12px;padding:16px 20px 8px}' +
      '.gm-sugg{margin:14px 20px 6px;padding:14px 16px 6px;border-radius:14px;background:' + CH + '}.gm-sugg .gm-eb{color:' + T2 + '!important}.gm-sugg .r{display:flex;align-items:center;gap:10px;padding:8px 0;cursor:pointer}.gm-sugg img{flex:none;width:40px;height:40px;border-radius:6px;object-fit:cover}.gm-sugg .r>div{flex:1;min-width:0}' +
      '.gm-sugg b{display:block;font:700 14px/1.3 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-sugg span{display:block;font:400 12px/1.3 ' + F + ';color:' + T2 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-sugg button{all:unset;flex:none;height:34px;padding:0 14px;border-radius:17px;background:rgba(128,128,128,.22);font:700 13px/34px ' + F + ';cursor:pointer}' +
      '.gm-msheet .gm-mhd{display:flex;align-items:center;gap:14px;padding:4px 20px 0}.gm-mhd img{flex:none;width:76px;height:76px;border-radius:10px;object-fit:cover;box-shadow:0 8px 20px rgba(0,0,0,.3)}.gm-mhd .tx{flex:1;min-width:0}' +
      '.gm-mhd b{display:block;margin-top:4px;font:900 19px/1.25 ' + F + ';letter-spacing:-.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-mhd span{display:block;margin-top:2px;font:400 13px/1.3 ' + F + ';color:' + T2 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.gm-mhd .lk{all:unset;flex:none;width:44px;height:44px;display:flex;align-items:center;justify-content:center;cursor:pointer;border-radius:22px}.gm-mhd .lk i{width:22px;height:22px;background-color:' + T1 + ';-webkit-mask:url("' + gmIcon('heart') + '") center/22px 22px no-repeat}.gm-mhd .lk.on i{background-color:#ff4f7b;-webkit-mask-image:url("' + gmIcon('heartf') + '")}' +
      '.gm-mt{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:18px 20px 8px}.gm-mt button{all:unset;box-sizing:border-box;height:70px;border-radius:14px;background:' + CH + ';display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font:700 12.5px/1 ' + F + ';cursor:pointer;color:' + T1 + ';transition:transform .15s}.gm-mt button:active{transform:scale(.95)}' +
      '.gm-mt button.p{background:' + LIME + ';color:#0b0b0d}.gm-mt i{width:20px;height:20px;background-color:currentColor;-webkit-mask:center/20px 20px no-repeat}' +
      '.gm-ebp{padding:16px 20px 10px;color:' + T2 + '!important}' +
      '.gm-srow{display:flex;align-items:center;gap:8px;padding:20px 20px 6px}.gm-srow>b{font:900 18px/1.2 ' + F + ';letter-spacing:-.4px;white-space:nowrap;min-width:0;overflow:hidden;text-overflow:ellipsis}' +
      // 폴드 바깥 화면(320) 등 좁은 폭: '노래 56곡'이 '노래 56…'으로 잘리던 것 → 여백·간격을 줄여 자리 마련
      '@media (max-width:350px){.gm-srow{gap:4px;padding-left:16px;padding-right:12px}.gm-srow>b{font-size:17px;letter-spacing:-.6px}.gm-srow .gm-sortb{padding:0 2px 0 4px}}' +
      '.gm-sortb{all:unset;flex:none;height:36px;padding:0 6px 0 10px;display:flex;align-items:center;gap:2px;font:500 13px/1 ' + F + ';color:' + T2 + ';cursor:pointer}.gm-sortb i{width:16px;height:16px;background-color:currentColor;-webkit-mask:url("' + gmIcon('down') + '") center/16px 16px no-repeat}' +
      '.gm-kd{display:inline-block;margin-right:5px;padding:1px 5px;border-radius:4px;background:' + CH + ';font:700 10.5px/1.4 ' + F + ';color:' + T2 + ';font-style:normal;vertical-align:1px}' +
      '.gm-corr{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:14px 20px 0;padding:10px 14px;border-radius:12px;background:' + CH + ';font:500 13px/1.35 ' + F + '}.gm-corr span{flex:1;min-width:0}.gm-corr button{all:unset;padding:6px 0;font:700 13px/1 ' + F + ';color:' + AC + ';cursor:pointer}html.glide-rec-dark .gm-corr button{color:' + LIME + '}' +
      '.gm-gcard{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;width:calc(100% - 40px);margin:16px 20px 0;padding:16px;border-radius:14px;background:' + CH + ';cursor:pointer}.gm-gcard>div{flex:1;min-width:0}.gm-gcard b{display:block;margin-top:4px;font:900 22px/1.2 ' + F + ';letter-spacing:-.6px}.gm-gcard>i{width:22px;height:22px;background-color:' + T2 + ';-webkit-mask:url("' + gmIcon('back') + '") center/22px 22px no-repeat;transform:rotate(180deg)}' +
      '.gm-sg-song,.gm-sg-art{height:56px!important;gap:12px!important}.gm-sg-song img,.gm-sg-art img,.gm-sg-av{flex:none;width:40px;height:40px;object-fit:cover;border-radius:6px;background:' + CH + '}.gm-sg-art img,.gm-sg-av{border-radius:20px}.gm-sg-song>div,.gm-sg-art>div{flex:1;min-width:0}.gm-sg-song b,.gm-sg-art b{display:block;font:600 14px/1.3 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-sg-song span,.gm-sg-art span{display:block;font:400 12px/1.3 ' + F + ';color:' + T2 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-sg-rk{flex:none;width:16px;font:800 14px/1 ' + F + ';font-style:normal;text-align:center;color:' + T1 + '}.gm-sg-none{padding:16px 14px;font:400 13px/1.4 ' + F + ';color:' + T2 + '}.gm-sg-hs{display:flex;gap:12px;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;padding:6px 14px 12px;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 24px),transparent)}.gm-sg-hs::-webkit-scrollbar{display:none}.gm-sg-hs::after{content:"";flex:none;width:4px}.gm-sg-hs button{all:unset;flex:none;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .12s}.gm-sg-hs button:active{transform:scale(.95)}.gm-sg-ar button{width:68px;display:flex;flex-direction:column;align-items:center;gap:7px}.gm-sg-ar img{width:64px;height:64px;border-radius:32px;object-fit:cover;background:' + CH + '}.gm-sg-ar span{max-width:100%;font:600 12px/1.2 ' + F + ';color:' + T1 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-sg-gen button{position:relative;width:112px;height:68px;border-radius:10px;overflow:hidden;background:linear-gradient(135deg,var(--gc),rgba(0,0,0,.55))}.gm-sg-gen img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.gm-sg-gen button::after{content:"";position:absolute;inset:0;background:linear-gradient(transparent 30%,rgba(0,0,0,.62))}.gm-sg-gen span{position:absolute;left:9px;right:6px;bottom:7px;z-index:1;font:700 13px/1.2 ' + F + ';color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-top.srch .gm-sug .gm-sg-hd{padding-top:14px}' +
      '.gm-mi.on span{font-weight:800}.gm-srow .gh-pill.on{background:' + AC + ';color:#fff}' +
      '.gm-acard{position:relative;display:block;box-sizing:border-box;margin:0 20px;height:176px;border-radius:18px;overflow:hidden;background:#2a2320;animation:gmfade .2s both}.gm-acard .bg{position:absolute;left:-30px;top:-30px;width:calc(100% + 60px);height:calc(100% + 60px);object-fit:cover;filter:blur(22px) saturate(1.3) brightness(.85)}.gm-acard::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 25%,rgba(0,0,0,.72))}' +
      '.gm-acard .av{position:absolute;left:16px;top:16px;z-index:1;width:72px;height:72px;border-radius:36px;border:3px solid rgba(255,255,255,.85);box-sizing:border-box;object-fit:cover;background:#1b1b1f}' +
      '.gm-acard .tx{position:absolute;left:16px;right:84px;bottom:14px;z-index:1;color:#fff;pointer-events:none}.gm-acard .tx b{display:block;font:900 26px/1.15 ' + F + ';letter-spacing:-.8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-acard .tx span{display:block;margin-top:2px;font:400 12.5px/1.3 ' + F + ';color:#e6e6ea;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.gm-acgo{all:unset;position:absolute;inset:0;z-index:2;cursor:pointer;-webkit-tap-highlight-color:transparent}.gm-acgo:active{background:rgba(255,255,255,.06)}.gm-acard .gh-play{position:absolute;right:14px;bottom:14px;z-index:3;width:52px;height:52px}' +
      '.gm-ahead{display:flex;align-items:center;gap:16px;padding:16px 16px 4px}.gm-ahead img{width:84px;height:84px;border-radius:42px;object-fit:cover;background:' + CH + ';box-shadow:0 6px 20px rgba(0,0,0,.25)}.gm-ahead h2{margin:0;font:800 24px/1.2 ' + F + '}.gm-ahead p{margin:4px 0 0;font:400 12px/1 ' + F + ';color:' + T2 + '}' +
      '.gm-ysheet{max-height:78%;display:flex;flex-direction:column}.gm-ys{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:6px 16px 14px}' +
      '.gm-ys h4{margin:16px 4px 8px;font:800 14px/1 ' + F + ';color:' + T2 + '}.gm-yg{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.gm-yg:first-child{grid-template-columns:1fr;margin-top:6px}' +
      '.gm-yb{all:unset;padding:11px 0;border-radius:10px;background:' + CH + ';text-align:center;font:600 14px/1 ' + F + ';cursor:pointer;transition:transform .15s}.gm-yb:active{transform:scale(.95)}.gm-yb.on{background:' + AC + ';color:#fff}' +
      '#glide-music .gh-pick{all:unset;cursor:pointer;white-space:normal;-webkit-tap-highlight-color:transparent}#glide-music .gh-pick i{display:inline-block;width:.7em;height:.7em;margin-left:5px;vertical-align:.02em;opacity:.6;background-color:currentColor;-webkit-mask:url("' + gmIcon('down') + '") center/contain no-repeat}' +
      '.gh-tx:has(.gh-pick){cursor:pointer}.gh-tx:has(.gh-pick):active h2{opacity:.6}' +
      '.gm-ysheet.gm-cksh{height:min(74%,600px)}.gm-ckw{flex:1;min-height:0;display:flex;flex-direction:column}.gm-ckl{position:relative;padding-top:2px}' +
      '.gm-ckk{display:flex;gap:4px;margin:4px 16px 0;padding:4px;border-radius:12px;background:' + CH + '}.gm-ckk button{all:unset;flex:1 1 0;padding:9px 0;border-radius:9px;text-align:center;font:600 14px/1 ' + F + ';color:' + T2 + ';cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background-color .15s,color .15s}.gm-ckk button[aria-pressed=true]{background:' + T1 + ';color:' + BG + '}' +
      '.gm-seg.gm-ul.gm-ckp{gap:0!important;padding:8px 16px 0!important;overflow:visible}.gm-seg.gm-ckp button{flex:1 1 0!important;text-align:center;padding:10px 0 11px!important}' +
      '.gm-ckr{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:12px;min-height:52px;padding:0 8px;border-radius:10px;cursor:pointer;-webkit-tap-highlight-color:transparent}.gm-ckr:active{background:' + CH + '}' +
      '.gm-ckr b{flex:1;min-width:0;font:600 15px/1.2 ' + F + ';color:' + T1 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-ckr span{flex:none;font:500 13px/1 ' + F + ';color:' + T2 + '}.gm-ckr i{flex:none;width:20px;height:20px;background-color:transparent;-webkit-mask:url("' + gmIcon('check') + '") center/20px 20px no-repeat}' +
      '.gm-ckr.on b{font-weight:800;color:' + AC + '}.gm-ckr.on i{background-color:' + AC + '}html.glide-rec-dark .gm-ckr.on b{color:' + LIME + '}html.glide-rec-dark .gm-ckr.on i{background-color:' + LIME + '}' +
      '.gh-sub{margin-top:6px;font:500 13px/1.3 ' + F + ';color:' + T2 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.gm-mi.red span{color:#ff5a5f}' +
      '.pl-cv{position:relative;flex:none;border-radius:10px;overflow:hidden;background:' + CH + ';display:grid}.pl-cv.q{grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr}.pl-cv img{width:100%;height:100%;object-fit:cover;display:block}' +
      '.pl-cv i{width:100%;height:100%;background-color:' + T2 + ';-webkit-mask:url("' + gmIcon('note') + '") center/40% 40% no-repeat;opacity:.6}.pl-cv i.plus{-webkit-mask-image:url("' + gmIcon('plus') + '");opacity:.9}' +
      '.pl-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:14px 12px;padding:8px 16px 6px}' +
      // 넓은 화면(폴드 펼침·가로·태블릿): 2칸 고정이면 플레이리스트 카드·장르 칸이 한 변 230px 넘게 커짐 → 칸 수를 늘림 (유튜브 뮤직처럼)
      '@media (min-width:560px){.pl-grid,.gm-grid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}}' +
      // 장르·무드 머리 사진: 둥근 큰 칸에 사진, 아래쪽을 어둡게 해 흰 글자
      '.gh-top.gh-bg{position:relative;min-height:170px;margin:0 -4px;padding:16px;border-radius:16px;overflow:hidden;background:#222;box-sizing:border-box}' +
      '.gh-bg>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.gh-bg::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.05) 25%,rgba(0,0,0,.72))}' +
      '.gh-bg .gh-tx{position:relative;z-index:1;color:#fff}.gh-bg .gm-eb{color:#fff;opacity:.85}.gh-bg .gh-tx h2{color:#fff;text-shadow:0 2px 10px rgba(0,0,0,.35)}.gh-bg .gh-meta{background:rgba(0,0,0,.45);color:#fff}' +
      '@media (min-width:560px){.gh-top.gh-bg{min-height:220px}}' +
      // 검색칸에 글자 칠 때(포커스 + 키보드 올라옴 = glide-gm-kb, gmKbCheck): 아래 재생 막대·유튜브 탭 줄이 키보드 위로 올라와 최근 검색어를 가리던 것 → 숨김 (유튜브 뮤직 앱처럼). 키보드가 내려가거나 포커스가 빠지면 다시 보임
      'html.glide-gm-kb:has(#glide-music:not([hidden]) .gm-search input:focus) #glide-np,html.glide-gm-kb:has(#glide-music:not([hidden]) .gm-search input:focus) ytm-pivot-bar-renderer{visibility:hidden!important}' +
      // 탭 줄을 숨긴 자리(음악 화면 아래 57px)로 뒤의 유튜브 화면이 비쳐 보이던 것 → 그동안 음악 화면을 맨 아래까지
      'html.glide-gm-kb:has(#glide-music:not([hidden]) .gm-search input:focus) #glide-music{bottom:0!important}' +
      // 넓은 화면: 가수 사진(정사각)을 폭 전체로 늘리면 위아래가 잘려 로고·얼굴이 안 보임 → 오른쪽에 정사각 그대로, 왼쪽은 배경으로 스며들게
      '@media (min-width:560px){.gm-ah>img{left:auto;width:300px;object-position:center;-webkit-mask-image:linear-gradient(90deg,transparent,#000 40%);mask-image:linear-gradient(90deg,transparent,#000 40%)}}' +
      '.pl-card{all:unset;display:flex;flex-direction:column;min-width:0;cursor:pointer;transition:transform .15s}.pl-card:active{transform:scale(.97)}.pl-card .pl-cv{width:100%!important;height:auto!important;aspect-ratio:1/1}' +
      '.pl-card b{display:block;margin-top:8px;font:700 14px/1.3 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pl-card span{margin-top:2px;font:400 12px/1.3 ' + F + ';color:' + T2 + '}.pl-card.nw .pl-cv{background:transparent;border:1.5px dashed rgba(128,128,128,.45)}' +
      '.pl-sheet{max-height:80%;display:flex;flex-direction:column}.pl-pick{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:6px 0 8px}' +
      '.pl-row{all:unset;display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;padding:9px 20px;cursor:pointer}.pl-row:active{background:' + CH + '}.pl-row .pl-cv{width:48px;height:48px}.pl-row div{min-width:0}.pl-row b{display:block;font:600 15px/1.3 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pl-row span{font:400 12px/1.3 ' + F + ';color:' + T2 + '}.pl-row.nw b{color:' + AC + '}.pl-row.nw .pl-cv{border:1.5px dashed rgba(128,128,128,.45);background:transparent}' +
      '.pl-ask{display:flex;gap:10px;padding:14px 20px 8px}.pl-ask input{all:unset;flex:1;min-width:0;height:44px;padding:0 14px;border-radius:12px;background:' + CH + ';font:500 15px/1 ' + F + ';color:' + T1 + '}' +
      '.pl-ok{all:unset;flex:none;height:44px;padding:0 18px;border-radius:12px;background:' + AC + ';color:#fff;font:700 14px/44px ' + F + ';cursor:pointer;text-align:center}.pl-ok.red{flex:1;background:#e5484d}' +
      // 받은 플레이리스트 담기 창: 앞 5곡 미리보기 · 담기 버튼 한 줄
      '.pl-imp{padding:2px 20px 6px}.pl-imp div{font:400 14px/1.65 ' + F + ';color:' + T2 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pl-imp .more{opacity:.75}.pl-btns{display:flex;padding:8px 20px 16px}.pl-btns .pl-ok{flex:1}' +
      '.pl-hd{display:flex;align-items:center;gap:16px;padding:14px 12px 4px 16px}.pl-hd>div{flex:1;min-width:0}.pl-hd h2{margin:0;font:800 22px/1.25 ' + F + ';word-break:keep-all}.pl-hd p{margin:6px 0 0;font:400 13px/1 ' + F + ';color:' + T2 + '}' +
      '.pl-more{all:unset;align-self:flex-start;width:40px;height:40px;border-radius:20px;display:flex;align-items:center;justify-content:center;cursor:pointer}.pl-more i{width:20px;height:20px;background-color:' + T2 + ';-webkit-mask:url("' + gmIcon('more') + '") center/20px 20px no-repeat}' +
      '.pl-srow{display:flex;justify-content:flex-end;padding:2px 10px 0}.pl-list.sorted .gm-row{padding-left:16px}.pl-list .gm-row{padding-left:4px}.pl-hdl{flex:none;width:30px;height:48px;margin-right:-6px;display:flex;align-items:center;justify-content:center;touch-action:none}.pl-hdl i{width:20px;height:20px;background-color:' + T2 + ';opacity:.6;-webkit-mask:url("' + gmIcon('drag') + '") center/20px 20px no-repeat}' +
      '.pl-list .gm-row.mv{transition:transform .18s cubic-bezier(.2,0,0,1)}.pl-list .gm-row.drag{position:relative;z-index:2;background:' + CH + ';box-shadow:0 6px 18px rgba(0,0,0,.2);border-radius:10px}' +
      '#glide-music .gm-row.sel{background:rgba(59,91,255,.16)}' +
      '#glide-music.gm-selmode .gm-row>button:last-child i{width:22px;height:22px;border-radius:11px;box-sizing:border-box;border:2px solid ' + T2 + ';background:transparent;-webkit-mask:none;opacity:.7}' +
      '#glide-music.gm-selmode .gm-row.sel>button:last-child i{border:0;opacity:1;background:' + AC + ' url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22%3E%3Cpath d=%22M9.5 16.2 5.8 12.5l-1.4 1.4 5.1 5.1L20 8.5l-1.4-1.4z%22 fill=%22%23fff%22/%3E%3C/svg%3E") center/16px 16px no-repeat}' +
      '#glide-music.gm-selmode .gm-row:active,#glide-music.gm-selmode .gm-row.hold{transform:none}' +
      '#glide-music .gm-row.sel>button:last-child i{transition:transform .18s cubic-bezier(.2,0,0,1.6)}#glide-music .gm-row.pop>button:last-child i{transform:scale(.6)}' +
      '.gm-selbar{position:absolute;left:0;right:0;top:0;min-height:100%;box-sizing:border-box;padding:8px 0 12px;z-index:3;display:flex;flex-direction:column;justify-content:center;gap:10px;background:' + BG + ';border-bottom:1px solid rgba(128,128,128,.18);animation:gmsel .18s cubic-bezier(.2,0,0,1) both}.gm-selbar.out{animation:gmsel .16s reverse both}@keyframes gmsel{from{opacity:0;transform:translateY(-6px)}}' +
      '.gm-sh1{display:flex;align-items:center;gap:6px;padding:0 12px 0 6px}.gm-sh1 b{flex:1;font:800 18px/1 ' + F + '}' +
      '.gm-sx{all:unset;width:40px;height:40px;border-radius:20px;display:flex;align-items:center;justify-content:center;cursor:pointer}.gm-sx i{width:22px;height:22px;background-color:' + T1 + ';-webkit-mask:url("' + gmIcon('close') + '") center/22px 22px no-repeat}' +
      '.gm-sall{all:unset;padding:8px 10px;font:700 14px/1 ' + F + ';color:' + AC + ';cursor:pointer}' +
      '.gm-sdock{position:fixed;left:8px;right:8px;z-index:3;display:flex;height:60px;padding:0 4px;box-sizing:border-box;border-radius:14px;background:linear-gradient(' + CH + ',' + CH + '),' + BG + ';color:' + T1 + ';box-shadow:0 8px 24px rgba(0,0,0,.28),0 0 0 1px rgba(128,128,128,.14);font-family:' + F + ';animation:gmdock .2s cubic-bezier(.2,0,0,1) both}.gm-sdock.out{animation:gmdock .16s reverse both}@keyframes gmdock{from{opacity:0;transform:translate3d(0,14px,0)}}' +
      '.gm-sdock button{all:unset;flex:1 1 auto;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;border-radius:10px;font:600 11px/1.1 ' + F + ';letter-spacing:-.2px;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background-color .12s}.gm-sdock button:active{background:rgba(128,128,128,.2)}' +
      '.gm-sdock i{width:22px;height:22px;flex:none;background-color:currentColor;-webkit-mask:center/22px 22px no-repeat}.gm-sdock span{max-width:100%;overflow:hidden;text-overflow:ellipsis}.gm-sdock .red{color:#ff5a5f}#glide-music.gm-selmode .gm-body{padding-bottom:76px}' +
      '#glide-np{position:fixed;left:8px;right:8px;z-index:3;display:flex;align-items:center;gap:4px;height:60px;padding:0 6px 0 8px;border-radius:14px;background:linear-gradient(' + CH + ',' + CH + '),' + BG + ';color:' + T1 + ';box-shadow:0 8px 24px rgba(0,0,0,.28),0 0 0 1px rgba(128,128,128,.14);overflow:hidden;font-family:' + F + ';cursor:pointer;-webkit-tap-highlight-color:transparent;will-change:transform}' +
      '#glide-np.np-in{animation:npin .32s cubic-bezier(.05,.7,.1,1) both}@keyframes npin{from{transform:translate3d(0,22px,0) scale(.97);opacity:0}}' +
      '#glide-np .np-v{position:relative;flex:1;min-width:0;align-self:stretch;overflow:hidden}' +
      '#glide-np .np-k{position:absolute;inset:0;display:flex;align-items:center;will-change:transform}' +
      '#glide-np .np-k.np-swap{animation:npsw .28s cubic-bezier(.2,.9,.25,1) both}@keyframes npsw{from{transform:translate3d(14px,0,0);opacity:0}}' +
      '#glide-np[hidden]{display:none}' +
      '#glide-np img{flex:none;width:44px;height:44px;border-radius:8px;object-fit:cover;background:rgba(128,128,128,.3)}' +
      '#glide-np .np-tx{flex:1;min-width:0;margin-left:8px}#glide-np .np-tx b{display:block;font:700 14.5px/1.3 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#glide-np .np-tx span{display:block;margin-top:2px;font:400 12.5px/1.3 ' + F + ';opacity:.65;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-np button{all:unset;flex:none;width:40px;height:44px;display:flex;align-items:center;justify-content:center;cursor:pointer;border-radius:22px}#glide-np button:active{transform:scale(.9)}' +
      '#glide-np button i{width:22px;height:22px;background-color:currentColor;-webkit-mask:center/22px 22px no-repeat}#glide-np button:nth-of-type(2) i{width:26px;height:26px;-webkit-mask-size:26px 26px}' +
      '#glide-np .np-tr{position:absolute;left:12px;right:12px;bottom:0;height:2px;background:rgba(128,128,128,.35);border-radius:1px}#glide-np:not(.live) .np-tr{display:none}#glide-np .np-pg{display:block;height:100%;width:0;background:' + AC + ';border-radius:1px;transition:width .5s linear}' +
      '#glide-music.np-on .gm-body{padding-bottom:76px}' +
      '.gm-sug{position:absolute;left:12px;right:12px;top:48px;z-index:5;max-height:50vh;overflow-y:auto;overscroll-behavior:contain;padding:4px 0;border-radius:12px;background:linear-gradient(' + CH + ',' + CH + '),' + BG + ';box-shadow:0 6px 16px rgba(0,0,0,.18),0 0 0 1px rgba(128,128,128,.12);animation:gmsel .14s cubic-bezier(.2,0,0,1) both}' +
      '.gm-sg-row{display:flex;align-items:center;gap:10px;padding:0 2px 0 12px;height:38px;font:400 14px/1.2 ' + F + ';color:' + T1 + ';cursor:pointer;-webkit-tap-highlight-color:transparent}.gm-sg-row:active{background:rgba(128,128,128,.14)}' +
      '.gm-sg-hd{display:flex;align-items:center;justify-content:space-between;padding:6px 12px 2px;font:600 12px/1 ' + F + ';color:' + T2 + '}.gm-sg-hd button{all:unset;padding:6px 2px;font:500 12px/1 ' + F + ';color:' + T2 + ';cursor:pointer}' +
      '.gm-sg-row span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.gm-sg-ic{flex:none;width:15px;height:15px;background-color:' + T2 + ';-webkit-mask:url("' + gmIcon('search') + '") center/15px 15px no-repeat}' +
      '.gm-sg-row.r .gm-sg-ic{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%272%27 stroke-linecap=%27round%27%3E%3Ccircle cx=%2712%27 cy=%2712%27 r=%279%27/%3E%3Cpath d=%27M12 7v5l3 2%27/%3E%3C/svg%3E")}' +
      '.gm-sg-x,.gm-sg-fill{all:unset;flex:none;width:34px;height:34px;display:flex;align-items:center;justify-content:center;cursor:pointer;border-radius:20px}' +
      '.gm-sg-x::after,.gm-sg-fill::after{content:"";width:13px;height:13px;background-color:' + T2 + ';-webkit-mask:url("' + gmIcon('close') + '") center/13px 13px no-repeat}' +
      '.gm-sg-fill::after{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23000%27 stroke-width=%272%27 stroke-linecap=%27round%27%3E%3Cpath d=%27M17 17L7 7M7 15V7h8%27/%3E%3C/svg%3E")}' +
      // 시안 A (2026-11-30): 머리 줄 = 'Glide Music' + 검색칸 + », 그 아래 알약 버튼 줄(전체·차트·최신·장르·내 음악, 고른 것 시트론)
      '.gm-brand b{font-size:20px!important}.gm-brand .gm-search{flex:1 1 auto!important;width:auto!important;height:36px!important;padding:0 12px!important;margin-left:0!important;justify-content:flex-start!important;gap:6px!important;background:' + CH + '!important;border-radius:18px!important;min-width:0}' +
      '.gm-brand .gm-search i{width:16px!important;height:16px!important;-webkit-mask-size:16px 16px!important;background-color:' + T2 + '!important}' +
      '.gm-ph{min-width:0;font:400 13px/1 ' + F + ';color:' + T2 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-ph::after{content:"노래·가수 검색"}@media (max-width:340px){.gm-ph::after{content:"검색"}}.gm-top.srch .gm-ph{display:none}' +
      '.gm-tabs{gap:0!important;padding:0 6px!important;border-bottom:1px solid var(--gm-hl)!important;overflow:visible!important}' +
      '.gm-tabs button{flex:1 1 0!important;min-width:0;text-align:center;padding:11px 0 0!important;border-radius:0!important;border-bottom:0!important;background:none!important;box-shadow:none!important;color:' + T2 + '!important;font:600 15px/1 ' + F + '!important}' +
      '.gm-tabs button span{position:relative;display:inline-block;padding:0 2px 11px}.gm-tabs button span::after{content:"";position:absolute;left:0;right:0;bottom:0;height:3px;border-radius:3px 3px 0 0;background:transparent;transition:background-color .15s}' +
      '.gm-tabs button[aria-pressed=true]{color:' + T1 + '!important;font-weight:800!important}.gm-tabs button[aria-pressed=true] span::after{background:' + AC + '}html.glide-rec-dark .gm-tabs button[aria-pressed=true] span::after{background:' + LIME + '}' +
      '@media (max-width:340px){.gm-tabs button{font-size:14px!important}}' +
      '.gm-sc{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:6px 16px 2px}' +
      '.gm-sc button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:8px;height:52px;min-width:0;border-radius:8px;background:' + CH + ';overflow:hidden;cursor:pointer;-webkit-tap-highlight-color:transparent}.gm-sc button:active{opacity:.75}' +
      '.gm-sc .pl-cv{border-radius:0!important}.gm-sc b{min-width:0;padding-right:8px;font:700 12.5px/1.25 ' + F + ';white-space:normal;word-break:keep-all;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}' +
      '.gm-hh{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:22px 16px 6px}.gm-hh h2{margin:0;min-width:0;font:800 18px/1.25 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-hh button{all:unset;flex:none;padding:6px 0;font:600 13px/1 ' + F + ';color:' + T2 + ';cursor:pointer}' +
      '.gm-cards{display:flex;gap:12px;padding:6px 16px 16px;overflow-x:auto;scrollbar-width:none}.gm-cards::-webkit-scrollbar{display:none}' +
      '.gm-card{all:unset;flex:none;width:128px;cursor:pointer;-webkit-tap-highlight-color:transparent}.gm-card:active{opacity:.75}.gm-card b{display:block;margin-top:6px;font:700 13px/1.3 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-card span{display:block;font:400 11.5px/1.35 ' + F + ';color:' + T2 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.gm-badge{margin-left:6px;padding:2px 6px;border-radius:4px;background:' + LIME + ';color:#111;font:800 10px/1 ' + F + ';vertical-align:2px}' +
      // 첫 화면 실시간 차트 알약·시각 · 지금 뜨는 곡 표시 · 인기 검색어 2칸
      '.gm-seg.gm-hseg{padding:2px 16px 0!important}.gm-hcap{padding:8px 16px 2px!important}.gm-hch{min-height:60px}' +
      '.gm-hs{flex:none;font:500 12px/1 ' + F + ';color:' + T2 + '}' +
      '.gm-rcv{position:relative;width:128px;height:128px}.gm-rb{position:absolute;left:6px;top:6px;padding:4px 6px;border-radius:6px;background:rgba(0,0,0,.66);color:#fff;font:800 11px/1 ' + F + ';letter-spacing:-.2px}.gm-rb.up{color:#ff7682}.gm-rb.nw{color:' + LIME + '}' +
      '.gm-kw{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(5,auto);grid-auto-flow:column;column-gap:14px;padding:2px 16px 6px}' +
      '.gm-kw button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:9px;min-width:0;height:44px;cursor:pointer;-webkit-tap-highlight-color:transparent}.gm-kw button:active{opacity:.6}' +
      '.gm-kw em{flex:none;width:16px;font:800 15px/1 ' + F + ';font-style:normal;text-align:center}.gm-kw button:nth-child(-n+3) em{color:' + AC + '}html.glide-rec-dark .gm-kw button:nth-child(-n+3) em{color:' + LIME + '}' +
      '.gm-kw span:not(.gm-d){flex:1;min-width:0;font:600 14px/1.3 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-kw .gm-d{flex:none}' +
      '.gm-sug .gm-kw{padding:0 16px 4px}' +
      // 검색 화면 = 유튜브 앱 검색과 같게 (2026-12-13 사용자: "검색창이 막 만든 느낌, 버튼감·글꼴·글씨 크기, 유튜브 뮤직에도"): ← · 둥근 40 검색칸(✕ 안쪽) · 줄 48 · 글자 16 · 아이콘 24 · 글자는 68부터 · 누르면 줄 전체 옅게
      '.gm-top.srch .gm-brand{padding:0 8px 0 2px!important;gap:2px!important}.gm-top.srch .gm-sback{width:48px;height:48px;border-radius:24px}' +
      '.gm-top.srch .gm-sback i{width:24px;height:24px;-webkit-mask:url("' + SR_BACK + '") center/24px 24px no-repeat!important;background-color:' + T1 + '}' +
      '.gm-top.srch .gm-brand .gm-search{height:40px!important;border-radius:20px!important;padding:0 44px 0 16px!important;gap:0!important}.gm-top.srch .gm-brand .gm-search i{display:none}.gm-top.srch .gm-brand .gm-search input{font:400 16px/1.2 ' + F + '}' +
      '.gm-top.srch .gm-sclr{position:relative;z-index:1;margin-left:-46px}.gm-top.srch .gm-sclr i{width:20px!important;height:20px!important;-webkit-mask:url("' + SR_X + '") center/20px 20px no-repeat!important;background-color:' + T1 + '!important}' +
      '.gm-top.srch .gm-sg-row{height:auto!important;min-height:48px;box-sizing:border-box;padding:4px 0 4px 16px!important;gap:28px;font:400 16px/20px ' + F + '!important;transition:background-color .25s cubic-bezier(.2,0,0,1)}' +
      '.gm-top.srch .gm-sg-row:active{background:rgba(0,0,0,.1);transition:none}html.glide-rec-dark .gm-top.srch .gm-sg-row:active{background:rgba(255,255,255,.1)}' +
      '.gm-top.srch .gm-sg-row>span{white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;word-break:keep-all;overflow-wrap:anywhere}' +
      '.gm-top.srch .gm-sg-ic{width:24px;height:24px;background-color:' + T1 + ';-webkit-mask:url("' + SR_MAG + '") center/24px 24px no-repeat}.gm-top.srch .gm-sg-row.r .gm-sg-ic{-webkit-mask-image:url("' + SR_HIS + '")}' +
      '.gm-top.srch .gm-sg-x,.gm-top.srch .gm-sg-fill{width:48px;height:40px;margin-left:-20px}.gm-top.srch .gm-sg-x::after{width:20px;height:20px;-webkit-mask:url("' + SR_X + '") center/20px 20px no-repeat}' +
      '.gm-top.srch .gm-sg-fill::after{width:24px;height:24px;background-color:' + T1 + ';-webkit-mask:url("' + SR_FILL + '") center/24px 24px no-repeat}' +
      '.gm-top.srch .gm-sg-hd{padding:16px 16px 6px!important;font:500 16px/1.2 ' + F + ';color:' + T1 + '}.gm-top.srch .gm-sg-hd button{font:400 14px/1 ' + F + '}' +
      '.gm-top.srch .gm-sg-song,.gm-top.srch .gm-sg-art{min-height:60px!important;gap:16px!important}.gm-top.srch .gm-sg-song b,.gm-top.srch .gm-sg-art b{font:500 16px/1.3 ' + F + '}.gm-top.srch .gm-sg-song span,.gm-top.srch .gm-sg-art span{font:400 13px/1.35 ' + F + '}' +
      '@media (max-width:340px){.gm-kw{column-gap:10px}.gm-kw button{gap:7px}.gm-kw span:not(.gm-d){font-size:13.5px}}' +
      // ---- 첫 화면 다듬기 (2026-12-14 사용자: "지금은 밋밋한 느낌, 더 세련되게" — 구조·기능은 그대로): 위쪽 색 번짐(스크롤하면 머리 줄이 다시 불투명),
      // 옅은 테두리가 있는 유리 느낌 칸, 표지 없는 바로가기는 색 아이콘, 차트 1위는 표지를 흐리게 깐 큰 카드, 뜨는 곡엔 재생 동그라미, 믹스는 표지 안 이름, 가수는 동그란 사진
      '#glide-music{--gm-s1:rgba(0,0,0,.045);--gm-s2:rgba(0,0,0,.09);--gm-hl:rgba(0,0,0,.07)}html.glide-rec-dark #glide-music{--gm-s1:rgba(255,255,255,.07);--gm-s2:rgba(255,255,255,.13);--gm-hl:rgba(255,255,255,.08)}' +
      '#glide-music.gm-home::before{content:"";position:absolute;left:0;right:0;top:0;height:440px;max-height:100%;z-index:-1;pointer-events:none;background:radial-gradient(130% 78% at 6% 0%,rgba(59,91,255,.17),transparent 62%),radial-gradient(85% 56% at 100% 4%,rgba(221,244,106,.34),transparent 64%)}' +
      'html.glide-rec-dark #glide-music.gm-home::before{background:radial-gradient(130% 78% at 6% 0%,rgba(59,91,255,.44),transparent 62%),radial-gradient(85% 56% at 100% 4%,rgba(221,244,106,.12),transparent 64%)}' +
      '#glide-music.gm-home .gm-top{transition:background-color .2s,box-shadow .2s}#glide-music.gm-home:not(.gm-scrolled) .gm-top:not(.srch){background:transparent}#glide-music.gm-home.gm-scrolled .gm-top{box-shadow:0 1px 0 var(--gm-hl)}' +
      '.gm-brand .gm-search,.gm-tabs button:not([aria-pressed=true]){box-shadow:inset 0 0 0 1px var(--gm-hl)}.gm-top.srch .gm-brand .gm-search{box-shadow:none}' +
      '.gm-sc{padding:8px 16px 2px}.gm-sc button{height:56px;border-radius:12px;background:var(--gm-s1);box-shadow:inset 0 0 0 1px var(--gm-hl);transition:transform .15s cubic-bezier(.2,0,0,1),background-color .15s}.gm-sc button:active{opacity:1;transform:scale(.97);background:var(--gm-s2)}' +
      '.gm-sc b{font-size:13px;letter-spacing:-.2px}.gm-sc .gm-ic{background:linear-gradient(135deg,var(--c1),var(--c2))}.gm-sc .gm-ic i{background-color:#fff;opacity:.96;-webkit-mask-size:42% 42%}' +
      '.k-liked{--c1:#5b4bff;--c2:#b58cff}.k-recent{--c1:#ff8a4c;--c2:#ff4d7a}.k-chart{--c1:#00c76a;--c2:#0a9bd6}.k-mix{--c1:#3b5bff;--c2:#27c4e8}.k-top{--c1:#ffb23e;--c2:#ff6a3d}.k-again{--c1:#8b5cf6;--c2:#ec4899}' +
      '.gm-hh{align-items:center;padding:28px 16px 8px}.gm-hh h2{font:800 20px/1.25 ' + F + ';letter-spacing:-.6px}.gm-hh button{display:flex;align-items:center;padding:8px 0 8px 10px}.gm-hh button::after{content:"";width:6px;height:6px;margin:0 2px 0 5px;border-top:1.6px solid currentColor;border-right:1.6px solid currentColor;transform:rotate(45deg)}' +
      '.gm-seg.gm-hseg button:not([aria-pressed=true]){background:var(--gm-s1);box-shadow:inset 0 0 0 1px var(--gm-hl)}' +
      '.gm-hcap.live::before{content:"";display:inline-block;width:6px;height:6px;margin-right:6px;border-radius:3px;background:#ff4d5e;vertical-align:1px}' +
      '.gm-hch .gm-row .gm-art{border-radius:8px}' +
      '.gm-hch .gm-row.h1{position:relative;isolation:isolate;overflow:hidden;content-visibility:visible;margin:10px 16px 6px;padding:12px 4px 12px 8px!important;min-height:96px;border-radius:18px;background:#1c1d24;color:#fff}' +
      '.gm-hch .gm-row.h1::before{content:"";position:absolute;inset:-40%;z-index:-2;background:var(--cv) center/cover no-repeat;filter:blur(28px) saturate(1.7)}' +
      '.gm-hch .gm-row.h1::after{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;background:linear-gradient(100deg,rgba(0,0,0,.52),rgba(0,0,0,.24));box-shadow:inset 0 0 0 1px rgba(255,255,255,.1)}' +
      '.gm-hch .gm-row.h1 .gm-art{width:72px;height:72px;border-radius:12px;box-shadow:0 8px 22px rgba(0,0,0,.38)}.gm-hch .gm-row.h1 .gm-rank{width:30px;font-size:24px;color:#fff}.gm-hch .gm-row.h1 .gm-d.eq{color:rgba(255,255,255,.7)}' +
      '.gm-hch .gm-row.h1 .gm-txt b{font:800 17px/1.3 ' + F + ';letter-spacing:-.3px;white-space:normal;word-break:keep-all;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}.gm-hch .gm-row.h1 .gm-txt span{color:rgba(255,255,255,.78)}' +
      '.gm-hch .gm-row.h1 button i{background-color:#fff}.gm-hch .gm-row.h1.now .gm-txt b{color:' + LIME + '}.gm-hch .gm-row.h1.sel::after{box-shadow:inset 0 0 0 2px ' + LIME + '}.gm-hch .gm-row.h1:active::after,.gm-hch .gm-row.h1.hold::after{background:linear-gradient(100deg,rgba(0,0,0,.36),rgba(0,0,0,.1))}' +
      '.gm-hch .gm-row.h1 .gm-d.nw{color:' + LIME + '}.gm-hch .gm-row.h1 .gm-kd{background:rgba(255,255,255,.18);color:#fff}' +
      // 차트 좌우 넘기기 (2026-12-14 사용자): 5곡씩 한 쪽. 브라우저 기본 가로 스크롤 + 쪽 맞춤(한 번에 한 쪽), 아래에 가는 위치 막대
      '.gm-hpg{display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;overscroll-behavior-x:contain;scrollbar-width:none}.gm-hpg::-webkit-scrollbar{display:none}' +
      '.gm-hp{flex:0 0 100%;min-width:0;display:flex;flex-direction:column;scroll-snap-align:start;scroll-snap-stop:always}.gm-hp .gm-row{content-visibility:visible}.gm-hp:not(:first-child){justify-content:center}.gm-hp:not(:first-child) .gm-row{flex:0 0 75px}' + // 75 = 첫 쪽 높이(1위 카드 112 + 4×66 = 376) ÷ 5 내림. 늘려 채우면(flex 1) 75.2px 가 돼 고른 줄 사이에 1px 틈이 보임
      '.gm-hpi{width:40px;height:3px;margin:8px auto 0;border-radius:2px;background:var(--gm-s2);overflow:hidden}.gm-hpi i{display:block;height:100%;border-radius:2px;background:' + T1 + ';opacity:.55}' +
      '.gm-cards{padding:6px 16px 10px;align-items:flex-start}.gm-card .pl-cv{border-radius:12px}.gm-card .pl-cv::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 1px rgba(128,128,128,.18);pointer-events:none}' +
      '.gm-card b{margin-top:8px;font-size:13.5px;letter-spacing:-.2px}.gm-rb{left:8px;top:8px;padding:4px 7px;border-radius:8px;background:rgba(0,0,0,.62)}' +
      '.gm-rcv::after{content:"";position:absolute;right:8px;bottom:8px;width:32px;height:32px;border-radius:16px;background:' + LIME + ' url("' + gmIcon('play') + '") 56% 50%/16px 16px no-repeat;box-shadow:0 4px 12px rgba(0,0,0,.35)}' +
      '.gm-body .gm-kw{margin:2px 16px 6px;padding:6px 14px;border-radius:16px;background:var(--gm-s1);box-shadow:inset 0 0 0 1px var(--gm-hl)}.gm-body .gm-kw button{height:42px}' +
      '.gm-mcv{position:relative;width:128px;height:128px;border-radius:12px;overflow:hidden}.gm-mcv::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 36%,rgba(0,0,0,.82));pointer-events:none}' +
      '.gm-mcv::before{content:"";position:absolute;left:10px;top:10px;z-index:1;width:20px;height:4px;border-radius:2px;background:var(--mc)}' +
      '.gm-card.mx b{position:absolute;left:10px;right:10px;bottom:10px;z-index:1;margin:0;color:#fff;font:800 15px/1.2 ' + F + ';letter-spacing:-.3px;white-space:normal;word-break:keep-all}.gm-card.mx span{margin-top:8px}' +
      '.gm-card.ar .pl-cv{border-radius:50%}.gm-card.ar b,.gm-card.ar span{text-align:center}' +
      '@media (max-width:340px){.gm-body .gm-kw{margin:2px 12px 6px;padding:4px 10px}.gm-hch .gm-row.h1{margin:10px 12px 6px}.gm-hch .gm-row.h1 .gm-art{width:64px;height:64px}.gm-hch .gm-row.h1 .gm-txt b{font-size:16px}.gm-hh h2{font-size:19px}}';
    (document.head || document.documentElement).appendChild(st);
  }
  function gmEnsureTab() {
    var tab = document.getElementById('glide-music-tab');
    if (!gmOn()) { if (tab) tab.parentNode.removeChild(tab); if (GM.open) gmClose(); return; }
    var bar = document.querySelector('ytm-pivot-bar-renderer');
    if (!bar) return;
    var items = bar.querySelectorAll('ytm-pivot-bar-item-renderer');
    if (!items.length) return;
    // 홈 · 구독 · 추천 · 음악 · 내 페이지: 마지막 칸(내 페이지) 바로 앞 (추천 탭은 음악 탭 앞에 들어감)
    var last = items[items.length - 1];
    if (tab && tab.parentNode === bar && tab.nextElementSibling === last) return;
    gmCss();
    if (!tab) {
      tab = G.el('div', { id: 'glide-music-tab', role: 'tab', 'aria-label': '음악' }, [G.el('div', { 'class': 'pivot-bar-item-tab' }, [G.el('i'), G.el('div', { 'class': 'pivot-bar-item-title', text: '음악' })])]);
      tab.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (GM.open) { if (GM.el.scrollTop > 0) GM.el.scrollTo({ top: 0, behavior: 'smooth' }); } else gmOpen(); }, true);
    }
    bar.insertBefore(tab, last);
    recEnsureTab(); // 추천 탭이 음악 탭 앞에 오게
  }
  // ---- 검색 연관 검색어·최근 검색어 ----
  var GM_SH = 'glide:gmSearchHist';
  function gmDoSearch(q) {
    q = String(q || '').trim(); if (!q) return;
    var from = '';
    if (gmIsCho(q)) { var cm = gmChoMatch(q)[0]; if (cm) { from = q; q = cm.t; } }
    var h = (gmLsGet(GM_SH) || []).filter(function (x) { return x !== q; }); h.unshift(q); gmLsSet(GM_SH, h.slice(0, 20));
    gmSugClose();
    if (GM.input) { GM.input.value = q; GM.input.blur(); }
    gmPush(); GM.q = q; GM.qFrom = from; GM.qExact = false; GM.view = 'search'; gmSrch(true); gmRender(); if (GM.el) GM.el.scrollTop = 0;
  }
  // 검색 모드 (머리 줄 전체가 검색창). 검색 결과 화면에서도 켜 둠(검색어 보임). 끄면 탭·제목으로
  function gmSrchOn() { return !!(GM.top && GM.top.classList.contains('srch')); }
  function gmSrch(on) {
    if (!GM.top || gmSrchOn() === on) return;
    GM.top.classList.toggle('srch', on);
    if (!on) { gmSugClose(); if (GM.input) { GM.input.blur(); if (GM.view !== 'search') GM.input.value = ''; } }
    var c = GM.top.querySelector('.gm-sclr'); if (c) c.classList.toggle('on', !!(on && GM.input && GM.input.value));
    lastGeom = ''; reportGeom();
  }
  // ‹ : 목록이 떠 있으면 닫고, 검색 결과 화면이면 이전 화면, 아니면 검색 모드 끝
  function gmSrchBack() {
    if (GM.view === 'search') { gmSugClose(); if (!gmBack()) { GM.view = 'home'; gmRender(); } if (GM.view !== 'search') gmSrch(false); return; }
    gmSrch(false);
  }
  function gmSugClose() { if (GM.sug) { GM.sug.remove(); GM.sug = null; lastGeom = ''; reportGeom(); } clearTimeout(GM.sugT); }
  // ---- 검색칸 아래 목록 (2026-12-01 검색 개선 5~7) ----
  //  빈칸(검색 모드): 최근 검색어 · 많이 찾는 가수(멜론 TOP100 가수) · 지금 많이 듣는 노래 5곡(누르면 듣기) · 장르·무드 (멜론·유튜브 뮤직 검색 첫 화면처럼)
  //  치는 중: 맨 위에 바로 가는 결과 — 가수(공식 아티스트 채널 사진) · 내 음악·차트에 있는 곡 — 그 아래 연관 검색어(노래와 상관없는 '근황'·'리액션'·'인테리어' 같은 것은 숨김)
  //  초성만(ㄴㅈㅅ): 가수·곡 이름의 초성으로 찾음 (연관 검색어 주소는 초성을 영문 자판 글자로 바꿔 버림)
  var GM_CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  function gmCho(t) { return String(t || '').toLowerCase().split('').map(function (c) { var k = c.charCodeAt(0) - 0xAC00; return k >= 0 && k < 11172 ? GM_CHO[Math.floor(k / 588)] : /[ㄱ-ㅎ0-9a-z]/.test(c) ? c : ''; }).join(''); }
  function gmIsCho(q) { var t = String(q || '').replace(/\s+/g, ''); return t.length >= 2 && /^[ㄱ-ㅎ]+$/.test(t); }
  // 초성으로 찾을 이름이 처음부터 없으면 못 찾으므로 많이 찾는 가수 이름을 조금 넣어 둠 (나머지는 차트·내 음악에서)
  var GM_POP_ART = ['아이유', '뉴진스', '아이브', '에스파', '르세라핌', '블랙핑크', '방탄소년단', '세븐틴', '스트레이 키즈', '트와이스', '레드벨벳', '빅뱅', '지드래곤', '태연', '임영웅', '성시경', '박효신', '아이들', '있지', '엔믹스', '투어스', '라이즈', '데이식스', '잔나비', '악뮤', '볼빨간사춘기', '폴킴', '이무진', '김광석', '이문세', '백예린', '헤이즈', '크러쉬', '지코', '화사', '마마무', '오마이걸', '소녀시대', '샤이니', '엑소', '비투비', '에이티즈', '키스오브라이프', '베이비몬스터', '일릿', '로제', '제니', '리사', '지수', '정국', '지민', '장범준', '윤하', '이찬원', '영탁', '송가인', '멜로망스', '에일리', '다비치', '거미', '백지영', '김범수', '나얼', '이승철', '조용필', '아이콘', '위너', '엔하이픈', '투모로우바이투게더', '더보이즈', '플레이브', '하이키', '우디', '케이시', '정승환', '이승기', '십센치', '혁오', '검정치마'];
  // 이 폰에서 아는 곡들: 차트(받아 둔 것) · 좋아요 · 최근 들은 곡 · 플레이리스트 · 들은 기록
  var GM_KNOWN = { at: 0, songs: null, arts: null };
  function gmKnownSongs() {
    if (GM_KNOWN.songs && Date.now() - GM_KNOWN.at < 5000) return GM_KNOWN.songs;
    var out = [], seen = {}, add = function (l) { (l || []).forEach(function (x) { if (x && x.id && !seen[x.id]) { seen[x.id] = 1; out.push(x); } }); };
    try { add(gmRecentList()); } catch (e) { /* ignore */ }
    try { plAll().forEach(function (p) { add(p.items); }); } catch (e) { /* ignore */ }
    try { if (GM.cache.liked && GM.cache.liked.v) add(GM.cache.liked.v); } catch (e) { /* ignore */ }
    for (var k in GM.cache) if (/^chart:/.test(k) && GM.cache[k].v) add(GM.cache[k].v);
    try { add(gmStats().top); } catch (e) { /* ignore */ }
    GM_KNOWN.songs = out; GM_KNOWN.arts = null; GM_KNOWN.at = Date.now();
    return out;
  }
  function gmArtName(a) { return String(a || '').replace(/\s*-\s*(Topic|주제)$/i, '').replace(/\s*[\[(].*?[\])]\s*/g, ' ').replace(/\s+(official|vevo)$/i, '').trim(); }
  function gmKnownArtists() {
    var ks = gmKnownSongs(); if (GM_KNOWN.arts) return GM_KNOWN.arts;
    var cnt = {}, name = {};
    gmKnownSongs().forEach(function (x) { gmArtName(x.artist).split(/\s*[,&]\s*|\s+x\s+/i).forEach(function (a) { var n = gmNorm(a); if (n.length >= 2) { cnt[n] = (cnt[n] || 0) + 1; name[n] = name[n] || a; } }); var m = /\(([^()]{2,20})\)/.exec(String(x.artist || '')); if (m) { var n2 = gmNorm(m[1]); if (n2.length >= 2) { cnt[n2] = (cnt[n2] || 0) + 1; name[n2] = name[n2] || m[1]; } } });
    GM_POP_ART.forEach(function (a) { var n = gmNorm(a); cnt[n] = (cnt[n] || 0) + 0.5; name[n] = name[n] || a; });
    GM_KNOWN.arts = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).map(function (n) { return name[n]; });
    void ks; return GM_KNOWN.arts;
  }
  // 초성 맞추기: 가수 이름·곡 제목 (앞부분이 맞는 것 먼저)
  function gmChoMatch(q) {
    var c = String(q).replace(/\s+/g, ''), out = [], seen = {};
    var push = function (t, kind, it) { var k = gmNorm(t); if (!k || seen[k]) return; var ch = gmCho(t); var i = ch.indexOf(c); if (i < 0) return; seen[k] = 1; out.push({ t: t, kind: kind, it: it, pre: i === 0 ? 0 : 1 }); };
    gmKnownArtists().forEach(function (a) { push(a, 'artist'); });
    gmKnownSongs().forEach(function (x) { push(String(x.title || '').replace(/\s*[\[(].*?[\])]\s*/g, ' ').trim(), 'song', x); });
    return out.sort(function (a, b) { return a.pre - b.pre || (a.kind === 'artist' ? 0 : 1) - (b.kind === 'artist' ? 0 : 1); }).slice(0, 8);
  }
  // 바로 가는 결과(치는 중): 아는 가수 이름이 그 글자로 시작 + 아는 곡 제목·가수에 그 글자 (최대 곡 3)
  function gmDirect(q) {
    var n = gmNorm(q); if (n.length < 2) return { artist: '', songs: [] };
    var artist = gmKnownArtists().filter(function (a) { return gmNorm(a).indexOf(n) === 0; })[0] || '';
    var songs = gmKnownSongs().filter(function (x) { return gmNorm(x.title).indexOf(n) >= 0 || gmNorm(x.artist).indexOf(n) === 0; }).slice(0, 3);
    return { artist: artist, songs: songs };
  }
  // 노래와 상관없는 연관 검색어 숨김
  var GM_SUG_OFF = /근황|반응|드라마(?!\s?ost)|복귀|논란|사건|소송|열애|이혼|인테리어|부동산|청약|매매|시세|전세|월세|관리비|드라마\s?(줄거리|결말|다시보기)|reaction|리액션|asmr|vlog|브이로그|먹방|\blol\b|직캠|fancam|예능|뉴스|news|인터뷰|interview|광고|cf\b|메이크업|makeup|패션|outfit|코디|공항|사복|움짤|짤|meme|밈|shorts|쇼츠|틱톡|tiktok|챌린지|challenge|프로필|나이|mbti|인스타|instagram|위버스|weverse/i;
  function gmSugShow() {
    var input = GM.input; if (!input || !GM.open) return;
    var q = input.value.trim();
    clearTimeout(GM.sugT);
    if (!q) { gmSugEmpty(); return; }
    if (gmIsCho(q)) { gmSugRender({ cho: gmChoMatch(q) }); return; }
    var direct = gmDirect(q);
    gmSugRender({ direct: direct, items: (gmLsGet(GM_SH) || []).filter(function (x) { return x.indexOf(q) === 0 && x !== q; }).slice(0, 2), nRecent: 9 });
    GM.sugT = G.setTimeout.call(W, function () {
      var want = q;
      // 구글 추천어 주소가 페이지에 CORS 를 안 줌(2026-12) → 앱이 받아 넘기는 /glide-sug 먼저, 안 되면(예전 앱·PC) 바로
      var sugUrl = 'https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=ko&q=' + encodeURIComponent(want);
      fetch('/glide-sug?q=' + encodeURIComponent(want), { credentials: 'omit' })
        .then(function (r) { if (!r.ok) throw 0; return r.json(); })
        .catch(function () { return fetch(sugUrl, { credentials: 'omit' }).then(function (r) { return r.json(); }); })
        .then(function (j) {
          if (!GM.input || GM.input.value.trim() !== want || document.activeElement !== GM.input) return;
          var list = (j && j[1] || []).filter(function (x) { return typeof x === 'string' && x !== want && !GM_SUG_OFF.test(x); }).slice(0, 6);
          // 최근 검색어 중 지금 글자로 시작하는 것을 맨 위에
          var rec = (gmLsGet(GM_SH) || []).filter(function (x) { return x.indexOf(want) === 0 && x !== want && list.indexOf(x) === -1; }).slice(0, 2);
          gmSugRender({ direct: direct, items: rec.concat(list).slice(0, 6), nRecent: rec.length });
        }).catch(function () {});
      // 가수 사진: 채널 검색(로그인 없이, 같은 글자는 다시 안 받음)으로 공식 아티스트면 맨 위 가수 줄에 사진
      if (gmNorm(want).length >= 2) G.setTimeout.call(W, function () { if (!GM.input || GM.input.value.trim() !== want) return; gmGet('ai:' + want, function () { return gmArtistRaw(want); }).then(function (chs) {
        if (!GM.input || GM.input.value.trim() !== want) return;
        var inf = gmArtistPick(want, chs, {}); if (!inf) return;
        GM.sugArt = { q: want, inf: inf };
        if (GM.sug) { var row = GM.sug.querySelector('.gm-sg-art'); var nr = gmSugArtistRow(inf.name, inf); if (row) row.replaceWith(nr); else GM.sug.insertBefore(nr, GM.sug.firstChild); }
      }, function () { /* 사진 없이 */ }); }, 260);
    }, 160);
  }
  // 빈칸: 최근 검색어 → 많이 찾는 가수 → 지금 많이 듣는 노래 → 장르·무드
  function gmSugEmpty() {
    var rec = (gmLsGet(GM_SH) || []).slice(0, 6);
    if (!gmSrchOn()) { if (rec.length) gmSugRender({ items: rec, recent: true }); else gmSugClose(); return; }
    var ch = GM_CHARTS[0], c = GM.cache['chart:' + ch.id], k = GM.cache.melonkw;
    var draw = function () { var c2 = GM.cache['chart:' + ch.id], k2 = GM.cache.melonkw; if (GM.input && !GM.input.value.trim() && GM.sug && gmSrchOn()) gmSugRender({ items: (gmLsGet(GM_SH) || []).slice(0, 6), recent: true, chart: c2 && c2.v || null, chName: ch.name, kw: k2 && k2.v || null, genres: true }); };
    gmSugRender({ items: rec, recent: true, chart: c && c.v || null, chName: ch.name, kw: k && k.v || null, genres: true });
    if (!(c && c.v)) gmGet('chart:' + ch.id, function () { return gmChartList(ch); }).then(draw, function () { /* 차트 없이 */ });
    if (!(k && k.v)) gmGet('melonkw', gmMelonKw).then(draw, function () { /* 인기 검색어 없이 */ });
  }
  function gmSugArtistRow(name, inf) {
    var img = inf && inf.img ? G.el('img', { src: inf.img, alt: '' }) : G.el('i', { 'class': 'gm-sg-av' });
    var row = G.el('div', { 'class': 'gm-sg-row gm-sg-art', role: 'option' }, [img, G.el('div', {}, [G.el('b', { text: name }), G.el('span', { text: inf ? '가수 · 공식 아티스트' : '가수' })])]);
    row.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmSugClose(); if (GM.input) GM.input.blur(); if (inf) GM.ainfo = inf; var h = (gmLsGet(GM_SH) || []).filter(function (x) { return x !== name; }); h.unshift(name); gmLsSet(GM_SH, h.slice(0, 20)); gmSrch(false); gmArtist(name); }, true);
    return row;
  }
  function gmSugRender(o) {
    if (!GM.top) return;
    var items = o.items || [];
    var has = items.length || (o.cho && o.cho.length) || (o.direct && (o.direct.artist || o.direct.songs.length)) || o.genres;
    if (!has) { gmSugClose(); return; }
    var box = GM.sug;
    if (!box) {
      box = GM.sug = G.el('div', { 'class': 'gm-sug', role: 'listbox' });
      // 누르는 동안 검색창 포커스가 빠지지 않게 (blur 로 목록이 먼저 닫히지 않게)
      box.addEventListener('mousedown', function (e) { e.preventDefault(); }, true);
      box.addEventListener('touchstart', function () { GM.sugTouch = Date.now(); }, { passive: true });
      GM.top.appendChild(box);
      lastGeom = ''; reportGeom();
    }
    recClear(box);
    try {
      var lab = GM.input.closest('.gm-search'), tr = GM.top.getBoundingClientRect(), lr = lab.getBoundingClientRect();
      box.style.left = Math.round(lr.left - tr.left) + 'px'; box.style.right = Math.round(tr.right - lr.right) + 'px'; box.style.top = Math.round(lr.bottom - tr.top + 6) + 'px';
    } catch (e) { /* ignore */ }
    var hd = function (t, btn) { return G.el('div', { 'class': 'gm-sg-hd' }, [G.el('span', { text: t }), btn || null]); };
    var songRow = function (x, list, i) {
      var row = G.el('div', { 'class': 'gm-sg-row gm-sg-song', role: 'option' }, [G.el('img', { src: 'https://i.ytimg.com/vi/' + x.id + '/mqdefault.jpg', alt: '' }), G.el('div', {}, [koT(G.el('b'), x.title, x.artist), G.el('span', { text: '노래 · ' + (x.artist || '') })])]);
      row.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmSugClose(); if (GM.input) GM.input.blur(); if (list) gmPlay(list, i, false, o.chName ? { k: '차트에서 재생 중', n: o.chName } : null); else gmPlayOne(x); }, true);
      return row;
    };
    // 초성
    if (o.cho) {
      if (!o.cho.length) box.appendChild(G.el('div', { 'class': 'gm-sg-none', text: '초성에 맞는 가수·노래가 없어요' }));
      o.cho.forEach(function (m) {
        if (m.kind === 'song' && m.it) { box.appendChild(songRow(m.it)); return; }
        var row = G.el('div', { 'class': 'gm-sg-row', role: 'option' }, [G.el('i', { 'class': 'gm-sg-ic' }), G.el('span', { text: m.t })]);
        row.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmDoSearch(m.t); }, true);
        box.appendChild(row);
      });
      return;
    }
    // 바로 가는 결과
    if (o.direct) {
      var sa = GM.sugArt && GM.input && GM.sugArt.q === GM.input.value.trim() ? GM.sugArt.inf : null;
      if (sa) box.appendChild(gmSugArtistRow(sa.name, sa));
      else if (o.direct.artist) box.appendChild(gmSugArtistRow(o.direct.artist, null));
      o.direct.songs.forEach(function (x) { box.appendChild(songRow(x)); });
    }
    if (o.recent && items.length) {
      var clr = G.el('button', { type: 'button', text: '전체 삭제' });
      clr.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmLsSet(GM_SH, []); gmSugShow(); }, true);
      box.appendChild(hd('최근 검색어', clr));
    }
    items.forEach(function (t, i) {
      var isRecent = o.recent || i < (o.nRecent || 0);
      var row = G.el('div', { 'class': 'gm-sg-row' + (isRecent ? ' r' : ''), role: 'option' }, [G.el('i', { 'class': 'gm-sg-ic' }), G.el('span', { text: t })]);
      row.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.gm-sg-x,.gm-sg-fill')) return; e.preventDefault(); e.stopPropagation(); gmDoSearch(t); }, true);
      var side = isRecent
        ? G.el('button', { type: 'button', 'class': 'gm-sg-x', 'aria-label': '최근 검색어 지우기' })
        : G.el('button', { type: 'button', 'class': 'gm-sg-fill', 'aria-label': '검색창에 넣기' });
      side.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (isRecent) { gmLsSet(GM_SH, (gmLsGet(GM_SH) || []).filter(function (x) { return x !== t; })); gmSugShow(); }
        else { GM.input.value = t + ' '; GM.input.focus(); gmSugShow(); }
      }, true);
      row.appendChild(side);
      box.appendChild(row);
    });
    // 빈칸 화면: 인기 검색어(멜론) · 많이 찾는 가수 · 지금 많이 듣는 노래 · 장르·무드
    if (o.kw && o.kw.length) { box.appendChild(hd('인기 검색어 · 멜론')); box.appendChild(gmKwGrid(o.kw)); }
    if (o.chart && o.chart.length) {
      var arts = [], seenA = {};
      o.chart.slice(0, 40).forEach(function (x) { var a = gmArtName(x.artist).split(/\s*(?:,|&|\s[xX×]\s|\b(?:feat|ft)\.?\s)\s*/)[0].trim(); /* 함께 부른 곡은 첫 가수만 */ var n = gmNorm(a); if (n && !seenA[n] && arts.length < 10) { seenA[n] = 1; arts.push({ n: a, id: x.id }); } });
      box.appendChild(hd('많이 찾는 가수'));
      // 칩 구름(여러 줄 단추) 대신 동그란 사진 한 줄 — 옆으로 넘김 (2026-12-16, 사진 = 그 가수의 차트 곡 그림)
      var chips = G.el('div', { 'class': 'gm-sg-hs gm-sg-ar' });
      arts.forEach(function (a) { var b = G.el('button', { type: 'button', 'aria-label': a.n }, [G.el('img', { src: 'https://i.ytimg.com/vi/' + a.id + '/mqdefault.jpg', alt: '', loading: 'lazy' }), G.el('span', { text: a.n })]); b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmDoSearch(a.n); }, true); chips.appendChild(b); });
      box.appendChild(chips);
      box.appendChild(hd('지금 많이 듣는 노래 · ' + (o.chName || '')));
      o.chart.slice(0, 5).forEach(function (x, i) { var row = songRow(x, o.chart, i); row.insertBefore(G.el('em', { 'class': 'gm-sg-rk', text: String(i + 1) }), row.firstChild); box.appendChild(row); });
    }
    if (o.genres) {
      box.appendChild(hd('장르·무드'));
      var grid = G.el('div', { 'class': 'gm-sg-hs gm-sg-gen' }); // 장르 칸과 같은 사진의 작은 칸 한 줄 (사진이 없으면 그 장르 색)
      GM_GENRES.map(function (g) { return { n: g[0], c: g[1], q: '' }; }).concat(gmMoods().map(function (m) { return { n: m[0], c: m[1], q: m[2] }; })).forEach(function (g) {
        var key = GM_ART_FILE[g.n], im = key ? G.el('img', { src: '/glide-art/' + key + '.webp', alt: '', loading: 'lazy' }) : null;
        if (im) im.onerror = function () { im.remove(); };
        var b = G.el('button', { type: 'button', style: '--gc:' + g.c }, [im, G.el('span', { text: g.n })]);
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmSugClose(); if (GM.input) GM.input.blur(); gmSrch(false); gmPush(); GM.view = 'genre'; GM.genre = g.n; GM.genreQ = g.q; gmRender(); GM.el.scrollTop = 0; }, true);
        grid.appendChild(b);
      });
      box.appendChild(grid);
    }
  }
  function gmSugDraw(items, recent, nRecent) { gmSugRender({ items: items, recent: recent, nRecent: nRecent }); }
  function gmBuild() {
    if (GM.el && GM.el.isConnected) return;
    gmCss();
    var input = G.el('input', { type: 'search', placeholder: '노래, 가수 검색', enterkeyhint: 'search', autocomplete: 'off' });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); gmDoSearch(input.value); } });
    var sback = G.el('button', { type: 'button', 'class': 'gm-sback', 'aria-label': '검색 닫기' }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon('back') + '")' })]);
    var sclr = G.el('button', { type: 'button', 'class': 'gm-sclr', 'aria-label': '지우기' }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon('close') + '")' })]);
    // 키보드가 실제로 올라와 있을 때만(검색칸 포커스 + 화면 높이가 줄었을 때) 아래 재생 막대·유튜브 탭 줄 숨김.
    // 포커스만 보면 뒤로 가기로 키보드만 내렸을 때도 막대가 계속 숨어 있었음(폰 펼침). 폭이 바뀌면(접기·펼치기·회전) 기준 높이 새로
    W.addEventListener('resize', gmKbCheck);
    var slab = G.el('label', { 'class': 'gm-search', 'aria-label': '검색' }, [G.el('i'), G.el('span', { 'class': 'gm-ph' }), input]);
    // 유튜브 상단 바의 Glide 버튼(빠른 메뉴)을 여기로
    var gbtn = G.el('button', { type: 'button', 'class': 'gm-glide', 'aria-label': 'Glide 메뉴' });
    gbtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); G.send('openPanel', {}); }, true);
    slab.addEventListener('click', function () { if (!gmSrchOn()) { gmSrch(true); G.setTimeout.call(W, function () { input.focus(); }, 0); } });
    sback.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmSrchBack(); }, true);
    sclr.addEventListener('mousedown', function (e) { e.preventDefault(); }, true);
    sclr.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); input.value = ''; sclr.classList.remove('on'); input.focus(); gmSugShow(); }, true);
    input.addEventListener('input', function () { sclr.classList.toggle('on', !!input.value); });
    input.addEventListener('focus', function () { gmSugShow(); gmKbCheck(); });
    input.addEventListener('blur', function () { G.setTimeout.call(W, gmKbCheck, 0); });
    input.addEventListener('input', function () { gmSugShow(); });
    input.addEventListener('blur', function () { G.setTimeout.call(W, function () { if (document.activeElement !== input && Date.now() - (GM.sugTouch || 0) > 600) gmSugClose(); }, 150); });
    GM.top = G.el('div', { 'class': 'gm-top' }, [
      G.el('div', { 'class': 'gm-brand' }, [sback, G.el('b', {}, ['Glide ', G.el('span', { text: 'Music' })]), slab, sclr, gbtn]),
      G.el('div', { 'class': 'gm-tabs' })
    ]);
    GM.input = input;
    GM.body = G.el('div', { 'class': 'gm-body' });
    GM.el = G.el('div', { id: 'glide-music', hidden: '' }, [GM.top, GM.body]);
    document.body.appendChild(GM.el);
    GM.el.addEventListener('scroll', function () { GM.el.classList.toggle('gm-scrolled', GM.el.scrollTop > 6); reportPull(); if (GM.moreFn && GM.el.scrollTop + GM.el.clientHeight > GM.el.scrollHeight - 700) GM.moreFn(); }, { passive: true });
  }
  // 상단 바·아래 메뉴의 '보일 때' 높이 (지금 위치가 아니라 크기로: 스크롤로 숨었다 내려오는 중이어도 같은 값)
  function gmBars(forRec) {
    var h = document.querySelector('ytm-mobile-topbar-renderer'), b = document.querySelector('ytm-pivot-bar-renderer');
    var hr = h && h.getBoundingClientRect(), br = b && b.getBoundingClientRect();
    var top = !forRec && GM && GM.open ? 0 : hr && hr.height ? hr.height + Math.max(0, hr.top) : 48;
    var bottom = br && br.height ? br.height + Math.max(0, innerHeight - br.bottom) : 56;
    return [Math.round(top), Math.round(bottom)];
  }
  function gmPlace() {
    if (!GM.el) return;
    var tb = gmBars();
    GM.el.style.top = tb[0] + 'px';
    GM.el.style.bottom = tb[1] + 'px';
    if (NP.el && !NP.el.hidden) NP.el.style.bottom = (tb[1] + 8) + 'px';
    if (GM.dock) GM.dock.style.bottom = (tb[1] + 8) + 'px';
  }
  function gmOpen() {
    if (!gmOn()) return;
    if (REC && REC.open) recClose();
    gmBuild();
    GM.open = true; GM.path = location.pathname + location.search;
    GM.homeY = W.scrollY || 0;
    if (GM.homeY) W.scrollTo(0, 0);
    document.documentElement.classList.add('glide-gm-open');
    recTheme();
    gmPlace();
    GM.el.hidden = false;
    lastGeom = ''; reportGeom(); lastPull = null; reportPull();
    gmRender();
    G.send('npAsk', {}); npDraw(); lastGeom = ''; reportGeom();
    // 열린 직후 상단 바가 다시 내려오는 동안 매 화면마다 자리 맞춤 (0.6초)
    var t0 = Date.now(); (function follow() { if (!GM.open) return; gmPlace(); if (Date.now() - t0 < 600) W.requestAnimationFrame(follow); })();
    if (GM.keepTop) { var kt = GM.keepTop; W.requestAnimationFrame(function () { if (GM.open) GM.el.scrollTop = kt; }); }
    log('info', '음악 탭 열기');
  }
  function gmClose() {
    if (!GM.open) return;
    gmSugClose();
    gmSelEnd();
    GM.stack = [];
    GM.open = false;
    npDraw();
    if (GM.el) { GM.keepTop = GM.el.scrollTop; GM.el.hidden = true; }
    document.documentElement.classList.remove('glide-gm-open');
    if (GM.homeY && location.pathname + location.search === GM.path) W.scrollTo(0, GM.homeY);
    lastGeom = ''; reportGeom(); lastPull = null; reportPull();
  }
  function gmBtn(cls, text, icon, fn) {
    var ic = / ic\b/.test(' ' + cls);
    var b = G.el('button', { type: 'button', 'class': cls, 'aria-label': ic ? text : null }, [icon ? G.el('i', { style: '-webkit-mask-image:url("' + gmIcon(icon) + '")' }) : null, ic ? G.el('span', { 'class': 'gm-vh', text: text }) : text]);
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); }, true);
    return b;
  }
  // ---- 영어로만 나오는 한국 곡 제목을 한글로 (2026-11-23 사용자: "소문의 낙원이 Paradise of Rumors 로 나옴") ----
  // 유튜브 차트·Topic 음원은 유통사의 영어 제목을 씀. 유튜브 안에는 '소문의 낙원 (Paradise of Rumors)'처럼 두 이름을 함께 적은 제목이 많음
  // → 가수 + 영어 제목으로 한 번 찾아(계정 정보 없이) 그 짝을 가수 공식 채널에서 보거나 3번 넘게 보면 한글 제목으로. 못 찾으면 영어 그대로.
  // 찾은 결과는 두 웹뷰가 같이 보는 glide:gmKo 에 기억 (찾지 못한 곡은 7일 뒤 다시). 목록 줄은 화면에 보일 때만 찾음
  var GM_KO = 'glide:gmKo';
  var KO = { mem: null, memAt: 0, q: [], busy: 0, n: 0, wait: {}, obs: null };
  function koNeed(t) { t = String(t || ''); return /[a-z]/i.test(t) && !/[가-힣]/.test(t) && t.length <= 60; }
  function koKey(t, a) { return gmNorm(String(a || '').replace(/\s*-\s*Topic$/i, '')).slice(0, 16) + '|' + gmNorm(t); }
  function koMap() { if (!KO.mem || Date.now() - KO.memAt > 5000) { KO.mem = gmLsGet(GM_KO) || {}; KO.memAt = Date.now(); } return KO.mem; }
  function koGet(t, a) { if (!koNeed(t)) return null; var e = koMap()[koKey(t, a)]; return e && e.k ? e.k : null; }
  function koShow(t, a) { return koGet(t, a) || t; }
  function koPick(list, title, artist) {
    var nt = gmNorm(title), na = gmNorm(String(artist || '').replace(/\s*-\s*Topic$/i, '')), cnt = {}, off = {};
    list.forEach(function (x) {
      var raw = String(x.raw || ''), chn = gmNorm(String(x.ch || '').replace(/\s*-\s*Topic$/i, ''));
      var official = !!(chn && na && (chn === na || chn.indexOf(na) === 0 || na.indexOf(chn) === 0));
      var re = /([^()\[\]【】「」|ㅣ\/:,\-–_'"‘’“”]{1,40})[(\[【]([^()\[\]【】]{1,40})[)\]】]/g, m;
      while ((m = re.exec(raw))) {
        var a = m[1].trim(), b = m[2].trim(), ko = null;
        if (gmNorm(b) === nt && /[가-힣]/.test(a) && !/[a-z]/i.test(a)) ko = a;
        else if (gmNorm(a) === nt && /[가-힣]/.test(b) && !/[a-z]/i.test(b)) ko = b;
        if (!ko) continue;
        ko = ko.replace(/^['‘"“\s]+|['’"”\s]+$/g, '');
        if (!ko || ko.length > 30 || /가사|해석|자막|번역|커버|라이브|직캠|노래방|반응|모음/.test(ko)) continue;
        cnt[ko] = (cnt[ko] || 0) + 1; if (official) off[ko] = 1;
      }
    });
    // 영어 '제목'이 사실 가수 이름이면(채널 이름과 같음 — 'AKMU' → '악뮤') 바꾸지 않음
    if (list.filter(function (x) { return gmNorm(String(x.ch || '').replace(/\s*-\s*Topic$/i, '')).indexOf(nt) === 0; }).length >= 2) return null;
    var best = null;
    for (var k in cnt) if ((off[k] || cnt[k] >= 3) && (!best || cnt[k] > cnt[best])) best = k;
    return best;
  }
  /** 한글 제목 찾기 (기억에 있으면 바로). done(한글 제목 또는 null) */
  function koFind(t, a, done, first) {
    if (!koNeed(t)) return;
    var key = koKey(t, a), e = koMap()[key];
    if (e && (e.k || Date.now() - (e.at || 0) < 7 * 86400000)) { if (e.k && done) done(e.k); return; }
    if (KO.wait[key]) { if (done) KO.wait[key].push(done); return; }
    if (KO.n >= 200) return; // 한 화면에서 너무 많이 찾지 않게
    KO.wait[key] = done ? [done] : [];
    var job = { key: key, t: t, a: String(a || '').replace(/\s*-\s*Topic$/i, '') };
    if (first) KO.q.unshift(job); else KO.q.push(job);
    koPump();
  }
  function koPump() {
    while (KO.busy < 2 && KO.q.length) {
      var j = KO.q.shift(); KO.busy++; KO.n++;
      (function (j) {
        yti('search', { query: (j.a ? j.a + ' ' : '') + j.t, params: 'EgIQAQ%3D%3D' }).then(function (res) {
          var k = koPick(gmItems(res).items, j.t, j.a), m = gmLsGet(GM_KO) || {};
          m[j.key] = k ? { k: k, at: Date.now() } : { at: Date.now() };
          var ks = Object.keys(m); if (ks.length > 5000) ks.slice(0, ks.length - 5000).forEach(function (x) { delete m[x]; });
          gmLsSet(GM_KO, m); KO.mem = m; KO.memAt = Date.now();
          if (k) {
            log('info', '한글 제목: ' + j.t + ' → ' + k);
            try { document.querySelectorAll('[data-kok]').forEach(function (el) { if (el.getAttribute('data-kok') === j.key) { el.textContent = k; el.removeAttribute('data-kok'); } }); } catch (e) { /* ignore */ }
          }
          (KO.wait[j.key] || []).forEach(function (fn) { try { if (k) fn(k); } catch (e) { /* ignore */ } });
        }, function () { /* 다음에 다시 */ }).then(function () { delete KO.wait[j.key]; KO.busy--; koPump(); });
      })(j);
    }
  }
  /** 제목 칸: 한글 제목이 있으면 바로, 없으면 칸이 화면에 보일 때 찾아서 바꿈 */
  function koT(el, t, a) {
    var k = koGet(t, a);
    el.textContent = k || t || '';
    if (k || !koNeed(t)) return el;
    var key = koKey(t, a), e = koMap()[key];
    if (e && Date.now() - (e.at || 0) < 7 * 86400000) return el; // 찾아봤지만 없음
    el.setAttribute('data-kok', key);
    if (!('IntersectionObserver' in W)) { koFind(t, a); return el; }
    if (!KO.obs) KO.obs = new IntersectionObserver(function (es) { es.forEach(function (en) { if (!en.isIntersecting) return; KO.obs.unobserve(en.target); var d = en.target._ko; if (d && en.target.getAttribute('data-kok')) koFind(d[0], d[1]); }); }, { rootMargin: '200px' });
    el._ko = [t, a]; KO.obs.observe(el);
    return el;
  }
  // 지금 듣는 곡(앱이 알려 주는 nowPlaying, 음악 모드일 때만) — 목록 줄에 .now
  function gmNowVid() { return NP && NP.d && NP.d.active && NP.d.vid || ''; }
  // 목록 곡이 지금 듣는 곡인지: 원곡 음원·막힌 곡 대신 고른 영상으로 바꿔 틀면 재생 중 ID가 목록 ID와 달라 짝 기록으로도 맞춤
  // (표시가 사라졌음, 폴드2 2026-12-18). 짝 기록은 목록을 그리는 동안 한 번만 읽음
  var GM_NOWMAP = { at: 0 };
  function gmIsNow(g) {
    var v = gmNowVid(); if (!v || !g) return false; if (g === v) return true;
    if (Date.now() - GM_NOWMAP.at > 800) GM_NOWMAP = { at: Date.now(), am: gmAudMap(), lm: gmAltMap() };
    var a = GM_NOWMAP.am[g], l = GM_NOWMAP.lm[g];
    return !!(a && a.a === v) || !!(l && l.id === v);
  }
  function gmNowMark() {
    var rows = document.querySelectorAll('#glide-music .gm-row');
    for (var i = 0; i < rows.length; i++) rows[i].classList.toggle('now', gmIsNow(rows[i].getAttribute('data-gid')));
  }
  function gmRow(list, i, rank, delta) {
    var it = list[i];
    if (rank && list.melon && it.rank) rank = it.rank; // 멜론 원본: 유튜브에서 못 찾은 곡이 있어도 순위는 멜론 그대로
    var more = G.el('button', { type: 'button', 'aria-label': '곡 메뉴' }, [G.el('i')]);
    more.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmMenu(it, rank); }, true);
    var dl = null;
    if (rank && delta) {
      var dv = delta[it.id];
      dl = dv === 'new' ? G.el('span', { 'class': 'gm-d nw', text: 'NEW' }) : dv > 0 ? G.el('span', { 'class': 'gm-d up', text: '▲' + dv }) : dv < 0 ? G.el('span', { 'class': 'gm-d dn', text: '▼' + (-dv) }) : G.el('span', { 'class': 'gm-d eq', text: '–' });
    }
    var row = G.el('div', { 'class': 'gm-row' + (GM.sel && GM.sel.ids[it.id] ? ' sel' : '') + (gmIsNow(it.id) ? ' now' : ''), role: 'button', 'data-gid': it.id }, [
      rank ? G.el('div', { 'class': 'gm-rank' + (rank <= 3 ? ' t' : '') }, [G.el('span', { text: String(rank) }), dl]) : null,
      G.el('div', { 'class': 'gm-art' }, [G.el('img', { src: 'https://i.ytimg.com/vi/' + it.id + '/mqdefault.jpg', alt: '', loading: i < 12 ? 'eager' : 'lazy', decoding: 'async' })]),
      G.el('div', { 'class': 'gm-txt' }, [koT(G.el('b'), it.title, it.artist), G.el('span', {}, [it.kind ? G.el('em', { 'class': 'gm-kd', text: it.kind === 'live' ? '무대' : '커버' }) : null, it.artist + (it.len ? ' · ' + it.len : '')])]),
      more
    ]);
    row._gmIt = it;
    // 줄 전체 듣기 (⋮ 버튼은 제외: 줄이 먼저 잡으면 ⋮를 눌러도 바로 재생됐음). 여러 곡 고르는 중이면 체크/해제 (⋮ 자리의 동그라미 포함)
    row.addEventListener('click', function (e) {
      if (GM.sel) { if (e.target.closest && e.target.closest('.pl-hdl')) return; e.preventDefault(); e.stopPropagation(); gmSelToggle(it); return; }
      if (e.target.closest && e.target.closest('button')) return; e.preventDefault(); e.stopPropagation(); if (list.gmOne) gmPlayOne(it); else gmPlay(list, i, false);
    }, true);
    // 길게 누르면 여러 곡 고르기 시작 (이미 고르는 중이면 체크/해제)
    // 안드로이드 앱처럼 (2026-12-01 사용자: "꾹 누를 때 진동·눌리는 느낌·속도가 이상"): 0.12초 가만히 있으면 줄이 천천히 살짝 눌리고(.hold),
    // 0.4초(안드로이드 기본 길게 누르기 시간)에 길게 누르기 진동과 함께 고름. 움직이거나(스크롤) 떼면 바로 풀림
    var lp = null, hd = null;
    var lx = 0, ly = 0;
    var lpStop = function () { clearTimeout(lp); clearTimeout(hd); hd = null; row.classList.remove('hold'); };
    row.addEventListener('touchstart', function (e) {
      lpStop(); if (e.touches.length !== 1 || (e.target.closest && e.target.closest('.pl-hdl'))) return;
      lx = e.touches[0].clientX; ly = e.touches[0].clientY;
      if (!GM.sel) hd = setTimeout(function () { row.classList.add('hold'); }, 120);
      lp = setTimeout(function () { lpStop(); lp = 'fired'; gmSelToggle(it, 'long'); gmDragSelStart(row); }, 400);
    }, { passive: true });
    // 길게 누른 채 위아래로 끌면 지나간 곡을 연달아 고름 (갤러리 앱처럼, 2026-12-01 사용자). 목록 끝에 닿으면 저절로 굴러감
    row.addEventListener('touchmove', function (e) {
      var t = e.touches[0];
      if (lp === 'fired') { if (e.cancelable) e.preventDefault(); gmDragSelMove(t.clientX, t.clientY); return; }
      if (Math.abs(t.clientX - lx) > 10 || Math.abs(t.clientY - ly) > 10) lpStop();
    }, { passive: false });
    row.addEventListener('touchcancel', function () { if (lp !== 'fired') lpStop(); else { lp = null; gmDragSelEnd(); } }, { passive: true });
    row.addEventListener('touchend', function (e) { if (lp === 'fired') { if (e.cancelable) e.preventDefault(); lp = null; gmDragSelEnd(); } else lpStop(); });
    row.addEventListener('contextmenu', function (e) { e.preventDefault(); }, true);
    return row;
  }
  // ---- 여러 곡 고르기: 길게 누르면 시작, 위에 버튼 줄(플레이리스트에 담기·재생·다음에 재생·맨 뒤에 추가·빼기) ----
  function gmSelKey() { return [GM.view, GM.vpl, GM.plId, GM.chart, GM.year, GM.period, GM.pkey, GM.genre, GM.q, GM.artist, GM.aTab].join(':'); }
  // 진동은 길게 누르기에만 (탭으로 체크/해제는 진동 없음 — 유튜브 앱은 탭에 진동이 없음)
  function gmSelToggle(it, how) {
    if (!GM.el) return;
    if (how === 'long') G.send('haptic', { kind: 'long' });
    if (!GM.sel) GM.sel = { ids: {}, view: gmSelKey() };
    var on = !GM.sel.ids[it.id];
    if (on) GM.sel.ids[it.id] = it; else delete GM.sel.ids[it.id];
    if (!Object.keys(GM.sel.ids).length) { gmSelEnd(); return; }
    gmSelPaint();
    if (on) { // 체크 표시가 톡 튀어나옴
      [].forEach.call(GM.el.querySelectorAll('.gm-row[data-gid="' + it.id + '"]'), function (r) { r.classList.add('pop'); r.offsetWidth; r.classList.remove('pop'); });
    }
  }
  function gmSelEnd() {
    if (!GM.sel) return;
    GM.sel = null;
    gmActsLabel(0);
    if (GM.el) { GM.el.classList.remove('gm-selmode'); [].forEach.call(GM.el.querySelectorAll('.gm-row.sel'), function (r) { r.classList.remove('sel'); }); }
    var b = GM.top && GM.top.querySelector('.gm-selbar'); if (b) { b.classList.add('out'); G.setTimeout.call(W, function () { b.remove(); }, 160); }
    var d = GM.dock; GM.dock = null; if (d) { d.classList.add('out'); G.setTimeout.call(W, function () { d.remove(); }, 160); }
    npDraw();
  }
  // ---- 끌어서 여러 곡 고르기: 길게 누른 곡(기준)부터 손가락이 있는 곡까지 기준 곡과 같은 상태(고름/해제)로, 범위 밖은 끌기 전 상태로 되돌림 ----
  var DS = null;
  function gmDragSelStart(row) {
    if (!GM.sel || !GM.body) return;
    var rows = [].slice.call(((row.closest && row.closest('.gm-hp')) || GM.body).querySelectorAll('.gm-row')).filter(function (r) { return r._gmIt; }); // 첫 화면 차트는 보이는 쪽 안에서만
    var a = rows.indexOf(row); if (a < 0) return;
    var base = {}; for (var k in GM.sel.ids) base[k] = GM.sel.ids[k];
    DS = { rows: rows, a: a, cur: a, on: !!GM.sel.ids[row._gmIt.id], base: base, y: 0, x: 0, raf: 0 };
    GM.dragging = true; lastPull = null; reportPull(); // 앱에 바로 알림: 목록 맨 위에서 아래로 끌 때 앱의 당겨서 새로고침이 손가락을 가져가 목록을 새로 불러왔음(폰)
  }
  function gmDragSelAt(x, y) {
    var el = document.elementFromPoint(Math.max(1, Math.min(innerWidth - 1, x)), y), r = el && el.closest ? el.closest('.gm-row') : null;
    var i = r ? DS.rows.indexOf(r) : -1;
    if (i < 0) { // 줄 사이·목록 밖: 가장 가까운 줄 (맨 위·맨 아래 넘어가면 끝 줄)
      var first = DS.rows[0].getBoundingClientRect(), last = DS.rows[DS.rows.length - 1].getBoundingClientRect();
      if (y < first.top) i = 0; else if (y > last.bottom) i = DS.rows.length - 1; else return;
    }
    if (i === DS.cur) return;
    var lo = Math.min(DS.a, i), hi = Math.max(DS.a, i), changed = false, inR = {}, its = {};
    DS.rows.forEach(function (rw, k) { var it = rw._gmIt; its[it.id] = it; if (k >= lo && k <= hi) inR[it.id] = 1; });
    Object.keys(its).forEach(function (id) {
      var want = inR[id] ? DS.on : !!DS.base[id];
      if (!!GM.sel.ids[id] !== want) { changed = true; if (want) GM.sel.ids[id] = its[id]; else delete GM.sel.ids[id]; }
    });
    DS.cur = i;
    if (changed) { G.send('haptic', { kind: 'tick' }); if (DS.on && !Object.keys(GM.sel.ids).length) GM.sel.ids[DS.rows[DS.a]._gmIt.id] = DS.rows[DS.a]._gmIt; gmSelPaint(); }
  }
  function gmDragSelMove(x, y) {
    if (!DS || !GM.sel) return;
    DS.x = x; DS.y = y;
    gmDragSelAt(x, y);
    if (!DS.raf) DS.raf = W.requestAnimationFrame(gmDragSelScroll);
  }
  // 손가락이 목록 위·아래 끝 72px 안이면 그만큼 빠르게 굴리며 계속 고름
  function gmDragSelScroll() {
    if (!DS || !GM.sel) { if (DS) DS.raf = 0; return; }
    DS.raf = 0;
    var m = GM.el, top = (GM.top ? GM.top.getBoundingClientRect().bottom : 0), bot = innerHeight - 140, v = 0; // 아래는 막대·메뉴 자리
    if (DS.y > bot - 72) v = Math.min(1, (DS.y - (bot - 72)) / 72) * 16;
    else if (DS.y < top + 72) v = -Math.min(1, (top + 72 - DS.y) / 72) * 16;
    if (!v) return;
    var before = m.scrollTop; m.scrollTop += v;
    if (m.scrollTop !== before) gmDragSelAt(DS.x, DS.y);
    DS.raf = W.requestAnimationFrame(gmDragSelScroll);
  }
  function gmDragSelEnd() {
    if (!DS) return;
    if (DS.raf) W.cancelAnimationFrame(DS.raf);
    DS = null; GM.dragging = false; lastPull = null; reportPull();
    if (GM.sel && !Object.keys(GM.sel.ids).length) gmSelEnd();
  }
  // 고르는 중이면 목록 위 '전체 듣기'·셔플·담기(+)는 고른 곡에만 (2026-12-01 사용자: "+ 누르니 모든 노래가 들어옴")
  function gmActsLabel(n) {
    if (!GM.body) return;
    [].forEach.call(GM.body.querySelectorAll('.gm-srow .gh-pill'), function (b) { var t = b.lastChild; if (t && t.nodeType === 3) t.textContent = n ? n + '곡 재생' : '전체 재생'; b.classList.toggle('on', !!n); });
    [].forEach.call(GM.body.querySelectorAll('.gm-pacts,.gm-aacts'), function (a) { a.classList.toggle('on', !!n); });
    [].forEach.call(GM.body.querySelectorAll('.gh-row'), function (a) { var hm = a.closest('.gm-hero'), m = a.querySelector('.gh-meta') || (hm && hm.querySelector('.gh-meta')); if (m) m.textContent = n ? '선택한 ' + n + '곡' : m.getAttribute('data-txt'); a.classList.toggle('on', !!n); });
    [].forEach.call(GM.body.querySelectorAll('.gm-acts'), function (a) {
      var p = a.querySelector('.p'), t = p && p.lastChild; if (t && t.nodeType === 3) t.textContent = n ? '선택한 ' + n + '곡 듣기' : '전체 듣기';
      [].forEach.call(a.querySelectorAll('.s'), function (b) { var lb = b.getAttribute('data-lb') || b.getAttribute('aria-label') || ''; if (!b.getAttribute('data-lb')) b.setAttribute('data-lb', lb); if (lb) b.setAttribute('aria-label', n ? '선택한 곡 ' + lb : lb); });
      a.classList.toggle('on', !!n);
    });
  }
  function gmSelOr(list) { var s = GM.sel ? gmSelItems() : []; return s.length ? s : list; }
  // 고른 곡: 화면 목록 순서대로 (같은 곡이 두 번 보여도 한 번)
  function gmSelItems() {
    if (!GM.sel) return [];
    var seen = {}, out = [];
    [].forEach.call(GM.body.querySelectorAll('.gm-row'), function (r) { var it = r._gmIt; if (it && GM.sel.ids[it.id] && !seen[it.id]) { seen[it.id] = 1; out.push(it); } });
    Object.keys(GM.sel.ids).forEach(function (id) { if (!seen[id]) out.push(GM.sel.ids[id]); });
    return out;
  }
  // ---- 고른 곡 삭제 (2026-12-01 사용자: "노래 리스트 삭제 기능"). 지울 수 있는 목록에서만 버튼이 보임 ----
  //  내 플레이리스트 = 그 목록에서 빼기 · 최근 들은 곡 = 최근 목록에서 지움 · 자주 듣는·다시 듣기·30분 믹스 = 그 곡의 들은 기록을 지움(이 폰에만)
  //  → 바로 지우고 5초 동안 '되돌리기'. 좋아요한 곡 = 유튜브 좋아요 취소(계정에 반영)라 묻고 나서
  function gmRerenderKeep() {
    var keep = GM.el ? GM.el.scrollTop : 0;
    gmRender();
    var put = function () { if (GM.el) GM.el.scrollTop = keep; };
    put(); G.setTimeout.call(W, put, 0); G.setTimeout.call(W, put, 80); // 목록이 한 박자 늦게 그려지는 화면(vpl)도 같은 자리
  }
  // 되돌리기: 뺀 곡만 원래 자리에 다시 넣음 (그 사이 담은 곡·바꾼 순서는 그대로)
  function plRestore(pid, before, ids) {
    var q = plGet(pid); if (!q) return; var want = {}; ids.forEach(function (id) { want[id] = 1; });
    var have = {}; q.items.forEach(function (x) { have[x.id] = 1; });
    before.forEach(function (x, i) { if (want[x.id] && !have[x.id]) { q.items.splice(Math.min(i, q.items.length), 0, x); have[x.id] = 1; } });
    plPut(q); if (GM.view === 'pl' && GM.plId === pid) gmRerenderKeep();
  }
  function gmSelDelFn() {
    var v = GM.view, k = GM.vpl;
    if (v === 'pl' && GM.plId) {
      return function (items) {
        var p = plGet(GM.plId); if (!p) return; var del = {}; items.forEach(function (x) { del[x.id] = 1; });
        var before = p.items.slice();
        p.items = p.items.filter(function (x) { return !del[x.id]; }); plPut(p); gmSelEnd(); gmRerenderKeep();
        gmToast(items.length + '곡을 플레이리스트에서 뺐어요', function () { plRestore(p.id, before, Object.keys(del)); });
      };
    }
    if (v !== 'vpl') return null;
    if (k === 'recent') {
      return function (items) {
        var del = {}; items.forEach(function (x) { del[x.id] = 1; });
        var all = gmLsGet(GM_RECENT) || [], gone = all.filter(function (x) { return x && del[x.id]; });
        gmLsSet(GM_RECENT, all.filter(function (x) { return !(x && del[x.id]); })); gmSelEnd(); gmRerenderKeep();
        gmToast(items.length + '곡을 최근 들은 곡에서 지웠어요', function () {
          var now = gmLsGet(GM_RECENT) || [], have = {}; now.forEach(function (x) { if (x) have[x.id] = 1; });
          gmLsSet(GM_RECENT, now.concat(gone.filter(function (x) { return !have[x.id]; })).sort(function (a, b) { return (b.at || 0) - (a.at || 0); }).slice(0, 100));
          if (GM.view === 'vpl' && GM.vpl === 'recent') gmRerenderKeep();
        });
      };
    }
    if (k === 'top' || k === 'again' || k === 'mix') {
      return function (items) {
        var del = {}; items.forEach(function (x) { del[x.id] = 1; });
        var lg = gmLsGet(GM_LOG) || [], gone = lg.filter(function (x) { return x && del[x.id]; });
        gmLsSet(GM_LOG, lg.filter(function (x) { return !(x && del[x.id]); })); gmSelEnd(); gmRerenderKeep();
        gmToast(items.length + '곡의 들은 기록을 지웠어요', function () {
          var now = gmLsGet(GM_LOG) || [];
          gmLsSet(GM_LOG, now.concat(gone).sort(function (a, b) { return (a.at || 0) - (b.at || 0); }).slice(-3000));
          if (GM.view === 'vpl' && GM.vpl === k) gmRerenderKeep();
        });
      };
    }
    if (k === 'liked') {
      return function (items) {
        var yes = G.el('button', { type: 'button', 'class': 'pl-ok red', text: '좋아요 취소' });
        yes.addEventListener('click', function (ev) {
          ev.preventDefault(); ev.stopPropagation(); gmMenuClose(); gmSelEnd();
          gmToast(items.length + '곡의 좋아요를 취소하는 중…');
          var ok = 0, i = 0, gone = {};
          (function next() { // 한 곡씩 (한꺼번에 보내면 유튜브가 막을 수 있음)
            if (i >= items.length) {
              var c = GM.cache && GM.cache.liked;
              if (c && c.v) c.v = c.v.filter(function (x) { return !gone[x.id]; });
              gmToast(ok === items.length ? ok + '곡의 좋아요를 취소했어요' : ok ? ok + '곡만 취소했어요 · ' + (items.length - ok) + '곡은 못 했어요' : '좋아요를 취소하지 못했어요 · 로그인을 확인해 주세요');
              log('info', '음악 좋아요 여러 곡 취소: ' + ok + '/' + items.length);
              if (GM.view === 'vpl' && GM.vpl === 'liked') gmRerenderKeep();
              return;
            }
            var it = items[i++];
            gmYtAuth('like/removelike', { target: { videoId: it.id } }).then(function (j) { if (!j) throw new Error('no auth'); ok++; gone[it.id] = 1; gmLikedMark(it.id, false); }).catch(function () { /* 못 한 곡은 그대로 남음 */ }).then(next);
          })();
        }, true);
        gmSheet([G.el('div', { 'class': 'gm-sh' }, [G.el('div', {}, [G.el('b', { text: items.length + '곡의 좋아요를 취소할까요?' }), G.el('span', { text: '유튜브 계정의 좋아요에서도 빠져요' })])]), G.el('div', { 'class': 'pl-ask' }, [yes])], 'pl-sheet');
      };
    }
    return null;
  }
  function gmSelAllRows() { var seen = {}, out = []; [].forEach.call(GM.body.querySelectorAll('.gm-row'), function (r) { var it = r._gmIt, hp = r.closest && r.closest('.gm-hp'); if (hp && !hp.classList.contains('on')) return; if (it && !seen[it.id]) { seen[it.id] = 1; out.push(it); } }); return out; } // 첫 화면 차트의 다른 쪽(화면 밖)은 뺌
  function gmSelPaint() {
    if (!GM.sel || !GM.el) return;
    GM.el.classList.add('gm-selmode');
    [].forEach.call(GM.el.querySelectorAll('.gm-row'), function (r) { r.classList.toggle('sel', !!(r._gmIt && GM.sel.ids[r._gmIt.id])); });
    var n = Object.keys(GM.sel.ids).length, all = gmSelAllRows(), allOn = all.length && all.every(function (x) { return GM.sel.ids[x.id]; });
    var bar = GM.top.querySelector('.gm-selbar');
    if (!bar) {
      var x = G.el('button', { type: 'button', 'class': 'gm-sx', 'aria-label': '고르기 끝내기' }, [G.el('i')]);
      x.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmSelEnd(); }, true);
      var allB = G.el('button', { type: 'button', 'class': 'gm-sall' });
      allB.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation(); if (!GM.sel) return;
        var rows = gmSelAllRows(), on = rows.length && rows.every(function (y) { return GM.sel.ids[y.id]; });
        if (on) { gmSelEnd(); return; }
        rows.forEach(function (y) { GM.sel.ids[y.id] = y; }); gmSelPaint();
      }, true);
      var act = function (cls, icon, text, fn) {
        var b = G.el('button', { type: 'button', 'class': cls }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon(icon) + '")' }), G.el('span', { text: text })]);
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var items = gmSelItems(); if (!items.length) return; fn(items); }, true);
        return b;
      };
      var q = function (x) { return { id: x.id, title: x.title, ch: x.artist }; };
      var del = gmSelDelFn();
      // 할 일은 아래 막대 한 줄 (지금 듣는 곡 막대 자리, 멜론·갤럭시 고르기처럼 아이콘 + 글자) — 위에는 ✕ · N곡 선택 · 전체 선택 한 줄만 (2026-12-16)
      GM.dock = G.el('div', { 'class': 'gm-sdock', 'data-glide': 'music' }, [
        act('', 'play', '재생', function (items) { gmSelEnd(); gmPlay(items, 0, false); }),
        act('', 'list', '다음에 재생', function (items) { if (!npActive()) { gmSelEnd(); gmPlay(items, 0, false); return; } items.slice().reverse().forEach(function (x) { gmQSend('queueAdd', Object.assign({ front: true, quiet: true }, q(x))); }); gmSelEnd(); gmToast(items.length + '곡을 다음에 재생해요'); }),
        act('', 'qend', '맨 뒤에 추가', function (items) { if (!npActive()) { gmSelEnd(); gmPlay(items, 0, false); return; } items.forEach(function (x) { gmQSend('queueAdd', Object.assign({ quiet: true }, q(x))); }); gmSelEnd(); gmToast(items.length + '곡을 재생 대기열 맨 뒤에 추가했어요'); }),
        act('', 'plus', '담기', function (items) { plPick(items, gmSelEnd); }),
        del ? act('red', 'trash', '삭제', del) : null
      ]);
      document.body.appendChild(GM.dock);
      bar = G.el('div', { 'class': 'gm-selbar' }, [G.el('div', { 'class': 'gm-sh1' }, [x, G.el('b', { 'class': 'gm-sn' }), allB])]);
      GM.top.appendChild(bar);
    }
    bar.querySelector('.gm-sn').textContent = n + '곡 선택';
    gmActsLabel(n);
    bar.querySelector('.gm-sall').textContent = allOn ? '선택 해제' : '전체 선택';
    if (GM.dock) GM.dock.style.bottom = (gmBars()[1] + 8) + 'px';
    npDraw();
  }
  // ---- 음악 탭 아래 막대 (멜론·스포티파이처럼): 지금 듣는 곡(앱이 nowPlaying 으로 알림) 또는 마지막으로 들은 곡 · 이전/재생/다음 ----
  //  음악을 듣는 중이면 이 막대가 그 곡을 조작하고, 앱은 떠 있는 작은 플레이어를 숨김(geom np). 누르면 재생 화면 펼침.
  //  아무것도 안 듣는 중이면 마지막 곡을 보여 주고 ▶ = 그 곡부터 다시 듣기 (이전·다음 = 그 목록의 앞뒤 곡)
  var NP = { d: null, el: null, shown: false, timer: 0 };
  function npLast() {
    var s = gmLsGet(GM_KEY), items = s && s.items || [];
    if (items.length) {
      var id = s.played && s.played.length ? s.played[s.played.length - 1] : items[0].id;
      var i = items.map(function (x) { return x.id; }).indexOf(id);
      return { list: items, i: i < 0 ? 0 : i, src: s.src || null };
    }
    var r = gmLsGet(GM_RECENT) || [];
    return r.length ? { list: r, i: 0, src: { k: '내 음악에서 재생 중', n: GM_VPL.recent } } : null;
  }
  function npActive() { return !!(NP.d && NP.d.active && NP.d.vid); }
  function npBuild() {
    if (NP.el) return;
    var btn = function (icon, label, fn) {
      var b = G.el('button', { type: 'button', 'aria-label': label }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon(icon) + '")' })]);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); }, true);
      return b;
    };
    var go = function (dir) {
      if (npActive()) { G.send('musicCtl', { cmd: dir }); return; }
      var l = npLast(); if (!l) return;
      var j = dir === 'next' ? l.i + 1 : dir === 'prev' ? l.i - 1 : l.i;
      if (j < 0 || j >= l.list.length) j = l.i;
      gmPlay(l.list, j, false, l.src);
    };
    NP.img = G.el('img', { alt: '' });
    NP.t = G.el('b'); NP.a = G.el('span');
    NP.k = G.el('div', { 'class': 'np-k' }, [NP.img, G.el('div', { 'class': 'np-tx' }, [NP.t, NP.a])]);
    NP.v = G.el('div', { 'class': 'np-v' }, [NP.k]);
    NP.play = btn('play', '재생', function () { if (npActive()) G.send('musicCtl', { cmd: 'toggle' }); else go('here'); });
    NP.bar = G.el('i', { 'class': 'np-pg' });
    NP.el = G.el('div', { id: 'glide-np', role: 'button', 'data-glide': 'music', hidden: '' }, [
      NP.v,
      btn('prev', '이전 곡', function () { go('prev'); }), NP.play, btn('next', '다음 곡', function () { go('next'); }),
      G.el('div', { 'class': 'np-tr' }, [NP.bar])
    ]);
    npSwipe(go);
    NP.el.addEventListener('click', function (e) { if (NP.swiped) { e.preventDefault(); e.stopPropagation(); return; } if (e.target.closest && e.target.closest('button')) return; e.preventDefault(); e.stopPropagation(); if (npActive()) G.send('musicCtl', { cmd: 'expand' }); else go('here'); }, true);
    document.body.appendChild(NP.el);
  }
  // 옆 곡 (밀 때 미리 보이는 칸): 음악 세션의 다음·이전 곡 (모르면 빈 칸)
  function npNeighbor(next) {
    var s = gmLsGet(GM_KEY), items = s && s.items || [];
    var cur = npActive() ? NP.d.vid : (npLast() || { list: [{}], i: 0 }).list[(npLast() || { i: 0 }).i].id;
    if (next) { var i = items.map(function (x) { return x.id; }).indexOf(cur); return i >= 0 && items[i + 1] ? items[i + 1] : (gmLsGet('glide:gmRepeat') !== 'off' && items[0] && items[0].id !== cur ? items[0] : null); }
    var pl = (s && s.played || []).slice(); if (pl.length && pl[pl.length - 1] === cur) pl.pop();
    var pid = pl.pop(); return pid ? items.filter(function (x) { return x.id === pid; })[0] || { id: pid, title: '', artist: '' } : null;
  }
  function npCard(it) {
    return G.el('div', { 'class': 'np-k np-ghost' }, [G.el('img', { alt: '', src: it && it.id ? 'https://i.ytimg.com/vi/' + it.id + '/mqdefault.jpg' : '' }),
      G.el('div', { 'class': 'np-tx' }, [koT(G.el('b'), (it && it.title) || '', it && it.artist), G.el('span', { text: String((it && it.artist) || '').replace(/\s*-\s*Topic$/i, '') })])]);
  }
  function npSwipe(go) {
    var el = NP.el, x0 = 0, y0 = 0, t0 = 0, axis = '', dx = 0, dy = 0, ghost = null, gdir = 0, vx = 0, lastX = 0, lastT = 0;
    var EASE = 'cubic-bezier(.2,.9,.25,1)';
    var setK = function (x, ms) { NP.k.style.transition = ms ? 'transform ' + ms + 'ms ' + EASE + ',opacity ' + ms + 'ms' : 'none'; NP.k.style.transform = x ? 'translate3d(' + x + 'px,0,0)' : ''; };
    var setG = function (x, ms) { if (!ghost) return; ghost.style.transition = ms ? 'transform ' + ms + 'ms ' + EASE : 'none'; ghost.style.transform = 'translate3d(' + x + 'px,0,0)'; };
    var dropGhost = function () { if (ghost) { ghost.remove(); ghost = null; gdir = 0; } };
    var setBar = function (tf, op, ms) { el.style.transition = ms ? 'transform ' + ms + 'ms ' + EASE + ',opacity ' + ms + 'ms' : 'none'; el.style.transform = tf || ''; el.style.opacity = op === undefined ? '' : String(op); };
    var W0 = function () { return NP.v.getBoundingClientRect().width || 240; };
    var anim = function () {};
    var reset = function () { setBar('', undefined, 0); setK(0, 0); dropGhost(); };
    var anim = function (tf, op, ms, then) { el.style.transition = 'transform ' + ms + 'ms cubic-bezier(.2,0,0,1),opacity ' + ms + 'ms'; el.style.transform = tf; el.style.opacity = op; if (then) G.setTimeout.call(W, then, ms); };
    var reset = function () { el.style.transition = 'none'; el.style.transform = ''; el.style.opacity = ''; };
    el.addEventListener('touchstart', function (e) {
      var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); axis = ''; dx = dy = 0; NP.swiped = false;
      GM.dragging = true; lastPull = null; reportPull(); // 아래로 밀 때 앱의 당겨서 새로고침이 끼어들지 않게
      lastX = t.clientX; lastT = t0; vx = 0;
    }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      var t = e.touches[0]; dx = t.clientX - x0; dy = t.clientY - y0;
      if (!axis) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; NP.swiped = true; }
      if (e.cancelable) e.preventDefault();
      var now = Date.now(); if (now > lastT) { vx = 0.7 * vx + 0.3 * ((t.clientX - lastX) / (now - lastT)); lastX = t.clientX; lastT = now; }
      if (axis === 'x') {
        var w = W0(), dir = dx < 0 ? 1 : -1; // 1: 다음 곡이 오른쪽에서
        if (dir !== gdir) { dropGhost(); var nb = npNeighbor(dir === 1); if (!nb && dir === -1) nb = { id: NP.cur || '', title: NP.t.textContent, artist: NP.a.textContent }; /* 앞 곡이 없으면 이전 = 이 곡 처음부터 (재생 화면 ⏮와 같음) */ ghost = npCard(nb); NP.v.appendChild(ghost); gdir = dir; ghost.dataset.has = nb ? '1' : ''; }
        var x = ghost.dataset.has ? dx : dx * 0.35; // 옆 곡이 없으면 고무줄처럼 덜 따라옴
        setK(x, 0); setG(x + dir * (w + 16), 0);
      } else if (dy > 0) setBar('translate3d(0,' + dy + 'px,0)', Math.max(0.25, 1 - dy / 220), 0);
      else setBar('translate3d(0,' + (-Math.pow(-dy, 0.7)) + 'px,0)', undefined, 0); // 위로는 저항
    }, { passive: false });
    var end = function () {
      GM.dragging = false; lastPull = null; reportPull();
      if (!axis) return;
      var v = Math.max(Math.abs(dx), Math.abs(dy)) / Math.max(1, Date.now() - t0);
      var w = W0();
      var fling = Math.abs(vx) > 0.45 && Math.sign(vx) === Math.sign(dx);
      if (axis === 'x' && ghost && ghost.dataset.has && (Math.abs(dx) > w * 0.35 || (Math.abs(dx) > 24 && fling))) {
        var next = dx < 0, rest = w - Math.abs(dx);
        // 남은 거리를 손가락 속도에 맞춰 (빠르게 튕기면 짧게) — 상용 앱처럼 감속하며 자리 잡음
        var ms = Math.round(Math.max(170, Math.min(320, rest / Math.max(0.9, Math.abs(vx)))));
        setK(next ? -(w + 16) : w + 16, ms); setG(0, ms);
        var g = ghost; ghost = null; gdir = 0;
        G.setTimeout.call(W, function () {
          // 새 곡 칸이 제자리 → 원래 칸에 새 곡 내용을 넣고 바꿔치기 (깜빡임 없게)
          NP.img.setAttribute('src', g.querySelector('img').getAttribute('src') || ''); NP.t.textContent = g.querySelector('b').textContent; NP.a.textContent = g.querySelector('span').textContent;
          setK(0, 0); g.remove();
        }, ms);
        go(next ? 'next' : 'prev');
        if (npActive()) { var was = NP.d.vid; G.setTimeout.call(W, function () { if (npActive() && NP.d.vid === was) { NP.img.removeAttribute('src'); npDraw(); } }, 1500); } // 안 넘어갔으면 원래 곡으로
        log('info', '음악 막대: ' + (next ? '왼쪽 밀기 → 다음 곡' : '오른쪽 밀기 → 이전 곡'));
      } else if (axis === 'x') {
        // 덜 밀었음: 감속하며 제자리로
        setK(0, 240); setG(gdir * (w + 16), 240); G.setTimeout.call(W, dropGhost, 250);
      } else if (axis === 'y' && dy < -40) {
        setBar('', undefined, 220);
        if (npActive()) G.send('musicCtl', { cmd: 'expand' }); else go('here');
        log('info', '음악 막대: 위로 밀기 → 재생 화면');
      } else if (axis === 'y' && (dy > 60 || (dy > 30 && v > 0.5))) {
        setBar('translate3d(0,' + (el.getBoundingClientRect().height + 24) + 'px,0)', 0, 200);
        G.setTimeout.call(W, function () {
          NP.dismissed = true; NP.gone = npActive() ? NP.d.vid : '';
          if (npActive()) G.send('musicCtl', { cmd: 'close' });
          reset(); npDraw();
        }, 200);
        log('info', '음악 막대: 아래로 밀기 → 막대 치우고 끔');
      } else setBar('', undefined, 260); // 제자리로
      G.setTimeout.call(W, function () { NP.swiped = false; }, 350);
    };
    el.addEventListener('touchend', end, { passive: true });
    el.addEventListener('touchcancel', end, { passive: true });
  }
  function npDraw() {
    if (!GM.el) return;
    var it = null, playing = false;
    if (npActive()) { it = { id: NP.d.vid, title: NP.d.title, artist: NP.d.artist }; playing = !!NP.d.playing; }
    else { var l = npLast(); if (l) it = l.list[l.i]; }
    // 동영상 작은 플레이어가 떠 있으면(앱 video) 막대는 숨김: 둘이 겹쳐 막대의 재생 버튼이 가려졌음
    var show = !!(GM.open && it && it.id && !(NP.d && (NP.d.expanded || NP.d.video)) && !NP.dismissed);
    if (show) {
      npBuild();
      var src = 'https://i.ytimg.com/vi/' + it.id + '/mqdefault.jpg';
      NP.cur = it.id;
      if (NP.img.getAttribute('src') !== src) {
        // 버튼·이어폰으로 곡이 바뀜: 곡 칸만 살짝 밀리며 바뀜 (밀기로 이미 바꿔 둔 경우는 그대로)
        if (NP.img.getAttribute('src') && !NP.el.hidden) { NP.k.classList.remove('np-swap'); void NP.k.offsetWidth; NP.k.classList.add('np-swap'); }
        NP.img.setAttribute('src', src);
      }
      koT(NP.t, it.title || '', it.artist); NP.a.textContent = String(it.artist || '').replace(/\s*-\s*Topic$/i, '');
      NP.play.firstChild.style.webkitMaskImage = 'url("' + gmIcon(playing ? 'pause' : 'play') + '")';
      NP.play.setAttribute('aria-label', playing ? '일시정지' : '재생');
      NP.el.classList.toggle('live', npActive());
      NP.el.style.bottom = (gmBars()[1] + 8) + 'px';
      npProgress();
    }
    if (NP.el) {
      if (show && NP.el.hidden) { NP.el.classList.remove('np-in'); void NP.el.offsetWidth; NP.el.classList.add('np-in'); }
      NP.el.hidden = !show || !!GM.sel;
    }
    if (show !== NP.shown) { NP.shown = show; GM.el.classList.toggle('np-on', show); }
    // 앱에 '막대가 지금 곡을 맡음'(작은 플레이어 숨김)을 알림: 보임이 바뀔 때뿐 아니라 듣기 시작·끝날 때도
    var npOn = show && npActive(); if (npOn !== NP.on) { NP.on = npOn; lastGeom = ''; reportGeom(); }
    clearInterval(NP.timer); NP.timer = 0;
    if (show && playing) NP.timer = setInterval(npProgress, 500);
  }
  function npProgress() {
    if (!NP.bar) return;
    var d = NP.d, p = 0;
    if (npActive() && d.dur > 0) { var pos = d.pos + (d.playing ? (Date.now() - d.at) / 1000 * (d.rate || 1) : 0); p = Math.max(0, Math.min(1, pos / d.dur)); }
    NP.bar.style.width = (p * 100).toFixed(2) + '%';
  }
  G.onCommand('nowPlaying', function (d) { if (role() !== 'browse') return; NP.d = d || null; if (NP.d) NP.d.at = Date.now(); try { gmNowMark(); } catch (e) { /* ignore */ }
    // 아래로 밀어 치운 막대: 그 곡이 꺼진 뒤(active false) 다시 듣기 시작하면 다시 나타남
    if (!NP.d || !NP.d.active) NP.gone = ''; else if (NP.dismissed && NP.d.vid !== NP.gone) NP.dismissed = false;
    npDraw(); });
  // undo 를 주면 오른쪽에 '되돌리기' (5초)
  function gmToast(text, undo) {
    var t = document.getElementById('glide-gm-toast');
    if (!t) {
      t = G.el('div', { id: 'glide-gm-toast', 'data-glide': 'music', style: 'position:fixed;left:16px;right:16px;bottom:90px;z-index:2147483647;display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:10px;background:#323232;color:#fff;font:400 14px/1.35 Roboto,sans-serif;pointer-events:none;transition:opacity .2s;-webkit-user-select:none;user-select:none' }, [G.el('span', { style: 'flex:1;min-width:0' }), G.el('button', { type: 'button', text: '되돌리기', style: 'all:unset;flex:none;color:#8fa3ff;font-weight:700;padding:4px 2px;margin:-4px 0;cursor:pointer;white-space:nowrap' })]);
      t.lastChild.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var f = t._undo; t._undo = null; t.style.opacity = '0'; t.style.pointerEvents = 'none'; if (f) f(); }, true);
      document.body.appendChild(t);
    }
    t.firstChild.textContent = text; t._undo = undo || null;
    // 아래 '지금 듣는 곡' 막대가 떠 있으면 그 위로 (막대를 덮었음, 2026-12-01 폰 검수)
    var npb = document.getElementById('glide-np'), nr = npb && !npb.hidden && npb.getClientRects().length ? npb.getBoundingClientRect() : null;
    t.style.bottom = (nr && nr.height ? Math.max(90, Math.round(innerHeight - nr.top + 8)) : 90) + 'px';
    t.lastChild.style.display = undo ? '' : 'none'; t.style.pointerEvents = undo ? 'auto' : 'none';
    t.style.opacity = '1';
    clearTimeout(GM.toastT); GM.toastT = setTimeout(function () { t.style.opacity = '0'; t.style.pointerEvents = 'none'; t._undo = null; }, undo ? 5000 : 1800);
  }
  // ---- 음악 첫 화면 '전체' (시안 A 홈 피드형, 2026-11-30): 바로가기 6칸 · 멜론 TOP100 위 5곡 · 나를 위한 믹스.
  // 이미 있는 화면으로 들어가는 입구만 모음 (좋아요·최근·플레이리스트·30분 믹스·자주 듣는 곡·다시 듣기·가수 = 원래 '내 음악' 목록, 차트 = '차트')
  function gmHome(body, token, load) {
    var st = gmStats(), recent = gmRecentList(), pls = plAll();
    var lc = GM.cache && GM.cache.liked && GM.cache.liked.v;
    var mc = GM.cache && GM.cache['chart:melon'] && GM.cache['chart:melon'].v;
    var cover = function (items, icon, k) { return items && items.length ? plCover({ items: items }, 56) : G.el('div', { 'class': 'pl-cv gm-ic k-' + k, style: 'width:56px;height:56px' }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon(icon) + '")' })]); };
    var goChart = function () { GM.stack = []; GM.view = 'chart'; GM.chart = 'melon'; GM.year = 0; GM.period = ''; gmRender(); GM.el.scrollTop = 0; };
    var sc = [['좋아요한 곡', cover(lc, 'heartf', 'liked'), function () { gmVplOpen('liked'); }]];
    if (recent.length) sc.push(['최근 들은 곡', cover(recent, 'note', 'recent'), function () { gmVplOpen('recent'); }]);
    sc.push(['멜론 TOP100', cover(mc, 'list', 'chart'), goChart]);
    pls.slice(0, 2).forEach(function (p) { sc.push([p.name, plCover(p, 56), function () { plOpen(p.id); }]); });
    if (st.mix.length >= 3) sc.push(['30분 믹스', cover(st.mix, 'mix', 'mix'), function () { gmVplOpen('mix'); }]);
    if (st.top.length) sc.push(['자주 듣는 곡', cover(st.top, 'note', 'top'), function () { gmVplOpen('top'); }]);
    if (st.again.length) sc.push(['다시 듣기', cover(st.again, 'repeat', 'again'), function () { gmVplOpen('again'); }]);
    var grid = G.el('div', { 'class': 'gm-sc' });
    sc = sc.slice(0, 6); if (sc.length > 2 && sc.length % 2) sc.pop(); // 두 칸씩 맞춤 (홀수면 오른쪽 아래가 비었음 — 폰)
    sc.forEach(function (x) {
      var b = G.el('button', { type: 'button' }, [x[1], G.el('b', { text: x[0] })]);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); x[2](); }, true);
      grid.appendChild(b);
    });
    body.appendChild(grid);
    var hh = function (t, more, fn) {
      var h = G.el('div', { 'class': 'gm-hh' }, [G.el('h2', { text: t })]);
      if (more) { var m = G.el('button', { type: 'button', text: more }); m.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); }, true); h.appendChild(m); }
      return h;
    };
    // 실시간 차트 (2026-12-13 '음악 첫 화면 넓히기'): 멜론(매시간)·유튜브·해외 알약으로 바꿔 보는 위 5곡. 알약은 이 칸만 다시 그림(화면이 튀지 않게).
    // 줄은 차트 전체(100곡)로 그려 누르면 차트 전체가 대기열 (5곡만 이어지지 않게)
    var chOf = function (id) { return GM_CHARTS.filter(function (c) { return c.id === id; })[0] || GM_CHARTS[0]; };
    body.appendChild(hh('실시간 차트', '전체 보기', function () { GM.stack = []; GM.view = 'chart'; GM.chart = chOf(GM.homeCh || 'melon').id; GM.year = 0; GM.period = ''; gmRender(); GM.el.scrollTop = 0; }));
    var hseg = G.el('div', { 'class': 'gm-seg gm-hseg' }), cap = G.el('div', { 'class': 'gm-cap gm-hcap' }), cbox = G.el('div', { 'class': 'gm-hch' }, [load]);
    var chDraw = function (id) {
      var ch = chOf(id), my = (GM.homeTok = (GM.homeTok || 0) + 1);
      GM.homeCh = ch.id;
      Array.prototype.forEach.call(hseg.children, function (b) { b.setAttribute('aria-pressed', String(b._id === ch.id)); });
      cap.textContent = ch.cap || ''; cap.classList.remove('live');
      if (!cbox.firstChild) cbox.appendChild(G.el('div', { 'class': 'gm-load' }));
      gmGet('chart:' + ch.id, function () { return gmChartList(ch); }).then(function (list) {
        if (token !== GM.token || my !== GM.homeTok) return;
        recClear(cbox);
        cap.textContent = list.melon ? '멜론 · 최근 24시간 이용량' + (list.hour ? ' · ' + gmHourText(list.hour) : '') : (ch.cap || '');
        cap.classList.toggle('live', !!list.melon);
        var delta = gmChartDelta(ch.id, list);
        // 좌우로 넘겨 다음 순위 (2026-12-14 사용자: "차트 목록에 좌우 슬라이드 하면서 이전 이후 순위들도, 일반적인 모션과 강도로"):
        // 5곡씩 한 쪽. 움직임은 브라우저 기본 가로 스크롤 + 쪽 맞춤(CSS) 그대로 — 직접 만든 손동작 없음. 쪽은 가까워질 때 채움(100곡을 한꺼번에 그리지 않음)
        var n = Math.ceil(list.length / 5), pg = G.el('div', { 'class': 'gm-hpg' }), thumb = G.el('i'), bar = G.el('div', { 'class': 'gm-hpi', 'aria-hidden': 'true' }, [thumb]);
        var fill = function (k) {
          var p = pg.children[k]; if (!p || p.firstChild) return;
          for (var i = k * 5; i < Math.min(k * 5 + 5, list.length); i++) {
            var r = gmRow(list, i, i + 1, delta);
            // 1위는 큰 카드: 그 곡 표지를 흐리게 깐 바탕 (2026-12-14 사용자: "첫 화면이 밋밋함")
            if (!i) { r.classList.add('h1'); r.style.setProperty('--cv', 'url("https://i.ytimg.com/vi/' + list[0].id + '/mqdefault.jpg")'); }
            p.appendChild(r);
          }
        };
        var tw = Math.max(10, Math.round(40 / (n || 1))), cur = -1, raf = 0;
        var at = function () { // 지금 쪽 표시(.on) · 옆 쪽 채우기 · 아래 막대 위치
          raf = 0;
          var w = pg.clientWidth || 1, x = pg.scrollLeft, max = pg.scrollWidth - w, k = Math.max(0, Math.min(n - 1, Math.round(x / w)));
          if (!pg.children[k]) return;
          fill(k - 1); fill(k); fill(k + 1);
          thumb.style.transform = 'translateX(' + (max > 0 ? Math.max(0, Math.min(1, x / max)) * (40 - tw) : 0).toFixed(1) + 'px)';
          if (k === cur) return;
          if (pg.children[cur]) pg.children[cur].classList.remove('on');
          pg.children[k].classList.add('on'); cur = k; GM.homePg = { id: ch.id, k: k }; // 보던 쪽 기억 (다른 화면에 다녀와도 그 쪽)
        };
        for (var pk = 0; pk < n; pk++) pg.appendChild(G.el('div', { 'class': 'gm-hp' }));
        thumb.style.width = tw + 'px';
        var k0 = GM.homePg && GM.homePg.id === ch.id ? Math.min(n - 1, GM.homePg.k) : 0;
        fill(0); fill(k0); // 첫 쪽(1위 큰 카드)이 칸 높이를 정하므로 늘 채움
        cbox.appendChild(pg); if (n > 1) cbox.appendChild(bar);
        if (k0 > 0) pg.scrollLeft = k0 * pg.clientWidth;
        at();
        pg.addEventListener('scroll', function () { if (!raf) raf = W.requestAnimationFrame(at); }, { passive: true });
        // 목록 맨 위에서 가로로 넘길 때 손가락이 조금 아래로 흐르면 앱의 당겨서 새로고침이 손가락을 가져감(앱은 세로 거리만 봄)
        // → 이 칸에 손이 닿으면 잠깐 '당기기 안 됨', 세로로 움직이는 게 분명해지면 바로 풀어 새로고침은 그대로
        var sx = 0, sy = 0, dec = 0;
        var hs = function (on) { if (!!GM.hsw === on) return; GM.hsw = on; lastPull = null; reportPull(); };
        pg.addEventListener('touchstart', function (e) { if (e.touches.length !== 1) return; sx = e.touches[0].clientX; sy = e.touches[0].clientY; dec = 0; hs(true); }, { passive: true });
        pg.addEventListener('touchmove', function (e) {
          if (dec) return;
          var dx = Math.abs(e.touches[0].clientX - sx), dy = Math.abs(e.touches[0].clientY - sy);
          if (dx < 6 && dy < 6) return;
          dec = 1; if (dy > dx) hs(false);
        }, { passive: true });
        var he = function () { hs(false); };
        pg.addEventListener('touchend', he, { passive: true }); pg.addEventListener('touchcancel', he, { passive: true });
      }, function (e) {
        if (token !== GM.token || my !== GM.homeTok) return;
        recClear(cbox); cbox.appendChild(G.el('div', { 'class': 'gm-note', text: '차트를 받지 못했어요. 당겨서 다시 시도해 주세요' })); log('warn', '음악 첫 화면 차트: ' + (e && e.message));
      });
    };
    GM_CHARTS.forEach(function (c) {
      var b = G.el('button', { type: 'button', text: c.name.replace(/\s*TOP100$/, '') });
      b._id = c.id;
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (GM.homeCh === c.id) return; recClear(cbox); chDraw(c.id); }, true);
      hseg.appendChild(b);
    });
    body.appendChild(hseg); body.appendChild(cap); body.appendChild(cbox);
    chDraw(GM.homeCh || 'melon');
    // 지금 뜨는 곡: 멜론 차트에서 새로 들어온 곡·많이 오른 곡 (멜론 원본일 때만 — 예전 재생목록이면 칸 없음)
    var riseBox = G.el('div');
    body.appendChild(riseBox);
    gmGet('chart:melon', function () { return gmChartList(chOf('melon')); }).then(function (list) {
      if (token !== GM.token || !list || !list.melon) return;
      var sc = function (x) { return x.chg === 'new' ? 101 - (x.rank || 100) : +x.chg || 0; };
      var rise = list.filter(function (x) { return x.chg === 'new' || x.chg >= 3; }).sort(function (a, b) { return sc(b) - sc(a); }).slice(0, 10);
      if (rise.length < 3) return;
      riseBox.appendChild(hh('지금 뜨는 곡'));
      var row = G.el('div', { 'class': 'gm-cards' });
      rise.forEach(function (x, i) {
        var bd = x.chg === 'new' ? G.el('span', { 'class': 'gm-rb nw', text: 'NEW' }) : G.el('span', { 'class': 'gm-rb up', text: '▲' + x.chg });
        var b = G.el('button', { type: 'button', 'class': 'gm-card' }, [G.el('div', { 'class': 'gm-rcv' }, [plCover({ items: [x] }, 128), bd]), koT(G.el('b'), x.title, x.artist), G.el('span', { text: (x.rank ? x.rank + '위 · ' : '') + x.artist })]);
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmPlay(rise, i, false, { k: '홈에서 재생 중', n: '지금 뜨는 곡' }); }, true);
        row.appendChild(b);
      });
      riseBox.appendChild(row);
    }, function () { /* 칸 없음 */ });
    // 인기 검색어 (멜론, 앱이 넘겨 줄 때만)
    var kwBox = G.el('div');
    body.appendChild(kwBox);
    gmGet('melonkw', gmMelonKw).then(function (kw) {
      if (token !== GM.token || !kw || !kw.length) return;
      kwBox.appendChild(G.el('div', { 'class': 'gm-hh' }, [G.el('h2', { text: '인기 검색어' }), G.el('span', { 'class': 'gm-hs', text: '멜론' })]));
      kwBox.appendChild(gmKwGrid(kw));
    }, function () { /* 예전 앱 · 못 받음 → 칸 없음 */ });
    // 나를 위한 믹스: 들은 기록으로 만든 목록 + 많이 들은 가수 (기록이 없으면 이 칸 없음)
    var cards = [];
    var uniq = function (a) { var o = []; a.forEach(function (x) { x = String(x || '').replace(/\s*-\s*Topic$/i, ''); if (x && o.indexOf(x) < 0) o.push(x); }); return o; };
    if (st.top.length) cards.push(['자주 듣는 곡', uniq(st.top.slice(0, 6).map(function (x) { return x.artist; })).slice(0, 3).join(' · '), st.top, function () { gmVplOpen('top'); }, '#DDF46A']);
    if (st.mix.length >= 3) cards.push(['30분 믹스', '들을 때마다 새로 섞여요', st.mix, function () { gmVplOpen('mix'); }, '#6F86FF']);
    st.arts.slice(0, 4).forEach(function (a) { var n = String(a.name).replace(/\s*-\s*Topic$/i, ''); cards.push([n, '가수', [{ id: a.id }], function () { gmArtist(n); }]); });
    if (st.again.length) cards.push(['다시 듣기', '한동안 안 들은 곡', st.again, function () { gmVplOpen('again'); }, '#ff8fa3']);
    if (cards.length) {
      body.appendChild(hh('나를 위한 믹스'));
      var row = G.el('div', { 'class': 'gm-cards' });
      cards.forEach(function (c) {
        var b = c[4] ? G.el('button', { type: 'button', 'class': 'gm-card mx', style: '--mc:' + c[4] }, [G.el('div', { 'class': 'gm-mcv' }, [plCover({ items: c[2] }, 128), G.el('b', { text: c[0] })]), G.el('span', { text: c[1] })])
          : G.el('button', { type: 'button', 'class': 'gm-card ar' }, [plCover({ items: c[2] }, 128), G.el('b', { text: c[0] }), G.el('span', { text: c[1] })]);
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); c[3](); }, true);
        row.appendChild(b);
      });
      body.appendChild(row);
    }
  }
  // ---- 시안 E 매거진 (2026-12-01 사용자가 시안 캔버스에서 E 고름): 작은 머리말 + 큰 제목 + 표지 4장 + 곡 수·시간 칩 + 담기·셔플·둥근 ▶ ----
  // 예전 '굵은 제목 + 회색 설명 한 줄' 머리는 사용자: "너무 고전적이고 세련되지 않음"
  function gmSecsOf(list) { return (list || []).reduce(function (t, x) { return t + ((x && (x.secs || gmSecs(x.len))) || 0); }, 0); }
  function gmMetaText(list) { var t = gmSecsOf(list); return (list || []).length + '곡' + (t > 60 ? ' · ' + gmDur(t) : ''); }
  function gmAgo(sec) { if (!(sec >= 0)) return ''; var d = sec / 86400; return d < 1 ? '오늘' : d < 7 ? Math.floor(d) + '일 전' : d < 30 ? Math.floor(d / 7) + '주 전' : d < 365 ? Math.floor(d / 30) + '개월 전' : Math.floor(d / 365) + '년 전'; }
  function gmWeekLabel() { var d = new Date(); return (d.getMonth() + 1) + '월 ' + Math.ceil(d.getDate() / 7) + '주'; }
  function gmMosaic(list, cls) {
    var seen = {}, ids = [];
    (list || []).forEach(function (x) { if (x && x.id && !seen[x.id] && ids.length < 4) { seen[x.id] = 1; ids.push(x.id); } });
    var box = G.el('div', { 'class': (cls || 'gh-mos') + (ids.length >= 4 ? '' : ' one'), 'aria-hidden': 'true' });
    (ids.length >= 4 ? ids : ids.slice(0, 1)).forEach(function (id) { box.appendChild(G.el('img', { src: 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg', alt: '', decoding: 'async' })); });
    return box;
  }
  function gmIb(cls, label, icon, fn) {
    var b = G.el('button', { type: 'button', 'class': 'gh-b ' + (cls || ''), 'aria-label': label }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon(icon) + '")' })]);
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); }, true);
    return b;
  }
  function gmPill(cls, text, icon, fn) {
    var b = G.el('button', { type: 'button', 'class': 'gh-pill ' + (cls || '') }, [icon ? G.el('i', { style: '-webkit-mask-image:url("' + gmIcon(icon) + '")' }) : null, text]);
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); }, true);
    return b;
  }
  // 목록 위 단추 줄 (고르는 중이면 고른 곡에만): 곡 수·시간 칩 · 담기 · 셔플 · ▶
  function gmHeroRow(list, o) {
    o = o || {};
    var meta = G.el('span', { 'class': 'gh-meta', text: gmMetaText(list) });
    meta.setAttribute('data-txt', meta.textContent);
    var play = o.play || function () { var l = gmSelOr(list); gmSelEnd(); gmPlay(l, 0, false); };
    return G.el('div', { 'class': 'gh-row' }, [meta, G.el('span', { 'class': 'gh-sp' }),
      o.noAdd ? null : gmIb('', '담기', 'plus', function () { var sel = !!GM.sel; plPick(gmSelOr(list), sel ? gmSelEnd : null); }),
      gmIb('', '셔플', 'shuffle', function () { var l = gmSelOr(list); gmSelEnd(); gmPlay(l, 0, 'all'); }),
      gmIb('gh-play', '전체 재생', 'play', play)]);
  }
  function gmHero(o) {
    var list = o.list || [];
    var h2 = o.pick ? G.el('h2', {}, [G.el('button', { type: 'button', 'class': 'gh-pick', 'aria-label': o.title + ' · ' + (o.pickName || '차트 고르기') }, [G.el('span', { text: o.title }), G.el('i')])]) : G.el('h2', { text: o.title });
    var tx = G.el('div', { 'class': 'gh-tx' }, [o.eb ? G.el('div', { 'class': 'gm-eb', text: o.eb }) : null, h2, o.sub ? G.el('div', { 'class': 'gh-sub', text: o.sub }) : null]);
    if (o.pick) tx.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.gh-meta')) return; e.preventDefault(); e.stopPropagation(); o.pick(); }, true); // 머리말·제목·둘째 줄 어디를 눌러도
    var row = list.length ? gmHeroRow(list, o) : null;
    if (row) tx.appendChild(row.querySelector('.gh-meta')); // 곡 수·시간은 제목 아래 (단추 줄에 두면 320px·글자 110% 에서 '1시간 …'으로 잘렸음, 폰)
    var top = G.el('div', { 'class': 'gh-top' }, [tx, list.length && !o.noMos && !o.bg ? gmMosaic(list) : null]);
    // 장르·무드 화면: 그 칸의 사진을 머리 배경으로 (2026-12-02 사용자: 배경사진이 없어 '너무 없어 보여')
    if (o.bg) {
      top.className = 'gh-top gh-bg';
      var bi = G.el('img', { alt: '', decoding: 'async', src: o.bg });
      bi.onerror = function () { top.className = 'gh-top'; bi.remove(); if (list.length) top.appendChild(gmMosaic(list)); };
      top.insertBefore(bi, top.firstChild);
    }
    return G.el('div', { 'class': 'gm-hero' }, [top, row]);
  }
  // 큰 곡 카드 (최신 음악 맨 위 곡): 그 곡 그림이 바탕, 누르면 목록 처음부터
  function gmFeature(list, eb) {
    var x = list[0];
    var c = G.el('button', { type: 'button', 'class': 'gm-feat', 'aria-label': x.title + ' 재생' }, [
      G.el('img', { src: 'https://i.ytimg.com/vi/' + x.id + '/hqdefault.jpg', alt: '', decoding: 'async' }),
      G.el('div', {}, [G.el('div', { 'class': 'gm-eb', text: eb }), koT(G.el('b'), x.title, x.artist), G.el('span', { text: x.artist + (x.len ? ' · ' + x.len : '') })]),
      G.el('i')]);
    c.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (GM.sel) return; gmPlay(list, 0, false); }, true);
    return c;
  }
  // 섹션 머리: 제목 + 오른쪽 글자 단추(전체 N곡)
  function gmSec(title, more, fn) {
    var b = more ? G.el('button', { type: 'button', text: more }) : null;
    if (b) b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(b); }, true);
    return G.el('div', { 'class': 'gm-sec' }, [G.el('h3', { text: title }), b]);
  }
  function gmList(list, ranked, delta) {
    var box = G.el('div', {});
    list.forEach(function (x, i) { box.appendChild(gmRow(list, i, ranked ? i + 1 : 0, delta)); });
    if (GM.sel) G.setTimeout.call(W, gmSelPaint, 0);
    G.setTimeout.call(W, function () { gmAudBatch(list.slice(0, 12), null, 2); }, 600); // 앞 곡은 누르기 전에 음원 짝을 찾아 둠
    return box;
  }
  function gmActs(list, inPl) {
    return G.el('div', { 'class': 'gm-acts' }, [
      gmBtn('p', '전체 듣기', 'play', function () { var l = gmSelOr(list); gmSelEnd(); gmPlay(l, 0, false); }),
      gmBtn('s ic', '셔플', 'shuffle', function () { var l = gmSelOr(list); gmSelEnd(); gmPlay(l, 0, 'all'); }),
      inPl ? null : gmBtn('s ic', '담기', 'plus', function () { var sel = !!GM.sel; plPick(gmSelOr(list), sel ? gmSelEnd : null); })
    ]);
  }
  // 받은 목록은 30분 동안 다시 쓰기 (탭을 오갈 때마다 다시 받지 않게)
  function gmGet(key, fn) {
    var c = GM.cache[key];
    if (c && Date.now() - c.t < 30 * 60e3) return Promise.resolve(c.v);
    if (c && c.p) return c.p;
    var p = fn().then(function (v) { if (v === null) delete GM.cache[key]; else GM.cache[key] = { v: v, t: Date.now() }; return v; }, function (e) { delete GM.cache[key]; throw e; });
    GM.cache[key] = { p: p, t: 0 };
    return p;
  }
  function gmRender() {
    if (!GM.el) return;
    if (GM.sel && GM.sel.view !== gmSelKey()) gmSelEnd();
    var tabs = GM.top.querySelector('.gm-tabs');
    recClear(tabs);
    GM_VIEWS.forEach(function (v) {
      var b = G.el('button', { type: 'button', 'aria-pressed': String(GM.view === v[0]) }, [G.el('span', { text: v[1] })]); // 밑줄은 글자 폭
      b.addEventListener('click', function (e) { e.preventDefault(); GM.stack = []; GM.view = v[0]; GM.genre = ''; gmSrch(false); gmRender(); GM.el.scrollTop = 0; }, true);
      tabs.appendChild(b);
    });
    recClear(GM.body);
    var body = GM.body, view = GM.view, token = (GM.token = (GM.token || 0) + 1);
    GM.el.classList.toggle('gm-home', view === 'home');
    GM.moreFn = null;
    var load = G.el('div', { 'class': 'gm-load', text: '불러오는 중…' });
    var fail = function (e) { if (token !== GM.token) return; recClear(body); body.appendChild(G.el('div', { 'class': 'gm-note', text: '목록을 받지 못했어요. 당겨서 다시 시도해 주세요' })); log('warn', '음악 탭: ' + (e && e.message)); };
    if (view === 'home') {
      gmHome(body, token, load);
    } else if (view === 'chart') {
      var ch = GM_CHARTS.filter(function (c) { return c.id === GM.chart; })[0] || GM_CHARTS[0], glob = ch.id === 'global';
      // 차트 위 단추 줄 없음 (2026-12-16 사용자): 큰 제목 머리를 누르면 차트 고르기 창. 목록을 받기 전에도 머리는 먼저 (못 받아도 다른 차트로 바꿀 수 있게)
      var hd = null, put = function (o) { o.pick = gmChartSheet; var h = gmHero(o); if (hd) hd.replaceWith(h); else body.insertBefore(h, body.firstChild); hd = h; };
      var failK = function (e) { if (token !== GM.token) return; load.remove(); body.appendChild(G.el('div', { 'class': 'gm-note', text: e && e.status === 404 ? '앱을 최신으로 업데이트하면 주간·월간 차트를 볼 수 있어요' : '차트를 받지 못했어요. 당겨서 다시 시도해 주세요' })); log('warn', '음악 차트 못 받음: ' + (e && e.message)); };
      body.appendChild(load);
      if (GM.period) {
        // 멜론 주간·월간 (해외 TOP100 이면 멜론 해외 종합)
        var pp = GM.period, pk = GM.pkey || '';
        var per = function (k) { return { eb: ch.name, title: gmPerLabel(pp, k, 'title'), sub: gmPerName(pp, glob) + ' · ' + gmPerLabel(pp, k, 'range') }; };
        put(per(pk || gmPerLatest(pp)));
        gmGet('mper:' + pp + ':' + (glob ? 'g' : 'k') + ':' + pk, function () { return gmMelonChart(gmPerPath(pp, pk, glob)); }).then(function (list) {
          if (!pk && gmPerLearn(pp, list.period) && GM.ckRedraw) GM.ckRedraw(); // 멜론이 알려 준 최신 기간
          gmAudGate(list, load, function () {
            if (token !== GM.token) return;
            load.remove();
            var o = per(pk || gmPerLatest(pp)); o.list = list; put(o);
            body.appendChild(gmList(list, true, gmChartDelta('', list)));
          });
        }, failK);
        return;
      }
      if (GM.year) {
        var yr0 = GM.year, kind0 = glob ? 'global' : 'kr';
        var yo = function (r) { return { eb: (glob ? '해외' : '국내') + ' 연간 TOP100', title: yr0 + '년', sub: r && r.p ? '유튜브 재생목록 · ' + r.p.t : '연간 차트' }; };
        put(yo(null));
        gmGet('yr:' + kind0 + ':' + yr0, function () { return gmYearPick(kind0, yr0).then(function (p) { return p ? gmPlaylist(p.id, 100).then(function (l) { return { p: p, list: gmDedupe(l) }; }) : { p: null, list: [] }; }); }).then(function (r) {
          if (token !== GM.token) return;
          load.remove();
          var o = yo(r); o.list = r.list; put(o);
          if (!r.list.length) { body.appendChild(G.el('div', { 'class': 'gm-note', text: '이 해의 차트를 찾지 못했어요. 다른 해를 골라 보세요' })); return; }
          body.appendChild(gmList(r.list, true));
        }, failK);
        return;
      }
      var nowO = function (list) { return { eb: ch.name, title: ch.id === 'melon' ? '실시간 차트' : '이번 주 차트', sub: ch.id !== 'melon' ? ch.sub : list && !list.melon ? '멜론 일간 · 매일 갱신' : '최근 24시간 이용량' + (list && list.hour ? ' · ' + gmHourText(list.hour) : '') }; };
      put(nowO(null));
      gmGet('chart:' + ch.id, function () { return gmChartList(ch); }).then(function (list) { gmAudGate(list, load, function () {
        if (token !== GM.token) return;
        load.remove();
        var o = nowO(list); o.list = list; put(o);
        body.appendChild(gmList(list, true, gmChartDelta(ch.id, list)));
      }); }, failK);
    } else if (view === 'new') {
      // 멜론 '최신음악 전체·국내·해외'처럼 나눠 봄. 고르는 줄 없이 큰 제목 '국내 최신 음악 ⌄' → 고르기 창 (2026-12-16, 차트 화면과 같은 방식)
      var nk = GM.newKind || 'all', nhd = null;
      var nput = function (list) { var h = gmHero({ eb: 'NEW RELEASES · ' + gmWeekLabel(), title: nk === 'kr' ? '국내 최신 음악' : nk === 'global' ? '해외 최신 음악' : '최신 음악', list: list || [], pick: gmNewSheet, pickName: '최신 음악 고르기' }); if (nhd) nhd.replaceWith(h); else body.insertBefore(h, body.firstChild); nhd = h; };
      nput(null);
      body.appendChild(load);
      gmGet('new:' + nk, function () {
        // 공식 채널 곡만 남기면 한 쪽(20개 안팎)으로는 10곡 남짓이라 세 쪽씩 (2026-12-01 폰: 11곡)
        var nq = function (q) { return gmSearchDeep(q, 'EgQIAxAB', 3).then(function (r) { return r.items; }); };
        var qs = nk === 'kr' ? [nq('신곡 MV'), nq('신곡 발매 뮤직비디오')] : nk === 'global' ? [nq('new song official audio'), nq('official music video new')] : [nq('신곡 MV'), nq('new song official audio')];
        return Promise.all(qs).then(function (r) { var seen = {}; var hang = /[ㄱ-힝]/; return gmDedupe(r[0].concat(r[1]).filter(function (x) { if (seen[x.id]) return false; seen[x.id] = 1; if (nk === 'global' && hang.test(x.title + x.artist)) return false; return true; })).slice(0, 120); });
      }).then(function (list) {
        if (token !== GM.token) return;
        load.remove();
        list = gmPure(list);
        var offi = list.filter(function (x) { return gmOfficial(x) && !GM_NOISE.test(x.raw || x.title || '') && !/teaser|티저|trailer|트레일러|\bfilm\b|highlight medley|하이라이트 메들리|spoiler/i.test(x.raw || x.title || ''); }); // 공식 채널 곡만 (2026-12-01 검수: 해외에 펀자브 채널·국내에 예능 무대)
        if (offi.length >= 8) list = offi;
        nput(list);
        if (!list.length) { body.appendChild(G.el('div', { 'class': 'gm-note', text: '찾은 노래가 없어요' })); return; }
        body.appendChild(gmFeature(list, '이번 주 신곡'));
        var rest = list.slice(1); rest.gmOne = false;
        body.appendChild(gmList(rest, false));
      }, fail);
    } else if (view === 'genre') {
      if (!GM.genre) {
        var tiles = function (arr, mood) {
          var grid = G.el('div', { 'class': 'gm-grid' });
          arr.forEach(function (g) {
            var b = G.el('button', { type: 'button', style: '--gc:' + g[1] }, [G.el('b', { text: g[0] })]);
            b.setAttribute('data-q', mood ? g[2] : g[0] + ' 노래');
            if (!gmTileArtFile(b, g[0])) gmTileArt(b, mood ? g[2] : g[0] + ' 노래');
            b.addEventListener('click', function (e) { e.preventDefault(); gmPush(); GM.genre = g[0]; GM.genreQ = mood ? g[2] : ''; gmRender(); GM.el.scrollTop = 0; }, true);
            grid.appendChild(b);
          });
          return grid;
        };
        body.appendChild(G.el('div', { 'class': 'gm-sub', text: '무드·상황' }));
        body.appendChild(tiles(gmMoods(), true));
        body.appendChild(G.el('div', { 'class': 'gm-sub', text: '장르' }));
        body.appendChild(tiles(GM_GENRES, false));
      } else {
        var g0 = GM.genre, q0 = GM.genreQ || (g0 + ' 노래');
        body.appendChild(gmBtn('', '‹ ' + (GM.genreQ ? '무드·상황' : '장르'), null, function () { GM.genre = ''; gmRender(); }));
        body.lastChild.setAttribute('style', 'all:unset;display:block;padding:12px 16px 0;font:600 14px/1 sans-serif;cursor:pointer');
        body.appendChild(load);
        gmGet('genre:' + q0, function () { return gmGenreSongs(q0); }).then(function (list) {
          if (token !== GM.token) return;
          load.remove();
          list = gmGenreClean(list);
          body.appendChild(gmHero({ eb: GM.genreQ ? '무드·상황' : '장르', title: g0, list: list, bg: GM_ART_FILE[g0] ? '/glide-art/' + GM_ART_FILE[g0] + '.webp' : '' }));
          body.appendChild(gmList(list, false));
        }, fail);
      }
    } else if (view === 'mine') {
      plShelf(body);
      gmMine(body, token);
      // 좋아요한 곡 칸 표지·곡 수: 받아 둔 게 없으면 뒤에서 받고 칸만 다시 그림
      if (!(GM.cache.liked && GM.cache.liked.v)) gmGet('liked', gmLiked).then(function (list) { if (token !== GM.token || !list || !list.length) return; var c = body.querySelector('[data-vpl=liked]'); if (!c) return; var cv = plCover({ items: list }, 0); c.replaceChild(cv, c.firstChild); c.querySelector('span').textContent = list.length + '곡'; }, function () { /* 로그인 안 함 등: 하트 그대로 */ });
    } else if (view === 'vpl') {
      gmVplView(body, token, load, fail);
    } else if (view === 'pl') {
      plView(body);
    } else if (view === 'artist') {
      // 시안 E: 사진이 화면 위를 채우고 이름이 사진 위에 · 셔플 재생·믹스·담기 · 인기곡 5(전체 보기) · 최신 발매 카드 + 최신곡
      var an = GM.artist;
      var abg = G.el('img', { alt: '', decoding: 'async' }), aeb = G.el('div', { 'class': 'gm-eb', text: '가수' }), asub = G.el('p', { text: '' });
      var hb = G.el('button', { type: 'button', 'class': 'gm-hb', 'aria-label': '뒤로' }, [G.el('i')]);
      hb.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmArtistBack(); }, true);
      body.appendChild(G.el('div', { 'class': 'gm-ah' }, [abg, hb, G.el('div', { 'class': 'gm-ahx' }, [aeb, G.el('h2', { text: an }), asub])]));
      var aTop = [], aNew = [], subs = '';
      var aSub = function () { asub.textContent = [subs, aTop.length ? '노래 ' + aTop.length + '곡' : ''].filter(Boolean).join(' · '); };
      var aShow = function (inf) { if (!inf || token !== GM.token) return; if (inf.img) { abg.src = String(inf.img).replace(/=s\d+-/, '=s900-'); abg.setAttribute('data-real', '1'); } aeb.textContent = '공식 아티스트'; subs = inf.subs || ''; aSub(); };
      if (GM.ainfo && GM.ainfo.name === an) aShow(GM.ainfo);
      else gmGet('ai:' + an, function () { return gmArtistRaw(an); }).then(function (chs) { aShow(gmArtistPick(an, chs, {})); }, function () { /* 곡 그림 그대로 */ });
      body.appendChild(G.el('div', { 'class': 'gm-aacts' }, [
        gmPill('p sl', '셔플 재생', 'shuffle', function () { if (aTop.length) { var l = gmSelOr(aTop); gmSelEnd(); gmPlay(l, 0, 'all'); } }),
        gmPill('o', '믹스', null, function () { if (aTop[0]) gmPlayOne(aTop[0]); }), // 대표곡 + 비슷한 곡 이어 듣기
        G.el('span', { 'class': 'gh-sp' }),
        gmIb('sl', '담기', 'plus', function () { if (aTop.length) { var sel = !!GM.sel; plPick(gmSelOr(aTop), sel ? gmSelEnd : null); } })]));
      body.appendChild(load);
      // 그 가수의 곡만: 검색과 같은 정확도 거르기 + 공식 채널이거나 채널·가수 칸에 그 이름(한글↔영어 짝)인 곡 (2026-12-01 검수: 인기곡 1·2위가 연예 뉴스·리액션 영상이었음)
      var aClean = function (l, n) {
        var d = gmDedupe(l), al = gmAliasLearn({}, d), rel = gmRelevance(gmPure(d), an, al, true), aw = gmNorm(an);
        var mine = rel.filter(function (x) { return gmOfficial(x) || gmHasW(gmWords(x.artist + ' ' + (x.ch || '')), aw, al); });
        if (mine.length >= 5) return mine.slice(0, n);
        return rel.length >= 5 ? rel.slice(0, n) : gmDedupe(gmByArtist(l, an)).slice(0, n);
      };
      var TEASE = /teaser|티저|trailer|트레일러|\bfilm\b|highlight medley|하이라이트 메들리|spoiler/i;
      var pTop = gmGet('atop:' + an, function () { return gmSearchSongs(an, 2).then(function (l) { return gmSortList(aClean(l, 50), 'view'); }); });
      // 최신곡: 날짜순 검색만으로는 공식 곡이 적어 거르기가 비었음 → 인기 검색과 합쳐 거른 뒤 날짜순 (티저·필름은 뺌)
      var pNew = gmGet('anew:' + an, function () { return Promise.all([gmSearch(an, 'CAISAhAB'), gmSearchSongs(an, 2)]).then(function (r) { return gmSortList(aClean(r[0].concat(r[1]), 80).filter(function (x) { return !TEASE.test(x.raw || x.title || ''); }), 'new').slice(0, 40); }); }).catch(function () { return []; });
      Promise.all([pTop, pNew]).then(function (r) {
        if (token !== GM.token) return;
        load.remove();
        aTop = gmPure(r[0] || []); aNew = gmPure(r[1] || []).filter(function (x) { return x.age >= 0; });
        aSub();
        if (aTop[0] && !abg.getAttribute('data-real')) abg.src = 'https://i.ytimg.com/vi/' + aTop[0].id + '/hqdefault.jpg';
        if (!aTop.length) { body.appendChild(G.el('div', { 'class': 'gm-note', text: '찾은 노래가 없어요' })); return; }
        var topBox = gmList(aTop.slice(0, 5), true);
        body.appendChild(gmSec('인기곡', aTop.length > 5 ? '전체 ' + aTop.length + '곡' : '', function (b) {
          var all = b.getAttribute('data-all') !== '1';
          var nb = gmList(all ? aTop : aTop.slice(0, 5), true); topBox.replaceWith(nb); topBox = nb;
          b.setAttribute('data-all', all ? '1' : ''); b.textContent = all ? '접기' : '전체 ' + aTop.length + '곡';
        }));
        body.appendChild(topBox);
        if (aNew.length) {
          body.appendChild(gmSec('최신 발매'));
          var x = aNew[0];
          var rel = G.el('button', { type: 'button', 'class': 'gm-rel' }, [G.el('img', { src: 'https://i.ytimg.com/vi/' + x.id + '/mqdefault.jpg', alt: '' }),
            G.el('div', {}, [G.el('div', { 'class': 'gm-eb', text: gmAgo(x.age) }), koT(G.el('b'), x.title, x.artist), G.el('span', { text: x.artist + (x.len ? ' · ' + x.len : '') })])]);
          rel.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (GM.sel) return; gmPlay(aNew, 0, false); }, true);
          body.appendChild(rel);
          if (aNew.length > 1) body.appendChild(gmList(aNew.slice(1, 6), false));
        }
      }, fail);
    } else if (view === 'search') {
      var q = GM.q;
      // 고친 검색어로 보여 주는 중이면 맨 위 한 줄: "‘뉴진스’ 결과예요 · ‘뉴진즈’로 찾기" (멜론 '혹시 이것을 찾으셨나요?')
      if (GM.qFrom) {
        var orig = GM.qFrom, again = G.el('button', { type: 'button', text: '‘' + orig + '’로 찾기' });
        again.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); GM.q = orig; GM.qFrom = ''; GM.qExact = true; if (GM.input) GM.input.value = orig; gmRender(); }, true);
        body.appendChild(G.el('div', { 'class': 'gm-corr' }, [G.el('span', { text: '‘' + q + '’ 결과예요' }), again]));
      }
      // 장르·무드 낱말: 그 장르 목록(장르 화면과 같은 목록)을 결과로
      var gq = gmGenreOf(q);
      if (gq && !GM.qExact) {
        body.appendChild(load);
        gmGet('genre:' + gq.q, function () { return gmGenreSongs(gq.q); }).then(function (gl) {
          if (token !== GM.token) return;
          load.remove();
          var glist = gmGenreClean(gl);
          var openG = G.el('button', { type: 'button', 'class': 'gm-gcard' }, [G.el('div', {}, [G.el('div', { 'class': 'gm-eb', text: gq.mood ? '무드·상황' : '장르' }), G.el('b', { text: gq.name })]), G.el('i')]);
          openG.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); gmPush(); GM.view = 'genre'; GM.genre = gq.name; GM.genreQ = gq.mood ? gq.q : ''; gmSrch(false); gmRender(); GM.el.scrollTop = 0; }, true);
          body.appendChild(openG);
          var gcnt = G.el('b', { text: gq.name + ' ' + glist.length + '곡' });
          body.appendChild(G.el('div', { 'class': 'gm-srow' }, [gcnt, G.el('span', { 'class': 'gh-sp' }), gmPill('s', '전체 재생', 'play', function () { var l = gmSelOr(glist); gmSelEnd(); gmPlay(l, 0, false); })]));
          body.appendChild(gmList(glist, false));
        }, fail);
        return;
      }
      body.appendChild(load);
      // 가수 프로필은 곡과 같이 받아 한 번에 그림 (늦게 끼어들어 목록이 밀리지 않게). 채널 검색이 실패해도 곡은 그대로
      var aiP = gmGet('ai:' + q, function () { return gmArtistRaw(q); }).catch(function () { return []; });
      Promise.all([gmGet('q:' + q, function () { return gmSearchSongs(q, 3).then(gmDedupe); }), aiP]).then(function (both) {
        var list = both[0];
        if (token !== GM.token) return;
        load.remove();
        var al = gmAliasLearn({}, list), rel = gmRelevance(gmPure(list), q, al, true), strictMore = true;
        var ainfo = gmArtistPick(q, both[1], al);
        // 곡 제목으로 찾았으면 가수 카드 없음 ('Love wins all' 에 아이유 카드가 떴음: 결과 제목의 괄호 짝으로 곡 제목↔가수가 이어졌던 것)
        var qn0 = gmNorm(q), sameTitle = list.filter(function (x) { return gmNorm(String(x.title || '').replace(/\(.*?\)|\[.*?\]/g, '')) === qn0; }).length;
        // 결과 제목이 검색어와 같은 곡이 많으면(15% 넘게) 곡 검색 — 가수 이름 자체(채널·주제 이름)로 찾은 게 아니면 카드 안 띄움 (짝으로 이어진 '뉴진스'는 제목 같은 곡이 적어 그대로)
        var isName = ainfo && (ainfo.names || []).concat([gmNorm(ainfo.name)]).indexOf(qn0) >= 0;
        if (ainfo && sameTitle >= Math.max(2, list.length * 0.15) && !isName) ainfo = null;
        if (!rel.length) { // 맞는 곡이 없으면 예전 방식 — 다만 검색어 낱말이 하나라도 든 곡만 (엉터리 글자를 넣으면 아무 영상 8곡이 나왔음, 2026-12-01 검수)
          var qw = gmWords(q).map(gmNorm).filter(function (w) { return w.length >= 2; });
          rel = gmRank(gmPure(list), q).filter(function (x) { var ws = gmWords(x.title + ' ' + x.artist + ' ' + (x.ch || '')); return qw.some(function (w) { return gmHasW(ws, w, al); }); });
          strictMore = false;
        }
        if (rel.length < 3 && !GM.qFrom && !GM.qExact) {
          var cq = (GM.scorr || {})[q] || (rel.length ? '' : gmGuessWord(q, list));
          if (cq && gmNorm(cq) !== gmNorm(q)) {
            log('info', '음악 검색 교정: ' + q + ' → ' + cq);
            GM.qFrom = q; GM.q = cq; if (GM.input) GM.input.value = cq;
            gmRender(); return;
          }
        }
        // 가수 이름으로 찾았으면(가수 카드가 뜸) 그 가수의 곡만: 공식 채널이거나 채널·가수 칸에 그 이름 (끝으로 내리면 연예 뉴스 영상이 섞였음, 2026-12-01)
        var isArt = function (x) { if (gmOfficial(x)) return true; var ws = gmWords(x.artist + ' ' + (x.ch || '')), cn = gmNorm(x.ch); return [gmNorm(q)].concat(ainfo.names || [gmNorm(ainfo.name)]).some(function (n) { return n && (cn === n || cn.indexOf(n) >= 0 || gmHasW(ws, n, al)); }); };
        var artistOnly = function (l) { if (!ainfo) return l; var m = l.filter(function (x) { return isArt(x) && !gmNonSong(x, q) && (!x.secs || x.secs <= 420); }); return m.length >= Math.min(15, l.length * 0.5) ? m : l; }; // 가수 채널 이름·@핸들·괄호 속 이름까지 (아이유 ↔ 'IU' 채널)
        rel = artistOnly(rel);
        list = gmSortList(rel, GM.ssort);
        list.gmOne = true; // 곡 하나를 누르면 그 곡 + 비슷한 곡 (결과 순서로 이어 듣지 않음). '전체 듣기'는 결과 순서대로
        // 시안 E: 맨 위 '가장 잘 맞는 결과'(가수) 큰 카드 · '노래 N곡' 줄(정렬 고르기·전체 재생)
        if (ainfo) { body.appendChild(G.el('div', { 'class': 'gm-eb gm-ebp', text: '가장 잘 맞는 결과' })); body.appendChild(gmArtistCard(ainfo, function () { var l = gmByArtist(list, ainfo.name); gmPlay(l.length ? l : list, 0, 'all'); })); }
        var cnt = G.el('b', { text: '노래 ' + list.length + '곡' });
        if (!list.length) { body.appendChild(G.el('div', { 'class': 'gm-srow' }, [G.el('b', { text: '‘' + q + '’' })])); body.appendChild(G.el('div', { 'class': 'gm-note', text: '찾은 노래가 없어요' })); return; }
        var sortName = function () { return (GM_SORTS.filter(function (o) { return o[0] === (GM.ssort || 'rel'); })[0] || GM_SORTS[0])[1]; };
        var sortB = G.el('button', { type: 'button', 'class': 'gm-sortb' }, [sortName(), G.el('i')]);
        sortB.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation(); 
          gmSheet([G.el('div', { 'class': 'gm-sh' }, [G.el('div', {}, [G.el('b', { text: '정렬' })])])].concat(GM_SORTS.map(function (o) {
            var on = (GM.ssort || 'rel') === o[0];
            var b = G.el('button', { type: 'button', 'class': 'gm-mi' + (on ? ' on' : '') }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon(on ? 'check' : 'list') + '")' }), G.el('span', { text: o[1] })]);
            b.addEventListener('click', function (ev) {
              ev.preventDefault(); ev.stopPropagation(); gmMenuClose();
              if (on) return;
              GM.ssort = o[0]; sortB.firstChild.textContent = o[1];
              var sorted = gmSortList(rel, GM.ssort);
              list.splice.apply(list, [0, list.length].concat(sorted)); // 전체 재생·곡 줄이 같은 배열을 봄
              var nb = gmList(list, false); nb.classList.add('gm-resort'); box.replaceWith(nb); box = nb;
            }, true);
            return b;
          })), 'pl-sheet');
        }, true);
        body.appendChild(G.el('div', { 'class': 'gm-srow' }, [cnt, G.el('span', { 'class': 'gh-sp' }), sortB,
          gmPill('s', '전체 재생', 'play', function () { var l = gmSelOr(list); gmSelEnd(); gmPlay(l, 0, false); })]));
        var box = gmList(list, false), tail = G.el('div', { 'class': 'gm-load', text: '' });
        body.appendChild(box); body.appendChild(tail);
        // 끝까지 내리면 다음 묶음 (같은 곡·이미 있는 곡은 빼고 아래에 붙임)
        var busy = false, done = false;
        GM.moreFn = function () {
          if (busy || done || token !== GM.token) return;
          busy = true; tail.textContent = '더 불러오는 중…';
          gmSearchMore(q).then(function (more) {
            busy = false;
            if (token !== GM.token) return;
            var have = {}; list.forEach(function (x) { have[gmKey(x)] = 1; have[x.id] = 1; });
            gmAliasLearn(al, more);
            var add = gmRelevance(gmPure(gmDedupe(more)).filter(function (x) { return !have[x.id] && !have[gmKey(x)]; }), q, al, strictMore);
            if (ainfo) add = add.filter(function (x) { return isArt(x) && !gmNonSong(x, q) && (!x.secs || x.secs <= 420); });
            rel = rel.concat(add);
            if ((GM.ssort || 'rel') === 'rel') add.forEach(function (x) { list.push(x); box.appendChild(gmRow(list, list.length - 1, 0)); });
            else if (add.length) { var sorted2 = gmSortList(rel, GM.ssort); list.splice.apply(list, [0, list.length].concat(sorted2)); var nb2 = gmList(list, false); box.replaceWith(nb2); box = nb2; }
            if (GM.sel) gmSelPaint();
            cnt.textContent = '노래 ' + list.length + '곡';
            var c = (GM.sconts || {})[q];
            if (!c || (!c[0] && !c[1])) { done = true; tail.textContent = ''; } else tail.textContent = add.length ? '' : '';
            if (!add.length && !done) G.setTimeout.call(W, function () { GM.moreFn && GM.moreFn(); }, 300); // 이번 묶음이 다 걸러졌으면 한 번 더
          }, function () { busy = false; tail.textContent = ''; });
        };
      }, fail);
    }
  }
  function gmTick() {
    try {
      gmEnsureTab();
      if (!GM.open) return;
      if (location.pathname + location.search !== GM.path) { gmClose(); return; }
      gmPlace();
    } catch (e) { /* ignore */ }
  }
  (function gmLoop() { gmTick(); G.setTimeout.call(W, gmLoop, GM.open ? 700 : 1500); })();
  // 아래 메뉴의 다른 탭·상단 바 버튼을 누르면 닫음
  W.addEventListener('click', function (e) {
    if (GM.open && e.target && e.target.closest && e.target.closest('ytm-pivot-bar-item-renderer, .mobile-topbar-header-endpoint, header button.topbar-button-search-button, #glide-rec-tab')) { gmMenuClose(); gmClose(); }
  }, true);

  // ===========================================================================
  // 음악 재생 화면 (영상 웹뷰): 음악으로 연 곡이면 영상 대신 앨범 이미지·조작 버튼. 영상은 144p(코어 data-glide-music)
  // ===========================================================================
  var MP = { el: null, on: false, vid: '', showVideo: false, drag: false };
  function mpSession() { var s = gmLsGet(GM_KEY); return s && s.items && Date.now() - (s.at || 0) < 24 * 3600e3 ? s : null; }
  // 노래 공유 (2026-12-13): 앱 공유 창이 노래면 '파일로 저장' 칸을 붙임. file = 이 폰에 받아 둔 소리의 영상 번호(원곡으로 바꿔 들었으면 그 번호)
  function gmShareSong(id, title, artist, file) {
    G.send('share', { title: title || '', text: (title || '') + (artist ? ' - ' + artist : ''), url: 'https://youtu.be/' + id, music: true, vid: file || id, artist: artist || '' });
  }
  function mpVid() { try { return new URLSearchParams(location.search).get('v') || ''; } catch (e) { return ''; } }
  function mpIsMusic() {
    if (role() !== 'player' || !onWatch() || !S().enabled) return false;
    if (G.musicNow) return !!G.musicNow();
    if (/[?&]glide_music=1/.test(location.search)) return true;
    var s = mpSession(), v = mpVid();
    return !!(s && v && s.items.some(function (x) { return x.id === v; }));
  }
  // 문서 시작 때 바로 표시: 첫 재생 전에 코어가 144p로 정하게
  (function mpBoot() {
    try { var mvq = /[?&]glide_mv=1/.test(location.search) && new URLSearchParams(location.search).get('v'); if (mvq && document.documentElement) document.documentElement.setAttribute('data-glide-mv', mvq); } catch (e) { /* ignore */ }
    // 설정(역할)이 아직 없을 수 있어 주소 표시(glide_music=1)만으로도 붙임 (둘러보기 웹뷰는 영상 화면을 열지 않음)
    try { if ((mpIsMusic() || (location.pathname === '/watch' && /[?&]glide_music=1/.test(location.search))) && document.documentElement) document.documentElement.setAttribute('data-glide-music', ''); } catch (e) { /* ignore */ }
  })();
  function mpInfo(v) {
    var s = mpSession(), it = s && s.items.filter(function (x) { return x.id === v; })[0];
    if (!it) {
      var p = mainPlayer(), d = null;
      try { d = p && p.getVideoData && p.getVideoData(); } catch (e) { /* ignore */ }
      var c = gmClean((d && d.title) || document.title.replace(/ - YouTube$/, '').replace(/^YouTube$/, ''), d && d.author);
      it = { id: v, title: c.title, artist: c.artist };
    }
    var k = koGet(it.title, it.artist);
    if (k) return Object.assign({}, it, { title: k, en: it.title });
    // 지금 곡은 바로 찾음 (찾으면 재생 화면·알림·잠금화면이 한글로)
    if (koNeed(it.title) && role() === 'player') koFind(it.title, it.artist, function (k) { try { if (MP.title && mpVid() === v) MP.title.textContent = k; mpMediaPoke(); } catch (e) { /* ignore */ } }, true);
    return it;
  }
  function mpCss() {
    if (document.getElementById('glide-mp-style')) return;
    var F = 'Pretendard,Roboto,"Noto Sans KR",sans-serif';
    var st = G.el('style', { id: 'glide-mp-style', 'data-glide': 'music' });
    st.textContent =
      '#glide-mp{position:fixed;inset:0;z-index:2147483600;background:#0b0b10;color:#fff;font-family:' + F + ';display:flex;flex-direction:column;overflow:hidden}' +
      '#glide-mp[hidden]{display:none}' +
      // 흐린 배경(.bg)이 가장자리 밖으로 나가 있어 재생 화면 칸이 스크롤될 수 있었음(포커스·scrollIntoView 로 화면 전체가 84px 밀림, 폴드2) → 스크롤 자체를 막음
      '#glide-mp{overflow:clip}' +
      '#glide-mp .bg{position:absolute;inset:-40px;background:center/cover no-repeat;filter:blur(40px) brightness(.45) saturate(1.3);transform:scale(1.1)}' +
      '#glide-mp .art{position:relative;flex:none;display:flex;align-items:center;justify-content:center}' +
      '#glide-mp .art img{height:84%;aspect-ratio:1/1;object-fit:cover;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.5)}' +
      '#glide-mp .tb{position:absolute;top:8px;left:8px;right:8px;display:flex;justify-content:space-between;z-index:2}' +
      '#glide-mp .ib{all:unset;width:40px;height:40px;border-radius:20px;display:flex;align-items:center;justify-content:center;cursor:pointer;background:rgba(0,0,0,.25)}' +
      '#glide-mp .ib i,#glide-mp .ctl i{background-color:#fff;-webkit-mask:center/24px 24px no-repeat}' +
      '#glide-mp .ib i{width:22px;height:22px;-webkit-mask-size:22px 22px}' +
      '#glide-mp .info{position:relative;padding:22px 26px 6px}' +
      '#glide-mp .info b{display:block;font:800 22px/1.3 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-mp .info span{display:block;margin-top:6px;font:500 15px/1.3 ' + F + ';color:rgba(255,255,255,.7);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-mp .bar{position:relative;margin:18px 26px 0;height:24px;display:flex;align-items:center;touch-action:none}' +
      '#glide-mp .bar .tr{position:absolute;left:0;right:0;height:4px;border-radius:2px;background:rgba(255,255,255,.25)}' +
      // 구간 반복(A–B) 칸: 막대보다 조금 굵고 옅은 시트론 띠
      '#glide-mp .bar .abseg{position:absolute;height:8px;border-radius:4px;background:rgba(221,244,106,.38);pointer-events:none}#glide-mp .bar .abseg[hidden]{display:none}' +
      '#glide-mp .bar .fi{position:absolute;left:0;height:4px;border-radius:2px;background:#fff}' +
      '#glide-mp .bar .kn{position:absolute;width:14px;height:14px;margin-left:-7px;border-radius:7px;background:#fff}' +
      '#glide-mp .tm{position:relative;display:flex;justify-content:space-between;margin:4px 26px 0;font:500 12px/1 ' + F + ';color:rgba(255,255,255,.6)}' +
      '#glide-mp .ctls{position:relative;display:flex;align-items:center;justify-content:space-between;padding:18px 20px 8px}' +
      '#glide-mp .ctl{all:unset;width:52px;height:52px;display:flex;align-items:center;justify-content:center;border-radius:26px;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
      '#glide-mp .ctl i{width:26px;height:26px;-webkit-mask-size:26px 26px}' +
      '#glide-mp .ctl.sm i{width:22px;height:22px;-webkit-mask-size:22px 22px;opacity:.55}#glide-mp .ctl.sm.on i{opacity:1;background-color:#DDF46A}' +
      '#glide-mp .ctl.big{width:72px;height:72px;border-radius:36px;background:#fff}#glide-mp .ctl.big i{background-color:#111;width:32px;height:32px;-webkit-mask-size:32px 32px}' +
      '#glide-mp .ctl.sm .one{position:absolute;margin:0 0 0 0;font:800 9px/1 ' + F + ';color:#DDF46A}' +
      '#glide-mp .nx{position:relative;margin:10px 16px 0;padding:12px 14px;border-radius:12px;background:rgba(255,255,255,.08);display:flex;align-items:center;gap:12px;cursor:pointer}' +
      '#glide-mp .nx i{flex:none;width:20px;height:20px;background-color:#fff;-webkit-mask:url("' + gmIcon('list') + '") center/20px 20px no-repeat}' +
      '#glide-mp .nx div{flex:1;min-width:0}#glide-mp .nx small{display:block;font:500 11px/1 ' + F + ';color:rgba(255,255,255,.55)}' +
      '#glide-mp .nx b{display:block;margin-top:4px;font:600 14px/1.3 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-mp .tbr{display:flex;gap:8px}#glide-mp .ib.on i{background-color:#DDF46A}' +
      '#glide-mp .slt{display:block;margin-top:8px;font:600 12px/1 ' + F + ';color:#DDF46A}#glide-mp .slt:empty{display:none}' +
      '#glide-mp .sls{position:absolute;inset:0;z-index:5;background:rgba(0,0,0,.45);animation:mpfade .2s both}#glide-mp .sls.out{animation:mpfade .2s reverse both}@keyframes mpfade{from{opacity:0}}' +
      '#glide-mp .sl{position:absolute;left:0;right:0;bottom:0;z-index:6;padding:0 16px calc(16px + env(safe-area-inset-bottom));border-radius:20px 20px 0 0;background:var(--mpc,#1c1c22);animation:mpup .26s cubic-bezier(.2,0,0,1) both}#glide-mp .sl.out{animation:mpdown .2s cubic-bezier(.4,0,1,1) both}@keyframes mpup{from{transform:translateY(100%)}}@keyframes mpdown{to{transform:translateY(100%)}}' +
      '#glide-mp .slg{width:36px;height:4px;margin:8px auto 10px;border-radius:2px;background:rgba(255,255,255,.3)}#glide-mp .sl h3{margin:0 6px;font:800 18px/1.3 ' + F + '}#glide-mp .sl p{margin:4px 6px 10px;font:400 12px/1.4 ' + F + ';color:rgba(255,255,255,.6)}' +
      '#glide-mp .sl button{all:unset;display:block;width:100%;box-sizing:border-box;padding:14px 12px;border-radius:12px;font:600 15px/1 ' + F + ';cursor:pointer}#glide-mp .sl button:active{background:rgba(255,255,255,.08)}#glide-mp .sl button.on{color:#DDF46A}#glide-mp .sl>button.on{display:flex;align-items:center;justify-content:space-between}#glide-mp .sl>button.on::after{content:"";width:20px;height:20px;background:#DDF46A;-webkit-mask:url("' + gmIcon('check') + '") center/20px 20px no-repeat}' +
      '#glide-mp .info span{cursor:pointer}#glide-mp .loc{display:inline-block;margin-top:10px;padding:5px 9px;border-radius:6px;background:rgba(221,244,106,.16);color:#DDF46A;font:700 11px/1 ' + F + '}#glide-mp .loc[hidden]{display:none}' +
      '#glide-mp .lyo{all:unset;position:relative;align-self:flex-start;margin:12px 16px 0;padding:10px 16px;border-radius:20px;background:rgba(255,255,255,.1);display:flex;align-items:center;gap:8px;font:700 14px/1 ' + F + ';cursor:pointer;transition:transform .15s}#glide-mp .lyo:active{transform:scale(.96)}' +
      '#glide-mp .lyo i{width:18px;height:18px;background-color:#fff;-webkit-mask:url("' + gmIcon('list') + '") center/18px 18px no-repeat}' +
      '#glide-mp .ly{position:absolute;inset:0;z-index:7;display:flex;flex-direction:column;background:var(--mpg,#0e0e14);animation:mpup .3s cubic-bezier(.2,0,0,1) both}#glide-mp .ly.out{animation:mpdown .22s cubic-bezier(.4,0,1,1) both}' +
      '#glide-mp .lyh{display:flex;align-items:center;gap:6px;padding:6px 16px 8px 6px}#glide-mp .lyh .ib{order:-1;flex:none;width:44px;height:44px;border-radius:22px;background:none}#glide-mp .lyh .ib:active{background:rgba(255,255,255,.1)}#glide-mp .lyh div{flex:1;min-width:0}#glide-mp .lyh b{display:block;font:800 18px/1.3 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#glide-mp .lyh span{font:500 13px/1.3 ' + F + ';color:rgba(255,255,255,.6)}' +
      '#glide-mp .lyb{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:8px 24px 40vh;-webkit-mask-image:linear-gradient(transparent,#000 6%,#000 88%,transparent)}' +
      '#glide-mp .lyb p{margin:0;padding:9px 0;font:800 22px/1.4 ' + F + ';color:rgba(255,255,255,.32);transition:color .25s,transform .25s;transform-origin:left center;cursor:pointer}#glide-mp .lyb p.on{color:#fff;transform:scale(1.03)}' +
      '#glide-mp .lyb pre{margin:0;white-space:pre-wrap;font:600 17px/1.7 ' + F + ';color:rgba(255,255,255,.85)}#glide-mp .lyn{padding:40px 0;text-align:center;font:500 14px/1.5 ' + F + ';color:rgba(255,255,255,.6)}' +
      '#glide-mp .lys{padding:8px 24px calc(12px + env(safe-area-inset-bottom));font:400 11px/1.3 ' + F + ';color:rgba(255,255,255,.4)}' +
      // 가사 싱크 줄: ‹ 가사 빠르게 · 싱크 0초(누르면 되돌림) · 가사 늦게 ›
      '#glide-mp .lyo{display:flex;align-items:center;justify-content:center;gap:6px;padding:6px 12px 0;white-space:nowrap}#glide-mp .lyo[hidden]{display:none}' +
      '#glide-mp .lyo button{all:unset;box-sizing:border-box;height:34px;padding:0 12px;border-radius:17px;background:rgba(255,255,255,.1);color:rgba(255,255,255,.88);font:600 12.5px/34px ' + F + ';cursor:pointer;-webkit-tap-highlight-color:transparent}' +
      '#glide-mp .lyo button:active{background:rgba(255,255,255,.2)}#glide-mp .lyo .v{min-width:76px;text-align:center;background:none;color:rgba(255,255,255,.6);font-weight:500}#glide-mp .lyo .v.on{color:#DDF46A}' +
      '#glide-mp:not(.big) .art .tb{display:none}#glide-mp .art img{aspect-ratio:auto!important;object-fit:contain;max-width:none}' +
      '#glide-mp.big .art{align-items:flex-end}#glide-mp.big .art img{aspect-ratio:1/1;border-radius:14px;box-shadow:0 14px 44px rgba(0,0,0,.55)}' +
      '#glide-mp .info{padding:16px 26px 2px}' +
      // 펼친 화면: 제목·가수를 맨 위 줄(∨·⋮ 사이)로 — 멜론처럼. 큰 제목 줄(약 70px)만큼 가사·목록 칸이 커짐 (좁은 폴드 바깥 화면에서 가사 2~3줄뿐이었음, 2026-11-25)
      '#glide-mp.big .info{position:absolute;top:8px;left:60px;right:60px;height:40px;padding:0;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;z-index:3}' +
      '#glide-mp.big .info b{max-width:100%;font:800 16px/1.25 ' + F + '}#glide-mp.big .info span{max-width:100%;margin-top:2px;font:500 12.5px/1.25 ' + F + '}#glide-mp.big .chips{padding-top:14px}' +
      '#glide-mp .chips{position:relative;display:flex;align-items:center;gap:8px;padding:10px 24px 0;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}#glide-mp .chips::-webkit-scrollbar{display:none}#glide-mp .chips .chip{flex:none}' +
      // 앨범 옆으로 밀기 (멜론처럼 다음·이전 곡): 손가락을 따라감, 놓으면 넘김 또는 제자리
      '#glide-mp .art img{will-change:transform}' +
      '#glide-mp .chip{all:unset;display:flex;align-items:center;gap:6px;height:34px;padding:0 14px;border-radius:17px;border:1px solid rgba(255,255,255,.24);font:700 13px/1 ' + F + ';cursor:pointer;transition:transform .15s,background-color .15s}#glide-mp .chip:active{transform:scale(.95);background:rgba(255,255,255,.08)}' +
      '#glide-mp .chip i{width:17px;height:17px;background-color:#fff;-webkit-mask:url("' + gmIcon('heart') + '") center/17px 17px no-repeat}#glide-mp .chip.mx i{-webkit-mask-image:url("' + gmIcon('mix') + '")}#glide-mp .chip.lk.on i{background-color:#ff4d6d}' +
      '#glide-mp .chips .loc{margin:0}#glide-mp > .slt{position:relative;margin:10px 26px 0}' +
      '#glide-mp .lp{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:7px;padding:8px 28px;text-align:center;cursor:pointer;overflow:hidden}' +
      '#glide-mp .lp p{margin:0;max-width:100%;font:600 15px/1.35 ' + F + ';color:rgba(255,255,255,.38);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-mp .lp p.c{font:800 18px/1.35 ' + F + ';color:#fff;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}#glide-mp .lp p.c.dim{color:rgba(255,255,255,.6)}#glide-mp .lp.plain p{color:rgba(255,255,255,.6);font-weight:600;font-size:15px}' +
      '#glide-mp .lp p.o{display:none;opacity:.6}#glide-mp .lp.tall p.o{display:block}#glide-mp .lp.tall{gap:10px}' +
      '#glide-mp .lp.roll p{animation:lproll .4s cubic-bezier(.2,0,0,1)}@keyframes lproll{from{transform:translateY(12px);opacity:.25}}#glide-mp .lp.empty{visibility:hidden}' +
      '#glide-mp .nx{margin:4px 24px 0;padding:0;background:none;border-radius:0;display:flex;align-items:center;gap:8px}' +
      '#glide-mp .nx small{flex:none;padding:4px 7px;border-radius:5px;background:rgba(255,255,255,.12);font:700 11px/1 ' + F + ';color:rgba(255,255,255,.75)}#glide-mp .nx b{flex:1;min-width:0;margin:0;font:500 13px/1.3 ' + F + ';color:rgba(255,255,255,.75)}' +
      '#glide-mp .tools{position:relative;display:flex;justify-content:space-around;padding:16px 10px 4px}' +
      '#glide-mp .tl{all:unset;display:flex;flex-direction:column;align-items:center;gap:6px;min-width:66px;cursor:pointer;transition:transform .15s}#glide-mp .tl:active{transform:scale(.92)}#glide-mp .tl[hidden]{display:none}' +
      '#glide-mp .tl i{width:24px;height:24px;background-color:#fff;opacity:.85;-webkit-mask:center/24px 24px no-repeat}#glide-mp .tl span{font:500 11px/1 ' + F + ';color:rgba(255,255,255,.62)}#glide-mp .tl.on i{background-color:#DDF46A;opacity:1}#glide-mp .tl.on span{color:#DDF46A}' +
      '#glide-mp .tm{align-items:center}#glide-mp .tm .loc{display:flex;align-items:center;gap:4px;margin:0;padding:0;background:none;border-radius:0;color:rgba(221,244,106,.85);font:600 11px/1 ' + F + '}#glide-mp .tm .loc[hidden]{display:none}' +
      '#glide-mp .tm .loc i{width:12px;height:12px;background-color:currentColor;-webkit-mask:url("' + gmIcon('dl') + '") center/12px 12px no-repeat}' +
      '#glide-mp .tools{align-items:center;justify-content:space-between;gap:8px;padding:10px 18px calc(14px + env(safe-area-inset-bottom))}' +
      '#glide-mp .tools .tl{min-width:0;width:48px;height:48px;justify-content:center;border-radius:24px}#glide-mp .tools .tl:active{background:rgba(255,255,255,.08)}#glide-mp .tools .tl span{display:none}#glide-mp .tools .tl i{width:24px;height:24px;opacity:.8}' +
      '#glide-mp .tools .nx{flex:1;min-width:0;margin:0;display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer;transition:transform .15s}#glide-mp .tools .nx:active{transform:scale(.97)}' +
      '#glide-mp .tools .nx small{padding:0;background:none;font:500 11px/1 ' + F + ';color:rgba(255,255,255,.45)}#glide-mp .tools .nx b{max-width:100%;text-align:center;font:600 13px/1.2 ' + F + ';color:rgba(255,255,255,.85);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-mp .saver{display:none}' +
      '#glide-mp .pane{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;padding:14px 0 4px}' +
      '#glide-mp .pills{display:flex;gap:8px;padding:0 24px;overflow-x:auto;scrollbar-width:none;flex:none}#glide-mp .pills::-webkit-scrollbar{display:none}' +
      '#glide-mp .pills button{all:unset;flex:none;padding:8px 14px;border-radius:17px;background:rgba(255,255,255,.08);font:600 13px/1 ' + F + ';color:rgba(255,255,255,.7);cursor:pointer;transition:background-color .2s,color .2s,transform .15s}#glide-mp .pills button:active{transform:scale(.95)}' +
      '#glide-mp .pills button.on{background:#fff;color:#111}' +
      '#glide-mp .pc{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;margin-top:6px}#glide-mp .pc>[hidden]{display:none!important}' +
      '#glide-mp .pv{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:2px 0;animation:mpfade .25s both}' +
      '#glide-mp .prow{all:unset;display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;padding:7px 24px;cursor:pointer}#glide-mp .prow:active{background:rgba(255,255,255,.06)}' +
      '#glide-mp .prow img{flex:none;width:44px;height:44px;border-radius:6px;object-fit:cover;background:rgba(255,255,255,.08)}#glide-mp .prow div{min-width:0}' +
      '#glide-mp .prow b{display:block;font:600 14px/1.3 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#glide-mp .prow span{display:block;margin-top:2px;font:400 12px/1.3 ' + F + ';color:rgba(255,255,255,.55);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-mp .pempty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:10px 24px;text-align:center;animation:mpfade .25s both}' +
      '#glide-mp .pempty i{width:30px;height:30px;background-color:rgba(255,255,255,.28);-webkit-mask:center/30px 30px no-repeat}#glide-mp .pempty b{font:700 15px/1.3 ' + F + ';color:rgba(255,255,255,.78)}#glide-mp .pempty span{font:400 12px/1.4 ' + F + ';color:rgba(255,255,255,.45)}#glide-mp .pempty span:empty{display:none}' +
      '#glide-mp .pv .pxf{margin:6px 24px 10px}#glide-mp .pdesc{margin:0 24px;font:400 13px/1.55 ' + F + ';color:rgba(255,255,255,.7);white-space:pre-wrap;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}' +
      '#glide-mp .pmore{all:unset;margin:8px 24px 0;font:600 13px/1 ' + F + ';color:#DDF46A;cursor:pointer}' +
      '#glide-mp .sl.mn{padding-bottom:calc(10px + env(safe-area-inset-bottom))}#glide-mp .mh{display:flex;align-items:center;gap:12px;padding:2px 4px 14px}#glide-mp .mh img{width:56px;height:56px;border-radius:8px;object-fit:cover}#glide-mp .mh div{min-width:0}' +
      '#glide-mp .mh b{display:block;font:800 16px/1.3 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#glide-mp .mh span{display:block;margin-top:2px;font:500 13px/1.3 ' + F + ';color:rgba(255,255,255,.6)}' +
      '#glide-mp .mq{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:0 0 12px;border-bottom:1px solid rgba(255,255,255,.08)}' +
      '#glide-mp .sl .mq button{display:flex;flex-direction:column;align-items:center;gap:7px;padding:12px 0 10px;border-radius:14px;background:rgba(255,255,255,.06);font:600 12px/1 ' + F + ';color:rgba(255,255,255,.85)}' +
      '#glide-mp .mq i{width:22px;height:22px;background-color:#fff;-webkit-mask:center/22px 22px no-repeat}#glide-mp .mq button.on i{background-color:#ff4d6d}' +
      // ⋮ 메뉴 묶음 머리말 · 값 줄(설정처럼 오른쪽 값 ›) · 짧은 화면이면 창 안에서 굴림
      '#glide-mp .sl.mn{max-height:calc(100% - 24px);overflow-y:auto;overscroll-behavior:contain;box-sizing:border-box;scrollbar-width:none}#glide-mp .msec{margin:10px 8px 0;font:600 12px/1.3 ' + F + ';letter-spacing:.02em;color:rgba(255,255,255,.5)}' +
      '#glide-mp .sl .ml button.mv span{flex:1}#glide-mp .ml em{flex:none;display:flex;align-items:center;font:500 13px/1.2 ' + F + ';font-style:normal;color:rgba(255,255,255,.55)}#glide-mp .ml em::after{content:"";width:16px;height:16px;margin-left:4px;background-color:rgba(255,255,255,.35);-webkit-mask:url("' + gmIcon('back') + '") center/16px 16px no-repeat;transform:scaleX(-1)}' +
      '#glide-mp .ml{padding:6px 0 0}#glide-mp .sl .ml button{display:flex;align-items:center;gap:16px;padding:13px 8px;font:500 15px/1.2 ' + F + '}#glide-mp .ml i{flex:none;width:21px;height:21px;background-color:rgba(255,255,255,.75);-webkit-mask:center/21px 21px no-repeat}#glide-mp .ml span{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-mp .lyb.px{padding:4px 20px 40px;-webkit-mask-image:none}#glide-mp .pxf{display:flex;gap:8px;margin:4px 0 16px}#glide-mp .pxf div{flex:1;padding:12px;border-radius:12px;background:rgba(255,255,255,.07)}#glide-mp .pxf b{display:block;font:800 16px/1.2 ' + F + '}#glide-mp .pxf span{font:500 11px/1 ' + F + ';color:rgba(255,255,255,.55)}' +
      '#glide-mp .lyb .pxd{margin:0;white-space:pre-wrap;word-break:break-word;font:400 14px/1.6 ' + F + ';color:rgba(255,255,255,.78)}' +
      '#glide-mp .cm{display:flex;gap:12px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.06)}#glide-mp .cm img{flex:none;width:32px;height:32px;border-radius:16px;background:rgba(255,255,255,.1)}#glide-mp .cm div{min-width:0}' +
      '#glide-mp .cm small{display:block;font:500 12px/1.3 ' + F + ';color:rgba(255,255,255,.5)}#glide-mp .cm p{margin:4px 0 0;font:400 14px/1.5 ' + F + ';color:rgba(255,255,255,.88);white-space:pre-wrap;word-break:break-word;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden}#glide-mp .cm p.open{display:block}#glide-mp .cm span{display:block;margin-top:5px;font:500 12px/1 ' + F + ';color:rgba(255,255,255,.5)}' +
      '#glide-mp .chip.ad i{-webkit-mask-image:url("' + gmIcon('plus') + '")}#glide-mp .chip.cmc i{-webkit-mask-image:url("' + gmIcon('chat') + '")}' +
      '#glide-mp .cms{position:absolute;left:0;right:0;bottom:0;z-index:8;display:flex;flex-direction:column;border-radius:16px 16px 0 0;background:var(--mpc,#1a1a1f);box-shadow:0 -6px 24px rgba(0,0,0,.35);will-change:transform;overscroll-behavior:contain}' +
      '#glide-mp .cmhd{flex:none;touch-action:none}#glide-mp .cmg{width:36px;height:4px;margin:8px auto 4px;border-radius:2px;background:rgba(255,255,255,.28)}' +
      '#glide-mp .cmt{display:flex;align-items:center;gap:8px;padding:4px 8px 6px 18px}#glide-mp .cmt b{font:800 17px/1.3 ' + F + '}#glide-mp .cmt span{flex:1;font:500 14px/1.3 ' + F + ';color:rgba(255,255,255,.55)}' +
      '#glide-mp .cmx{all:unset;flex:none;width:40px;height:40px;display:flex;align-items:center;justify-content:center;border-radius:20px;cursor:pointer}#glide-mp .cmx:active{background:rgba(255,255,255,.1)}#glide-mp .cmx i{width:20px;height:20px;background-color:#fff;-webkit-mask:url("' + gmIcon('close') + '") center/20px 20px no-repeat}' +
      '#glide-mp .cmso{flex:none;display:flex;gap:8px;padding:2px 18px 10px;border-bottom:1px solid rgba(255,255,255,.07)}#glide-mp .cmso button{all:unset;padding:10px 14px;border-radius:8px;background:rgba(255,255,255,.1);font:600 13px/1 ' + F + ';color:rgba(255,255,255,.85);cursor:pointer}#glide-mp .cmso button[aria-pressed=true]{background:#DDF46A;color:#111}' +
      '#glide-mp .cmbd{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:4px 0 calc(16px + env(safe-area-inset-bottom))}' +
      '#glide-mp .cmr{display:flex;gap:12px;padding:10px 18px}#glide-mp .cmr img{flex:none;width:28px;height:28px;border-radius:14px;background:rgba(255,255,255,.1)}#glide-mp .cmr>div{flex:1;min-width:0}' +
      '#glide-mp .cmr small{display:block;font:500 12px/1.3 ' + F + ';color:rgba(255,255,255,.55);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-mp .cmr p{margin:3px 0 0;font:400 14px/1.45 ' + F + ';color:rgba(255,255,255,.92);white-space:pre-wrap;word-break:break-word;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}#glide-mp .cmr p.open{display:block}' +
      '#glide-mp .cmf{display:flex;align-items:center;gap:6px;margin-top:6px;font:500 12px/1 ' + F + ';color:rgba(255,255,255,.6)}#glide-mp .cmf i{width:15px;height:15px;background-color:rgba(255,255,255,.7);-webkit-mask:url("' + gmIcon('thumb') + '") center/15px 15px no-repeat}#glide-mp .cmf em{margin-left:14px;font-style:normal;color:#9cc4ff}' +
      '#glide-mp .cmrb{all:unset;display:flex;align-items:center;gap:6px;margin:0 18px 2px 58px;padding:8px 0;font:600 13px/1 ' + F + ';color:#DDF46A;cursor:pointer;-webkit-tap-highlight-color:transparent}#glide-mp .cmrb:active{opacity:.6}#glide-mp .cmrb i{width:8px;height:8px;border:solid currentColor;border-width:0 1.8px 1.8px 0;transform:translateY(-2px) rotate(45deg);transition:transform .2s}#glide-mp .cmrb.open i{transform:translateY(2px) rotate(-135deg)}' +
      '#glide-mp .cmrp{margin-left:40px}#glide-mp .cmrp .cmr{padding:8px 18px}#glide-mp .cmrp .cmr img{width:22px;height:22px;border-radius:11px}#glide-mp .cmrp[hidden]{display:none}#glide-mp .cmrp .cmrb{margin-left:18px}#glide-mp .cmrl{margin:0 18px 0 58px;padding:6px 0;font:400 12px/1 ' + F + ';color:rgba(255,255,255,.45)}' +
      '#glide-mp .cmn{padding:40px 0;text-align:center;font:500 14px/1.5 ' + F + ';color:rgba(255,255,255,.55)}' +
      '#glide-mp .sl .plnew{color:#DDF46A}#glide-mp .sl .plrow{display:flex;align-items:center;gap:12px;padding:8px 10px}#glide-mp .sl .plrow span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#glide-mp .sl .plrow small{font:500 12px/1 ' + F + ';color:rgba(255,255,255,.5)}' +
      '#glide-mp .sl .plrow .pl-cv{position:relative;flex:none;width:40px;height:40px;border-radius:8px;overflow:hidden;background:rgba(255,255,255,.1);display:grid}#glide-mp .sl .plrow .pl-cv.q{grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr}#glide-mp .sl .plrow .pl-cv img{width:100%;height:100%;object-fit:cover;display:block}#glide-mp .sl .plrow .pl-cv i{display:none}' +
      '#glide-mp .sl .plform{display:flex;gap:8px;padding:6px 0}#glide-mp .sl .plform input{all:unset;flex:1;min-width:0;height:44px;padding:0 14px;border-radius:12px;background:rgba(255,255,255,.1);font:500 15px/1 ' + F + ';color:#fff}' +
      '#glide-mp .sl .plform .plok{flex:none;width:auto;padding:0 16px;height:44px;border-radius:12px;background:#DDF46A;color:#111;font:700 14px/44px ' + F + ';text-align:center}' +
      '#glide-mp .sl.eq{padding-bottom:calc(22px + env(safe-area-inset-bottom))}' +
      '#glide-mp .eqh{display:flex;align-items:center;justify-content:space-between;padding:0 0 4px}' +
      '#glide-mp .sl .eqsw{all:unset;flex:none;position:relative;width:44px;height:26px;border-radius:13px;background:rgba(255,255,255,.22);transition:background .18s;cursor:pointer}' +
      '#glide-mp .sl .eqsw::after{content:"";position:absolute;left:3px;top:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .18s cubic-bezier(.2,0,0,1)}' +
      '#glide-mp .sl .eqsw[aria-checked=true]{background:#DDF46A}#glide-mp .sl .eqsw[aria-checked=true]::after{transform:translateX(18px);background:#111}' +
      '#glide-mp .eqp{display:flex;gap:6px;margin:10px -16px 4px;padding:0 16px;overflow-x:auto;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,transparent,#000 12px,#000 calc(100% - 24px),transparent)}#glide-mp .eqp::-webkit-scrollbar{display:none}' +
      '#glide-mp .sl .eqp button{all:unset;flex:none;width:auto;padding:8px 13px;border-radius:17px;background:rgba(255,255,255,.08);font:600 13px/1 ' + F + ';white-space:nowrap;cursor:pointer}' +
      '#glide-mp .sl .eqp button[aria-pressed=true]{background:#DDF46A;color:#111}#glide-mp .sl .eqp button[aria-disabled=true]{opacity:.45}#glide-mp .sl .eqp button[aria-disabled=true][aria-pressed=true]{opacity:1}' +
      '#glide-mp .eqlb{margin:14px 2px 8px;font:700 12px/1 ' + F + ';color:rgba(255,255,255,.55)}' +
      '#glide-mp .eqm{display:flex;gap:8px;margin:0 -16px;padding:0 16px 2px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,transparent,#000 12px,#000 calc(100% - 24px),transparent)}#glide-mp .eqm::-webkit-scrollbar{display:none}' +
      '#glide-mp .sl .eqm button{all:unset;flex:none;box-sizing:border-box;width:136px;min-height:68px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.07);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background-color .2s,transform .15s}#glide-mp .sl .eqm button:active{transform:scale(.97)}' +
      '#glide-mp .eqm b{display:block;font:700 14px/1.25 ' + F + '}#glide-mp .eqm span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-top:4px;white-space:normal;font:500 11.5px/1.35 ' + F + ';color:rgba(255,255,255,.55)}' +
      '#glide-mp .sl .eqm button[aria-pressed=true]{background:#DDF46A;color:#111}#glide-mp .sl .eqm button[aria-pressed=true] span{color:rgba(0,0,0,.62)}#glide-mp .sl.eq.off .eqm{opacity:.6}' +
      '#glide-mp .eqb{display:flex;justify-content:space-between;gap:4px;padding:12px 2px 0;height:200px}' +
      '#glide-mp .eqc{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:2px;touch-action:none;cursor:pointer;outline:none}' +
      '#glide-mp .eqc em{font:700 12px/1 ' + F + ';font-style:normal;color:rgba(255,255,255,.85);font-variant-numeric:tabular-nums}' +
      '#glide-mp .eqc span{font:500 11px/1 ' + F + ';color:rgba(255,255,255,.5)}' +
      '#glide-mp .eqt{position:relative;flex:1;width:6px;margin:12px 0;border-radius:3px;background:rgba(255,255,255,.14)}' +
      '#glide-mp .eqt::before{content:"";position:absolute;left:-5px;right:-5px;top:50%;height:1px;background:rgba(255,255,255,.25)}' +
      '#glide-mp .eqt b{position:absolute;left:0;right:0;border-radius:3px;background:#DDF46A}' +
      '#glide-mp .eqt i{position:absolute;left:50%;width:20px;height:20px;margin:0 0 -10px -10px;border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.4);transition:transform .12s}' +
      '#glide-mp .eqc.dn .eqt i{transform:scale(1.2)}' +
      '#glide-mp .sl.eq.off .eqb{opacity:.4}#glide-mp .sl.eq.off .eqt b{background:rgba(255,255,255,.5)}' +
      '@media (max-height:600px){#glide-mp .eqb{height:150px}}' +
      '#glide-mp .sl .slinfo{margin:12px 6px 0;font:400 11px/1.4 ' + F + ';color:rgba(255,255,255,.4)}' +
      '#glide-mp .saver{position:relative;margin:6px 24px 12px;text-align:center;font:400 11px/1.4 ' + F + ';color:rgba(255,255,255,.45)}' +
      // ---- 턴테이블 배치 (2026-11-30 사용자가 시안 F 고름, 2026-12-13 순서 바꿈): 위 줄 · 원판(진행 링) · 가사 칸 · 담기|제목|좋아요 · 시간·막대 · 조작 · 아래 막대 ----
      // 위 줄 (2026-12-13 사용자 '상용 앱처럼'): ∨ · 가운데 작은 머리말(어디서 재생 중) + 목록 이름 · ⋮ — 양쪽 44 로 대칭
      '#glide-mp .hd{position:relative;flex:none;display:flex;align-items:center;gap:4px;padding:6px 6px 0;z-index:3}' +
      '#glide-mp .hd .ib{width:44px;height:44px;border-radius:22px;background:none;transition:background-color .25s cubic-bezier(.2,0,0,1)}#glide-mp .hd .ib:active{background:rgba(255,255,255,.1);transition:none}' +
      '#glide-mp .hdt{flex:1;min-width:0;text-align:center;cursor:pointer}#glide-mp .hdt small{display:flex;align-items:center;justify-content:center;gap:6px;font:600 10.5px/1.3 ' + F + ';letter-spacing:.03em;color:rgba(255,255,255,.55)}#glide-mp .hdt small>span:last-child{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-mp .hdt b{display:block;margin-top:2px;font:700 14px/1.35 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-mp .hdt .loc{flex:none;display:inline-flex;align-items:center;gap:3px;margin:0;padding:0;border-radius:0;background:none;color:#DDF46A;font:700 10.5px/1.3 ' + F + ';letter-spacing:0}#glide-mp .hdt .loc[hidden]{display:none}#glide-mp .hdt .loc i{width:11px;height:11px;background-color:currentColor;-webkit-mask:url("' + gmIcon('dl') + '") center/11px 11px no-repeat}' +
      '#glide-mp .art.tt{flex:none;min-height:0;height:auto;align-items:center;justify-content:center;overflow:hidden}' +
      '#glide-mp .disc{position:relative;flex:none;width:240px;height:240px;will-change:transform}#glide-mp .disc::before{content:"";position:absolute;inset:6.5%;border-radius:50%;box-shadow:0 14px 40px rgba(0,0,0,.6)}' +
      '#glide-mp .ring{position:absolute;inset:0;border-radius:50%;background:conic-gradient(#DDF46A calc(var(--p,0) * 1turn),rgba(255,255,255,.14) 0);-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4.5px));mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4.5px))}' +
      '#glide-mp .vin{position:absolute;inset:6.5%;border-radius:50%;background:repeating-radial-gradient(circle,#17171a 0 2px,#212125 2px 4px);animation:mpspin 28s linear infinite;animation-play-state:paused}' +
      '#glide-mp .vin.on{animation-play-state:running}@keyframes mpspin{to{transform:rotate(1turn)}}@media (prefers-reduced-motion:reduce){#glide-mp .vin{animation:none}}' +
      '#glide-mp .art .vin img{position:absolute;left:17%;top:17%;width:66%!important;height:66%!important;max-width:none;aspect-ratio:auto!important;object-fit:cover;border-radius:50%;box-shadow:none;background:#2a2a30}' +
      '#glide-mp .vin .hole{position:absolute;left:47.5%;top:47.5%;width:5%;height:5%;border-radius:50%;background:#0b0b10}' +
      '#glide-mp .pg{position:relative;flex:none;display:flex;align-items:center;gap:10px;margin:2px 20px 0}' +
      '#glide-mp .pg>span{flex:none;min-width:34px;font:500 11.5px/1 ' + F + ';color:rgba(255,255,255,.6);font-variant-numeric:tabular-nums}#glide-mp .pg>span:last-child{text-align:right}#glide-mp .pg .bar{flex:1;margin:0;height:28px}' +
      '#glide-mp .trow{position:relative;flex:none;display:flex;align-items:center;padding:2px 8px 0}#glide-mp .ti{flex:1;min-width:0;text-align:center}#glide-mp.abon .ti{visibility:hidden}' +
      '#glide-mp .ti b{display:block;font:800 20px/1.3 ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#glide-mp .ti span{display:block;margin-top:2px;font:500 14px/1.3 ' + F + ';color:rgba(255,255,255,.65);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}#glide-mp .ti .slt{margin-top:4px}' +
      '#glide-mp .tb1{all:unset;position:relative;flex:none;width:48px;height:48px;border-radius:24px;display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .15s}#glide-mp .tb1:active{background:rgba(255,255,255,.1);transform:scale(.92)}' +
      '#glide-mp .tb1 i{width:24px;height:24px;background-color:#fff;-webkit-mask:url("' + gmIcon('heart') + '") center/24px 24px no-repeat}#glide-mp .tb1 span{display:none}#glide-mp .tb1.lk.on i{background-color:#DDF46A}' +
      // 가사 칸 (2026-12-13 사용자 "진행 막대·제목·가사를 위로, 공간 활용" → 같은 날 가사를 원판 바로 아래로): 원판과 제목 줄 사이 남는 키 전부. 시간 가사는 지금 줄을 30% 자리에 두고 굴림, 가사가 없으면 다음 곡
      '#glide-mp .lyr{position:relative;flex:1 1 0;min-height:0;margin:2px 22px 8px;overflow:hidden;cursor:pointer;-webkit-mask-image:linear-gradient(#000 calc(100% - 28px),transparent);mask-image:linear-gradient(#000 calc(100% - 28px),transparent)}' +
      '#glide-mp .lyr.sync{-webkit-mask-image:linear-gradient(transparent,#000 22%,#000 calc(100% - 28px),transparent);mask-image:linear-gradient(transparent,#000 22%,#000 calc(100% - 28px),transparent)}' +
      '#glide-mp .lyr>div{transition:transform .5s cubic-bezier(.2,0,0,1);will-change:transform}@media (prefers-reduced-motion:reduce){#glide-mp .lyr>div{transition:none}}' +
      '#glide-mp .lyr p{margin:0;padding:3px 0;text-align:center;font:700 16px/1.45 ' + F + ';color:rgba(255,255,255,.34);transition:color .35s}#glide-mp .lyr p.on{color:#fff}#glide-mp .lyr.plain p{font-weight:600;color:rgba(255,255,255,.62)}' +
      '#glide-mp .lyr.nq small{display:block;margin:2px 0 6px;text-align:center;font:600 11px/1.3 ' + F + ';letter-spacing:.04em;color:rgba(255,255,255,.45)}' +
      '#glide-mp .lyr.nq p{display:flex;justify-content:center;gap:8px;white-space:nowrap;font:600 14.5px/1.45 ' + F + ';color:rgba(255,255,255,.75)}#glide-mp .lyr.nq p b{min-width:0;overflow:hidden;text-overflow:ellipsis;font-weight:600}#glide-mp .lyr.nq p span{flex:none;max-width:40%;overflow:hidden;text-overflow:ellipsis;font-weight:500;color:rgba(255,255,255,.45)}' +
      // 조작 줄 (2026-12-13 사용자: 재생은 작게·이전/다음은 크게·둥근 아이콘): 이퀄라이저 48 · 이전 60(아이콘 36) · 재생 64 · 다음 60 · 재생 방식 48. 켜짐 = 시트론 + 아래 점
      '#glide-mp.tt .ctls{padding:4px 14px 0}#glide-mp.tt .ctl{position:relative;transition:background-color .25s cubic-bezier(.2,0,0,1),transform .2s cubic-bezier(.2,0,0,1)}' +
      '#glide-mp.tt .ctl.sk{width:60px;height:60px;border-radius:30px}#glide-mp.tt .ctl.sk i{width:36px;height:36px;-webkit-mask-size:36px 36px}' +
      '#glide-mp.tt .ctl.big{width:64px;height:64px;border-radius:32px;background:#DDF46A}#glide-mp.tt .ctl.big i{width:28px;height:28px;-webkit-mask-size:28px 28px;background-color:#141414}#glide-mp.tt .ctl.big:active{transform:scale(.94);transition:none}' +
      '#glide-mp.tt .ctl.sm{width:48px;height:48px;border-radius:24px}#glide-mp.tt .ctl.sm i{width:24px;height:24px;-webkit-mask-size:24px 24px;opacity:.72}#glide-mp.tt .ctl.sm.on i{opacity:1;background-color:#DDF46A}' +
      '#glide-mp.tt .ctl.sm::after{content:"";position:absolute;left:50%;bottom:4px;width:4px;height:4px;margin-left:-2px;border-radius:2px;background:#DDF46A;opacity:0;transition:opacity .2s}#glide-mp.tt .ctl.sm.on::after{opacity:1}' +
      '#glide-mp.tt .ctl.sm:active,#glide-mp.tt .ctl.sk:active{background:rgba(255,255,255,.1);transition:none}' +
      // 아래 막대 = 아이콘만 (2026-12-13 사용자: 댓글 등이 눈에 확 띄지 않게) · 상자 없이 고르게
      '#glide-mp .bb{position:relative;flex:none;display:flex;justify-content:space-between;margin:6px 18px calc(10px + env(safe-area-inset-bottom));padding:0;border-radius:0;background:none}' +
      '#glide-mp .bb .tl{flex:none;min-width:0;width:48px;height:48px;justify-content:center;border-radius:24px;transition:background-color .25s cubic-bezier(.2,0,0,1)}#glide-mp .bb .tl:active{background:rgba(255,255,255,.1);transform:none;transition:none}' +
      '#glide-mp .bb .tl i{width:22px;height:22px;-webkit-mask-size:22px 22px;opacity:.72}#glide-mp .bb .tl span{display:none}#glide-mp .bb .tl.on i{opacity:1}' +
      // 키가 낮은 화면(가로 등): 가사 줄을 빼고 아래 막대는 아이콘만
      '@media (max-height:560px){#glide-mp .lyr{display:none}#glide-mp .art.tt{flex:1 1 0}#glide-mp .bb{margin-top:4px}#glide-mp .bb .tl{height:44px}#glide-mp .bb .tl span{display:none}}' +
      // 넓은 화면(펼친 폴드 세로 805·가로 967): 제목·막대·조작·아래 줄을 원판 아래 가운데 560px 로 모음 (2026-12-18 폴드5 펼침: + 와 ♡ 가 화면 양 끝에 떨어져 있었음)
      '@media (min-width:700px){#glide-mp .trow,#glide-mp .pg,#glide-mp .ctls,#glide-mp .bb,#glide-mp .lyr{align-self:center;width:calc(100% - 40px);max-width:560px;margin-left:auto;margin-right:auto;box-sizing:border-box}' +
      // 음악 아래 창(다음 곡·댓글·타이머·메뉴)도 가운데 640px (양 끝까지 퍼져 있었음. 움직임은 transform 이라 left·right 로만)
      '#glide-qsheet.m,#glide-mp .cms,#glide-mp .sl{left:max(0px,calc(50% - 320px));right:max(0px,calc(50% - 320px))}}';
    (document.head || document.documentElement).appendChild(st);
  }
  function mpCtl(cls, icon, label, fn) {
    var b = G.el('button', { type: 'button', 'class': 'ctl ' + cls, 'aria-label': label, 'data-glide': 'music' }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon(icon) + '")' })]);
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); }, true);
    return b;
  }
  // 다음 곡 목록 (아래 막대·위 줄 가운데): 다음 곡이 없으면 대기열 창이 안 열려서 아무 반응이 없었음 → 알려 줌
  function mpQueueOpen() {
    try { if (!QU.items.length && !QU.music) QU.music = true; quSheet(); } catch (x) { /* ignore */ }
  }
  function mpBuild() {
    if (MP.el && MP.el.isConnected) return;
    mpCss();
    var down = G.el('button', { type: 'button', 'class': 'ib', 'aria-label': '작게' }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon('down') + '")' })]);
    down.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); G.send('minimize', {}); }, true);
    var more = G.el('button', { type: 'button', 'class': 'ib', 'aria-label': '곡 메뉴' }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon('more') + '")' })]);
    more.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); mpMenu(); }, true);
    // 아래 도구 줄 (멜론의 EQ·출력·재생목록 줄 자리): 수면 타이머 · 가사 · 재생목록 · 영상
    var tool = function (icon, label, fn) {
      var b = G.el('button', { type: 'button', 'class': 'tl', 'data-glide': 'music', 'aria-label': label }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon(icon) + '")' }), G.el('span', { text: label })]);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); }, true);
      return b;
    };
    // 아래 막대 (2026-11-30 시안 F '턴테이블'): 다음 곡 · 가사 · 댓글 · 타이머 · 공유. 2026-12-13 사용자 "눈에 확 띄지 말고 로고만" → 아이콘만(글자는 aria-label)
    MP.qb = tool('list', '다음 곡', mpQueueOpen);
    MP.lyb = tool('lyric', '가사', lyOpen);
    MP.cmb = tool('chat', '댓글', mpComments); MP.cmT = MP.cmb.lastChild;
    MP.moon = tool('moon', '타이머', mpSleepSheet);
    MP.shb = tool('share', '공유', function () { var v = mpVid(); if (!v) return; var info = mpInfo(v); gmShareSong(v, info.title, info.artist); });
    var vbtn = MP.vbtn = tool('video', '영상', function () { MP.showVideo = true; mpTick(); gmToastPlayer('영상 보기 (데이터 절약 화질) · ♪ 버튼으로 돌아와요'); });
    // 위 줄 = 상용 음악 앱처럼 ∨ · 어디서 재생 중인지(작은 머리말 + 목록 이름) · ⋮ (2026-12-13 사용자 "맨 위 제목 부분도 상용 앱처럼"). 공유는 아래 막대로
    MP.local = G.el('span', { 'class': 'loc', hidden: '' }, [G.el('i'), '저장됨']);
    MP.eb = G.el('span', { text: '지금 재생 중' });
    MP.pos = G.el('b');
    var hdt = G.el('div', { 'class': 'hdt', 'data-glide': 'music' }, [G.el('small', {}, [MP.local, MP.eb]), MP.pos]);
    hdt.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); mpQueueOpen(); }, true);
    var head = G.el('div', { 'class': 'hd', 'data-glide': 'music' }, [down, hdt, more]);
    // 원판: 바깥 링 = 진행(--p), 레코드판(재생 중에 천천히 돎) 가운데 동그란 앨범. 앱에 알리는 '플레이어 칸'은 돌지 않는 원판 칸(MP.disc)
    MP.img = G.el('img', { alt: '' });
    MP.vin = G.el('div', { 'class': 'vin' }, [MP.img, G.el('div', { 'class': 'hole' })]);
    MP.disc = G.el('div', { 'class': 'disc' }, [G.el('div', { 'class': 'ring' }), MP.vin]);
    MP.bg = G.el('div', { 'class': 'bg' });
    MP.art = G.el('div', { 'class': 'art tt' }, [MP.disc]);
    // 앨범을 옆으로 밀면 다음·이전 곡 (멜론 6.28 실기, 2026-11-25). 세로 밀기는 앱(작게·끌어 내리기) 몫이라 가로가 분명할 때만 가져감.
    // 곡 넘기기는 아래 ⏮·⏭ 버튼을 그대로 누름 (대기열·반복·저장된 곡 처리를 같은 길로)
    (function () {
      var sw = null;
      var img = function () { return MP.disc; }; // 도는 레코드판이 아니라 원판 칸을 옮김 (회전과 겹치지 않게)
      var reset = function (anim) { var im = img(); im.style.transition = anim ? 'transform .22s cubic-bezier(.2,0,0,1), opacity .22s' : 'none'; im.style.transform = ''; im.style.opacity = ''; };
      MP.art.addEventListener('touchstart', function (e) { if (e.touches.length !== 1 || !document.documentElement.hasAttribute('data-glide-music') || (e.target.closest && e.target.closest('button'))) { sw = null; return; } var t = e.touches[0]; sw = { x: t.clientX, y: t.clientY, t: Date.now(), on: false, s: [] }; }, { passive: true });
      MP.art.addEventListener('touchmove', function (e) {
        if (!sw) return; var t = e.touches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y;
        if (!sw.on) { if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return; if (Math.abs(dx) < Math.abs(dy) * 1.3) { sw = null; return; } sw.on = true; }
        if (e.cancelable) e.preventDefault(); e.stopPropagation();
        sw.s.push({ t: Date.now(), x: t.clientX }); if (sw.s.length > 5) sw.s.shift();
        var im = img(); im.style.transition = 'none'; im.style.transform = 'translateX(' + dx + 'px)'; im.style.opacity = String(Math.max(.35, 1 - Math.abs(dx) / (innerWidth * 1.2)));
      }, { passive: false });
      var end = function (e) {
        var w = sw; sw = null; if (!w || !w.on) return; e.stopPropagation();
        var t = e.changedTouches && e.changedTouches[0], dx = t ? t.clientX - w.x : 0, a = w.s[0], b = w.s[w.s.length - 1], v = a && b && b.t > a.t ? (b.x - a.x) / (b.t - a.t) : 0;
        var go = Math.abs(dx) > innerWidth * 0.28 || (Math.abs(v) > 0.5 && Math.abs(dx) > 40);
        if (!go || e.type === 'touchcancel') { reset(true); return; }
        var dir = dx < 0 ? 1 : -1, im = img();
        im.style.transition = 'transform .18s cubic-bezier(.4,0,1,1), opacity .18s'; im.style.transform = 'translateX(' + (-dir * innerWidth) + 'px)'; im.style.opacity = '0';
        G.setTimeout.call(W, function () {
          var btn = MP.el && MP.el.querySelector('.ctls [aria-label="' + (dir > 0 ? '다음 곡' : '이전 곡') + '"]'); if (btn) btn.click();
          im.style.transition = 'none'; im.style.transform = 'translateX(' + (dir * innerWidth * 0.35) + 'px)';
          G.setTimeout.call(W, function () { reset(true); }, 30);
        }, 170);
        log('info', '음악: 앨범 밀기 → ' + (dir > 0 ? '다음 곡' : '이전 곡'));
      };
      MP.art.addEventListener('touchend', end, { passive: true }); MP.art.addEventListener('touchcancel', end, { passive: true });
    })();
    MP.title = G.el('b'); MP.artist = G.el('span'); MP.slt = G.el('small', { 'class': 'slt' });
    MP.artist.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var a = MP.artist.textContent; if (a) { G.send('musicArtist', { name: a }); G.send('minimize', {}); } }, true);
    // 곡 이름 줄: 왼쪽 담기 · 가운데 제목·가수 · 오른쪽 좋아요 (엄지가 바로 닿는 자리). 믹스·곡 정보·가수·뮤직비디오·구간 반복은 ⋮ 메뉴
    MP.like = G.el('button', { type: 'button', 'class': 'tb1 lk', 'aria-label': '좋아요' }, [G.el('i'), G.el('span', { text: '좋아요' })]);
    MP.like.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); mpLike(); }, true);
    MP.addb = G.el('button', { type: 'button', 'class': 'tb1 ad', 'aria-label': '플레이리스트에 담기' }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon('plus') + '")' })]);
    MP.addb.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); mpPlPick(); }, true);
    // 가사 칸(lyrDraw): 남는 키에 여러 줄, 누르면 전체 가사(다음 곡을 보여 줄 때는 대기열). MP.lp 는 예전 미리보기 계산(화면에 안 붙임)
    MP.lp = G.el('div', { 'class': 'lp', 'data-glide': 'music' }, [G.el('p', { 'class': 'o' }), G.el('p'), G.el('p', { 'class': 'c' }), G.el('p'), G.el('p', { 'class': 'o' })]);
    MP.lyrIn = G.el('div');
    MP.lyr = G.el('div', { 'class': 'lyr', 'data-glide': 'music' }, [MP.lyrIn]);
    MP.lyr.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (MP.lyr.classList.contains('nq')) mpQueueOpen(); else lyOpen(); }, true);
    MP.fi = G.el('div', { 'class': 'fi' }); MP.kn = G.el('div', { 'class': 'kn' });
    MP.bar = G.el('div', { 'class': 'bar', 'data-glide': 'music' }, [G.el('div', { 'class': 'tr' }), MP.fi, MP.kn]);
    MP.t1 = G.el('span'); MP.t2 = G.el('span');
    // 조작 줄 (2026-12-13 사용자: 재생 버튼은 작게·이전/다음은 크게, 셔플·반복은 한 자리에서 눌러 바꾸고, 셔플 자리엔 이퀄라이저)
    MP.eqb = mpCtl('sm', 'eq', '이퀄라이저', mpEqSheet);
    MP.play = mpCtl('big', 'pause', '재생/일시정지', function () { var v = mpVideo(); if (v) { if (v.paused) v.play(); else v.pause(); } });
    MP.mode = mpCtl('sm', 'repeat', '재생 방식', mpModeNext);
    MP.el = G.el('div', { id: 'glide-mp', 'class': 'big tt', 'data-glide': 'music', hidden: '' }, [
      MP.bg, head, MP.art,
      // 원판 → 가사 → 제목 줄 → 진행 막대 → 조작 (2026-12-13 사용자: 제목·진행 막대를 가사와 위아래로 바꿈 — 담기·좋아요가 엄지 가까이, 제목·막대·버튼이 한 덩어리)
      MP.lyr,
      G.el('div', { 'class': 'trow' }, [MP.addb, G.el('div', { 'class': 'ti' }, [MP.title, MP.artist, MP.slt]), MP.like]),
      G.el('div', { 'class': 'pg' }, [MP.t1, MP.bar, MP.t2]),
      G.el('div', { 'class': 'ctls' }, [MP.eqb, mpCtl('sk', 'prev', '이전 곡', mpPrev), MP.play, mpCtl('sk', 'next', '다음 곡', mpNext), MP.mode]),
      G.el('div', { 'class': 'bb', 'data-glide': 'music' }, [MP.qb, MP.lyb, MP.cmb, MP.moon, MP.shb])
    ]);
    // 진행 막대 끌기
    var seekAt = function (x) { var r = MP.bar.getBoundingClientRect(), v = mpVideo(); if (!v || !isFinite(v.duration)) return; var f = Math.max(0, Math.min(1, (x - r.left) / r.width)); MP.seekTo = f * v.duration; mpDraw(MP.seekTo, v.duration); };
    MP.bar.addEventListener('touchstart', function (e) { e.stopPropagation(); MP.drag = true; seekAt(e.touches[0].clientX); }, { capture: true, passive: true });
    MP.bar.addEventListener('touchmove', function (e) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); seekAt(e.touches[0].clientX); }, { capture: true, passive: false });
    MP.bar.addEventListener('touchcancel', function () { MP.drag = false; MP.seekTo = null; }, { capture: true, passive: true });
    MP.bar.addEventListener('touchend', function (e) { e.stopPropagation(); MP.drag = false; var v = mpVideo(); if (v && MP.seekTo != null) { MPG.until = 0; MPG.t = MP.seekTo; v.currentTime = MP.seekTo; } MP.seekTo = null; }, { capture: true, passive: true });
    // 재생 화면 위 터치가 유튜브 조작부·손동작(두 번 탭·길게 누르기)으로 가지 않게
    ['click', 'dblclick', 'pointerdown', 'pointerup'].forEach(function (t) { MP.el.addEventListener(t, function (e) { e.stopPropagation(); }, false); });
    document.body.appendChild(MP.el);
  }
  // ---- 좋아요 (유튜브 좋아요 · 수): 로그인된 계정으로 직접 받고 누름. 저장된 곡 재생 중에는 영상 화면 정보 칸(좋아요 버튼)이 그려지지 않아(폰 확인) 버튼을 대신 누를 수 없음 ----
  function gmYtAuth(ep, body) {
    var c = W.ytcfg;
    if (!c || !c.get || !c.get('LOGGED_IN')) return Promise.resolve(null);
    return gmAuthHeader().then(function (auth) {
      if (!auth) return null;
      return fetch('/youtubei/v1/' + ep + '?prettyPrint=false', {
        method: 'POST', credentials: 'include', glideOwn: 1,
        headers: { 'content-type': 'application/json', authorization: auth, 'x-origin': location.origin, 'x-goog-authuser': '0',
          'x-youtube-client-name': String(c.get('INNERTUBE_CONTEXT_CLIENT_NAME') || 2), 'x-youtube-client-version': String(c.get('INNERTUBE_CLIENT_VERSION') || '') },
        body: JSON.stringify(Object.assign({ context: c.get('INNERTUBE_CONTEXT') }, body))
      }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    });
  }
  function mpLikeLoad(vid) {
    if (MP.likeVid === vid) return;
    MP.likeVid = vid; MP.likeInfo = null;
    // (2026-11-27) 예전엔 곡마다 로그인한 채 next 를 불러 '이 계정이 이 영상을 봄'으로 읽힐 수 있었음 → 수는 로그인 없이(yti, credentials omit),
    // 눌렀는지는 좋아요한 곡 목록(gmLikedIds)에서. 목록이 없거나 6시간 지났으면 내 좋아요 재생목록을 한 번 다시 받음
    var known = gmLikedGet();
    var kp = known && Date.now() - known.t < 6 * 3600e3 ? Promise.resolve(known) : gmLiked().then(function () { return gmLikedGet(); }, function () { return known; });
    Promise.all([yti('next', { videoId: vid }).catch(function () { return null; }), kp]).then(function (rs) {
      var j = rs[0], ko = rs[1];
      if (!j || MP.likeVid !== vid) return;
      var lb = null;
      (function walk(o, d) { if (lb || !o || typeof o !== 'object' || d > 26) return; if (o.likeButtonViewModel && o.likeButtonViewModel.likeButtonViewModel) { lb = o.likeButtonViewModel.likeButtonViewModel; return; } for (var k in o) walk(o[k], d + 1); })(j, 0);
      if (!lb) return;
      var t = lb.toggleButtonViewModel && lb.toggleButtonViewModel.toggleButtonViewModel;
      var bvm = function (x) { return x && x.buttonViewModel && x.buttonViewModel.title; };
      var st = lb.likeStatusEntity && lb.likeStatusEntity.likeStatus;
      MP.likeInfo = { liked: st === 'LIKE' || !!(ko && ko.ids.indexOf(vid) >= 0), count: bvm(t && t.defaultButtonViewModel) || '', countOn: bvm(t && t.toggledButtonViewModel) || '' };
      mpLikeDraw();
    }).catch(function () {});
  }
  // 알림·잠금화면(미디어 세션)에 보낼 음악 정보: 앱이 ±10초 대신 반복·좋아요 버튼을 보여 줌
  function mpMediaMeta(vid) {
    if (!MP.on || !vid) return null;
    var info = mpInfo(vid), li = MP.likeVid === vid ? MP.likeInfo : null;
    return { title: info.title || '', artist: String(info.artist || '').replace(/\s*-\s*Topic$/i, ''), music: { repeat: mpRepeatMode(), liked: !!(li && li.liked) } };
  }
  function mpMediaPoke() { try { if (LM.el) lmReport(); else if (G.mediaRefresh) G.mediaRefresh(); } catch (e) { /* ignore */ } }
  if (G.setMediaMeta && role() === 'player') {
    G.setMediaMeta(mpMediaMeta);
    G.onCommand('musicRepeat', function () { if (MP.on) mpRepeat(); });
    G.onCommand('musicLike', function () { if (MP.on) mpLike(); });
    // 이어폰·알림·잠금화면의 이전/다음: 음악이면 재생 화면의 ⏮·⏭ 와 똑같이 (스트리밍 중에도 — 예전에는 유튜브의 이전 영상·추천 영상으로 갔음)
    var MKY = { want: false, at: 0, gen: 0 };
    if (G.setMediaKeys) G.setMediaKeys(function (cmd) {
      if (!MP.on || !onWatch()) return false;
      if (cmd === 'seek' || cmd === 'seekBy') { MPG.until = 0; return false; } // 잠금화면·알림 이동은 코어가 하고, 되돌리기만 끔
      if (cmd === 'toggle' || cmd === 'play' || cmd === 'pause') {
        // 실제로 재생 중인지 보고 바꿈 (앱이 알던 상태가 잠깐 어긋나 있어도 먹게). 유튜브 플레이어 함수로 (영상 요소만 건드리면 유튜브 상태와 어긋날 수 있음)
        var p = mainPlayer(), v = mpVideo();
        // 유튜브 플레이어는 playVideo 뒤 실제로 움직이기까지 시간이 걸려, 그 사이 다시 누르면 아직 멈춤으로 보고 또 '재생'을 보냈음 → 1.2초 안의 누름은 방금 보낸 뜻을 기준으로
        var recent = MKY.at && Date.now() - MKY.at < 1200;
        var playing = recent ? MKY.want : (v ? !v.paused && !v.ended : false);
        var want = cmd === 'toggle' ? !playing : cmd === 'play';
        MKY.want = want; MKY.at = Date.now(); var gen = ++MKY.gen;
        if (want) {
          var api = false; try { if (p && typeof p.playVideo === 'function') { p.playVideo(); api = true; } } catch (e) { /* ignore */ }
          var kick = function () { if (MKY.gen !== gen) return; /* 그 사이 멈춤을 눌렀으면 다시 틀지 않음 */ if (v && v.paused && !v.ended) { var r = v.play(); if (r && r.catch) r.catch(function () {}); } };
          if (!api) kick(); else G.setTimeout.call(W, kick, 400); // 플레이어가 안 움직였으면 영상 요소로 한 번 더
        } else {
          try { if (p && typeof p.pauseVideo === 'function') p.pauseVideo(); } catch (e) { /* ignore */ }
          if (v && !v.paused) v.pause();
        }
        return true;
      }
      if (cmd === 'next') { log('info', '음악 다음 (이어폰·알림)'); if (!QU.items.length || !quAdvance('이어폰·알림 다음')) mpNext(); return true; }
      if (cmd === 'prev') { log('info', '음악 이전 (이어폰·알림)'); mpPrev(); return true; }
      return false;
    });
  }
  function mpLikeDraw() {
    mpMediaPoke();
    if (!MP.like) return;
    var li = MP.likeVid === mpVid() ? MP.likeInfo : null;
    var on = !!(li && li.liked), n = li ? (on ? li.countOn || li.count : li.count) : '';
    MP.like.classList.toggle('on', on);
    MP.like.firstChild.style.webkitMaskImage = 'url("' + gmIcon(on ? 'heartf' : 'heart') + '")';
    MP.like.lastChild.textContent = /\d/.test(n) ? n : '좋아요';
  }
  function mpLike() {
    var li = false; try { li = !!(W.ytcfg && W.ytcfg.get && W.ytcfg.get('LOGGED_IN')); } catch (e) { /* ignore */ }
    if (!li) { gmToastPlayer('로그인하면 좋아요를 누를 수 있어요'); return; }
    var v = mpVid(), info = MP.likeVid === v && MP.likeInfo ? MP.likeInfo : { liked: false, count: '', countOn: '' };
    var want = !info.liked;
    MP.likeInfo = Object.assign({}, info, { liked: want }); MP.likeVid = v; mpLikeDraw(); // 먼저 바꿔 보여 주고
    gmYtAuth(want ? 'like/like' : 'like/removelike', { target: { videoId: v } }).then(function (j) {
      if (!j) throw new Error('no auth');
      gmLikedMark(v, want);
      gmToastPlayer(want ? '좋아요한 곡에 담았어요' : '좋아요를 취소했어요');
      log('info', '음악 좋아요 ' + (want ? '누름' : '취소') + ' [' + v + ']');
      G.setTimeout.call(W, function () { MP.likeVid = ''; mpLikeLoad(v); }, 1500); // 실제 수로 다시
    }).catch(function () { MP.likeInfo = info; mpLikeDraw(); gmToastPlayer('좋아요를 바꾸지 못했어요'); });
  }
  // ---- 비슷한 곡 (유튜브 '믹스' = RD+영상 ID: 이 곡으로 만드는 음악 라디오). 관련 영상은 예능·브이로그가 섞여(폰 확인) 쓰지 않음 ----
  // 응답에는 믹스 목록(playlistPanelRenderer)과 관련 영상이 같이 옴 → 믹스 목록만. 같은 곡의 다른 버전(무대·라이브)·안무·티저·재생이 막힌 곡은 뺌
  function mpMixFetch(v) {
    return yti('next', { videoId: v, playlistId: 'RD' + v }).then(function (j) {
      var cur = mpInfo(v), seen = {}, ct = gmNorm(cur.title), bad = mpBadList();
      seen[gmKey(cur)] = 1;
      var panel = [];
      (function walk(o, d) { if (!o || typeof o !== 'object' || d > 24) return; if (o.playlistPanelVideoRenderer) { panel.push({ playlistPanelVideoRenderer: o.playlistPanelVideoRenderer }); return; } for (var k in o) walk(o[k], d + 1); })(j, 0);
      return gmItems(panel).items.filter(function (x) { return x.id !== v && !bad[x.id] && (!x.secs || (x.secs >= 90 && x.secs <= 600)); })
        .filter(function (x) { return gmNotAi(x) && !/dance practice|practice|teaser|behind|reaction|안무|티저|비하인드|리액션|shorts/i.test(x.raw || x.title) && !(gmPureOn() && GM_IMPURE.test(x.raw || x.title || '')); })
        .filter(function (x) { return !(ct.length >= 2 && gmNorm(x.title).indexOf(ct) === 0 && gmNorm(x.artist).slice(0, 4) === gmNorm(cur.artist).slice(0, 4)); })
        .filter(function (x) { var k = gmKey(x); if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 25);
    });
  }
  // ---- 비슷한 곡 믹스 (⋮ 메뉴 '믹스', 멜론 '믹스업'): 지금 곡 다음을 비슷한 곡들로 ----
  function mpMix() {
    var v = mpVid(); if (!v) return;
    gmToastPlayer('비슷한 곡을 찾는 중…');
    mpMixFetch(v).then(function (list) {
      if (mpVid() !== v) return; // 기다리는 동안 다른 곡으로 넘어감
      if (list.length < 3) { gmToastPlayer('비슷한 곡을 찾지 못했어요'); return; }
      var cur = mpInfo(v), s = mpSession() || { at: Date.now(), items: [], played: [] };
      var pick = function (x) { return { id: x.id, title: x.title, artist: x.artist }; };
      s.items = [pick(cur)].concat(list.map(pick)); s.orig = s.items.slice(); s.shuffle = false; s.at = Date.now(); s.sid = Date.now(); delete s.single;
      s.src = { k: '믹스', n: (cur.title || '이 곡') + ' 믹스' };
      gmLsSet(GM_KEY, s);
      gmQSend('queueSet', { items: list.map(function (x) { return { id: x.id, title: x.title, ch: x.artist }; }) });
      gmToastPlayer('비슷한 곡 ' + list.length + '곡을 이어서 들어요');
      log('info', '비슷한 곡 믹스: ' + (cur.title || v) + ' → ' + list.length + '곡');
    }, function () { gmToastPlayer('비슷한 곡을 받지 못했어요'); });
  }
  // ---- 검색해서 고른 곡 뒤에 비슷한 곡 이어 듣기 (2026-11-30 사용자: 검색 결과 바로 아래 곡이 나오는 게 싫음 → 유튜브 뮤직·스포티파이처럼) ----
  // 세션 single(검색에서 한 곡) + radio(설정 musicRadio, 기본 켬). 다음 곡이 3곡보다 적으면 마지막 곡(없으면 지금 곡)으로 비슷한 곡을 더 찾아 뒤에 붙임 → 끝없이.
  // 못 찾으면(인터넷·결과 없음) 20초마다, 곡이 25초 안 남았으면 8초마다 다시 찾음. 곡이 끝났는데도 없으면 멈추고 알림, 그 뒤 찾으면 바로 이어서 재생
  var RADIO = { busy: false, at: 0, fails: 0, tried: {} };
  function mpRadioOn(s) { return !!(s && S().musicRadio !== false && (s.single ? s.radio : mpRepeatMode() === 'off')); }
  function mpRadioTick(on) {
    if (!on || RADIO.busy || QU.items.length >= 3) return;
    var s = mpSession(); if (!mpRadioOn(s)) return;
    if (!s.single && QU.items.length) return; // 듣던 목록은 마지막 곡이 시작될 때 이어 붙임 (중간에 섞이지 않게)
    if (!s.sid) { s.sid = s.at || Date.now(); gmLsSet(GM_KEY, s); }
    if (RADIO.sid !== s.sid) { RADIO.sid = s.sid; RADIO.fails = 0; RADIO.tried = {}; } // 검색에서 새 곡을 고름 = 새로 시작
    var sid = s.sid, now = Date.now(), v = mpVideo(), left = v && isFinite(v.duration) ? v.duration - v.currentTime : 999;
    if (RADIO.fails && now - RADIO.at < (left < 25 || (v && v.ended) ? 8000 : 20000)) return;
    // 씨앗 곡: 다음 곡 목록의 마지막 → 지금 곡 → 앞서 들은 곡 (이미 다 들은 곡만 나오는 씨앗은 건너뜀)
    var cands = (QU.items.length ? [QU.items[QU.items.length - 1].id] : []).concat([mpVid()], (s.items || []).map(function (x) { return x.id; }).reverse());
    var seed = ''; for (var i = 0; i < cands.length; i++) if (cands[i] && !RADIO.tried[cands[i]]) { seed = cands[i]; break; }
    if (!seed) { RADIO.tried = {}; RADIO.fails++; RADIO.at = now; return; }
    RADIO.busy = true; RADIO.at = now;
    mpMixFetch(seed).then(function (list) {
      RADIO.busy = false;
      var s2 = mpSession(); if (!mpRadioOn(s2) || s2.sid !== sid) return; // 찾는 사이 다른 곡을 고름
      var seen = {};
      (s2.items || []).concat(QU.items.map(function (q) { return { id: q.id, title: q.title, artist: q.ch }; })).forEach(function (x) { seen[x.id] = 1; seen[gmKey(x)] = 1; });
      var add = list.filter(function (x) { return !seen[x.id] && !seen[gmKey(x)]; });
      if (!add.length) { RADIO.tried[seed] = 1; RADIO.fails++; RADIO.at = 0; return; } // 이 씨앗은 다 들은 곡뿐 → 바로 다른 씨앗으로
      RADIO.fails = 0; RADIO.tried = {};
      var pick = function (x) { return { id: x.id, title: x.title, artist: x.artist }; };
      s2.items = (s2.items || []).concat(add.map(pick)).slice(-300); s2.orig = (s2.orig || []).concat(add.map(pick)).slice(-300); s2.at = Date.now();
      if (!s2.single && !s2.radioNote) { s2.radioNote = 1; gmToastPlayer('목록이 끝나면 비슷한 곡을 이어서 들려 드려요'); }
      gmLsSet(GM_KEY, s2);
      QU.items = QU.items.concat(add.map(function (x) { return { id: x.id, title: x.title, ch: x.artist }; }));
      QU.music = true;
      gmQSend('queueSet', { items: QU.items.map(function (q) { return { id: q.id, title: q.title, ch: q.ch }; }) });
      log('info', '비슷한 곡 이어 듣기: ' + add.length + '곡 붙임 (씨앗 ' + seed + ')');
      var vv = mpVideo(); if (vv && vv.ended && !LP.on) { if (!quAdvance('비슷한 곡')) mpNext(); } // 찾는 사이 곡이 끝나 멈춰 있었으면 바로 다음 곡
    }, function () { RADIO.busy = false; RADIO.fails++; RADIO.at = Date.now(); });
  }
  // ---- 한국에서 막힌 곡 대신 같은 곡의 다른 영상 (2026-11-30: 멜론 차트 100곡 중 12곡이 유통사 음원(Topic) 영상인데 한국 재생 금지) ----
  // 공식 음원·가사 영상 먼저, 없으면 공식 뮤직비디오. 찾은 짝은 glide:gmAlt 에 30일 기억(없음은 7일) → 다음부터는 목록에서 누를 때 바로 그 영상으로
  var GM_ALT = 'glide:gmAlt';
  function gmAltMap() { return gmLsGet(GM_ALT) || {}; }
  function gmAltGet(id) { var e = gmAltMap()[id]; if (!e) return undefined; if (Date.now() - (e.at || 0) > (e.id ? 30 : 7) * 864e5) return undefined; return e.id || ''; }
  function gmAltSet(id, alt) { var m = gmAltMap(), now = Date.now(), out = {}, n = 0; for (var k in m) if (now - (m[k].at || 0) < 30 * 864e5 && n++ < 400) out[k] = m[k]; out[id] = { id: alt || '', at: now }; gmLsSet(GM_ALT, out); }
  function gmAltApply(x) { var a = x && gmAltGet(x.id); return a ? Object.assign({}, x, { id: a }) : x; }
  function mpAltFind(u) {
    var info = mpInfo(u), title = String(info.title || ''), artist = String(info.artist || '').replace(/\s*-\s*Topic$/i, '');
    if (!title) return Promise.resolve('');
    var tn = gmNorm(title.replace(/\(.*?\)|\[.*?\]/g, '')), an = gmNorm(artist), bad = mpBadList();
    return yti('search', { query: (artist ? artist + ' ' : '') + title, params: 'EgIQAQ%3D%3D' }).then(function (j) {
      var best = null, bs = -1e9;
      gmItems(j).items.forEach(function (x, i) {
        if (x.id === u || bad[x.id] || (x.secs && (x.secs < 90 || x.secs > 600))) return;
        var raw = x.raw || x.title || '', xt = gmNorm(String(x.title || '').replace(/\(.*?\)|\[.*?\]/g, ''));
        // 같은 곡 제목: 다듬은 제목이 같거나, 원래 제목 안에 들어 있음('뱅뱅뱅 (BANG BANG BANG) M/V' — 다듬으면 괄호가 빠짐). 짧은 제목은 다듬은 제목으로만
        if (!tn || !(xt === tn || xt.indexOf(tn) === 0 || (tn.length >= 4 && gmNorm(raw).indexOf(tn) >= 0))) return;
        var xa = gmNorm(String(x.artist || '') + ' ' + String(x.ch || '').replace(/\s*-\s*Topic$/i, ''));
        if (an.length >= 2 && xa.indexOf(an.slice(0, 4)) < 0 && gmNorm(raw).indexOf(an.slice(0, 4)) < 0) return; // 같은 가수
        if (GM_NOISE.test(raw) || /live|라이브|무대|stage|cover|커버|remix|리믹스|sped|slowed|1시간|1hour|inst|instrumental|karaoke|노래방|dance practice|안무|reaction|countdown|음악중심|인기가요|뮤직뱅크|music bank|show ?champion|쇼챔피언|the show|더쇼|방송|replay|mama|awards?|어워즈|가요제|band ver|tour|투어|dome|돔|concert|콘서트|in seoul|fan ?meeting|팬미팅/i.test(raw)) return;
        // 공식 채널만: 유튜브 음원(Topic) · 이름에 가수가 든 채널('ROSÉ 및 Bruno Mars' · 'OfficialGDRAGON' · '…VEVO') · 기획사·유통사.
        // 이름에 'Official' 만 붙은 채널은 팬이 다시 올린 곳이 많아(예: 'JXS_BP Official') 쓰지 않음
        var ch = String(x.ch || ''), cn = gmNorm(ch.replace(/official|vevo|공식/ig, '')), a4 = an.slice(0, 4);
        if (!(/-\s*Topic$/i.test(ch) || GM_LABELS.test(gmNorm(ch)) || (a4.length >= 2 && cn.indexOf(a4) >= 0))) return;
        var mv = /\bm\/?v\b|music video|뮤직\s?비디오|official video|performance video|teaser|티저/i.test(raw);
        var sc = 10 - i * 0.2 + (/-\s*Topic$/i.test(x.ch || '') ? 6 : 0) + (/audio|lyric|가사|visualizer/i.test(raw) ? 4 : 0) + (mv ? -5 : 0);
        if (sc > bs) { bs = sc; best = x; }
      });
      return best ? best.id : '';
    });
  }
  function mpAltGo(u, alt) {
    var s = mpSession();
    if (s) { ['items', 'orig'].forEach(function (k) { (s[k] || []).forEach(function (x) { if (x.id === u) x.id = alt; }); }); s.played = (s.played || []).filter(function (id) { return id !== u; }); gmLsSet(GM_KEY, s); }
    MPU.alt[alt] = u; MPU.vid = '';
    log('info', '한국에서 막힌 영상이라 같은 곡의 다른 영상으로 [' + u + ' → ' + alt + ']');
    gmToastPlayer('막힌 영상이라 같은 곡의 다른 영상으로 들려 드려요');
    navigateTo('/watch?v=' + alt + '&glide_music=1');
  }
  // ---- 뮤직비디오 대신 원곡 음원 (2026-12-12 사용자: "노래를 틀면 뮤직비디오가 자주 나와 노래 중간에 뮤직비디오에만 있는 소리가 나옴, 원곡 위주로") ----
  // 차트(유튜브 공식·멜론 원본 짝)·믹스·비슷한 곡 이어 듣기·검색 결과에는 뮤직비디오가 그대로 섞임. 예전 규칙(gmDedupe·gmRelevance)은 같은 곡이 목록에 둘 다 있을 때 고르기만 했음.
  // → 재생 직전에 같은 곡·같은 가수의 원곡 음원(유튜브 음원 'Topic' 채널, 공식 채널의 audio·가사 영상)을 찾아 그 영상으로 바꿈.
  //   찾은 짝은 glide:gmAud 에 30일(없음 7일) 기억. 대기열 다음 3곡은 미리 찾아 바꿔 둠(곡이 바뀔 때 기다림 없음). 설정 '공식 음원 먼저'(musicOfficial)를 따름.
  //   한국에서 막힌 음원은 mpBadTick 이 기억(glide:gmBad) → 여기서는 고르지 않고, 막힌 곡의 대체 영상(glide:gmAlt)은 다시 바꾸지 않음. '뮤직비디오 보기'는 그대로
  var GM_AUD = 'glide:gmAud';
  var GM_MVK = /\bm\/?v\b|music video|뮤직\s?비디오|official video|official mv|performance video|\bfilm\b|teaser|티저|trailer|special video|스페셜 비디오/i;
  var GM_AUDK = /official audio|\baudio\b|lyric|가사|visuali[sz]er|음원/i;
  // 'aud' 원곡 음원 · 'mv' 뮤직비디오 · '' 모름 (공식 채널이 올린 제목 표시 없는 영상은 대개 뮤직비디오)
  function gmAudKind(x) {
    var raw = String(x.raw || x.title || ''), ch = String(x.ch || x.artist || '');
    if (/-\s*Topic$|-\s*주제$/i.test(ch)) return 'aud';
    if (GM_MVK.test(raw)) return 'mv';
    if (GM_AUDK.test(raw)) return 'aud';
    return '';
  }
  function gmAudMap() { return gmLsGet(GM_AUD) || {}; }
  // 기억한 원곡: 영상 ID · '' (원곡 없음/이미 원곡) · undefined (아직 모름)
  function gmAudGet(id) {
    var e = gmAudMap()[id]; if (!e) return undefined;
    if (Date.now() - (e.at || 0) > (e.a ? 30 : 7) * 864e5) return undefined;
    if (e.a && mpBadList()[e.a]) return ''; // 원곡이 한국에서 막힘 → 원래 영상 그대로
    return e.a || '';
  }
  // 최근 것 1500개만 남김. 예전엔 먼저 넣은 1500개를 남겨, 30일 안 기억이 1500개를 넘으면 새로 알아낸 곡이 다음 저장 때 지워져 같은 곡을 계속 다시 찾았음(데이터 낭비, 2026-12-18). 기한 지난 '없음'(7일)도 자리 차지 안 하게
  function gmAudSet(id, a) {
    var m = gmAudMap(), now = Date.now(), out = {};
    Object.keys(m).filter(function (k) { var e = m[k]; return k !== id && e && now - (e.at || 0) < (e.a ? 30 : 7) * 864e5; })
      .sort(function (x, y) { return (m[y].at || 0) - (m[x].at || 0); }).slice(0, 1499)
      .forEach(function (k) { out[k] = m[k]; });
    out[id] = { a: a || '', at: now }; gmLsSet(GM_AUD, out);
  }
  function gmAudApply(x) { if (!gmOffOn() || !x) return x; var a = gmAudGet(x.id); return a ? Object.assign({}, x, { id: a }) : x; }
  function gmAudIsAlt(id) { var m = gmAltMap(); for (var k in m) if (m[k] && m[k].id === id) return true; return false; } // 막힌 곡 대신 고른 영상
  // 제목에서 비교할 이름들: 괄호 밖 + 괄호 안 ('Through the Night (밤편지)' → 둘 다)
  function gmAudNames(t) {
    t = String(t || ''); var out = [], o = gmNorm(t.replace(/\(.*?\)|\[.*?\]/g, ''));
    if (o.length >= 2) out.push(o);
    (t.match(/\(([^)]*)\)|\[([^\]]*)\]/g) || []).forEach(function (p) { var n = gmNorm(p.slice(1, -1)); if (n.length >= 2 && !/^(official|audio|lyric|mv|music|video|feat|ft|prod|가사|음원)/.test(n)) out.push(n); });
    return out;
  }
  var AUDF = {};
  // 유튜브 뮤직 데이터(로그인 없이, 같은 주소로 WEB_REMIX 손님): 한국 무료로는 '노래' 검색이 비어 있지만 앨범(싱글)의 곡 목록은 음원(Topic) 영상 ID 를 줌.
  // 실제 사이트 확인(2026-12-12): 밤편지·Ditto·APT.·BANG BANG·Love wins all 음원 모두 한국에서 재생 OK. 음원이 없는 곡(aespa Supernova)은 앨범 곡이 뮤직비디오(OMV)로 표시됨 → 건너뜀
  function ytm(ep, body) {
    return fetch('/youtubei/v1/' + ep + '?prettyPrint=false', {
      method: 'POST', credentials: 'omit', glideOwn: 1, headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.assign({ context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20251201.01.00', hl: 'ko', gl: 'KR' } } }, body))
    }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  function ytmText(o) { var out = []; (function walk(x, d) { if (!x || typeof x !== 'object' || d > 30) return; if (typeof x.text === 'string') out.push(x.text); for (var k in x) walk(x[k], d + 1); })(o, 0); return out.join(' '); }
  var GM_AUD_BADT = /remix|리믹스|inst\.?|instrumental|ver\.|version|버전|live|라이브|acoustic|어쿠스틱|sped|slowed|edit|mix\)|demo|데모|karaoke|mr\b/i;
  // 'Clean Ver.'·'Explicit Ver.' 은 같은 곡 (멜론 'Seven (feat. Latto) - Clean Ver.' ↔ 유튜브 뮤직 'Seven')
  function gmAudCE(t) { return String(t || '').replace(/[-–(\[]?\s*\b(clean|explicit)\s+ver(sion|\.)?\s*[)\]]?/ig, ' '); }
  function gmAudYtm(it, names, a4) {
    var artist = String(it.artist || '').replace(/\s*-\s*(Topic|주제)$/i, ''), title = gmAudCE(it.title).replace(/\(.*?\)|\[.*?\]/g, ' ');
    // 가수 이름 여러 모양: 'IU(아이유)' → iu·아이유, 'BIGBANG (빅뱅)' → bigbang·빅뱅
    // 여러 가수 'A2O, A2O LITE' · 'X & Y' · 'X feat. Y' → 하나씩
    var parts = artist.split(/\s*(?:,|&|\band\b|\bx\b|\bfeat\.?|\bft\.?|\bwith\b|및)\s*/i);
    var arts = [gmNorm(artist)].concat((artist.match(/\(([^)]*)\)/g) || []).map(function (x) { return gmNorm(x); }), parts.map(function (x) { return gmNorm(x.replace(/\(.*?\)/g, '')); })).filter(function (x, i, l) { return x.length >= 2 && l.indexOf(x) === i; });
    // 멜론 곡은 앨범 이름을 앎 → 그 앨범으로도 찾음 (OST·수록곡은 곡 이름 검색에 앨범이 안 나옴: 너의 모든 순간 → '별에서 온 그대 OST Part.7')
    var alNames = it.album ? gmAudNames(gmAudCE(it.album)) : [];
    var alSame = function (t) { var tn = gmAudNames(gmAudCE(t)); return alNames.some(function (n) { return tn.some(function (x) { return x === n || (n.length >= 2 && (x.indexOf(n) === 0 || n.indexOf(x) === 0) && Math.min(x.length, n.length) >= 2); }); }); };
    var songSame = function (t) { var tn = gmAudNames(gmAudCE(t)); return names.some(function (n) { return tn.some(function (x) { return x === n || x.indexOf(n) === 0; }); }); };
    var artOk = function (t) { var sn = gmNorm(t); return !arts.length || arts.some(function (x) { return sn.indexOf(x) >= 0; }); };
    var fail = false, artId = '', albums = [], seen = {};
    var get = function (ep, body) { return ytm(ep, body).then(null, function (e) { fail = true; log('warn', '유튜브 뮤직 음원 찾기 실패(' + ep + '): ' + (e && e.message || e)); return null; }); };
    // 검색 결과의 앨범 행 고르기: 가수는 앨범 제목이 아닌 가수 칸(둘째 줄)에서 — 'How You Like That (Blackpink)' 같은 남의 커버 앨범을 거름
    var pick = function (j, byAlbum) {
      var out = [];
      (function walk(o, d) {
        if (!j || !o || typeof o !== 'object' || d > 40) return;
        if (o.musicResponsiveListItemRenderer || o.musicCardShelfRenderer) {
          var str = JSON.stringify(o), m = /"browseId":"(MPREb_[\w-]+)"/.exec(str);
          var am = !artId && /"browseId":"(UC[\w-]{22})"/.exec(str);
          if (am && /아티스트|Artist/.test(ytmText(o)) && artOk(ytmText(o))) artId = am[1];
          if (m && !seen[m[1]]) {
            var rr = o.musicResponsiveListItemRenderer, sub = rr ? (rr.flexColumns || []).slice(1).map(ytmText).join(' ') : ytmText(o.musicCardShelfRenderer.subtitle || {});
            var ttl = rr ? ytmText((rr.flexColumns || [])[0] || {}) : ytmText(o.musicCardShelfRenderer.title || {});
            // 앨범 이름으로 찾은 것: 제목이 같아야 함. 가수 칸이 영어 이름뿐이어도('JANNABI' ↔ 잔나비) 앞쪽 두 앨범이면 씀 (곡 제목이 한 번 더 맞아야 고름)
            if (byAlbum ? alSame(ttl) && (artOk(sub) || out.length < 2) : artOk(sub)) { seen[m[1]] = 1; out.push(m[1]); }
          }
          return;
        }
        for (var k in o) walk(o[k], d + 1);
      })(j, 0);
      return out;
    };
    var alQ = alNames.length && !alNames.some(function (n) { return names.indexOf(n) >= 0; });
    return Promise.all([get('search', { query: (artist ? artist + ' ' : '') + title }), alQ ? get('search', { query: (artist ? artist + ' ' : '') + gmAudCE(it.album) }) : null]).then(function (rs) {
      if (!rs[0] && !rs[1]) throw new Error('search');
      albums = pick(rs[1], true).slice(0, 2).concat(pick(rs[0], false).slice(0, 3));
      var i = 0, tried = {}, artDone = false;
      // 검색에 곡의 앨범이 안 나오면(새 싱글 'It's Me'·'BiiiG' 등) 가수 페이지의 앨범·싱글: 제목(곡·앨범 이름)이 같은 것 먼저, 그다음 최근 것 3개.
      // 같은 것이 없으면 '싱글 및 EP·앨범 더보기'(전체 목록, 한로로 '입춘' 같은 예전 싱글)에서도 찾음
      function twoRow(b, same, rest) {
        (function walk(o, d) {
          if (!b || !o || typeof o !== 'object' || d > 40) return;
          if (o.musicTwoRowItemRenderer) {
            var r = o.musicTwoRowItemRenderer, mm = /"browseId":"(MPREb_[\w-]+)"/.exec(JSON.stringify(r));
            if (mm && !tried[mm[1]] && same.indexOf(mm[1]) < 0 && (!rest || rest.indexOf(mm[1]) < 0)) { var tt = ytmText(r.title || {}); if (songSame(tt) || alSame(tt)) same.push(mm[1]); else if (rest) rest.push(mm[1]); }
            return;
          }
          for (var k in o) walk(o[k], d + 1);
        })(b, 0);
      }
      function artStep() {
        artDone = true;
        if (!artId) return Promise.resolve(false);
        return get('browse', { browseId: artId }).then(function (b) {
          var same = [], rest = [], more = [];
          twoRow(b, same, rest);
          if (!same.length) (function walk(o, d) {
            if (!b || !o || typeof o !== 'object' || d > 40) return;
            if (o.musicCarouselShelfRenderer) { var m = /"browseEndpoint":\{"browseId":"(MPAD[\w-]+)","params":"([^"]+)"/.exec(JSON.stringify(o.musicCarouselShelfRenderer.header || {})); if (m) more.push({ browseId: m[1], params: m[2] }); return; }
            for (var k in o) walk(o[k], d + 1);
          })(b, 0);
          return Promise.all(more.slice(0, 2).map(function (q) { return get('browse', q); })).then(function (bs) {
            bs.forEach(function (x) { twoRow(x, same, null); });
            albums = albums.concat(same.slice(0, 3), rest.slice(0, 3));
            return true;
          });
        });
      }
      function next() {
        if (i >= albums.length) return artDone ? (fail ? Promise.reject(new Error('일부 요청 실패')) : '') : artStep().then(function () { return i < albums.length ? next() : (fail ? Promise.reject(new Error('일부 요청 실패')) : ''); });
        var al = albums[i++]; tried[al] = 1;
        return get('browse', { browseId: al }).then(function (b) {
          var hit = '';
          (function walk(o, d) {
            if (hit || !b || !o || typeof o !== 'object' || d > 40) return;
            if (o.musicResponsiveListItemRenderer) {
              var r = o.musicResponsiveListItemRenderer, vid = r.playlistItemData && r.playlistItemData.videoId, str = JSON.stringify(r);
              var fc = r.flexColumns && r.flexColumns[0] && r.flexColumns[0].musicResponsiveListItemFlexColumnRenderer, t = fc ? ytmText(fc) : '';
              if (!vid || !t || /MUSIC_VIDEO_TYPE_(OMV|UGC|PODCAST)/.test(str) || GM_AUD_BADT.test(gmAudCE(t))) return;
              var tn = gmAudNames(gmAudCE(t));
              // 같은 곡: 이름이 같거나, 한글 제목 뒤에 영어 제목이 붙은 모양('한 페이지가 될 수 있게 Time of Our Life', '첫 눈 The First Snow')
              if (names.some(function (n) { return tn.some(function (m) { return m === n || (n.length >= 2 && /[가-힣]/.test(n) && m.indexOf(n) === 0 && !/[가-힣]/.test(m.slice(n.length))); }); })) hit = vid;
              return;
            }
            for (var k in o) walk(o[k], d + 1);
          })(b, 0);
          return hit || next();
        });
      }
      return next();
    });
  }
  function gmAudFind(it) {
    var id = it && it.id; if (!id) return Promise.resolve('');
    var had = gmAudGet(id); if (had !== undefined) return Promise.resolve(had);
    // 이미 음원(Topic)이면 그대로. 가사·audio 영상은 대개 남이 올린 것이라 Topic 음원을 찾아 봄(없으면 그대로)
    if (/-\s*(Topic|주제)$/i.test(String(it.ch || '')) || gmAudIsAlt(id)) { gmAudSet(id, ''); return Promise.resolve(''); }
    if (AUDF[id]) return AUDF[id];
    var title = String(it.title || ''), artist = String(it.artist || '').replace(/\s*-\s*(Topic|주제)$/i, '');
    if (!title) return Promise.resolve('');
    var names = gmAudNames(gmAudCE(title)), an = gmNorm(artist), a4 = an.slice(0, 4), bad = mpBadList();
    var done = function (a) { a = a && a !== id && !bad[a] ? a : ''; gmAudSet(id, a); if (a) log('info', '원곡 음원 찾음: ' + (it.title || id) + ' [' + id + ' → ' + a + ']'); return a; };
    // 요청이 실패해서 못 찾은 것은 '음원 없음'으로 기억하지 않음 (다음에 다시 — 차트 100곡을 한꺼번에 찾을 때 가끔 실패해 7일 동안 뮤직비디오로 남았음)
    var failed = false;
    var p = gmAudYtm(it, names, a4).then(function (a) { return a || gmAudSearch(); }, function () { failed = true; return gmAudSearch(); })
      .then(function (a) { return a || !failed ? done(a) : ''; }, function () { return ''; }).then(function (a) { delete AUDF[id]; return a; });
    AUDF[id] = p;
    return p;
    function gmAudSearch() { return yti('search', { query: (artist ? artist + ' ' : '') + title.replace(/\(.*?\)|\[.*?\]/g, ' '), params: 'EgIQAQ%3D%3D' }).then(function (j) {
      var best = null, bs = -1e9, self = false;
      gmItems(j).items.forEach(function (x, i) {
        if (x.secs && (x.secs < 60 || x.secs > 600)) return;
        var raw = x.raw || x.title || '', rn = gmNorm(raw), xn = gmAudNames(x.title).concat(gmAudNames(raw));
        // 같은 곡: 이름 하나가 같거나 그 이름으로 시작 (짧은 이름은 같을 때만)
        var same = names.some(function (n) { return xn.some(function (m) { return m === n || (n.length >= 3 && (m.indexOf(n) === 0 || n.indexOf(m) === 0 && m.length >= 3)); }) || (n.length >= 4 && rn.indexOf(n) >= 0); });
        if (!same) return;
        var ch = String(x.ch || ''), xa = gmNorm(String(x.artist || '') + ' ' + ch.replace(/\s*-\s*(Topic|주제)$/i, ''));
        if (a4.length >= 2 && xa.indexOf(a4) < 0 && rn.indexOf(a4) < 0) return; // 같은 가수
        if (GM_NOISE.test(raw) || /live|라이브|무대|stage|cover|커버|remix|리믹스|sped|slowed|nightcore|8d|1시간|1 ?hour|inst\b|instrumental|mr\b|karaoke|노래방|acoustic|어쿠스틱|piano|피아노|ver\.|version|버전|edit\b|dance practice|안무|reaction|방송|concert|콘서트|tour|투어|fan ?cam|직캠|teaser|티저|short/i.test(raw.replace(/official audio|lyric/ig, ''))) return;
        var top = /-\s*(Topic|주제)$/i.test(ch), cn = gmNorm(ch.replace(/official|vevo|공식/ig, ''));
        if (!(top || GM_LABELS.test(gmNorm(ch)) || (a4.length >= 2 && cn.indexOf(a4) >= 0))) return; // 공식 채널만 ('Official' 만 붙은 팬 채널 제외)
        var k = gmAudKind(x); if (k !== 'aud') return;
        if (x.id === id) { self = true; return; }
        if (bad[x.id]) return;
        var sc = 10 - i * 0.3 + (top ? 6 : 0) + (/official audio/i.test(raw) ? 3 : 0) + (/lyric|가사/i.test(raw) ? -1 : 0);
        if (sc > bs) { bs = sc; best = x; }
      });
      return self ? '' : best ? best.id : '';
    }); }
  }
  // ---- 목록을 처음부터 음원으로 (2026-12-12 사용자: "처음부터 음원으로, 목록 만들 때 오래 걸리면 로딩으로 시간을 벌고 평소엔 금방, 기준 시간만 정해") ----
  // 목록에 보이는 곡은 그대로 두고, 곡마다 원곡 음원 짝(glide:gmAud, 30일)을 미리 찾아 둠 → 누르는 순간 gmPlay·gmPlayOne 이 음원으로 엶.
  //  · 앱을 켜면(둘러보기) 4초 뒤 멜론·유튜브 TOP100 을 뒤에서 천천히(동시에 2곡) 정리 — 6시간에 한 번, 새로 들어온 곡만
  //  · 차트를 열었는데 아직 안 된 곡이 있으면 '음원으로 정리하는 중 n/100' 을 보여 주며 최대 GM_AUD_WAIT 까지 기다렸다 목록을 보여 줌(나머지는 뒤에서 계속)
  //  · 이미 정리된 차트(평소)는 기다림 없음. 다른 목록(검색·장르·가수…)은 앞 12곡을 뒤에서
  var GM_AUD_WAIT = 8000, GM_AUD_WARM = 'glide:gmAudWarm';
  function gmAudTodo(list) { return (list || []).filter(function (x) { return x && /^[\w-]{11}$/.test(x.id) && gmAudGet(x.id) === undefined && !gmAltGet(x.id); }); }
  function gmAudBatch(list, onProg, conc) {
    if (!gmOffOn()) return Promise.resolve(0);
    var todo = gmAudTodo(list), n = todo.length, done = 0, i = 0;
    if (!n) return Promise.resolve(0);
    return new Promise(function (res) {
      var fin = function () { done++; if (onProg) { try { onProg(done, n); } catch (e) { /* ignore */ } } if (done >= n) res(n); else run(); };
      var run = function () { if (i < n) { var x = todo[i++]; gmAudFind(x).then(fin, fin); } };
      for (var k = 0; k < Math.min(conc || 4, n); k++) run();
    });
  }
  // 차트 열 때: 다 정리돼 있으면 바로, 아니면 진행을 보여 주며 기준 시간까지
  function gmAudGate(list, load, cb) {
    var n = gmAudTodo(list).length;
    if (!n || !gmOffOn()) { cb(); return; }
    var fired = false, t0 = Date.now(), go = function () { if (fired) return; fired = true; log('info', '음원 정리: ' + n + '곡 중 ' + (n - gmAudTodo(list).length) + '곡 ' + ((Date.now() - t0) / 1000).toFixed(1) + '초' + (gmAudTodo(list).length ? ' (나머지는 뒤에서)' : '')); cb(); };
    // 위 20곡(먼저 보이고 먼저 듣는 곡)만 기다리고 나머지는 목록을 보여 준 뒤 뒤에서
    var head = list.slice(0, 20), hn = gmAudTodo(head).length;
    if (load) load.textContent = '음원으로 정리하는 중…';
    gmAudBatch(head, function (d, m) { if (load && !fired) load.textContent = '음원으로 정리하는 중 ' + Math.round(d / m * 100) + '%'; }).then(function () { go(); gmAudBatch(list, null, 3); }, go);
    if (!hn) { go(); gmAudBatch(list, null, 3); return; }
    G.setTimeout.call(W, function () { go(); gmAudBatch(list, null, 3); }, GM_AUD_WAIT);
  }
  function gmAudWarm() {
    try {
      if (role() !== 'browse' || S().musicTab === false || !gmOffOn()) return;
      var last = +(localStorage.getItem(GM_AUD_WARM) || 0); if (Date.now() - last < 6 * 3600e3) return;
      localStorage.setItem(GM_AUD_WARM, String(Date.now()));
    } catch (e) { return; }
    var ids = ['melon', 'kr'], i = 0;
    var step = function () {
      var ch = GM_CHARTS.filter(function (c) { return c.id === ids[i]; })[0]; i++;
      if (!ch) return;
      gmGet('chart:' + ch.id, function () { return gmChartList(ch); }).then(function (list) {
        var t0 = Date.now();
        return gmAudBatch(list, null, 2).then(function (n) { if (n) log('info', '음원 미리 정리: ' + ch.name + ' ' + n + '곡 ' + ((Date.now() - t0) / 1000).toFixed(0) + '초'); });
      }).then(step, step);
    };
    step();
  }
  G.setTimeout.call(W, function () { try { gmAudWarm(); } catch (e) { /* ignore */ } }, 4000);
  // 재생 화면: 지금 곡이 뮤직비디오면 곡 앞부분(12초 안)에서 원곡으로 바꾸고, 대기열 다음 3곡은 미리 바꿔 둠
  var AUD = { vid: '', busy: false, ahead: {}, mv: (function () { try { return /[?&]glide_mv=1/.test(location.search) ? new URLSearchParams(location.search).get('v') || '' : ''; } catch (e) { return ''; } })() }; // 뮤직비디오 보기로 연 곡 (유튜브가 주소를 바꿔도 기억)
  function mpAudSwap(u, a) {
    var s = mpSession();
    if (s) { ['items', 'orig'].forEach(function (k) { (s[k] || []).forEach(function (x) { if (x.id === u) x.id = a; }); }); s.played = (s.played || []).filter(function (x) { return x !== u; }); gmLsSet(GM_KEY, s); }
    log('info', '뮤직비디오 대신 원곡 음원으로 [' + u + ' → ' + a + ']');
    AUD.vid = a;
    navigateTo('/watch?v=' + a + '&glide_music=1');
  }
  function mpAudTick(on) {
    if (!on || !gmOffOn() || AUD.busy) return;
    var v = mpVid(); if (!v) return;
    var h = document.documentElement, mvv = h && h.getAttribute('data-glide-mv');
    if ((mvv && mvv === v) || v === AUD.mv || /[?&]glide_mv=1/.test(location.search)) return; // 뮤직비디오 보기
    if (AUD.vid !== v) {
      AUD.vid = v;
      var info = mpInfo(v), d = null; try { d = mainPlayer() && mainPlayer().getVideoData(); } catch (e) { /* ignore */ }
      if (!d || d.video_id !== v || !d.author || !(info.title || d.title)) { AUD.vid = ''; return; } // 플레이어가 이 곡 정보(채널)를 알 때까지 기다림 — 이미 음원(Topic)인지 채널로 판단
      var it = { id: v, title: info.title || (d && d.title), artist: info.artist || (d && d.author) || '', raw: (d && d.title) || info.title, ch: (d && d.author) || '' };
      AUD.busy = true;
      gmAudFind(it).then(function (a) {
        AUD.busy = false;
        var vv = mpVideo();
        if (a && mpVid() === v && (!vv || vv.currentTime < 12) && !LP.on) mpAudSwap(v, a);
      }, function () { AUD.busy = false; });
      return;
    }
    // 대기열 다음 곡 미리 (하나씩)
    for (var i = 0; i < Math.min(3, QU.items.length); i++) {
      var q = QU.items[i]; if (!q || AUD.ahead[q.id]) continue;
      AUD.ahead[q.id] = 1; AUD.busy = true;
      (function (q) {
        gmAudFind({ id: q.id, title: q.title, artist: q.ch || '', ch: q.ch || '' }).then(function (a) {
          AUD.busy = false;
          if (!a) return;
          var idx = -1; QU.items.forEach(function (x, j) { if (x.id === q.id && idx < 0) idx = j; });
          if (idx < 0 || QU.items.some(function (x) { return x.id === a; })) return;
          QU.items[idx] = Object.assign({}, QU.items[idx], { id: a }); AUD.ahead[a] = 1;
          var s = mpSession(); if (s) { ['items', 'orig'].forEach(function (k) { (s[k] || []).forEach(function (x) { if (x.id === q.id) x.id = a; }); }); gmLsSet(GM_KEY, s); }
          gmQSend('queueSet', { items: QU.items.map(function (x) { return { id: x.id, title: x.title, ch: x.ch }; }) });
          log('info', '다음 곡을 원곡 음원으로 [' + q.id + ' → ' + a + ']');
        }, function () { AUD.busy = false; });
      })(q);
      return;
    }
  }
  // ---- 곡 메뉴 (⋮, 멜론처럼): 곡 머리 · 자주 쓰는 4개(담기·좋아요·공유·믹스) · 목록(곡 정보·댓글·가사·가수·뮤직비디오) ----
  function mpMenu() {
    if (MP.sl) { mpSleepClose(); return; }
    var v = mpVid(), info = mpInfo(v);
    var close = function () { mpSleepClose(); };
    var head = G.el('div', { 'class': 'mh' }, [G.el('img', { src: 'https://i.ytimg.com/vi/' + v + '/mqdefault.jpg', alt: '' }), G.el('div', {}, [G.el('b', { text: info.title || '' }), G.el('span', { text: info.artist || '' })])]);
    var quick = G.el('div', { 'class': 'mq' });
    var q = function (icon, label, fn, on) {
      var b = G.el('button', { type: 'button', 'class': on ? 'on' : '' }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon(icon) + '")' }), G.el('span', { text: label })]);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); }, true);
      quick.appendChild(b);
    };
    var li = MP.likeVid === v ? MP.likeInfo : null;
    q('plus', '담기', function () { close(); G.setTimeout.call(W, mpPlPick, 220); });
    q(li && li.liked ? 'heartf' : 'heart', li ? (li.liked ? li.countOn || li.count : li.count) || '좋아요' : '좋아요', function () { close(); mpLike(); }, li && li.liked);
    q('share', '공유', function () { close(); gmShareSong(v, info.title, info.artist); });
    q('mix', '믹스', function () { close(); mpMix(); });
    // 목록 = '이 곡' · '재생 설정'(설정 화면처럼 오른쪽에 지금 값 ›) (2026-12-13 사용자: 위 줄에서 나오는 것도 상용 앱의 설정 느낌). 댓글·가사는 아래 막대에 있어 뺌
    var list = G.el('div', { 'class': 'ml' });
    var sec = function (t) { list.appendChild(G.el('h4', { 'class': 'msec', text: t })); };
    var row = function (icon, label, fn, val, stay) {
      var em = val == null ? null : G.el('em', { text: val });
      var b = G.el('button', { type: 'button', 'class': em ? 'mv' : '' }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon(icon) + '")' }), G.el('span', { text: label }), em]);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (stay) { fn(b, em); return; } close(); G.setTimeout.call(W, fn, 200); }, true);
      list.appendChild(b);
    };
    var modeIc = function (m) { return m === 'one' ? 'rep1' : m === 'shuf' ? 'shuffle' : 'repeat'; }, md = mpModeOf(mpSession());
    sec('이 곡');
    row('info', '곡 정보', mpInfoPanel);
    if (info.artist) row('person', info.artist + ' 노래 더 보기', function () { G.send('musicArtist', { name: info.artist }); G.send('minimize', {}); });
    row('video', '뮤직비디오 보기', mpMv);
    sec('재생 설정');
    // 재생 방식은 창을 닫지 않고 그 자리에서 바꿈 (조작 줄 오른쪽 버튼과 같은 순서)
    row(modeIc(md), '재생 방식', function (b, em) { mpModeNext(); var m = mpModeOf(mpSession()); em.textContent = MP_MODE_NAME[m]; b.firstChild.style.webkitMaskImage = 'url("' + gmIcon(modeIc(m)) + '")'; }, MP_MODE_NAME[md], true);
    var eqo = eqGet();
    row('eq', '이퀄라이저', mpEqSheet, eqo.on ? eqName(eqo) : '끔');
    row('moon', '수면 타이머', mpSleepSheet, mpSleepLabel() || '끔');
    row('abrep', abOn() ? '구간 반복 끝내기' : '구간 반복', abStep);
    var md = gmLsGet(GM_DATA), mb = (md && md.m === gmMonth() ? md.b || 0 : 0) + MCD.b, ln = md && md.m === gmMonth() ? md.local || 0 : 0;
    var box = G.el('div', { 'class': 'sl mn', 'data-glide': 'music' }, [G.el('div', { 'class': 'slg' }), head, quick, list,
      G.el('div', { 'class': 'slinfo', text: (LM.el ? '저장된 곡으로 재생 중 · ' : '') + '이번 달 음악 데이터 ' + gmMb(mb) + (ln ? ' · 저장된 곡으로 ' + ln + '번' : '') })]);
    var scrim = G.el('div', { 'class': 'sls', 'data-glide': 'music' });
    scrim.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); mpSleepClose(); }, true);
    MP.sl = { box: box, scrim: scrim };
    MP.el.appendChild(scrim); MP.el.appendChild(box);
    lastGeom = ''; reportGeom();
  }
  // ---- 곡 정보 · 댓글: 가사 창과 같은 전체 창 (유튜브 next 응답에서) ----
  var MPX = { vid: '', data: null, p: null };
  function mpNextData(v) {
    if (MPX.vid === v && MPX.p) return MPX.p;
    MPX.vid = v; MPX.data = null;
    MPX.p = yti('next', { videoId: v }).then(function (j) {
      var d = { facts: [], desc: '', ctok: null, date: '' };
      (function walk(o, depth) {
        if (!o || typeof o !== 'object' || depth > 30) return;
        if (o.factoidRenderer) { var fv = recText(o.factoidRenderer.value), fl = recText(o.factoidRenderer.label); if (fv && !d.facts.some(function (f) { return f[1] === fl; })) d.facts.push([fv, fl]); }
        if (o.attributedDescriptionBodyText && !d.desc) d.desc = recText(o.attributedDescriptionBodyText);
        if (o.continuationCommand && !d.ctok && /^Eg0S/.test(o.continuationCommand.token || '')) d.ctok = o.continuationCommand.token;
        if (o.contextualInfo && !d.ccount) d.ccount = recText(o.contextualInfo);
        for (var k in o) walk(o[k], depth + 1);
      })(j, 0);
      return d;
    }, function (e) { MPX.p = null; throw e; });
    return MPX.p;
  }
  function mpPanel(title, sub) {
    lyClose();
    var body = G.el('div', { 'class': 'lyb px' }, [G.el('div', { 'class': 'lyn', text: '불러오는 중…' })]);
    var close = G.el('button', { type: 'button', 'class': 'ib', 'aria-label': '닫기' }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon('down') + '")' })]);
    close.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); lyClose(); }, true);
    LY.el = G.el('div', { 'class': 'ly', 'data-glide': 'music' }, [G.el('div', { 'class': 'lyh' }, [G.el('div', {}, [G.el('b', { text: title }), G.el('span', { text: sub || '' })]), close]), body]);
    LY.vid = mpVid(); LY.lines = null;
    MP.el.appendChild(LY.el);
    lastGeom = ''; reportGeom();
    return body;
  }
  function mpInfoPanel() {
    var v = mpVid(), info = mpInfo(v), body = mpPanel(info.title || '곡 정보', info.artist || '');
    mpNextData(v).then(function (d) {
      if (LY.vid !== v || !LY.el) return;
      recClear(body);
      var facts = G.el('div', { 'class': 'pxf' });
      d.facts.forEach(function (f) { facts.appendChild(G.el('div', {}, [G.el('b', { text: f[0] }), G.el('span', { text: f[1] })])); });
      body.appendChild(facts);
      if (d.desc) body.appendChild(G.el('pre', { 'class': 'pxd', text: d.desc }));
    }, function () { recClear(body); body.appendChild(G.el('div', { 'class': 'lyn', text: '정보를 받지 못했어요' })); });
  }
  // ---- 댓글 창 (2026-11-23 사용자: "좋아요 옆 댓글, 누르면 아래 창에 노래 댓글만, 모션은 유튜브 앱처럼") ----
  // 유튜브 앱: 영상(여기선 앨범) 바로 아래부터 화면 끝까지 올라오는 창, 뒤는 어둡게 하지 않음. 손잡이·머리를 끌면 손가락을 따라 내려가고
  // 빠르게 내리거나 4분의 1 넘게 내리면 닫힘, 아니면 제자리. 목록이 맨 위일 때 아래로 끌어도 같음. 정렬 인기순·최신순(첫 쪽 토큰의 정렬 값 csFlip)
  var CMS = null;
  function mpCmCount(v) {
    if (!MP.cmT) return;
    MP.cmT.textContent = '댓글'; MP.cmb.setAttribute('aria-label', '댓글');
    mpNextData(v).then(function (d) { if (mpVid() === v && d.ccount) { MP.cmT.textContent = /댓글/.test(d.ccount) ? d.ccount : '댓글 ' + d.ccount; MP.cmb.setAttribute('aria-label', MP.cmT.textContent); } }, function () { /* ignore */ });
  }
  function mpCmClose(fast) {
    var c = CMS; if (!c) return; CMS = null;
    lastGeom = ''; G.setTimeout.call(W, reportGeom, 0);
    var el = c.el;
    el.style.transition = 'transform ' + (fast ? 150 : 220) + 'ms cubic-bezier(.4,0,1,1)';
    el.style.transform = 'translateY(100%)';
    G.setTimeout.call(W, function () { el.remove(); }, 260);
  }
  function mpCmTok(tok, vid, sort) {
    if (sort !== 'new') return tok;
    var old = CS.vid; CS.vid = vid;
    try { return csFlip(tok) || tok; } catch (e) { return tok; } finally { CS.vid = old; }
  }
  function mpComments() {
    if (CMS) { mpCmClose(); return; }
    lyClose(); if (MP.sl) mpSleepClose();
    var v = mpVid();
    // 앨범 바로 아래부터 (너무 낮거나 높으면 화면의 30~48% 지점)
    var H = MP.el.clientHeight || innerHeight, ar = MP.art.getBoundingClientRect(), er = MP.el.getBoundingClientRect();
    var top = Math.round(Math.min(H * 0.48, Math.max(H * 0.3, ar.bottom - er.top)));
    var cnt = G.el('span', { text: '' });
    var close = G.el('button', { type: 'button', 'class': 'cmx', 'aria-label': '닫기' }, [G.el('i')]);
    close.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); mpCmClose(); }, true);
    var head = G.el('div', { 'class': 'cmhd' }, [G.el('div', { 'class': 'cmg' }), G.el('div', { 'class': 'cmt' }, [G.el('b', { text: '댓글' }), cnt, close])]);
    var sortBar = G.el('div', { 'class': 'cmso' });
    var body = G.el('div', { 'class': 'cmbd' });
    var el = G.el('div', { 'class': 'cms', 'data-glide': 'music', role: 'dialog', style: 'top:' + top + 'px' }, [head, sortBar, body]);
    var c = CMS = { el: el, body: body, vid: v, sort: 'top', more: null, busy: false, gen: 0 };
    var note = function (t) { recClear(body); body.appendChild(G.el('div', { 'class': 'cmn', text: t })); };
    var row = function (cr) {
      var th = cr.authorThumbnail && cr.authorThumbnail.thumbnails, img = th && th.length ? th[0].url : '';
      var p = G.el('p', { text: recText(cr.contentText) });
      p.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); p.classList.toggle('open'); }, true);
      var likes = recText(cr.voteCount), reps = cr.replyCount ? String(cr.replyCount) : '';
      return G.el('div', { 'class': 'cmr' }, [G.el('img', { src: recUrl(img), alt: '', loading: 'lazy' }), G.el('div', {}, [
        G.el('small', { text: recText(cr.authorText) + ' · ' + recText(cr.publishedTimeText) }), p,
        G.el('div', { 'class': 'cmf' }, [G.el('i'), G.el('span', { text: likes || '' })])])]);
    };
    // 답글 (2026-11-26 사용자: 음악 댓글에서 답글이 안 보임): 댓글 아래 '답글 N개 ⌄' → 그 자리에 펼침, 더 있으면 '답글 더보기', 다시 누르면 접힘 (유튜브 앱처럼)
    var repTok = function (o) { var m = o && JSON.stringify(o).match(/"(?:token|continuation)":"([^"]+)"/); return m ? m[1] : null; };
    var thread = function (th) {
      var cr = th.comment && th.comment.commentRenderer; if (!cr) return null;
      var wrap = G.el('div', { 'class': 'cmth' }, [row(cr)]);
      var tok = repTok(th.replies), n = cr.replyCount ? String(cr.replyCount) : '';
      if (!tok) return wrap;
      var box = G.el('div', { 'class': 'cmrp', hidden: '' }), got = false, more = null, busy = false;
      var label = '답글 ' + (n ? n + '개' : '보기');
      var btn = G.el('button', { type: 'button', 'class': 'cmrb' }, [G.el('i'), G.el('span', { text: label })]);
      var fetchRep = function (t, moreBtn) {
        if (busy) return; busy = true;
        var ld = G.el('div', { 'class': 'cmrl', text: '불러오는 중…' }); box.appendChild(ld);
        yti('next', { continuation: t }).then(function (j) {
          busy = false; ld.remove(); if (moreBtn) moreBtn.remove(); more = null;
          if (CMS !== c) return;
          var k = 0;
          (function walk(o, depth) {
            if (!o || typeof o !== 'object' || depth > 30) return;
            if (o.commentRenderer) { box.appendChild(row(o.commentRenderer)); k++; return; }
            if (o.continuationItemRenderer) { more = repTok(o.continuationItemRenderer); return; }
            for (var key in o) walk(o[key], depth + 1);
          })(j, 0);
          if (!k && !box.querySelector('.cmr')) box.appendChild(G.el('div', { 'class': 'cmrl', text: '답글을 받지 못했어요' }));
          if (more) {
            var mb = G.el('button', { type: 'button', 'class': 'cmrb' }, [G.el('i'), G.el('span', { text: '답글 더보기' })]);
            var mt = more;
            mb.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fetchRep(mt, mb); }, true);
            box.appendChild(mb);
          }
        }, function () { busy = false; ld.textContent = '답글을 받지 못했어요'; });
      };
      btn.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation(); 
        var open = box.hidden;
        box.hidden = !open; btn.classList.toggle('open', open);
        btn.lastChild.textContent = open ? '답글 숨기기' : label;
        if (open && !got) { got = true; fetchRep(tok, null); }
      }, true);
      wrap.appendChild(btn); wrap.appendChild(box);
      return wrap;
    };
    var load = function (tok, first) {
      if (!tok || c.busy) return; c.busy = true;
      var gen = c.gen;
      yti('next', { continuation: first ? mpCmTok(tok, v, c.sort) : tok }).then(function (j) {
        c.busy = false;
        if (CMS !== c || gen !== c.gen) return;
        if (first) recClear(body);
        var n = 0; c.more = null;
        (function walk(o, depth) {
          if (!o || typeof o !== 'object' || depth > 30) return;
          if (o.commentThreadRenderer) { var tw = thread(o.commentThreadRenderer); if (tw) { body.appendChild(tw); n++; } return; }
          if (o.commentRenderer) { body.appendChild(row(o.commentRenderer)); n++; return; }
          if (o.continuationItemRenderer) { var ce = JSON.stringify(o.continuationItemRenderer).match(/"token":"([^"]+)"/); if (ce) c.more = ce[1]; return; }
          for (var k in o) walk(o[k], depth + 1);
        })(j, 0);
        if (first && !n) note('댓글이 없거나 꺼져 있어요');
      }, function () { c.busy = false; if (CMS === c && first) note('댓글을 받지 못했어요'); });
    };
    var start = function () {
      c.gen++; c.busy = false; c.more = null; body.scrollTop = 0;
      note('불러오는 중…');
      mpNextData(v).then(function (d) {
        if (CMS !== c) return;
        cnt.textContent = d.ccount || '';
        if (d.ctok) load(d.ctok, true); else note('댓글이 없거나 꺼져 있어요');
      }, function () { if (CMS === c) note('댓글을 받지 못했어요'); });
    };
    [['top', '인기순'], ['new', '최신순']].forEach(function (o) {
      var bt = G.el('button', { type: 'button', 'aria-pressed': String(o[0] === 'top'), text: o[1] });
      bt.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (c.sort === o[0]) return;
        c.sort = o[0];
        [].forEach.call(sortBar.children, function (x) { x.setAttribute('aria-pressed', String(x === bt)); });
        start();
      }, true);
      sortBar.appendChild(bt);
    });
    body.addEventListener('scroll', function () { if (c.more && body.scrollTop + body.clientHeight > body.scrollHeight - 500) load(c.more, false); }, { passive: true });
    // 끌어서 닫기 (유튜브 앱처럼 손가락을 따라감)
    var y0 = null, dy = 0, drag = false, fromBody = false, lastY = 0, lastT = 0, vel = 0;
    el.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { y0 = null; return; }
      fromBody = !!(e.target.closest && e.target.closest('.cmbd'));
      if (fromBody && body.scrollTop > 0) { y0 = null; return; }
      if (e.target.closest && e.target.closest('.cmso, .cmx')) { y0 = null; return; }
      y0 = lastY = e.touches[0].clientY; lastT = Date.now(); dy = 0; drag = false; vel = 0;
    }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (y0 === null) return;
      var y = e.touches[0].clientY, d = y - y0, now = Date.now();
      if (!drag) {
        if (fromBody && d < 0) { y0 = null; return; } // 위로 = 목록 스크롤
        if (Math.abs(d) < 6) return;
        drag = true; el.style.transition = 'none';
      }
      if (e.cancelable) e.preventDefault();
      dy = Math.max(0, d);
      if (now > lastT) { vel = (y - lastY) / (now - lastT); lastY = y; lastT = now; }
      el.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: false });
    var end = function () {
      if (y0 === null) return;
      y0 = null;
      if (!drag) return;
      drag = false;
      var h = el.offsetHeight || 1;
      if (dy > h * 0.25 || vel > 0.6) {
        CMS = null; lastGeom = ''; G.setTimeout.call(W, reportGeom, 0);
        var ms = Math.max(120, Math.min(260, (h - dy) / Math.max(vel, 1.2)));
        el.style.transition = 'transform ' + Math.round(ms) + 'ms cubic-bezier(.2,0,.4,1)';
        el.style.transform = 'translateY(' + (h + 20) + 'px)';
        G.setTimeout.call(W, function () { el.remove(); }, ms + 40);
      } else {
        el.style.transition = 'transform 220ms cubic-bezier(.2,0,0,1)';
        el.style.transform = 'translateY(0)';
      }
    };
    el.addEventListener('touchend', end, { passive: true });
    el.addEventListener('touchcancel', end, { passive: true });
    MP.el.appendChild(el);
    // 아래에서 올라옴 (약 0.28초 감속)
    el.style.transform = 'translateY(100%)';
    void el.offsetHeight;
    el.style.transition = 'transform 280ms cubic-bezier(.2,0,0,1)';
    el.style.transform = 'translateY(0)';
    lastGeom = ''; reportGeom();
    start();
  }
  // ---- 가사 미리보기: 곡이 바뀌면 가사를 찾아 둠(LRCLIB, 이 폰에 보관), 시간 가사는 앞·지금·다음 줄 ----
  function lpLoad(vid) {
    if (MP.lpVid === vid) return;
    MP.lpVid = vid; MP.lpData = null; MP.lpDone = false;
    lpDraw();
    if (S().musicLyrics === false) return;
    var c = lyCacheGet(vid);
    if (c) { MP.lpData = c.none ? null : c; MP.lpDone = true; lpDraw(); return; }
    var v = mpVideo(), dur = v && isFinite(v.duration) ? v.duration : 0;
    G.setTimeout.call(W, function () {
      if (MP.lpVid !== vid) return;
      var vv = mpVideo(), d2 = vv && isFinite(vv.duration) ? vv.duration : dur;
      lyFetch(mpInfo(vid), d2).then(function (r) { lyCacheSet(vid, r || { none: true }); if (MP.lpVid === vid) { MP.lpData = r; MP.lpDone = true; lpDraw(); } }, function () { if (MP.lpVid === vid) MP.lpDone = true; });
    }, 1500); // 곡 길이를 알 때까지 잠깐 기다림 (같은 제목의 다른 곡을 고르지 않게)
  }
  function lpDraw() {
    if (!MP.lp) return;
    var ps = MP.lp.children, d = MP.lpData, i;
    // 칸이 넉넉하면 앞뒤 두 줄씩 (5줄), 좁으면 3줄
    if (!d) { MP.lp.classList.add('empty'); for (i = 0; i < 5; i++) ps[i].textContent = ''; return; }
    MP.lp.classList.remove('empty');
    var lines = d.lines || (d.lines = lyParse(d.synced));
    if (!lines) { var pl = String(d.plain || '').split('\n').filter(function (x) { return x.trim(); }); for (i = 0; i < 5; i++) ps[i].textContent = pl[i] || ''; MP.lp.classList.add('plain'); return; }
    MP.lp.classList.remove('plain');
    var k = lyIdx(lines, lyNowT(mpVideo()));
    if (k === MP.lpK && ps[2].textContent) return;
    MP.lpK = k;
    var txt = function (n) { return n >= 0 && n < lines.length ? (lines[n].x || '♪') : ''; };
    var c = k < 0 ? 0 : k;
    for (i = 0; i < 5; i++) ps[i].textContent = txt(c - 2 + i);
    if (k < 0) { ps[0].textContent = ''; ps[1].textContent = ''; }
    ps[2].classList.toggle('dim', k < 0);
    MP.lp.classList.remove('roll'); void MP.lp.offsetWidth; MP.lp.classList.add('roll');
  }
  // 가사 칸: 시간 가사 = 모든 줄, 지금 줄을 칸 30% 자리에 두고 굴림(줄 바뀔 때만 위치 계산) / 시간 없는 가사 = 앞부분 / 가사 없음·가사 끔 = 다음 곡 몇 개 / 찾는 중 = 비움
  function lyrDraw() {
    var box = MP.lyr, inn = MP.lyrIn; if (!box || !box.offsetParent) return;
    var d = MP.lpData, lines = d && (d.lines || (d.lines = lyParse(d.synced))), i;
    var mode = d ? (lines ? 'sync' : 'plain') : MP.lpDone || S().musicLyrics === false ? 'nq' : 'wait';
    var nx = mode === 'nq' ? QU.items.slice(0, 8) : [], h = box.clientHeight;
    var key = mode + '|' + (mode === 'nq' ? nx.map(function (x) { return x.id; }).join() : MP.lpVid) + '|' + Math.round(h / 8);
    if (box.getAttribute('data-k') !== key) {
      box.setAttribute('data-k', key); box.className = 'lyr ' + mode; MP.lyrK = -2;
      while (inn.firstChild) inn.removeChild(inn.firstChild);
      inn.style.transition = 'none'; inn.style.transform = ''; inn.style.paddingTop = mode === 'sync' ? Math.round(h * 0.3) + 'px' : '';
      if (mode === 'sync') lines.forEach(function (l) { inn.appendChild(G.el('p', { text: l.x || '♪' })); });
      else if (mode === 'plain') String(d.plain || '').split('\n').filter(function (x) { return x.trim(); }).slice(0, 60).forEach(function (x) { inn.appendChild(G.el('p', { text: x })); });
      else if (nx.length) {
        var s = mpSession();
        inn.appendChild(G.el('small', { text: '다음 곡' }));
        nx.forEach(function (it) {
          var si = (s && s.items.filter(function (x) { return x.id === it.id; })[0]) || it;
          inn.appendChild(G.el('p', {}, [G.el('b', { text: koGet(si.title, si.artist) || si.title || it.title || '' }), G.el('span', { text: si.artist || it.ch || '' })]));
        });
      }
      void inn.offsetHeight; inn.style.transition = '';
    }
    if (mode !== 'sync') return;
    var k = lyIdx(lines, lyNowT(mpVideo()));
    if (k === MP.lyrK) return;
    var ps = inn.children;
    if (ps[MP.lyrK]) ps[MP.lyrK].classList.remove('on');
    MP.lyrK = k;
    if (k < 0 || !ps[k]) { inn.style.transform = ''; return; }
    ps[k].classList.add('on');
    inn.style.transform = 'translateY(' + -(ps[k].offsetTop - Math.round(h * 0.3)) + 'px)';
  }
  function gmToastPlayer(text) { try { hint(text, 2200); } catch (e) { /* ignore */ } }
  function mpVideo() { if (LM.el) return LM.el; var p = mainPlayer(); return p && p.querySelector('video'); }
  function mpFmt(t) { return sbFmt(t || 0); }
  function mpDraw(t, d) {
    var f = d > 0 ? Math.max(0, Math.min(1, t / d)) : 0;
    MP.fi.style.width = (f * 100) + '%'; MP.kn.style.left = (f * 100) + '%';
    MP.t1.textContent = mpFmt(t); MP.t2.textContent = d > 0 ? mpFmt(d) : '';
    if (MP.disc) MP.disc.style.setProperty('--p', f.toFixed(4)); // 원판 둘레 진행 링
  }
  // 반복 설정은 세션과 따로 기억 (세션을 지워도 사용자가 고른 반복은 남게 — 독립 검토 반영)
  function mpRepeatMode() { var r = gmLsGet('glide:gmRepeat'); return r === 'one' || r === 'off' ? r : 'all'; }
  function mpRepeat() {
    var cur = mpRepeatMode(), next = cur === 'all' ? 'one' : cur === 'one' ? 'off' : 'all';
    gmLsSet('glide:gmRepeat', next);
    MP.repVid = ''; // (2026-11-30 폰) 예전에 한 곡 반복을 걸었던 곡에 돌아와 다시 누르면 안 걸렸음. (예전엔 가사 칸과 같은 MP.lpVid 를 써서 한 곡 반복이면 가사가 안 바뀌었음 — 독립 검토)
    gmToastPlayer(next === 'all' ? '전체 반복' : next === 'one' ? '한 곡 반복' : '반복 안 함');
    mpTick(); mpMediaPoke();
  }
  var MP_MODE_NAME = { all: '전체 반복', one: '한 곡 반복', shuf: '셔플', off: '반복 안 함' };
  function mpModeOf(s, rep) { rep = rep || mpRepeatMode(); return rep !== 'all' ? rep : s && s.shuffle ? 'shuf' : 'all'; }
  function mpModeNext() {
    var s = mpSession(), cur = mpModeOf(s);
    var nx = cur === 'all' ? 'one' : cur === 'one' ? (s ? 'shuf' : 'off') : cur === 'shuf' ? 'off' : 'all';
    gmLsSet('glide:gmRepeat', nx === 'shuf' ? 'all' : nx);
    MP.repVid = '';
    if (s && !!s.shuffle !== (nx === 'shuf')) mpShuffle(true);
    gmToastPlayer(nx === 'shuf' ? '셔플 재생' : nx === 'off' && mpRadioOn(mpSession()) ? '반복 안 함 · 끝나면 비슷한 곡' : MP_MODE_NAME[nx]);
    mpTick(); mpMediaPoke();
  }
  function mpShuffle(quiet) {
    var s = mpSession(); if (!s) return;
    s.shuffle = !s.shuffle;
    var cur = mpVid();
    // 남은 곡(대기열)을 섞거나 원래 순서로
    var rest = QU.items.slice();
    if (s.shuffle) rest = gmShuffle(rest);
    else {
      // 원래 순서로: 지금 곡 다음부터 원래 순서, 지금 곡 앞에 있던 곡은 그 뒤로 (스포티파이처럼 지금 자리에서 이어짐). 원래 목록에 없던 곡(다음에 재생·비슷한 곡)은 맨 뒤
      var order = (s.orig || s.items).map(function (x) { return x.id; }), n = order.length, ci = order.indexOf(cur);
      var pos = function (x) { var i = order.indexOf(x.id); return i < 0 ? 1e6 + rest.indexOf(x) : ci < 0 ? i : (i - ci + n) % n; };
      rest.sort(function (a, b) { return pos(a) - pos(b); });
    }
    // 세션 순서(전체 반복·막대 옆 곡에 씀)도 지금 보이는 순서로
    var ii = s.items.map(function (x) { return x.id; }).indexOf(cur);
    if (ii >= 0) s.items = s.items.slice(0, ii + 1).concat(rest.map(function (q) { return { id: q.id, title: q.title, artist: q.ch }; }));
    gmLsSet(GM_KEY, s);
    gmQSend('queueSet', { items: rest });
    if (quiet !== true) gmToastPlayer(s.shuffle ? '셔플 켜짐' : '셔플 꺼짐');
    mpTick();
  }
  function mpNext() {
    if (QU.items.length) { quAdvance('음악 다음'); return; }
    var s = mpSession(); if (!s || !s.items.length) return;
    // 마지막 곡: 비슷한 곡 이어 듣기(검색 한 곡 · 반복 끈 목록) → 찾는 대로 이어서 재생
    if (mpRadioOn(s)) {
      gmToastPlayer(RADIO.busy ? '비슷한 곡을 찾는 중이에요' : '비슷한 곡을 찾지 못했어요 · 잠시 뒤 다시 찾아볼게요');
      if (!RADIO.busy) { RADIO.fails = 0; RADIO.tried = {}; mpRadioTick(true); }
      return;
    }
    if (s.single) { gmToastPlayer('마지막 곡이에요'); return; }
    // 전체 반복이면 처음부터, 아니면 그대로 (독립 검토 반영). 셔플이면 돌 때마다 새로 섞음 (지금 곡은 맨 뒤로 — 같은 곡 연달아 X)
    if (mpRepeatMode() !== 'all') { gmToastPlayer('마지막 곡이에요'); return; }
    var cur = mpVid();
    if (s.shuffle && s.items.length > 2) { var sh = gmShuffle(s.items.filter(function (x) { return x.id !== cur; })); s.items = sh.concat(s.items.filter(function (x) { return x.id === cur; })); }
    var first = s.items[0];
    s.played = []; gmLsSet(GM_KEY, s);
    gmQSend('queueSet', { items: s.items.slice(1).map(function (x) { return { id: x.id, title: x.title, ch: x.artist }; }) });
    if (first.id !== cur) navigateTo('/watch?v=' + first.id + '&glide_music=1');
    else if (LM.el) { MPG.until = 0; LM.el.currentTime = 0; LM.el.play().catch(function () {}); }
    else { var p = mainPlayer(), v = mpVideo(); if (p && v) loopBack(p, v); } // 한 곡짜리 세션: 끝나서 멈춘 영상을 다시 재생
  }
  function mpPrev() {
    var v = mpVideo();
    if (v && v.currentTime > 3) { MPG.until = 0; v.currentTime = 0; if (v.paused) { var pp = !LM.el && mainPlayer(); try { if (pp && pp.playVideo) pp.playVideo(); else { var r = v.play(); if (r && r.catch) r.catch(function () {}); } } catch (e) { /* ignore */ } } return; }
    var s = mpSession(); if (!s) return;
    // 이전 곡 = 실제로 들은 순서에서 앞 곡 (셔플을 바꿔도 맞게). 지금 곡은 대기열 맨 앞으로, 이전 곡은 대기열에서 뺌 (독립 검토 반영)
    var cur = mpVid(), pl = (s.played || []).slice();
    if (pl.length && pl[pl.length - 1] === cur) pl.pop();
    var prev = pl.pop();
    if (!prev) { MPG.until = 0; if (v) v.currentTime = 0; return; }
    s.played = pl; gmLsSet(GM_KEY, s);
    var now = mpInfo(cur);
    gmQSend('queueSet', { items: [{ id: cur, title: now.title, ch: now.artist }].concat(QU.items.filter(function (x) { return x.id !== prev && x.id !== cur; })) });
    navigateTo('/watch?v=' + prev + '&glide_music=1');
  }
  // ---- 곡 위치 지키기 (음악만, 2026-11-23 사용자: "잘 듣다가 앱에 들어가면 가끔 노래가 처음으로") ----
  // 페이지를 새로 불러오거나(렌더러 재시작·테마·복구) 유튜브가 같은 곡을 다시 받으면(emptied·loadstart) 위치가 0이 됨.
  // 음악은 이어보기 위치를 쓰지 않아(기록 분리) 그대로 처음부터 재생됐음 → 마지막 위치를 기억해 두었다가 그 경우에만 되돌림.
  // 사용자가 처음으로 돌린 것(이전 버튼·진행 막대)은 되돌림을 바로 끔(MPG.until = 0): 곡을 넘긴 뒤 15초 안에 ⏮ 를 누르면 다시 받기 신호 뒤로 보고 원래 자리로 되돌렸음 (폴드2 2026-11-30). 곡 끝 근처·광고 중은 제외
  var GM_POS = 'glide:gmPos';
  var MPG = { vid: '', t: 0, saveAt: 0, el: null, doc: {}, back: 0, from: 0, until: 0 };
  function mpgAd() { var p = mainPlayer(); return !!(p && p.classList && p.classList.contains('ad-showing')); }
  function mpgSeek(t) {
    if (LM.el) { try { LM.el.currentTime = t; } catch (e) { /* ignore */ } return; }
    var p = mainPlayer();
    try { if (p && p.seekTo) p.seekTo(t, true); else { var v = p && p.querySelector('video'); if (v) v.currentTime = t; } } catch (e) { /* ignore */ }
  }
  function mpgTick(on) {
    if (!on) return;
    var vid = mpVid(), v = mpVideo();
    if (!vid || !v) return;
    if (MPG.el !== v) {
      MPG.el = v;
      ['emptied', 'loadstart'].forEach(function (t) {
        v.addEventListener(t, function () { if (MPG.vid && MPG.vid === mpVid() && MPG.t > 5) { MPG.back = Date.now(); MPG.from = MPG.t; MPG.until = Date.now() + 15000; } });
      });
    }
    var t = v.currentTime || 0, d = isFinite(v.duration) ? v.duration : 0, now = Date.now();
    if (MPG.vid !== vid) {
      MPG.vid = vid; MPG.t = 0; MPG.until = 0;
      // 이 페이지에서 처음 보는 곡인데 방금(20분 안) 듣던 곡이면 = 페이지를 새로 불러온 것 → 그 위치로
      if (!MPG.doc[vid]) {
        MPG.doc[vid] = 1;
        var sp = gmLsGet(GM_POS);
        if (sp && sp.vid === vid && now - sp.at < 20 * 60000 && sp.t > 5 && (!sp.d || sp.t < sp.d - 5)) { MPG.from = sp.t; MPG.until = now + 25000; }
      }
    }
    if (MPG.until) {
      if (now > MPG.until) MPG.until = 0;
      else if (!mpgAd() && d > 0 && t < 3 && MPG.from < d - 3) {
        MPG.until = 0;
        mpgSeek(MPG.from);
        log('info', '곡이 처음으로 돌아가 들던 자리로 되돌림 (' + Math.round(MPG.from) + '초) [' + vid + ']');
        return;
      } else if (t >= 3 && Math.abs(t - MPG.from) < 4) MPG.until = 0; // 이미 그 자리
    }
    if (!v.paused && !mpgAd() && t > 0) {
      MPG.t = t;
      if (now - MPG.saveAt > 2000) { MPG.saveAt = now; gmLsSet(GM_POS, { vid: vid, t: Math.floor(t), d: Math.floor(d), at: now }); }
    }
  }
  // ---- 재생할 수 없는 곡 건너뛰기 (음악만, 2026-11-30 폰: 차트의 'BANG BANG' 같은 곡은 모바일 유튜브에서 '동영상을 재생할 수 없음'(UNPLAYABLE).
  // 앱 안 이동이면 플레이어가 앞 곡에 멈춘 채(상태 5) 아무것도 안 나와 '다음 곡이 안 된다'로 보였음) → 한 번 다시 불러 보고, 그래도 안 되면 다음 곡으로.
  // 한 번 안 된 곡은 7일 기억해 바로 넘김. 1분에 5번까지만(끝없이 넘기지 않게). 저장된 곡(파일 재생)은 해당 없음
  var GM_BAD = 'glide:gmBad';
  var MPU = { vid: '', since: 0, tried: false, skips: 0, skipAt: 0, alt: {}, altBusy: '', altErr: {} };
  function mpBadList() { var o = gmLsGet(GM_BAD) || {}, now = Date.now(), out = {}; for (var k in o) if (now - o[k] < 7 * 864e5) out[k] = o[k]; return out; }
  function mpBadTick(on) {
    if (!on || LM.el || G.inAd() || navigator.onLine === false) { MPU.vid = ''; return; }
    var u = mpVid(), p = mainPlayer();
    if (!u || !p) return;
    if (u !== MPU.vid) { MPU.vid = u; MPU.since = Date.now(); MPU.tried = false; }
    var d = {}, pr = null; try { d = p.getVideoData() || {}; pr = p.getPlayerResponse && p.getPlayerResponse(); } catch (e) { /* ignore */ }
    var mine = pr && (pr.videoDetails ? pr.videoDetails.videoId === u : d.video_id === u);
    var ps = mine && pr.playabilityStatus, bad = !!(ps && /^(UNPLAYABLE|LOGIN_REQUIRED|AGE_CHECK_REQUIRED|CONTENT_CHECK_REQUIRED)$/.test(ps.status || ''));
    var known = !!mpBadList()[u], age = Date.now() - MPU.since;
    var stuck = d.video_id && d.video_id !== u && age > 2500; // 주소는 새 곡인데 플레이어는 앞 곡
    if (!bad && !known && stuck && !MPU.tried) { MPU.tried = true; MPU.since = Date.now(); log('info', '플레이어가 앞 곡에 멈춰 있어 다시 불러옴 [' + u + ']'); try { p.loadVideoById(u); } catch (e) { /* ignore */ } return; }
    if (!(bad || known || (stuck && MPU.tried && age > 4000))) return;
    if ((bad || known) && !MPU.alt[u]) {
      var alt = gmAltGet(u);
      if (alt) { mpAltGo(u, alt); return; }
      if (alt === undefined && !(MPU.altErr[u] && Date.now() - MPU.altErr[u] < 60000)) {
        if (MPU.altBusy !== u) { MPU.altBusy = u; mpAltFind(u).then(function (id) { MPU.altBusy = ''; gmAltSet(u, id); if (!id) log('info', '막힌 곡의 다른 영상을 찾지 못함 [' + u + ']'); if (id && mpVid() === u) mpAltGo(u, id); }, function () { MPU.altBusy = ''; MPU.altErr[u] = Date.now(); }); }
        return; // 찾는 동안은 넘기지 않음
      }
    }
    if ((bad || known) && MPU.alt[u]) gmAltSet(MPU.alt[u], ''); // 대신 고른 영상도 막혔으면 그 짝은 잊음
    if (Date.now() - MPU.skipAt > 60000) MPU.skips = 0;
    if (MPU.skips >= 5 || MPU.dead === u) return;
    if (!QU.items.length && mpRepeatMode() !== 'all') { MPU.dead = u; gmToastPlayer('재생할 수 없는 곡이에요'); return; }
    MPU.skips++; MPU.skipAt = Date.now(); MPU.vid = '';
    if (!known && bad) { var bl = mpBadList(); bl[u] = Date.now(); gmLsSet(GM_BAD, bl); }
    log('warn', '재생할 수 없는 곡이라 다음 곡으로 [' + u + '] ' + ((ps && (ps.reason || ps.status)) || (known ? '전에도 안 됨' : '플레이어가 곡을 못 불러옴')));
    gmToastPlayer('재생할 수 없는 곡이라 다음 곡으로 넘겼어요');
    mpNext();
  }
  function mpTick() {
    try { lmSync(); } catch (e) { /* ignore */ }
    // 저장된 곡을 곡 정보보다 먼저 틀면(위젯 ▶ 로 새로 불러온 화면, 세션이 24시간 지난 곡) 제목이 'YouTube'로 알려졌음 (2026-12-12 폰) → 플레이어가 곡 정보를 알면 다시 알림
    try { if (LM.el && LM.repVid === LM.vid && (!LM.repTitle || LM.repTitle === 'YouTube') && (LM.repTry = (LM.repTry || 0) + 1) < 60) lmReport(); else if (!LM.el) LM.repTry = 0; } catch (e) { /* ignore */ }
    var on = mpIsMusic();
    try { mpgTick(on); } catch (e) { /* ignore */ }
    try { mpBadTick(on); } catch (e) { /* ignore */ }
    try { mpRadioTick(on); } catch (e) { /* ignore */ }
    try { mpAudTick(on); } catch (e) { /* ignore */ }
    try { eqTick(on); } catch (e) { /* ignore */ }
    var h = document.documentElement;
    if (h) { if (on) h.setAttribute('data-glide-music', ''); else h.removeAttribute('data-glide-music'); }
    if (on !== MP.on) { MP.on = on; MP.showVideo = false; mpMediaPoke(); }
    // 뮤직비디오 보기는 그 곡을 듣는 동안만: 다른 곡으로 넘어가면 풂 (예전엔 안 풀려서, 나중에 그 곡이 다시 나오면 턴테이블 대신 보통 화질 영상으로 재생됐음 — 폴드2 2026-11-30)
    if (h && mpVid() && h.hasAttribute('data-glide-mv') && h.getAttribute('data-glide-mv') !== mpVid()) h.removeAttribute('data-glide-mv');
    var mvNow = !!(h && mpVid() && h.getAttribute('data-glide-mv') === mpVid() && mpSession());
    var appOn = on || mvNow; // 뮤직비디오 보기: 음악 세션 안의 곡이면 앱에는 계속 음악
    if (appOn !== MP.sentOn) { MP.sentOn = appOn; G.send('musicMode', { on: appOn }); } // 페이지가 새로 떠도 한 번은 알림
    // (음악·동영상 대기열은 앱이 따로 저장 — 예전의 '음악이 아닌 영상을 열면 음악 대기열 비우기'는 필요 없어 뺌, 2026-11-23)
    // 한 곡 반복 = 기존 반복 재생(LP). 화면이 안 보일 때(작은 창·전체화면·영상 보기)도 곡이 바뀌면 다시 걸고, 앱 빠른 메뉴의 반복 표시도 맞춤.
    // 같은 곡에서 사용자가 빠른 메뉴로 반복을 끄면 다시 켜지 않음 (독립 검토 반영)
    var rep0 = mpRepeatMode(), cur0 = mpVid();
    if (cur0 !== MP.lpSeen) { MP.lpSeen = cur0; if (MP.repVid && MP.repVid !== cur0) MP.repVid = ''; }
    if (on && rep0 === 'one' && MP.repVid !== cur0) { LP.on = true; LP.vid = cur0; LP.music = true; MP.repVid = cur0; loopReport(); }
    if ((!on || rep0 !== 'one') && LP.music) { LP.music = false; MP.repVid = ''; if (LP.on) { LP.on = false; loopReport(); } }
    // 들은 순서 기록 (이전 곡)
    if (on && cur0) { var sp = mpSession(); if (sp) { sp.played = sp.played || []; if (sp.played[sp.played.length - 1] !== cur0) { sp.played.push(cur0); sp.played = sp.played.slice(-200); gmLsSet(GM_KEY, sp); } } }
    var pip = h.classList.contains('glide-pip');
    var show = on && !MP.showVideo && !inFull() && !pip;
    if (!show) { if (MP.el && !MP.el.hidden) { MP.el.hidden = true; reportGeom(); } if (on && MP.showVideo && !inFull() && !pip) mpVideoBack(); else if (MP.back) { MP.back.remove(); MP.back = null; } return; }
    if (MP.back) { MP.back.remove(); MP.back = null; }
    mpBuild();
    MP.el.hidden = false;
    // 원판 크기: 위 줄·가사 칸(최소 3줄 84px)·제목·진행 막대·조작 줄을 뺀 키에 맞춤. 원판은 위 줄 바로 아래, 남는 키는 원판과 제목 사이 가사 칸 몫
    //  (2026-12-13 사용자 "재생 막대·제목·가사를 위로, 공간 활용" — 예전엔 원판 칸이 남는 키를 다 가져 원판 위아래가 비었음). 키 낮은 화면(가사 칸 없음)은 원판 칸이 남는 키 전부
    var ab = MP.art.getBoundingClientRect(), lyOn = !!MP.lyr.offsetParent, room = lyOn ? ab.height + MP.lyr.offsetHeight - 84 : ab.height;
    if (ab.width > 0 && room > 0) {
      var dd = Math.floor(Math.max(96, Math.min(ab.width - 40, room - 14, 460)));
      if (MP.discD !== dd) { MP.discD = dd; MP.disc.style.width = dd + 'px'; MP.disc.style.height = dd + 'px'; }
      var ah = lyOn ? dd + 14 + 'px' : '';
      if (MP.art.style.height !== ah) MP.art.style.height = ah;
    }
    reportGeom(); // 원판 칸 = 작은 플레이어에 보일 칸 (바뀌었을 때만 실제로 보냄)
    var v = mpVid();
    if (v !== MP.vid) {
      MP.vid = v; MP.tiTry = 0;
      if (LY.el) lyClose();
      if (CMS) mpCmClose(true);
      mpCmCount(v);
      lpLoad(v);
      mpLikeLoad(v);
      mpLikeDraw();
      var info = mpInfo(v);
      MP.title.textContent = info.title || ''; MP.artist.textContent = info.artist || '';
      // 4:3 그림(hqdefault)은 위아래 검은 띠 → 16:9 큰 그림(maxres, 없으면 mq)을 정사각형으로 잘라 씀
      MP.img.onload = function () { if (MP.img.naturalWidth > 0) { MP.imgRatio = MP.img.naturalWidth / MP.img.naturalHeight; try { mpTick(); } catch (e) { /* ignore */ } } };
      MP.img.onerror = function () { if (MP.img.src.indexOf('mqdefault') < 0) MP.img.src = 'https://i.ytimg.com/vi/' + v + '/mqdefault.jpg'; };
      MP.img.src = 'https://i.ytimg.com/vi/' + v + '/maxresdefault.jpg';
      MP.bg.style.backgroundImage = 'url("https://i.ytimg.com/vi/' + v + '/mqdefault.jpg")';
      mpTint(v);
      gmRecentAdd(info);
    } else if (!MP.title.textContent && v && (MP.tiTry = (MP.tiTry || 0) + 1) < 60) {
      // 곡이 바뀌는 순간 곡 정보가 아직 없으면(목록 기록이 24시간 지난 곡·위젯 ▶ 로 새로 연 화면) 제목이 빈 채로 남았음 (2026-12-12 폰) → 플레이어가 알면 채움
      var i2 = mpInfo(v);
      if (i2.title) { MP.title.textContent = i2.title; MP.artist.textContent = i2.artist || ''; gmRecentAdd(i2); MP.tiTry = 0; }
    }
    if (MP.title.textContent) MP.tiTry = 0;
    if (QU.sheet && !QU.busy && QU.sheet.getAttribute('data-v') && QU.sheet.getAttribute('data-v') !== v) { try { quSheet(); } catch (e) { /* ignore */ } }
    var s = mpSession(), rep = mpRepeatMode();
    if (LM.el) { lmQuiet(); LM.el.loop = rep === 'one'; }
    if (MP.vbtn) MP.vbtn.hidden = !!LM.el;
    if (MP.local) MP.local.hidden = !LM.el;
    var slab = mpSleepLabel(); MP.slt.textContent = slab ? '☾ ' + slab : ''; MP.moon.classList.toggle('on', !!slab);
    // 재생 방식 버튼 하나 (반복 끔 = 흐린 반복 아이콘, 스포티파이처럼) · 이퀄라이저 켜짐
    var md = mpModeOf(s, rep);
    if (MP.modeKey !== md) {
      MP.modeKey = md;
      MP.mode.classList.toggle('on', md !== 'off');
      MP.mode.firstChild.style.webkitMaskImage = 'url("' + gmIcon(md === 'one' ? 'rep1' : md === 'shuf' ? 'shuffle' : 'repeat') + '")';
      MP.mode.setAttribute('aria-label', '재생 방식: ' + MP_MODE_NAME[md]);
    }
    MP.eqb.classList.toggle('on', !!eqGet().on);
    var vv = mpVideo(), playing = !!(vv && !vv.paused && !vv.ended);
    if (vv && !MP.drag) mpDraw(vv.currentTime, vv.duration);
    MP.play.firstChild.style.webkitMaskImage = 'url("' + gmIcon(playing ? 'pause' : 'play') + '")';
    MP.play.setAttribute('aria-label', playing ? '일시정지' : '재생');
    MP.vin.classList.toggle('on', playing && SHEETMODE !== 'mini' && SHEETMODE !== 'hidden');
    // 위 줄 가운데: 남은 곡 수 (누르면 대기열)
    // 위 줄 가운데: 어디서 재생 중인지 (세션의 src: 차트·플레이리스트·검색…). 모르면(예전 세션·위젯) 남은 곡 수
    var src = s && s.src, eb = src ? src.k : '지금 재생 중';
    var pos = src ? src.n : QU.items.length ? '남은 곡 ' + QU.items.length : rep === 'all' && s ? '전체 반복' : '마지막 곡';
    if (MP.eb.textContent !== eb) MP.eb.textContent = eb;
    if (MP.pos.textContent !== pos) MP.pos.textContent = pos;
    lyrDraw();
  }
  // ---- 들은 기록 (통계·자동 재생목록용, 이 폰에만): 실제로 30초 또는 곡의 절반을 들으면 한 번. 다시 처음부터 들으면 또 한 번 ----
  function mpLog() {
    var vv = mpVideo(), v = mpVid();
    if (!MP.on || !vv || !v) return;
    var now = Date.now(), ct = vv.currentTime || 0;
    if (MP.logVid !== v) { mpLogSave(); MP.logVid = v; MP.heard = 0; MP.logIdx = -1; MP.lct = ct; MP.lwall = now; return; }
    var dct = ct - (MP.lct || 0), dw = (now - (MP.lwall || now)) / 1000;
    MP.lct = ct; MP.lwall = now;
    if (dct < -5) { mpLogSave(); MP.heard = 0; MP.logIdx = -1; return; } // 처음으로 돌아감(한 곡 반복 등) = 새로 들음
    if (vv.paused || dct <= 0 || dct > Math.max(5, dw * 2 + 1)) return; // 멈춤·건너뛰기는 세지 않음
    MP.heard += dct;
    var d = isFinite(vv.duration) ? vv.duration : 0;
    if (MP.logIdx < 0 && (MP.heard >= 30 || (d > 0 && MP.heard >= d * 0.5))) {
      var info = mpInfo(v), lg = gmLsGet(GM_LOG) || [];
      lg.push({ id: v, t: info.title || '', a: info.artist || '', at: now, s: Math.round(MP.heard), d: Math.round(d) });
      if (lg.length > 3000) lg = lg.slice(-3000);
      gmLsSet(GM_LOG, lg); MP.logIdx = 1; MP.logSaved = now; MP.logAt = now;
    } else if (MP.logIdx > 0 && now - MP.logSaved > 30000) mpLogSave();
  }
  function mpLogSave() {
    if (!(MP.logIdx > 0)) return;
    var lg = gmLsGet(GM_LOG) || [], last = lg[lg.length - 1];
    if (last && last.id === MP.logVid && last.at === MP.logAt) { last.s = Math.round(MP.heard); gmLsSet(GM_LOG, lg); }
    MP.logSaved = Date.now();
  }
  // ---- 음악 데이터 사용량 (이번 달, 플레이어에 들어간 소리·영상 바이트) ----
  var MCD = { b: 0, t: 0 };
  function mcDataAdd(n) {
    MCD.b += n;
    var now = Date.now();
    if (now - MCD.t > 10000) mcDataFlush();
  }
  function mcDataFlush() {
    MCD.t = Date.now();
    if (!MCD.b) return;
    var m = gmMonth(), d = gmLsGet(GM_DATA);
    if (!d || d.m !== m) d = { m: m, b: 0 };
    d.b += MCD.b; MCD.b = 0; gmLsSet(GM_DATA, d);
  }
  W.addEventListener('pagehide', function () { try { mcDataFlush(); mpLogSave(); } catch (e) { /* ignore */ } });
  // ---- 수면 타이머 (음악): 앱의 수면 타이머를 씀(화면이 꺼져도 앱이 멈춤). 끝나기 15초 전부터 소리를 서서히 줄임 ----
  MP.sleep = { mode: 'off', until: 0 };
  G.onCommand('sleepState', function (a) {
    MP.sleep = { mode: (a && a.mode) || 'off', until: (a && +a.until) || 0 };
    if (MP.sleep.mode !== 'minutes') mpFadeReset();
    try { mpTick(); } catch (e) { /* ignore */ }
  });
  function mpFadeReset() { var v = mpVideo(); if (MP.fadeFrom != null && v) { var f = MP.fadeFrom; MP.fadeFrom = null; G.setTimeout.call(W, function () { try { v.volume = f; } catch (e) { /* ignore */ } }, 600); } }
  function mpFade() {
    if (MP.sleep.mode !== 'minutes' || !MP.sleep.until) return;
    var v = mpVideo(); if (!v) return;
    var left = MP.sleep.until - Date.now();
    if (left > 15000) return;
    if (MP.fadeFrom == null) MP.fadeFrom = v.volume;
    try { v.volume = Math.max(0.02, MP.fadeFrom * Math.max(0, left) / 15000); } catch (e) { /* ignore */ }
  }
  // ---- 곡 사이 부드럽게 (설정 musicFade, 기본 켬, 2026-12-12 사용자: "곡 사이가 뚝 끊김") ----
  // 곡 끝 XF_OUT초 동안 소리를 줄이고 끝 0.45초 전에 다음 곡(⏭ 와 같은 mpNext), 다음 곡은 XF_IN초 동안 키움.
  // 유튜브 플레이어는 하나라 두 곡을 겹쳐 틀 수는 없음(멜론·스포티파이의 겹치기와 다름) → 끝의 조용한 꼬리를 줄이고 이어 붙임.
  // 소리 크기는 유튜브가 곡마다 맞춘 값(video.volume)을 기준으로만 곱함. 손대던 요소가 바뀌거나(저장된 곡 ↔ 스트리밍) 멈추면 바로 되돌림
  var XF_OUT = 4, XF_IN = 1.5;
  var XF = { el: null, vid: '', base: 0, set: -1, adv: '', advAt: 0, inEl: null, inVid: '', inAt: 0, inTo: 0, loop: false };
  function xfOn() { return MP.on && S().musicFade !== false && MP.fadeFrom == null && !LP.on && !abOn() && MP.sleep.mode !== 'end' && mpRepeatMode() !== 'one'; }
  function xfVol(el, v) { try { el.volume = Math.max(0, Math.min(1, v)); XF.set = el.volume; } catch (e) { /* ignore */ } }
  function xfRestore() { if (XF.el) { var el = XF.el; XF.el = null; if (Math.abs(el.volume - XF.set) < 0.01) xfVol(el, XF.base); } XF.vid = ''; }
  function xfTick() {
    var v = mpVideo(), vid = mpVid(), now = Date.now();
    // 다음 곡 키우기: 넘긴 뒤 8초 안에 새 곡이 처음부터 나오면
    if (XF.adv && vid && vid !== XF.adv && now - XF.advAt < 8000 && v && !v.paused && v.currentTime < 3 && XF.inVid !== vid) {
      var old = XF.el; XF.el = null; XF.vid = '';
      // 유튜브가 새 곡 소리 크기를 다시 맞췄으면(우리가 둔 값과 다름) 그 값, 아니면 앞 곡 기준
      var to = old === v && Math.abs(v.volume - XF.set) < 0.01 ? XF.base : v.volume;
      if (old && old !== v && Math.abs(old.volume - XF.set) < 0.01) xfVol(old, XF.base);
      XF.inEl = v; XF.inVid = vid; XF.inAt = now; XF.inTo = to; XF.adv = '';
      v.addEventListener('volumechange', xfInVc);
      xfVol(v, 0); xfLoop();
    }
    if (XF.inEl) {
      var el = XF.inEl;
      if (el !== v || now - XF.inAt >= XF_IN * 1000) { el.removeEventListener('volumechange', xfInVc); if (el === v) xfVol(el, xfInK() >= 1 && Math.abs(el.volume - XF.set) > 0.01 ? el.volume : XF.inTo); XF.inEl = null; } // 다 키움 · 다른 요소
      else { xfInVc(); xfLoop(); }
    }
    // 넘긴 뒤 새 곡이 나오기 전: 앞 곡 꼬리가 작은 소리 그대로 (되돌리면 꼬리가 크게 들림). 8초 넘게 안 나오면 아래에서 되돌림
    if (XF.adv && now - XF.advAt < 8000) { xfLoop(); return; }
    XF.adv = '';
    // 끝 줄이기
    if (!v || !xfOn() || v.paused || G.inAd() || !(v.duration > 30) || !isFinite(v.duration) || !(QU.items.length || mpRepeatMode() === 'all')) { xfRestore(); return; }
    var left = v.duration - v.currentTime;
    if (left > XF_OUT || left < 0) { xfRestore(); return; } // 뒤로 옮김 · 새 곡
    if (XF.el !== v || XF.vid !== vid) { xfRestore(); XF.el = v; XF.vid = vid; XF.base = v.volume; XF.set = v.volume; }
    if (Math.abs(v.volume - XF.set) > 0.01) XF.base = v.volume; // 줄이는 중에 다른 데서 소리를 바꾸면 그 값을 기준으로
    xfVol(v, XF.base * Math.sin(Math.max(0, Math.min(1, (left - 0.45) / (XF_OUT - 0.45))) * Math.PI / 2));
    xfLoop();
    if (left <= 0.45 && XF.adv !== vid) { XF.adv = vid; XF.advAt = now; log('info', '곡 사이 부드럽게: 끝 ' + left.toFixed(2) + '초 전에 다음 곡'); mpNext(); }
  }
  // 키우는 중: 유튜브가 새 곡 처음에 소리 크기를 몇 번 다시 넣음(폰·PC 같음) → 그 값을 목표로 바꾸고 곧바로 곡선 값으로 (volumechange 마다)
  function xfInK() { return Math.max(0, Math.min(1, (Date.now() - XF.inAt) / (XF_IN * 1000))); }
  function xfInVc() { var el = XF.inEl; if (!el) return; if (Math.abs(el.volume - XF.set) > 0.01) XF.inTo = el.volume; xfVol(el, XF.inTo * Math.sin(xfInK() * Math.PI / 2)); }
  // 줄이고 키우는 동안만 0.05초마다 (평소엔 timeupdate 4번/초)
  function xfLoop() { if (XF.loop) return; XF.loop = true; G.setTimeout.call(W, function () { XF.loop = false; if (XF.el || XF.inEl || XF.adv) { try { xfTick(); } catch (e) { /* ignore */ } } }, 50); }
  // 버튼 속 창(다음 곡·가사·댓글·메뉴·타이머·담기) 배경을 바깥 재생 화면처럼 앨범 색으로: 작은 그림(default.jpg, CORS 허용)의 채도 높은 색 평균 → 어둡게
  function mpTint(v) {
    if (MP.tintVid === v) return;
    MP.tintVid = v;
    var im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = function () {
      if (MP.tintVid !== v) return;
      try {
        var c = document.createElement('canvas'); c.width = 16; c.height = 12;
        var x = c.getContext('2d'); x.drawImage(im, 0, 0, 16, 12);
        var d = x.getImageData(0, 0, 16, 12).data, r = 0, g = 0, b = 0, w = 0;
        for (var i = 0; i < d.length; i += 4) {
          var mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]), k = 0.15 + (mx ? (mx - mn) / mx : 0);
          r += d[i] * k; g += d[i + 1] * k; b += d[i + 2] * k; w += k;
        }
        r /= w * 255; g /= w * 255; b /= w * 255;
        var M = Math.max(r, g, b), m = Math.min(r, g, b), h = 0, l = (M + m) / 2, s = M === m ? 0 : (M - m) / (1 - Math.abs(2 * l - 1));
        if (M !== m) h = M === r ? ((g - b) / (M - m)) % 6 : M === g ? (b - r) / (M - m) + 2 : (r - g) / (M - m) + 4;
        h = Math.round((h * 60 + 360) % 360); s = Math.round(Math.max(6, Math.min(38, s * 55)));
        var st = document.documentElement.style, hs = 'hsl(' + h + ',' + s + '%,';
        st.setProperty('--mpc', hs + '13%)'); st.setProperty('--mpc2', hs + '19%)');
        st.setProperty('--mpg', 'linear-gradient(180deg,' + hs + '20%) 0%,' + hs + '12%) 50%,#0c0c10 100%)');
      } catch (e) { /* ignore */ }
    };
    im.src = 'https://i.ytimg.com/vi/' + v + '/default.jpg';
  }
  function mpSleepLabel() {
    var s = MP.sleep;
    if (s.mode === 'end') return '이 곡이 끝나면 멈춰요';
    if (s.mode === 'minutes' && s.until > Date.now()) { var m = Math.ceil((s.until - Date.now()) / 60000); return m + '분 뒤 멈춰요'; }
    return '';
  }
  function mpSleepSheet() {
    if (MP.sl) { mpSleepClose(); return; }
    var opts = [[-1, '이 곡이 끝나면'], [15, '15분'], [30, '30분'], [60, '1시간'], [0, '끄기']];
    var box = G.el('div', { 'class': 'sl', 'data-glide': 'music' }, [G.el('div', { 'class': 'slg' }), G.el('h3', { text: '수면 타이머' }), G.el('p', { text: mpSleepLabel() || '정한 때에 소리를 서서히 줄이며 멈춰요' })]);
    opts.forEach(function (o) {
      // 고른 분(15·30·60)도 켜짐 표시 — 앱은 끝나는 시각만 알려 주므로, 여기서 고른 값과 시각이 맞을 때만
      var pk = MP.sleepPick, on = (o[0] === -1 && MP.sleep.mode === 'end') || (o[0] === 0 && MP.sleep.mode === 'off') ||
        (o[0] > 0 && MP.sleep.mode === 'minutes' && MP.sleep.until > Date.now() && pk && pk.min === o[0] && Math.abs(MP.sleep.until - pk.until) < 5000);
      var b = G.el('button', { type: 'button', 'class': on ? 'on' : '', text: o[1] });
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation(); 
        G.send('sleepSet', { min: o[0] });
        MP.sleep = o[0] === 0 ? { mode: 'off', until: 0 } : o[0] === -1 ? { mode: 'end', until: 0 } : { mode: 'minutes', until: Date.now() + o[0] * 60000 };
        MP.sleepPick = o[0] > 0 ? { min: o[0], until: MP.sleep.until } : null;
        if (o[0] === 0) mpFadeReset();
        gmToastPlayer(o[0] === 0 ? '수면 타이머 끔' : o[0] === -1 ? '이 곡이 끝나면 멈춰요' : o[1] + ' 뒤 멈춰요');
        mpSleepClose(); mpTick();
      }, true);
      box.appendChild(b);
    });
    var scrim = G.el('div', { 'class': 'sls', 'data-glide': 'music' });
    scrim.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); mpSleepClose(); }, true);
    MP.sl = { box: box, scrim: scrim };
    MP.el.appendChild(scrim); MP.el.appendChild(box);
    lastGeom = ''; reportGeom();
  }
  function mpSleepClose() {
    var s = MP.sl; if (!s) return; MP.sl = null;
    lastGeom = ''; G.setTimeout.call(W, reportGeom, 0);
    s.box.classList.add('out'); s.scrim.classList.add('out');
    G.setTimeout.call(W, function () { s.box.remove(); s.scrim.remove(); }, 200);
  }
  // ---- 이퀄라이저 (음악만, 2026-12-13): 재생 화면 ⋮ → 이퀄라이저. 켠 적이 없으면 소리 경로를 전혀 건드리지 않음.
  //  켜면 지금 소리 요소(유튜브 영상·저장된 곡)를 Web Audio 필터 5개로 돌림. 한 번 돌린 요소는 되돌릴 수 없어 음악이 아니거나 끄면 0dB(그대로),
  //  유튜브 영상 요소를 돌린 페이지에서 보통 영상을 열면 새로 불러옴(navigateTo). 멈춘 채 20초면 쉬게(suspend), 재생되면 바로 깨움
  var EQ_KEY = 'glide:gmEq', EQ_HZ = [60, 230, 910, 3600, 14000], EQ_LBL = ['60', '230', '910', '3.6k', '14k'], EQ_MAX = 12;
  // 값 근거 (2026-12-16 다시 정함): 댄스·어쿠스틱 = 안드로이드 기본 이퀄라이저 Soft 표(Dance·Folk, 같은 다섯 칸), 저음·고음 강조 = Winamp Full Bass·Full Treble 을 다섯 칸으로.
  //  보컬·잔잔하게는 공개 기준이 없어 그대로
  var EQ_PRE = [['보통', [0, 0, 0, 0, 0]], ['저음 강조', [6, 6, 1, -4, -7]], ['보컬', [-2, 0, 3, 3, 1]], ['고음 강조', [-6, -6, 1, 7, 10]], ['댄스', [6, 0, 2, 4, 1]], ['어쿠스틱', [3, 0, 0, 2, -1]], ['잔잔하게', [2, 1, 0, -2, -3]]];
  // 상황별 추천 (2026-12-13 사용자 "추천 모드도 고를 수 있게, 드라이브·공부 등 할 수 있는 모드는 다"): 소리 모양(g) + 큰 소리 누르기(c: 1 약하게·2 보통·3 강하게)
  //  + 좌우(s: mono 합치기·wide 넓게·kar 가운데 목소리 줄이기) + 울림(r) + 음량(v dB). 고른 모드는 o.m. 막대를 움직여도 모드의 누르기·좌우·울림은 그대로
  //  모드 값 근거 (2026-12-16): 드라이브·출퇴근 = 차 소음에 저음 +4dB 안팎(SAE 870144 등, 고음 올림은 근거 없어 뺌), 밤에 작게·잠들기 저음 = 작게 들을 때 비는
  //  저음·고음(ISO 226), 운동 = 안드로이드 Rock(Soft), 파티 = Winamp Party, 공연장 = Winamp Large hall 절반(울림과 겹쳐서), 폰 스피커 = 230Hz 는 폰 스피커가 거의 못 냄
  var EQ_MODES = [
    { id: 'drive', n: '드라이브', d: '도로 소음에 묻히는 저음을 채워요', g: [4, 1, 0, 0, 0], c: 2 },
    { id: 'study', n: '공부·집중', d: '거슬리는 고음과 큰 소리를 눌러 잔잔하게', g: [1, 0, -2, -3, -4], c: 1, v: -2 },
    { id: 'workout', n: '운동', d: '쿵쿵 저음과 선명한 고음으로 힘 있게', g: [5, 3, -1, 3, 5], c: 2 },
    { id: 'commute', n: '출퇴근', d: '시끄러운 곳에서도 작은 소리까지 들리게', g: [4, 1, 0, 0, 0], c: 3 },
    { id: 'sleep', n: '잠들기', d: '작고 부드럽게, 고음은 살짝 깎아요', g: [5, 2, 0, -2, -3], c: 3, v: -6 },
    { id: 'night', n: '밤에 작게', d: '작게 틀어도 저음까지 들리게 큰 소리는 눌러요', g: [7, 2, 0, -1, 3], c: 3 },
    { id: 'speaker', n: '폰 스피커', d: '스피커가 못 내는 낮은 저음은 빼고 목소리를 앞으로', g: [-6, 0, 3, 2, 0], c: 1 },
    { id: 'oneear', n: '한쪽 이어폰', d: '왼쪽·오른쪽 소리를 합쳐 한쪽으로도 다 들리게', g: [0, 0, 0, 0, 0], s: 'mono' },
    { id: 'wide', n: '넓게', d: '이어폰으로 소리가 더 넓게 퍼지게', g: [2, 0, 0, 1, 2], s: 'wide', v: -2 },
    { id: 'hall', n: '공연장', d: '공연장에서 듣는 것처럼 은은한 울림', g: [3, 2, 0, -2, 0], r: 1 },
    { id: 'party', n: '파티', d: '크고 신나게', g: [4, 2, 0, 0, 4], c: 1 },
    { id: 'karaoke', n: '노래 연습', d: '가운데 목소리를 줄여 따라 부르기 좋게', g: [0, 0, 0, 0, 0], s: 'kar' }
  ];
  var EQ = { ctx: null, f: null, pre: null, srcs: null, yt: false, idleAt: 0, set: '' };
  // 예전 값 그대로 고른 프리셋·모드는 새 값으로 (직접 맞춘 값은 그대로)
  var EQ_OLD = { '저음 강조': '6,4,1,0,0', '고음 강조': '0,0,0,3,5', '댄스': '5,3,0,2,4', '어쿠스틱': '3,1,1,2,2', drive: '5,2,1,3,2', workout: '7,3,-1,2,5', commute: '4,1,1,2,2', sleep: '2,1,-1,-5,-8', night: '4,0,0,1,3', speaker: '-6,2,3,2,0', hall: '2,0,0,1,1', party: '6,2,-1,3,5' };
  function eqGet() {
    var o = gmLsGet(EQ_KEY); if (!(o && o.g && o.g.length === 5)) return { on: false, p: '보통', g: [0, 0, 0, 0, 0] };
    var md = eqMode(o), pr = EQ_PRE.filter(function (x) { return x[0] === o.p; })[0];
    if (EQ_OLD[md ? md.id : o.p] === o.g.join() && (md || pr)) { o.g = (md ? md.g : pr[1]).slice(); gmLsSet(EQ_KEY, o); }
    return o;
  }
  // 안드로이드 기본 이퀄라이저(AOSP LVM)와 같은 모양: 다섯 칸 모두 봉우리(peaking). 그쪽 Q 0.96 은 Web Audio 로는 Q = 0.96·10^(-|dB|/40)
  //  (3.6k·14k 는 그쪽이 고음의 주파수 휨을 보정하지 않아 값이 다르고 14k 는 표본율에 따라 다름). 계산으로 맞춘 오차 0.02dB 이하
  function eqQ(i, db, sr) { return [0.96, 0.96, 0.96, 0.92, sr >= 48000 ? 0.505 : 0.44][i] * Math.pow(10, -Math.abs(db) / 40); }
  // 다섯 칸을 합친 응답의 최고점(dB, 20Hz~20kHz, W3C peaking 식 그대로) → 그만큼 앞에서 줄여 찢어지지 않게
  function eqPeak(g, sr) {
    var top = 0;
    for (var k = 0; k <= 320; k++) {
      var fr = 20 * Math.pow(1000, k / 320); if (fr >= sr / 2) break;
      var w = 2 * Math.PI * fr / sr, cw = Math.cos(w), sw = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w), db = 0;
      for (var i = 0; i < 5; i++) {
        if (!g[i]) continue;
        var A = Math.pow(10, g[i] / 40), w0 = 2 * Math.PI * EQ_HZ[i] / sr, al = Math.sin(w0) / (2 * eqQ(i, g[i], sr)), c0 = -2 * Math.cos(w0);
        var nr = 1 + al * A + c0 * cw + (1 - al * A) * c2, ni = c0 * sw + (1 - al * A) * s2, dr = 1 + al / A + c0 * cw + (1 - al / A) * c2, di = c0 * sw + (1 - al / A) * s2;
        db += 10 * Math.log10((nr * nr + ni * ni) / (dr * dr + di * di));
      }
      if (db > top) top = db;
    }
    return top;
  }
  function eqMode(o) { return (o && o.m && EQ_MODES.filter(function (x) { return x.id === o.m; })[0]) || null; }
  function eqName(o) {
    var md = eqMode(o); if (md) return md.g.join() === o.g.join() ? md.n : md.n + ' · 직접 맞춤';
    return EQ_PRE.some(function (x) { return x[0] === o.p && x[1].join() === o.g.join(); }) ? o.p : '직접 맞춤';
  }
  function eqFlat(o) { var md = eqMode(o); return !o.g.some(function (x) { return x; }) && !(md && (md.c || md.s || md.r || md.v)); }
  // 공연장 울림: 1.8초 동안 줄어드는 잡음 (좌우 따로)
  function eqImpulse(ctx) {
    var n = Math.floor(ctx.sampleRate * 1.8), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
    return b;
  }
  function eqWake() { try { if (EQ.ctx && EQ.ctx.state !== 'running') EQ.ctx.resume(); } catch (e) { /* ignore */ } }
  function eqTick(on) {
    // night: 동영상 '밤 소리 고르게' (음악이 아닐 때만). 음악 이퀄라이저와 같은 소리 줄을 씀(영상 요소 하나에 소리 줄은 하나만 붙일 수 있음)
    var o = eqGet(), el = mpVideo(), night = !on && nsWant(), want = (on && o.on && !eqFlat(o)) || night;
    if (EQ.yt && !on && role() === 'player' && location.pathname === '/watch') {
      if (!EQ.offAt) EQ.offAt = Date.now();
      else if (Date.now() - EQ.offAt > 3000 && !EQ.reloaded) {
        var cv = new URLSearchParams(location.search).get('v') || '', inS = false;
        try { inS = (JSON.parse(localStorage.getItem('glide:gm') || '{}').items || []).some(function (x) { return x && x.id === cv; }); } catch (e) { /* ignore */ }
        if (cv && cv !== document.documentElement.getAttribute('data-glide-mv') && !inS) { EQ.reloaded = 1; log('info', '이퀄라이저 → 보통 영상으로 넘어가 새로 불러옴'); location.assign(location.pathname + location.search + location.hash); return; }
      }
    } else EQ.offAt = 0;
    if (!EQ.ctx) {
      if (!want || !el) return;
      var AC = W.AudioContext || W.webkitAudioContext; if (!AC) return;
      // 동영상(밤 소리)이 먼저 만들면 지연이 적은 'interactive': 소리 줄을 거친 소리는 늦게 나는 만큼 화면보다 뒤처짐(입 모양). 음악은 화면이 없어 'playback'(배터리)
      // 밤 소리를 켜 둔 사람은 음악이 먼저 만들어도 'interactive' (나중에 같은 소리 줄에 영상이 붙음 — 검토 반영)
      EQ.ctx = new AC({ latencyHint: (night || nsOn()) ? 'interactive' : 'playback' });
      EQ.srcs = new WeakMap();
      var cx = EQ.ctx;
      EQ.pre = cx.createGain();
      EQ.pre.channelCount = 2; EQ.pre.channelCountMode = 'explicit'; EQ.pre.channelInterpretation = 'speakers'; // 한 채널 곡도 좌우 둘로 (좌우 섞기에서 한쪽만 나지 않게)
      // 좌우 섞기: 왼→왼·왼→오른·오른→왼·오른→오른 (보통 1·0·0·1)
      var sp = cx.createChannelSplitter(2), mg = cx.createChannelMerger(2);
      EQ.pre.connect(sp);
      EQ.mx = [0, 1, 2, 3].map(function (i) { var g = cx.createGain(); g.gain.value = i === 0 || i === 3 ? 1 : 0; sp.connect(g, i < 2 ? 0 : 1); g.connect(mg, 0, i % 2); return g; });
      var prev = mg;
      EQ.f = EQ_HZ.map(function (hz, i) { var f = cx.createBiquadFilter(); f.type = 'peaking'; f.frequency.value = hz; f.Q.value = eqQ(i, 0, cx.sampleRate); f.gain.value = 0; prev.connect(f); prev = f; return f; });
      // 노래 연습: 가운데를 빼면 저음(가운데에 있음)도 빠짐 → 140Hz 아래만 원래 소리에서 다시 더함 (평소 0)
      EQ.lp = cx.createBiquadFilter(); EQ.lp.type = 'lowpass'; EQ.lp.frequency.value = 140; EQ.kb = cx.createGain(); EQ.kb.gain.value = 0;
      EQ.pre.connect(EQ.lp); EQ.lp.connect(EQ.kb); EQ.kb.connect(EQ.f[0]);
      // 큰 소리 누르기: 평소 기준 0dB·비율 1 = 그대로 (크롬이 줄인 만큼 저절로 키워 줌)
      EQ.comp = cx.createDynamicsCompressor(); EQ.comp.threshold.value = 0; EQ.comp.ratio.value = 1; EQ.comp.knee.value = 0; EQ.comp.attack.value = 0.01; EQ.comp.release.value = 0.25;
      EQ.post = cx.createGain();
      prev.connect(EQ.comp); EQ.comp.connect(EQ.post); EQ.post.connect(cx.destination);
      // 울림 (공연장): 그림(impulse)은 처음 쓸 때 만듦, 평소 0
      EQ.rv = cx.createConvolver(); EQ.wet = cx.createGain(); EQ.wet.gain.value = 0;
      EQ.post.connect(EQ.rv); EQ.rv.connect(EQ.wet); EQ.wet.connect(cx.destination);
      log('info', '이퀄라이저 준비 (' + EQ.ctx.state + ', ' + EQ.ctx.sampleRate + 'Hz, ' + (night ? '밤 소리' : '음악') + ', 지연 ' + Math.round(((EQ.ctx.baseLatency || 0) + (EQ.ctx.outputLatency || 0)) * 1000) + 'ms)');
    }
    var ctx = EQ.ctx, playing = el && !el.paused && !el.ended;
    // 쉼: 멈췄거나, 재생 중이어도 소리 줄에 안 붙었고 붙일 일도 없으면(밤 소리를 끈 영상 등 — 소리 없이 깨어 있으면 배터리만 씀, 검토 반영)
    var idle = !playing || (!EQ.srcs.has(el) && !want);
    if (!idle) EQ.idleAt = 0; else if (!EQ.idleAt) EQ.idleAt = Date.now();
    // 돌리는 요소가 재생 중이면 늘 깨어 있게, 쉰 지 20초면 멈춤(배터리)
    if (playing && EQ.srcs.has(el) && ctx.state !== 'running') eqWake();
    else if (idle && EQ.idleAt && Date.now() - EQ.idleAt > 20000 && ctx.state === 'running') { try { ctx.suspend(); } catch (e) { /* ignore */ } }
    // 연결: 켰을 때만, 깨어 있는 것을 확인한 뒤(쉬는 중에 이으면 소리가 멈춤), 페이지 안 주소(blob: — 유튜브 MSE·저장된 곡)만
    if (want && el && !EQ.srcs.has(el)) {
      if (ctx.state !== 'running') eqWake();
      else if (/^blob:/.test(el.currentSrc || el.src || '')) {
        var sn = ctx.createMediaElementSource(el); sn.connect(EQ.pre); EQ.srcs.set(el, sn);
        el.addEventListener('play', eqWake);
        if (el !== LM.el && on) EQ.yt = true; // 음악에서 붙인 것만: 음악을 떠나면 새로 불러와 떼어 냄(위 EQ.offAt). 밤 소리로 붙인 것은 그대로 둠
        // 출력 지연은 소리가 나기 시작한 뒤에야 제대로 잡힘 → 3초 뒤 한 번 더 (폰에서 입 모양이 늦는지 볼 때)
        G.setTimeout.call(W, function () { log('info', '소리 줄 지연 ' + Math.round(((ctx.baseLatency || 0) + (ctx.outputLatency || 0)) * 1000) + 'ms (' + (night ? '밤 소리' : '음악') + ')'); }, 3000);
        log('info', '이퀄라이저 연결 (' + (el === LM.el ? '저장된 곡' : '유튜브') + ') ' + (night ? '밤 소리 고르게' : eqName(o)) + ', 지연 ' + Math.round(((ctx.baseLatency || 0) + (ctx.outputLatency || 0)) * 1000) + 'ms');
      }
    }
    // 값: 음악이고 켰을 때만, 아니면 0dB. 올린 만큼 앞에서 줄여 찢어지지 않게
    var g = on && o.on ? o.g : [0, 0, 0, 0, 0], md = on && o.on ? eqMode(o) : null, key = g.join() + '|' + (md ? md.id : '') + (night ? '|night' : '');
    if (key === EQ.set) return;
    EQ.set = key;
    var t = ctx.currentTime, sr = ctx.sampleRate, T = 0.06;
    EQ.f.forEach(function (f, i) { f.gain.setTargetAtTime(g[i], t, 0.04); f.Q.setTargetAtTime(eqQ(i, g[i], sr), t, 0.04); });
    EQ.pre.gain.setTargetAtTime(Math.pow(10, -eqPeak(g, sr) / 20), t, 0.04);
    var st = md && md.s, M = st === 'mono' ? [0.5, 0.5, 0.5, 0.5] : st === 'wide' ? [1.35, -0.35, -0.35, 1.35] : st === 'kar' ? [1, 1, -1, -1] : [1, 0, 0, 1];
    EQ.mx.forEach(function (n, i) { n.gain.setTargetAtTime(M[i], t, T); });
    EQ.kb.gain.setTargetAtTime(st === 'kar' ? 0.9 : 0, t, T);
    // 밤 소리: -28dB 넘는 소리를 4분의 1로 누르고, 크롬이 줄인 만큼 전체를 저절로 키워 작은 대사가 커짐(약 +12dB)
    var C = night ? [-28, 4, 12] : [[0, 1, 0], [-22, 2.5, 18], [-28, 4, 12], [-36, 8, 8]][(md && md.c) || 0]; // 기준 dB · 비율 · 부드러운 폭
    EQ.comp.threshold.setTargetAtTime(C[0], t, T); EQ.comp.ratio.setTargetAtTime(C[1], t, T); EQ.comp.knee.setTargetAtTime(C[2], t, T);
    EQ.post.gain.setTargetAtTime(Math.pow(10, ((md && md.v) || 0) / 20), t, T);
    if (md && md.r && !EQ.rv.buffer) EQ.rv.buffer = eqImpulse(ctx);
    EQ.wet.gain.setTargetAtTime(md && md.r ? 0.25 : 0, t, T);
  }
  function eqSave(o) { gmLsSet(EQ_KEY, o); try { eqTick(MP.on); } catch (e) { /* ignore */ } }
  function mpEqSheet() {
    if (MP.sl) { mpSleepClose(); return; }
    var o = eqGet();
    var sw = G.el('button', { type: 'button', 'class': 'eqsw', role: 'switch', 'aria-label': '이퀄라이저 켜기' });
    var head = G.el('div', { 'class': 'eqh' }, [G.el('h3', { text: '이퀄라이저' }), sw]);
    var pre = G.el('div', { 'class': 'eqp' }), bands = G.el('div', { 'class': 'eqb' }), modes = G.el('div', { 'class': 'eqm' });
    var box = G.el('div', { 'class': 'sl eq', 'data-glide': 'music' }, [G.el('div', { 'class': 'slg' }), head, G.el('div', { 'class': 'eqlb', text: '상황별 추천' }), modes, G.el('div', { 'class': 'eqlb', text: '소리 모양' }), pre, bands]);
    var sl = [];
    var draw = function () {
      sw.setAttribute('aria-checked', String(!!o.on)); box.classList.toggle('off', !o.on);
      var nm = eqName(o);
      Array.prototype.forEach.call(pre.children, function (b) { b.setAttribute('aria-pressed', String(o.on && !o.m && b.textContent === nm)); });
      Array.prototype.forEach.call(modes.children, function (b) { b.setAttribute('aria-pressed', String(!!o.on && o.m === b.getAttribute('data-m'))); });
      sl.forEach(function (x, i) { var v = o.g[i]; x.k.style.bottom = ((v + EQ_MAX) / (EQ_MAX * 2) * 100) + '%'; x.fill.style.cssText = v >= 0 ? 'bottom:50%;height:' + (v / EQ_MAX * 50) + '%' : 'top:50%;height:' + (-v / EQ_MAX * 50) + '%'; x.v.textContent = (v > 0 ? '+' : '') + v; x.el.setAttribute('aria-valuenow', String(v)); });
    };
    var save = function () { eqSave(o); draw(); };
    sw.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); o.on = !o.on; save(); }, true);
    EQ_PRE.concat([['직접 맞춤', null]]).forEach(function (x) {
      var b = G.el('button', { type: 'button', text: x[0] });
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (!x[1]) return; o.on = true; o.p = x[0]; o.g = x[1].slice(); o.m = ''; save(); }, true);
      if (!x[1]) b.setAttribute('aria-disabled', 'true');
      pre.appendChild(b);
    });
    // 상황별 카드: 누르면 그 모드(소리 모양 + 누르기·좌우·울림), 고른 카드를 다시 누르면 보통으로
    EQ_MODES.forEach(function (md) {
      var b = G.el('button', { type: 'button', 'data-m': md.id, 'aria-label': md.n + ' · ' + md.d }, [G.el('b', { text: md.n }), G.el('span', { text: md.d })]);
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (o.on && o.m === md.id) { o.m = ''; o.p = '보통'; o.g = [0, 0, 0, 0, 0]; } else { o.on = true; o.m = md.id; o.p = md.n; o.g = md.g.slice(); }
        G.send('haptic', { kind: 'tick' }); save();
      }, true);
      modes.appendChild(b);
    });
    EQ_HZ.forEach(function (hz, i) {
      var k = G.el('i'), fill = G.el('b'), v = G.el('em'), tr = G.el('div', { 'class': 'eqt' }, [fill, k]);
      var col = G.el('div', { 'class': 'eqc', role: 'slider', tabindex: '0', 'aria-label': EQ_LBL[i] + '헤르츠', 'aria-valuemin': String(-EQ_MAX), 'aria-valuemax': String(EQ_MAX) }, [v, tr, G.el('span', { text: EQ_LBL[i] })]);
      var x = { el: col, k: k, fill: fill, v: v }; sl.push(x);
      var set = function (cy) {
        var r = tr.getBoundingClientRect(), nv = Math.round((1 - (cy - r.top) / r.height) * EQ_MAX * 2 - EQ_MAX);
        nv = Math.max(-EQ_MAX, Math.min(EQ_MAX, nv));
        if (nv === o.g[i] && o.on) return;
        if (nv !== o.g[i]) G.send('haptic', { kind: 'tick' });
        o.g = o.g.slice(); o.g[i] = nv; o.on = true; o.p = eqName(o) === '직접 맞춤' ? '직접 맞춤' : o.p; save();
      };
      col.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); try { col.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } col.classList.add('dn'); set(e.clientY); }, true);
      col.addEventListener('pointermove', function (e) { if (col.classList.contains('dn')) { e.preventDefault(); set(e.clientY); } }, true);
      var up = function () { col.classList.remove('dn'); };
      col.addEventListener('pointerup', up, true); col.addEventListener('pointercancel', up, true);
      bands.appendChild(col);
    });
    draw();
    var scrim = G.el('div', { 'class': 'sls', 'data-glide': 'music' });
    scrim.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); mpSleepClose(); }, true);
    MP.sl = { box: box, scrim: scrim };
    MP.el.appendChild(scrim); MP.el.appendChild(box);
    var mon = modes.querySelector('[aria-pressed=true]'); if (mon) modes.scrollLeft = Math.max(0, mon.offsetLeft - 16); // 고른 모드가 보이게
    lastGeom = ''; reportGeom();
  }
  // ---- 저장된 곡 재생 (데이터 0): 앱이 '이 곡은 저장돼 있음'(localState)이라고 알려 주면 유튜브 영상 대신 폰의 파일을 소리 요소로 재생.
  //  유튜브 영상·소리 받기는 앱이 막음(MusicCache.localVid). 알림·잠금화면·이어폰 조작과 상태 알림은 코어 setLocalMedia 로 이쪽이 맡음 ----
  var LM = { want: null, vid: null, el: null, at: 0 };
  G.onCommand('localState', function (a) {
    LM.want = (a && a.vid) || null;
    var n = 0;
    (function wait() { try { lmSync(); } catch (e) { /* ignore */ } if (LM.want && !LM.el && n++ < 60) G.setTimeout.call(W, wait, 50); })();
  });
  function lmSync() {
    var cur = mpVid();
    if (LM.el && (LM.vid !== cur || LM.want !== cur)) {
      var same = LM.vid === cur, at1 = LM.el.currentTime || 0;
      lmStop();
      // 같은 곡을 유튜브로 이어 들음: 막아 두었던 유튜브 영상은 0초에 멈춰 있음 → 듣던 자리로 옮김
      if (same && at1 > 3) { try { var p1 = mainPlayer(); if (p1 && p1.seekTo) p1.seekTo(at1, true); } catch (e) { /* ignore */ } MPG.from = at1; MPG.until = Date.now() + 15000; }
    }
    if (!LM.el && LM.want && LM.want === cur && role() === 'player' && onWatch()) lmStart(cur);
  }
  var LOUD_KEY = 'glide:gmLoud';
  function lmLoudSave() {
    var v = mpVid(); if (!v || LM.el || MP.loudVid === v) return;
    var p = mainPlayer(), pr = null; try { pr = p && p.getPlayerResponse && p.getPlayerResponse(); } catch (e) { /* ignore */ }
    var vd = null; try { vd = p && p.getVideoData && p.getVideoData(); } catch (e) { /* ignore */ }
    var ac = pr && pr.playerConfig && pr.playerConfig.audioConfig;
    if (!ac || typeof ac.loudnessDb !== 'number' || !vd || vd.video_id !== v) return;
    MP.loudVid = v;
    var m = gmLsGet(LOUD_KEY) || {}; m[v] = Math.round(ac.loudnessDb * 100) / 100;
    var ks = Object.keys(m); if (ks.length > 3000) ks.slice(0, ks.length - 3000).forEach(function (k) { delete m[k]; });
    gmLsSet(LOUD_KEY, m);
  }
  function lmGain(vid) { var m = gmLsGet(LOUD_KEY) || {}, db = m[vid]; return typeof db === 'number' && db > 0 ? Math.pow(10, -db / 20) : 1; }
  // 다음 곡이 저장돼 있으면 미리 읽어 둠 (곡 사이 끊김 줄이기). 저장 안 된 곡은 앱이 404
  function lmPrefetch() {
    var a = LM.el, n = QU.items[0];
    if (!a || !n || !isFinite(a.duration) || a.duration - a.currentTime > 20 || (LM.pre && LM.pre.vid === n.id) || LM.preTry === n.id) return;
    LM.preTry = n.id;
    fetch('/glide-local/' + n.id + '.m4a').then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) {
      if (!b) return;
      if (LM.pre && LM.pre.url) URL.revokeObjectURL(LM.pre.url);
      LM.pre = { vid: n.id, url: URL.createObjectURL(b) };
    }).catch(function () {});
  }
  function lmStart(vid) {
    // 유튜브로 이미 듣던 중에 저장된 곡으로 넘어가면 그 자리부터 (위치 지키기가 옮겨 줌)
    try { var yv = mainPlayer() && mainPlayer().querySelector('video'); if (yv && yv.currentTime > 3 && mpVid() === vid) { MPG.from = yv.currentTime; MPG.until = Date.now() + 15000; } } catch (e) { /* ignore */ }
    var a = document.createElement('audio');
    a.setAttribute('data-glide', 'music'); a.preload = 'auto'; a.style.display = 'none';
    // 웹뷰의 소리 요소는 앱이 가로채 주는 주소를 직접 받지 못함(폰 확인: 계속 불러오는 중) → fetch 로 받아 페이지 안 주소(blob)로 재생
    var pre = LM.pre && LM.pre.vid === vid ? LM.pre : null; LM.pre = null;
    (pre ? Promise.resolve(null) : fetch('/glide-local/' + vid + '.m4a').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })).then(function (b) {
      if (LM.el !== a) { if (pre) URL.revokeObjectURL(pre.url); return; }
      LM.url = pre ? pre.url : URL.createObjectURL(b);
      a.volume = lmGain(vid); // 유튜브와 같은 음량 맞춤 (큰 곡은 줄임)
      a.src = LM.url;
      var pl = a.play(); if (pl && pl.catch) pl.catch(function () {});
    }).catch(function (e) { if (LM.el === a) a.dispatchEvent(new Event('error')); log('warn', '저장된 곡 파일 읽기 실패: ' + e.message); });
    LM.el = a; LM.vid = vid; LM.at = Date.now();
    (document.body || document.documentElement).appendChild(a);
    document.documentElement.setAttribute('data-glide-local', '');
    ['playing', 'pause', 'loadedmetadata', 'seeked', 'durationchange', 'ratechange'].forEach(function (t) { a.addEventListener(t, function () { lmReport(); }); });
    a.addEventListener('ended', lmEnded);
    a.addEventListener('error', function () {
      log('warn', '저장된 곡 재생 실패 [' + vid + '] → 유튜브로 재생');
      var at0 = Math.floor(a.currentTime || 0);
      G.send('musicLocalEnd', { vid: vid }); LM.want = null; lmStop();
      try { var p = mainPlayer(); if (p && p.loadVideoById) p.loadVideoById(vid, at0 > 3 ? at0 : 0); } catch (e) { /* ignore */ } // 듣던 자리부터 (예전엔 처음부터)
    });
    G.setLocalMedia(lmCmd);
    lmQuiet();
    a.loop = mpRepeatMode() === 'one';
    log('info', '저장된 곡으로 재생 (데이터 없이) [' + vid + ']');
    // 실제로 재생이 시작돼야 '데이터 없이 들은 곡'으로 셈
    a.addEventListener('playing', function once() { a.removeEventListener('playing', once); var sv = gmLsGet('glide:gmData') || {}, m = gmMonth(); if (sv.m !== m) sv = { m: m, b: 0 }; sv.local = (sv.local || 0) + 1; gmLsSet('glide:gmData', sv); });
  }
  function lmStop() {
    var a = LM.el; if (!a) return;
    LM.el = null; LM.vid = null;
    try { var sn = typeof EQ !== 'undefined' && EQ.srcs && EQ.srcs.get(a); if (sn) { sn.disconnect(); EQ.srcs.delete(a); } } catch (e) { /* ignore */ }
    try { a.pause(); a.removeAttribute('src'); a.load(); a.remove(); } catch (e) { /* ignore */ }
    if (LM.url) { try { URL.revokeObjectURL(LM.url); } catch (e) { /* ignore */ } LM.url = null; }
    document.documentElement.removeAttribute('data-glide-local');
    G.setLocalMedia(null);
    var v = mainPlayer() && mainPlayer().querySelector('video'); if (v && v.muted && LM.mutedYt) { v.muted = false; LM.mutedYt = false; }
  }
  // 막아 둔 유튜브 영상이 소리를 내거나 상태를 알리지 않게
  function lmQuiet() {
    var p = mainPlayer(), v = p && p.querySelector('video');
    if (v && !v.muted) { v.muted = true; LM.mutedYt = true; }
    if (v && !v.paused) { try { v.pause(); } catch (e) { /* ignore */ } }
  }
  function lmReport() {
    var a = LM.el; if (!a) return;
    var info = mpInfo(LM.vid);
    LM.repTitle = info.title || ''; LM.repVid = LM.vid;
    G.send('media', { main: true, muted: false, state: a.paused ? 'paused' : 'playing', ad: false, duration: isFinite(a.duration) ? a.duration : 0, position: a.currentTime || 0, rate: a.playbackRate || 1, w: 0, h: 0,
      videoId: LM.vid, title: info.title || '', artist: String(info.artist || '').replace(/\s*-\s*Topic$/i, ''), artwork: 'https://i.ytimg.com/vi/' + LM.vid + '/hqdefault.jpg',
      music: (mpMediaMeta(LM.vid) || {}).music || { repeat: mpRepeatMode(), liked: false } });
  }
  function lmEnded() {
    var a = LM.el; if (!a) return;
    if (MP.sleep && MP.sleep.mode === 'end') { G.send('sleep', { mode: null, until: 0, fired: true }); lmReport(); return; } // 수면 타이머 '이 곡 끝나면'
    if (mpRepeatMode() === 'one') { a.currentTime = 0; a.play().catch(function () {}); return; }
    if (QU.items.length) { quAdvance('음악 다음'); return; }
    if (mpRepeatMode() === 'all') { mpNext(); return; }
    lmReport();
  }
  // 알림·잠금화면·이어폰 조작 (true = 이쪽에서 처리함)
  function lmCmd(cmd, arg) {
    var a = LM.el; if (!a) return false;
    switch (cmd) {
      case 'play': a.play().catch(function () {}); return true;
      case 'pause': a.pause(); return true;
      case 'toggle': if (a.paused) a.play().catch(function () {}); else a.pause(); return true;
      case 'seek': if (typeof arg === 'number') a.currentTime = arg; return true;
      case 'seekBy': if (typeof arg === 'number') a.currentTime = Math.max(0, Math.min((a.duration || 1e9) - 0.5, a.currentTime + arg)); return true;
      case 'next': if (QU.items.length) quAdvance('다음 버튼'); else mpNext(); return true;
      case 'prev': mpPrev(); return true;
      case 'status': lmReport(); return true;
    }
    return false;
  }
  // ---- 가사 (재생 화면 '가사' 버튼): 공개 가사 서비스 LRCLIB(lrclib.net)에서 제목·가수로 찾음 (누를 때만, 받은 가사는 이 폰에 보관).
  //  시간이 맞춰진 가사면 지금 줄을 밝히고 따라 내려감, 줄을 누르면 그 위치로. 유튜브 뮤직 가사는 로그인 없이 받지 못해(어떤 곡도 '가사가 제공되지 않음') 쓰지 않음 ----
  var LY = { el: null, vid: '', lines: null, cur: -1, user: 0 };
  var LY_KEY = 'glide:gmLyr';
  function lyClean(s) { return String(s || '').replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function lyInner(s) { var m = /\(([^)]+)\)/.exec(String(s || '')); return m ? m[1].trim() : ''; }
  function lyParse(lrc) {
    var out = [];
    String(lrc || '').split('\n').forEach(function (ln) {
      var m = /^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/.exec(ln.trim());
      if (m) out.push({ t: +m[1] * 60 + +m[2], x: m[3].trim() });
    });
    return out.length ? out : null;
  }
  function lyCacheGet(vid) { var c = gmLsGet(LY_KEY) || {}; return c[vid] || null; }
  function lyCacheSet(vid, v) {
    var c = gmLsGet(LY_KEY) || {}; c[vid] = v; v.at = Date.now();
    var ks = Object.keys(c); if (ks.length > 80) ks.sort(function (a, b) { return (c[a].at || 0) - (c[b].at || 0); }).slice(0, ks.length - 80).forEach(function (k) { delete c[k]; });
    gmLsSet(LY_KEY, c);
  }
  // 가사 싱크 (2026-12-16 사용자: "가사가 몇 초나 0.몇 초 틀어짐"): 가사(LRCLIB)는 사람이 앨범 음원에 맞춘 시간표라 인트로가 붙은 뮤직비디오·다른 편집이면 몇 초 밀림
  //  → 곡(영상 ID)마다 사용자가 맞춘 만큼(+면 가사를 늦게) 기억. 줄은 0.15초 먼저 밝힘(읽을 틈).
  //  예전엔 timeupdate(약 0.25초 간격)에만 줄을 바꿔 0.25초 앞당긴 값과 섞여 0~0.5초 들쭉날쭉 → 다음 줄 시각에 맞춘 타이머로 바꿈(lyArm)
  var LYO_KEY = 'glide:gmLyrOff', LYT = 0;
  function lyOff(vid) { var o = gmLsGet(LYO_KEY) || {}; return +o[vid] || 0; } // 메모하지 않음: 다른 웹뷰가 바꾸거나 백업을 불러온 값도 바로
  function lyOffSet(vid, off) {
    var LYO = gmLsGet(LYO_KEY) || {}; off = Math.round(off * 10) / 10;
    if (Math.abs(off) >= 0.05) LYO[vid] = off; else delete LYO[vid];
    var ks = Object.keys(LYO); if (ks.length > 300) delete LYO[ks[0]];
    gmLsSet(LYO_KEY, LYO);
  }
  function lyNowT(v) { return (v ? v.currentTime : 0) + 0.15 - lyOff(mpVid()); }
  function lyIdx(lines, t) { var k = -1; for (var i = 0; i < lines.length; i++) { if (lines[i].t <= t) k = i; else break; } return k; }
  function lyAll() { try { lyTick(false); if (MP.lpData) lpDraw(); lyrDraw(); } catch (e) { /* ignore */ } }
  function lyArm() {
    if (LYT) { G.clearTimeout.call(W, LYT); LYT = 0; }
    var d = MP.lpData, lines = (d && (d.lines || (d.lines = lyParse(d.synced)))) || (LY.vid === mpVid() && LY.lines), v = mpVideo();
    if (!lines || !v || v.paused || v.readyState < 3 || document.hidden || !MP.on) return; // 버퍼링 중엔 시각이 멈춰 있음 → 다시 움직이면 timeupdate 가 다시 맞춤
    var t = lyNowT(v), k = lyIdx(lines, t), nt = lines[k + 1] && lines[k + 1].t;
    if (nt == null) return;
    var ms = (nt - t) / (v.playbackRate || 1) * 1000 + 12;
    if (ms > 20000) return; // 멀면 다음 timeupdate 가 다시 맞춤
    LYT = G.setTimeout.call(W, function () { LYT = 0; lyAll(); lyArm(); }, Math.max(40, ms));
  }
  function lyFetch(info, dur) {
    var t = lyClean(info.title), a = lyClean(info.artist), a2 = lyInner(info.artist);
    var urls = [
      'https://lrclib.net/api/search?track_name=' + encodeURIComponent(t) + '&artist_name=' + encodeURIComponent(a),
      a2 ? 'https://lrclib.net/api/search?track_name=' + encodeURIComponent(t) + '&artist_name=' + encodeURIComponent(a2) : null,
      'https://lrclib.net/api/search?q=' + encodeURIComponent(t + ' ' + a)
    ].filter(Boolean);
    var pick = function (list) {
      list = (list || []).filter(function (x) { return x && !x.instrumental && (x.syncedLyrics || x.plainLyrics); });
      if (!list.length) return null;
      // 한국어 곡이면 한글 가사 먼저 (같은 곡에 로마자로 옮긴 가사가 따로 올라와 있기도 함 — 폰 확인), 그다음 시간이 맞춰진 가사
      var ko = function (x) { return /[가-힣]/.test(x.syncedLyrics || x.plainLyrics || ''); };
      var wantKo = list.some(ko);
      list.sort(function (x, y) {
        var dx = dur ? Math.abs((x.duration || 0) - dur) : 0, dy = dur ? Math.abs((y.duration || 0) - dur) : 0;
        return (dx > 15) - (dy > 15) || (wantKo ? ko(y) - ko(x) : 0) || (!!y.syncedLyrics - !!x.syncedLyrics) || dx - dy;
      });
      var b = list[0];
      if (dur && Math.abs((b.duration || 0) - dur) > 20) return null; // 길이가 많이 다르면 다른 곡
      return { synced: b.syncedLyrics || '', plain: b.plainLyrics || '', name: b.trackName + ' · ' + b.artistName };
    };
    var i = 0;
    var next = function () {
      if (i >= urls.length) return Promise.resolve(null);
      return fetch(urls[i++], { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : []; }).then(function (l) { return pick(l) || next(); }, function () { return next(); });
    };
    return next();
  }
  function lyClose() {
    var e = LY.el; if (!e) return; LY.el = null;
    lastGeom = ''; G.setTimeout.call(W, reportGeom, 0);
    e.classList.add('out'); G.setTimeout.call(W, function () { e.remove(); }, 220);
  }
  function lyOpen() {
    if (LY.el) { lyClose(); return; }
    var vid = mpVid(), info = mpInfo(vid), v = mpVideo(), dur = v && isFinite(v.duration) ? v.duration : 0;
    var body = G.el('div', { 'class': 'lyb' }, [G.el('div', { 'class': 'lyn', text: '가사를 찾는 중…' })]);
    var close = G.el('button', { type: 'button', 'class': 'ib', 'aria-label': '가사 닫기' }, [G.el('i', { style: '-webkit-mask-image:url("' + gmIcon('down') + '")' })]);
    close.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); lyClose(); }, true);
    var src = G.el('div', { 'class': 'lys' });
    var ov = G.el('button', { type: 'button', 'class': 'v', 'aria-label': '가사 싱크 되돌리기' });
    var ofs = G.el('div', { 'class': 'lyo', hidden: '' }, [
      G.el('button', { type: 'button', 'data-d': '-0.5', text: '‹ 가사 빠르게', 'aria-label': '가사를 0.5초 빠르게' }), ov,
      G.el('button', { type: 'button', 'data-d': '0.5', text: '가사 늦게 ›', 'aria-label': '가사를 0.5초 늦게' })]);
    var ovDraw = function () { var o = lyOff(vid); ov.textContent = o ? (o > 0 ? o.toFixed(1) + '초 늦게' : (-o).toFixed(1) + '초 빠르게') : '싱크 맞음'; ov.classList.toggle('on', !!o); };
    ofs.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button'); if (!b) return;
      e.preventDefault(); e.stopPropagation();
      lyOffSet(vid, b === ov ? 0 : lyOff(vid) + parseFloat(b.getAttribute('data-d')));
      ovDraw(); MP.lyrK = -2; MP.lpK = null; LY.user = 0; lyTick(true); if (MP.lpData) lpDraw(); lyrDraw(); lyArm();
    }, true);
    LY.el = G.el('div', { 'class': 'ly', 'data-glide': 'music' }, [G.el('div', { 'class': 'lyh' }, [G.el('div', {}, [G.el('b', { text: info.title || '' }), G.el('span', { text: info.artist || '' })]), close]), body, ofs, src]);
    MP.el.appendChild(LY.el);
    lastGeom = ''; reportGeom();
    body.addEventListener('scroll', function () { if (Date.now() - (LY.prog || 0) > 900) LY.user = Date.now(); }, { passive: true });
    LY.vid = vid; LY.lines = null; LY.cur = -1;
    var show = function (r) {
      if (!LY.el || LY.vid !== vid) return;
      recClear(body);
      if (!r) { body.appendChild(G.el('div', { 'class': 'lyn', text: '이 곡의 가사를 찾지 못했어요' })); return; }
      var lines = lyParse(r.synced);
      if (lines) {
        LY.lines = lines;
        lines.forEach(function (l, k) {
          var d = G.el('p', { text: l.x || '♪' });
          d.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var vv = mpVideo(); if (vv) { MPG.until = 0; vv.currentTime = Math.max(0, l.t + lyOff(vid)); LY.user = 0; } }, true);
          body.appendChild(d);
        });
        lyTick(true); ofs.hidden = false; ovDraw(); lyArm();
      } else body.appendChild(G.el('pre', { text: r.plain }));
      src.textContent = '가사: LRCLIB' + (lines ? ' · 줄을 누르면 그 부분부터' : '');
    };
    var c = lyCacheGet(vid);
    if (c) { show(c.none ? null : c); return; }
    lyFetch(info, dur).then(function (r) { lyCacheSet(vid, r || { none: true }); show(r); }, function () { show(null); });
  }
  // 지금 부르는 줄 밝히기 (손으로 넘기는 중이면 4초 동안 따라가지 않음)
  function lyTick(jump) {
    if (!LY.el || !LY.lines) return;
    if (LY.vid !== mpVid()) { lyClose(); return; }
    var v = mpVideo(); if (!v) return;
    var k = lyIdx(LY.lines, lyNowT(v));
    if (k === LY.cur && !jump) return;
    var ps = LY.el.querySelectorAll('.lyb p');
    if (ps[LY.cur]) ps[LY.cur].classList.remove('on');
    LY.cur = k;
    if (ps[k]) {
      ps[k].classList.add('on');
      if (Date.now() - LY.user > 4000 || jump) { var b = LY.el.querySelector('.lyb'); LY.prog = Date.now(); b.scrollTo({ top: ps[k].offsetTop - b.clientHeight * 0.38, behavior: jump ? 'auto' : 'smooth' }); LY.user = 0; }
    }
  }
  // ---- 재생 화면 '+ 담기': 지금 곡을 플레이리스트에 (새로 만들기 포함) ----
  function mpPlPick() {
    if (MP.sl) { mpSleepClose(); return; }
    var v = mpVid(), info = mpInfo(v), item = { id: v, title: info.title || '', artist: info.artist || '' };
    var box = G.el('div', { 'class': 'sl', 'data-glide': 'music' }, [G.el('div', { 'class': 'slg' }), G.el('h3', { text: '플레이리스트에 담기' }), G.el('p', { text: info.title || '' })]);
    var form = null;
    var nb = G.el('button', { type: 'button', 'class': 'plnew', text: '+ 새 플레이리스트' });
    nb.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (form) return;
      var input = G.el('input', { type: 'text', placeholder: '플레이리스트 이름', maxlength: '40', enterkeyhint: 'done' });
      var ok = G.el('button', { type: 'button', 'class': 'plok', text: '만들고 담기' });
      var done = function () { var n = input.value.trim(); if (!n) { input.focus(); return; } var p = plNew(n); plAdd(p.id, [item]); mpSleepClose(); gmToastPlayer(plAddedMsg(p, 1, 1)); };
      ok.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); done(); }, true);
      input.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); done(); } });
      form = G.el('div', { 'class': 'plform' }, [input, ok]);
      nb.replaceWith(form);
      G.setTimeout.call(W, function () { try { input.focus(); } catch (x) { /* ignore */ } }, 50);
    }, true);
    box.appendChild(nb);
    plAll().forEach(function (p) {
      var has = p.items.some(function (x) { return x.id === v; });
      var b = G.el('button', { type: 'button', 'class': 'plrow' }, [plCover(p, 40), G.el('span', { text: p.name }), G.el('small', { text: has ? '담김' : p.items.length + '곡' })]);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var n = plAdd(p.id, [item]); mpSleepClose(); gmToastPlayer(plAddedMsg(p, n, 1)); }, true);
      box.appendChild(b);
    });
    var scrim = G.el('div', { 'class': 'sls', 'data-glide': 'music' });
    scrim.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); mpSleepClose(); }, true);
    MP.sl = { box: box, scrim: scrim };
    MP.el.appendChild(scrim); MP.el.appendChild(box);
    lastGeom = ''; reportGeom();
  }
  // ---- 뮤직비디오 보기: 이 곡을 음악 모드가 아닌 보통 영상(원래 화질)으로. 다음 곡부터는 다시 음악으로 ----
  function mpMv() {
    var v = mpVid(); if (!v) return;
    document.documentElement.setAttribute('data-glide-mv', v);
    if (LM.el) { G.send('musicLocalEnd', { vid: v }); LM.want = null; lmStop(); }
    MP.showVideo = false;
    try { var p = mainPlayer(); if (p && p.loadVideoById) p.loadVideoById(v, 0); } catch (e) { /* ignore */ }
    log('info', '뮤직비디오 보기 [' + v + ']');
    mpTick();
  }
  // 영상 보기 중: 오른쪽 위 ♪ 버튼으로 음악 화면으로 돌아옴
  function mpVideoBack() {
    if (MP.back && MP.back.isConnected) return;
    MP.back = G.el('button', { type: 'button', 'data-glide': 'music', 'aria-label': '음악 화면', style: 'all:unset;position:fixed;right:12px;top:12px;z-index:2147483600;width:40px;height:40px;border-radius:20px;background:rgba(0,0,0,.55);cursor:pointer;display:flex;align-items:center;justify-content:center' },
      [G.el('i', { style: 'width:22px;height:22px;background-color:#fff;-webkit-mask:url("' + gmIcon('note') + '") center/22px 22px no-repeat' })]);
    MP.back.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); MP.showVideo = false; mpTick(); }, true);
    document.body.appendChild(MP.back);
  }
  // 마지막 곡이 끝남: 전체 반복이면 처음부터 (대기열이 비면 유튜브 자동 재생이 엉뚱한 영상을 틀지 않게)
  document.addEventListener('ended', function (e) {
    if (!(MP.on || MP.sentOn) || QU.items.length || LP.on || LM.el || Date.now() - (QU.advancedAt || 0) < 2000) return;
    var p = mainPlayer();
    if (!p || !p.contains(e.target)) return;
    if (mpRepeatMode() === 'all') mpNext();
    else { try { p.pauseVideo && p.pauseVideo(); } catch (x) { /* ignore */ } }
  }, true);
  ['timeupdate', 'play', 'pause', 'playing', 'durationchange'].forEach(function (t) {
    document.addEventListener(t, function () {
      if (MP.on) { try { if (mpVid() && MP.likeVid !== mpVid()) mpLikeLoad(mpVid()); mpLog(); mpFade(); xfTick(); lyTick(false); lmPrefetch(); lmLoudSave(); if (MP.lpData) lpDraw(); lyArm(); } catch (e) { /* ignore */ } } // 화면이 꺼져 있어도(잠금화면·PIP) 기록·소리 줄이기
      if (MP.on && MP.el && !MP.el.hidden) { try { mpTick(); } catch (e) { /* ignore */ } }
    }, true);
  });
  (function mpLoop() { try { if (role() === 'player') mpTick(); } catch (e) { /* ignore */ } G.setTimeout.call(W, mpLoop, 500); })();
  // ---------------------------------------------------------------- 탭마다 보던 자리 기억 (2026-11-20 사용자: "홈에서 내렸다가 다른 탭에 갔다 다시 홈을 누르면 맨 위로 감 →
  // 보던 화면으로. 홈을 한 번 더 누르면 맨 위로. 나머지 탭도 마찬가지" — 유튜브 앱과 같음)
  // 모바일 유튜브 웹은 탭을 옮겼다 돌아오면 그 화면을 새로 그려 맨 위부터 몇 개만 보여 줌(같은 목록, 폰 CDP 확인), 같은 탭을 다시 누르면 목록을 새로 받으며 맨 위로.
  // → 떠날 때 맨 위에 보이던 영상(ID·화면 위치)과 스크롤을 기억하고, 돌아오면 그 영상이 그려질 때까지 조용히 내려가 같은 자리에 맞춤(그동안 목록은 가림, 최대 4초).
  //   지금 탭을 다시 누르면 새로고침 없이 부드럽게 맨 위로, 이미 맨 위면 유튜브 그대로(새로고침)
  // 모바일 유튜브는 탭 이동 때 yt-navigate-finish 를 안 보내기도 해서(폰 확인) 주소가 바뀌는 것을 직접 지켜봄
  var TABPOS = {};
  // 탭 목록 보관: 모바일 유튜브는 탭을 다시 열면 목록(/youtubei/v1/browse)을 새로 받아 추천 순서가 바뀜(폰 확인 — 뒤로 가기도 같음).
  // 그래서 보던 영상을 못 찾고 목록을 가린 채 기다렸음(사용자: "구독에서 홈으로 갈 때 로딩이 긺"). 둘러보기 웹뷰의 탭 목록 응답을 요청 내용(첫 묶음 browseId, 다음 묶음 continuation)별로
  // 기억했다가, 탭을 눌러 옮긴 직후(TC.until)에만 같은 요청에 그대로 돌려줌 → 같은 목록이 바로 그려지고 보던 영상도 바로 찾음.
  // 지금 탭을 맨 위에서 다시 누르거나(유튜브 새로고침) 당겨서 새로고침하면 새로 받음. 유튜브가 fetch 를 문서 시작 때 잡아 두므로 여기(문서 시작)에서 감쌈
  var TC = { map: {}, keys: [], until: 0, initPath: location.pathname };
  // 보관 목록·위치를 쓰는 시간: 10분 (사용자: 30분이면 홈이 갱신 안 될 수 있음 → 10분. 그 뒤에는 유튜브가 새 목록)
  var TC_MS = 10 * 60e3;
  // 앱을 켠 뒤 처음 그린 탭 목록은 요청이 아니라 페이지에 들어 있음(ytInitialData, 요청 응답과 같은 모양 — 폰 확인) → 그 탭을 처음 떠날 때 같은 열쇠로 보관.
  // 안 하면 앱을 켜고 처음 탭을 오갈 때 유튜브가 홈을 새로 받아 순서가 바뀌어 보던 자리를 못 찾았음
  var TC_INIT = { '/': 'FEwhat_to_watch', '/feed/subscriptions': 'FEsubscriptions' };
  function tcSeedInitial(path) {
    if (path !== TC.initPath || TC.seeded || !TC_INIT[path]) return;
    TC.seeded = true;
    var key = 'b:' + TC_INIT[path] + ':';
    if (TC.map[key]) return;
    try { var d = W.ytInitialData; if (d && typeof d === 'object' && d.contents) { var t = JSON.stringify(d); if (t.length < 5e6) { TC.map[key] = { text: t, t: Date.now() }; TC.keys.push(key); } } } catch (e) { /* ignore */ }
  }
  function tcKey(body) {
    if (typeof body !== 'string' || body.length > 20000) return null;
    var o; try { o = JSON.parse(body); } catch (e) { return null; }
    if (!o || typeof o !== 'object') return null;
    if (o.continuation) return 'c:' + o.continuation;
    if (o.browseId && /^FE/.test(o.browseId)) return 'b:' + o.browseId + ':' + (o.params || '');
    return null;
  }
  // 유튜브는 요청 내용을 gzip 으로 압축해 Uint8Array 로 보냄(폰 네트워크 기록: 1f 8b …) → 풀어서 읽음. 보내는 내용은 그대로
  function tcBodyText(body) {
    try {
      if (typeof body === 'string') return Promise.resolve(body);
      if (W.Blob && body instanceof W.Blob) return body.arrayBuffer().then(function (b) { return tcBodyText(new Uint8Array(b)); });
      var u8 = body instanceof Uint8Array ? body : (body instanceof ArrayBuffer ? new Uint8Array(body) : null);
      if (!u8 || u8.length > 200000) return Promise.resolve(null);
      if (u8[0] === 0x1f && u8[1] === 0x8b) {
        if (!W.DecompressionStream) return Promise.resolve(null);
        return new W.Response(new W.Blob([u8]).stream().pipeThrough(new W.DecompressionStream('gzip'))).text();
      }
      return Promise.resolve(new TextDecoder().decode(u8));
    } catch (e) { return Promise.resolve(null); }
  }
  (function () {
    var prev = W.fetch;
    if (typeof prev !== 'function') return;
    var tcFetch = function fetch(input, init) {
      var args = arguments;
      try {
        var url = typeof input === 'string' ? input : (input && input.url) || '';
        // 유튜브는 fetch(new Request(주소, {method:'POST', body})) 로 부름(init 없음, 폰 진단) → Request 복사본에서 내용을 읽음 (원래 요청은 그대로 보냄)
        var src = init && init.body ? Promise.resolve(init.body) : (W.Request && input instanceof W.Request && input.method === 'POST' ? input.clone().arrayBuffer().then(function (b) { return new Uint8Array(b); }) : null);
        if (role() === 'browse' && url.indexOf('/youtubei/v1/browse') !== -1 && src) {
          return src.then(tcBodyText).then(function (text) { return tcKey(text); }, function () { return null; }).then(function (key) {
            var hit = key && TC.map[key], now = Date.now();
            if (hit && now < TC.until && now - hit.t < TC_MS) {
              log('info', '탭 목록: 보관한 목록으로 (' + key.slice(0, 2) + ')');
              var nr = new W.Response(hit.text, { status: 200, headers: { 'content-type': 'application/json; charset=UTF-8' } });
              try { Object.defineProperty(nr, 'url', { value: new URL(url, location.href).href }); } catch (e) { /* ignore */ }
              return nr;
            }
            var pr = prev.apply(W, args);
            if (key) pr.then(function (res) {
              if (!res || !res.ok) return;
              res.clone().text().then(function (t) {
                if (!t || t.length > 5e6) return;
                if (!TC.map[key]) { TC.keys.push(key); if (TC.keys.length > 40) delete TC.map[TC.keys.shift()]; }
                TC.map[key] = { text: t, t: Date.now() };
              }, function () {});
            }, function () {});
            return pr;
          });
        }
      } catch (e) { /* 아래로 */ }
      return prev.apply(W, args);
    };
    try { W.fetch = G.disguise ? G.disguise(tcFetch, prev) : tcFetch; } catch (e) { /* ignore */ }
  })();
  function tabKey() {
    var p = location.pathname;
    return role() === 'browse' && onYT() && (p === '/' || p.indexOf('/feed/') === 0) ? p : null;
  }
  function tabTop() { var h = document.querySelector('ytm-mobile-topbar-renderer'); return h ? Math.max(0, h.getBoundingClientRect().bottom) : 48; }
  function tabAnchor() {
    var top = tabTop() + 4;
    var items = document.querySelectorAll('ytm-rich-item-renderer, ytm-video-with-context-renderer, ytm-compact-video-renderer, ytm-item-section-renderer ytm-compact-link-renderer');
    for (var i = 0; i < items.length; i++) {
      var r = items[i].getBoundingClientRect();
      if (r.height < 40 || r.bottom <= top) continue;
      var a = items[i].querySelector('a[href*="watch?v="]');
      var m = a && /[?&]v=([\w-]{11})/.exec(a.getAttribute('href') || '');
      if (m) return { id: m[1], off: r.top };
    }
    return null;
  }
  function tabFind(id) {
    var as = document.querySelectorAll('a[href*="v=' + id + '"]');
    for (var i = 0; i < as.length; i++) {
      if (as[i].closest('ytm-video-preview, #video-preview-portal')) continue; // 미리보기 플레이어 안의 링크는 아님
      var it = as[i].closest('ytm-rich-item-renderer, ytm-video-with-context-renderer, ytm-compact-video-renderer');
      if (it && it.getBoundingClientRect().height > 0) return it;
    }
    return null;
  }
  var tabRestoring = 0;
  function tabRestoreEnd() { tabRestoring = 0; document.documentElement.classList.remove('glide-tabrestore'); }
  function tabRestore(st) {
    var gen = ++tabRestoring, t0 = Date.now();
    document.documentElement.classList.add('glide-tabrestore');
    (function step() {
      if (gen !== tabRestoring) return;
      var it = st.id && tabFind(st.id);
      if (it) {
        W.scrollBy(0, it.getBoundingClientRect().top - st.off); tabRestoreEnd(); log('info', '탭 위치: 보던 자리로 (' + (Date.now() - t0) + 'ms)');
        // 맞춘 뒤 유튜브가 위쪽을 더 그리면 밀려남 → 잠깐 뒤 다시 확인해 바로잡음 (사용자가 그사이 스크롤하면 그만)
        var y0 = W.scrollY;
        [300, 800, 1500].forEach(function (ms) { G.setTimeout.call(W, function () {
          if (gen !== tabRestoring && tabRestoring !== 0) return;
          if (Math.abs(W.scrollY - y0) > 4) return;
          var again = tabFind(st.id);
          if (again) { var d = again.getBoundingClientRect().top - st.off; if (Math.abs(d) > 24) { W.scrollBy(0, d); y0 = W.scrollY; } }
        }, ms); });
        return;
      }
      var max = document.documentElement.scrollHeight - innerHeight;
      if (Date.now() - t0 > 2500) { if (st.y) W.scrollTo(0, Math.min(st.y, max)); tabRestoreEnd(); log('info', '탭 위치: 보던 영상을 못 찾아 스크롤 위치로'); return; }
      // 목록이 아직 덜 그려졌으면 끝까지 내려 다음 묶음을 그리게 함 (보이지 않게 가린 채)
      if (max > 0) W.scrollTo(0, Math.min(st.y || max, max));
      G.setTimeout.call(W, step, 40); // 유튜브는 아래까지 내려야 다음 묶음을 그림 → 자주 내려 빨리 그리게
    })();
  }
  var tabWatch = 0;
  function tabWatchFrom(from) {
    var gen = ++tabWatch, t0 = Date.now();
    (function look() {
      if (gen !== tabWatch || Date.now() - t0 > 6000) return;
      var k = tabKey();
      if (location.pathname !== from) { try { updateHideWatched(); } catch (e) { /* ignore */ } }
      if (location.pathname !== from && k) {
        var st = TABPOS[k];
        if (st && Date.now() - st.t < TC_MS && (st.y > 50 || st.id)) { G.setTimeout.call(W, function () { tabRestore(st); }, 60); }
        return;
      }
      G.setTimeout.call(W, look, 50);
    })();
  }
  // window 캡처: 추천 화면 닫기(document 캡처)보다 먼저 봄 — 추천 화면이 열려 있으면 '같은 탭'이 아님
  W.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest || role() !== 'browse' || !S().enabled || !onYT()) return;
    var item = t.closest('ytm-pivot-bar-item-renderer');
    if (!item) return;
    var cur = tabKey();
    var sel = item.querySelector('[aria-selected="true"]');
    if (sel && !REC.open && cur) {
      // 지금 탭을 다시 누름: 내려가 있으면 새로고침 없이 맨 위로, 이미 맨 위면 유튜브 그대로(새로고침)
      delete TABPOS[cur];
      if ((W.scrollY || 0) > 10) { stopAll(e); tabRestoreEnd(); W.scrollTo({ top: 0, behavior: 'smooth' }); }
      else TC.until = 0; // 맨 위에서 다시 누름 = 유튜브 새로고침: 보관 목록을 쓰지 않음
      return;
    }
    if (cur && !REC.open) { TABPOS[cur] = { y: W.scrollY || 0, t: Date.now(), id: (tabAnchor() || {}).id, off: (tabAnchor() || {}).off }; tcSeedInitial(cur); }
    tabRestoreEnd();
    TC.until = Date.now() + 8000; // 옮긴 탭의 목록(첫 묶음·보던 자리까지의 다음 묶음)은 보관한 것으로
    tabWatchFrom(location.pathname);
  }, true);

  // 홈·구독·내 페이지 탭, 상단 로고를 누르면 추천 화면을 닫음 (그 화면으로)
  document.addEventListener('click', function (e) {
    if (!REC.open || !e.target || !e.target.closest) return;
    if (e.target.closest('ytm-pivot-bar-item-renderer, .mobile-topbar-header-endpoint, header button.topbar-button-search-button')) recClose();
  }, true);
  // 영상 웹뷰: 많이 본 영상 알림 (영상 길이의 60% 또는 10분 넘게 봄, 영상마다 한 번) → 추천 탭의 '본 영상과 비슷'
  var recSent = '';
  document.addEventListener('timeupdate', function (e) {
    if (role() !== 'player' || !onWatch() || !S().enabled) return;
    var v = e.target, p = mainPlayer();
    if (!p || !v || !p.contains(v) || G.inAd() || document.documentElement.hasAttribute('data-glide-capture')) return; // 저장(16배속) 중은 본 것이 아님 (전수조사 반영)
    if (MP.on || (G.musicNow && G.musicNow())) return; // 음악은 동영상 추천 학습에 넣지 않음
    var d = v.duration;
    if (!isFinite(d) || d < 90 || v.currentTime < Math.min(d * 0.6, 600)) return;
    var vd = null;
    try { vd = p.getVideoData && p.getVideoData(); } catch (x) { /* ignore */ }
    var id = (vd && vd.video_id) || new URLSearchParams(location.search).get('v');
    if (!id || recSent === id) return;
    recSent = id;
    G.send('recWatched', { videoId: id, title: (vd && vd.title) || document.title.replace(/ - YouTube$/, ''), channel: (vd && vd.author) || '' });
  }, true);

  // ---- 댓글 창을 유튜브 앱처럼 (2026-11-25 폴드2 비교) ----
  //  앱: '@이름 • 7년 전' 한 줄, ⋮는 이름 줄 오른쪽 위, 답글 줄은 '답글 742개 ›'(말풍선 옆 숫자 없음). 웹: 시간이 오른쪽 끝, ⋮는 버튼 줄, '답글 더보기'.
  //  유튜브 요소의 글자는 바꾸지 않고(다시 그려도 깨지지 않게) data-glide-rc 값 + CSS 로 겉모습만
  (function () {
    var st = G.el('style', { 'data-glide': 'cm-app' });
    st.textContent = 'ytm-engagement-panel .YtmCommentRendererHeader{justify-content:flex-start!important;padding-right:30px}' +
      'ytm-engagement-panel .YtmCommentRendererPublishedTime{margin-left:0!important;flex:none}ytm-engagement-panel .YtmCommentRendererPublishedTime::before{content:"\\00a0\\2022\\00a0"}' +
      'ytm-engagement-panel .YtmCommentRendererContent{position:relative!important}ytm-engagement-panel .YtmCommentRendererMenu{position:absolute!important;top:-10px;right:-8px}' +
      'ytm-engagement-panel .YtmCommentRendererIcons:nth-of-type(3) .YtmCommentRendererCount{display:none}' +
      'ytm-engagement-panel [data-glide-rc]{font-size:0!important}ytm-engagement-panel [data-glide-rc]::before{content:attr(data-glide-rc);font-size:14px;font-weight:500}' +
      'ytm-engagement-panel [data-glide-rc]::after{content:"";display:inline-block;width:6px;height:6px;margin-left:7px;border:solid currentColor;border-width:0 1.6px 1.6px 0;transform:translateY(-2px) rotate(-45deg);font-size:14px}';
    var mountSt = function () { var p = document.head || document.documentElement; if (p && st.parentNode !== p) p.appendChild(st); };
    mountSt(); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountSt, { once: true });
    function cmLabels() {
      var ths = document.querySelectorAll('ytm-engagement-panel ytm-comment-thread-renderer');
      for (var i = 0; i < ths.length; i++) {
        var th = ths[i], rr = th.querySelector('ytm-comment-replies-renderer');
        if (!rr) continue;
        var span = rr.querySelector(':scope > ytm-continuation-item-renderer button .ytAttributedStringHost');
        var opened = rr.querySelector('ytm-comment-renderer');
        if (!span) continue;
        if (opened) { if (span.hasAttribute('data-glide-rc')) span.removeAttribute('data-glide-rc'); continue; }
        var cnt = th.querySelector(':scope > ytm-comment-renderer .YtmCommentRendererIcons:nth-of-type(3) .YtmCommentRendererCount');
        var n = cnt && cnt.textContent.trim();
        var label = n ? '답글 ' + n + '개' : '답글 보기';
        if (span.getAttribute('data-glide-rc') !== label) span.setAttribute('data-glide-rc', label);
      }
    }
    (function tick() { try { if (role() === 'player' && S().enabled && document.querySelector('ytm-engagement-panel ytm-comment-thread-renderer')) { mountSt(); cmLabels(); } } catch (e) { /* ignore */ } G.setTimeout.call(W, tick, 500); })();
  })();

  // ---- 댓글·설명의 타임스탬프 (같은 영상): 유튜브 앱처럼 그 시간으로 바로 (2026-11-25 사용자) ----
  // 모바일 웹은 누르면 조작부(어두운 막)+로딩 동그라미를 띄웠다 지워 화면이 한 번 깜빡였음 → 클릭을 가로채 플레이어만 옮김. 창(댓글·설명)은 그대로
  function tsSecs(t) {
    if (!t) return -1;
    if (/^\d+s?$/.test(t)) return parseInt(t, 10);
    var m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);
    return m && (m[1] || m[2] || m[3]) ? (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + (+(m[3] || 0)) : -1;
  }
  document.addEventListener('click', function (e) {
    if (role() !== 'player' || !onWatch() || !S().enabled || !e.isTrusted) return;
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var u; try { u = new URL(a.getAttribute('href'), location.href); } catch (x) { return; }
    var here = new URLSearchParams(location.search).get('v');
    if (u.pathname !== '/watch' || !here || u.searchParams.get('v') !== here) return;
    var t = tsSecs(u.searchParams.get('t'));
    var p = mainPlayer(), v = p && p.querySelector('video');
    if (t < 0 || !v || G.inAd()) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    if (isFinite(v.duration) && v.duration > 0) t = Math.min(t, v.duration - 0.5);
    // 받아 오는 동안 유튜브가 띄우는 조작부·로딩 동그라미를 감춤(두 번 탭과 같은 방식) → 다시 재생되면 유튜브가 직접 닫게 함
    document.documentElement.classList.add('glide-dt-on');
    if (DT.ctlTimer) G.clearTimeout.call(W, DT.ctlTimer);
    DT.ctlTimer = G.setTimeout.call(W, dtEndControls, 3000);
    var done = function () { v.removeEventListener('playing', done); v.removeEventListener('seeked', done); if (DT.ctlTimer) G.clearTimeout.call(W, DT.ctlTimer); DT.ctlTimer = G.setTimeout.call(W, dtEndControls, 250); };
    v.addEventListener('playing', done); v.addEventListener('seeked', done);
    v.currentTime = t;
    if (v.paused) v.play().catch(function () {});
    log('info', '타임스탬프 → ' + t + '초 (조작부·깜빡임 없이)');
  }, true);

  // ---- 명장면 지도 (2026-12-16 사용자: 댓글 속 시간("3:12 여기 미쳤다")을 진행 막대에 점으로, 누르면 그 장면 + 댓글) ----
  // 댓글 첫 쪽 토큰(플레이어 getWatchNextResponse 의 continuationCommand 'Eg0S…', 인기순)으로 로그인 없이(yti) 최대 5쪽(약 100개, 쪽마다 0.15초) 받아
  // 본문 속 같은 영상 시간 링크(watchEndpoint.startTimeSeconds)를 모음. 가까운 시간끼리 묶고(영상 길이 1.2%, 4~30초) 좋아요로 무게 → 위 8곳.
  // 시간이 4개 넘게 든 댓글(목차·타임라인)은 한 곳 무게를 나눔. 3분 넘는 영상, 앱이 보일 때만, 음악·라이브·광고·저장 중 제외. 설정 sceneMap(기본 켬)
  // 점은 유튜브 진행 막대 안(.ytPlayerProgressBarProgressBar)에 넣어 막대와 같이 나타나고 사라짐.
  // 막대를 탭만 하면 유튜브는 옮기지 않음(끌어야 옮김, 실제 사이트) → 점 근처 탭(click)만 Glide 가 받아 그 시각으로 + 말풍선
  var SCN = { vid: '', list: null, busy: false, cache: {}, bub: null, bubT: 0, live: false, liveAt: 0, retryAt: 0 };
  function scnOn() {
    return S().enabled && S().sceneMap !== false && role() === 'player' && onWatch() && !G.musicNow() &&
      !document.documentElement.hasAttribute('data-glide-mv') && !G.capturing();
  }
  function scnHit(cr, vid, dur, hits) {
    var runs = (cr.contentText && cr.contentText.runs) || [], lines = [{ s: '', ts: [] }], n = 0;
    runs.forEach(function (r) {
      var we = r.navigationEndpoint && r.navigationEndpoint.watchEndpoint, t = we && we.startTimeSeconds != null && (!we.videoId || we.videoId === vid) ? +we.startTimeSeconds : -1;
      if (t >= 2 && t < dur - 1) { lines[lines.length - 1].ts.push(t); n++; return; } // 시간 글자는 말풍선에서 뺌(시간은 따로 보임)
      String(r.text || '').split('\n').forEach(function (x, i) { if (i) lines.push({ s: '', ts: [] }); lines[lines.length - 1].s += x; });
    });
    if (!n) return 0;
    var tidy = function (x) { return x.replace(/\s+/g, ' ').replace(/^[\s\-~:·•|,.]+/, '').trim(); };
    var all = tidy(lines.map(function (l) { return l.s; }).join(' '));
    var lk = recText(cr.voteCount), likes = Math.max(0, gmViews(lk + '회')); // gmViews 는 '회' 앞 숫자를 읽음 (1.2천·3만 그대로)
    var w = (1 + Math.log(1 + likes) / Math.LN10) / (n > 3 ? n : 1);
    lines.forEach(function (l) {
      var tx = tidy(l.s);
      l.ts.forEach(function (t) { hits.push({ t: t, w: w, likes: likes, lk: likes ? lk : '', text: tx.length > 1 ? tx : all, cid: cr.commentId || all, real: n <= 3 }); });
    });
    return n <= 3 ? 1 : 0; // 목차·타임라인 댓글은 '장면 댓글' 수에 안 셈 (받기 그만둘 기준)
  }
  function scnPick(hits, dur) {
    var win = Math.max(4, Math.min(30, dur * 0.012)), groups = [], g = null;
    hits.sort(function (a, b) { return a.t - b.t; }).forEach(function (h) {
      if (!g || h.t - g.t0 > win) groups.push(g = { t0: h.t, hs: [] });
      g.hs.push(h);
    });
    // 점끼리 영상 길이 3.5%(폭 360 에서 약 13px)보다 가까우면 무게 큰 쪽에 합침 (붙은 두 점은 눌러도 어느 쪽인지 모름 — 실제 사이트 129·132초)
    // 한 댓글은 한 번만 셈('3:10~3:40' 같은 댓글이 두 배 무게·'댓글 2개'가 됐음)
    var gap = Math.max(win, dur * 0.035), out = [];
    var score = function (ids) { var s = 0; for (var k in ids) s += ids[k]; return s; };
    groups.map(function (gr) {
      var ids = {}, real = false;
      gr.hs.forEach(function (h) { ids[h.cid] = Math.max(ids[h.cid] || 0, h.w); if (h.real) real = true; });
      gr.hs.sort(function (a, b) { return b.w - a.w || b.likes - a.likes; });
      return { t: gr.hs[0].t, ids: ids, real: real, top: gr.hs[0] };
    }).sort(function (a, b) { return score(b.ids) - score(a.ids); }).forEach(function (x) {
      var near = out.filter(function (o) { return Math.abs(o.t - x.t) < gap; })[0];
      if (!near) { out.push(x); return; }
      for (var k in x.ids) near.ids[k] = Math.max(near.ids[k] || 0, x.ids[k]);
      if (x.real) near.real = true;
    });
    // 진짜 장면이 3곳 넘으면 목차 댓글로만 생긴 자리(챕터 시작)는 뺌
    var reals = out.filter(function (x) { return x.real; }).length;
    if (reals >= 3) out = out.filter(function (x) { return x.real; });
    out.forEach(function (x) { x.score = score(x.ids); x.n = Object.keys(x.ids).length; delete x.ids; });
    return out.sort(function (a, b) { return b.score - a.score; }).slice(0, 8).map(function (x, i) { x.big = i < 3; return x; })
      .sort(function (a, b) { return a.t - b.t; });
  }
  function scnLoad(vid, dur) {
    var root = null, tok = null;
    try { root = mainPlayer().getWatchNextResponse(); if (root.currentVideoEndpoint.watchEndpoint.videoId !== vid) return; } catch (e) { return; }
    (function walk(o, d) {
      if (tok || !o || typeof o !== 'object' || d > 40) return;
      if (o.continuationCommand && /^Eg0S/.test(o.continuationCommand.token || '')) { tok = o.continuationCommand.token; return; }
      for (var k in o) walk(o[k], d + 1);
    })(root, 0);
    SCN.busy = true;
    var hits = [], page = 0, seen = 0, scenes = 0;
    var fail = function () { // 첫 쪽부터 실패(네트워크·429)면 빈 목록으로 굳히지 않고 1분 뒤 다시
      if (hits.length) { done(); return; }
      SCN.busy = false; SCN.retryAt = Date.now() + 60000;
    };
    var done = function () {
      SCN.busy = false;
      var list = scnPick(hits, dur), keys = Object.keys(SCN.cache);
      if (keys.length > 20) delete SCN.cache[keys[0]];
      SCN.cache[vid] = list;
      if (SCN.vid === vid) SCN.list = list;
      log('info', '명장면 지도: 댓글 ' + seen + '개 중 시간 있는 댓글 → 장면 ' + list.length + '곳');
    };
    var next = function (t) {
      if (SCN.vid !== vid || !scnOn() || !APPVIS) { SCN.busy = false; return; } // 영상이 바뀌었거나 끔·앱 숨김이면 그만(다음에 처음부터)
      if (!t || page >= 5 || scenes >= 40) { done(); return; }
      page++;
      var old = CS.sort, req; CS.sort = 'top'; // 사용자가 댓글 창을 최신순으로 봐도 명장면은 인기순 댓글로 (정렬 바꾸기는 JSON.stringify 가로채기)
      try { req = yti('next', { continuation: t }); } finally { CS.sort = old; }
      req.then(function (j) {
        var more = null;
        (function walk(o, d, key) {
          if (!o || typeof o !== 'object' || d > 30 || key === 'replies') return; // 답글은 안 셈
          if (o.commentRenderer) { seen++; scenes += scnHit(o.commentRenderer, vid, dur, hits); return; }
          if (o.continuationItemRenderer) { var m = !more && JSON.stringify(o.continuationItemRenderer).match(/"token":"([^"]+)"/); if (m) more = m[1]; return; }
          for (var k in o) walk(o[k], d + 1, k);
        })(j, 0, '');
        G.setTimeout.call(W, function () { next(more); }, 250);
      }, fail);
    };
    next(tok);
  }
  function scnBubHide() {
    if (SCN.bubT) { G.clearTimeout.call(W, SCN.bubT); SCN.bubT = 0; }
    if (SCN.bub && !SCN.bub.hidden) { SCN.bub.hidden = true; document.documentElement.classList.remove('glide-scnb'); }
  }
  function scnBubble(sc, dot) {
    var b = SCN.bub;
    if (!b) {
      b = SCN.bub = G.el('div', { id: 'glide-scnb', role: 'status' });
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); scnBubHide(); }, true);
    }
    var parent = fullscreenEl() || document.body;
    if (b.parentNode !== parent) parent.appendChild(b);
    recClear(b);
    var meta = [sc.top.lk ? '좋아요 ' + sc.top.lk : '', sc.n > 1 ? '댓글 ' + sc.n + '개' : ''].filter(Boolean).join(' · ');
    b.appendChild(G.el('b', { text: sbFmt(sc.t) }));
    if (meta) b.appendChild(G.el('span', { text: meta }));
    b.appendChild(G.el('p', { text: sc.top.text }));
    b.appendChild(G.el('button', { 'class': 'x', type: 'button', 'aria-label': '닫기' })); // 누르면 말풍선 click 이 닫음
    b.hidden = false;
    document.documentElement.classList.add('glide-scnb');
    var r = dot.getBoundingClientRect(), cx = r.left + r.width / 2, bw = b.offsetWidth, bh = b.offsetHeight;
    var x = Math.max(8, Math.min(innerWidth - 8 - bw, cx - bw / 2));
    b.style.left = x + 'px'; b.style.top = Math.max(8, r.top - 9 - bh) + 'px';
    b.style.setProperty('--ax', Math.max(12, Math.min(bw - 12, cx - x)) + 'px');
    if (SCN.bubT) G.clearTimeout.call(W, SCN.bubT);
    SCN.bubT = G.setTimeout.call(W, scnBubHide, 4500);
  }
  function scnTick() {
    if (role() !== 'player') return; // 둘러보기 웹뷰에는 진행 막대가 없음
    if (!APPVIS) { scnBubHide(); return; } // 화면 꺼짐·다른 앱: 쉼
    var on = scnOn(), p = on ? mainPlayer() : null, v = p && p.querySelector('video'), ad = G.inAd();
    var vid = v && !ad ? G.currentVideoId(p) || '' : '';
    if (vid && vid !== SCN.vid) { SCN.vid = vid; SCN.list = SCN.cache[vid] || null; SCN.liveAt = 0; SCN.retryAt = 0; scnBubHide(); }
    var dur = v ? v.duration : 0, now = Date.now();
    if (vid && now - SCN.liveAt > 2000) { SCN.liveAt = now; var vd = null; try { vd = p.getVideoData(); } catch (e) { /* ignore */ } SCN.live = !!(vd && vd.isLive); }
    var h = document.documentElement;
    if (vid && !SCN.list && !SCN.busy && !SCN.live && now > SCN.retryAt && isFinite(dur) && dur >= 180 && v.currentTime > 1 && !document.hidden && !h.hasAttribute('data-glide-bg')) scnLoad(vid, dur);
    var show = !!(vid && vid === SCN.vid && SCN.list && SCN.list.length && !SCN.live && isFinite(dur) && dur > 0 && !p.classList.contains('ad-showing'));
    var hosts = document.querySelectorAll('.watch-page-progress-bar .ytPlayerProgressBarProgressBar');
    for (var i = 0; i < hosts.length; i++) {
      var host = hosts[i], lay = host.querySelector(':scope > .glide-scn');
      if (!show) { if (lay) lay.remove(); continue; }
      if (!lay) { lay = G.el('div', { 'class': 'glide-scn' }); host.insertBefore(lay, host.querySelector(':scope > yt-progress-bar-playhead')); }
      var key = vid + '|' + Math.round(dur);
      if (lay.getAttribute('data-k') !== key) {
        recClear(lay);
        SCN.list.forEach(function (sc, k) { if (sc.t < dur - 1) lay.appendChild(G.el('i', { 'class': sc.big ? 'b' : '', 'data-i': String(k), style: 'left:' + (sc.t / dur * 100).toFixed(3) + '%' })); });
        lay.setAttribute('data-k', key);
      }
      var line = host.querySelector(':scope > .ytProgressBarLineHost');
      if (line) { var tp = line.offsetTop + 'px', ht = line.offsetHeight + 'px'; if (lay.style.top !== tp) lay.style.top = tp; if (lay.style.height !== ht) lay.style.height = ht; }
    }
    if (SCN.bub && !SCN.bub.hidden && (!show || SCN.bub.parentNode !== (fullscreenEl() || document.body) || h.classList.contains('glide-mini') || h.classList.contains('glide-pip'))) scnBubHide();
  }
  (function scnLoop() {
    try { scnTick(); } catch (e) { /* 문서 시작이면 다음에 */ }
    G.setTimeout.call(W, scnLoop, 300);
  })();
  // 점 근처(좌우 18px) 탭 → 그 장면으로 + 말풍선. 조작부가 숨어 있을 때의 탭은 유튜브 몫(조작부 띄우기)
  W.addEventListener('click', function (e) {
    // 두 번 탭·타임스탬프 직후(glide-dt-on)엔 조작부가 투명할 뿐 남아 있어, 안 보이는 막대 탭을 장면 이동으로 받으면 안 됨
    if (!e.isTrusted || !SCN.list || !SCN.list.length || !controlsShown() || document.documentElement.classList.contains('glide-dt-on')) return;
    var bar = e.target && e.target.closest && e.target.closest('.watch-page-progress-bar'), lay = bar && bar.querySelector('.glide-scn');
    if (!lay) return;
    var best = null, bd = 18;
    Array.prototype.forEach.call(lay.children, function (d) { var r = d.getBoundingClientRect(), dx = Math.abs(r.left + r.width / 2 - e.clientX); if (r.width && dx <= bd) { bd = dx; best = d; } });
    var sc = best && SCN.list[+best.getAttribute('data-i')], v = mainPlayer() && mainPlayer().querySelector('video');
    if (!sc || !v) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    v.currentTime = sc.t;
    if (v.paused) v.play().catch(function () {});
    scnBubble(sc, best);
    log('info', '명장면 → ' + sbFmt(sc.t) + ' (댓글 ' + sc.n + '개)');
  }, true);
  // 말풍선 밖에 손가락이 닿으면 닫힘 (막대도: 끌면 유튜브 미리보기 그림이 다시 보이게, 다른 점을 누르면 click 에서 새 말풍선)
  W.addEventListener('touchstart', function (e) {
    if (SCN.bub && !SCN.bub.hidden && !(e.target && e.target.closest && e.target.closest('#glide-scnb'))) scnBubHide();
  }, { capture: true, passive: true });

  // ---- 자막: 유튜브 앱처럼 사용자가 직접 켠 때만 ----
  // 모바일 웹은 계정의 '항상 자막 표시'(PREF f6, 서버가 되돌림)를 따라 영상마다 자막을 저절로 켜고, 한국어 자막이 없으면
  // 목록 첫 번째(예: 독일어)를 골랐음. 같은 계정의 유튜브 앱은 꺼져 있음 (폴드2 실기, 2026-11-25).
  // 사용자가 자막 버튼·설정 메뉴로 바꾼 상태만 기억(glide-cc-user)하고, 기억이 '켬'이 아니면 저절로 켜진 자막을 끔. 음악은 건드리지 않음
  var CC_KEY = 'glide-cc-user', CC = { userAt: 0 };
  function ccPref(v) { try { if (v === undefined) return localStorage.getItem(CC_KEY); localStorage.setItem(CC_KEY, v); } catch (e) { /* ignore */ } return null; }
  function ccOn(p) { try { var t = p.getOption('captions', 'track'); return !!(t && t.languageCode); } catch (e) { return false; } }
  document.addEventListener('click', function (e) {
    if (!e.isTrusted || role() !== 'player' || !onWatch()) return;
    var p = mainPlayer();
    if (!p) return;
    var before = ccOn(p);
    CC.userAt = Date.now();
    setTimeout(function () {
      var after = ccOn(p);
      if (after !== before) { ccPref(after ? '1' : '0'); log('info', '자막: 사용자가 ' + (after ? '켬' : '끔')); }
    }, 700);
  }, true);
  function ccCheck() {
    if (role() !== 'player' || !onWatch() || !S().enabled || MP.on || ccPref() === '1') return;
    if (Date.now() - CC.userAt < 1500) return; // 사용자가 방금 누른 것과 다투지 않음
    var p = mainPlayer();
    if (!p || !ccOn(p)) return;
    try { p.setOption('captions', 'track', {}); } catch (e) { return; }
    log('info', '자막: 켜지 않았는데 유튜브가 켬 → 끔 (유튜브 앱과 같게)');
  }
  ['loadeddata', 'playing'].forEach(function (ev) {
    document.addEventListener(ev, function () { ccCheck(); setTimeout(ccCheck, 800); setTimeout(ccCheck, 2500); }, true);
  });

  // ---- 첫 화면이 그려짐 → 앱이 Glide 접속 화면을 걷음 ----
  // 유튜브 목록(홈·구독·검색)이나 영상 화면 버튼 줄이 생긴 다음 프레임에 한 번. 못 찾아도 문서를 다 읽고 4초면 알림 (앱은 따로 8초면 걷음)
  (function () {
    var t0 = Date.now(), done = false;
    var SEL = 'ytm-rich-item-renderer, yt-lockup-view-model, ytm-video-with-context-renderer, ytm-item-section-renderer, ytm-message-renderer, ytm-feed-nudge-renderer, ytm-slim-video-action-bar-renderer, yt-compactify-video-action-bar-view-model, ytm-slim-video-metadata-section-renderer';
    function fire() { if (done) return; done = true; G.send('painted', { path: location.pathname }); }
    (function tick() {
      if (done) return;
      if ((document.body && document.querySelector(SEL)) || (document.readyState !== 'loading' && Date.now() - t0 > 4000)) {
        try { requestAnimationFrame(function () { requestAnimationFrame(fire); }); } catch (e) { /* ignore */ }
        G.setTimeout.call(W, fire, 300); // 숨은 웹뷰는 프레임이 안 돎
        return;
      }
      G.setTimeout.call(W, tick, 80);
    })();
  })();
})();

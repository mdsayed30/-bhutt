/* =====================================================================
   ANUSHA'S VOICE MEMORIES ♡   (GiftBox add-on, v1)
   One centralized Global Voice Memories Manager.
   - Visitor build : first-visit permission screen, consent, automatic per-section
                     recording, always-visible controls, offline queue, Supabase upload.
   - Owner build   : "Anusha's Little Voice Memories ♡" collection (play / download / delete).
   Nothing here records without explicit consent. Mic is released whenever recording is
   paused, stopped, the screen is hidden, or the feature is turned off.
   Public API: window.GBVoice  (setContext, pause, resume, stop, disable, enable, flush, state)
   Future chapters need NO code: the section's <h1>/CHAPTERS name is used automatically.
   Optional markers inside a .scr:  data-gbv-game="Name"  data-gbv-puzzle="3"   |  data-gbv="off" on a .scr skips it.
   ===================================================================== */
(function () {
  'use strict';
  if (window.GBVoice) return;
  var VERSION = '1.0';
  var LS_STATE = 'gbv_state_v1', LS_GRANTED = 'gbv_granted_v1', LS_SEEN = 'gbo_seen_v1';
  var BUCKET = 'voice-memories', MIN_SEC = 2, SEG_MAX_MS = 15 * 60 * 1000, QUEUE_MAX = 60 * 1024 * 1024, BITRATE = 64000;
  var GAME_BY_SCENE = { 5: 'Written In The Stars', 12: 'The Unwritten Paths' };   // scenes that are games; add more here

  /* ---------- tiny helpers ---------- */
  var mem = {};
  var store = {
    get: function (k) { try { var v = localStorage.getItem(k); return v === null ? (mem[k] || null) : v; } catch (e) { return mem[k] || null; } },
    set: function (k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { delete mem[k]; try { localStorage.removeItem(k); } catch (e) {} }
  };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var el = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var fmtDur = function (s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + pad(s % 60); };
  var fmtSize = function (b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; };
  var uuid = function () {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(b) : b.forEach(function (_, i) { b[i] = Math.random() * 256; });
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; var h = [].map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  };
  var reduceMotion = function () { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

  /* ---------- early hold: avoid a flash of the welcome screen on a first visit ---------- */
  var savedState = null; try { savedState = JSON.parse(store.get(LS_STATE) || 'null'); } catch (e) {}
  /* v2: no first-visit cover screen any more; consent is asked only when the small microphone control is tapped */

  var CSS = [
    'html.gbv-hold main,html.gbv-hold .topbtn,html.gbv-hold #hcount{visibility:hidden}',
    /* ---------- intro / permission screen ---------- */
    '#gbv-intro{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;padding:max(18px,env(safe-area-inset-top)) 18px max(18px,env(safe-area-inset-bottom));overflow:hidden;color:#FBF4EF;font-family:var(--sans,system-ui,sans-serif);',
    ' background:radial-gradient(ellipse at 50% 28%,#6b3a58 0%,#3a1a46 42%,#170a26 80%,#0b0514 100%);opacity:0;transition:opacity .9s ease,transform .9s ease,visibility 0s .9s;visibility:hidden}',
    '#gbv-intro.show{opacity:1;visibility:visible;transition:opacity .9s ease,transform .9s ease}',
    '#gbv-intro.leave{opacity:0;transform:scale(1.04);visibility:hidden}',
    '#gbv-intro::before{content:"";position:absolute;left:50%;top:30%;width:140vmax;height:140vmax;translate:-50% -50%;background:radial-gradient(circle,rgba(255,214,150,.28),rgba(217,185,155,.1) 30%,transparent 58%);animation:gbvBreath 7s ease-in-out infinite alternate;pointer-events:none}',
    '@keyframes gbvBreath{to{scale:1.12;opacity:.75}}',
    '#gbv-intro i.p{position:absolute;bottom:-12px;left:var(--x);width:var(--s);height:var(--s);border-radius:50%;background:radial-gradient(circle,#fff3d6,#e8c58a 55%,transparent 72%);box-shadow:0 0 10px 2px rgba(255,214,150,.65);opacity:0;animation:gbvUp var(--t) linear var(--d) infinite;pointer-events:none}',
    '@keyframes gbvUp{0%{opacity:0;transform:translate(0,0)}12%{opacity:.9}85%{opacity:.7}100%{opacity:0;transform:translate(var(--dx),-108vh)}}',
    '.gbv-card{position:relative;z-index:1;width:min(100%,440px);max-height:100%;overflow:auto;text-align:center;padding:26px 22px 22px;border-radius:26px;border:1px solid rgba(232,197,138,.42);',
    ' background:linear-gradient(160deg,rgba(60,28,68,.66),rgba(24,10,40,.78));box-shadow:0 18px 70px rgba(0,0,0,.55),0 0 60px rgba(232,197,138,.14),inset 0 0 0 1px rgba(255,236,200,.06);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);scrollbar-width:none}',
    '.gbv-card::-webkit-scrollbar{display:none}',
    '.gbv-step{display:none}.gbv-step.on{display:block;animation:gbvIn .8s cubic-bezier(.2,.7,.2,1) both}',
    '@keyframes gbvIn{from{opacity:0;transform:translateY(14px) scale(.985)}to{opacity:1;transform:none}}',
    '.gbv-mic{width:112px;height:112px;margin:0 auto 6px;display:block;overflow:visible;animation:gbvFloat 5s ease-in-out infinite}',
    '@keyframes gbvFloat{50%{transform:translateY(-8px)}}',
    '.gbv-mic .ring{transform-origin:60px 60px;animation:gbvRing 3.4s ease-out infinite;opacity:0}.gbv-mic .ring.r2{animation-delay:1.1s}.gbv-mic .ring.r3{animation-delay:2.2s}',
    '@keyframes gbvRing{0%{transform:scale(.62);opacity:.7}100%{transform:scale(1.35);opacity:0}}',
    '.gbv-mic .hh{transform-origin:center;animation:gbvTw 2.8s ease-in-out infinite}',
    '@keyframes gbvTw{50%{opacity:.35}}',
    '.gbv-card h2{font:italic 600 clamp(1.55rem,6.4vw,2rem)/1.2 var(--serif,Georgia,serif);color:#f6e2bd;margin:6px 0 14px;text-shadow:0 0 24px rgba(255,214,150,.35)}',
    '.gbv-card p{font-size:.98rem;line-height:1.62;color:#f3e6df;margin:0 0 12px}',
    '.gbv-card p.small{font-size:.84rem;color:#d9c3c6;opacity:.9}',
    '.gbv-btn{display:block;width:100%;min-height:50px;margin:10px 0 0;padding:13px 18px;border-radius:999px;border:1px solid rgba(255,236,200,.55);cursor:pointer;font:500 1rem var(--sans,system-ui,sans-serif);letter-spacing:.02em;color:#2a1237;',
    ' background:linear-gradient(135deg,#fff0c9,#e8c58a 52%,#d3a46a);box-shadow:0 6px 26px rgba(232,197,138,.38),inset 0 1px 0 rgba(255,255,255,.6);transition:transform .2s,box-shadow .2s}',
    '.gbv-btn:active{transform:scale(.98)}.gbv-btn:focus-visible,.gbv-ghost:focus-visible,.gbv-ic:focus-visible,.gbv-main:focus-visible,.gbv-pbtn:focus-visible{outline:3px solid #fff3d6;outline-offset:2px}',
    '.gbv-ghost{background:transparent;color:#f3dcc0;border-color:rgba(232,197,138,.4);box-shadow:none;font-weight:400;min-height:46px}',
    '.gbv-btn[disabled]{opacity:.6;pointer-events:none}',
    '.gbv-list{list-style:none;margin:0 0 6px;padding:0;text-align:left}',
    '.gbv-list li{display:flex;gap:11px;align-items:flex-start;padding:9px 2px;font-size:.93rem;line-height:1.5;color:#f3e6df;border-bottom:1px solid rgba(232,197,138,.14)}',
    '.gbv-list li:last-child{border-bottom:0}.gbv-list b{color:#f6e2bd;font-weight:500}',
    '.gbv-list .ic{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:rgba(232,197,138,.14);border:1px solid rgba(232,197,138,.4);color:#f6d79b;font-size:.8rem;margin-top:1px}',
    '.gbv-spin{width:46px;height:46px;margin:6px auto 14px;border-radius:50%;border:3px solid rgba(232,197,138,.25);border-top-color:#f6d79b;animation:gbvSpin 1s linear infinite}@keyframes gbvSpin{to{transform:rotate(360deg)}}',
    /* ---------- recording control ---------- */
    '#gbv-ctl{position:fixed;z-index:99990;left:12px;bottom:max(12px,env(safe-area-inset-bottom));display:flex;align-items:center;gap:2px;padding:3px;border-radius:999px;font:400 13px var(--sans,system-ui,sans-serif);color:#FBF4EF;',
    ' background:rgba(31,16,48,.9);border:1px solid rgba(232,197,138,.5);box-shadow:0 6px 24px rgba(0,0,0,.42),0 0 18px rgba(232,197,138,.15);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);max-width:calc(100vw - 24px)}',
    '#gbv-ctl[hidden],#gbv-panel[hidden]{display:none!important}',
    '.gbv-main{display:flex;align-items:center;gap:8px;min-height:40px;padding:0 10px 0 12px;border:0;border-radius:999px;background:transparent;color:inherit;font:inherit;cursor:pointer;white-space:nowrap}',
    '.gbv-dot{width:11px;height:11px;border-radius:50%;background:#8d7f8f;flex:none}',
    '#gbv-ctl.rec .gbv-dot{background:#ff5f7e;box-shadow:0 0 0 0 rgba(255,95,126,.7);animation:gbvPulse 1.6s ease-out infinite}',
    '#gbv-ctl.ready .gbv-dot{background:#e8c58a}#gbv-ctl.paused .gbv-dot,#gbv-ctl.stopped .gbv-dot{background:#f0b35a}#gbv-ctl.unavail .gbv-dot{background:#b36a7a}',
    '@keyframes gbvPulse{0%{box-shadow:0 0 0 0 rgba(255,95,126,.75)}100%{box-shadow:0 0 0 11px rgba(255,95,126,0)}}',
    '.gbv-time{font-variant-numeric:tabular-nums;color:#f6d79b;min-width:2.4em}',
    '.gbv-ic{width:40px;height:40px;border:0;border-radius:50%;background:transparent;color:#f6e2bd;display:grid;place-items:center;cursor:pointer;padding:0}',
    '.gbv-ic:active{background:rgba(232,197,138,.2)}.gbv-ic svg{width:18px;height:18px;fill:currentColor;pointer-events:none}',
    '#gbv-ctl.off .gbv-ic,#gbv-ctl.off .gbv-time{display:none}#gbv-ctl.ready .gbv-time,#gbv-ctl.unavail .gbv-time{display:none}',
    '#gbv-ctl:not(.rec):not(.paused):not(.stopped) .gbv-pp,#gbv-ctl:not(.rec):not(.paused) .gbv-stop{display:none}',
    '#gbv-ctl.stopped .gbv-pp{display:none}',
    '#gbv-panel{position:fixed;z-index:99991;left:12px;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 52px);width:min(340px,calc(100vw - 24px));max-height:calc(100vh - 110px);overflow:auto;padding:16px;border-radius:20px;color:#FBF4EF;font:400 14px/1.5 var(--sans,system-ui,sans-serif);',
    ' background:rgba(28,12,44,.97);border:1px solid rgba(232,197,138,.5);box-shadow:0 14px 50px rgba(0,0,0,.6);animation:gbvIn .35s both}',
    '#gbv-panel h3{font:italic 600 1.25rem var(--serif,Georgia,serif);color:#f6e2bd;margin:0 0 4px}',
    '#gbv-panel .st{color:#f6d79b;margin:0 0 8px}#gbv-panel .note{color:#e6d3d3;font-size:.86rem;margin:0 0 10px}',
    '#gbv-panel .warn{color:#ffd3a8;font-size:.86rem;margin:0 0 10px}',
    '#gbv-panel .row{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}#gbv-panel .row .gbv-btn{margin:0;flex:1 1 120px;min-height:44px;padding:9px 12px;font-size:.92rem}',
    '#gbv-panel hr{border:0;border-top:1px solid rgba(232,197,138,.2);margin:12px 0}',
    '#gbv-panel .sm{font-size:.8rem;color:#cdb8bf}',
    '.gbv-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
    '@media(prefers-reduced-motion:reduce){#gbv-intro *,#gbv-intro::before,#gbv-ctl *{animation:none!important}#gbv-intro,#gbv-intro.show{transition:opacity .2s}}',
    /* ---------- owner collection ---------- */
    '#gbo-fab{position:fixed;z-index:9;left:12px;bottom:max(12px,env(safe-area-inset-bottom));min-height:44px;padding:0 16px 0 14px;display:flex;align-items:center;gap:8px;border-radius:999px;border:1px solid rgba(232,197,138,.55);cursor:pointer;',
    ' background:rgba(31,16,48,.92);color:#f6e2bd;font:500 13px var(--sans,system-ui,sans-serif);box-shadow:0 6px 24px rgba(0,0,0,.4)}',
    '#gbo-fab .bd{min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:#ff5f7e;color:#fff;font-size:11px;display:none;place-items:center}#gbo-fab.has .bd{display:grid}',
    '#gbo-panel{position:fixed;inset:0;z-index:40;display:none;flex-direction:column;color:#FBF4EF;font:400 15px/1.5 var(--sans,system-ui,sans-serif);background:radial-gradient(ellipse at 50% 0,#5a2a4a 0%,#2a1238 45%,#12081d 100%)}',
    '#gbo-panel.open{display:flex}',
    '.gbo-head{flex:none;padding:max(14px,env(safe-area-inset-top)) 16px 10px;text-align:center;position:relative;border-bottom:1px solid rgba(232,197,138,.2)}',
    '.gbo-head h2{font:italic 600 clamp(1.4rem,6vw,1.9rem)/1.2 var(--serif,Georgia,serif);color:#f6e2bd;margin:0 44px 2px;text-shadow:0 0 22px rgba(255,214,150,.3)}',
    '.gbo-head p{margin:0;font-size:.85rem;color:#dcc6c9}',
    '.gbo-x{position:absolute;right:10px;top:max(10px,env(safe-area-inset-top));width:44px;height:44px;border-radius:50%;border:1px solid rgba(232,197,138,.4);background:rgba(31,16,48,.6);color:#f6e2bd;font-size:20px;cursor:pointer}',
    '.gbo-bar{flex:none;display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap;padding:10px 12px}',
    '.gbo-tab,.gbo-act{min-height:40px;padding:0 16px;border-radius:999px;border:1px solid rgba(232,197,138,.4);background:transparent;color:#f3dcc0;font:400 .9rem var(--sans,system-ui,sans-serif);cursor:pointer}',
    '.gbo-tab.on{background:linear-gradient(135deg,#fff0c9,#e8c58a 55%,#d3a46a);color:#2a1237;border-color:transparent}',
    '.gbo-body{flex:1;overflow:auto;padding:6px 14px max(30px,env(safe-area-inset-bottom));-webkit-overflow-scrolling:touch}',
    '.gbo-day{margin:18px 0 8px;font:italic 600 1.15rem var(--serif,Georgia,serif);color:#f6d79b}',
    '.gbo-tl{position:relative;margin-left:8px;padding-left:18px;border-left:2px solid rgba(232,197,138,.3)}',
    '.gbo-card{position:relative;margin:0 0 12px;padding:13px 14px;border-radius:18px;border:1px solid rgba(232,197,138,.3);background:linear-gradient(160deg,rgba(70,32,74,.55),rgba(30,12,46,.7))}',
    '.gbo-card::before{content:"";position:absolute;left:-26px;top:20px;width:12px;height:12px;border-radius:50%;background:#e8c58a;box-shadow:0 0 12px rgba(255,214,150,.8)}',
    '.gbo-card.new{animation:gbvGlow 2.5s ease-out 2}@keyframes gbvGlow{0%,100%{box-shadow:0 0 0 rgba(255,214,150,0)}40%{box-shadow:0 0 26px rgba(255,214,150,.6)}}',
    '.gbo-top{display:flex;justify-content:space-between;gap:8px;align-items:baseline;flex-wrap:wrap}',
    '.gbo-time{font-weight:500;color:#f6e2bd}.gbo-where{color:#f3e6df}.gbo-meta{font-size:.82rem;color:#d3bcc4;display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 8px}',
    '.gbo-chip{padding:1px 9px;border-radius:999px;border:1px solid rgba(232,197,138,.4);font-size:.76rem;color:#f6d79b}.gbo-chip.ok{border-color:rgba(150,220,170,.6);color:#b8f0c8}',
    '.gbo-pl{display:flex;align-items:center;gap:10px}',
    '.gbv-pbtn{flex:none;width:46px;height:46px;border-radius:50%;border:0;cursor:pointer;display:grid;place-items:center;background:linear-gradient(135deg,#fff0c9,#e8c58a 55%,#d3a46a);color:#2a1237}.gbv-pbtn svg{width:20px;height:20px;fill:currentColor;pointer-events:none}',
    '.gbo-pl input[type=range]{flex:1;min-width:0;accent-color:#e8c58a;height:28px}.gbo-pl .tm{font-size:.8rem;color:#dcc6c9;min-width:5.6em;text-align:right;font-variant-numeric:tabular-nums}',
    '.gbo-row{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}.gbo-row button{min-height:40px;padding:0 14px;border-radius:999px;border:1px solid rgba(232,197,138,.4);background:transparent;color:#f3dcc0;font:400 .86rem var(--sans,system-ui,sans-serif);cursor:pointer}',
    '.gbo-row button.del{color:#ffb4c0;border-color:rgba(255,150,170,.45)}.gbo-row button.sure{background:#b53a58;color:#fff;border-color:transparent}',
    '.gbo-msg{text-align:center;color:#e6d3d3;padding:34px 10px}.gbo-msg.err{color:#ffc0b0}',
    '.gbo-form{max-width:340px;margin:30px auto;display:flex;flex-direction:column;gap:10px}.gbo-form input{min-height:46px;padding:0 14px;border-radius:14px;border:1px solid rgba(232,197,138,.4);background:rgba(20,8,32,.7);color:#fff;font:inherit}',
    '.gbo-hist{width:100%;border-collapse:collapse;font-size:.82rem}.gbo-hist th,.gbo-hist td{padding:8px 6px;text-align:left;border-bottom:1px solid rgba(232,197,138,.15);vertical-align:top}.gbo-hist th{color:#f6d79b;font-weight:500}',
    /* ---------- v2: small right-side control + compact consent sheet ---------- */
    '#gbv-ctl{left:auto;right:max(6px,env(safe-area-inset-right));bottom:auto;top:calc(max(14px,env(safe-area-inset-top)) + 58px);transform:none;flex-direction:column;gap:2px;padding:3px;border-radius:24px;max-width:none;background:rgba(31,16,48,.66);border:1px solid rgba(232,197,138,.34);box-shadow:0 4px 16px rgba(0,0,0,.32);opacity:.8;transition:opacity .25s}',
    '#gbv-ctl.rec,#gbv-ctl.paused,#gbv-ctl:focus-within,#gbv-ctl:hover{opacity:1}',
    '#gbv-ctl .gbv-main{position:relative;width:40px;height:40px;padding:0;justify-content:center}',
    '#gbv-ctl .gbv-micic{display:grid;place-items:center}#gbv-ctl .gbv-micic svg{width:20px;height:20px;fill:#f6e2bd}',
    '#gbv-ctl .gbv-lbl{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}',
    '#gbv-ctl .gbv-dot{position:absolute;top:3px;right:3px;width:10px;height:10px;display:none}',
    '#gbv-ctl.rec .gbv-dot,#gbv-ctl.paused .gbv-dot{display:block}',
    '#gbv-ctl.off .gbv-micic,#gbv-ctl.unavail .gbv-micic{opacity:.7}',
    '#gbv-ctl .gbv-time{display:none;text-align:center;font-size:11px;line-height:1;padding:0 0 3px;min-width:0}',
    '#gbv-ctl.rec .gbv-time{display:block}',
    '#gbv-ctl.q .gbv-main::after{content:\"\";position:absolute;left:4px;top:4px;width:7px;height:7px;border-radius:50%;background:#f0b35a}',
    '#mus:not([hidden]) ~ #gbv-ctl{display:none!important}body[data-s="2"] #mus ~ #gbv-ctl:not([hidden]){display:flex!important}',
    '#mus.gbv-rec::after{content:"";position:absolute;top:5px;right:5px;width:10px;height:10px;border-radius:50%;background:#ff5f7e;animation:gbvPulse 1.6s ease-out infinite}',
    '#gbv-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px;padding-top:12px;border-top:1px solid rgba(217,185,155,.3);color:#f6e2bd;font:400 14px system-ui,sans-serif}#gbv-row .rl{display:flex;align-items:center;gap:8px}#gbv-row .rl i{width:9px;height:9px;border-radius:50%;background:#8b7882;display:inline-block}#gbv-row.rec .rl i{background:#ff5f7e;animation:gbvPulse 1.6s ease-out infinite}#gbv-row .rsw{flex:none;width:48px;height:28px;border-radius:999px;border:1px solid rgba(217,185,155,.5);background:rgba(255,255,255,.12);position:relative;padding:0;cursor:pointer}#gbv-row .rsw::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#f6e2bd;transition:translate .2s}#gbv-row .rsw[aria-checked=true]{background:#c4476a}#gbv-row .rsw[aria-checked=true]::after{translate:20px 0}',
    '#gbv-ctl.hint{animation:gbvHint 2.2s ease-in-out 4}@keyframes gbvHint{50%{box-shadow:0 0 0 8px rgba(232,197,138,.22)}}',
    /* keep clear of the music popover (it opens just under the music button) */
    'body:has(#plpop.open) #gbv-ctl{top:calc(max(14px,env(safe-area-inset-top)) + 350px)}@media(max-height:520px){body:has(#plpop.open) #gbv-ctl{right:auto;left:max(14px,env(safe-area-inset-left));top:calc(max(14px,env(safe-area-inset-top)) + 58px)}}',
    '#gbv-panel{left:auto;right:max(56px,calc(env(safe-area-inset-right) + 50px));bottom:auto;top:calc(max(14px,env(safe-area-inset-top)) + 58px);width:min(250px,calc(100vw - 72px));max-height:70vh;padding:12px;animation:none}',
    '#gbv-panel h3{font-size:1.05rem}#gbv-panel .row .gbv-btn{flex:1 1 90px;min-height:42px}',
    '#gbv-toast{position:fixed;z-index:99992;right:max(56px,calc(env(safe-area-inset-right) + 50px));top:calc(max(14px,env(safe-area-inset-top)) + 64px);max-width:58vw;padding:8px 12px;border-radius:14px;background:rgba(31,16,48,.94);border:1px solid rgba(232,197,138,.45);color:#f6e2bd;font:13px var(--sans,system-ui,sans-serif);opacity:0;pointer-events:none;transition:opacity .3s}#gbv-toast.on{opacity:1}',
    '#gbv-intro{background:rgba(8,3,16,.55);place-items:end center;padding:16px;transition:opacity .25s ease,visibility 0s .25s}',
    '#gbv-intro.show{transition:opacity .25s ease}#gbv-intro.leave{transform:none}',
    '#gbv-intro::before,#gbv-intro i.p{display:none}',
    '#gbv-intro .gbv-card{width:min(100%,360px);padding:16px 16px 12px;border-radius:22px;text-align:left}',
    '#gbv-intro .gbv-card h2{font-size:1.2rem;margin:0 0 8px}#gbv-intro .gbv-card p{font-size:.88rem;line-height:1.5;margin:0 0 8px}#gbv-intro .gbv-btn{min-height:44px;margin-top:8px;padding:10px 16px}#gbv-intro .gbv-ghost{min-height:40px}',
    '#gbv-intro .gbv-spin{margin:4px 0 10px}',
    '@media(max-width:520px){.gbo-hist .hide-s{display:none}}'
  ].join('\n');

  var css = document.createElement('style'); css.id = 'gbv-style'; css.textContent = CSS; (document.head || document.documentElement).appendChild(css);

  /* ---------- Supabase access (re-uses the notebook connection + session) ---------- */
  var IS_OWNER = false;
  var SES_KEY = function () { return IS_OWNER ? 'anushaNbSession' : 'anushaNbSessionV'; };
  function cfg() { try { return typeof window.__nbCfg === 'function' ? window.__nbCfg() : null; } catch (e) { return null; } }
  function loadSes() { try { return JSON.parse(localStorage.getItem(SES_KEY()) || 'null'); } catch (e) { return null; } }
  function saveSes(o) { try { o ? localStorage.setItem(SES_KEY(), JSON.stringify(o)) : localStorage.removeItem(SES_KEY()); } catch (e) {} }
  var refreshing = null;
  async function userToken(c) {
    var s = loadSes(); if (!s || !s.access_token) return null;
    if (s.expires_at - Date.now() > 60000) return s.access_token;
    if (!s.refresh_token) return null;
    if (!refreshing) refreshing = (async function () {
      try {
        var r = await fetch(c.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: c.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh_token }) });
        if (r.status >= 400 && r.status < 500) { var again = loadSes(); if (again && again.expires_at - Date.now() > 60000) return again.access_token; saveSes(null); return null; }
        if (!r.ok) return null;
        var j = await r.json(); saveSes({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000 }); return j.access_token;
      } catch (e) { return null; } finally { refreshing = null; }
    })();
    return refreshing;
  }
  async function headers(c, extra, needUser) {
    var h = { apikey: c.key }, t = await userToken(c);
    if (t) h.Authorization = 'Bearer ' + t; else if (!needUser && /^eyJ/.test(c.key)) h.Authorization = 'Bearer ' + c.key;
    if (needUser && !t) { var e = new Error('Please sign in.'); e.kind = 'auth'; throw e; }
    return Object.assign(h, extra || {});
  }
  async function xfetch(url, opt, ms) {
    var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, ms || 30000);
    try { return await fetch(url, Object.assign({ signal: ctl.signal }, opt)); }
    catch (e) { var er = new Error(navigator.onLine === false ? "You're offline." : "Couldn't reach the server."); er.kind = 'net'; throw er; }
    finally { clearTimeout(to); }
  }

  /* =====================================================================
     VISITOR  -  GLOBAL VOICE MEMORIES MANAGER
     ===================================================================== */
  var S = {
    consent: false, perm: 'unknown', hold: null,            // hold: null | 'paused' | 'stopped'
    blocked: '',                                             // reason mic is unavailable ('' = fine)
    stream: null, rec: null, seg: null, segT: 0,
    ctx: { chapter: null, game: null, puzzle: null }, manual: {},
    scene: 0, hidden: false, msg: '', note: '', listeners: []
  };
  var chain = Promise.resolve();
  function run(fn) { chain = chain.then(fn).catch(function (e) { try { console.warn('[VoiceMemories]', e); } catch (x) {} }); return chain; }
  function emit() { updateUI(); S.listeners.forEach(function (f) { try { f(state()); } catch (e) {} }); }

  function supported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); }
  function secure() { return window.isSecureContext !== false; }
  function pickMime() {
    var c = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg'];
    for (var i = 0; i < c.length; i++) { try { if (MediaRecorder.isTypeSupported(c[i])) return c[i]; } catch (e) {} }
    return '';
  }
  var cleanMime = function (m) { m = String(m || '').split(';')[0].trim().toLowerCase(); return /^audio\/(webm|ogg|mp4|x-m4a)$/.test(m) ? m : (m === 'video/webm' ? 'audio/webm' : 'audio/webm'); };
  var extOf = function (m) { return m === 'audio/ogg' ? 'ogg' : (m === 'audio/mp4' || m === 'audio/x-m4a') ? 'm4a' : 'webm'; };

  function eligible() {
    if (S.scene === 0) return false;                         // the opening greeting: recording starts when the journey begins
    var scr = $('.scr.active'); if (scr && scr.getAttribute('data-gbv') === 'off') return false;
    return true;
  }
  function computeCtx() {
    var n = S.scene, scr = $('.scr.active'), chapter = null;
    try { if (typeof CHAPTERS !== 'undefined') { var f = CHAPTERS.filter(function (c) { return c.n === n; })[0]; if (f) chapter = f.t; } } catch (e) {}
    if (!chapter && scr) { var h = scr.querySelector('h1,h2'); if (h) chapter = h.textContent.replace(/\s+/g, ' ').trim(); }
    if (!chapter) chapter = 'Section ' + n;
    var game = S.manual.game || null, puzzle = S.manual.puzzle != null ? S.manual.puzzle : null;
    var g = scr && scr.querySelector('[data-gbv-game]');
    if (!game && g) game = g.getAttribute('data-gbv-game');
    if (puzzle == null && g && g.getAttribute('data-gbv-puzzle')) puzzle = parseInt(g.getAttribute('data-gbv-puzzle'), 10) || null;
    if (!game && GAME_BY_SCENE[n]) game = GAME_BY_SCENE[n];
    return { chapter: String(chapter).slice(0, 120), game: game ? String(game).slice(0, 120) : null, puzzle: puzzle };
  }
  var ctxKey = function (c) { return [c.chapter, c.game, c.puzzle].join('|'); };

  function wantRecording() {
    return S.consent && !S.hold && !S.hidden && !S.blocked && !!cfg() && eligible();
  }
  function permGrantedKnown() { return S.perm === 'granted' || (S.perm === 'unknown' && store.get(LS_GRANTED) === '1'); }

  async function reconcile(gesture) {
    if (!S.consent) { await stopRec(true); return; }
    S.ctx = computeCtx();
    if (!wantRecording()) { await stopRec(true); return; }
    if (S.rec) { if (ctxKey(S.ctx) !== ctxKey(S.seg.ctx)) await stopRec(false); else return; }
    if (!S.rec) {
      if (!gesture && !permGrantedKnown()) { S.note = 'Tap the microphone to start recording.'; S.needTap = true; return; }
      S.needTap = false; await startRec();
    }
  }
  async function startRec() {
    if (!supported() || !secure()) { S.blocked = 'unsupported'; S.msg = 'This browser cannot record here (it needs https and a recent browser).'; return; }
    try {
      if (!S.stream || !S.stream.active) {
        S.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: { ideal: true }, noiseSuppression: { ideal: true }, autoGainControl: { ideal: true }, voiceIsolation: { ideal: true } } });
        S.perm = 'granted'; store.set(LS_GRANTED, '1');
        S.stream.getTracks().forEach(function (t) { t.onended = function () { if (S.stream && !S.stream.active) { releaseStream(); run(function () { return stopRec(true); }).then(function () { S.note = 'The microphone was disconnected or turned off by the browser.'; setTimeout(function () { run(reconcile); }, 1500); emit(); }); } }; });
      }
      var mime = pickMime(), rec;
      try { rec = new MediaRecorder(S.stream, mime ? { mimeType: mime, audioBitsPerSecond: BITRATE } : { audioBitsPerSecond: BITRATE }); }
      catch (e) { rec = new MediaRecorder(S.stream); }
      var seg = { id: uuid(), ctx: Object.assign({}, S.ctx), chunks: [], startedAt: new Date(), t0: performance.now(), mime: rec.mimeType || mime || 'audio/webm' };
      rec.ondataavailable = function (e) { if (e.data && e.data.size) seg.chunks.push(e.data); };
      rec.onerror = function () { run(function () { return stopRec(true); }); };
      rec.start(1000);
      S.rec = rec; S.seg = seg; S.note = ''; S.msg = '';
      clearTimeout(S.segT); S.segT = setTimeout(function () { run(function () { return reconcileRotate(); }); }, SEG_MAX_MS);
      startTick();
    } catch (e) {
      releaseStream();
      var n = e && e.name;
      if (n === 'NotAllowedError' || n === 'SecurityError') { S.perm = 'denied'; S.blocked = 'denied'; store.del(LS_GRANTED); S.msg = 'The microphone is turned off for this site in your browser, so recording is paused.'; }
      else if (n === 'NotFoundError' || n === 'OverconstrainedError') { S.blocked = 'nomic'; S.msg = 'No microphone was found on this device.'; }
      else { S.blocked = 'error'; S.msg = 'The microphone could not start (' + (n || 'error') + ').'; }
    }
  }
  async function reconcileRotate() { if (S.rec) { await stopRec(false); } await reconcile(false); emit(); }
  function releaseStream() { if (S.stream) { try { S.stream.getTracks().forEach(function (t) { t.onended = null; t.stop(); }); } catch (e) {} S.stream = null; } }
  async function stopRec(release) {
    var rec = S.rec, seg = S.seg;
    clearTimeout(S.segT); stopTick();
    if (!rec) { if (release) releaseStream(); return; }
    S.rec = null; S.seg = null;
    await new Promise(function (res) { var done = false, f = function () { if (!done) { done = true; res(); } }; rec.onstop = f; setTimeout(f, 4000); try { if (rec.state !== 'inactive') rec.stop(); else f(); } catch (e) { f(); } });
    if (release) releaseStream();
    var dur = (performance.now() - seg.t0) / 1000;
    if (dur < MIN_SEC || !seg.chunks.length) return;
    var mime = cleanMime(seg.mime), blob = new Blob(seg.chunks, { type: mime }), d = seg.startedAt;
    var id = seg.id, ym = d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1);
    var item = {
      id: id, createdAt: Date.now(), tries: 0, next: 0, err: '', blob: blob, size: blob.size,
      meta: {
        id: id, recorded_at: d.toISOString(),
        recorded_date: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()),
        recorded_time: pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()),
        chapter_name: seg.ctx.chapter, game_name: seg.ctx.game, puzzle_number: seg.ctx.puzzle,
        duration_seconds: Math.round(dur * 10) / 10, audio_path: 'anusha/' + ym + '/' + id + '.' + extOf(mime),
        mime_type: mime, size_bytes: blob.size, upload_status: 'uploaded'
      }
    };
    await qPut(item); kick();
  }

  /* ---------- on-screen timer ---------- */
  var tickT = 0;
  function startTick() { stopTick(); tickT = setInterval(function () { var t = $('#gbv-ctl .gbv-time'); if (t && S.seg) t.textContent = fmtDur((performance.now() - S.seg.t0) / 1000); }, 1000); }
  function stopTick() { clearInterval(tickT); tickT = 0; }

  /* ---------- persistent upload queue (IndexedDB, falls back to memory) ---------- */
  var Q = new Map(), idb = null, idbTried = false;
  function openDb() {
    if (idbTried) return Promise.resolve(idb); idbTried = true;
    return new Promise(function (res) {
      try {
        var r = indexedDB.open('gbv-queue', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('items', { keyPath: 'id' }); };
        r.onsuccess = function () { idb = r.result; res(idb); };
        r.onerror = r.onblocked = function () { res(null); };
      } catch (e) { res(null); }
    });
  }
  function tx(mode, fn) { return openDb().then(function (db) { if (!db) return null; return new Promise(function (res) { try { var t = db.transaction('items', mode), s = t.objectStore('items'), out = fn(s); t.oncomplete = function () { res(out && out.result !== undefined ? out.result : true); }; t.onerror = t.onabort = function () { res(null); }; } catch (e) { res(null); } }); }); }
  async function qLoad() { var all = await tx('readonly', function (s) { return s.getAll(); }); (all || []).forEach(function (i) { Q.set(i.id, i); }); emit(); }
  async function qPut(item) {
    var total = 0; Q.forEach(function (i) { total += i.size; });
    if (total + item.size > QUEUE_MAX) {                  // keep phone storage bounded: drop the oldest unsent
      var olds = Array.from(Q.values()).sort(function (a, b) { return a.createdAt - b.createdAt; });
      while (olds.length && total + item.size > QUEUE_MAX) { var o = olds.shift(); total -= o.size; await qDel(o.id); S.note = 'Phone storage limit reached: the oldest unsent memory was removed.'; }
    }
    Q.set(item.id, item); await tx('readwrite', function (s) { return s.put(item); }); emit();
  }
  async function qDel(id) { Q.delete(id); await tx('readwrite', function (s) { return s.delete(id); }); emit(); }
  function qStats() { var n = 0, b = 0, f = 0, e = ''; Q.forEach(function (i) { n++; b += i.size; if (i.err) { f++; e = i.err; } }); return { n: n, bytes: b, failed: f, err: e }; }

  /* ---------- upload ---------- */
  var upBusy = false, upTimer = 0;
  function kick() {
    if (!Q.size) return;
    var go = function () { if (upBusy) return; upBusy = true; drain().catch(function () {}).then(function () { upBusy = false; emit(); }); };
    if (navigator.locks && navigator.locks.request) navigator.locks.request('gbv-upload', { ifAvailable: true }, function (lock) { if (lock) { return (upBusy ? Promise.resolve() : (upBusy = true, drain().catch(function () {}).then(function () { upBusy = false; emit(); }))); } }).catch(go);
    else go();
  }
  async function drain() {
    var items = Array.from(Q.values()).sort(function (a, b) { return a.createdAt - b.createdAt; });
    for (var i = 0; i < items.length; i++) {
      var it = items[i]; if (!Q.has(it.id) || it.next > Date.now()) continue;
      var c = cfg();
      if (!c) { it.err = 'Waiting for connection.'; emit(); break; }
      if (navigator.onLine === false) { it.err = "Waiting for internet."; it.waited = true; emit(); break; }
      try { await uploadOne(c, it); var was = it.waited || it.tries > 0; await qDel(it.id); if (was) toast('Sent to Sayed ♡'); }
      catch (e) {
        it.tries++; it.err = e.message || 'Upload failed'; it.next = Date.now() + Math.min(5000 * Math.pow(2, it.tries), 600000);
        await tx('readwrite', function (s) { return s.put(it); }); emit();
        if (e.kind === 'net') break;
      }
    }
    clearTimeout(upTimer); var rest = Array.from(Q.values());
    if (rest.length) { var nx = Math.min.apply(null, rest.map(function (x) { return x.next || 0; })); upTimer = setTimeout(kick, Math.max(8000, Math.min(60000, nx - Date.now()))); }
  }
  async function uploadOne(c, it) {
    var m = it.meta, anon = false;
    var hd = function (extra) { return anon ? Promise.resolve(Object.assign({ apikey: c.key }, /^eyJ/.test(c.key) ? { Authorization: 'Bearer ' + c.key } : {}, extra || {})) : headers(c, extra); };
    var refuse = function (what, status) { try { console.warn('[VoiceMemories] ' + what + ' refused (' + status + ')'); } catch (x) {} var er = new Error('Will retry automatically.'); er.kind = 'http'; return er; };
    var putAudio = async function () { return xfetch(c.url + '/storage/v1/object/' + BUCKET + '/' + m.audio_path, { method: 'POST', headers: await hd({ 'Content-Type': m.mime_type, 'x-upsert': 'false', 'cache-control': '3600' }), body: it.blob }, 90000); };
    var r = await putAudio();
    if (r.status === 401 && !anon && loadSes()) { anon = true; r = await putAudio(); }     // an expired notebook sign-in must never block a recording
    if (!r.ok) {
      var j = {}; try { j = await r.json(); } catch (e) {}
      var dup = r.status === 409 || String(j.statusCode) === '409' || /already exists|duplicate/i.test((j.message || '') + (j.error || ''));
      if (!dup) throw refuse('Audio upload', r.status);
    }
    var putRow = async function () { return xfetch(c.url + '/rest/v1/voice_memories', { method: 'POST', headers: await hd({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }), body: JSON.stringify(m) }, 30000); };
    var r2 = await putRow();
    if (r2.status === 401 && !anon && loadSes()) { anon = true; r2 = await putRow(); }
    if (!r2.ok && r2.status !== 409) throw refuse('Saving details', r2.status);     // 409 = this recording is already saved (duplicate id) = success
  }

  /* ---------- consent + permission flow ---------- */
  function persistState(c) { store.set(LS_STATE, JSON.stringify({ c: c, at: Date.now() })); }
  async function requestMic() {
    if (!supported() || !secure()) return 'unsupported';
    try {
      var st = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: { ideal: true }, noiseSuppression: { ideal: true }, autoGainControl: { ideal: true }, voiceIsolation: { ideal: true } } });
      st.getTracks().forEach(function (t) { t.stop(); });     // permission proven; do not record yet
      return 'granted';
    } catch (e) { var n = e && e.name; return (n === 'NotAllowedError' || n === 'SecurityError') ? 'denied' : (n === 'NotFoundError' ? 'nomic' : 'error'); }
  }
  function enableNow() {
    S.consent = true; S.hold = null; S.blocked = ''; S.perm = 'granted'; S.msg = ''; S.note = ''; store.set(LS_GRANTED, '1'); persistState('on');
    watchPermission(); run(function () { return reconcile(true); }).then(emit); emit();
  }
  function disableNow(deleteUnsent) {
    S.consent = false; S.hold = null; S.blocked = ''; S.msg = ''; S.note = ''; persistState('off'); store.del(LS_GRANTED);
    return run(function () { return stopRec(true); }).then(async function () {
      if (deleteUnsent) { var ids = Array.from(Q.keys()); for (var i = 0; i < ids.length; i++) await qDel(ids[i]); } else kick();
      emit();
    });
  }
  var permWatching = false;
  function watchPermission() {
    if (permWatching || !navigator.permissions || !navigator.permissions.query) return;
    navigator.permissions.query({ name: 'microphone' }).then(function (p) {
      permWatching = true; S.perm = p.state;
      p.onchange = function () {
        S.perm = p.state;
        if (p.state === 'denied') { S.blocked = 'denied'; S.msg = 'Microphone permission was turned off in the browser, so recording stopped.'; run(function () { return stopRec(true); }).then(emit); }
        else if (p.state === 'granted' && S.blocked === 'denied') { S.blocked = ''; S.msg = ''; run(reconcile).then(emit); }
        else if (p.state === 'prompt') { store.del(LS_GRANTED); }
        emit();
      };
      if (p.state === 'denied' && S.consent) { S.blocked = 'denied'; S.msg = 'Microphone permission is off for this site, so recording is paused.'; }
      emit();
    }).catch(function () {});
  }

  /* ---------- UI: intro / permission screen ---------- */
  var intro = null;
  var MIC_SVG = '<svg class="gbv-mic" viewBox="0 0 120 120" aria-hidden="true"><defs><radialGradient id="gbvg" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#fff6dc"/><stop offset=".55" stop-color="#e8c58a"/><stop offset="1" stop-color="#b98445"/></radialGradient><filter id="gbvglow"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' +
    '<circle class="ring" cx="60" cy="60" r="46" fill="none" stroke="#f6d79b" stroke-width="1.3"/><circle class="ring r2" cx="60" cy="60" r="46" fill="none" stroke="#f6d79b" stroke-width="1.3"/><circle class="ring r3" cx="60" cy="60" r="46" fill="none" stroke="#f6d79b" stroke-width="1.3"/>' +
    '<g filter="url(#gbvglow)"><rect x="46" y="22" width="28" height="48" rx="14" fill="url(#gbvg)"/><path d="M36 58c0 15 10 25 24 25s24-10 24-25" fill="none" stroke="#f6d79b" stroke-width="4" stroke-linecap="round"/><path d="M60 83v13M47 97h26" stroke="#f6d79b" stroke-width="4" stroke-linecap="round"/><path d="M52 34h16M52 42h16M52 50h16" stroke="#9b6a35" stroke-width="1.6" stroke-linecap="round" opacity=".55"/></g>' +
    '<path class="hh" d="M96 30c-3-5-10-2-8 3 1 3 8 8 8 8s7-5 8-8c2-5-5-8-8-3z" fill="#f4a3b8"/><path class="hh" style="animation-delay:1.2s" d="M22 40c-2-4-8-1-6 3 1 2 6 6 6 6s5-4 6-6c2-4-4-6-6-3z" fill="#e8c58a"/></svg>';

  function buildIntro() {
    if (intro) return intro;
    intro = el('div'); intro.id = 'gbv-intro'; intro.setAttribute('role', 'dialog'); intro.setAttribute('aria-modal', 'true'); intro.setAttribute('aria-labelledby', 'gbv-h');
    var card = el('div', 'gbv-card');
    card.innerHTML =
      '<div class="gbv-step" data-step="how"><h2 id="gbv-h">Record voice memories?</h2>' +
      '<p>While this page is open, your voice can be recorded and <b>automatically uploaded to Sayed’s private Owner account</b>. Nothing is public.</p>' +
      '<p class="small">A recording light stays visible. You can pause, stop or turn it off at any time. Please record only yourself.</p>' +
      '<button type="button" class="gbv-btn" data-act="allow">Allow microphone &amp; start</button>' +
      '<button type="button" class="gbv-btn gbv-ghost" data-act="later">Not now</button></div>' +
      '<div class="gbv-step" data-step="ask"><div class="gbv-spin" aria-hidden="true"></div><h2>One little tap</h2><p>Choose <b>Allow</b> when your browser asks to use the microphone. Nothing is recorded yet.</p></div>' +
      '<div class="gbv-step" data-step="bad"><h2>Voice memories stay off</h2><p id="gbv-bad-p"></p><button type="button" class="gbv-btn" data-act="close">OK</button></div>';
    intro.appendChild(card); document.body.appendChild(intro);
    intro.addEventListener('click', function (e) {
      if (e.target === intro) { if (!S.asking) closeIntro(); return; }
      var b = e.target.closest('[data-act]'); if (!b) return; var a = b.getAttribute('data-act');
      if (a === 'allow') askMic(); else if (a === 'later' || a === 'close') closeIntro();
    });
    if (!S.escBound) { S.escBound = true; document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && intro && !S.asking) closeIntro(); }); }
    return intro;
  }
  function step(name) {
    [].forEach.call(intro.querySelectorAll('.gbv-step'), function (s) { s.classList.toggle('on', s.getAttribute('data-step') === name); });
    var f = intro.querySelector('.gbv-step.on .gbv-btn'); if (f) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (e) {} }, 60);
  }
  async function askMic() {
    S.asking = true; step('ask');
    var r = await requestMic(); S.asking = false;
    if (r === 'granted') { enableNow(); closeIntro(); return; }
    var msg = { denied: 'The microphone was not allowed, so nothing will be recorded. To change this, allow the microphone for this site in your browser settings, then tap the microphone button again.',
      nomic: 'No microphone was found on this device, so nothing will be recorded.', unsupported: 'This browser cannot record here, so nothing will be recorded.', error: 'The microphone could not start, so nothing will be recorded.' }[r];
    S.perm = r === 'denied' ? 'denied' : S.perm;
    $('#gbv-bad-p').textContent = msg; step('bad');
  }
  function openIntro(startStep) {
    buildIntro(); document.documentElement.classList.remove('gbv-hold');
    intro.classList.remove('leave'); void intro.offsetWidth; intro.classList.add('show'); step(startStep || 'how');
    S.introOpen = true; updateUI();
  }
  function closeIntro() {
    if (!intro) return; document.documentElement.classList.remove('gbv-hold');
    intro.classList.remove('show'); intro.classList.add('leave'); S.introOpen = false;
    setTimeout(function () { if (intro && !S.introOpen) { intro.remove(); intro = null; } }, 320);
    updateUI();
    try { var mb = ctl && ctl.querySelector('.gbv-main'); if (mb) mb.focus({ preventScroll: true }); } catch (e) {}
  }
  function askConsent() {
    var why = !cfg() ? 'Voice memories are not available right now, so nothing will be recorded.' : (!supported() || !secure()) ? 'This browser cannot record here, so nothing will be recorded.' : '';
    if (why) { buildIntro(); $('#gbv-bad-p').textContent = why; openIntro('bad'); return; }
    openIntro('how');
  }
  function restartWelcome() {   // replay the welcome entrance that played behind the intro screen
    if (S.scene !== 0) return;
    [].forEach.call(document.querySelectorAll('.scr.active .r'), function (e) { e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; });
  }

  /* ---------- UI: recording control + panel ---------- */
  var ctl = null, panel = null, live = null, lastMode = '';
  var ICON = {
    pause: '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>', play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    stop: '<svg viewBox="0 0 24 24"><path d="M6 6h12v12H6z"/></svg>', more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    mic: '<svg viewBox="0 0 24 24"><path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 0 0-7 0v6A3.5 3.5 0 0 0 12 15zm6-3.5a6 6 0 0 1-12 0H4.5a7.5 7.5 0 0 0 6.75 7.46V22h1.5v-3.04A7.5 7.5 0 0 0 19.5 11.5z"/></svg>'
  };
  function mode() {
    if (!S.consent) return 'off';
    if (S.rec) return 'rec';
    if (S.blocked || !cfg()) return 'unavail';
    if (S.hold === 'paused') return 'paused';
    if (S.hold === 'stopped') return 'stopped';
    if (S.hidden) return 'paused';
    return 'ready';
  }
  var LABEL = { off: 'Voice Memories off', rec: 'Recording', ready: 'Ready', paused: 'Paused', stopped: 'Stopped', unavail: 'Unavailable' };
  function statusText() {
    var m = mode();
    if (m === 'rec') return 'Recording this moment' + (S.seg && S.seg.ctx.chapter ? ' · ' + S.seg.ctx.chapter : '');
    if (m === 'ready') return S.scene === 0 ? 'Ready. Recording starts when you open the surprise.' : (S.needTap ? 'Ready. Tap the microphone to start recording.' : (eligible() ? 'Getting ready…' : 'Not recording in this section.'));
    if (m === 'paused') return S.hold === 'paused' ? 'Paused. Nothing is being recorded.' : 'Paused while the screen is hidden. It continues when you come back.';
    if (m === 'stopped') return 'Stopped. Nothing is being recorded.';
    if (m === 'unavail') return cfg() ? 'Recording unavailable.' : 'Not available right now.';
    return 'Voice Memories are off. Nothing is being recorded.';
  }
  function state() { return { version: VERSION, consent: S.consent, mode: mode(), recording: !!S.rec, perm: S.perm, blocked: S.blocked, context: Object.assign({}, S.ctx), queue: qStats() }; }

  var toastEl = null, toastT = 0;
  function toast(t) { if (!toastEl) return; toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 3200); }
  function buildCtl() {
    ctl = el('div'); ctl.id = 'gbv-ctl'; ctl.setAttribute('role', 'group'); ctl.setAttribute('aria-label', 'Voice memories recording control');
    ctl.innerHTML = '<button type="button" class="gbv-main" aria-haspopup="dialog" aria-expanded="false"><span class="gbv-dot" aria-hidden="true"></span><span class="gbv-micic" aria-hidden="true">' + ICON.more + '</span><span class="gbv-lbl"></span></button>' +
      '<span class="gbv-time" aria-hidden="true">0:00</span>' +
      '<button type="button" class="gbv-ic gbv-pp"></button><button type="button" class="gbv-ic gbv-stop" aria-label="Stop recording">' + ICON.stop + '</button>';
    live = el('div', 'gbv-sr'); live.setAttribute('aria-live', 'polite'); live.setAttribute('role', 'status'); ctl.appendChild(live);
    document.body.appendChild(ctl);
    toastEl = el('div'); toastEl.id = 'gbv-toast'; toastEl.setAttribute('aria-hidden', 'true'); document.body.appendChild(toastEl);
    panel = el('div'); panel.id = 'gbv-panel'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Voice memories options'); document.body.appendChild(panel);
    ctl.querySelector('.gbv-main').onclick = function () {
      var m = mode();
      if (m === 'off') { askConsent(); return; }
      if (m === 'stopped') { api.resume(); return; }
      if (S.needTap && !S.rec && m === 'ready') { startByTap(); return; }
      if (m === 'unavail' && S.blocked === 'denied') { askAgain(); return; }
      togglePanel();
    };
    ctl.querySelector('.gbv-pp').onclick = function () { S.hold === 'paused' ? api.resume() : api.pause(); };
    ctl.querySelector('.gbv-stop').onclick = function () { api.stop(); };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel && !panel.hidden) togglePanel(false); });
  }
  function startByTap() { run(function () { return reconcile(true); }).then(emit); }
  function togglePanel(open) {
    var show = open == null ? panel.hidden : open; panel.hidden = !show; ctl.querySelector('.gbv-main').setAttribute('aria-expanded', String(show));
    if (show) { renderPanel(); var f = panel.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
  }
  function renderPanel() {
    if (!panel || panel.hidden) return;
    var m = mode(), q = qStats(); panel.textContent = '';
    panel.appendChild(el('h3', '', 'Voice Memories'));
    panel.appendChild(el('p', 'st', statusText()));
    if (S.msg) panel.appendChild(el('p', 'warn', S.msg));
    var btn = function (t, f, cls) { var b = el('button', 'gbv-btn' + (cls ? ' ' + cls : ''), t); b.type = 'button'; b.onclick = f; return b; };
    var row = el('div', 'row');
    if (m === 'rec' || m === 'paused') row.appendChild(btn(S.hold === 'paused' ? 'Resume' : 'Pause', function () { S.hold === 'paused' ? api.resume() : api.pause(); }, 'gbv-ghost'));
    if (m === 'rec' || m === 'paused') row.appendChild(btn('Stop', function () { api.stop(); }, 'gbv-ghost'));
    if (m === 'stopped') row.appendChild(btn('Record again', function () { api.resume(); }));
    if (m === 'unavail' && S.blocked === 'denied') row.appendChild(btn('Try again', function () { askAgain(); }));
    if (row.children.length) panel.appendChild(row);
    if (q.n) {
      panel.appendChild(el('p', 'sm', q.n + (q.n === 1 ? ' memory is' : ' memories are') + ' waiting to upload' + (navigator.onLine === false ? '. You’re offline, so it will send by itself when you’re back online.' : '. It will send automatically.')));
      var r3 = el('div', 'row'); r3.appendChild(btn('Send now', function () { Q.forEach(function (i) { i.next = 0; }); kick(); setTimeout(renderPanel, 800); }, 'gbv-ghost')); panel.appendChild(r3);
    }
    panel.appendChild(el('p', 'sm', 'Recordings go only to Sayed’s private Owner account.'));
    var r2 = el('div', 'row'); r2.appendChild(btn('Turn off', function () { confirmDisable(); }, 'gbv-ghost')); r2.appendChild(btn('Close', function () { togglePanel(false); ctl.querySelector('.gbv-main').focus(); }, 'gbv-ghost')); panel.appendChild(r2);
  }
  async function askAgain() { var r = await requestMic(); if (r === 'granted') { S.blocked = ''; S.msg = ''; S.perm = 'granted'; store.set(LS_GRANTED, '1'); run(function () { return reconcile(true); }).then(emit); } else { S.msg = 'The microphone is still blocked. Allow it for this site in your browser settings.'; togglePanel(true); } emit(); }
  function confirmDisable() {
    var q = qStats(); panel.textContent = ''; panel.appendChild(el('h3', '', 'Turn off Voice Memories?'));
    panel.appendChild(el('p', 'note', 'Recording stops now and the microphone is released. You can switch it on again whenever you like.'));
    var row = el('div', 'row'); var b = function (t, f, cls) { var x = el('button', 'gbv-btn' + (cls ? ' ' + cls : ''), t); x.type = 'button'; x.onclick = f; return x; };
    if (q.n) {
      panel.appendChild(el('p', 'note', q.n + (q.n === 1 ? ' memory has' : ' memories have') + ' not been sent yet. What should happen to ' + (q.n === 1 ? 'it' : 'them') + '?'));
      row.appendChild(b('Turn off, still send', function () { togglePanel(false); disableNow(false); }));
      row.appendChild(b('Turn off and delete unsent', function () { togglePanel(false); disableNow(true); }, 'gbv-ghost'));
    } else row.appendChild(b('Turn off', function () { togglePanel(false); disableNow(false); }));
    row.appendChild(b('Keep it on', function () { renderPanel(); }, 'gbv-ghost')); panel.appendChild(row);
  }
  function updateUI() {
    if (IS_OWNER || !ctl) return;
    var m = mode(), q = qStats();
    ctl.className = m + (q.n && (navigator.onLine === false || q.failed) ? ' q' : '') + (S.hint && m === 'off' ? ' hint' : '');
    ctl.hidden = !!S.introOpen;
    var main = ctl.querySelector('.gbv-main'), pp = ctl.querySelector('.gbv-pp'), tm = ctl.querySelector('.gbv-time');
    var paused = S.hold === 'paused';
    pp.innerHTML = paused ? ICON.play : ICON.pause; pp.setAttribute('aria-label', paused ? 'Resume recording' : 'Pause recording');
    var al = { off: 'Voice memories are off. Open to turn on recording', rec: 'Recording is on. Open voice memory options', ready: 'Voice memories are ready. Open options', paused: 'Recording is paused. Open voice memory options', stopped: 'Recording is stopped. Tap to record again', unavail: 'Voice memories are unavailable' }[m];
    main.setAttribute('aria-label', al); main.title = al;
    if (S.seg && m === 'rec') tm.textContent = fmtDur((performance.now() - S.seg.t0) / 1000);
    if (m === 'off' && panel && !panel.hidden) togglePanel(false);
    if (m !== lastMode) { lastMode = m; live.textContent = 'Voice memories: ' + statusText(); }
    renderPanel(); syncRow(m);
  }
  var vrow = null;
  function syncRow(m) {   // mic ON/OFF lives inside the 3-dot menu; the 3-dot button shows a red dot while recording
    var pp = $('#plpop'), mu = $('#mus'); if (mu) mu.classList.toggle('gbv-rec', m === 'rec');
    if (!pp) return;
    if (!vrow) { vrow = el('div'); vrow.id = 'gbv-row'; vrow.innerHTML = '<span class="rl"><i></i><span class="rt"></span></span><button type="button" class="rsw" role="switch"></button>'; vrow.querySelector('.rsw').onclick = function () { if (S.consent) disableNow(false); else if (!S.everOk) askConsent(); else toggleRec(); }; }
    if (vrow.parentNode !== pp) pp.appendChild(vrow);
    vrow.className = m; var sw = vrow.querySelector('.rsw'); sw.setAttribute('aria-checked', String(!!S.consent)); sw.setAttribute('aria-label', 'Voice recording, ' + (S.consent ? 'on' : 'off'));
    vrow.querySelector('.rt').textContent = m === 'rec' ? 'Recording: ON' : !S.consent ? 'Recording: OFF' : m === 'unavail' ? 'Recording unavailable' : 'Recording: ON';
  }

  /* ---------- public API ---------- */
  var api = {
    version: VERSION,
    setContext: function (c) { c = c || {}; if ('game' in c) S.manual.game = c.game; if ('puzzle' in c) S.manual.puzzle = c.puzzle; run(function () { return reconcile(false); }).then(emit); },
    pause: function () { if (!S.consent) return; S.hold = 'paused'; run(function () { return stopRec(true); }).then(emit); emit(); },
    resume: function () { if (!S.consent) return; S.hold = null; S.blocked = S.blocked === 'denied' ? 'denied' : ''; run(function () { return reconcile(true); }).then(emit); emit(); },
    stop: function () { if (!S.consent) return; S.hold = 'stopped'; run(function () { return stopRec(true); }).then(emit); emit(); },
    disable: function (deleteUnsent) { return disableNow(!!deleteUnsent); },
    enable: function () { askConsent(); },
    flush: function () { Q.forEach(function (i) { i.next = 0; }); kick(); },
    state: state, onChange: function (f) { S.listeners.push(f); }
  };
  window.GBVoice = api;

  function visitorInit() {
    S.scene = +document.body.dataset.s || 0;
    var sv = savedState; S.consent = !!(sv && sv.c === 'on');
    buildCtl(); watchPermission();
    if (!supported() || !secure()) { if (S.consent) { S.blocked = 'unsupported'; S.msg = 'This browser cannot record here (it needs https and a recent browser).'; } }
    qLoad().then(function () { kick(); });
    new MutationObserver(function () { var n = +document.body.dataset.s || 0; if (n !== S.scene) { S.scene = n; S.manual = {}; run(function () { return reconcile(false); }).then(emit); } }).observe(document.body, { attributes: true, attributeFilter: ['data-s'] });
    var mn = $('main'); if (mn) new MutationObserver(function () { run(function () { return reconcile(false); }).then(emit); }).observe(mn, { attributes: true, subtree: true, attributeFilter: ['data-gbv-game', 'data-gbv-puzzle', 'data-gbv'] });
    document.addEventListener('visibilitychange', function () {
      S.hidden = document.hidden;
      if (S.hidden) { run(function () { return stopRec(true); }).then(emit); }       // phones stop mic capture in the background: finalize + release
      else { run(function () { return reconcile(false); }).then(function () { emit(); kick(); }); }
      emit();
    });
    window.addEventListener('pagehide', function () { S.hidden = true; run(function () { return stopRec(true); }); });
    window.addEventListener('online', function () { Q.forEach(function (i) { i.waited = true; i.next = 0; i.err = ''; }); kick(); });
    window.addEventListener('offline', emit);
    setInterval(function () { if (!document.hidden && Q.size) kick(); }, 45000);
    document.addEventListener('click', function () { if (S.consent && !S.rec && !S.hold && !S.blocked) run(function () { if (S.consent && !S.rec && !S.hold && !S.blocked) return reconcile(true); }).then(emit); }, true);   // a tap = permission to (re)start the mic after a browser prompt
    var fsMove = function () { var fe = document.fullscreenElement || document.webkitFullscreenElement; var host = fe && fe.tagName !== 'VIDEO' ? fe : document.body; [ctl, panel, toastEl].forEach(function (x) { if (x && x.parentNode !== host) host.appendChild(x); }); };
    document.addEventListener('fullscreenchange', fsMove); document.addEventListener('webkitfullscreenchange', fsMove);   // keep the indicator visible in fullscreen video
    /* First visit: show the microphone permission dialog so the browser prompt runs from a real user tap. */
    if (!sv && !S.consent) {
      document.documentElement.classList.add('gbv-hold');
      setTimeout(function () {
        if (S.consent || S.introOpen) { document.documentElement.classList.remove('gbv-hold'); return; }
        if (!cfg() || !supported() || !secure()) {
          document.documentElement.classList.remove('gbv-hold');
          S.hint = true; setTimeout(function () { S.hint = false; emit(); }, 9000);
          return;
        }
        openIntro('how');
      }, 450);
    } else {
      document.documentElement.classList.remove('gbv-hold');
      if (!sv) { S.hint = true; setTimeout(function () { S.hint = false; emit(); }, 9000); }
    }
    S.hidden = document.hidden;
    run(function () { return reconcile(false); }).then(emit); emit();
  }

  /* =====================================================================
     OWNER  -  "Anusha's Little Voice Memories ♡"
     ===================================================================== */
  var O = { rows: [], open: false, tab: 'timeline', loading: false, urls: {}, auth: null, seen: 0, err: '', timer: 0, newIds: new Set(), first: true, cur: null, blobBusy: {} };
  var oPanel, oFab, oBody;
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var dayLabel = function (d) { var t = new Date(), y = new Date(Date.now() - 864e5), same = function (a, b) { return a.toDateString() === b.toDateString(); }; return same(d, t) ? 'Today' : same(d, y) ? 'Yesterday' : DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); };
  var timeLabel = function (d) { var h = d.getHours(), m = d.getMinutes(); return ((h % 12) || 12) + ':' + pad(m) + ' ' + (h < 12 ? 'AM' : 'PM'); };
  var whereOf = function (r) { return [r.chapter_name, r.game_name && r.game_name !== r.chapter_name ? r.game_name : null].filter(Boolean).join(' · ') || 'A little moment'; };

  function ownerInit() {
    O.seen = Number(store.get(LS_SEEN)) || 0;
    oFab = el('button', '', ''); oFab.id = 'gbo-fab'; oFab.type = 'button'; oFab.innerHTML = '<span>♡ Voice Memories</span><span class="bd" aria-label="new recordings"></span>';
    oFab.onclick = openOwner; document.body.appendChild(oFab);
    oPanel = el('section'); oPanel.id = 'gbo-panel'; oPanel.setAttribute('role', 'dialog'); oPanel.setAttribute('aria-label', 'Anusha’s Little Voice Memories');
    oPanel.innerHTML = '<div class="gbo-head"><h2>Anusha’s Little Voice Memories ♡</h2><p>Her laughter, her little reactions and sweet words, kept just for you.</p><button type="button" class="gbo-x" aria-label="Close">×</button></div>' +
      '<div class="gbo-bar"><button type="button" class="gbo-tab on" data-tab="timeline">Timeline</button><button type="button" class="gbo-tab" data-tab="history">History</button><button type="button" class="gbo-act" data-act="refresh">↻ Refresh</button></div><div class="gbo-body"></div>';
    document.body.appendChild(oPanel); oBody = oPanel.querySelector('.gbo-body');
    oPanel.querySelector('.gbo-x').onclick = closeOwner;
    [].forEach.call(oPanel.querySelectorAll('.gbo-tab'), function (b) { b.onclick = function () { O.tab = b.getAttribute('data-tab'); [].forEach.call(oPanel.querySelectorAll('.gbo-tab'), function (x) { x.classList.toggle('on', x === b); }); renderOwner(); }; });
    oPanel.querySelector('[data-act=refresh]').onclick = function () { refreshOwner(false); };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && O.open) closeOwner(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) pollOwner(); });
    window.addEventListener('online', pollOwner);
    O.timer = setInterval(pollOwner, 8000);
    setTimeout(pollOwner, 1500);
  }
  function openOwner() { O.open = true; oPanel.classList.add('open'); store.set(LS_SEEN, String(Date.now())); O.seen = Date.now(); oFab.classList.remove('has'); renderOwner(); refreshOwner(false); }
  function closeOwner() { O.open = false; oPanel.classList.remove('open'); stopPlay(); }
  function pollOwner() { if (document.hidden || navigator.onLine === false) return; if (O.open) refreshOwner(true); else if (loadSes()) badgeCheck(); }
  async function badgeCheck() {
    var c = cfg(); if (!c) return;
    try { var h = await headers(c, {}, true), r = await xfetch(c.url + '/rest/v1/voice_memories?select=id&created_at=gt.' + encodeURIComponent(new Date(O.seen || 0).toISOString()) + '&limit=99', { headers: h }, 15000); if (!r.ok) return; var j = await r.json(); var b = oFab.querySelector('.bd'); b.textContent = j.length > 98 ? '99+' : j.length; oFab.classList.toggle('has', j.length > 0); } catch (e) {}
  }
  async function refreshOwner(quiet) {
    if (O.loading) return; O.loading = true;
    var c = cfg();
    if (!c) { O.err = 'cfg'; O.loading = false; renderOwner(); return; }
    try {
      var h = await headers(c, {}, true), r = await xfetch(c.url + '/rest/v1/voice_memories?select=*&order=recorded_at.desc&limit=500', { headers: h }, 20000);
      if (r.status === 401) { saveSes(null); var ea = new Error('Please sign in.'); ea.kind = 'auth'; throw ea; }
      if (r.status === 404) { var en = new Error('The Voice Memories table is missing. Run voice_memories_setup.sql in Supabase.'); en.kind = 'setup'; throw en; }
      if (!r.ok) { var ee = new Error('Could not load the collection (' + r.status + ').'); ee.kind = 'http'; throw ee; }
      var rows = await r.json(), ids = new Set(O.rows.map(function (x) { return x.id; }));
      if (!O.first) rows.forEach(function (x) { if (!ids.has(x.id)) O.newIds.add(x.id); });
      var sig = rows.map(function (x) { return x.id; }).join(); var changed = sig !== O.sig; O.sig = sig; O.rows = rows; O.first = false; O.err = '';
      if (changed || !quiet) renderOwner();
    } catch (e) { if (e.kind === 'auth') { O.err = 'auth'; renderOwner(); } else if (!quiet || e.kind === 'setup') { O.err = e.kind === 'setup' ? 'setup:' + e.message : 'msg:' + e.message; renderOwner(); } }
    finally { O.loading = false; }
  }
  function ownerLogin() {
    var f = el('form', 'gbo-form'), em = el('input'), pw = el('input'), b = el('button', 'gbv-btn', 'Open my voice memories'), m = el('p', 'gbo-msg err');
    f.noValidate = true; em.type = 'email'; em.placeholder = 'Your e-mail (Sayed)'; em.autocomplete = 'username'; em.setAttribute('aria-label', 'E-mail'); pw.type = 'password'; pw.placeholder = 'Your password'; pw.autocomplete = 'current-password'; pw.setAttribute('aria-label', 'Password'); b.type = 'submit';
    f.append(el('p', 'gbo-msg', 'This collection is private. Sign in with the same login you use for the notebook.'), em, pw, b, m);
    f.onsubmit = async function (e) {
      e.preventDefault(); var c = cfg(); if (!c) { m.textContent = 'Connect Supabase first (Notebook connection in the editor).'; return; }
      b.disabled = true; m.textContent = '';
      try { var r = await xfetch(c.url + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: c.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: em.value.trim(), password: pw.value }) }, 20000); if (!r.ok) throw new Error(r.status === 400 ? 'That e-mail or password is not right.' : 'Could not sign in (' + r.status + ').'); var j = await r.json(); saveSes({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000 }); pw.value = ''; refreshOwner(false); }
      catch (er) { m.textContent = er.message; b.disabled = false; }
    };
    return f;
  }
  function stopPlay() { if (O.cur) { try { O.cur.audio.pause(); } catch (e) {} O.cur = null; } }

  /* MediaRecorder WebM has no Duration header; insert it (EBML Info/Duration) so players show the true length and seek cleanly. Non-destructive: returns the original blob on any doubt. */
  async function fixWebmDuration(blob, sec) {
    if (!(sec > 0)) return blob;
    var buf = new Uint8Array(await blob.arrayBuffer()), lim = Math.min(buf.length - 8, 4096), p = -1;
    for (var i = 0; i < lim; i++) if (buf[i] === 0x15 && buf[i + 1] === 0x49 && buf[i + 2] === 0xA9 && buf[i + 3] === 0x66) { p = i; break; }
    if (p < 0) return blob;
    var q = p + 4, b0 = buf[q], len = 1; while (len <= 8 && !(b0 & (0x80 >> (len - 1)))) len++;
    if (len > 8) return blob;
    var size = b0 & (0xFF >> len); for (var k = 1; k < len; k++) size = size * 256 + buf[q + k];
    var start = q + len, end = start + size;
    if (end > buf.length || size <= 0) return blob;
    for (var j = start; j < end - 1; j++) if (buf[j] === 0x44 && buf[j + 1] === 0x89) return blob;       // already has a Duration
    var scale = 1000000, t = -1;
    for (var m = start; m < end - 4; m++) if (buf[m] === 0x2A && buf[m + 1] === 0xD7 && buf[m + 2] === 0xB1) { var l = buf[m + 3] & 0x7F; scale = 0; for (var z = 0; z < l; z++) scale = scale * 256 + buf[m + 4 + z]; break; }
    var add = new Uint8Array(11); add[0] = 0x44; add[1] = 0x89; add[2] = 0x88;
    new DataView(add.buffer).setFloat64(3, sec * 1e9 / scale, false);
    var ns = size + 11, maxv = Math.pow(2, 7 * len) - 2; if (ns > maxv) return blob;
    var hdr = new Uint8Array(len), v = ns; for (var h = len - 1; h >= 0; h--) { hdr[h] = v % 256; v = Math.floor(v / 256); } hdr[0] |= (0x80 >> (len - 1));
    return new Blob([buf.subarray(0, q), hdr, buf.subarray(start, end), add, buf.subarray(end)], { type: blob.type });
  }
  async function blobFor(r) {
    if (O.urls[r.id]) return O.urls[r.id];
    if (O.blobBusy[r.id]) return O.blobBusy[r.id];
    O.blobBusy[r.id] = (async function () {
      var c = cfg(), h = await headers(c, {}, true), x = await xfetch(c.url + '/storage/v1/object/authenticated/' + BUCKET + '/' + r.audio_path, { headers: h }, 120000);
      if (!x.ok) throw new Error('Could not load the audio (' + x.status + ').');
      var b = await x.blob(), mt = r.mime_type || b.type || 'audio/webm'; try { if (/webm/.test(mt)) b = await fixWebmDuration(b, r.duration_seconds); } catch (e) {} O.urls[r.id] = URL.createObjectURL(new Blob([b], { type: mt })); return O.urls[r.id];
    })().finally(function () { delete O.blobBusy[r.id]; });
    return O.blobBusy[r.id];
  }
  function playerFor(r) {
    var wrap = el('div', 'gbo-pl'), btn = el('button', 'gbv-pbtn'), rng = el('input'), tm = el('span', 'tm', '0:00 / ' + fmtDur(r.duration_seconds)), audio = new Audio(), fixing = false, total = function () { return isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (r.duration_seconds || 0); };
    btn.type = 'button'; btn.innerHTML = ICON.play; btn.setAttribute('aria-label', 'Play recording from ' + timeLabel(new Date(r.recorded_at)));
    rng.type = 'range'; rng.min = 0; rng.max = 1000; rng.value = 0; rng.setAttribute('aria-label', 'Seek');
    audio.preload = 'none';
    var show = function () { var t = total(); tm.textContent = fmtDur(audio.currentTime) + ' / ' + fmtDur(t); if (!rng.dataset.drag) rng.value = t ? Math.min(1000, audio.currentTime / t * 1000) : 0; };
    audio.addEventListener('timeupdate', function () { show(); });
    audio.addEventListener('loadedmetadata', function () { show(); });   // length comes from the repaired header / stored duration; no seek hack
    audio.addEventListener('play', function () { btn.innerHTML = ICON.pause; btn.setAttribute('aria-label', 'Pause recording'); });
    audio.addEventListener('pause', function () { btn.innerHTML = ICON.play; btn.setAttribute('aria-label', 'Play recording'); });
    audio.addEventListener('ended', function () { btn.innerHTML = ICON.play; audio.currentTime = 0; show(); });
    btn.onclick = async function () {
      if (!audio.paused) { audio.pause(); return; }
      if (O.cur && O.cur.audio !== audio) { try { O.cur.audio.pause(); } catch (e) {} }
      try { if (!audio.src) { btn.disabled = true; tm.textContent = 'Loading…'; audio.src = await blobFor(r); btn.disabled = false; } O.cur = { audio: audio, id: r.id }; await audio.play(); }
      catch (e) { btn.disabled = false; tm.textContent = e.name === 'NotAllowedError' ? 'Tap play again' : (e.message || 'Could not play'); }
    };
    rng.oninput = function () { rng.dataset.drag = '1'; audio.currentTime = rng.value / 1000 * total(); }; rng.onchange = function () { delete rng.dataset.drag; };
    wrap.append(btn, rng, tm); return wrap;
  }
  async function download(r, btn) {
    var old = btn.textContent; btn.textContent = 'Preparing…'; btn.disabled = true;
    try { var u = await blobFor(r), d = new Date(r.recorded_at), a = document.createElement('a'); a.href = u; a.download = 'Anusha-voice-memory-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.' + extOf(r.mime_type || 'audio/webm'); document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500); }
    catch (e) { alert(e.message); } finally { btn.textContent = old; btn.disabled = false; }
  }
  async function removeRow(r, card) {
    var c = cfg();
    try {
      var h = await headers(c, {}, true);
      var s = await xfetch(c.url + '/storage/v1/object/' + BUCKET + '/' + r.audio_path, { method: 'DELETE', headers: h }, 30000);
      if (!s.ok && s.status !== 404) throw new Error('Could not delete the audio file (' + s.status + ').');
      var d = await xfetch(c.url + '/rest/v1/voice_memories?id=eq.' + encodeURIComponent(r.id), { method: 'DELETE', headers: Object.assign({}, h, { Prefer: 'return=minimal' }) }, 30000);
      if (!d.ok) throw new Error('Could not delete the details (' + d.status + ').');
      if (O.cur && O.cur.id === r.id) stopPlay(); if (O.urls[r.id]) { URL.revokeObjectURL(O.urls[r.id]); delete O.urls[r.id]; }
      O.rows = O.rows.filter(function (x) { return x.id !== r.id; }); O.sig = O.rows.map(function (x) { return x.id; }).join(); renderOwner();
    } catch (e) { alert(e.message); renderOwner(); }
  }
  function renderOwner() {
    if (!oBody) return; var keep = oBody.scrollTop; oBody.textContent = '';
    if (O.err === 'cfg') { oBody.appendChild(el('p', 'gbo-msg err', 'Supabase is not connected yet. Open the editor, then Notebook connection, paste the Project URL and key, and press Save & test.')); return; }
    if (O.err === 'auth' || (!loadSes() && !O.rows.length && !O.loading && O.first)) { oBody.appendChild(ownerLogin()); return; }
    if (O.err && O.err.indexOf('setup:') === 0) { oBody.appendChild(el('p', 'gbo-msg err', O.err.slice(6))); return; }
    if (O.err && O.err.indexOf('msg:') === 0 && !O.rows.length) { oBody.appendChild(el('p', 'gbo-msg err', O.err.slice(4))); return; }
    if (O.first && O.loading) { oBody.appendChild(el('p', 'gbo-msg', 'Opening your collection…')); return; }
    if (!O.rows.length) { oBody.appendChild(el('p', 'gbo-msg', 'No voice memories yet ♡ When Anusha turns them on and explores, her little moments will appear here by themselves.')); return; }
    if (O.tab === 'history') {
      var t = el('table', 'gbo-hist'), hd = el('tr'); ['Date & time', 'Where', 'Length', 'Size', 'Status'].forEach(function (x, i) { var th = el('th', i === 3 ? 'hide-s' : '', x); hd.appendChild(th); }); t.appendChild(hd);
      O.rows.forEach(function (r) { var d = new Date(r.recorded_at), tr = el('tr'); tr.appendChild(el('td', '', d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear() + ' · ' + timeLabel(d))); tr.appendChild(el('td', '', whereOf(r) + (r.puzzle_number ? ' · Puzzle ' + r.puzzle_number : ''))); tr.appendChild(el('td', '', fmtDur(r.duration_seconds))); tr.appendChild(el('td', 'hide-s', r.size_bytes ? fmtSize(r.size_bytes) : '—')); tr.appendChild(el('td', '', r.upload_status === 'uploaded' ? 'Synced ✓' : r.upload_status)); t.appendChild(tr); });
      oBody.appendChild(t); oBody.appendChild(el('p', 'gbo-msg', O.rows.length + ' memor' + (O.rows.length === 1 ? 'y' : 'ies') + ' in total')); return;
    }
    var lastDay = '', tl = null;
    O.rows.forEach(function (r) {
      var d = new Date(r.recorded_at), dl = dayLabel(d);
      if (dl !== lastDay) { lastDay = dl; oBody.appendChild(el('h3', 'gbo-day', dl)); tl = el('div', 'gbo-tl'); oBody.appendChild(tl); }
      var card = el('article', 'gbo-card' + (O.newIds.has(r.id) ? ' new' : ''));
      var top = el('div', 'gbo-top'); top.appendChild(el('span', 'gbo-time', timeLabel(d))); top.appendChild(el('span', 'gbo-where', whereOf(r))); card.appendChild(top);
      var meta = el('div', 'gbo-meta'); if (r.puzzle_number) meta.appendChild(el('span', 'gbo-chip', 'Puzzle ' + r.puzzle_number)); meta.appendChild(el('span', '', fmtDur(r.duration_seconds) + ' long')); meta.appendChild(el('span', 'gbo-chip ok', r.upload_status === 'uploaded' ? 'Synced ✓' : r.upload_status)); if (O.newIds.has(r.id)) meta.appendChild(el('span', 'gbo-chip', 'New ♡')); card.appendChild(meta);
      card.appendChild(playerFor(r));
      var row = el('div', 'gbo-row'), dl2 = el('button', '', 'Download'), del = el('button', 'del', 'Delete'); dl2.type = del.type = 'button';
      dl2.onclick = function () { download(r, dl2); };
      del.onclick = function () { row.textContent = ''; var yes = el('button', 'sure', 'Delete forever'), no = el('button', '', 'Keep it'); yes.type = no.type = 'button'; yes.onclick = function () { yes.disabled = true; removeRow(r, card); }; no.onclick = function () { renderOwner(); }; row.append(el('span', 'tm', 'Delete this memory?'), yes, no); };
      row.append(dl2, del); card.appendChild(row); tl.appendChild(card);
    });
    oBody.scrollTop = keep;
  }

  /* ---------- start ---------- */
  function start() {
    IS_OWNER = (typeof OWNER !== 'undefined') ? !!OWNER : false;
    if (IS_OWNER) { document.documentElement.classList.remove('gbv-hold'); ownerInit(); window.GBVoice.owner = { open: function () { openOwner(); }, refresh: function () { return refreshOwner(false); } }; return; }
    visitorInit();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();


// Builds the app's copy of the beta (step 1 of BUILD_EXACT_COPY.md).
//
//   Run:  node scripts/build-web.mjs
//
// Reads   docs/handoff/talkamigo-beta.html   (the founder's beta — never edited)
// Writes  src/web/page.ts                    (the same page + the small changes below, as a string the app loads)
//
// Every change is listed in CHANGES. Each one must find its text EXACTLY ONCE in the beta,
// otherwise the build stops — so a new beta version can never be patched silently in the wrong place.
// Why each change exists is written next to it (and in docs/DECISIONS.md, 23 Nov 2026, step 1).

import fs from 'node:fs';
import * as squareFlags from '../node_modules/country-flag-icons/string/1x1/index.js';

const SRC = 'docs/handoff/talkamigo-beta.html';
let html = fs.readFileSync(SRC, 'utf8');

/** Replace `find` with `replace`; `find` must occur exactly once. */
function change(name, find, replace) {
  const n = html.split(find).length - 1;
  if (n !== 1) throw new Error(`build-web: change "${name}" expected its text once in the beta, found ${n} times`);
  html = html.replace(find, () => replace);
  applied.push(name);
}
const applied = [];

// ─────────────────────────────────────────────────────────────────────────────
// 1. Real flags (founder, 23 Nov 2026: "use real flags… it's the real app").
//    The beta draws 12 flags with colour stripes and uses emoji for every other country.
//    Now every flag is a real flag picture (country-flag-icons, MIT licence), cropped to a circle
//    with a thin dark ring, at the beta's own sizes and positions.
// ─────────────────────────────────────────────────────────────────────────────
const FLAG_SVGS = Object.fromEntries(
  Object.entries(squareFlags).filter(([k, v]) => /^[A-Z]{2}$/.test(k) && typeof v === 'string'),
);
change('flags: picture helper (replaces emoji flags)',
  "const emojiFlag=(cc)=>cc.toUpperCase().replace(/./g,c=>String.fromCodePoint(127397+c.charCodeAt(0)));",
  `/* [app] real flag pictures instead of emoji (scripts/build-web.mjs, change 1) */
const FLAG_SVG=${JSON.stringify(FLAG_SVGS)};
const FLAG_URI={};
const flagUri=(cc)=>{ cc=String(cc||'').toUpperCase(); if(!FLAG_SVG[cc]) return ''; return FLAG_URI[cc]||(FLAG_URI[cc]='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(FLAG_SVG[cc])); };
const flagImg=(cc)=>{ const u=flagUri(cc); return u?'<img class="flg" src="'+u+'" alt="" draggable="false">':''; };
/* emojiFlag() keeps its name (used by the country and phone-code lists) but now returns a round flag picture, 1em wide */
const emojiFlag=(cc)=>'<span class="flgem" aria-hidden="true">'+flagImg(cc)+'</span>';`);

change('flags: flagDot (small flag before names and cities)',
  "const flagDot=(cc,s=18)=>!FLAG[cc]&&CN[cc]?`<span role=\"img\" aria-label=\"${CN[cc]}\" style=\"display:inline-block;font-size:${Math.round(s*.95)}px;line-height:1;vertical-align:-2px\">${emojiFlag(cc)}</span>`:FLAG[cc]?`<span role=\"img\" aria-label=\"${FLAG[cc][0]}\" style=\"display:inline-block;width:${s}px;height:${s}px;border-radius:50%;background:${FLAG[cc][1]};vertical-align:-3px;box-shadow:0 0 0 1px var(--line)\"></span>`:'';",
  "const flagDot=(cc,s=18)=>flagUri(cc)?`<span class=\"flgdot\" role=\"img\" aria-label=\"${cName(cc)}\" style=\"width:${s}px;height:${s}px\">${flagImg(cc)}</span>`:'';");

change('flags: badge on profile photos (av)',
  "${f&&!o.noflag?`<span class=\"fl\" role=\"img\" aria-label=\"${f[0]}\" style=\"width:${fs}px;height:${fs}px;background:${f[1]};${f[2]?'display:flex;align-items:center;justify-content:center;font-size:'+Math.round(fs*.75)+'px;line-height:1':''}\">${f[2]?'<i>'+f[2]+'</i>':''}</span>`:''}",
  "${f&&!o.noflag&&flagUri(p.cc)?`<span class=\"fl\" role=\"img\" aria-label=\"${f[0]}\" style=\"width:${fs}px;height:${fs}px\">${flagImg(p.cc)}</span>`:''}");

// ─────────────────────────────────────────────────────────────────────────────
// 2. Wording mistakes in the beta (founder's rules: French always "tu"; one word per idea).
//    Same fixes as the native translations (scripts/translation-fixes.json).
// ─────────────────────────────────────────────────────────────────────────────
change('fr "tu": 10 min left (room)', "fr:'Plus que 10 min · votre salon se termine à $2'", "fr:'Plus que 10 min · ton salon se termine à $2'");
change('fr "tu": 2 min left (room)', "fr:'Plus que 2 min dans votre salon'", "fr:'Plus que 2 min dans ton salon'");
change('fr "tu": room task done', "fr:'Mission réussie · récupérez +$1 XP'", "fr:'Mission réussie · récupère +$1 XP'");
change('fr "tu": room level up', "fr:'Votre salon passe au niveau $1 🎉'", "fr:'Ton salon passe au niveau $1 🎉'");
change('Connect tab name in the profile-boost line (fr)', "fr:'En tête de Connecter pendant 30 min · $1 pièces$2'", "fr:'En tête de Rencontrer pendant 30 min · $1 pièces$2'");
change('Connect tab name in the profile-boost line (ja)', "ja:'コネクトで30分トップ表示 · $1コイン$2'", "ja:'つながるで30分トップ表示 · $1コイン$2'");
change('Italian Flicks tab like the 18 other Italian texts', "\nFlicks|Flicks|Flicks|Flicks|Flicks|Flick|Flicks|Flicks\n", "\nFlicks|Flicks|Flicks|Flicks|Flicks|Flicks|Flicks|Flicks\n");
// lives were called "rooms" in every language, and the delete-account warning lost "Cash out first…"
change('separate wording for lives (10 / 2 min left) + cash-out warning: rules',
  "[/^10 min left in this (room|live)$/,'w10a']",
  "[/^10 min left in this live$/,'w10aLive'],[/^10 min left · your live ends at (\\d\\d:\\d\\d)$/,'w10bLive'],[/^2 min left in your live$/,'w2bLive'],[/^You’ll lose ([\\d.,\\s\\u202f\\u00a0]+) coins and ([\\d.,\\s\\u202f\\u00a0]+) Diamonds\\. Cash out first if you want the money\\.$/,'loseCash'],[/^10 min left in this (room|live)$/,'w10a']");
change('separate wording for lives + cash-out warning: texts',
  "w10a:{fr:'Plus que 10 min dans ce salon'",
  "w10aLive:{fr:'Plus que 10 min dans ce live',es:'Quedan 10 min en este directo',pt:'Faltam 10 min nesta live',de:'Noch 10 Min. in diesem Live',it:'Mancano 10 min in questa live',ja:'このライブは残り10分',ar:'بقيت 10 دقائق في هذا البث'},"
  + "w10bLive:{fr:'Plus que 10 min · ton live se termine à $1',es:'Quedan 10 min · tu directo termina a las $1',pt:'Faltam 10 min · sua live termina às $1',de:'Noch 10 Min. · dein Live endet um $1',it:'Mancano 10 min · la tua live finisce alle $1',ja:'残り10分・$1にライブが終了します',ar:'بقيت 10 دقائق · ينتهي بثك الساعة $1'},"
  + "w2bLive:{fr:'Plus que 2 min dans ton live',es:'Quedan 2 min en tu directo',pt:'Faltam 2 min na sua live',de:'Noch 2 Min. in deinem Live',it:'Mancano 2 min nella tua live',ja:'ライブは残り2分です',ar:'بقيت دقيقتان في بثك'},"
  + "loseCash:{fr:'Tu perdras $1 pièces et $2 Diamants. Retire-les d’abord si tu veux l’argent.',es:'Perderás $1 monedas y $2 Diamantes. Retíralos antes si quieres el dinero.',pt:'Você perderá $1 moedas e $2 Diamantes. Saque antes se quiser o dinheiro.',de:'Du verlierst $1 Münzen und $2 Diamanten. Zahl sie vorher aus, wenn du das Geld willst.',it:'Perderai $1 monete e $2 Diamanti. Prelevali prima se vuoi i soldi.',ja:'$1コインと$2ダイヤを失います。お金が必要なら先に出金してください。',ar:'ستخسر $1 عملة و$2 ماسة. اسحبها أولًا إذا كنت تريد المال.'},"
  + "w10a:{fr:'Plus que 10 min dans ce salon'");
// "Continue as Sam · @sam · phone": the word "phone" was never translated
html = html.split("{google:'Google',apple:'Apple',phone:'phone'}[S.lastAuth]").join("{google:'Google',apple:'Apple',phone:TX('Phone number')}[S.lastAuth]");
applied.push('"Continue as … · phone" translated (2 places)');
// Join said "Step 1 of 8" while the next step says "Step 2 of 9" (the v88 "How did you find us" step was never counted)
change('Join step counter (1)', 'Step 1 of ${A.teacher?13:8}', 'Step 1 of ${A.teacher?14:9}');
change('Join step counter (2)', 'step/(A.teacher?13:8)', 'step/(A.teacher?14:9)');
change('Join step counter (3)', 'NS=TCH?13:8', 'NS=TCH?14:9');

// ─────────────────────────────────────────────────────────────────────────────
// 3. iPhone screen edges (problems that only appear full-screen on a real iPhone, never inside the Claude app):
//    - the beta's height stopped at 900 px (iPhone Pro Max is 932): fill the whole screen on phones;
//    - nothing tappable under the clock / Dynamic Island: every page starts below it;
//    - nothing under the bottom bar: lists end above it; things placed just above the bar move up with the home bar.
//    Extra CSS only, added at the end of the page's styles. Each rule names what it fixes.
// ─────────────────────────────────────────────────────────────────────────────
const APP_CSS = `
/* ===== [app] added by scripts/build-web.mjs (change 3) ===== */
/* flags: real pictures, round, thin dark ring (change 1) */
.flg{display:block;width:100%;height:100%;object-fit:cover;border-radius:50%;pointer-events:none;-webkit-user-select:none;user-select:none}
.flgdot{display:inline-block;vertical-align:-3px;border-radius:50%;overflow:hidden;box-shadow:0 0 0 1px rgba(0,0,0,.28);flex-shrink:0}
.flgem{display:inline-block;width:1em;height:1em;vertical-align:-.12em;border-radius:50%;overflow:hidden;box-shadow:0 0 0 1px rgba(0,0,0,.28)}
.av .fl{background:#fff!important}
.av .fl .flg{box-shadow:inset 0 0 0 1px rgba(0,0,0,.28)}
/* the app fills the whole iPhone screen (the beta stopped at 900 px tall) */
@media (max-width:599px){ .phone{max-height:none} }
/* nothing under the clock / Dynamic Island: pages start below it… */
.screen{padding-top:env(safe-area-inset-top,0px)}
/* …and things pinned to the top of full-screen pages move down by the same amount
   (Flicks feed and posts, live rooms, calls, Edit profile header, banners and pop-up messages) */
.mtop{padding-top:calc(16px + env(safe-area-inset-top,0px))}
.ephead{top:env(safe-area-inset-top,0px)!important}
.nb{top:calc(8px + env(safe-area-inset-top,0px))}
/* full-screen layers with their own top and bottom controls: the Plus offer screen and the Flick creation screen */
.adwrap{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}
.fwrap{padding-top:calc(16px + env(safe-area-inset-top,0px));padding-bottom:calc(22px + env(safe-area-inset-bottom,0px))}
/* the green minimised-call bar covers the clock area too, and the page starts under it */
.callbar{height:calc(62px + env(safe-area-inset-top,0px));padding-top:env(safe-area-inset-top,0px)}
#phone.hascall>.screen{top:calc(62px + env(safe-area-inset-top,0px));padding-top:0}
.toast{top:calc(14px + env(safe-area-inset-top,0px))}
.gcpill{top:calc(8px + env(safe-area-inset-top,0px))}
.cmin{top:calc(14px + env(safe-area-inset-top,0px))}
.fself{top:calc(72px + env(safe-area-inset-top,0px))}
.stream .head{top:calc(14px + env(safe-area-inset-top,0px))}
.lhead{top:calc(14px + env(safe-area-inset-top,0px))}
.lrow2{top:calc(60px + env(safe-area-inset-top,0px))}
.lrow3{top:calc(100px + env(safe-area-inset-top,0px))}
.lsub{top:calc(146px + env(safe-area-inset-top,0px))!important}
.lmode{top:calc(96px + env(safe-area-inset-top,0px))}
.gst{top:calc(98px + env(safe-area-inset-top,0px))}
.lnrow{top:calc(66px + env(safe-area-inset-top,0px))}
.lxin{top:calc(112px + env(safe-area-inset-top,0px))}
.sdots2{top:calc(64px + env(safe-area-inset-top,0px))}
.scount{top:calc(60px + env(safe-area-inset-top,0px))}
.dspill{top:calc(118px + env(safe-area-inset-top,0px))}
.post .txt{top:calc(118px + env(safe-area-inset-top,0px))}
/* bottom bars of pages without the tab bar: keep their buttons above the iPhone home bar */
.wbot{padding-bottom:calc(18px + env(safe-area-inset-bottom,0px))}
.crft{padding-bottom:calc(22px + env(safe-area-inset-bottom,0px))}
.cwrap{padding-bottom:calc(22px + env(safe-area-inset-bottom,0px))}
.epreview,.sndbar{padding-bottom:calc(26px + env(safe-area-inset-bottom,0px))}
/* nothing under the bottom bar: the bar is 68 px + the home bar */
.withtabs{padding-bottom:calc(64px + env(safe-area-inset-bottom,0px))!important}
.mcard{bottom:calc(62px + env(safe-area-inset-bottom,0px))}
.mini{bottom:calc(58px + env(safe-area-inset-bottom,0px))}
.mini.hi{bottom:calc(150px + env(safe-area-inset-bottom,0px))}
.vprog{bottom:calc(82px + env(safe-area-inset-bottom,0px))}
.vlen2{bottom:calc(92px + env(safe-area-inset-bottom,0px))}
/* live: a guest with their camera on (video look + camera badge), and a camera button that isn't allowed in this live */
.lsplit .lt.vid{background:radial-gradient(80% 60% at 30% 25%,rgba(255,190,140,.55),transparent 60%),radial-gradient(90% 70% at 80% 90%,rgba(120,60,200,.6),transparent 60%),#1d1a2b!important}
.lsplit .lt.vid .av{transform:scale(1.25)}
.lsplit .ltvid{position:absolute;top:8px;inset-inline-start:8px;height:24px;padding:0 8px;border-radius:999px;background:#E0101F;display:flex;align-items:center}
.lsplit .ltvid svg{width:14px;height:14px;fill:none;stroke:#fff;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.lb3.lgnocam{opacity:.5}
/* [app] typing in a talk room (class rtype, set while the keyboard is up): the room ends at the keyboard; extras hide so messages show */
.troom.rtype .tdock,.troom:has(>.emopan) .tdock,.troom.rtype .trules,.troom:has(>.emopan) .trules,.troom.rtype .tnotice:not(.tpin),.troom:has(>.emopan) .tnotice:not(.tpin),.troom.rtype .ttools,.troom:has(>.emopan) .ttools,.troom.rtype .tsub,.troom:has(>.emopan) .tsub,.troom.rtype .tadots,.troom:has(>.emopan) .tadots{display:none!important}
.troom.rtype form.tbar,.troom:has(>.emopan) form.tbar{padding-bottom:8px!important}
.troom.rtype .rgame,.troom:has(>.emopan) .rgame{margin-top:6px;padding:6px 12px;gap:2px}
.troom.rtype .rgame:not(.col) .rgh,.troom:has(>.emopan) .rgame:not(.col) .rgh,.troom.rtype .rgame .rgsub,.troom:has(>.emopan) .rgame .rgsub{display:none!important}
.troom.rtype .rgame .rgnext,.troom:has(>.emopan) .rgame .rgnext{height:30px}
.troom.rtype #roomscroll,.troom:has(>.emopan) #roomscroll{min-height:0;flex:1 1 auto!important;height:auto!important}
/* (the stage keeps whatever size it had before typing) */
.troom.rtype #roomscroll,.troom:has(>.emopan) #roomscroll{display:flex!important;flex-direction:column}
.troom.rtype #roomscroll::before,.troom:has(>.emopan) #roomscroll::before{content:'';flex:1 1 auto}
.troom>.atlist{position:absolute;left:0;right:0;z-index:12;max-height:46vh;overflow-y:auto}
/* emoji panel open: same layout as while typing; the bar sits right on the panel (no home-bar gap) */
.troom:has(>.emopan) form.tbar{padding-bottom:8px!important}
.troom:has(>.emopan) .tdock{display:none!important}
/* Guess the word: blanks never wrap; the hint is readable in light mode */
.rgword.rgb{white-space:nowrap;overflow:hidden;letter-spacing:.1em!important}
/* live, emoji panel open: the bar sits right on the panel (it was hidden under it) and the comments stay above the bar */
.stream.remo>form.lbar{bottom:256px!important}
.stream.remo>.lcfeed{display:flex!important;bottom:312px!important;max-height:calc(100% - 312px - 190px)!important}
/* the keyboard-down button steps aside while the @ list is open (it covered the names) */
body:has(.atlist) .kbdone.ico{visibility:hidden}
/* live, Framed look with guests: the split screen fills the video box under the LIVE row (it used to keep the full-screen spacing and was squashed into a strip) */
.stream.framed .lsplit{top:57px!important;bottom:8px!important;left:8px;right:8px;border-radius:16px;overflow:hidden}
/* tab bar: the standard iPhone size like HelloTalk (founder, 26 Nov) — 50 pt + the home-bar area, icons and labels just above the home bar */
.tabs{height:calc(50px + max(var(--sa-bottom,0px),4px))!important;padding:3px 2px max(var(--sa-bottom,0px),4px)!important;align-items:start!important}
.tab{height:47px!important;gap:2px!important;justify-content:center}
.tab svg{width:26px!important;height:26px!important}
.tab .tlab{font-size:10.5px}
/* someone's local time on their profile */
.ltime{display:inline-flex;align-items:center;gap:4px;font-size:13px;color:var(--muted);font-weight:600}
.ltime svg{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2.2}
.ltime small{font-size:11.5px;opacity:.8}
/* text people type follows its own direction (French in an Arabic app keeps its punctuation on the right side) */
#corr-t,#corr-n,#cmt,#rc-input,#lc-input{unicode-bidi:plaintext}
/* typing in a talk room on small phones: the stage keeps its size; if it doesn't all fit above the keyboard, the stage area scrolls instead of pushing the comment box under the keyboard */
.troom.rtype>.ttop,.troom:has(>.emopan)>.ttop{flex-shrink:0}
.troom.rtype>.tstage,.troom:has(>.emopan)>.tstage{flex:0 0 auto!important}
.troom.rtype #roomscroll,.troom:has(>.emopan) #roomscroll{flex:1 1 0!important;min-height:0}
/* last resort, only when even without the audience row the chat would be under 40 pt (very small phones): the stage area scrolls */
.troom.rtype6>.tstage{flex:0 1 auto!important;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none}
.troom.rtype6 #roomscroll{flex:0 0 72px!important}
.troom.rtype>form.tbar,.troom:has(>.emopan)>form.tbar{flex-shrink:0}
/* the minimised room card steps aside on the Open room screen (it covered the Open button) */
#phone:has(.crs) > .mcard{display:none!important}
/* pop-up messages, Dynamic Island style (founder's pick A, 25 Nov): black, grows out of the island, message under the camera */
.toast{background:#000!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;box-shadow:0 12px 32px rgba(0,0,0,.32)!important;border-radius:26px!important;padding:9px 18px 9px 9px!important;max-width:min(360px,calc(100% - 24px))!important;gap:11px!important}
.toast .tki{width:34px!important;height:34px!important;background:rgba(255,255,255,.16)}
.toast .tki svg{width:18px!important;height:18px!important}
.toast.tk-mute .tki,.toast.tk-red .tki{background:#E0101F!important}
.toast .tkt b{font-size:15px!important}
.toast .tkt small{font-size:13px!important;color:rgba(255,255,255,.62)!important}
.toast.isl{padding-top:46px!important;border-radius:32px!important;min-width:min(250px,calc(100% - 24px));transform-origin:50% 18px;animation:islin .46s cubic-bezier(.2,1.15,.35,1) both!important}
.toast.isl>*{animation:islc .26s .14s both}
@keyframes islin{from{transform:translateX(-50%) scale(.42,.33)}to{transform:translateX(-50%) scale(1)}}
@keyframes islc{from{opacity:0}to{opacity:1}}
.toast.tout{animation:islout .22s cubic-bezier(.4,0,1,1) forwards!important}
.toast.tout>*{animation:none;opacity:0;transition:opacity .1s}
@keyframes islout{to{transform:translateX(-50%) scale(.42,.33);opacity:.6}}
.toast:not(.isl).tout{animation-name:toastoutx!important}
@keyframes toastoutx{to{transform:translateX(-50%) translateY(-10px);opacity:0}}
@media (prefers-reduced-motion:reduce){.toast.isl,.toast.isl>*{animation:none!important}}
/* every pop-up-style notice uses the same Dynamic Island look (founder, 25 Nov): offline / reconnecting, weak connection in calls */
.offbar{left:50%!important;right:auto!important;transform:translateX(-50%);width:max-content;max-width:min(360px,calc(100% - 24px));background:#000!important;border-radius:26px!important;padding:10px 18px 10px 10px!important;gap:11px!important;font-size:14.5px!important;box-shadow:0 12px 32px rgba(0,0,0,.32)!important;animation:toastin .34s cubic-bezier(.2,1.1,.35,1)!important}
.offbar svg{width:34px!important;height:34px!important;padding:8px;border-radius:50%;background:#F29A0C;stroke:#fff!important;box-sizing:border-box}
.offbar.isl{padding-top:46px!important;border-radius:32px!important;min-width:min(250px,calc(100% - 24px));transform-origin:50% 18px;animation:islin .46s cubic-bezier(.2,1.15,.35,1) both!important}
.offbar.isl>*{animation:islc .26s .14s both}
.cqual{position:absolute;left:50%;top:calc(var(--sa-top,0px) + 8px);transform:translateX(-50%);z-index:30;margin:0!important;width:max-content;max-width:min(360px,calc(100% - 24px));background:#000!important;border-radius:26px!important;padding:10px 18px 10px 10px!important;gap:11px!important;font-size:14.5px!important;box-shadow:0 12px 32px rgba(0,0,0,.35);animation:toastin .34s cubic-bezier(.2,1.1,.35,1)!important}
#phone.hasisl .cqual{top:11px;padding-top:46px!important;border-radius:32px!important;min-width:min(250px,calc(100% - 24px));transform-origin:50% 18px;animation:islin .46s cubic-bezier(.2,1.15,.35,1) both!important}
.cqual svg{width:34px!important;height:34px!important;padding:8px;border-radius:50%;background:#F29A0C;stroke:#fff!important;box-sizing:border-box}
@media (prefers-reduced-motion:reduce){.offbar,.offbar.isl,.offbar.isl>*,.cqual{animation:none!important}}
/* behind the keyboard: the keyboard's own colour (never a white or black gap while it slides) — follows the iPhone's light/dark setting like the keyboard does */
#phone:has(.troom.rtype){background:#CED1D8!important}
@media (prefers-color-scheme:dark){#phone:has(.troom.rtype){background:#2A2A2D!important}}
/* (25 Nov, founder) the stage never changes while typing: same seat size, same shape, empty seats stay. Only what is under it makes room: */
.troom.rtype3 .tl>span:last-child{display:none}
.troom.rtype3 .tlis{padding:2px 0 0!important}
.troom.rtype4 .rgame .rgh2{display:none!important}
.troom.rtype5 .tlis{display:none!important}
/* reply card (talk rooms and lives): sits right above the box, red edge, name in red, the message on one line, × to cancel */
.rrbar{animation:rrin .18s cubic-bezier(.2,.8,.2,1)}
@keyframes rrin{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.rrbar .rrbi{width:28px;height:28px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:rgba(224,16,31,.14)}
.rrbar .rrbi svg{width:15px;height:15px;fill:none;stroke:#E0101F;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.rrbar b{color:#E0101F}
.stream .rrbar b{color:#FF8A93}
.stream>.rrbar{bottom:84px;margin:0 12px;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);background:rgba(0,0,0,.55)}
.stream:has(>.rrbar)>.lcfeed{bottom:146px!important}
.rrbar>.rrbi{flex:0 0 28px!important}
body:has(.rrbar) .kbdone.ico{visibility:hidden}
/* minimised live: the × sits inside the card's corner (it was cut off: the card hides anything outside it, and it ran past the screen edge) */
.mcard.mlive .mc-x{top:6px!important;right:auto!important;inset-inline-end:6px!important;width:26px;height:26px;background:rgba(0,0,0,.55);box-shadow:none!important;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.troom>.rrbar{margin:4px 10px 6px}
@media (prefers-reduced-motion:reduce){.rrbar{animation:none}}
/* swipe to reply on room and live comments (same as chats): the row follows the finger, the arrow appears beside it */
#roomscroll [data-sw],#livechat [data-sw]{position:relative;touch-action:pan-y}
[data-theme=light] .troom .rgh2{color:#4A4A55}
`;
// the Plans footer and the "Create group" footer (New group) use the same inline spacing: both move above the home bar
{ const find = '<div class="pad" style="padding-bottom:20px;padding-top:8px">';
  const n = html.split(find).length - 1; if (n !== 2) throw new Error('build-web: bottom footers expected 2, found ' + n);
  html = html.split(find).join('<div class="pad" style="padding-bottom:calc(20px + env(safe-area-inset-bottom,0px));padding-top:8px">');
  applied.push('Plans and New group footers above the home bar'); }
// banners, the offline bar and pop-up messages are stacked from the top by stackTop(): start the stack below the clock
// Founder, 23 Nov: in a live, people in the audience get a raise-hand button to ask to go on stage.
// The mic button only appears once they are on stage (on / off as they like); the host can still mute them.
change('live: audience asks with a raised hand, not a mic',
  'data-a="lg-join" aria-label="${R.gAsk?\'Asked to join\':\'Ask to join\'}">${ic(\'mic\')}</button>',
  'data-a="lg-join" aria-label="${R.gAsk?\'Asked to join\':\'Ask to join\'}">${ic(\'hand\')}</button>');


// (also: the host's "X joined · tap their square…" pop-up was English in every language — translated below)
// ── Live rooms: guest cameras (founder, 23 Nov 2026: 1st guest free, 2nd if the host has Plus, 3rd voice only) ──
change("live guest camera: rules and helpers",
  "const gMut=(R,id)=>!!((R&&R.gMut)||{})[id];",
  "const gMut=(R,id)=>!!((R&&R.gMut)||{})[id];\n/* [app] guest cameras in lives (founder, 23 Nov 2026): the 1st guest can turn their camera on in any live, the 2nd only if the HOST has Plus/Infinity (or is a teacher), the 3rd stays voice only.\n   The camera always starts off, only the guest turns it on, the host can turn it off. In the real app these two numbers are server settings (app_config). */\nconst LG_CAM_FREE=1, LG_CAM_PLUS=2;\nconst lgHostPlus=L=>L.host==='me'?plusOK():!!(L.vip||(P[L.host]&&P[L.host].teacher));\nconst gCamMax=L=>lgHostPlus(L)?LG_CAM_PLUS:LG_CAM_FREE;\nconst gCamOK=(R,L,id)=>{ const k=lgs(R).indexOf(id); return k>-1&&k<gCamMax(L); };\nconst gCam=(R,id)=>!!((R&&R.gCam)||{})[id];\nfunction gCamFix(R,L){ if(!R||!R.gCam||!L) return; Object.keys(R.gCam).forEach(id=>{ if(!gCamOK(R,L,id)) delete R.gCam[id]; }); }\nfunction gCamSet(id,on,byHost){ const R=UI.room, L=R&&S.lives.find(x=>x.id===R.id); if(!L||!isG(R,id)) return; R.gCam=Object.assign({},R.gCam); if(on) R.gCam[id]=true; else delete R.gCam[id];\n  R.chat.push(['_',byHost?(id==='me'?'The host turned your camera off':P[id].name+'’s camera is off'):id==='me'?(on?'You turned your camera on 📹':'You turned your camera off'):P[id].name+(on?' turned their camera on 📹':' turned their camera off')]); render(); }");
change("live guest camera: other guests may turn theirs on",
  "R.gMut=Object.assign({},R.gMut,{[id]:id==='me'});",
  "R.gMut=Object.assign({},R.gMut,{[id]:id==='me'}); if(id!=='me') setTimeout(()=>{ const R2=UI.room; if(R2===R&&isG(R2,id)&&!gCam(R2,id)&&gCamOK(R2,L,id)) gCamSet(id,true); },4000);");
change("live guest camera: off when leaving the stage",
  "if(R.gMut) delete R.gMut[id];",
  "if(R.gMut) delete R.gMut[id]; if(R.gCam) delete R.gCam[id]; gCamFix(R,S.lives.find(x=>x.id===R.id));");
change("live guest camera: square shows the camera",
  "class=\"lt ${k===0?'hst':''} ${k>0&&gMut(R,g)?'mut':''}\"",
  "class=\"lt ${k===0?'hst':''} ${k>0&&gMut(R,g)?'mut':''} ${k>0&&gCam(R,g)?'vid':''}\"");
change("live guest camera: camera badge on the square",
  "${k>0&&gMut(R,g)?`<span class=\"ltmut\">${ic('micoff')}</span>`:''}",
  "${k>0&&gMut(R,g)?`<span class=\"ltmut\">${ic('micoff')}</span>`:''}${k>0&&gCam(R,g)?`<span class=\"ltvid\">${ic('video')}</span>`:''}");
change("live guest camera: button next to the mic",
  "${isG(R,'me')?`<button type=\"button\" class=\"lb3 ${gMut(R,'me')?'':'grn'}\" data-a=\"lg-mic\"",
  "${isG(R,'me')?`<button type=\"button\" class=\"lb3 ${gCam(R,'me')?'grn':''} ${gCamOK(R,L,'me')?'':'lgnocam'}\" data-a=\"lg-vcam\" aria-pressed=\"${gCam(R,'me')?'true':'false'}\" aria-label=\"${gCam(R,'me')?'Turn camera off':'Turn camera on'}\">${ic(gCam(R,'me')?'video':'vidoff')}</button><button type=\"button\" class=\"lb3 ${gMut(R,'me')?'':'grn'}\" data-a=\"lg-mic\"");
change("live guest camera: actions",
  "case 'lg-mic': {",
  "case 'lg-vcam': { const R=UI.room, L=R&&S.lives.find(x=>x.id===R.id); if(!L||!isG(R,'me')) break; if(UI.sheet&&UI.sheet.t==='lgme') UI.sheet=null;\n      if(gCam(R,'me')){ gCamSet('me',false); toast('Your camera is off'); break; }\n      if(!gCamOK(R,L,'me')){ render(); toast(lgs(R).indexOf('me')<LG_CAM_PLUS&&!lgHostPlus(L)?'Only 1 guest camera in this live · Plus hosts can have 2':'Only 2 guests can use their camera · you’re on with your voice'); break; }\n      gCamSet('me',true); toast('Your camera is on · everyone in the live can see you'); break; }\n    case 'lg-camoff': { const R=UI.room; if(!R||!gCam(R,v)) break; UI.sheet=null; gCamSet(v,false,true); toast('Camera turned off'); break; }\n    case 'lg-mic': {");
change("live guest camera: ask for the camera first",
  "function permFor(a,v){ ",
  "function permFor(a,v){ if(a==='lg-vcam'){ const R=UI.room, L=R&&S.lives.find(x=>x.id===R.id); return L&&isG(R,'me')&&!gCam(R,'me')&&gCamOK(R,L,'me')?['cam']:null; } ");
change("live guest camera: host can turn it off",
  "grid=onSt?act('lg-mute',id,muted?'mic':'micoff',muted?'Unmute mic':'Mute mic')+",
  "grid=onSt?act('lg-mute',id,muted?'mic':'micoff',muted?'Unmute mic':'Mute mic')+(gCam(R,id)?act('lg-camoff',id,'vidoff','Turn camera off'):'')+");
change("live guest camera: in the \"You\u2019re a guest\" sheet",
  "<button class=\"btn glass\" data-a=\"lg-leave\">${ic('down')} <span>Back to the audience</span></button>`; }",
  "${(()=>{ const L=S.lives.find(x=>x.id===R.id); return !L?'':gCamOK(R,L,'me')?`<button class=\"btn ${gCam(R,'me')?'glass':''}\" data-a=\"lg-vcam\">${ic(gCam(R,'me')?'vidoff':'video')} <span>${gCam(R,'me')?'Turn my camera off':'Turn my camera on'}</span></button>`:'<p class=\"muted\" style=\"margin:0;font-size:13px\">Your camera stays off in this live</p>'; })()}<button class=\"btn glass\" data-a=\"lg-leave\">${ic('down')} <span>Back to the audience</span></button>`; }");
change("live guest camera: texts in 8 languages",
  "\nTurn camera off|Couper la caméra|Apagar la cámara|Desligar a câmera|Kamera ausschalten|Spegni la fotocamera|カメラをオフにする|إيقاف الكاميرا\n",
  "\nTurn camera off|Couper la caméra|Apagar la cámara|Desligar a câmera|Kamera ausschalten|Spegni la fotocamera|カメラをオフにする|إيقاف الكاميرا\nYour camera is on · everyone in the live can see you|Ta caméra est allumée · tout le live te voit|Tu cámara está encendida · todo el directo te ve|Sua câmera está ligada · todos na live veem você|Deine Kamera ist an · alle im Live sehen dich|La fotocamera è accesa · tutti nella live ti vedono|カメラがオンです · ライブの全員に映っています|الكاميرا تعمل · يراك الجميع في البث\nYour camera is off|Ta caméra est coupée|Tu cámara está apagada|Sua câmera está desligada|Deine Kamera ist aus|La fotocamera è spenta|カメラがオフです|الكاميرا متوقفة\nOnly 1 guest camera in this live · Plus hosts can have 2|Une seule caméra d’invité dans ce live · les hôtes Plus peuvent en avoir 2|Solo 1 cámara de invitado en este directo · los anfitriones Plus pueden tener 2|Só 1 câmera de convidado nesta live · anfitriões Plus podem ter 2|Nur 1 Gastkamera in diesem Live · Plus-Hosts können 2 haben|Solo 1 fotocamera ospite in questa live · gli host Plus possono averne 2|このライブのゲストカメラは1台まで · Plusのホストは2台まで使えます|كاميرا ضيف واحدة فقط في هذا البث · يمكن لمضيفي Plus استخدام كاميرتين\nOnly 2 guests can use their camera · you’re on with your voice|Seuls 2 invités peuvent allumer leur caméra · toi, tu es là avec ta voix|Solo 2 invitados pueden usar su cámara · tú participas con tu voz|Só 2 convidados podem usar a câmera · você participa com a voz|Nur 2 Gäste können ihre Kamera nutzen · du bist mit deiner Stimme dabei|Solo 2 ospiti possono usare la fotocamera · tu partecipi con la voce|カメラを使えるゲストは2人まで · あなたは音声で参加中です|يمكن لضيفين فقط استخدام الكاميرا · أنت مشارك بصوتك\nYou turned your camera on 📹|Tu as allumé ta caméra 📹|Encendiste tu cámara 📹|Você ligou sua câmera 📹|Du hast deine Kamera eingeschaltet 📹|Hai acceso la fotocamera 📹|カメラをオンにしました 📹|شغّلت الكاميرا 📹\nYou turned your camera off|Tu as coupé ta caméra|Apagaste tu cámara|Você desligou sua câmera|Du hast deine Kamera ausgeschaltet|Hai spento la fotocamera|カメラをオフにしました|أوقفت الكاميرا\nThe host turned your camera off|L’hôte a coupé ta caméra|El anfitrión apagó tu cámara|O anfitrião desligou sua câmera|Der Host hat deine Kamera ausgeschaltet|L’host ha spento la tua fotocamera|ホストがあなたのカメラをオフにしました|أوقف المضيف الكاميرا الخاصة بك\nCamera turned off|Caméra coupée|Cámara apagada|Câmera desligada|Kamera ausgeschaltet|Fotocamera spenta|カメラをオフにしました|تم إيقاف الكاميرا\nTurn my camera on|Allumer ma caméra|Encender mi cámara|Ligar minha câmera|Meine Kamera einschalten|Accendi la mia fotocamera|カメラをオンにする|تشغيل الكاميرا\nTurn my camera off|Couper ma caméra|Apagar mi cámara|Desligar minha câmera|Meine Kamera ausschalten|Spegni la mia fotocamera|カメラをオフにする|إيقاف الكاميرا\nYour camera stays off in this live|Ta caméra reste coupée dans ce live|Tu cámara se queda apagada en este directo|Sua câmera fica desligada nesta live|Deine Kamera bleibt in diesem Live aus|La tua fotocamera resta spenta in questa live|このライブではカメラはオフのままです|تبقى الكاميرا متوقفة في هذا البث\n");
change("live guest camera: texts with names (rules)",
  "[/^10 min left in this (room|live)$/,'w10a']",
  "[/^(.+) turned their camera on 📹$/,'gcamOn'],[/^(.+) joined · tap their square to mute or move them$/,'lgjoinT'],[/^(.+) turned their camera off$/,'gcamOff'],[/^(.+)’s camera is off$/,'gcamHostOff'],[/^10 min left in this (room|live)$/,'w10a']");
change("live guest camera: texts with names (8 languages)",
  "w10a:{fr:'Plus que 10 min dans ce salon'",
  "lgjoinT:{fr:'$1 a rejoint le live · touche sa case pour couper son micro ou l’envoyer dans le public',es:'$1 se unió · toca su recuadro para silenciar o mover',pt:'$1 entrou · toque no quadro para silenciar ou mover',de:'$1 ist dabei · tippe auf das Feld, um stummzuschalten oder zu verschieben',it:'$1 è sul palco · tocca il riquadro per silenziare o spostare',ja:'$1さんが参加しました · 枠をタップしてミュートや移動ができます',ar:'انضمام $1 · اضغط على المربّع لكتم الصوت أو النقل'},gcamOn:{fr:'$1 a allumé sa caméra 📹',es:'$1 encendió su cámara 📹',pt:'$1 ligou a câmera 📹',de:'$1 hat die Kamera eingeschaltet 📹',it:'$1 ha acceso la fotocamera 📹',ja:'$1さんがカメラをオンにしました 📹',ar:'الكاميرا مفعّلة لدى $1 📹'},gcamOff:{fr:'$1 a coupé sa caméra',es:'$1 apagó su cámara',pt:'$1 desligou a câmera',de:'$1 hat die Kamera ausgeschaltet',it:'$1 ha spento la fotocamera',ja:'$1さんがカメラをオフにしました',ar:'الكاميرا متوقفة لدى $1'},gcamHostOff:{fr:'Caméra de $1 coupée',es:'Cámara de $1 apagada',pt:'Câmera de $1 desligada',de:'Kamera von $1 ist aus',it:'Fotocamera di $1 spenta',ja:'$1さんのカメラをオフにしました',ar:'تم إيقاف كاميرا $1'},w10a:{fr:'Plus que 10 min dans ce salon'");


// ── Talk room typing (founder's screenshots, 23 Nov): room fits above the keyboard, @ list above the bar, no gap above emojis ──
change("typing in a talk room: nothing is lifted (the room fits above the keyboard instead)",
  "const stillEls=(c)=>c.kind==='sheet'?[c.box]:c.kind==='room'?[...c.box.querySelectorAll(':scope > .tdock, :scope > form.tbar')]:c.kind==='live'?[...c.box.querySelectorAll(':scope > .lcfeed, :scope > .lrail, :scope > form.lbar')]:[c.f];",
  "const stillEls=(c)=>c.kind==='sheet'?[c.box]:c.kind==='room'?[]:c.kind==='live'?[...c.box.querySelectorAll(':scope > .lcfeed, :scope > .lrail, :scope > form.lbar, :scope > .atlist, :scope > .trcard, :scope > .rrbar')]:[c.f];");
change("typing in a talk room: the room ends at the keyboard",
  "phone.classList.remove('kbopen','kbb'); phone.classList.add('kbstill'); UI.kbBlind=false;",
  "phone.classList.remove('kbopen','kbb'); phone.classList.add('kbstill'); UI.kbBlind=false;\n    /* [app] (founder, 23 Nov) typing in a talk room: the top of the room never moves, the room simply ends where the keyboard starts.\n       Extras hide (quick replies, rules, mode row, empty seats, subtitles; the game card shows only the word/blanks and hint), so the\n       latest messages stay visible right above the bar. Before, only the bar was lifted: it covered the game card and hid the chat. */\n    if(c.kind==='room'){ const b=c.box, sTop=st?st.getBoundingClientRect().top:0, top=b.getBoundingClientRect().top-sTop; b.classList.add('rtype');\n      const h=Math.max(220,Math.round(ln.V-top)); if(b.style.height!==h+'px'){ b.style.height=h+'px'; b.style.maxHeight=h+'px'; }\n      const sc=document.getElementById('roomscroll'); if(sc&&(anim||sc.scrollHeight-sc.scrollTop-sc.clientHeight<80)) sc.scrollTop=sc.scrollHeight;\n      const al=b.querySelector(':scope > .atlist'), fb=b.querySelector(':scope > form.tbar'); if(al&&fb) al.style.bottom=(b.getBoundingClientRect().bottom-fb.getBoundingClientRect().top)+'px';\n      /* if the chat has less than ~80 pt: the audience row drops its names → the game card drops its hint line → the audience row hides (only as far as needed) */\n      b.classList.remove('rtype3','rtype4','rtype5','rtype6'); const chatH=()=>{ const q=document.getElementById('roomscroll'); return q?q.getBoundingClientRect().height:999; };\n      for(const k of ['rtype3','rtype4','rtype5']){ if(chatH()>=80) break; b.classList.add(k); } if(chatH()<40) b.classList.add('rtype6');\n      if(b._flip){\n      /* slide the bar and the messages from where the bar was to its new place, with the keyboard's curve */\n      const fb1=b.querySelector(':scope > form.tbar'), d=b._flip.y0-(fb1?fb1.getBoundingClientRect().top:0); b._flip=null; const sc1=document.getElementById('roomscroll'); if(sc1) sc1.scrollTop=sc1.scrollHeight;\n      if(fb1&&d>4&&!matchMedia('(prefers-reduced-motion: reduce)').matches) [fb1,sc1,b.querySelector(':scope > .rrbar')].filter(Boolean).forEach(e=>e.animate([{transform:'translateY('+d+'px)'},{transform:'none'}],{duration:320,easing:'cubic-bezier(.2,.85,.25,1)'})); }\n      UI.kbLift=0; UI.kbStillK='room'; return; }");
change("typing in a talk room: back to normal when the keyboard closes",
  "phone.querySelectorAll('.kbsp').forEach(e=>e.remove());",
  "phone.querySelectorAll('.kbsp').forEach(e=>e.remove());\n    phone.querySelectorAll('.troom.rtype').forEach(b=>{ b.classList.remove('rtype'); b.style.height=''; b.style.maxHeight=''; const al=b.querySelector(':scope > .atlist'); if(al) al.style.bottom=''; });\n    if(UI.fxQ&&UI.fxQ.length){ if(UI.fxQ.length>1) UI.fxQ=UI.fxQ.slice(-1); setTimeout(fxNext,400); }");
change("@ list sits above the typing bar",
  "if(!box){ box=document.createElement('div'); box.className='atlist'; f.parentElement.insertBefore(box,f); }",
  "if(!box){ box=document.createElement('div'); box.className='atlist'; f.parentElement.insertBefore(box,f); }\n  if(f.parentElement.classList.contains('troom')){ const pr=f.parentElement.getBoundingClientRect(), ft=f.getBoundingClientRect().top; box.style.bottom=(pr.bottom-ft)+'px'; const hd=f.parentElement.querySelector('.ttop'); box.style.maxHeight=Math.max(120,Math.round(ft-(hd?hd.getBoundingClientRect().bottom:pr.top+90)-8))+'px'; }\n  if(window.stillAgain) setTimeout(window.stillAgain,0);");
change("gift animations wait while you type",
  "if(phone.querySelector('.veil')){ (UI.fxQ=UI.fxQ||[]).push(",
  "if(phone.querySelector('.veil')||phone.classList.contains('kbstill')){ (UI.fxQ=UI.fxQ||[]).push(");
change("gift animations wait while you type (queue)",
  "if(!UI.fxQ||!UI.fxQ.length||phone.querySelector('.veil')||phone.querySelector('.giftfx')) return;",
  "if(!UI.fxQ||!UI.fxQ.length||phone.querySelector('.veil')||phone.querySelector('.giftfx')||phone.classList.contains('kbstill')) return;");
change("Guess the word: blanks on one line",
  "`<b class=\"rgword rgb\">${[...g.w].map(c=>c===' '?'&nbsp;':'_').join(' ')}</b>`",
  "`<b class=\"rgword rgb\" style=\"font-size:${g.w.length<=7?20:g.w.length<=10?17:14}px\">${[...g.w].map(c=>c===' '?'&nbsp;':'_').join(' ')}</b>`");


// ── Reply to a comment in talk rooms and lives: WhatsApp-style card + swipe right to reply (founder, 23 Nov) ──
change("swipe to reply: talk room comments",
  "`<div class=\"tmsg${w!=='me'&&mentionsMe(t)?' tmme':''}\">",
  "`<div class=\"tmsg${w!=='me'&&mentionsMe(t)?' tmme':''}\" data-sw=\"rcm|${w}\">");
change("swipe to reply: live comments",
  "`<div class=\"lc lc2${w!=='me'&&mentionsMe(t)?' tmme':''}\">",
  "`<div class=\"lc lc2${w!=='me'&&mentionsMe(t)?' tmme':''}\" data-sw=\"rcm|${w}\">");
change("swipe to reply: same pull and arrow as chats",
  "const isMsg=swS.el.dataset.sw.startsWith('msg|');",
  "const isMsg=swS.el.dataset.sw.startsWith('msg|')||swS.el.dataset.sw.startsWith('rcm|');");
change("swipe to reply: let go past the line → reply card + keyboard",
  "if(k==='msg'&&s.dx>=56){",
  "/* [app] (founder, 23 Nov) room and live comments: pull right past the line → the reply card appears above the box and the keyboard opens, like WhatsApp */\n  if(k==='rcm'){ if(s.dx>=56&&UI.room){ const t=(s.el.querySelector('.rht')||{}).textContent||''; UI.rre={who:id,t}; UI.remo=null; UI.sheet=null; render();\n      const i2=document.getElementById(UI.room.kind==='live'?'lc-input':'rc-input'); if(i2){ if(window.stillPre) window.stillPre(i2); try{ i2.focus({preventScroll:true}); }catch(x){ i2.focus(); } if(window.stillAgain) setTimeout(window.stillAgain,30); } } return; }\n  if(k==='msg'&&s.dx>=56){");
change("reply card: who and what you are replying to",
  "function rreBar(){ const q=UI.rre; return `<div class=\"rrbar\"><span><b><span>Reply to</span> ${q.who==='me'?'<span>yourself</span>':P[q.who]?P[q.who].name:''}</b>",
  "function rreBar(){ const q=UI.rre; return `<div class=\"rrbar\" role=\"status\"><span class=\"rrbi\">${ic('reply')}</span><span><b><span>Reply to</span> ${q.who==='me'?'<span>yourself</span>':P[q.who]?P[q.who].name:''}</b>");


// ── Talk room seats (founder, 24–25 Nov): fixed seat numbers; the stage never changes while typing ──
change("stage seats: everyone keeps their seat number",
  "const stage=[r.host,...r.speakers,...(R.onStage&&!host?['me']:[])].slice(0,max);\n  const seatsN=Math.max(max,stage.length);",
  "/* [app] (founder, 24 Nov) fixed seats: whoever goes up gets the first free seat and keeps it until they leave the stage.\n     Someone joining never pushes anyone along; someone leaving leaves their seat empty (numbered) for the next person. */\n  const onSt=[r.host,...r.speakers,...(R.onStage&&!host?['me']:[])].filter((x,k,a)=>x&&a.indexOf(x)===k), seatOf=R.seatOf||(R.seatOf={});\n  Object.keys(seatOf).forEach(x=>{ if(!onSt.includes(x)||(x!==r.host&&seatOf[x]===0)) delete seatOf[x]; }); seatOf[r.host]=0;\n  onSt.forEach(x=>{ if(seatOf[x]==null){ const used=new Set(Object.values(seatOf)); let k=1; while(used.has(k)) k++; seatOf[x]=k; } });\n  const stage=[]; onSt.forEach(x=>{ if(seatOf[x]<max) stage[seatOf[x]]=x; });\n  const seatsN=Math.max(max,stage.length);");
change("stage seats: audience count uses the people on stage",
  "const lisN=Math.max(0,r.count-stage.length), pool=Object.keys(P).filter(x=>!stage.includes(x)&&x!==r.host&&!isBlocked(x))",
  "const lisN=Math.max(0,r.count-stage.filter(Boolean).length), pool=Object.keys(P).filter(x=>!stage.includes(x)&&x!==r.host&&!isBlocked(x))");
change("typing with 5+ on stage: seats in one row",
  "if(c.kind==='room'){ const b=c.box, sTop=st?st.getBoundingClientRect().top:0, top=b.getBoundingClientRect().top-sTop; b.classList.add('rtype');",
  "if(c.kind==='room'){ const b=c.box, sTop=st?st.getBoundingClientRect().top:0, top=b.getBoundingClientRect().top-sTop; { const fbA=b.querySelector(':scope > form.tbar'); if(fbA&&!b.classList.contains('rtype')) b._yA=fbA.getBoundingClientRect().top; } b.classList.add('rtype');\n      /* the stage itself never changes while typing (founder, 25 Nov); what is under it makes room, see the steps below */");
change("typing with 5+ on stage: back to two rows after",
  "phone.querySelectorAll('.troom.rtype').forEach(b=>{ b.classList.remove('rtype');",
  "phone.querySelectorAll('.troom.rtype').forEach(b=>{ b.classList.remove('rtype','rtype2','rtype3','rtype4','rtype5','rtype6');");


// ── Full stage (founder, 25 Nov): asking to go up when all seats are taken says so ──
change("full stage: helper",
  "function vRoom(id){",
  "/* [app] (founder, 25 Nov) how many people are on stage right now, and whether every seat is taken */\nfunction stageFull(r,R){ if(!r) return false; const n=1+(r.speakers||[]).length+(R&&R.onStage&&r.host!=='me'?1:0); return n>=seatMax(r); }\nfunction vRoom(id){");
change("full stage: asking to go up",
  "case 'hand': { const R=UI.room; if(!R) return; if(R.onStage){ UI.sheet={t:'stage'}; render(); return; } R.hand=!R.hand; render();",
  "case 'hand': { const R=UI.room; if(!R) return; if(R.onStage){ UI.sheet={t:'stage'}; render(); return; }\n      if(!R.hand&&stageFull(S.rooms.find(x=>x.id===R.id),R)){ toast('The stage is full · Try again when someone leaves the stage'); break; }\n      R.hand=!R.hand; render();");
change("full stage: the host answers a raised hand only if a seat is free",
  "if(UI.room&&UI.room.hand&&!UI.room.onStage){ const r=S.rooms.find(x=>x.id===UI.room.id); UI.room.inv=r?r.host:null; render(); }",
  "if(UI.room&&UI.room.hand&&!UI.room.onStage){ const r=S.rooms.find(x=>x.id===UI.room.id); if(stageFull(r,UI.room)){ UI.room.hand=false; render(); toast('The stage is full · Try again when someone leaves the stage'); return; } UI.room.inv=r?r.host:null; render(); }");
change("full stage: accepting an invitation",
  "case 'inv-yes': if(UI.room) UI.room.onStageAt=UI.room.t; { const R=UI.room; if(!R) break;",
  "case 'inv-yes': if(UI.room&&!UI.room.onStage&&stageFull(S.rooms.find(x=>x.id===UI.room.id),UI.room)){ UI.room.inv=null; UI.room.hand=false; render(); toast('The stage is full · Try again when someone leaves the stage'); break; } if(UI.room) UI.room.onStageAt=UI.room.t; { const R=UI.room; if(!R) break;");
change("full stage: the host lets someone up",
  "case 'req-ok': { const R=UI.room, r=S.rooms.find(x=>x.id===R.id); r.speakers.push(R.req);",
  "case 'req-ok': { const R=UI.room, r=S.rooms.find(x=>x.id===R.id); if(stageFull(r,R)){ toast('The stage is full'); break; } r.speakers.push(R.req);");
change("full stage: texts in 8 languages",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\n",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\nThe stage is full · Try again when someone leaves the stage|La scène est pleine · Réessaie quand quelqu’un en descend|El escenario está lleno · Inténtalo cuando alguien baje|O palco está cheio · Tente de novo quando alguém sair|Die Bühne ist voll · Versuch es, wenn jemand runtergeht|Il palco è pieno · Riprova quando qualcuno scende|ステージは満席です · 誰かが降りたらもう一度どうぞ|المنصة ممتلئة · حاول مجددًا عندما يغادرها أحد\n");

change('top layers start below the clock (stackTop)',
  "let y=phone.classList.contains('hascall')?70:8;",
  "let y=(phone.classList.contains('hascall')?70:8)+appSafeTop();");
change('helper: height of the clock / Dynamic Island area',
  "function stackTop(){",
  "/* [app] height of the iPhone's top safe area (clock / Dynamic Island), measured once per layout */\nlet APP_SAFE_TOP=null; window.addEventListener('resize',()=>{ APP_SAFE_TOP=null; });\nfunction appSafeTop(){ if(APP_SAFE_TOP===null){ const d=document.createElement('div'); d.style.cssText='position:fixed;top:0;left:0;width:1px;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none'; document.body.appendChild(d); APP_SAFE_TOP=d.offsetHeight||0; d.remove(); } return APP_SAFE_TOP; }\nfunction stackTop(){");

// ── Pop-up messages: Dynamic Island style (founder picked A, 25 Nov) + gift stops when typing starts ──
change("pop-ups: Dynamic Island position",
  "if(t){ const pr=phone.getBoundingClientRect(); const scr=[...phone.children].filter(e=>e.classList&&e.classList.contains('screen')).pop(); const sheet=",
  "/* [app] (founder's pick A, 25 Nov) pop-up messages always come out of the Dynamic Island at the top (or sit under the clock on iPhones\n     without one); banners, the offline bar and the call bar keep their place above them. The old placement below is no longer used. */\n  if(t){ const isl=appSafeTop()>=54, free=!off&&!nbs.length&&!phone.classList.contains('hascall'); t.classList.remove('tbot'); t.style.bottom=''; t.classList.toggle('isl',isl&&free); t.style.top=(isl&&free?11:y)+'px'; }\n  if(false){ const pr=phone.getBoundingClientRect(); const scr=[...phone.children].filter(e=>e.classList&&e.classList.contains('screen')).pop(); const sheet=");
change("pop-ups: shrink back into the island when they go",
  "function toast(t,ms){ UI.toast=t; render(); clearTimeout(toast.h); toast.h=setTimeout(()=>{UI.toast='';render();},ms||2000); }",
  "function toast(t,ms){ UI.toast=t; render(); clearTimeout(toast.h); toast.h=setTimeout(()=>{ const el=phone.querySelector(':scope > .toast'); if(el&&!matchMedia('(prefers-reduced-motion: reduce)').matches){ el.classList.add('tout'); toast.h=setTimeout(()=>{ UI.toast=''; render(); },230); } else { UI.toast=''; render(); } },ms||2000); }");
change("gift animation stops when you start typing",
  "phone.classList.remove('kbopen','kbb'); phone.classList.add('kbstill'); UI.kbBlind=false;",
  "if(!phone.classList.contains('kbstill')) phone.querySelectorAll(':scope > .giftfx').forEach(x=>x.remove());\n    phone.classList.remove('kbopen','kbb'); phone.classList.add('kbstill'); UI.kbBlind=false;");


// ── Offline and weak-connection notices in the same Dynamic Island style (founder, 25 Nov) ──
change("offline notice: Dynamic Island too",
  "if(off){ off.style.top=y+'px'; y+=off.offsetHeight+8; }",
  "phone.classList.toggle('hasisl',appSafeTop()>=54);\n  if(off){ const oi=appSafeTop()>=54&&!phone.classList.contains('hascall'); off.classList.toggle('isl',oi); off.style.top=(oi?11:y)+'px'; y=(oi?11:y)+off.offsetHeight+8; }");


// ── Talk room typing: the bar and messages slide with the keyboard (smooth); keyboard colour behind it (founder, 25 Nov) ──
change("typing in a talk room: the room takes its size at once, the bar slides (opening)",
  "const h=Math.max(220,Math.round(ln.V-top)); if(b.style.height!==h+'px'){ b.style.height=h+'px'; b.style.maxHeight=h+'px'; }",
  "const h=Math.max(220,Math.round(ln.V-top)); if(b.style.height!==h+'px'){\n        /* [app] (founder, 25 Nov: smoother) the room takes its new size at once and only the bar and the messages slide, on the phone's graphics chip\n           (animating the room's height redrew the whole room on every frame, which felt laggy) */\n        const fb0=b.querySelector(':scope > form.tbar'); b._flip={y0:b._yA!=null?b._yA:(fb0?fb0.getBoundingClientRect().top:0)}; b._yA=null; b.style.transition=''; b.style.height=h+'px'; b.style.maxHeight=h+'px'; }");
change("typing in a talk room: the bar slides back (closing)",
  "phone.querySelectorAll('.troom.rtype').forEach(b=>{ b.classList.remove('rtype','rtype2','rtype3','rtype4','rtype5','rtype6'); b.style.height=''; b.style.maxHeight='';",
  "phone.querySelectorAll('.troom.rtype').forEach(b=>{ const fb0=b.querySelector(':scope > form.tbar'), y0=fb0?fb0.getBoundingClientRect().top:0;\n      b.classList.remove('rtype','rtype2','rtype3','rtype4','rtype5','rtype6'); b.style.transition=''; b.style.height=''; b.style.maxHeight=''; b._flip=null;\n      /* the bar and the messages slide back down with the keyboard (graphics chip only, no redraw of the room per frame) */\n      if(fb0&&!matchMedia('(prefers-reduced-motion: reduce)').matches){ const d=y0-fb0.getBoundingClientRect().top; if(Math.abs(d)>4) [fb0,b.querySelector('#roomscroll'),b.querySelector(':scope > .tdock')].filter(Boolean).forEach(e=>e.animate([{transform:'translateY('+d+'px)'},{transform:'none'}],{duration:300,easing:'cubic-bezier(.2,.85,.25,1)'})); }");


// ── Real activity numbers on Me (founder, 25 Nov: "corrections given" never went up) ──
change("Me: real activity numbers (log + this week + streak)",
  "function vProfile(){",
  "/* [app] (founder, 25 Nov) REAL activity numbers on Me. Every correction you send and every minute you spend in a call, a talk room or a live\n   is logged per day (and per language for minutes) in S.act; Me → This week, Today, the streak, the day dots and the time under each\n   language on the Language card are worked out from it (they used to be fixed numbers). In the real app the server keeps this log. */\nconst actKey=d=>d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();\nfunction actDay(d){ const A=S.act||(S.act={v:1,days:{}}), k=actKey(d||new Date()); return A.days[k]||(A.days[k]={m:0,f:0,l:{}}); }\nfunction practiceAdd(min,lang,fix){ const D=actDay(); if(min){ D.m+=min; if(lang) D.l[lang]=(D.l[lang]||0)+min; } if(fix) D.f+=fix; save&&save(); }\nfunction actSeed(){ /* the demo account: 27 days of practice so it looks lived in; new accounts start empty */\n  const A={v:1,days:{}}, now=new Date(); for(let i=26;i>=0;i--){ const d=new Date(now); d.setDate(now.getDate()-i); const r=(d.getDate()*37+d.getMonth()*11)%23, m=i===0?12:14+r, fr=Math.round(m*.64);\n    A.days[actKey(d)]={m,f:i===0?0:i<7?(r%3)+1:(r%2),l:{French:fr,Spanish:m-fr}}; } return A; }\nfunction actSync(){ if(!S.act) S.act=S.noActSeed?{v:1,days:{}}:actSeed(); const A=S.act.days, now=new Date(), t0=new Date(now.getFullYear(),now.getMonth(),now.getDate());\n  const mon=new Date(t0); mon.setDate(t0.getDate()-((t0.getDay()+6)%7)); let mins=0, fixes=0; const days=[], lm={};\n  for(let i=0;i<7;i++){ const d=new Date(mon); d.setDate(mon.getDate()+i); const D=A[actKey(d)]; const past=d<=t0; days.push(past&&D&&(D.m>=1||D.f>0)?1:0); if(D&&past){ mins+=D.m; fixes+=D.f; Object.entries(D.l||{}).forEach(([l,v])=>lm[l]=(lm[l]||0)+v); } }\n  S.week={mins:Math.floor(mins),fixes,days}; const T=A[actKey(t0)]; S.today=Math.floor(T?T.m:0);\n  let st=0; const d=new Date(t0); const act=x=>{ const D=A[actKey(x)]; return D&&(D.m>=1||D.f>0); }; if(!act(d)) d.setDate(d.getDate()-1); while(act(d)&&st<4000){ st++; d.setDate(d.getDate()-1); } S.streak=st;\n  S.me.mins={}; Object.entries(lm).forEach(([l,v])=>S.me.mins[l]=Math.floor(v));\n  Object.keys(A).forEach(k=>{ const [y,mo,da]=k.split('-').map(Number); if((t0-new Date(y,mo-1,da))/864e5>60) delete A[k]; }); }\n/* time in a call, a talk room or a live counts every 15 s while the app is open (the language is the room's; calls count for the language you learn) */\nsetInterval(()=>{ try{ if(document.hidden||!S.onboarded||UI.ob||UI.auth) return; let lang=null; if(onCall()) lang=S.me.learning; else if(UI.room&&!UI.room.paused) lang=roomLangOf(RXo())||S.me.learning; if(lang) practiceAdd(.25,lang,0); }catch(e){} },15000);\nfunction vProfile(){ actSync();");
change("corrections count (chat)",
  "c.msgs.push({f:'fix',wrong:m.t,right,note:document.getElementById('corr-n').value.trim()||'Corrected by '+S.me.name,by:'me'});",
  "c.msgs.push({f:'fix',wrong:m.t,right,note:document.getElementById('corr-n').value.trim()||'Corrected by '+S.me.name,by:'me'}); practiceAdd(0,null,1);");
change("corrections count (Flick comments)",
  "(S.extraComments[v]=S.extraComments[v]||[]).unshift(['me',m.text,t]); UI.ctab='fixes';",
  "(S.extraComments[v]=S.extraComments[v]||[]).unshift(['me',m.text,t]); practiceAdd(0,null,1); UI.ctab='fixes';");
change("new accounts start with an empty activity log",
  "S.me.mins={}; S.me.photo=''; S.me.city=''; S.me.name='';",
  "S.me.mins={}; S.act={v:1,days:{}}; S.me.photo=''; S.me.city=''; S.me.name='';");


// ── Chats audit fixes (25 Nov): correction sheet keyboard, block, mute, hide Flicks, polls, calls, pin, long press ──
change("correction sheet rides above the keyboard (no black screen)",
  "const f=el.closest('form.tbar,form.lbar,.cwrap,.sheet form[data-f=comment]'); if(!f) return null;",
  "const f=el.closest('form.tbar,form.lbar,.cwrap,.sheet form[data-f=comment],.sheet form[data-f=correct]'); if(!f) return null;");
change("correction sheet rides above the keyboard (kind)",
  "f.matches('form[data-f=comment]')?'sheet'",
  "f.matches('form[data-f=comment],form[data-f=correct]')?'sheet'");
change("correction sheet: small phones scroll to the box you type in",
  "if(s0.offsetHeight>room){ s0.style.maxHeight=room+'px'; s0.scrollTop=s0.scrollHeight; }",
  "if(s0.offsetHeight>room){ s0.style.maxHeight=room+'px'; if(c.f.matches('[data-f=correct]')){ const er=c.el.getBoundingClientRect(), sr2=s0.getBoundingClientRect(); s0.scrollTop+=er.top-sr2.top-76; } else s0.scrollTop=s0.scrollHeight; }");
change("correction: time + no English default note + confirmation",
  "c.msgs.push({f:'fix',wrong:m.t,right,note:document.getElementById('corr-n').value.trim()||'Corrected by '+S.me.name,by:'me'}); practiceAdd(0,null,1); UI.sheet=null; UI.scrollChat=true; render();",
  "c.msgs.push({f:'fix',wrong:m.t,right,note:document.getElementById('corr-n').value.trim(),by:'me',at:Date.now()}); practiceAdd(0,null,1); UI.sheet=null; UI.scrollChat=true; render(); toast('Correction sent');");
change("block: leave every screen of that person",
  "UI.sheet=null; const c0=cur(); if(c0&&(c0.id===v)) S.stack.pop(); render(); toast(P[v].name+' is blocked. They can’t see you or message you.'); break; }",
  "UI.sheet=null; while(cur()&&cur().id===v) S.stack.pop(); if(UI.call&&UI.call.id===v) act0('endcall'); render(); toast(P[v].name+' is blocked. They can’t see you or message you.'); break; }");
change("unblock: the chat comes back to the list",
  "case 'unblock': S.blocked=S.blocked.filter(x=>x!==v); render();",
  "case 'unblock': S.blocked=S.blocked.filter(x=>x!==v); if(S.chats[v]&&S.chats[v].msgs.length&&!S.order.includes(v)) S.order.unshift(v); render();");
change("blocked: no messages",
  "if(f.dataset.f==='send'){ const inp=document.getElementById('msg-'+v), t=inp.value.trim(); if(!t) return;",
  "if(f.dataset.f==='send'){ const inp=document.getElementById('msg-'+v), t=inp.value.trim(); if(!t) return; if(isBlocked(v)){ toast('You blocked this person · Unblock them to send messages'); return; }");
change("blocked: no replies",
  "function reply(id){\n",
  "function reply(id){ if(isBlocked(id)) return;\n");
change("blocked: no calls",
  "case 'call': { const [id,type]=v.split(':'); if(!P[id]) break;",
  "case 'call': { const [id,type]=v.split(':'); if(!P[id]) break; if(isBlocked(id)){ toast('You blocked this person · Unblock them to call'); break; } if(S.cset&&S.cset[id]&&S.cset[id].calls===false){ toast('Calls are off for this chat · Turn them on in Chat settings'); break; }");
change("blocked: no gifts",
  "case 'gift-open': if(String(v).startsWith('@')){",
  "case 'gift-open': if(P[v]&&isBlocked(v)){ toast('You blocked this person · Unblock them to send gifts'); break; } if(String(v).startsWith('@')){");
change("mute (swipe) = mute (chat settings)",
  "case 'chat-mute': S.cmute=S.cmute||{}; S.cmute[v]=!S.cmute[v];",
  "case 'chat-mute': S.cmute=S.cmute||{}; S.cmute[v]=!S.cmute[v]; S.muted[v]=S.cmute[v];");
change("mute (chat settings) = mute (swipe)",
  "if(k==='notif'){ S.muted[id]=!S.muted[id]; }",
  "if(k==='notif'){ S.muted[id]=!S.muted[id]; S.cmute=S.cmute||{}; S.cmute[id]=S.muted[id]; }");
change("muted chats: no message banners",
  "if(who&&isMutedU(who)) return false;",
  "if(who&&isMutedU(who)) return false; if(kind==='msg'&&who&&((S.cmute||{})[who]||(S.muted||{})[who])){ try{ actLog(kind,html,go,who,o); }catch(e){} return false; }");
change("chat settings: Hide their Flicks works",
  "const all=[...S.myMoments.filter(m=>!m.old),...MOMENTS0].filter(m=>!hid('flick',m.id)&&!isBlocked(m.by)&&!isMutedU(m.by));",
  "const all=[...S.myMoments.filter(m=>!m.old),...MOMENTS0].filter(m=>!hid('flick',m.id)&&!isBlocked(m.by)&&!isMutedU(m.by)&&!((S.cset||{})[m.by]||{}).hideTheirs);");
change("poll answers are full height",
  "class=\"pin inputbar\" maxlength=\"60\" placeholder=\"${TX('Answer '+(k+1))}\" style=\"height:46px;",
  "class=\"pin inputbar\" maxlength=\"60\" placeholder=\"${TX('Answer '+(k+1))}\" style=\"flex:none;height:46px;");
change("call end: a line in the chat; Duo day goes up once a day",
  "const who=UI.call.id; UI.call=null; if(S.duo[who]) S.duo[who]++;",
  "const who=UI.call.id, sec0=UI.call.sec||0, ty0=UI.call.type; UI.call=null; { const dk=new Date().toDateString(); S.duoDay=S.duoDay||{}; if(S.duo[who]&&S.duoDay[who]!==dk&&sec0>=60){ S.duo[who]++; S.duoDay[who]=dk; } }\n      if(v!=='drop'&&sec0>0){ const c=S.chats[who]||(S.chats[who]={msgs:[],unread:0}); c.msgs.push({f:'tip',t:(ty0==='video'?'📹 Video call · ':'📞 Voice call · ')+Math.floor(sec0/60)+':'+String(sec0%60).padStart(2,'0'),at:Date.now()}); }");
change("pinned chats come first",
  "+gids.map(groupRow).join('')+[...S.pinned.filter(x=>S.order.includes(x)),...S.order.filter(x=>!S.pinned.includes(x))].filter(x=>!tIds.includes(x)).map(chatRow).join('');",
  "+S.pinned.filter(x=>S.order.includes(x)&&!tIds.includes(x)).map(chatRow).join('')+gids.map(groupRow).join('')+S.order.filter(x=>!S.pinned.includes(x)&&!tIds.includes(x)).map(chatRow).join('');");
change("pinned chats show the pin",
  "<span class=\"n\">${p.teacher?`<span class=\"tpin\" aria-label=\"Pinned\">${ic('pin')}</span>`:''}",
  "<span class=\"n\">${p.teacher||(S.pinned||[]).includes(id)?`<span class=\"tpin\" aria-label=\"Pinned\">${ic('pin')}</span>`:''}");
change("press-and-hold menu stays open when the finger lifts",
  "if(a==='close-veil'){ if(e.target===el){ UI.sheet=null; render(); } return; }",
  "if(a==='close-veil'){ if(UI.lpFired&&e.isTrusted){ UI.lpFired=false; return; } if(e.target===el){ UI.sheet=null; render(); } return; }");
change("correction card: no empty note line",
  "<span class=\"muted\" style=\"font-size:12.5px\">${esc(m.note)}</span></div>`;",
  "${m.note?`<span class=\"muted\" style=\"font-size:12.5px\">${esc(m.note)}</span>`:\"\"}</div>`;");
change("chat fixes: texts in 8 languages",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\n",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\nCorrection sent|Correction envoyée|Corrección enviada|Correção enviada|Korrektur gesendet|Correzione inviata|添削を送りました|تم إرسال التصحيح\nYou blocked this person · Unblock them to send messages|Tu as bloqué cette personne · Débloque-la pour envoyer des messages|Bloqueaste a esta persona · Desbloquéala para enviar mensajes|Você bloqueou esta pessoa · Desbloqueie para enviar mensagens|Du hast diese Person blockiert · Hebe die Blockierung auf, um Nachrichten zu senden|Hai bloccato questa persona · Sbloccala per inviare messaggi|この人をブロック中です · メッセージを送るにはブロックを解除してください|لقد حظرت هذا الشخص · ألغِ الحظر لإرسال الرسائل\nYou blocked this person · Unblock them to call|Tu as bloqué cette personne · Débloque-la pour l’appeler|Bloqueaste a esta persona · Desbloquéala para llamar|Você bloqueou esta pessoa · Desbloqueie para ligar|Du hast diese Person blockiert · Hebe die Blockierung auf, um anzurufen|Hai bloccato questa persona · Sbloccala per chiamare|この人をブロック中です · 通話するにはブロックを解除してください|لقد حظرت هذا الشخص · ألغِ الحظر للاتصال\nYou blocked this person · Unblock them to send gifts|Tu as bloqué cette personne · Débloque-la pour envoyer des cadeaux|Bloqueaste a esta persona · Desbloquéala para enviar regalos|Você bloqueou esta pessoa · Desbloqueie para enviar presentes|Du hast diese Person blockiert · Hebe die Blockierung auf, um Geschenke zu senden|Hai bloccato questa persona · Sbloccala per inviare regali|この人をブロック中です · ギフトを送るにはブロックを解除してください|لقد حظرت هذا الشخص · ألغِ الحظر لإرسال الهدايا\nCalls are off for this chat · Turn them on in Chat settings|Les appels sont désactivés pour cette discussion · Active-les dans les réglages de la discussion|Las llamadas están desactivadas en este chat · Actívalas en los ajustes del chat|As chamadas estão desligadas nesta conversa · Ative nas configurações da conversa|Anrufe sind für diesen Chat aus · Schalte sie in den Chat-Einstellungen ein|Le chiamate sono disattivate per questa chat · Attivale nelle impostazioni della chat|このチャットでは通話がオフです · チャット設定でオンにしてください|المكالمات متوقفة في هذه المحادثة · فعّلها من إعدادات المحادثة\n");
change("call lines in the chat: translated (rules)",
  "[/^10 min left in this (room|live)$/,'w10a']",
  "[/^📞 Voice call · (\\d+:\\d\\d)$/,'callLineA'],[/^📹 Video call · (\\d+:\\d\\d)$/,'callLineV'],[/^10 min left in this (room|live)$/,'w10a']");
change("call lines in the chat: translated (texts)",
  "w10a:{fr:'Plus que 10 min dans ce salon'",
  "callLineA:{fr:'📞 Appel vocal · $1',es:'📞 Llamada de voz · $1',pt:'📞 Chamada de voz · $1',de:'📞 Sprachanruf · $1',it:'📞 Chiamata vocale · $1',ja:'📞 音声通話 · $1',ar:'📞 مكالمة صوتية · $1'},callLineV:{fr:'📹 Appel vidéo · $1',es:'📹 Videollamada · $1',pt:'📹 Chamada de vídeo · $1',de:'📹 Videoanruf · $1',it:'📹 Videochiamata · $1',ja:'📹 ビデオ通話 · $1',ar:'📹 مكالمة فيديو · $1'},w10a:{fr:'Plus que 10 min dans ce salon'");


// ── Sign-up / Connect / profile audit fixes (25 Nov) ──
change("only finished sign-ups count as accounts",
  "return Object.values(o).filter(a=>a&&a.me&&a.me.handle&&a.lastAuth); }",
  "return Object.values(o).filter(a=>a&&a.me&&a.me.handle&&a.lastAuth&&(a.acct==='demo'||!a.signupRec||a.signupRec.status==='finished')); }");
change("log in with no account on this phone → create one",
  "case 'auth-approve': if(!UI.auth) break; UI.auth.approved=true; authDone();",
  "case 'auth-approve': if(!UI.auth) break; if(UI.auth.mode==='signin'&&!UI.auth.picked){ UI.auth.mode='create'; UI.auth.step=null; authDone(); setTimeout(()=>toast('No account with this log-in yet · Let’s create yours'),300); break; } UI.auth.approved=true; authDone();");
change("new account: nothing left over from the previous one",
  "UI.auth=null; UI.ob=true; UI.obStep=0;",
  "UI.auth=null; UI.ob=true; UI.obStep=0; UI.promise=false; UI.natTouched=false; UI.obAddL=false; UI.bdOpen=false; UI.gq=''; UI.gsTab=null;");
change("log out: clear the search",
  "case 'logout': S.onboarded=false; S.stack=[]; UI.ob=false;",
  "case 'logout': S.onboarded=false; S.stack=[]; UI.ob=false; UI.gq=''; UI.gsTab=null;");
change("new accounts: no demo message requests (chats)",
  "const reqList=REQS.filter(([id])=>!S.reqDone[id]);",
  "const reqList=S.noActSeed?[]:REQS.filter(([id])=>!S.reqDone[id]);");
change("usernames: reserved names, 20 max, not taken by another account on this phone",
  "if(TAKEN.includes(u)) return {ok:false,taken:true,msg:'@'+u+' is taken. Try one of these:'}; return {ok:true,msg:'✓ @'+u+' is available'}; }",
  "if(u.length>20) return {ok:false,msg:'20 characters max'}; if(TAKEN.includes(u)||/^(admin|administrator|moderator|mod|staff|team|help|support|root|system|security|official|talk_?amigo.*|.*talk_?amigo|teacher)$/.test(u)||(()=>{ try{ return Object.values(acctsLoad()).some(a=>a&&a.me&&a.me.handle===u&&a.acct!==S.acct); }catch(e){ return false; } })()) return {ok:false,taken:true,msg:'@'+u+' is taken. Try one of these:'}; return {ok:true,msg:'✓ @'+u+' is available'}; }");
change("username can be changed once every 30 days",
  "if(u!==S.me.handle){ if(!userCheck(u).ok){ toast('That username isn’t available'); return; } S.me.handle=u; }",
  "if(u!==S.me.handle){ if(!userCheck(u).ok){ toast('That username isn’t available'); return; } if(S.unameAt&&Date.now()-S.unameAt<30*864e5){ toast('You can change your username once every 30 days'); return; } S.me.handle=u; S.unameAt=Date.now(); }");
change("search: blocked people’s Flicks are hidden",
  "const flicks=allFlicks().filter(m=>!hid('flick',m.id)&&(",
  "const flicks=allFlicks().filter(m=>!hid('flick',m.id)&&!isBlocked(m.by)&&(");
change("search: blocked people’s rooms are hidden",
  "...planAll().map(r=>['lesson',r])].filter(([k,r])=>has(r.title)",
  "...planAll().map(r=>['lesson',r])].filter(([k,r])=>!isBlocked(r.host)&&(has(r.title)");
change("search: rooms filter bracket",
  "||(P[r.host]&&has(P[r.host].name)));\n  const langs=",
  "||(P[r.host]&&has(P[r.host].name))));\n  const langs=");
change("block: unfollow both ways and leave close friends",
  "case 'block': { S.blocked=[...new Set([...(S.blocked||[]),v])]; S.order=S.order.filter(x=>x!==v);",
  "case 'block': { S.blocked=[...new Set([...(S.blocked||[]),v])]; S.order=S.order.filter(x=>x!==v); if(S.follows&&S.follows[v]){ delete S.follows[v]; } S.close=(S.close||[]).filter(x=>x!==v); if(Array.isArray(S.followsMe)) S.followsMe=S.followsMe.filter(x=>x!==v); else if(S.followsMe&&typeof S.followsMe==='object') delete S.followsMe[v];");
change("follow lists: real followers only, never blocked people",
  "list=(k==='followers'?(S.noActSeed?Object.keys(P).filter(followsMe):Object.keys(P)):Object.keys(P).filter(id=>S.follows[id])).filter(id=>P[id].name.toLowerCase().includes(q));",
  "list=(k==='followers'?Object.keys(P).filter(followsMe):Object.keys(P).filter(id=>S.follows[id])).filter(id=>!isBlocked(id)&&P[id].name.toLowerCase().includes(q));");
change("following list: no \"+ more\" under an empty list",
  "${k==='following'&&!q&&(S.followBase==null?86:S.followBase)>0?",
  "${k==='following'&&!q&&list.length&&(S.followBase==null?86:S.followBase)>0?");
change("Duo: an invite, accepted after a moment (not started at once)",
  "case 'duo': if(!S.duo[v]){ S.duo[v]=1; render(); toast('Duo invite sent to '+P[v].name); } break;",
  "case 'duo': if(!S.duo[v]&&!(S.duoInv||{})[v]){ S.duoInv=S.duoInv||{}; S.duoInv[v]=Date.now(); render(); toast('Duo invite sent to '+P[v].name); setTimeout(()=>{ if(!S.duoInv||!S.duoInv[v]||isBlocked(v)) return; delete S.duoInv[v]; S.duo[v]=1; const c=S.chats[v]||(S.chats[v]={msgs:[],unread:0}); c.msgs.push({f:'tip',t:'🤝 '+P[v].name+' accepted your Duo invite · Day 1',at:Date.now()}); if(!S.order.includes(v)) S.order.unshift(v); render(); notify('msg','<b>'+P[v].name+'</b> accepted your Duo invite 🤝','chat:'+v,v); },6000); } else if((S.duoInv||{})[v]) toast('Invite already sent · '+P[v].name+' will answer soon'); break;");
change("wave: real time, chat goes to the top",
  "c.msgs.push({f:'me',t:'👋'}); if(!S.order.includes(v)) S.order.unshift(v);",
  "c.msgs.push({f:'me',t:'👋',at:Date.now(),st:1}); S.order=[v,...S.order.filter(x=>x!==v)];");
change("In a room now: 1 friend / N friends",
  "${L.length?`<span style=\"color:var(--tint-text)\">${L.length} friends</span>`:''}",
  "${L.length?`<span style=\"color:var(--tint-text)\">${L.length===1?TX('1 friend'):L.length+' friends'}</span>`:''}");
change("tour: Coins card finds the coins in every language",
  "{sel:'[aria-label=Coins]',t:'Coins'",
  "{sel:'.coinbal:not([data-a=go-dia])',t:'Coins'");
change("French: no guessed gender (welcome)",
  "Just looking? Try the demo|Juste curieux ? Essaie la démo|",
  "Just looking? Try the demo|Envie de jeter un œil ? Essaie la démo|");
change("French: no guessed gender (promise)",
  "|sois gentil et patient, reste respectueux, sois toi-même.|",
  "|fais preuve de gentillesse et de patience, garde le respect, sois toi-même.|");
change("sign-up/profile fixes: texts in 8 languages",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\n",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\nNo account with this log-in yet · Let’s create yours|Pas encore de compte avec cette connexion · Créons le tien|Aún no hay cuenta con este inicio de sesión · Vamos a crear la tuya|Ainda não há conta com este login · Vamos criar a sua|Noch kein Konto mit dieser Anmeldung · Lass uns deins erstellen|Nessun account con questo accesso · Creiamo il tuo|このログイン方法のアカウントはまだありません · 作成しましょう|لا يوجد حساب بهذا الدخول بعد · لننشئ حسابك\n20 characters max|20 caractères max|20 caracteres como máximo|No máximo 20 caracteres|Höchstens 20 Zeichen|Massimo 20 caratteri|20文字まで|20 حرفًا كحد أقصى\nYou can change your username once every 30 days|Tu peux changer ton nom d’utilisateur une fois tous les 30 jours|Puedes cambiar tu nombre de usuario una vez cada 30 días|Você pode mudar seu nome de usuário uma vez a cada 30 dias|Du kannst deinen Benutzernamen alle 30 Tage einmal ändern|Puoi cambiare il nome utente una volta ogni 30 giorni|ユーザー名の変更は30日に1回までです|يمكنك تغيير اسم المستخدم مرة كل 30 يومًا\n1 friend|1 ami·e|1 amigo|1 amigo|1 Freund|1 amico|友だち1人|صديق واحد\nAt least 3 characters|Au moins 3 caractères|Al menos 3 caracteres|Pelo menos 3 caracteres|Mindestens 3 Zeichen|Almeno 3 caratteri|3文字以上|3 أحرف على الأقل\nOnly lowercase letters, numbers, _ and .|Seulement des minuscules, des chiffres, _ et .|Solo minúsculas, números, _ y .|Só letras minúsculas, números, _ e .|Nur Kleinbuchstaben, Zahlen, _ und .|Solo lettere minuscole, numeri, _ e .|小文字・数字・_ と . のみ|أحرف إنجليزية صغيرة وأرقام و _ و . فقط\nCan’t start or end with _ or .|Ne peut pas commencer ni finir par _ ou .|No puede empezar ni terminar con _ o .|Não pode começar nem terminar com _ ou .|Darf nicht mit _ oder . beginnen oder enden|Non può iniziare o finire con _ o .|_ や . で始めたり終えたりできません|لا يبدأ ولا ينتهي بـ _ أو .\n");
change("Duo accepted line + invite already sent: translated (rules)",
  "[/^10 min left in this (room|live)$/,'w10a']",
  "[/^🤝 (.+) accepted your Duo invite · Day 1$/,'duoAcc'],[/^Invite already sent · (.+) will answer soon$/,'duoWait'],[/^(.+) level set to (A1|A2|B1|B2|C1|C2)$/,'lvlSet'],[/^10 min left in this (room|live)$/,'w10a']");
change("Duo accepted line + invite already sent: translated (texts)",
  "w10a:{fr:'Plus que 10 min dans ce salon'",
  "duoAcc:{fr:'🤝 $1 a accepté ton invitation Duo · Jour 1',es:'🤝 $1 aceptó tu invitación Duo · Día 1',pt:'🤝 $1 aceitou seu convite Duo · Dia 1',de:'🤝 $1 hat deine Duo-Einladung angenommen · Tag 1',it:'🤝 $1 ha accettato il tuo invito Duo · Giorno 1',ja:'🤝 $1さんがDuoの招待を承認しました · 1日目',ar:'🤝 قَبِل $1 دعوة الثنائي · اليوم 1'},duoWait:{fr:'Invitation déjà envoyée · $1 va bientôt répondre',es:'Invitación ya enviada · $1 responderá pronto',pt:'Convite já enviado · $1 vai responder em breve',de:'Einladung schon gesendet · $1 antwortet bald',it:'Invito già inviato · $1 risponderà presto',ja:'招待は送信済みです · $1さんからまもなく返事があります',ar:'تم إرسال الدعوة بالفعل · سيرد $1 قريبًا'},lvlSet:{fr:'Niveau en $1 : $2',es:'Nivel de $1: $2',pt:'Nível de $1: $2',de:'$1-Niveau: $2',it:'Livello di $1: $2',ja:'$1のレベル：$2',ar:'مستوى $1: $2'},w10a:{fr:'Plus que 10 min dans ce salon'");


// ── Privacy settings applied + muted people (25 Nov audit) ──
change("Who can send me gifts: People I follow is applied",
  "function giftIn(from,gid,where,away){ const g=GIFTS.find(x=>x.id===gid); if(!g||!P[from]||isBlocked(from)) return;",
  "function giftIn(from,gid,where,away){ const g=GIFTS.find(x=>x.id===gid); if(!g||!P[from]||isBlocked(from)) return; if(S.prefs.whoGift==='follow'&&!(S.follows||{})[from]) return;");
change("Who can message me: message requests respect it",
  "const reqList=S.noActSeed?[]:REQS.filter(([id])=>!S.reqDone[id]);",
  "const reqList=S.noActSeed||S.prefs.whoMsg==='none'?[]:REQS.filter(([id])=>!S.reqDone[id]&&!isBlocked(id)&&(S.prefs.whoMsg!=='follow'||(S.follows||{})[id]));");
change("In a room now: muted people are left out",
  "let circle=new Set([...Object.keys(S.follows).filter(k=>S.follows[k]),...Object.keys(S.chats)].filter(k=>!isBlocked(k)));",
  "let circle=new Set([...Object.keys(S.follows).filter(k=>S.follows[k]),...Object.keys(S.chats)].filter(k=>!isBlocked(k)&&!isMutedU(k)));");


// ── Money fixes (25 Nov audit): renewal date, cash-out rules, Infinity while on Plus, frame confirm ──
change("plans: real renewal date (helper)",
  "function vProfile(){ actSync();",
  "/* [app] the next renewal date of Plus, from the day it was bought (it was always \"30 Nov 2026\") */\nfunction renewOn(){ const per=S.planPer||'month', d=new Date(S.planAt||Date.now()), now=Date.now(); let g=0; const step=x=>{ if(per==='year') x.setFullYear(x.getFullYear()+1); else if(per==='week') x.setDate(x.getDate()+7); else x.setMonth(x.getMonth()+1); }; step(d); while(d.getTime()<=now&&g++<600) step(d); return dayFmt(d,{day:'numeric',month:'short',year:'numeric'}); }\nfunction vProfile(){ actSync();");
change("plans: remember when it was bought; Infinity while on Plus → reminder to cancel Plus",
  "S.owned=v; S.planPer=UI.plan; S.subCancelled=false; S.plan=v; S.vip=true;",
  "const wasPlus=S.plan==='plus'&&!S.subCancelled&&v==='infinity'; S.owned=v; if(v==='plus'){ S.planPer=UI.plan; S.planAt=Date.now(); } S.subCancelled=false; S.plan=v; S.vip=true; if(wasPlus) setTimeout(()=>toast('Infinity is yours · Cancel your Plus subscription in your Apple ID settings so you’re not charged again',7000),2300);");
change("manage subscription: real dates",
  "${S.subCancelled?'Expires 30 Nov 2026':'Renews 30 Nov 2026 · '+(S.planPer==='year'",
  "${S.subCancelled?TX('Expires')+' '+renewOn():TX('Renews')+' '+renewOn()+' · '+(S.planPer==='year'");
change("cancel / renew messages: real dates",
  "case 'subcancel': S.subCancelled=true; UI.sheet=null; render(); toast('Cancelled. You keep Plus until 30 Nov 2026.'); break;\n    case 'resub': S.subCancelled=false; UI.sheet=null; render(); toast('Plus will renew on 30 Nov 2026'); break;",
  "case 'subcancel': S.subCancelled=true; UI.sheet=null; render(); toast('Cancelled. You keep Plus until '+renewOn()+'.'); break;\n    case 'resub': S.subCancelled=false; UI.sheet=null; render(); toast('Plus will renew on '+renewOn()); break;");
change("cash-out: only Diamonds past the hold, 2 a month",
  "case 'cash-ok': { const tr=TIERS.find(x=>x[0]===+v); if(S.diamonds<tr[0]) return;",
  "case 'cash-ok': { const tr=TIERS.find(x=>x[0]===+v); pendSync(); const avail=Math.max(0,(S.diamonds||0)-(S.pending||0)); if(avail<tr[0]){ toast('Only Diamonds past the 14-day hold can be cashed out · '+n0(avail)+' available',5000); return; } const mk=new Date().getFullYear()+'-'+new Date().getMonth(); S.cashouts=(S.cashouts||[]).filter(x=>x.startsWith(mk)); if(S.cashouts.length>=2){ toast('2 cash-outs a month max · Next one from the 1st of next month',5000); return; } if(S.diamonds<tr[0]) return;");
change("cash-out: count it for the month",
  "S.diamonds-=tr[0]; hist('d','Cash-out '+tierCash(TIERS.indexOf(tr))+' (demo)',-tr[0]);",
  "S.diamonds-=tr[0]; { const mk=new Date().getFullYear()+'-'+new Date().getMonth(); (S.cashouts=S.cashouts||[]).push(mk+'-'+Date.now()); } hist('d','Cash-out '+tierCash(TIERS.indexOf(tr))+' (demo)',-tr[0]);");
change("Diamonds → coins: only Diamonds past the hold",
  "case 'convert': if(S.diamonds<100){ toast('You need 100 Diamonds'); return; }",
  "case 'convert': pendSync(); if(Math.max(0,(S.diamonds||0)-(S.pending||0))<100){ toast('You need 100 Diamonds past the 14-day hold'); return; }");
change("frames: confirm before spending coins",
  "if(S.coins<F[2]){ toast('Not enough coins'); return; } S.coins-=F[2];",
  "if(S.coins<F[2]){ toast('Not enough coins'); return; } if(UI.frameOK!==v){ UI.frameOK=v; toast('Tap again to buy the '+F[1]+' frame · '+n0(F[2])+' coins',3500); clearTimeout(UI.frameT); UI.frameT=setTimeout(()=>{ UI.frameOK=null; },3500); break; } UI.frameOK=null; S.coins-=F[2];");
change("money fixes: texts in 8 languages",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\n",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\nRenews|Renouvellement le|Se renueva el|Renova em|Verlängert sich am|Si rinnova il|更新日|يتجدد في\nExpires|Expire le|Vence el|Expira em|Läuft ab am|Scade il|期限|ينتهي في\nYou need 100 Diamonds past the 14-day hold|Il te faut 100 Diamants passés le délai de 14 jours|Necesitas 100 Diamantes que hayan pasado la espera de 14 días|Você precisa de 100 Diamantes após a espera de 14 dias|Du brauchst 100 Diamanten nach der 14-tägigen Wartezeit|Ti servono 100 Diamanti oltre l’attesa di 14 giorni|14日間の保留期間を過ぎたダイヤが100個必要です|تحتاج إلى 100 ماسة تجاوزت فترة الانتظار البالغة 14 يومًا\n2 cash-outs a month max · Next one from the 1st of next month|2 retraits par mois max · Le prochain à partir du 1er du mois prochain|Máximo 2 retiros al mes · El siguiente desde el día 1 del próximo mes|No máximo 2 saques por mês · O próximo a partir do dia 1 do mês que vem|Höchstens 2 Auszahlungen im Monat · Die nächste ab dem 1. des nächsten Monats|Massimo 2 prelievi al mese · Il prossimo dal 1° del mese prossimo|出金は月2回までです · 次回は来月1日から|سحبان كحد أقصى في الشهر · السحب التالي من أول الشهر القادم\nInfinity is yours · Cancel your Plus subscription in your Apple ID settings so you’re not charged again|Infinity est à toi · Annule ton abonnement Plus dans les réglages de ton identifiant Apple pour ne plus être débité|Infinity es tuyo · Cancela tu suscripción Plus en los ajustes de tu ID de Apple para que no te cobren otra vez|O Infinity é seu · Cancele a assinatura Plus nos ajustes do seu ID Apple para não ser cobrado de novo|Infinity gehört dir · Kündige dein Plus-Abo in deinen Apple-ID-Einstellungen, damit du nicht erneut zahlst|Infinity è tuo · Annulla l’abbonamento Plus nelle impostazioni dell’ID Apple per non pagare di nuovo|Infinityを購入しました · 再度請求されないよう、Apple IDの設定でPlusを解約してください|أصبح Infinity لك · ألغِ اشتراك Plus من إعدادات Apple ID حتى لا تُحاسَب مجددًا\n");
change("money fixes: texts with numbers/dates (rules)",
  "[/^10 min left in this (room|live)$/,'w10a']",
  "[/^Cancelled\\. You keep Plus until (.+)\\.$/,'subC'],[/^Plus will renew on (.+)$/,'subR'],[/^Only Diamonds past the 14-day hold can be cashed out · (.+) available$/,'cashHold'],[/^Tap again to buy the (.+) frame · (.+) coins$/,'frameAgain'],[/^10 min left in this (room|live)$/,'w10a']");
change("money fixes: texts with numbers/dates (8 languages)",
  "w10a:{fr:'Plus que 10 min dans ce salon'",
  "subC:{fr:'Annulé. Tu gardes Plus jusqu’au $1.',es:'Cancelado. Mantienes Plus hasta el $1.',pt:'Cancelado. Você mantém o Plus até $1.',de:'Gekündigt. Du behältst Plus bis $1.',it:'Annullato. Tieni Plus fino al $1.',ja:'解約しました。$1までPlusを使えます。',ar:'تم الإلغاء. يبقى Plus لك حتى $1.'},subR:{fr:'Plus sera renouvelé le $1',es:'Plus se renovará el $1',pt:'O Plus será renovado em $1',de:'Plus verlängert sich am $1',it:'Plus si rinnoverà il $1',ja:'Plusは$1に更新されます',ar:'سيتجدد Plus في $1'},cashHold:{fr:'Seuls les Diamants passés le délai de 14 jours peuvent être retirés · $1 disponibles',es:'Solo se pueden retirar los Diamantes que pasaron la espera de 14 días · $1 disponibles',pt:'Só os Diamantes após a espera de 14 dias podem ser sacados · $1 disponíveis',de:'Nur Diamanten nach der 14-tägigen Wartezeit können ausgezahlt werden · $1 verfügbar',it:'Solo i Diamanti oltre l’attesa di 14 giorni si possono prelevare · $1 disponibili',ja:'14日間の保留を過ぎたダイヤのみ出金できます · 利用可能 $1',ar:'لا يمكن سحب إلا الماس الذي تجاوز فترة الانتظار البالغة 14 يومًا · المتاح $1'},frameAgain:{fr:'Touche encore pour acheter le cadre $1 · $2 pièces',es:'Toca otra vez para comprar el marco $1 · $2 monedas',pt:'Toque de novo para comprar a moldura $1 · $2 moedas',de:'Nochmal tippen, um den Rahmen $1 zu kaufen · $2 Münzen',it:'Tocca di nuovo per comprare la cornice $1 · $2 monete',ja:'もう一度タップでフレーム「$1」を購入 · $2コイン',ar:'اضغط مرة أخرى لشراء إطار $1 · $2 عملة'},w10a:{fr:'Plus que 10 min dans ce salon'");


// ── Flicks / Me fixes (25 Nov audit) ──
change("new Flick: language and level you picked (not always your main language)",
  "lang:ED.lang||S.me.learning,lvl:ED.lvl||'Beginner',",
  "lang:ED.lang||S.me.learning,lvl:ED.lvl||({A1:'Beginner',A2:'Beginner',B1:'Intermediate',B2:'Intermediate',C1:'Advanced',C2:'Advanced'})[(S.me.levels||{})[ED.lang||S.me.learning]||S.me.level]||'Beginner',");
change("new Flick caption: the language you wrote in",
  "cap:'Learning '+S.me.learning+' '+S.me.level+' · corrections welcome'",
  "cap:'Learning '+(ED.lang||S.me.learning)+' '+((S.me.levels||{})[ED.lang||S.me.learning]||S.me.level)+' · corrections welcome'");
change("reactions after posting are real (likes and the comment show on the Flick; tapping opens it)",
  "toast('Flick posted'); setTimeout(()=>notify('like','<b>Kenji</b> and 4 others liked your Flick','tab:moments','kenji',{more:['lucia','reem']}),6000); setTimeout(()=>notify('comment','<b>Camille</b> commented: “Trop bien ! 👏”','tab:moments','camille'),10000);",
  "toast('Flick posted'); const nid=(S.myMoments[0]||{}).id; setTimeout(()=>{ const mm=S.myMoments.find(x=>x.id===nid); if(!mm) return; mm.likes=(mm.likes||0)+5; save(); notify('like','<b>Kenji</b> and 4 others liked your Flick','flick:'+nid,'kenji',{more:['lucia','reem']}); },6000); setTimeout(()=>{ const mm=S.myMoments.find(x=>x.id===nid); if(!mm||isBlocked('camille')) return; (S.extraComments[nid]=S.extraComments[nid]||[]).push(['camille','Trop bien ! 👏','']); save(); notify('comment','<b>Camille</b> commented: “Trop bien ! 👏”','flick:'+nid,'camille'); },10000);");
change("Automatic translation asks for AI consent first",
  "(a==='pref'&&v==='autoTr'&&!S.prefs.autoTr))){",
  "(a==='pref'&&v==='autoTr'&&!S.prefs.autoTr)||(a==='prefv'&&el&&el.dataset&&el.dataset.k==='trMode'&&v==='auto'))){");
change("profile completion: \"add a profile photo\" opens the photo picker",
  "<button data-a=\"sheet\" data-v=\"intro\" style=\"border:0;background:none;padding:0;font-size:13px;font-weight:700;color:var(--tint-text)\">Profile ${st}% complete",
  "<button data-a=\"${!me.photo?'go':'sheet'}\" data-v=\"${!me.photo?'editp':'intro'}\" style=\"border:0;background:none;padding:0;font-size:13px;font-weight:700;color:var(--tint-text)\">Profile ${st}% complete");


// ── Wallet / Shop / purchase texts left in English (25 Nov audit) ──
change("wallet, shop and purchase texts in 8 languages",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\n",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\nYour Diamonds|Tes Diamants|Tus Diamantes|Seus Diamantes|Deine Diamanten|I tuoi Diamanti|あなたのダイヤ|ماساتك\nNext tier|Palier suivant|Siguiente nivel|Próximo nível|Nächste Stufe|Livello successivo|次の段階|المستوى التالي\nFirst cash-out|Premier retrait|Primer retiro|Primeiro saque|Erste Auszahlung|Primo prelievo|初回出金|أول سحب\nYearly · renews automatically|Annuel · renouvellement automatique|Anual · se renueva automáticamente|Anual · renova automaticamente|Jährlich · verlängert sich automatisch|Annuale · si rinnova automaticamente|年額・自動更新|سنوي · يتجدد تلقائيًا\nMonthly · renews automatically|Mensuel · renouvellement automatique|Mensual · se renueva automáticamente|Mensal · renova automaticamente|Monatlich · verlängert sich automatisch|Mensile · si rinnova automaticamente|月額・自動更新|شهري · يتجدد تلقائيًا\nOne-time purchase|Achat unique|Compra única|Compra única|Einmalkauf|Acquisto unico|買い切り|شراء لمرة واحدة\nChoose a photo (demo)|Choisis une photo (démo)|Elige una foto (demo)|Escolha uma foto (demo)|Wähle ein Foto (Demo)|Scegli una foto (demo)|写真を選ぶ（デモ）|اختر صورة (تجريبي)\nFrames show around your photo everywhere: chats, rooms, Lives and Connect.|Les cadres entourent ta photo partout : discussions, salons, lives et Rencontrer.|Los marcos rodean tu foto en todas partes: chats, salas, directos y Conectar.|As molduras aparecem em volta da sua foto em todo lugar: conversas, salas, lives e Conectar.|Rahmen erscheinen überall um dein Foto: Chats, Räume, Lives und Verbinden.|Le cornici appaiono intorno alla tua foto ovunque: chat, stanze, live e Connetti.|フレームはチャット、ルーム、ライブ、つながるなど、どこでもあなたの写真を囲みます。|تظهر الإطارات حول صورتك في كل مكان: المحادثات والغرف والبث وتواصل.\nTurned into coins|Convertis en pièces|Convertidos en monedas|Convertidos em moedas|In Münzen umgewandelt|Convertiti in monete|コインに交換|تم تحويلها إلى عملات\nFrom 100 Diamonds|Depuis 100 Diamants|De 100 Diamantes|De 100 Diamantes|Aus 100 Diamanten|Da 100 Diamanti|ダイヤ100個から|من 100 ماسة\n");


// ── Rooms / lessons / teacher audit fixes (25 Nov) ──
change("lessons become real rooms at their time (helpers + reminders)",
  "const planAll=()=>S.myLessons&&S.myLessons.length?PLAN.concat(S.myLessons):PLAN;",
  "const planAll=()=>S.myLessons&&S.myLessons.length?PLAN.concat(S.myLessons):PLAN;\n/* [app] (25 Nov audit) a planned lesson becomes a real room at its time: students who reserved can join it, the teacher can start it.\n   Open from 5 minutes before the start until the end. Reminders: 10 minutes before (and at the start for the teacher). */\nfunction lessonNow(x){ const t=lessonDate(x).getTime(), n=Date.now(); return n>=t-5*60000&&n<t+(x.mins||45)*60000; }\nfunction lessonRoom(x){ const rid='pl_'+x.id, live=x.mode==='live', L=live?S.lives:S.rooms; let r=L.find(y=>y.id===rid);\n  if(!r){ const me=x.host==='me'; r=live?{id:rid,host:x.host,l:x.l,lang:x.lang,ls:[x.l],title:x.title,viewers:me?1:(x.booked||0)+4,price:.99,level:x.level,goal:x.goal,mins:x.mins,seats:x.seats,booked:x.booked||0,bg:'radial-gradient(90% 60% at 70% 20%,#FF8A5B,transparent 60%),radial-gradient(90% 70% at 10% 90%,#B4004E,transparent 60%),#3A0A1A',mine:me,lesson:x.id}\n      :{id:rid,l:x.l,lang:x.lang,topic:x.goal,teacher:true,price:.99,level:x.level,goal:x.goal,mins:x.mins,seats:x.seats,booked:x.booked||0,title:x.title,host:x.host,speakers:[],count:me?1:(x.booked||0)+4,mine:me,lesson:x.id};\n    L.unshift(r); }\n  if(x.host==='me'||(S.reserved||{})[x.id]) S.paid[rid]=true; return (live?'live:':'room:')+rid; }\nfunction lessonEnded(x){ return Date.now()>lessonDate(x).getTime()+(x.mins||45)*60000; }\nsetInterval(()=>{ try{ if(!S.onboarded) return; const n=Date.now(); S.lrem=S.lrem||{};\n  /* a lesson that is on now is a real room (listed in Happening now); when it ends the room closes, the reservation and reminders are cleared (next week is a new booking) */\n  [...S.rooms,...S.lives].filter(r=>r.lesson).forEach(r=>{ const x=planAll().find(y=>y.id===r.lesson); const end=!x||n>lessonDate(x).getTime()+(x.mins||45)*60000||(n<lessonDate(x).getTime()-5*60000);\n    if(!end) return; const live=S.lives.includes(r); if(UI.room&&UI.room.id===r.id){ try{ stopRoom(); }catch(e){} UI.room=null; UI.mini=null; S.stack=S.stack.filter(z=>z.id!==r.id); toast(r.host==='me'?'Your lesson has ended · Thanks for teaching!':'The lesson has ended'); }\n    if(live) S.lives=S.lives.filter(z=>z!==r); else S.rooms=S.rooms.filter(z=>z!==r); delete S.paid[r.id]; if(x){ delete S.reserved[x.id]; delete S.lrem[x.id+':10']; delete S.lrem[x.id+':0']; } render(); });\n  planAll().forEach(x=>{ if(!isBlocked(x.host)&&lessonNow(x)&&!(UI.room&&UI.room.id==='pl_'+x.id)&&![...S.rooms,...S.lives].some(r=>r.id==='pl_'+x.id)) lessonRoom(x); });\n  planAll().forEach(x=>{ const mine=x.host==='me', res=(S.reserved||{})[x.id]; if((!mine&&!res)||isBlocked(x.host)) return; const t=lessonDate(x).getTime();\n    if(n>=t-10*60000&&n<t-60000&&!S.lrem[x.id+':10']){ S.lrem[x.id+':10']=1; notify('klass',mine?'<b>Your lesson starts in 10 min</b> “'+esc(x.title)+'”':'<b>Starts in 10 min</b> “'+esc(x.title)+'” with '+P[x.host].name+'. Tap to get ready.',null,null,{chip:'10 min',act:['sheet','lres:'+x.id]}); }\n    if(n>=t&&n<t+(x.mins||45)*60000&&!S.lrem[x.id+':0']){ S.lrem[x.id+':0']=1; notify('klass','<b>'+(mine?'Time to start your lesson':'Your lesson is starting')+'</b> “'+esc(x.title)+'”',null,null,{chip:'Now',act:['lgo',x.id]}); } }); save(); }catch(e){} },20000);");
change("lesson sheet: Join / Start at the time",
  "${x.host==='me'?`<div class=\"tdone\" style=\"background:var(--chip);color:var(--ink)\">",
  "${lessonNow(x)&&(x.host==='me'||res)?`<button class=\"btn block\" data-a=\"lgo\" data-v=\"${x.id}\" style=\"gap:8px\">${ic(x.mode==='live'?'video':'mic')}<span>${x.host==='me'?'Start your lesson':'Join the lesson'}</span></button>`:x.host==='me'?`<div class=\"tdone\" style=\"background:var(--chip);color:var(--ink)\">");
change("lesson: the join/start action",
  "case 'lpay': {",
  "case 'lgo': { const x=planAll().find(y=>y.id===v); if(!x) break; if(lessonEnded(x)){ toast('The lesson has ended'); break; } if(!lessonNow(x)){ toast('It starts '+dayFmt(lessonDate(x),{weekday:'short'})+' '+x.time); break; } if(x.host!=='me'&&!(S.reserved||{})[x.id]){ UI.sheet={t:'lres',id:x.id}; render(); break; } UI.sheet=null; open(lessonRoom(x)); break; }\n    case 'lpay': {");
change("lesson reserved: reminder at the real time (not 9 s later)",
  "toast('Reserved! We’ll remind you 10 min before.'); setTimeout(()=>notify('klass','<b>Starts in 10 min</b> “'+esc(x.title)+'” with '+P[x.host].name+'. Tap to get ready.','livetab-go',null,{chip:'10 min'}),9000); }}); break; }",
  "toast('Reserved! We’ll remind you 10 min before.'); }}); break; }");
change("teacher: can’t plan a lesson in the past",
  "time:D.time||'19:00'}; S.myLessons=[...(S.myLessons||[]),x];",
  "time:D.time||'19:00'}; if(lessonDate(x).getTime()<Date.now()+60000){ toast('Pick a time later today, or another day'); return; } S.myLessons=[...(S.myLessons||[]),x];");
change("Schedule: your own lessons always show",
  "const fil=base.filter(x=>langOk(x.l)&&",
  "const fil=base.filter(x=>(x.host==='me'||langOk(x.l))&&");
change("teacher asked to fix something: back to their own plan until approved again",
  "if(k==='needs'){ T.status='needs';",
  "if(k==='needs'){ if(S.me.teacher&&S.plan==='infinity'&&S.planBefore!=null){ S.plan=S.planBefore; S.vip=S.plan!=='standard'; } S.me.teacher=false; T.status='needs';");
change("\"X is live\" alerts: once per room, not on repeat",
  "const L=liveFriends().filter(x=>x.kind==='live'||x.kind==='room'); if(!L.length) return; const x=L[UI.liveTick%L.length];",
  "S.liveSeen=S.liveSeen||{}; const L=liveFriends().filter(x=>(x.kind==='live'||x.kind==='room')&&!S.liveSeen[x.go]); if(!L.length) return; const x=L[0]; S.liveSeen[x.go]=Date.now();");
change("Join a live: the sheet tells the truth about the camera",
  "['mic','Voice only','Your camera stays off. Only the host is on camera.']",
  "['mic','Mic first','Your camera stays off unless you turn it on.']");
change("lessons/teacher fixes: texts in 8 languages",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\n",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\nStart your lesson|Commencer ton cours|Empezar tu clase|Começar sua aula|Deinen Kurs starten|Inizia la tua lezione|レッスンを始める|ابدأ درسك\nJoin the lesson|Rejoindre le cours|Unirse a la clase|Entrar na aula|Am Kurs teilnehmen|Partecipa alla lezione|レッスンに参加|انضم إلى الدرس\nTime to start your lesson|C’est l’heure de commencer ton cours|Es hora de empezar tu clase|Hora de começar sua aula|Zeit, deinen Kurs zu starten|È ora di iniziare la tua lezione|レッスン開始の時間です|حان وقت بدء درسك\nYour lesson is starting|Ton cours commence|Tu clase empieza|Sua aula está começando|Dein Kurs beginnt|La tua lezione sta iniziando|レッスンが始まります|درسك يبدأ الآن\nMic first|Micro d’abord|Primero el micro|Microfone primeiro|Erst das Mikro|Prima il microfono|まずはマイクで|الميكروفون أولًا\nYour camera stays off unless you turn it on.|Ta caméra reste coupée sauf si tu l’allumes.|Tu cámara se queda apagada salvo que la enciendas.|Sua câmera fica desligada a menos que você a ligue.|Deine Kamera bleibt aus, außer du schaltest sie ein.|La fotocamera resta spenta finché non la accendi.|自分でオンにしない限りカメラはオフのままです。|تبقى الكاميرا مطفأة إلا إذا شغّلتها.\nNow|Maintenant|Ahora|Agora|Jetzt|Ora|今|الآن\n");
change("\"It starts …\" translated (rules)",
  "[/^10 min left in this (room|live)$/,'w10a']",
  "[/^It starts (.+)$/,'lstarts'],[/^10 min left in this (room|live)$/,'w10a']");
change("\"It starts …\" translated (texts)",
  "w10a:{fr:'Plus que 10 min dans ce salon'",
  "lstarts:{fr:'Ça commence $1',es:'Empieza el $1',pt:'Começa $1',de:'Es beginnt $1',it:'Inizia $1',ja:'開始：$1',ar:'يبدأ $1'},w10a:{fr:'Plus que 10 min dans ce salon'");


// ── Rooms audit fixes, part 2 (25 Nov) ──
change("room settings: pinning a notice later completes the room task",
  "x.notice=v2; x.pin=d.pin; ch.push('notice'); } }",
  "x.notice=v2; x.pin=d.pin; ch.push('notice'); if(v2&&d.pin!==false&&!LV) setTimeout(()=>rtask('notice'),600); } }");
change("own room: demo gifts only with an audience, Diamonds on hold",
  "if(r.mine){ S.diamonds+=dia(g); R.earned+=dia(g);",
  "if(r.mine&&(r.count||0)<5){ delete R.top[who]; } else if(r.mine){ S.diamonds+=dia(g); addPending(dia(g)); R.earned+=dia(g);");
change("own live: demo gifts only with an audience, Diamonds on hold",
  "if(L.mine){ S.diamonds+=dia(g); R.earned+=dia(g);",
  "if(L.mine&&(L.viewers||0)<5){ delete R.top[who]; } else if(L.mine){ S.diamonds+=dia(g); addPending(dia(g)); R.earned+=dia(g);");
change("received gifts: Diamonds wait the 14-day hold",
  "S.diamonds=(S.diamonds||0)+dia(g); hist('d',P[from].name+' sent you a '+g.name+' '+g.e,dia(g));",
  "S.diamonds=(S.diamonds||0)+dia(g); addPending(dia(g)); hist('d',P[from].name+' sent you a '+g.name+' '+g.e,dia(g));");

change("teacher application message: no beta promise (row)",
  "Application sent · we check every teacher, usually within 48 hours (beta: a few seconds)|Candidature envoyée · nous vérifions chaque prof, en général sous 48 h (bêta : quelques secondes)|Solicitud enviada · revisamos a cada profesor, normalmente en 48 horas (beta: unos segundos)|Inscrição enviada · verificamos cada professor, em geral em até 48 horas (beta: alguns segundos)|Bewerbung gesendet · wir prüfen jede Lehrkraft, meist innerhalb von 48 Stunden (Beta: ein paar Sekunden)|Candidatura inviata · controlliamo ogni insegnante, di solito entro 48 ore (beta: pochi secondi)|申請を送信しました・通常48時間以内に確認します（ベータ版：数秒）|تم إرسال الطلب · نراجع كل معلّم عادةً خلال 48 ساعة (النسخة التجريبية: بضع ثوانٍ)",
  "Application sent · we check every teacher, usually within 48 hours|Candidature envoyée · nous vérifions chaque prof, en général sous 48 h|Solicitud enviada · revisamos a cada profesor, normalmente en 48 horas|Inscrição enviada · verificamos cada professor, em geral em até 48 horas|Bewerbung gesendet · wir prüfen jede Lehrkraft, meist innerhalb von 48 Stunden|Candidatura inviata · controlliamo ogni insegnante, di solito entro 48 ore|申請を送信しました・通常48時間以内に確認します|تم إرسال الطلب · نراجع كل معلّم عادةً خلال 48 ساعة");
change("teacher application message: no beta promise (code)",
  "'Application sent · we check every teacher, usually within 48 hours (beta: a few seconds)'",
  "'Application sent · we check every teacher, usually within 48 hours'");


// ── Round 2 fixes (25 Nov): lessons close and reset, ended lessons, small-phone typing, login with no account ──
change("lesson sheet: an ended lesson can’t be reserved",
  "if(sh.t==='lres'){ const x=planAll().find(y=>y.id===sh.id), h=P[x.host], res=S.reserved[x.id];",
  "if(sh.t==='lres'){ const x=planAll().find(y=>y.id===sh.id), h=P[x.host], res=S.reserved[x.id], ended=lessonEnded(x);");
change("lesson sheet: ended message instead of Reserve",
  "`:res?`<button class=\"btn block ghost\" data-a=\"close\">${ic('check')} Reserved · we’ll remind you</button>`:`<button class=\"btn block\" data-a=\"lpay\"",
  "`:ended?`<div class=\"tdone\" style=\"background:var(--chip);color:var(--ink)\">${ic('clock')}<span><b>This lesson has ended</b><small style=\"color:var(--muted)\">It’s on again next week</small></span></div>`:res?`<button class=\"btn block ghost\" data-a=\"close\">${ic('check')} Reserved · we’ll remind you</button>`:`<button class=\"btn block\" data-a=\"lpay\"");
change("reserving: refused after the end; honest message close to the start",
  "case 'lpay': { const x=planAll().find(y=>y.id===v); UI.sheet=null;",
  "case 'lpay': { const x=planAll().find(y=>y.id===v); if(!x||lessonEnded(x)){ toast('The lesson has ended'); break; } UI.sheet=null;");
change("reserving: message that matches the time left",
  "toast('Reserved! We’ll remind you 10 min before.'); }}); break; }",
  "toast(lessonNow(x)?'Reserved! You can join now':lessonDate(x).getTime()-Date.now()<10*60000?'Reserved! It starts in a few minutes':'Reserved! We’ll remind you 10 min before.'); }}); break; }");
change("log in with no account here: offer to create one straight away",
  "else { A.step='approve'; render(); return; } }",
  "else { A.mode='create'; A.step=null; setTimeout(()=>toast('No account with this log-in yet · Let’s create yours'),300); } }");
change("username: the 30-day rule shows while typing",
  "if(u.length>20) return {ok:false,msg:'20 characters max'};",
  "if(u.length>20) return {ok:false,msg:'20 characters max'}; if(S.onboarded&&S.me&&u!==S.me.handle&&S.unameAt&&Date.now()-S.unameAt<30*864e5) return {ok:false,msg:'You can change your username once every 30 days'};");
change("round 2 fixes: texts in 8 languages",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\n",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\nThis lesson has ended|Ce cours est terminé|Esta clase ha terminado|Esta aula terminou|Dieser Kurs ist vorbei|Questa lezione è finita|このレッスンは終了しました|انتهى هذا الدرس\nIt’s on again next week|Il revient la semaine prochaine|Vuelve la próxima semana|Volta na próxima semana|Nächste Woche wieder|Torna la prossima settimana|来週また開催されます|يُعاد الأسبوع القادم\nThe lesson has ended|Le cours est terminé|La clase ha terminado|A aula terminou|Der Kurs ist vorbei|La lezione è finita|レッスンは終了しました|انتهى الدرس\nYour lesson has ended · Thanks for teaching!|Ton cours est terminé · Merci d’avoir enseigné !|Tu clase ha terminado · ¡Gracias por enseñar!|Sua aula terminou · Obrigado por ensinar!|Dein Kurs ist vorbei · Danke fürs Unterrichten!|La tua lezione è finita · Grazie per aver insegnato!|レッスンが終了しました · ありがとうございました！|انتهى درسك · شكرًا على التدريس!\nYour lesson starts in 10 min|Ton cours commence dans 10 min|Tu clase empieza en 10 min|Sua aula começa em 10 min|Dein Kurs beginnt in 10 Min.|La tua lezione inizia tra 10 min|レッスンは10分後に始まります|يبدأ درسك بعد 10 دقائق\nReserved! You can join now|Réservé ! Tu peux rejoindre maintenant|¡Reservado! Ya puedes unirte|Reservado! Você já pode entrar|Reserviert! Du kannst jetzt teilnehmen|Prenotato! Puoi entrare ora|予約しました！今すぐ参加できます|تم الحجز! يمكنك الانضمام الآن\nReserved! It starts in a few minutes|Réservé ! Ça commence dans quelques minutes|¡Reservado! Empieza en unos minutos|Reservado! Começa em alguns minutos|Reserviert! Es geht in ein paar Minuten los|Prenotato! Inizia tra pochi minuti|予約しました！まもなく始まります|تم الحجز! يبدأ بعد دقائق\n");


// ── Round 2 fixes (A, 25 Nov): pending Diamonds release, blocked chat/follow/Duo, Flick auto-translate consent ──
change("pending Diamonds are released after the 14-day hold (helpers)",
  "function vWallet(){\n  const W=UI.wtab||'coins', d=S.diamonds;",
  "/* [app] Diamonds you receive wait 14 days (\"pending\"); each gift has its own release date, so pending goes down again (it used to only grow) */\nfunction pendSync(){ const n=Date.now(); if(!Array.isArray(S.pendL)) S.pendL=S.pending?[{n:S.pending,until:n+6*864e5}]:[]; S.pendL=S.pendL.filter(x=>x.until>n); S.pending=S.pendL.reduce((a,x)=>a+x.n,0); return S.pending; }\nfunction addPending(k){ pendSync(); S.pendL.push({n:k,until:Date.now()+14*864e5}); S.pending+=k; }\nfunction vWallet(){ pendSync();\n  const W=UI.wtab||'coins', d=Math.max(0,S.diamonds-(S.pending||0));");
change("Wallet demo Rocket also waits the hold",
  "case 'receive': S.diamonds+=250;",
  "case 'receive': S.diamonds+=250; addPending(250);");
change("blocked: their chat doesn’t open (profile instead, with Unblock)",
  "function push(s){ if(s&&(s.s==='room'||s.s==='live')&&onCall()){ callBusy('open'); return; }",
  "function push(s){ if(s&&s.s==='chat'&&P[s.id]&&isBlocked(s.id)){ toast('You blocked this person · Unblock them from their profile'); s={s:'user',id:s.id}; } if(s&&(s.s==='room'||s.s==='live')&&onCall()){ callBusy('open'); return; }");
change("blocked: no corrections",
  "if(f.dataset.f==='correct'){ const sh=UI.sheet, c=S.chats[sh.id],",
  "if(f.dataset.f==='correct'&&UI.sheet&&isBlocked(UI.sheet.id)){ UI.sheet=null; render(); toast('You blocked this person · Unblock them to send messages'); return; }\n  if(f.dataset.f==='correct'){ const sh=UI.sheet, c=S.chats[sh.id],");
change("blocked: can’t be followed",
  "case 'follow': S.follows[v]=!S.follows[v];",
  "case 'follow': if(!S.follows[v]&&isBlocked(v)){ toast('You blocked this person · Unblock them first'); break; } S.follows[v]=!S.follows[v];");
change("blocked: the Duo ends",
  "case 'block': { S.blocked=[...new Set([...(S.blocked||[]),v])];",
  "case 'block': { S.blocked=[...new Set([...(S.blocked||[]),v])]; if(S.duo) delete S.duo[v]; if(S.duoInv) delete S.duoInv[v];");
change("Flick captions: automatic translation only with AI consent",
  "open=UI['mt'+m.id]??(S.prefs.trMode==='auto'&&m.by!=='me'",
  "open=UI['mt'+m.id]??(S.prefs.trMode==='auto'&&S.aiOK===true&&m.by!=='me'");
change("chat auto-reply after a correction has a time",
  "c.msgs.push({f:'them',t:'Merci pour la correction ! 🙏',tr:'Thanks for the correction! 🙏'});",
  "c.msgs.push({f:'them',t:'Merci pour la correction ! 🙏',tr:'Thanks for the correction! 🙏',at:Date.now()});");
change("round 2 (A) texts in 8 languages",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\n",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\nYou blocked this person · Unblock them from their profile|Tu as bloqué cette personne · Débloque-la depuis son profil|Bloqueaste a esta persona · Desbloquéala desde su perfil|Você bloqueou esta pessoa · Desbloqueie pelo perfil|Du hast diese Person blockiert · Hebe die Blockierung in ihrem Profil auf|Hai bloccato questa persona · Sbloccala dal suo profilo|この人をブロック中です · プロフィールからブロックを解除できます|لقد حظرت هذا الشخص · ألغِ الحظر من ملفه الشخصي\nYou blocked this person · Unblock them first|Tu as bloqué cette personne · Débloque-la d’abord|Bloqueaste a esta persona · Desbloquéala primero|Você bloqueou esta pessoa · Desbloqueie primeiro|Du hast diese Person blockiert · Hebe zuerst die Blockierung auf|Hai bloccato questa persona · Prima sbloccala|この人をブロック中です · 先にブロックを解除してください|لقد حظرت هذا الشخص · ألغِ الحظر أولًا\nReady to cash out up to|Prêt à retirer jusqu’à|Listo para retirar hasta|Pronto para sacar até|Bereit zur Auszahlung bis zu|Pronto per prelevare fino a|出金できる上限|جاهز لسحب ما يصل إلى\nOne payment, no subscription|Un seul paiement, sans abonnement|Un solo pago, sin suscripción|Um só pagamento, sem assinatura|Eine Zahlung, kein Abo|Un solo pagamento, nessun abbonamento|1回払い・サブスクなし|دفعة واحدة، بلا اشتراك\nMore options for this comment|Plus d’options pour ce commentaire|Más opciones para este comentario|Mais opções para este comentário|Weitere Optionen für diesen Kommentar|Altre opzioni per questo commento|このコメントのその他の操作|مزيد من الخيارات لهذا التعليق\nto re-gift|pour les offrir à nouveau|para volver a regalar|para presentear de novo|zum Weiterverschenken|per regalarli di nuovo|もう一度贈るために|لإهدائها مجددًا\n");


// ── Sign-up: a language you speak can't be your only 'learning' language (founder, 25 Nov) ──
change("sign-up: a language you speak can’t also be \"learning\" (and the reverse moves it across)",
  "case 'ob-lang': { if(el.dataset.k==='speak') UI.natTouched=true; const k=el.dataset.k, key=k==='speak'?'natives':'langs', L=S.me[key]||[];",
  "case 'ob-lang': { if(el.dataset.k==='speak') UI.natTouched=true; const k=el.dataset.k, key=k==='speak'?'natives':'langs', L=S.me[key]||[];\n      /* [app] (founder, 25 Nov: an account was created with no language to learn — English was both spoken and \"learning\") */\n      if(k==='learn'&&!L.includes(v)&&(S.me.natives||[]).includes(v)){ toast('You already speak '+TX(v)+' · Pick a language you’re learning'); return; }\n      if(k==='speak'&&!L.includes(v)&&(S.me.langs||[]).includes(v)){ S.me.langs=S.me.langs.filter(x=>x!==v); }");
change("sign-up: Continue needs a language you don’t already speak (reason line)",
  "if(st===3&&!(me.langs||[]).length) return 'Pick at least one language to learn';",
  "if(st===3&&!(me.langs||[]).filter(l=>!(me.natives||[]).includes(l)).length) return 'Pick at least one language to learn';");
change("sign-up: Continue needs a language you don’t already speak (check)",
  "if(UI.obStep===3&&!(S.me.langs||[]).length){ toast('Pick at least one language to learn'); return; }",
  "if(UI.obStep===3&&!(S.me.langs||[]).filter(l=>!(S.me.natives||[]).includes(l)).length){ toast('Pick at least one language to learn'); return; }");
change("Language card: no language to learn → a button to add one",
  "${langs.map(l=>{ const L6=['A1','A2','B1','B2','C1',",
  "${langs.length?'':`<button class=\"btn small\" data-a=\"go\" data-v=\"mylangs\" style=\"align-self:flex-start;gap:6px\">${ic('plus')} <span>Add a language you’re learning</span></button>`}${langs.map(l=>{ const L6=['A1','A2','B1','B2','C1',");
change("learning-language fix: texts",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\n",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\nAdd a language you’re learning|Ajoute une langue que tu apprends|Añade un idioma que estés aprendiendo|Adicione um idioma que você está aprendendo|Füge eine Sprache hinzu, die du lernst|Aggiungi una lingua che stai imparando|学習中の言語を追加|أضف لغة تتعلمها\n");
change("\"You already speak …\" translated (rules)",
  "[/^10 min left in this (room|live)$/,'w10a']",
  "[/^You already speak (.+) · Pick a language you’re learning$/,'alrSpeak'],[/^10 min left in this (room|live)$/,'w10a']");
change("\"You already speak …\" translated (texts)",
  "w10a:{fr:'Plus que 10 min dans ce salon'",
  "alrSpeak:{fr:'Tu parles déjà $1 · Choisis une langue que tu apprends',es:'Ya hablas $1 · Elige un idioma que estés aprendiendo',pt:'Você já fala $1 · Escolha um idioma que está aprendendo',de:'Du sprichst schon $1 · Wähle eine Sprache, die du lernst',it:'Parli già $1 · Scegli una lingua che stai imparando',ja:'$1はすでに話せます · 学習中の言語を選んでください',ar:'أنت تتحدث $1 بالفعل · اختر لغة تتعلمها'},w10a:{fr:'Plus que 10 min dans ce salon'");


// ── An unfinished sign-up can't be logged into via "Continue as" (founder, 25 Nov: account with no language to learn) ──
change("Welcome: \"Continue as\" only for a finished account",
  "function vWelcome(){ const back=S.lastAuth&&S.me.handle;",
  "function vWelcome(){ const back=S.lastAuth&&S.me.handle&&(S.acct==='demo'||!S.signupRec||S.signupRec.status==='finished');");
change("Log in: \"Continue as\" only for a finished account",
  "    const back=S.lastAuth&&S.me.handle;\n    return `<div class=\"screen pushed obx\">",
  "    const back=S.lastAuth&&S.me.handle&&(S.acct==='demo'||!S.signupRec||S.signupRec.status==='finished');\n    return `<div class=\"screen pushed obx\">");
change("quick log-in never skips an unfinished sign-up (it resumes it)",
  "case 'auth-quick': UI.auth={mode:'signin',quick:true}; authDone(); break;",
  "case 'auth-quick': if(S.signupRec&&S.signupRec.status!=='finished'&&S.acct!=='demo'){ UI.auth=null; UI.ob=true; UI.obStep=Math.min(S.obAt||0,6); render(); toast('Let’s finish your sign-up'); break; } UI.auth={mode:'signin',quick:true}; authDone(); break;");
change("resume sign-up: text",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\n",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\nLet’s finish your sign-up|Terminons ton inscription|Terminemos tu registro|Vamos terminar seu cadastro|Lass uns deine Anmeldung abschließen|Completiamo la tua iscrizione|登録を完了しましょう|لنُكمل تسجيلك\n");


// ── Someone's profile: local time; tap Followers / Following to see the lists (founder, 25 Nov) ──
change("profile: local time + follower lists (helpers)",
  "function vUser(id){",
  "/* [app] (founder, 25 Nov) someone's local time on their profile, and their Followers / Following lists */\nconst TZ_CITY={Chicago:'America/Chicago','Montréal':'America/Toronto',Sydney:'Australia/Sydney',Guadalajara:'America/Mexico_City','Mexico City':'America/Mexico_City'};\nconst TZ_CC={AR:'America/Argentina/Buenos_Aires',AU:'Australia/Sydney',BE:'Europe/Brussels',CA:'America/Toronto',CH:'Europe/Zurich',CL:'America/Santiago',CO:'America/Bogota',ES:'Europe/Madrid',FR:'Europe/Paris',GB:'Europe/London',IE:'Europe/Dublin',JP:'Asia/Tokyo',MA:'Africa/Casablanca',MX:'America/Mexico_City',NG:'Africa/Lagos',PT:'Europe/Lisbon',US:'America/New_York',DE:'Europe/Berlin',IT:'Europe/Rome',BR:'America/Sao_Paulo',KR:'Asia/Seoul',CN:'Asia/Shanghai',IN:'Asia/Kolkata',NL:'Europe/Amsterdam'};\nfunction localTime(p){ const tz=TZ_CITY[p.city]||TZ_CC[p.cc]; if(!tz) return ''; try{ const now=new Date(), t=now.toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit',timeZone:tz});\n  const off=z=>{ const d=new Date(now.toLocaleString('en-US',{timeZone:z})); return d.getTime(); }; const mine=Intl.DateTimeFormat().resolvedOptions().timeZone; const h=Math.round((off(tz)-off(mine))/36e5);\n  return `<span class=\"ltime\" aria-label=\"${TX('Local time')} ${t}\">${ic('clock')} ${t}${h?` <small>${h>0?'+':'−'}${Math.abs(h)} h</small>`:''}</span>`; }catch(e){ return ''; } }\nfunction uFolList(id,k){ const h=s=>{ let n=0; for(const c of s) n=(n*31+c.charCodeAt(0))>>>0; return n; };\n  let L=Object.keys(P).filter(x=>x!==id&&!isBlocked(x)&&h(id+'|'+k+'|'+x)%3!==0); if(k==='followers'&&S.follows[id]) L=['me',...L]; if(k==='following'&&followsMe(id)) L=['me',...L]; return L; }\nfunction vUFollows(v){ const [id,k0]=String(v).split('|'), k=k0==='following'?'following':'followers', p=P[id]; if(!p) return vProfile();\n  const total=k==='followers'?800+p.name.length*211+(S.follows[id]?1:0):120+p.age*3, L=uFolList(id,k);\n  const row=x=>x==='me'?`<button class=\"srow\" data-a=\"tab\" data-v=\"profile\" style=\"border:0;background:none;width:100%;text-align:start;padding:0;display:flex;align-items:center;gap:12px\">${av('me',44)}<span style=\"flex:1;min-width:0\"><b>${esc(S.me.name)}</b> <span class=\"muted\">· <span>You</span></span></span></button>`\n    :`<div style=\"display:flex;align-items:center;gap:12px\"><button data-a=\"go\" data-v=\"user:${x}\" style=\"border:0;background:none;padding:0;display:flex;align-items:center;gap:12px;flex:1;min-width:0;text-align:start;color:inherit\">${av(x,44)}<span style=\"min-width:0\"><b>${P[x].name}</b><span class=\"muted\" style=\"display:block;font-size:12.5px\">${flagDot(P[x].cc,13)} ${P[x].city}</span></span></button><button class=\"btn small ${S.follows[x]?'glass':''}\" style=\"height:34px;padding:0 14px\" data-a=\"follow\" data-v=\"${x}\">${S.follows[x]?'Following ✓':'Follow'}</button></div>`;\n  return `<div class=\"screen pushed\" data-swipe>${topBar(p.name)}\n    <div class=\"pad\"><div class=\"seg\">${[['followers',fmt(800+p.name.length*211+(S.follows[id]?1:0))+' followers'],['following',(120+p.age*3)+' following']].map(([x,l])=>`<button class=\"${k===x?'on':''}\" data-a=\"ufol-tab\" data-v=\"${id}|${x}\">${l}</button>`).join('')}</div></div>\n    <div class=\"scroll\" data-sk=\"ufol-${id}-${k}\"><div class=\"pad\" style=\"display:flex;flex-direction:column;gap:14px;padding-top:16px;padding-bottom:24px\">${L.map(row).join('')}${total>L.length?`<span class=\"muted\" style=\"font-size:13px;text-align:center\">+ ${n0(total-L.length)} more</span>`:''}</div></div></div>`; }\nfunction vUser(id){");
change("profile: Followers / Following can be tapped",
  "<div class=\"stat\"><b>${fmt(800+p.name.length*211)}</b><span>Followers</span></div><div class=\"stat\"><b>${120+p.age*3}</b><span>Following</span></div>",
  "<button class=\"stat\" data-a=\"go\" data-v=\"ufol:${id}|followers\" style=\"border:0;background:none;padding:0;color:inherit;font:inherit\"><b>${fmt(800+p.name.length*211+(f?1:0))}</b><span>Followers</span></button><button class=\"stat\" data-a=\"go\" data-v=\"ufol:${id}|following\" style=\"border:0;background:none;padding:0;color:inherit;font:inherit\"><b>${120+p.age*3}</b><span>Following</span></button>");
change("profile: their local time next to the city",
  "${flagDot(p.cc,15)} ${p.city}${p.online?' · <span style=\"color:var(--good);font-weight:700\">online</span>':''}</span>",
  "${flagDot(p.cc,15)} ${p.city}${p.online?' · <span style=\"color:var(--good);font-weight:700\">online</span>':''}</span>${localTime(p)}");
change("route for the follower lists",
  "follows:()=>vFollows(c.id),",
  "follows:()=>vFollows(c.id),ufol:()=>vUFollows(c.id),");
change("profile: texts",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\n",
  "\nThe stage is full|La scène est pleine|El escenario está lleno|O palco está cheio|Die Bühne ist voll|Il palco è pieno|ステージは満席です|المنصة ممتلئة\nLocal time|Heure locale|Hora local|Hora local|Ortszeit|Ora locale|現地時間|التوقيت المحلي\n");

change("follower lists: switch between Followers and Following",
  "case 'follow':",
  "case 'ufol-tab': { const c=cur(); if(c&&c.s==='ufol'){ c.id=v; render(); } break; }\n    case 'follow':");

change('iPhone screen edges + flag styles (extra CSS)', '</style>', APP_CSS + '</style>');

// Headers fit the phone in every language (founder, 23 Nov: in French the Connect bell went off the screen).
// Measured on the phone itself, with its real font: first the title gets a little smaller (down to 20 px),
// then the "Plus" word next to the crown hides, then the gaps tighten, then the side margins. Never cuts the title with "…" if it can fit.
// ── Connect → Nearby really shows people near you (founder, 26 Nov: Sam in London saw Mexico City "≈ 0 km") ──
// Most cities had no map position, so the distance fell back to your own position (0 km) and they went to the top.
// Now: every city has a position, your own city is used, and Nearby only lists people within NEAR_KM (app_config in the real app).
change("Nearby: map positions for every city",
  "const COORD={Lyon:[45.76,4.84],",
  "const NEAR_KM=500;\nconst COORD={London:[51.51,-0.13],Bristol:[51.45,-2.59],Bordeaux:[44.84,-0.58],Marseille:[43.3,5.37],Seville:[37.39,-5.98],Brussels:[50.85,4.35],Geneva:[46.2,6.14],Dublin:[53.35,-6.26],Chicago:[41.88,-87.63],'Mexico City':[19.43,-99.13],Guadalajara:[20.67,-103.35],'Buenos Aires':[-34.6,-58.38],Santiago:[-33.45,-70.67],'Medellín':[6.24,-75.58],Sydney:[-33.87,151.21],Lyon:[45.76,4.84],");
change("Nearby: capitals for the missing countries",
  "const CAP={GB:[51.51,-0.13],",
  "const CAP={MX:[19.43,-99.13],AR:[-34.6,-58.38],AU:[-35.28,149.13],CO:[4.71,-74.07],CL:[-33.45,-70.67],GB:[51.51,-0.13],");
change("Nearby: from your own city, unknown places never count as 0 km",
  "const a=CAP[S.me.cc]||CAP.GB, b=COORD[P[id].city]||CAP[P[id].cc]||a,",
  "const a=COORD[S.me.city]||CAP[S.me.cc]||CAP.GB, b=COORD[P[id].city]||CAP[P[id].cc]; if(!b) return 99999; const");
change("Nearby: only people within NEAR_KM",
  "if(f==='online'&&!p.online) return false; if(f==='teachers'",
  "if(f==='online'&&!p.online) return false; if(f==='nearby'&&kmTo(id)>NEAR_KM) return false; if(f==='teachers'");
change("Nearby: city and distance on their own line",
  "${f==='nearby'?' · '+esc(p.city)+' · ≈ '+n0(kmTo(id))+' km':''}</span>",
  "</span>${f==='nearby'?'<span class=\"pnear\">'+esc(p.city)+' · ≈ '+n0(kmTo(id))+' km</span>':''}");
change("Nearby: message when no one is close",
  "<button class=\"btn small\" data-a=\"pref\" data-v=\"nearby\">Turn on Nearby</button></div></div>`:''}",
  "<button class=\"btn small\" data-a=\"pref\" data-v=\"nearby\">Turn on Nearby</button></div></div>`:''}\n    ${f==='nearby'&&S.prefs.nearby&&!list.length?`<div class=\"pad\" style=\"padding-top:12px\"><div class=\"glass\" style=\"padding:20px;text-align:center;display:flex;flex-direction:column;gap:10px;align-items:center\"><b>No one near you yet</b><span class=\"muted\" style=\"font-size:13.5px;line-height:1.45\">Only people within about 500 km show here.</span><button class=\"btn small\" data-a=\"discf\" data-v=\"all\">See everyone</button></div></div>`:''}");
change("Nearby: style of the city line",
  "</style>",
  ".pnear{display:block;font-size:13px;color:var(--muted);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n</style>");
change("Nearby: translations",
  "المنصة ممتلئة · حاول مجددًا عندما يغادرها أحد\n",
  "المنصة ممتلئة · حاول مجددًا عندما يغادرها أحد\nNo one near you yet|Personne près de toi pour l’instant|Aún no hay nadie cerca de ti|Ainda não há ninguém perto de você|Noch niemand in deiner Nähe|Ancora nessuno vicino a te|近くにはまだ誰もいません|لا أحد بالقرب منك بعد\nOnly people within about 500 km show here.|Seules les personnes à moins de 500 km environ s’affichent ici.|Aquí solo aparecen personas a unos 500 km como máximo.|Aqui só aparecem pessoas a até uns 500 km.|Hier erscheinen nur Leute im Umkreis von etwa 500 km.|Qui compaiono solo persone entro circa 500 km.|ここには約500km以内の人だけが表示されます。|تظهر هنا فقط الأشخاص على بعد 500 كم تقريبًا.\nSee everyone|Voir tout le monde|Ver a todos|Ver todo mundo|Alle ansehen|Vedi tutti|全員を見る|عرض الجميع\n");

// ── Flick comments and corrections show when they were sent (founder, 26 Nov: "no date and time on comments") ──
// Today: 14:32 · yesterday: Yesterday 14:32 · older: 20 Nov 14:32. Sample comments get a fixed past time the first time they show.
change("comment time: helper",
  "function dayFmt(d,o){",
  "function cmtWhen(ts){ const d=new Date(ts), n=new Date(), p=x=>String(x).padStart(2,'0'), hm=p(d.getHours())+':'+p(d.getMinutes()), day=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(), dd=Math.round((day(n)-day(d))/864e5);\n  if(dd<=0) return hm; if(dd===1) return '<span>Yesterday</span> '+hm; let ds; try{ const L=appLang()==='en'?'en-GB':appLang()==='ar'?'ar-u-nu-latn':appLang(); ds=new Intl.DateTimeFormat(L,{day:'numeric',month:'short',...(d.getFullYear()!==n.getFullYear()?{year:'numeric'}:{})}).format(d); }catch(e){ ds=d.toDateString(); } return ds+' '+hm; }\nfunction cmtAt(id,by,t0,fix,j){ const k=id+'|'+by+'|'+t0+'|'+(fix||''), A=(S.cmtAt=S.cmtAt||{}); if(!A[k]||isNaN(A[k])){ const jn=+String(j).replace(/\D/g,'')||0; A[k]=Date.now()-(((by.length*53+jn*97+(t0||'').length*7)%2800)+25)*60000; save(); } return A[k]; }\nfunction dayFmt(d,o){");
change("comment time: stored when you post a comment",
  "(S.extraComments[v]=S.extraComments[v]||[]).unshift(['me',t,'']);",
  "(S.extraComments[v]=S.extraComments[v]||[]).unshift(['me',t,'']); (S.cmtAt=S.cmtAt||{})[v+'|me|'+t+'|']=Date.now();");
change("comment time: stored when you post a correction",
  "(S.extraComments[v]=S.extraComments[v]||[]).unshift(['me',m.text,t]); practiceAdd(0,null,1);",
  "(S.extraComments[v]=S.extraComments[v]||[]).unshift(['me',m.text,t]); (S.cmtAt=S.cmtAt||{})[v+'|me|'+m.text+'|'+t]=Date.now(); practiceAdd(0,null,1);");
change("comment time: shown first in the comment's action row",
  "<div class=\"cact\"><button data-a=\"clike\" data-v=\"${sh.id}-${j}\">",
  "<div class=\"cact\"><time class=\"cwhen\">${cmtWhen(cmtAt(sh.id,by,t0,fix,j))}</time><button data-a=\"clike\" data-v=\"${sh.id}-${j}\">");
change("comment time: style",
  "</style>",
  ".cwhen{font-size:12px;color:var(--muted);align-self:center;white-space:nowrap;margin-right:2px;font-variant-numeric:tabular-nums}\n</style>");

// "French native" badge on comments: the language name was left in English ("Natif french", Arabic doubled "بالـالفرنسية").
change("native badge: language name in the app language",
  'class="natb">${m.lang} native',
  'class="natb">${natBadge(m.lang)}');
change("native badge: helper",
  "function cmtWhen(ts){",
  "function natBadge(lg){ const L=appLang(); if(L==='en') return lg+' native'; const n=lname(lg,L)||lg, lo=/^(fr|es|pt|it)$/.test(L)?n.toLowerCase():n; return ({fr:'Natif · '+lo,es:'Nativo · '+lo,pt:'Nativo · '+lo,de:'Muttersprache '+n,it:'Madrelingua '+lo,ja:n+'ネイティブ',ar:'ناطق أصلي ب'+n})[L]||lg+' native'; }\nfunction cmtWhen(ts){");

// Room and live chat: no time on each line (keeps the chat clean); pressing and holding a message shows when it was sent (founder, 26 Nov).
change("room chat: remember when each message arrived (talk rooms)",
  "function chatHtml(){ if(UI.room.chat.length>120)",
  "function rcStamp(){ const n=Date.now(); (UI.room&&UI.room.chat||[]).forEach(c=>{ if(c&&!c.ts) c.ts=n; }); }\nfunction chatHtml(){ rcStamp(); if(UI.room.chat.length>120)");
change("room chat: remember when each message arrived (lives)",
  "function liveChatHtml(){ return UI.room.chat",
  "function liveChatHtml(){ rcStamp(); return UI.room.chat");
change("room chat: time in the press-and-hold bubble",
  "<div class=\"hbub\"><b>${mine?esc(S.me.name):P[who]?P[who].name:''}</b>",
  "<div class=\"hbub\"><b>${mine?esc(S.me.name):P[who]?P[who].name:''}${(()=>{ const c=[...R.chat].reverse().find(c=>c[0]===who&&c[1]===sh.txt); return c&&c.ts?`<time class=\"hwhen\">${cmtWhen(c.ts)}</time>`:''; })()}</b>");
change("room chat: style of the time",
  "</style>",
  ".hbub .hwhen{font-weight:500;font-size:11.5px;opacity:.6;margin-inline-start:8px;font-variant-numeric:tabular-nums}\n</style>");

// ── Connect → City (Plus): pick a city, suggestions, city on each row, remembered (founder, 26 Nov) ──
// Before: until you typed, it showed everyone (same as All), rows didn't say where people live, and the spelling had to be exact.
change("City: helpers (accents ignored, local spellings, city chips)",
  "function vDiscover(){",
  `const nrmC=s=>String(s||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().trim();
const CITY_ALIAS={londres:'London',londra:'London',sevilla:'Seville',siviglia:'Seville',bruxelles:'Brussels',brussel:'Brussels',bruselas:'Brussels',lisboa:'Lisbon',lissabon:'Lisbon',geneve:'Geneva',genf:'Geneva',ginevra:'Geneva','ciudad de mexico':'Mexico City','cdmx':'Mexico City','mexico':'Mexico City',tokio:'Tokyo',dublino:'Dublin',parigi:'Paris','osaka':'Osaka',lione:'Lyon','marsella':'Marseille','marsiglia':'Marseille','montreal':'Montréal','medellin':'Medellín','santiago de chile':'Santiago'};
function cityMatch(city,q){ const c=nrmC(city), n=nrmC(q); if(!n) return true; if(c.includes(n)) return true; const al=Object.keys(CITY_ALIAS).filter(k=>k.startsWith(n)||n.startsWith(k)&&n.length>=k.length).map(k=>CITY_ALIAS[k]); return al.some(a=>nrmC(a)===c); }
function ctryName(cc){ try{ const L=appLang()==='en'?'en-GB':appLang(); return (DNC['r'+L]||(DNC['r'+L]=new Intl.DisplayNames([L],{type:'region'}))).of(cc)||cc; }catch(e){ return cc; } }
function cityChips(ll){ const q=UI.cityQ||'', cnt={}; Object.keys(P).forEach(id=>{ const p=P[id]; if(id==='me'||!p.city||p.city==='You'||isBlocked(id)) return; if(ll==='mine'&&!myLangs().includes(p.native)) return; if(ll&&ll!=='mine'&&ll!=='all'&&p.native!==ll) return; cnt[p.city]=cnt[p.city]||{n:0,cc:p.cc}; cnt[p.city].n++; });
  let cs=Object.keys(cnt).filter(c=>cityMatch(c,q)).sort((a,b)=>cnt[b].n-cnt[a].n||a.localeCompare(b)); const exact=cs.find(c=>nrmC(c)===nrmC(q)); if(exact) cs=[exact];
  const chip=c=>\`<button class="\${exact===c?'on':''}" data-a="cityq" data-v="\${esc(exact===c?'':c)}">\${flagDot(cnt[c].cc,18)}<span>\${esc(c)}</span><i>\${cnt[c].n}</i>\${exact===c?ic('close'):''}</button>\`;
  return \`<div class="pad citypk">\${q?'':'<p class="muted citynote">Find partners in a city you’re visiting or moving to.</p>'}\${cs.length?\`<div class="citych">\${cs.slice(0,q?8:20).map(chip).join('')}</div>\`:''}</div>\`; }
function vDiscover(){ if(UI.cityQ==null&&S.cityQ) UI.cityQ=S.cityQ;`);
change("City: accents and local spellings ignored",
  "if(f==='city'&&UI.cityQ&&!p.city.toLowerCase().includes(UI.cityQ.toLowerCase())) return false;",
  "if(f==='city'&&UI.cityQ&&!cityMatch(p.city,UI.cityQ)) return false;");
change("City: nobody listed until a city is picked or typed",
  "const list=(f==='nearby'&&!S.prefs.nearby?[]:ids);",
  "const list=(f==='nearby'&&!S.prefs.nearby)||(f==='city'&&!(UI.cityQ||'').trim())?[]:ids;");
change("City: chips under the search box, and a message when no one lives there",
  `placeholder="Search by city" style="border:0;background:none;outline:none;width:100%;font-size:16px"></label></div>\`:''}`,
  `placeholder="Search by city" style="border:0;background:none;outline:none;width:100%;font-size:16px"></label></div>\${cityChips(ll)}\${(UI.cityQ||'').trim()&&!list.length?\`<div class="pad" style="padding-top:4px"><div class="glass" style="padding:20px;text-align:center;display:flex;flex-direction:column;gap:10px;align-items:center;box-shadow:none"><b>No one in this city yet</b><span class="muted" style="font-size:13.5px;line-height:1.45">Try another city, or see everyone in All.</span><button class="btn small" data-a="discf" data-v="all">See everyone</button></div></div>\`:''}\`:''}`);
change("City: the city is remembered",
  "if(e.target.id==='city-q'){ UI.cityQ=e.target.value; render(); }",
  "if(e.target.id==='city-q'){ UI.cityQ=e.target.value; S.cityQ=UI.cityQ; render(); }");
change("City: tapping a city chip",
  "case 'discf': UI.discFilter=v; render(); break;",
  "case 'discf': UI.discFilter=v; render(); break;\n    case 'cityq': UI.cityQ=v; S.cityQ=v; save(); render(); break;");
change("City: city and country on each row",
  "${f==='nearby'?'<span class=\"pnear\">'+esc(p.city)+' · ≈ '+n0(kmTo(id))+' km</span>':''}",
  "${f==='nearby'?'<span class=\"pnear\">'+esc(p.city)+' · ≈ '+n0(kmTo(id))+' km</span>':f==='city'?'<span class=\"pnear\">'+esc(p.city)+', '+esc(ctryName(p.cc))+'</span>':''}");
change("City: chip style",
  "</style>",
  `.citypk{padding-top:10px!important}.citynote{margin:0 0 10px;font-size:13.5px;line-height:1.4}
.citych{display:flex;flex-wrap:wrap;gap:8px}
.citych button{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 12px;border-radius:18px;border:1px solid var(--line);background:var(--card,#fff);color:var(--ink);font-size:14px;font-weight:600}
.citych button i{font-style:normal;font-size:12px;font-weight:700;color:var(--muted);background:var(--chip);border-radius:9px;padding:1px 7px}
.citych button.on{background:var(--ink);color:var(--bg,#fff);border-color:var(--ink)}.citych button.on i{background:rgba(255,255,255,.2);color:inherit}
.citych button svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2.4}
.citych .flagc,.citych img{width:18px;height:18px;border-radius:50%}
</style>`);
change("City: translations",
  "See everyone|Voir tout le monde|Ver a todos|Ver todo mundo|Alle ansehen|Vedi tutti|全員を見る|عرض الجميع\n",
  "See everyone|Voir tout le monde|Ver a todos|Ver todo mundo|Alle ansehen|Vedi tutti|全員を見る|عرض الجميع\nFind partners in a city you’re visiting or moving to.|Trouve des partenaires dans une ville où tu vas voyager ou t’installer.|Encuentra compañeros en una ciudad que vas a visitar o a la que te mudas.|Encontre parceiros numa cidade que você vai visitar ou para onde vai se mudar.|Finde Partner in einer Stadt, die du besuchst oder in die du ziehst.|Trova partner in una città che visiterai o dove ti trasferisci.|旅行や引っ越しで行く街のパートナーを探そう。|اعثر على شركاء في مدينة ستزورها أو ستنتقل إليها.\nNo one in this city yet|Personne dans cette ville pour l’instant|Aún no hay nadie en esta ciudad|Ainda não há ninguém nesta cidade|Noch niemand in dieser Stadt|Ancora nessuno in questa città|この街にはまだ誰もいません|لا أحد في هذه المدينة بعد\nTry another city, or see everyone in All.|Essaie une autre ville, ou vois tout le monde dans Tout.|Prueba otra ciudad o mira a todos en Todos.|Tente outra cidade ou veja todo mundo em Todos.|Versuch eine andere Stadt oder sieh dir alle unter Alle an.|Prova un’altra città o vedi tutti in Tutti.|別の街を試すか、「すべて」で全員を見てね。|جرّب مدينة أخرى، أو اعرض الجميع في الكل.\n");

// While typing in a talk room or live, a tap on the room only closes the keyboard (like iMessage / WhatsApp); the next tap opens what you tap.
// Before, the tap that closed the keyboard also opened what was under the finger (founder's video: Marc's card opened).
change("typing in a room: first tap outside only closes the keyboard",
  "phone.addEventListener('contextmenu',(e)=>{ if(e.target.closest('#roomchat [data-rh],#livechat [data-rh]')) e.preventDefault(); });",
  "phone.addEventListener('contextmenu',(e)=>{ if(e.target.closest('#roomchat [data-rh],#livechat [data-rh]')) e.preventDefault(); });\nlet kbEat=false;\nphone.addEventListener('pointerdown',(e)=>{ const a=document.activeElement; kbEat=!!(a&&(a.id==='rc-input'||a.id==='lc-input')&&!e.target.closest('form.tbar,form.lbar,.atlist,.emopan,.rrbar,.kbtop,.veil,.trcard,.lbar,.tbar')); },true);\nphone.addEventListener('click',(e)=>{ if(!kbEat) return; kbEat=false; e.preventDefault(); e.stopPropagation(); const a=document.activeElement; if(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)) a.blur(); },true);");

// ── Round 4 audit fixes, batch A (27 Nov): Me / money / sign-up and Connect / Flicks / profiles ──
// keyboard "Done" never in the clock area (phone-number and SMS-code screens had it at the very top)
change("r4: keyboard Done stays below the clock",
  "x=Math.max(pr.left+6,Math.min(pr.right-w-6,x)); y=Math.max(pr.top+6,y);",
  "x=Math.max(pr.left+6,Math.min(pr.right-w-6,x)); y=Math.max(pr.top+Math.max(6,(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sa-top'))||0)+6),y);");
// one profile-completion number everywhere (Me used a different formula than Edit profile)
change("r4: Me uses the same profile completion as Edit profile",
  "mine=S.myMoments, st=strength(), W=S.week",
  "mine=S.myMoments, st=strength2(), W=S.week");
change("r4: profile completion hint",
  "${!me.photo?'add a profile photo':!me.video?'add a 30s intro video':'post 5 Flicks'}",
  "${!me.photo?'add a profile photo':!me.video?'add a 30s intro video':'add more about you'}");
// Wallet: the "Turn 100 Diamonds into coins" button was three broken pieces of text
change("r4: Diamonds to coins button is one sentence",
  "<button class=\"btn small glass\" data-a=\"convert\">Turn 100 ${GEM(15)} into 100 ${COIN(14)} to re-gift</button>",
  "<button class=\"btn small glass\" data-a=\"convert\" style=\"gap:8px\">${GEM(15)}<span>Turn 100 Diamonds into 100 coins</span></button>");
// Plans: savings worked out from the prices you actually see
change("r4: Plans savings from local prices",
  "['year','Yearly','≈ '+money(79.99/12,1)+' a month',money(79.99),'Save 33%']",
  "['year','Yearly','≈ '+fmtCur(Math.round(priceV(79.99)/12*100)/100,ccy())+' a month',money(79.99),'Save '+Math.round((1-priceV(79.99)/(priceV(9.99)*12))*100)+'%']");
change("r4: priceV helper",
  "function money(eur,exact){",
  "function priceV(eur){ const c=ccy(); let v=eur*FX[c]; if(NODEC.includes(c)){ const s=c==='JPY'?10:100; return Math.round(v/s)*s; } return eur%1?Math.max(.99,Math.round(v)-0.01):Math.round(v); }\nfunction money(eur,exact){");
// teacher sign-up: a reason line under every greyed Continue, and a teacher version of the video tip
change("r4: reason line fallback", "<span class=\"obwhy\" id=\"ob-why\" ${ok?'hidden':''}>${obWhy()}</span>",
  "<span class=\"obwhy\" id=\"ob-why\" ${ok?'hidden':''}>${obWhy()||(ok?'':UI._why||'')}</span>");
change("r4: why country", "; ok=!!me.cc;", "; ok=!!me.cc; UI._why='Pick your country';");
change("r4: why interests", "; ok=sel.length>=1;", "; ok=sel.length>=1; UI._why='Pick at least one interest';");
change("r4: why video", "; ok=!!me.video;", "; ok=!!me.video; UI._why='Record your intro to continue';");
change("r4: why teach", "; ok=TA.langs.length>0&&TA.levels.length>0&&TA.types.length>0;", "; ok=TA.langs.length>0&&TA.levels.length>0&&TA.types.length>0; UI._why='Pick what you teach, the levels and the lesson types';");
change("r4: why experience", "; ok=!!TA.years&&TA.quals.length>0;", "; ok=!!TA.years&&TA.quals.length>0; UI._why='Add your years of teaching and a qualification';");
change("r4: why id", "; ok=!!TA.id;", "; ok=!!TA.id; UI._why='Confirm your identity to continue';");
change("r4: why pay", "; ok=!!TA.pay;", "; ok=!!TA.pay; UI._why='Add your payout account to continue';");
change("r4: why promise", "; ok=['real','inapp','kind','tax','terms'].every(k=>TA.promise[k]);", "; ok=['real','inapp','kind','tax','terms'].every(k=>TA.promise[k]); UI._why='Tick every promise to send your application';");
change("r4: teacher video tip", "💡 Say your name, where you’re from and what you’re learning</span>",
  "💡 ${UI.tapp?'Say your name, where you’re from and what you teach':'Say your name, where you’re from and what you’re learning'}</span>");
// My languages: Done with nothing changed just goes back
change("r4: My languages Done with no change", "case 'lg-save': { if(!UI.lgd) break", "case 'lg-save': { if(!UI.lgd){ pop(); break; }");
// "46m this week" instead of "0h 46m this week"
change("r4: minutes only under an hour", "${m?Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m':'No practice yet'} this week",
  "${m?(m>=60?Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m':m+'m'):'No practice yet'} this week");
change("r4: this-week translation for minutes only", "const wk=x0.match(/^(\\d+h \\d+m) this week$/);", "const wk=x0.match(/^((?:\\d+h )?\\d+m) this week$/);");
// German: big numbers keep their thousands separator (compact format gave "1284")
change("r4: number format", "try{ return new Intl.NumberFormat(LOC(),{notation:'compact',maximumFractionDigits:1}).format(n); }",
  "try{ const r=new Intl.NumberFormat(LOC(),{notation:'compact',maximumFractionDigits:1}).format(n); return /\\d{4}/.test(r)?n0(n):r; }");
// Storage rows: a useful message instead of "Kept"
{ const f = "'toast','Kept'"; const n = html.split(f).length - 1; if (n !== 3) throw new Error('r4 Kept: ' + n);
  html = html.split(f).join("'toast','Use “Clear cache” below to free up space'"); applied.push('r4: storage rows explain how to free space'); }
// Delete account: only tell people to cash out when they really can
change("r4: delete account cash-out hint", "${S.diamonds>=1000?' Cash out first if you want the money.':''}", "${(S.diamonds-(S.pending||0))>=1000?' Cash out first if you want the money.':''}");

// ── Flicks comments: likes / hides / saves stay on the comment you acted on (they used the list position) ──
change("r4: comments keep a stable key", "list=[...(S.extraComments[sh.id]||[]),...m.comments].map((c,j)=>[...c,j])",
  "list=[...(S.extraComments[sh.id]||[]),...m.comments].map((c,j,a)=>[...c,'r'+(a.length-1-j)]).filter(c=>!isBlocked(c[0]))");
change("r4: own new comments start at 0 likes", "${((by.length*7+j*5)%30)+((S.cliked||{})[sh.id+'-'+j]?1:0)}",
  "${(by==='me'?0:((by.length*7+(+String(j).slice(1))*5)%30))+((S.cliked||{})[sh.id+'-'+j]?1:0)}");
change("r4: notebook save uses the stable key", "c=[...(S.extraComments[mid]||[]),...m.comments][+j];",
  "c=(Lc=>Lc[String(j)[0]==='r'?Lc.length-1-(+String(j).slice(1)):+j])([...(S.extraComments[mid]||[]),...m.comments]);");
// Correction mode always starts from the original sentence, even with the keyboard open
change("r4: correction mode prefills", "case 'cmode': UI.cmode=v; render(); break;",
  "case 'cmode': { UI.cmode=v; UI.cmtTouched=false; render(); const i2=document.getElementById('cmt'), sh=UI.sheet, m=sh&&[...S.myMoments,...MOMENTS0].find(x=>x.id===sh.id); if(i2&&m) i2.value=v==='fix'?m.text:''; break; }");
// a new Flick starts at your own level for that language (tags and caption agree)
change("r4: Flick editor level from your profile", "UI.ed={lang:S.me.learning,lvl:'Beginner',",
  "UI.ed={lang:S.me.learning,lvl:(l=>/^C/.test(l)?'Advanced':/^B/.test(l)?'Intermediate':'Beginner')((S.me.levels||{})[S.me.learning]||S.me.level||'A1'),");
// a new account doesn't show the demo bio or demo supporters
{ const f = "${esc(me.bio||'Londoner learning French and Spanish. Happy to help with your English!')}"; const n = html.split(f).length - 1; if (n !== 2) throw new Error('r4 bio: ' + n);
  html = html.split(f).join("${me.bio?esc(me.bio):S.acct==='demo'?'Londoner learning French and Spanish. Happy to help with your English!':'<button class=\"lnk\" data-a=\"go\" data-v=\"editp\">Add a short bio</button>'}"); applied.push('r4: no demo bio on new accounts'); }
change("r4: no demo supporters on new accounts", "${suppRow(SUPP.me)}`}</div>", "${S.acct==='demo'?suppRow(SUPP.me):'<p class=\"muted\" style=\"margin:0;font-size:13.5px\">No gifts yet this month</p>'}`}</div>");
// other people's profiles: only their real Flicks (the placeholder tiles opened the wrong feed)
change("r4: no placeholder tiles on profiles", "momGrid([...mom,...fakeGrid(id)],false)", "(mom.length?momGrid(mom,false):'<p class=\"muted\" style=\"text-align:center;margin:20px 0\">No Flicks yet</p>')");
change("r4: real Flick count on profiles", "<b>${mom.length+4}</b><span>Flicks</span>", "<b>${mom.length}</b><span>Flicks</span>");
change("r4: a missing or blocked Flick says so", "function vFlick(id){ const m=allFlicks().find(x=>x.id===id); if(!m) return vMoments();",
  "function vFlick(id){ const m=allFlicks().find(x=>x.id===id); if(!m||isBlocked(m.by)) return `<div class=\"screen pushed\" data-swipe>${topBar('Flick')}<div class=\"scroll\"><p class=\"muted\" style=\"text-align:center;padding:60px 24px\">This Flick isn’t available.</p></div></div>`;");
// Learn: nothing from blocked or muted people
change("r4: Learn hides blocked and muted people", "const items=(LEARN[L]||[]).filter(x=>!hid('post',x.id)&&!(x.by&&isBlocked(x.by)));",
  "const items=(LEARN[L]||[]).filter(x=>!hid('post',x.id)&&!(x.by&&isBlocked(x.by))&&!(x.from&&(f=>f&&(isBlocked(f.by)||(typeof isMutedU==='function'&&isMutedU(f.by))))(allFlicks().find(y=>y.id===x.from))));");
// Learn "N done today": each exercise counts once, and it starts again every day
change("r4: Learn done today counts once per exercise per day", "if(UI.ex[id]==null){ UI.ex[id]=+i; S.exDone=(S.exDone||0)+1; }",
  "if(UI.ex[id]==null){ UI.ex[id]=+i; const d=new Date().toDateString(); if(S.exDay!==d){ S.exDay=d; S.exIds=[]; } S.exIds=S.exIds||[]; if(!S.exIds.includes(id)) S.exIds.push(id); S.exDone=S.exIds.length; }");
change("r4: Learn done today shows today only", "<span>${S.exDone||0} done today</span>", "<span>${S.exDay===new Date().toDateString()?S.exDone||0:0} done today</span>");
// French: no guessed gender
change("r4 fr: get seen first", "|Sois vu en premier|", "|Passe en tête|");
change("r4 fr: only you", "|Toi seul peux voir ceci|", "|Visible uniquement par toi|");
change("r4 fr: collections", "Toi seul vois tes collections.|", "Tes collections ne sont visibles que par toi.|");
change("r4 fr: tour", "Touche Suivant quand tu es prêt.", "Touche Suivant quand tu veux.");
change("r4 fr: stuck", "|Bloqué ? Touche Traduire sous la légende.|", "|Un doute ? Touche Traduire sous la légende.|");
change("r4 fr: paid", "Enseigne ta langue et sois payé pour tes cours", "Enseigne ta langue et reçois un paiement pour tes cours");
change("r4 fr: experience", "|Ton expérience d’enseignant|", "|Ton expérience d’enseignement|");
// CSS
change("r4: CSS", "</style>", `/* r4: City chips readable in dark mode */
.citych button{background:var(--chip)!important;color:var(--ink)!important;border-color:var(--line)!important}
.citych button.on{background:var(--ink)!important;color:var(--bg)!important;border-color:var(--ink)!important}
/* r4: comment action row never breaks words letter by letter */
.cact{flex-wrap:wrap;row-gap:4px}.cact>*{white-space:nowrap;flex-shrink:0;word-break:normal!important;overflow-wrap:normal!important}
.cact svg{flex-shrink:0}.cmt>.ibtn{flex-shrink:0;white-space:nowrap}
/* r4: big text Flicks stop above the name and caption, and shrink on small phones */
.ptext .ptxt{bottom:calc(230px + var(--sa-bottom,0px));overflow:hidden}
.ptext .ptxt .big{font-size:clamp(22px,7.4vw,34px)!important;line-height:1.18}
/* r4: "Tap for sound" sits on the right, clear of the post-type tag (and below the Learn language chips) */
.muteh{left:auto!important;inset-inline-start:auto!important;inset-inline-end:68px}
.post.lx .muteh{top:166px!important}
/* r4: group call buttons: labels may use two short lines instead of being cut ("Haut…"), smaller circles on small phones, every tile has a background */
.fbar small{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;line-height:1.15;font-size:10px!important;hyphens:auto;overflow-wrap:anywhere}
@media (max-width:380px){.fbar button>svg,.fbar button>b{width:40px!important;height:40px!important;padding:10px!important}}
.ftile{background-color:rgba(255,255,255,.08)}
/* r4: Learn cards use the space down to the tab bar (they have no caption or comment bar) */
.post.lx .lxin{bottom:calc(78px + var(--sa-bottom,0px))!important}
/* r4: Plans on short phones: the whole page scrolls, only the Start button stays pinned at the bottom */
@media (max-height:740px){
.screen:has(> .pad [data-a=restore]){overflow-y:auto;scrollbar-width:none}
.screen:has(> .pad [data-a=restore])>.scroll{flex:none!important;overflow:visible!important}
.screen:has(> .pad [data-a=restore])>.pad{display:contents}
.screen:has(> .pad [data-a=restore])>.pad>.btn{position:sticky;bottom:calc(10px + var(--sa-bottom,0px));z-index:3;margin:0 16px;width:auto}
.screen:has(> .pad [data-a=restore])>.pad>.finep,.screen:has(> .pad [data-a=restore])>.pad>.linkrow{margin-left:16px!important;margin-right:16px!important}
.screen:has(> .pad [data-a=restore])>.pad>.linkrow{padding-bottom:calc(16px + var(--sa-bottom,0px))}
.screen:has(> .pad [data-a=restore])>.top{position:sticky;top:0;z-index:4;background:var(--bg)}
}
@media (max-width:359px){.screen:has(> .pad [data-a=restore]) .golive>span:last-child{display:none}}
</style>`);
// dynamic texts (RX + PAT)
change("r4: RX", "[/^10 min left in this (room|live)$/,'w10a']",
  "[/^([\\d.,\\s\\u202f\\u00a0]+) more to your first cash-out$/,'mfc'],[/^([\\d.,\\s\\u202f\\u00a0]+) pending · gifts unlock after 14 days$/,'pnd'],[/^(\\S+) sent you an? (.+)$/,'sentu'],[/^Cash-out (.+) \\(demo\\)$/,'cashd'],[/^Save (\\d+)%$/,'savep'],[/^(\\S+) is calling$/,'iscall'],[/^10 min left in this (room|live)$/,'w10a']");
change("r4: PAT", "w10a:{fr:'Plus que 10 min dans ce salon'",
  "mfc:{fr:'Encore $1 avant ton premier retrait',es:'Te faltan $1 para tu primer retiro',pt:'Faltam $1 para o primeiro saque',de:'Noch $1 bis zur ersten Auszahlung',it:'Ancora $1 per il primo prelievo',ja:'初回の換金まであと$1',ar:'تبقّى \\u2068$1\\u2069 على أول سحب'},pnd:{fr:'$1 en attente · les cadeaux se débloquent après 14 jours',es:'$1 pendientes · los regalos se liberan a los 14 días',pt:'$1 pendentes · os presentes liberam após 14 dias',de:'$1 ausstehend · Geschenke werden nach 14 Tagen frei',it:'$1 in attesa · i regali si sbloccano dopo 14 giorni',ja:'保留中 $1 · ギフトは14日後に使えます',ar:'\\u2068$1\\u2069 قيد الانتظار · تُتاح الهدايا بعد 14 يومًا'},sentu:{fr:'$1 t’a offert : $2',es:'$1 te regaló: $2',pt:'$1 te deu: $2',de:'$1 hat dir geschenkt: $2',it:'$1 ti ha regalato: $2',ja:'$1から$2が届きました',ar:'هدية من $1: $2'},cashd:{fr:'Retrait $1 (démo)',es:'Retiro $1 (demo)',pt:'Saque $1 (demo)',de:'Auszahlung $1 (Demo)',it:'Prelievo $1 (demo)',ja:'換金 $1（デモ）',ar:'سحب $1 (تجريبي)'},savep:{fr:'Économise $1 %',es:'Ahorra $1 %',pt:'Economize $1%',de:'Spare $1 %',it:'Risparmia $1%',ja:'$1%お得',ar:'وفّر $1%'},iscall:{fr:'$1 t’appelle',es:'$1 te está llamando',pt:'$1 está ligando',de:'$1 ruft an',it:'$1 ti sta chiamando',ja:'$1から着信',ar:'$1 يتصل بك'},w10a:{fr:'Plus que 10 min dans ce salon'");
change("r4: gift name translated in 'sent you a'", "if(k==='sentg') b=trs(b,LIDX[L])||b;",
  "if(k==='sentg') b=trs(b,LIDX[L])||b; if(k==='sentu'){ const mm=b.match(/^(.*?)(\\s*[\\p{Extended_Pictographic}].*)?$/u); b=(trs(mm[1],LIDX[L])||mm[1])+(mm[2]||''); }");
change("r4: translations", "See everyone|Voir tout le monde|Ver a todos|Ver todo mundo|Alle ansehen|Vedi tutti|全員を見る|عرض الجميع\n",
  "See everyone|Voir tout le monde|Ver a todos|Ver todo mundo|Alle ansehen|Vedi tutti|全員を見る|عرض الجميع\n" + [
  "Turn 100 Diamonds into 100 coins|Convertir 100 Diamants en 100 pièces|Convertir 100 Diamantes en 100 monedas|Converter 100 Diamantes em 100 moedas|100 Diamanten in 100 Münzen tauschen|Converti 100 Diamanti in 100 monete|ダイヤ100を100コインに交換|حوّل 100 ماسة إلى 100 عملة",
  "18+ · up to 2 cash-outs a month · EU, UK and Switzerland · paid by our payout partner|18+ · jusqu’à 2 retraits par mois · UE, Royaume-Uni et Suisse · payé par notre partenaire de paiement|18+ · hasta 2 retiros al mes · UE, Reino Unido y Suiza · lo paga nuestro socio de pagos|18+ · até 2 saques por mês · UE, Reino Unido e Suíça · pago pelo nosso parceiro de pagamentos|18+ · bis zu 2 Auszahlungen im Monat · EU, Großbritannien und Schweiz · über unseren Zahlungspartner|18+ · fino a 2 prelievi al mese · UE, Regno Unito e Svizzera · pagato dal nostro partner di pagamento|18歳以上 · 月2回まで換金可 · EU・英国・スイス · 決済パートナーが支払い|18+ · حتى سحبين في الشهر · الاتحاد الأوروبي والمملكة المتحدة وسويسرا · يدفعها شريك الدفع لدينا",
  "Demo: Kenji sends you a Rocket 🚀 (+250)|Démo : Kenji t’offre une Fusée 🚀 (+250)|Demo: Kenji te regala un Cohete 🚀 (+250)|Demo: Kenji te dá um Foguete 🚀 (+250)|Demo: Kenji schenkt dir eine Rakete 🚀 (+250)|Demo: Kenji ti regala un Razzo 🚀 (+250)|デモ：Kenjiからロケット 🚀（+250）|تجريبي: Kenji يهديك صاروخًا 🚀 (+250)",
  "Beta demo · no money is paid out|Démo bêta · aucun argent n’est versé|Demo beta · no se paga dinero|Demo beta · nenhum dinheiro é pago|Beta-Demo · es wird kein Geld ausgezahlt|Demo beta · nessun pagamento reale|ベータ版デモ · 実際の支払いはありません|نسخة تجريبية · لا تُدفع أي أموال",
  "Welcome tour reward|Récompense de la visite guidée|Premio del tour de bienvenida|Recompensa do tour de boas-vindas|Belohnung für die Tour|Premio del tour di benvenuto|ウェルカムツアーの特典|مكافأة الجولة الترحيبية",
  "Boost now|Booster maintenant|Impulsar ahora|Impulsionar agora|Jetzt boosten|Metti in evidenza ora|今すぐブースト|عزّز الآن",
  "Photo added|Photo ajoutée|Foto añadida|Foto adicionada|Foto hinzugefügt|Foto aggiunta|写真を追加しました|تمت إضافة الصورة",
  "we check every photo|nous vérifions chaque photo|revisamos cada foto|verificamos cada foto|wir prüfen jedes Foto|controlliamo ogni foto|すべての写真を確認しています|نراجع كل صورة",
  "We check every photo|Nous vérifions chaque photo|Revisamos cada foto|Verificamos cada foto|Wir prüfen jedes Foto|Controlliamo ogni foto|すべての写真を確認しています|نراجع كل صورة",
  "Apple purchase|Achat Apple|Compra de Apple|Compra Apple|Apple-Kauf|Acquisto Apple|Appleでの購入|شراء عبر Apple",
  "Invite to Duo|Inviter en Duo|Invitar a Duo|Convidar para Duo|Zum Duo einladen|Invita al Duo|Duoに招待|ادعُ إلى Duo",
  "Say your name, where you’re from and what you teach|Dis ton prénom, d’où tu viens et ce que tu enseignes|Di tu nombre, de dónde eres y qué enseñas|Diga seu nome, de onde você é e o que ensina|Sag deinen Namen, woher du kommst und was du unterrichtest|Di’ il tuo nome, da dove vieni e cosa insegni|名前、出身、教えている言語を話してね|قل اسمك ومن أين أنت وماذا تدرّس",
  "Pick your country|Choisis ton pays|Elige tu país|Escolha seu país|Wähle dein Land|Scegli il tuo paese|国を選んでね|اختر بلدك",
  "Record your intro to continue|Enregistre ta présentation pour continuer|Graba tu presentación para continuar|Grave sua apresentação para continuar|Nimm deine Vorstellung auf, um weiterzumachen|Registra la presentazione per continuare|続けるには自己紹介を録画してね|سجّل تعريفك للمتابعة",
  "Pick what you teach, the levels and the lesson types|Choisis ce que tu enseignes, les niveaux et les types de cours|Elige qué enseñas, los niveles y los tipos de clase|Escolha o que ensina, os níveis e os tipos de aula|Wähle, was du unterrichtest, die Niveaus und die Kursarten|Scegli cosa insegni, i livelli e i tipi di lezione|教える言語・レベル・レッスンの種類を選んでね|اختر ما تدرّسه والمستويات وأنواع الدروس",
  "Add your years of teaching and a qualification|Indique tes années d’enseignement et un diplôme|Indica tus años de enseñanza y una titulación|Informe seus anos de ensino e uma qualificação|Gib deine Unterrichtsjahre und eine Qualifikation an|Indica gli anni di insegnamento e una qualifica|指導年数と資格を入力してね|أضف سنوات التدريس ومؤهلًا",
  "Confirm your identity to continue|Confirme ton identité pour continuer|Confirma tu identidad para continuar|Confirme sua identidade para continuar|Bestätige deine Identität, um weiterzumachen|Conferma la tua identità per continuare|続けるには本人確認をしてね|أكّد هويتك للمتابعة",
  "Add your payout account to continue|Ajoute ton compte de versement pour continuer|Añade tu cuenta de cobro para continuar|Adicione sua conta de recebimento para continuar|Füge dein Auszahlungskonto hinzu, um weiterzumachen|Aggiungi il conto per i pagamenti per continuare|続けるには受取口座を追加してね|أضف حساب الاستلام للمتابعة",
  "Tick every promise to send your application|Coche chaque engagement pour envoyer ta candidature|Marca cada compromiso para enviar tu solicitud|Marque cada compromisso para enviar sua candidatura|Hake jedes Versprechen ab, um deine Bewerbung zu senden|Spunta ogni impegno per inviare la candidatura|申請するにはすべての約束にチェックしてね|حدّد كل التعهدات لإرسال طلبك",
  "Email|E-mail|Correo|E-mail|E-Mail|Email|メール|البريد الإلكتروني",
  "Add a short bio|Ajoute une courte bio|Añade una breve biografía|Adicione uma bio curta|Füge eine kurze Bio hinzu|Aggiungi una breve bio|短い自己紹介を追加|أضف نبذة قصيرة",
  "No gifts yet this month|Pas encore de cadeaux ce mois-ci|Aún no hay regalos este mes|Ainda sem presentes este mês|Diesen Monat noch keine Geschenke|Ancora nessun regalo questo mese|今月のギフトはまだありません|لا هدايا بعد هذا الشهر",
  "This Flick isn’t available.|Ce Flick n’est pas disponible.|Este Flick no está disponible.|Este Flick não está disponível.|Dieser Flick ist nicht verfügbar.|Questo Flick non è disponibile.|このFlickは表示できません。|هذا الـFlick غير متاح.",
  "Use “Clear cache” below to free up space|Utilise « Vider le cache » plus bas pour libérer de l’espace|Usa «Borrar caché» abajo para liberar espacio|Use “Limpar cache” abaixo para liberar espaço|Nutze unten „Cache leeren“, um Platz zu schaffen|Usa “Svuota cache” qui sotto per liberare spazio|下の「キャッシュを消去」で空き容量を増やせます|استخدم «مسح ذاكرة التخزين» أدناه لتحرير المساحة",
  ].join("\n") + "\n");

// ── Round 4 audit fixes, batch B (27 Nov): Chats ──
// chat list shows the real time of the last message (it always said "now" or "today")
change("r4c: chat list time helper", "function vDiscover(){",
  "function lastWhen(msgs,unread){ const x=[...(msgs||[])].reverse().find(m=>m&&m.at); if(!x) return unread?'now':'today'; const d=new Date(x.at), n=new Date(), p=v=>String(v).padStart(2,'0'); if(n-d<60000) return 'now'; const day=v=>new Date(v.getFullYear(),v.getMonth(),v.getDate()).getTime(), dd=Math.round((day(n)-day(d))/864e5); if(dd<=0) return p(d.getHours())+':'+p(d.getMinutes()); if(dd===1) return 'Yesterday'; if(dd<7) return dayFmt(d,{weekday:'short'}); return dayFmt(d,{day:'numeric',month:'short'}); }\nfunction vDiscover(){");
change("r4c: 1-to-1 row time", "<small>${c.unread?'now':'today'}</small>", "<small>${lastWhen(c.msgs,c.unread)}</small>");
change("r4c: group row time", "<small>${g.unread?'now':'today'}</small>", "<small>${lastWhen(g.msgs,g.unread)}</small>");
// calls ring first: "Calling…" until the other person answers; no answer after 15 s if they're offline
change("r4c: outgoing call rings first", "UI.call={id,type,sec:0,spk:type==='video',muted:false}; clearInterval(UI.callT); UI.callT=setInterval(()=>{ if(!UI.call) return; UI.call.sec++;",
  "UI.call={id,type,sec:0,spk:type==='video',muted:false,ring:true,rt:0}; clearInterval(UI.callT); UI.callT=setInterval(()=>{ if(!UI.call) return; if(UI.call.ring){ const C=UI.call; C.rt++; const t0=document.getElementById('calltm'); if(C.rt>=(P[C.id].online?3:15)){ if(P[C.id].online){ C.ring=false; C.sec=0; render(); } else act0('endcall','noans'); } else if(t0) t0.textContent=TX('Calling…'); return; } UI.call.sec++;");
change("r4c: call screen says Calling…", "<span id=\"calltm\">${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}",
  "<span id=\"calltm\">${UI.call.ring?'Calling…':Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}");
change("r4c: no answer / cancelled call", "case 'endcall': { clearInterval(UI.callT); if(!UI.call) break;",
  "case 'endcall': { clearInterval(UI.callT); if(!UI.call) break; if(v==='noans'||UI.call.ring){ const who=UI.call.id, na=v==='noans'; UI.call=null; const c=S.chats[who]||(S.chats[who]={msgs:[],unread:0}); c.msgs.push({f:'tip',t:na?'📞 No answer':'📞 Call cancelled',at:Date.now()}); if(!callResumeRoom()) render(); toast(na?'No answer · Try again later':'Call cancelled'); break; }");
// delete for everyone also clears its quote in replies and the correction made on it
change("r4c: delete for everyone clears quotes and corrections", "if(how==='all'){ m.del=true; m.t=''; }",
  "if(how==='all'){ const old=m.t; m.del=true; m.t=''; S.chats[cid].msgs.forEach(x=>{ if(x&&x.re&&+x.re.i===+ii){ x.re.sn=['This message is no longer here','']; x.re.t=''; } }); S.chats[cid].msgs=S.chats[cid].msgs.filter(x=>!(x&&x.f==='fix'&&old&&x.wrong===old)); }");
// demo replies only "correct" something that is really wrong (it added " !" with an unrelated tip)
change("r4c: demo correction only when it fixes something", "if(n%2===1&&mine&&mine.t&&mine.t.length>8&&S.corr) c.msgs.push({f:'fix',wrong:mine.t,right:mine.t.replace(/^./,x=>x.toUpperCase()).replace(/[.!?]*$/,'')+' !',note:TIPS[n%TIPS.length],by:id});",
  "if(n%2===1&&mine&&mine.t&&mine.t.length>8&&S.corr&&/^[a-zà-ÿ]/.test(mine.t)) c.msgs.push({f:'fix',wrong:mine.t,right:mine.t.replace(/^./,x=>x.toUpperCase()),note:'Start a sentence with a capital letter.',by:id});");
// French: "Sourdine" reads better than "Muet" on the swipe button
change("r4c fr: mute", "\nMute|Muet|", "\nMute|Sourdine|");
// Arabic: Latin names, previews and titles keep their own direction (cut at the right end, punctuation in place)
change("r4c: CSS", "</style>", `.n .nn,.b .m>span,.m .nt,.srch b,.srres b,.nb .t,.rquote .nt,#corr-t,#corr-n,.reqq{unicode-bidi:plaintext}
</style>`);
change("r4c: translations", "Add a short bio|", [
  "Online partners|Partenaires en ligne|Compañeros en línea|Parceiros online|Partner online|Partner online|オンラインのパートナー|شركاء متصلون",
  "Create a group|Créer un groupe|Crear un grupo|Criar um grupo|Gruppe erstellen|Crea un gruppo|グループを作成|أنشئ مجموعة",
  "Say hi 👋|Dis bonjour 👋|Saluda 👋|Diga oi 👋|Sag hallo 👋|Saluta 👋|あいさつしよう 👋|قل مرحبًا 👋",
  "Leave call|Quitter l’appel|Salir de la llamada|Sair da chamada|Anruf verlassen|Esci dalla chiamata|通話を退出|مغادرة المكالمة",
  "Flip camera|Retourner la caméra|Girar cámara|Virar câmera|Kamera wechseln|Gira fotocamera|カメラを切り替え|قلب الكاميرا",
  "e.g. Spanish Sunday club|ex. Club espagnol du dimanche|p. ej. Club de español del domingo|ex.: Clube de espanhol de domingo|z. B. Spanisch-Sonntagsclub|es. Club di spagnolo della domenica|例：日曜スペイン語クラブ|مثال: نادي الإسبانية يوم الأحد",
  "Calling…|Appel en cours…|Llamando…|Chamando…|Anruf läuft…|Chiamata in corso…|発信中…|جارٍ الاتصال…",
  "📞 No answer|📞 Pas de réponse|📞 Sin respuesta|📞 Sem resposta|📞 Keine Antwort|📞 Nessuna risposta|📞 応答なし|📞 لا رد",
  "📞 Call cancelled|📞 Appel annulé|📞 Llamada cancelada|📞 Chamada cancelada|📞 Anruf abgebrochen|📞 Chiamata annullata|📞 通話をキャンセル|📞 أُلغيت المكالمة",
  "No answer|Pas de réponse|Sin respuesta|Sem resposta|Keine Antwort|Nessuna risposta|応答なし|لا رد",
  "Try again later|Réessaie plus tard|Inténtalo más tarde|Tente mais tarde|Versuch es später noch mal|Riprova più tardi|あとでもう一度かけてね|حاول لاحقًا",
  "Call cancelled|Appel annulé|Llamada cancelada|Chamada cancelada|Anruf abgebrochen|Chiamata annullata|通話をキャンセルしました|أُلغيت المكالمة",
  "Start a sentence with a capital letter.|Commence une phrase par une majuscule.|Empieza la frase con mayúscula.|Comece a frase com letra maiúscula.|Beginne einen Satz mit einem Großbuchstaben.|Inizia la frase con la maiuscola.|文の最初は大文字にしよう。|ابدأ الجملة بحرف كبير.",
  "This message is no longer here|Ce message n’est plus là|Este mensaje ya no está|Esta mensagem não está mais aqui|Diese Nachricht ist nicht mehr da|Questo messaggio non c’è più|このメッセージは削除されました|لم تعد هذه الرسالة موجودة",
  "Yesterday|Hier|Ayer|Ontem|Gestern|Ieri|昨日|أمس",
  ].join("\n") + "\nAdd a short bio|");

// r4: search boxes keep their own keyboard "Search" key; the white "Done" pill sat on top of the filter chips
change("r4: no top Done on search boxes", "const barPlace=(a,pr)=>{ bx.hidden=true;", "const barPlace=(a,pr)=>{ bx.hidden=true; if(a.getAttribute('enterkeyhint')==='search'||/^(gq|fq|shq|city-q)$/.test(a.id)){ tpOff(); return; }");
// ── Round 4 audit fixes, batch C (27 Nov): Rooms and lives ──
// host banners one at a time: a raised hand comes first, the "Only N here · Boost" bar waits (together they pushed the comment box off small screens)
change("r4r: one host banner at a time", "${host&&r.count>1&&r.count<10&&!boostLeft('room',r.id)", "${host&&!R.req&&r.count>1&&r.count<10&&!boostLeft('room',r.id)");
// live host: the "No one here yet" card sits under the LIVE row and goes away as soon as people arrive
change("r4r: live empty card below the LIVE row", "<div style=\"position:absolute;left:0;right:0;top:110px;z-index:6\">${emptyCard('live',L.id)}</div>", "<div style=\"position:absolute;left:0;right:0;top:158px;z-index:6\">${emptyCard('live',L.id)}</div>");
change("r4r: live empty card leaves when viewers arrive", "const tp=document.getElementById('ltops'); if(tp) tp.innerHTML=topsHtml();",
  "const tp=document.getElementById('ltops'); if(tp) tp.innerHTML=topsHtml(); if(L.viewers>1) document.querySelectorAll('.stream .emptycard').forEach(e=>{ const w=e.parentElement; (w&&w.style.position==='absolute'?w:e).remove(); });");
// own room with nobody on stage: the gift button no longer says "To Camille"
change("r4r: gift in your own empty room", "data-a=\"gift-open\" data-v=\"${host?(r.speakers[0]||'camille'):r.host}\"",
  "${host&&!r.speakers[0]?'data-a=\"toast\" data-v=\"No one on stage to gift yet\"':'data-a=\"gift-open\" data-v=\"'+(host?r.speakers[0]:r.host)+'\"'}");
// co-host requests: one at a time (a second one silently cancelled the first)
change("r4r: co-host request one at a time (talk)", "if(coList(r).length>=2){ toast('2 co-hosts max · remove one first'); break; }\n        R.coPend=id;",
  "if(coList(r).length>=2){ toast('2 co-hosts max · remove one first'); break; }\n        if(R.coPend&&R.coPend!==id&&P[R.coPend]){ toast('Wait for '+P[R.coPend].name+' to answer first'); break; }\n        R.coPend=id;");
change("r4r: co-host request one at a time (live)", "if(R.coPend===v){ toast('Waiting for '+P[v].name+' to accept'); break; }\n      R.coPend=v;",
  "if(R.coPend===v){ toast('Waiting for '+P[v].name+' to accept'); break; }\n      if(R.coPend&&P[R.coPend]){ toast('Wait for '+P[R.coPend].name+' to answer first'); break; }\n      R.coPend=v;");
// viewers sheet: guests can now use their camera
{ const rows = [["Invite one viewer to talk with you. Voice only, they have to accept.","Invite up to 3 viewers to talk with you. They have to accept first."],
  ["Invite une personne à parler avec toi. Voix seulement, elle doit accepter.","Invite jusqu’à 3 personnes à parler avec toi. Elles doivent d’abord accepter."],
  ["Invita a una persona a hablar contigo. Solo voz, tiene que aceptar.","Invita hasta a 3 personas a hablar contigo. Primero tienen que aceptar."],
  ["Convide uma pessoa para falar com você. Só voz, ela precisa aceitar.","Convide até 3 pessoas para falar com você. Elas precisam aceitar antes."],
  ["Lade eine Person ein, mit dir zu sprechen. Nur Stimme, sie muss zustimmen.","Lade bis zu 3 Personen ein, mit dir zu sprechen. Sie müssen zuerst zustimmen."],
  ["Invita una persona a parlare con te. Solo voce, deve accettare.","Invita fino a 3 persone a parlare con te. Prima devono accettare."],
  ["視聴者を1人招待して話せます。音声のみで、相手の承認が必要です。","視聴者を最大3人招待して話せます。相手の承認が必要です。"],
  ["ادعُ شخصًا واحدًا للتحدث معك. صوت فقط، ويجب أن يوافق.","ادعُ حتى 3 أشخاص للتحدث معك. يجب أن يوافقوا أولًا."]];
  for (const [a,b] of rows) { const n = html.split(a).length - 1; if (n < 1) throw new Error('r4r viewers text: ' + a); html = html.split(a).join(b); }
  applied.push('r4r: viewers sheet wording (guests, camera allowed)'); }
// French: "tu" everywhere
change("r4r fr: notice", "|Dites à quoi sert ce salon. Débutants bienvenus ? On parle lentement ?|", "|Dis à quoi sert ce salon. Débutants bienvenus ? On parle lentement ?|");
change("r4r fr: 2 min", "|Plus que 2 min · dites au revoir 👋|", "|Plus que 2 min · dis au revoir 👋|");
change("r4r fr: check in", "|Pointez chaque jour|", "|Pointe chaque jour|");
change("r4r fr: tasks", "|Faites les missions du salon pour monter de niveau|", "|Fais les missions du salon pour monter de niveau|");
change("r4r fr: rate", "|TalkAmigo vous plaît ?|", "|TalkAmigo te plaît ?|");
change("r4r fr: star", "|Touchez une étoile pour la noter dans l’App Store.|", "|Touche une étoile pour noter l’app dans l’App Store.|");
change("r4r fr: 5 languages", "|Apprenez jusqu’à 5 langues|", "|Apprends jusqu’à 5 langues|");
change("r4r fr: mute", "Vous pouvez toujours discuter, et la personne n’est pas prévenue.|", "Tu peux toujours discuter, et la personne n’est pas prévenue.|");
// CSS
change("r4r: CSS", "</style>", `/* r4r: the Host tag in a full-screen live with guests sits at the bottom of the tile (the LIVE chip covered it) */
.stream:not(.framed) .lthost{top:auto!important;bottom:8px}
/* r4r: the "Your room is running" bar never hides the last item of a tab */
#phone:has(.awaybar) .withtabs{padding-bottom:calc(150px + var(--sa-bottom,0px))!important}
/* r4r: subtitles keep their own text direction (Arabic cut them at the wrong end) */
.tcc,.tcc *,.lsub,#lsub{unicode-bidi:plaintext}
/* r4r: long comment-box hints end with "…" instead of being cut mid-word */
#lc-input,#rc-input,#cmt{text-overflow:ellipsis}
</style>`);
change("r4r: RX", "[/^10 min left in this (room|live)$/,'w10a']", "[/^Wait for (\\S+) to answer first$/,'waitans'],[/^10 min left in this (room|live)$/,'w10a']");
change("r4r: PAT", "w10a:{fr:'Plus que 10 min dans ce salon'", "waitans:{fr:'Attends la réponse de $1 d’abord',es:'Espera primero la respuesta de $1',pt:'Espere a resposta de $1 primeiro',de:'Warte zuerst auf die Antwort von $1',it:'Aspetta prima la risposta di $1',ja:'まず$1の返事を待ってね',ar:'انتظر رد $1 أولًا'},w10a:{fr:'Plus que 10 min dans ce salon'");
change("r4r: translations", "Add a short bio|", [
  "End your live?|Terminer ton live ?|¿Terminar tu directo?|Encerrar sua live?|Live beenden?|Terminare la tua live?|ライブを終了しますか？|إنهاء البث؟",
  "Live time|Durée du live|Duración del directo|Tempo de live|Live-Dauer|Durata della live|配信時間|مدة البث",
  "Viewers|Spectateurs|Espectadores|Espectadores|Zuschauer|Spettatori|視聴者|المشاهدون",
  "Diamonds earned|Diamants gagnés|Diamantes ganados|Diamantes ganhos|Verdiente Diamanten|Diamanti guadagnati|獲得したダイヤ|الماسات المكتسبة",
  "Keep going|Continuer|Seguir|Continuar|Weitermachen|Continua|続ける|تابع",
  "It’s quiet in here… for now|C’est calme ici… pour l’instant|Esto está tranquilo… por ahora|Está tranquilo por aqui… por enquanto|Hier ist es ruhig… noch|È tutto tranquillo… per ora|今はまだ静かです…|الهدوء يعمّ هنا… حتى الآن",
  "No one on stage to gift yet|Personne sur scène à qui offrir un cadeau pour l’instant|Aún no hay nadie en el escenario para regalar|Ainda não há ninguém no palco para presentear|Noch niemand auf der Bühne zum Beschenken|Ancora nessuno sul palco a cui regalare|ギフトを贈れる人がまだステージにいません|لا أحد على المنصة لإهدائه بعد",
  "They have to accept first.|La personne doit d’abord accepter.|Primero tiene que aceptar.|A pessoa precisa aceitar primeiro.|Die Person muss zuerst zustimmen.|Prima deve accettare.|相手の承認が必要です。|يجب أن يوافق الشخص أولًا.",
  ].join("\n") + "\nAdd a short bio|");
// "Be the first to start a room/live." was one English string with a variable
change("r4r: empty list second line", "<span class=\"muted\" style=\"font-size:14px\">Be the first to start a ${what}.</span>", "<span class=\"muted\" style=\"font-size:14px\">${what==='live'?'Be the first to go live.':'Be the first to open a room.'}</span>");
change("r4r: translations 2", "Add a short bio|", "Be the first to go live.|Sois le premier ou la première à lancer un live.|Sé la primera persona en hacer un directo.|Seja a primeira pessoa a fazer uma live.|Starte das erste Live.|Sii il primo a andare in live.|最初のライブを始めよう。|كن أول من يبدأ بثًا.\nBe the first to open a room.|Ouvre le premier salon.|Abre la primera sala.|Abra a primeira sala.|Öffne den ersten Raum.|Apri la prima stanza.|最初のルームを開こう。|افتح أول غرفة.\nAdd a short bio|");

// ── Founder, 27 Nov: while you host a live, calls don't interrupt it ──
// Incoming calls become a quiet "Missed call" in that chat (no ringing over your live); starting a call asks you to end the live first.
const liveHostJs = "(()=>{ const R0=UI.room; if(!R0||R0.kind!=='live') return false; const L0=S.lives.find(x=>x.id===R0.id); return !!(L0&&L0.mine&&!L0.away); })()";
change("busy while hosting a live: incoming calls",
  "function incomingCall(who,type){ if(!who||!P[who]||UI.call||UI.gcall||UI.inCall||isBlocked(who)) return false;",
  "function incomingCall(who,type){ if(!who||!P[who]||UI.call||UI.gcall||UI.inCall||isBlocked(who)) return false; if(" + liveHostJs + "){ const c=S.chats[who]||(S.chats[who]={msgs:[],unread:0}); c.msgs.push({f:'tip',t:'📞 Missed '+(type==='video'?'video':'voice')+' call',at:Date.now()}); c.unread=(c.unread||0)+1; save(); return false; }");
change("busy while hosting a live: outgoing calls",
  "stopSnd(); callPauseRoom(); UI.call={id,type,sec:0,",
  "if(" + liveHostJs + "){ toast('You’re live · End your live to call'); break; } stopSnd(); callPauseRoom(); UI.call={id,type,sec:0,");
// ── Founder, 27 Nov: keep the demo activity in your own new room or live, but make it believable ──
// a new room starts with no top gifters; chat lines and gifts only once people are there, at a calmer pace, mostly small gifts
change("own room demo: no top gifters at the start", "top:{tunde:120,lucia:40}", "top:((S.rooms.find(x=>x.id===id)||{}).mine?{}:{tunde:120,lucia:40})");
change("own room demo: calmer chat", "if(R.t%3===0){ R.line++; if(r.mine", "if(R.t%3===0){ if(!r.mine||(r.count>1&&R.t%9===0)) R.line++; if(r.mine");
change("own room demo: fewer, smaller gifts", "if(R.t%8===0){ const k=(R.t/8)%5, g=GIFTS[[1,2,3,1,4][k]]",
  "if(r.mine?R.t%45===0:R.t%8===0){ const k=(r.mine?R.t/45:R.t/8)%5, g=GIFTS[(r.mine?[1,2,1,2,3]:[1,2,3,1,4])[k]]");
change("own live demo: comments only once people watch", "if(R.t%4===0) R.chat.push(LIVECHAT[(R.t/4)%LIVECHAT.length]);",
  "if(L.mine?(L.viewers>1&&R.t%9===0):R.t%4===0) R.chat.push(LIVECHAT[Math.floor(R.t/(L.mine?9:4))%LIVECHAT.length]);");
change("own live demo: fewer, smaller gifts", "if(R.t%7===0){ const k=(R.t/7)%5, g=GIFTS[[1,2,6,3,5][k]]",
  "if(L.mine?R.t%40===0:R.t%7===0){ const k=(L.mine?R.t/40:R.t/7)%5, g=GIFTS[(L.mine?[1,2,1,2,3]:[1,2,6,3,5])[k]]");
change("busy while live: translations", "Add a short bio|", "You’re live · End your live to call|Tu es en live · Termine ton live pour appeler|Estás en directo · Termina el directo para llamar|Você está ao vivo · Encerre a live para ligar|Du bist live · Beende dein Live, um anzurufen|Sei in live · Termina la live per chiamare|配信中です · 通話するには配信を終了してね|أنت في بث مباشر · أنهِ البث لتتصل\nYou’re live|Tu es en live|Estás en directo|Você está ao vivo|Du bist live|Sei in live|配信中です|أنت في بث مباشر\nEnd your live to call|Termine ton live pour appeler|Termina el directo para llamar|Encerre a live para ligar|Beende dein Live, um anzurufen|Termina la live per chiamare|通話するには配信を終了してね|أنهِ البث لتتصل\nAdd a short bio|");

// ── Real accounts (Supabase), roadmap step 2 (founder, 29 Nov 2026) ──────────────────────────────────────────
// "Continue with email" is the first real way in: a 6-digit code by email, then the profile is saved on the server
// (complete_signup after the country step, set_languages after the learning step), with every rule checked there.
// Logging in on a new phone loads the profile from the server. Google, Apple and phone stay as before until they're connected.
const SBCFG = JSON.parse(fs.readFileSync('supabase/app-config.dev.json', 'utf8'));
change("supabase: client in the page", "function authDone(){",
`const SBC={url:${JSON.stringify(SBCFG.url)},key:${JSON.stringify(SBCFG.publishableKey)}};
const SB={
  sess(){ try{ return JSON.parse(localStorage.getItem('ta_sb')||'null'); }catch(e){ return null; } },
  keep(s){ try{ s?localStorage.setItem('ta_sb',JSON.stringify(s)):localStorage.removeItem('ta_sb'); }catch(e){} },
  wrap(j){ return {...j,expires_at:j.expires_at||Math.floor(Date.now()/1000)+(j.expires_in||3600)}; },
  async call(path,o,auth){ o=o||{}; const h={apikey:SBC.key,'Content-Type':'application/json'}; if(auth!==false){ const t=await SB.token(); if(t) h.Authorization='Bearer '+t; }
    let r; try{ r=await fetch(SBC.url+path,{method:o.method||'GET',body:o.body,headers:{...h,...(o.headers||{})}}); }catch(e){ const x=new Error('offline'); x.code='offline'; throw x; }
    const txt=await r.text(); let j=null; try{ j=txt?JSON.parse(txt):null; }catch(e){}
    if(!r.ok){ const x=new Error((j&&(j.message||j.msg||j.error_description||j.error))||('HTTP '+r.status)); x.status=r.status; x.code=(j&&(j.error_code||j.code))||''; throw x; } return j; },
  async token(){ let s=SB.sess(); if(!s) return null; if((s.expires_at||0)*1000-Date.now()<60000){ try{ const j=await SB.call('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:s.refresh_token})},false); s=SB.wrap(j); SB.keep(s); }catch(e){ if(e.status===400||e.status===401) SB.keep(null); return null; } } return s.access_token; },
  sendCode(email){ let lang='en'; try{ lang=appLang(); }catch(e){} return SB.call('/auth/v1/otp',{method:'POST',body:JSON.stringify({email,create_user:true,data:{lang}})},false); },
  async verify(email,token){ const j=await SB.call('/auth/v1/verify',{method:'POST',body:JSON.stringify({type:'email',email,token})},false); const s=SB.wrap(j); SB.keep(s); return s; },
  rpc(fn,args){ return SB.call('/rest/v1/rpc/'+fn,{method:'POST',body:JSON.stringify(args||{})}); },
  async profile(uid){ const r=await SB.call('/rest/v1/profiles?id=eq.'+uid+'&select=*'); return (r&&r[0])||null; },
  langs(uid){ return SB.call('/rest/v1/user_languages?user_id=eq.'+uid+'&select=*&order=position'); },
  async logout(){ try{ await SB.call('/auth/v1/logout',{method:'POST'}); }catch(e){} SB.keep(null); }
};
window.SB=SB;
const LNAME_OF=c=>Object.keys(LCODE).find(k=>LCODE[k]===c)||c;
const langCode=n=>LCODE[n]||String(n||'').slice(0,2).toLowerCase();
function sbErrText(e){ const m=String((e&&e.message)||''); if(e&&e.code==='offline') return 'No connection · Check your internet and try again';
  if(/username_taken/.test(m)) return 'That username was just taken · Pick another one'; if(/username_reserved/.test(m)) return 'That username isn’t available';
  if(/username_/.test(m)) return 'Choose an available username'; if(/under_age/.test(m)) return 'TalkAmigo is 18+';
  if(/name_contact_details/.test(m)) return 'No emails, links or phone numbers in your name'; if(/native_and_learning/.test(m)) return 'A language can’t be both spoken and learned';
  if(/learning_count|native_count/.test(m)) return 'Check your languages and try again';
  if(e&&(e.status===429||/rate limit/i.test(m))) return 'Too many tries · Wait a minute and try again';
  if(/expired|invalid/i.test(m)||(e&&/otp_expired|invalid/.test(e.code))) return 'That code isn’t right or has expired · Check it or ask for a new one';
  return 'Something went wrong · Try again'; }
// username: also ask the server while typing (taken by anyone, reserved names)
function sbUname(u){ clearTimeout(sbUname.t); if(!S.sbUid||!u||u.length<3) return; sbUname.t=setTimeout(()=>{ SB.rpc('username_problem',{u}).then(p=>{ UI.unameSrv={u,p}; if(UI.uname===u||(document.getElementById('ob-user')||{}).value===u) render(); }).catch(()=>{}); },350); }
// after the code: existing account → load it; new → start sign-up
async function sbAfterVerify(s,via){ via=via||'email'; const A=UI.auth||(UI.auth={mode:'signin'}); const uid=s.user&&s.user.id; let p=null; try{ p=await SB.profile(uid); }catch(e){}
  if(p){ const o=acctsLoad(); const hit=Object.values(o).find(a=>a&&a.sbUid===uid); if(S.me.handle&&S.lastAuth&&S.sbUid!==uid) stashAcct();
    if(hit) loadAcct(hit); else if(S.sbUid!==uid) newAcct(via);
    S.sbUid=uid; S.sbProfile=true; S.lastAuth=via; S.links=S.links||{}; S.links[via]=true;
    Object.assign(S.me,{name:p.display_name,handle:p.username,cc:p.country_code,city:p.city||'',bio:p.bio||S.me.bio||''}); S.prefs.showCity=p.show_city;
    try{ const L=await SB.langs(uid)||[]; const nat=L.filter(x=>x.kind==='native').map(x=>LNAME_OF(x.language_code)), lrn=L.filter(x=>x.kind==='learning'); if(nat.length){ S.me.natives=nat; S.me.native=nat[0]; } if(lrn.length){ S.me.langs=lrn.map(x=>LNAME_OF(x.language_code)); S.me.levels={}; lrn.forEach(x=>S.me.levels[LNAME_OF(x.language_code)]=x.level); S.me.learning=S.me.langs[0]; S.me.level=S.me.levels[S.me.learning]; } }catch(e){}
    if(UI.wLang) S.prefs.appLang=UI.wLang; S.signupRec=S.signupRec||{status:'finished'}; S.onboarded=true; S.toured=true; UI.auth=null; S.tab='moments'; S.stack=[]; save(); render(); toast('Welcome back, '+S.me.name+'!'); return; }
  try{ SB.call('/auth/v1/user',{method:'PUT',body:JSON.stringify({data:{lang:appLang()}})}).catch(()=>{}); }catch(e){} A.mode='create'; A.m=via; A.step=null; authDone(); S.sbUid=uid; S.sbProfile=false; S.lastAuth=via; S.authEmail=(UI.auth&&UI.auth.email)||(s.user&&s.user.email)||S.authEmail; save(); }
function authDone(){`);
// the email button, the email screen and the code screen
change("supabase: email provider button", "const PROVIDERS=[", "const PROVIDERS=[['email','Continue with email','<svg viewBox=\"0 0 24 24\" style=\"width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"3\"/><path d=\"M4 7l8 6 8-6\"/></svg>'],");
change("supabase: email button opens the email screen", "case 'auth-with': if(UI.authBusy) return; UI.auth.m=v;",
  "case 'auth-with': if(UI.authBusy) return; UI.auth.m=v; if(v==='email'){ UI.auth.step='email'; UI.focusId='auth-email'; render(); break; }");
change("supabase: email screen", "  if(A.step==='phone') return `",
`  if(A.step==='email'){ const okE=/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test((A.email||'').trim()); return \`<div class="screen pushed obx">\${head(create?'Sign up with your email':'Log in with your email','We’ll email you a 6-digit code. Your email is never shown on your profile.',1)}
    <div class="pad" style="padding-top:24px"><input class="inputbar" id="auth-email" dir="ltr" style="height:54px;font-size:17px" type="email" inputmode="email" autocomplete="email" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="name@example.com" value="\${esc(A.email||'')}"></div>
    <div class="pad" style="padding-top:14px"><div class="glass" style="padding:12px 14px"><div class="trust"><div><i>\${ic('lock')}</i>Only used to log in and keep your account safe</div><div><i>\${ic('ban')}</i>No ads or spam by email, ever</div></div></div></div>
    <div style="flex:1"></div><div class="pad" style="padding-bottom:22px"><button class="btn block" data-a="auth-esend" \${okE&&!busy?'':'disabled'}>\${busy==='send'?'<span class="spin"></span>':'Send code'}</button></div></div>\`; }
  if(A.step==='phone') return \``);
change("supabase: code screen says where the code went", "head('Enter the 6-digit code','Sent to +'+(DIAL[cc]||'44')+' '+esc(fmtPhone(A.phone||''))+' · <button data-a=\"auth-editnum\"",
  "head('Enter the 6-digit code',A.m==='email'?'Sent to '+esc(A.email||'')+' · <button data-a=\"auth-editnum\" style=\"border:0;background:none;padding:0;font:inherit;font-weight:800;color:var(--tint-text)\">Change email</button><br><span style=\"font-size:13px\">Not there? Check your spam folder.</span>':'Sent to +'+(DIAL[cc]||'44')+' '+esc(fmtPhone(A.phone||''))+' · <button data-a=\"auth-editnum\"");
change("supabase: no demo note on the email code", "<span class=\"muted\" style=\"font-size:13px\">Demo: any 6 digits work</span>",
  "<span class=\"muted\" style=\"font-size:13px\">${A.m==='email'?'':'Demo: any 6 digits work'}</span>");
change("supabase: back and change email", "case 'auth-back': if(UI.auth.step==='pick') UI.auth=null; else UI.auth.step=UI.auth.step==='code'?'phone':'pick';",
  "case 'auth-back': if(UI.auth.step==='pick') UI.auth=null; else UI.auth.step=UI.auth.step==='code'?(UI.auth.m==='email'?'email':'phone'):'pick';");
change("supabase: change email", "case 'auth-editnum': UI.auth.step='phone'; UI.focusId='auth-phone';",
  "case 'auth-editnum': UI.auth.step=UI.auth.m==='email'?'email':'phone'; UI.focusId=UI.auth.m==='email'?'auth-email':'auth-phone';");
change("supabase: send the email code", "case 'auth-send': {",
`case 'auth-esend': { const A=UI.auth; if(!A||UI.authBusy) break; const el=document.getElementById('auth-email'); if(el) A.email=el.value.trim(); const em=(A.email||'').toLowerCase(); if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(em)){ toast('Enter a valid email address'); break; }
      A.email=em; UI.authBusy='send'; render(); SB.sendCode(em).then(()=>{ UI.authBusy=null; if(!UI.auth) return; A.step='code'; A.code=''; A.resendAt=Date.now()+60000; UI.focusId='auth-code'; render(); toast('Code sent · Check your email'); }).catch(e=>{ UI.authBusy=null; render(); toast(sbErrText(e),5000); }); break; }
    case 'auth-send': {`);
change("supabase: resend the email code", "case 'auth-resend': UI.auth.resendAt=Date.now()+30000; UI.auth.code=''; render(); toast('New code sent'); break;",
  "case 'auth-resend': if(UI.auth&&UI.auth.m==='email'){ const A=UI.auth; A.resendAt=Date.now()+60000; A.code=''; render(); SB.sendCode(A.email).then(()=>toast('New code sent · Check your email')).catch(e=>toast(sbErrText(e),5000)); break; } UI.auth.resendAt=Date.now()+30000; UI.auth.code=''; render(); toast('New code sent'); break;");
change("supabase: check the email code", "case 'auth-verify': { if(!UI.auth||UI.authBusy) break; if(!/^\\d{6}$/.test(UI.auth.code||'')){ toast('Enter the 6-digit code'); return; }",
  "case 'auth-verify': { if(!UI.auth||UI.authBusy) break; if(!/^\\d{6}$/.test(UI.auth.code||'')){ toast('Enter the 6-digit code'); return; } if(UI.auth.m==='email'){ const A=UI.auth; UI.authBusy='code'; render(); SB.verify(A.email,A.code).then(s=>{ UI.authBusy=null; return sbAfterVerify(s); }).catch(e=>{ UI.authBusy=null; if(UI.auth){ UI.auth.code=''; UI.focusId='auth-code'; } render(); toast(sbErrText(e),5000); }); break; }");
// username: server check while typing; taken/reserved anywhere shows as taken
change("supabase: username typed → ask the server", "id==='ob-user'){ const c=e.target.value.toLowerCase().replace(/\\s/g,''); UI.uname=c;",
  "id==='ob-user'){ const c=e.target.value.toLowerCase().replace(/\\s/g,''); UI.uname=c; sbUname(c);");
change("supabase: username check includes the server answer", "function userCheck(u){ if(!u) return {ok:false,msg:''};",
  "function userCheck(u){ if(!u) return {ok:false,msg:''}; if(S.sbUid&&UI.unameSrv&&UI.unameSrv.u===u&&UI.unameSrv.p&&!(S.sbProfile&&u===S.me.handle)){ const p=UI.unameSrv.p; if(p==='taken'||p==='reserved') return {ok:false,taken:true,msg:'@'+u+' is taken. Try one of these:'}; if(p==='too_long') return {ok:false,msg:'20 characters max'}; }");
// sign-up steps: create the profile after the country step, save the languages after the learning step
change("supabase: save profile and languages during sign-up", "if(UI.obStep===1&&!UI.obSrc){ UI.obSrc=true; render(); break; }",
  `if(S.sbUid&&UI.obStep===1&&!UI.obSrc&&!S.sbProfile){ if(UI.authBusy) return; UI.authBusy='ob'; render(); SB.rpc('complete_signup',{p_username:S.me.handle,p_display_name:S.me.name,p_birthdate:S.me.bday,p_country_code:S.me.cc,p_city:S.me.city||null,p_show_city:S.prefs.showCity!==false}).then(()=>{ UI.authBusy=null; S.sbProfile=true; save(); act0('ob-next'); }).catch(e=>{ UI.authBusy=null; const t=sbErrText(e); if(/username/i.test(t)){ UI.obStep=0; UI.unameSrv={u:S.me.handle,p:'taken'}; } render(); toast(t,5000); }); return; }
      if(S.sbUid&&UI.obStep===3&&!UI.sbLangPass){ if(UI.authBusy) return; UI.authBusy='ob'; render(); SB.rpc('set_languages',{p_native:(S.me.natives||[]).map(langCode),p_learning:(S.me.langs||[]).map(l=>({code:langCode(l),level:(S.me.levels||{})[l]||'A1'}))}).then(()=>{ UI.authBusy=null; UI.sbLangPass=true; act0('ob-next'); UI.sbLangPass=false; }).catch(e=>{ UI.authBusy=null; render(); toast(sbErrText(e),5000); }); return; }
      if(UI.obStep===1&&!UI.obSrc){ UI.obSrc=true; render(); break; }`);
// log out also ends the server session
change("supabase: log out ends the server session", "case 'logout': S.onboarded=false;", "case 'logout': if(S.sbUid) SB.logout(); S.onboarded=false;");
change("supabase: log out (with chats) ends the server session", "case 'logoutgo': {", "case 'logoutgo': { if(S.sbUid) SB.logout();");
change("supabase: translations", "Add a short bio|", [
  "Continue with email|Continuer avec l’e-mail|Continuar con correo|Continuar com e-mail|Weiter mit E-Mail|Continua con l’email|メールで続ける|المتابعة بالبريد الإلكتروني",
  "Sign up with email|S’inscrire avec l’e-mail|Registrarse con correo|Cadastrar com e-mail|Mit E-Mail registrieren|Iscriviti con l’email|メールで登録|التسجيل بالبريد الإلكتروني",
  "Log in with email|Se connecter avec l’e-mail|Iniciar sesión con correo|Entrar com e-mail|Mit E-Mail anmelden|Accedi con l’email|メールでログイン|تسجيل الدخول بالبريد الإلكتروني",
  "Sign up with your email|Inscris-toi avec ton e-mail|Regístrate con tu correo|Cadastre-se com seu e-mail|Registriere dich mit deiner E-Mail|Iscriviti con la tua email|メールアドレスで登録|سجّل ببريدك الإلكتروني",
  "Log in with your email|Connecte-toi avec ton e-mail|Inicia sesión con tu correo|Entre com seu e-mail|Melde dich mit deiner E-Mail an|Accedi con la tua email|メールアドレスでログイン|سجّل الدخول ببريدك الإلكتروني",
  "We’ll email you a 6-digit code. Your email is never shown on your profile.|On t’envoie un code à 6 chiffres par e-mail. Ton e-mail n’apparaît jamais sur ton profil.|Te enviaremos un código de 6 dígitos por correo. Tu correo nunca aparece en tu perfil.|Vamos enviar um código de 6 dígitos por e-mail. Seu e-mail nunca aparece no perfil.|Wir schicken dir einen 6-stelligen Code per E-Mail. Deine E-Mail wird nie auf deinem Profil gezeigt.|Ti inviamo un codice di 6 cifre via email. La tua email non compare mai sul profilo.|6桁のコードをメールで送ります。メールアドレスはプロフィールに表示されません。|سنرسل لك رمزًا من 6 أرقام بالبريد. لا يظهر بريدك في ملفك أبدًا.",
  "No ads or spam by email, ever|Jamais de pub ni de spam par e-mail|Nunca publicidad ni spam por correo|Nunca anúncios nem spam por e-mail|Niemals Werbung oder Spam per E-Mail|Mai pubblicità né spam via email|広告や迷惑メールは送りません|لا إعلانات ولا رسائل مزعجة بالبريد أبدًا",
  "Change email|Changer d’e-mail|Cambiar correo|Mudar e-mail|E-Mail ändern|Cambia email|メールを変更|تغيير البريد",
  "Not there? Check your spam folder.|Pas reçu ? Regarde dans tes spams.|¿No llega? Mira en spam.|Não chegou? Veja o spam.|Nicht da? Schau im Spam-Ordner nach.|Non arriva? Controlla lo spam.|届かない場合は迷惑メールフォルダを確認してね。|لم يصل؟ تحقق من مجلد الرسائل المزعجة.",
  "Enter a valid email address|Saisis une adresse e-mail valide|Introduce un correo válido|Digite um e-mail válido|Gib eine gültige E-Mail-Adresse ein|Inserisci un’email valida|有効なメールアドレスを入力してね|أدخل بريدًا إلكترونيًا صالحًا",
  "Code sent|Code envoyé|Código enviado|Código enviado|Code gesendet|Codice inviato|コードを送信しました|تم إرسال الرمز",
  "Check your email|Regarde tes e-mails|Revisa tu correo|Confira seu e-mail|Schau in deine E-Mails|Controlla la tua email|メールを確認してね|تحقق من بريدك",
  "New code sent|Nouveau code envoyé|Nuevo código enviado|Novo código enviado|Neuer Code gesendet|Nuovo codice inviato|新しいコードを送信しました|تم إرسال رمز جديد",
  "No connection|Pas de connexion|Sin conexión|Sem conexão|Keine Verbindung|Nessuna connessione|接続がありません|لا يوجد اتصال",
  "Check your internet and try again|Vérifie ta connexion et réessaie|Revisa tu conexión e inténtalo de nuevo|Verifique a internet e tente de novo|Prüf dein Internet und versuch es noch mal|Controlla la connessione e riprova|通信状況を確認して、もう一度試してね|تحقق من الإنترنت وحاول مجددًا",
  "That code isn’t right or has expired|Ce code est faux ou a expiré|Ese código no es correcto o ha caducado|Esse código está errado ou expirou|Dieser Code ist falsch oder abgelaufen|Il codice è sbagliato o scaduto|コードが違うか、期限切れです|الرمز غير صحيح أو انتهت صلاحيته",
  "Check it or ask for a new one|Vérifie-le ou demandes-en un nouveau|Revísalo o pide uno nuevo|Confira ou peça outro|Prüf ihn oder fordere einen neuen an|Controllalo o chiedine uno nuovo|確認するか、新しいコードを送ってね|تحقق منه أو اطلب رمزًا جديدًا",
  "That username was just taken|Ce nom d’utilisateur vient d’être pris|Ese nombre de usuario acaba de ocuparse|Esse nome de usuário acabou de ser usado|Dieser Benutzername wurde gerade vergeben|Questo nome utente è appena stato preso|このユーザー名はたった今使われました|تم أخذ اسم المستخدم هذا للتو",
  "Pick another one|Choisis-en un autre|Elige otro|Escolha outro|Wähl einen anderen|Scegline un altro|別のものを選んでね|اختر اسمًا آخر",
  "Too many tries|Trop d’essais|Demasiados intentos|Tentativas demais|Zu viele Versuche|Troppi tentativi|試行回数が多すぎます|محاولات كثيرة جدًا",
  "Wait a minute and try again|Attends une minute et réessaie|Espera un minuto e inténtalo de nuevo|Espere um minuto e tente de novo|Warte eine Minute und versuch es noch mal|Aspetta un minuto e riprova|1分待ってからもう一度試してね|انتظر دقيقة وحاول مجددًا",
  "No emails, links or phone numbers in your name|Pas d’e-mail, de lien ni de numéro dans ton nom|Sin correos, enlaces ni teléfonos en tu nombre|Sem e-mails, links ou telefones no nome|Keine E-Mails, Links oder Telefonnummern im Namen|Niente email, link o numeri nel nome|名前にメール・リンク・電話番号は使えません|لا بريد ولا روابط ولا أرقام هاتف في اسمك",
  "A language can’t be both spoken and learned|Une langue ne peut pas être à la fois parlée et apprise|Un idioma no puede ser a la vez hablado y aprendido|Um idioma não pode ser falado e aprendido ao mesmo tempo|Eine Sprache kann nicht gleichzeitig gesprochen und gelernt werden|Una lingua non può essere sia parlata sia imparata|同じ言語を話す言語と学ぶ言語の両方にはできません|لا يمكن أن تكون اللغة محكية ومتعلَّمة معًا",
  "Check your languages and try again|Vérifie tes langues et réessaie|Revisa tus idiomas e inténtalo de nuevo|Confira seus idiomas e tente de novo|Prüf deine Sprachen und versuch es noch mal|Controlla le lingue e riprova|言語を確認してもう一度試してね|تحقق من لغاتك وحاول مجددًا",
  "Something went wrong|Un problème est survenu|Algo salió mal|Algo deu errado|Etwas ist schiefgelaufen|Qualcosa è andato storto|問題が発生しました|حدث خطأ ما",
  "Try again|Réessaie|Inténtalo de nuevo|Tente de novo|Versuch es noch mal|Riprova|もう一度試してね|حاول مجددًا",
  ].join("\n") + "\nAdd a short bio|");

// Founder (iPhone, 29 Nov): "Send code" stayed grey after typing the email (the screen never heard the typing), and the other
// sign-in buttons don't really work yet. Typing now enables the button; Return sends; only "email" is shown until Google,
// Apple and phone are connected for real (hide what isn't built yet).
change("email: typing enables Send code", "if(e.target.id==='auth-phone'){",
  "if(e.target.id==='auth-email'&&UI.auth){ UI.auth.email=e.target.value; const b=document.querySelector('[data-a=\"auth-esend\"]'); if(b) b.disabled=!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(e.target.value.trim()); } if(e.target.id==='auth-phone'){");
change("email: full-width box, Return sends", "<input class=\"inputbar\" id=\"auth-email\" dir=\"ltr\" style=\"height:54px;font-size:17px\"",
  "<input class=\"inputbar\" id=\"auth-email\" dir=\"ltr\" enterkeyhint=\"send\" onkeydown=\"if(event.key==='Enter'){ event.preventDefault(); act0('auth-esend'); }\" style=\"height:54px;font-size:17px;width:100%;box-sizing:border-box\"");
{ const f='${PROVIDERS.map(btn).join(\'\')}'; const n=html.split(f).length-1; if(n!==2) throw new Error('providers: '+n);
  html=html.split(f).join("${PROVIDERS.filter(p=>p[0]==='email'||(p[0]==='google'&&window.ReactNativeWebView)).map(btn).join('')}"); applied.push('sign-in: only email until the others are real'); }
change("sign-up trust notes: email wording", "<div><i>${ic('lock')}</i>We never post anything or see your Google/Apple password</div>\n          <div><i>${ic('eye')}</i>With Apple you can hide your real email</div>\n          <div><i>${ic('phone')}</i>Your phone number is never shown to anyone</div>",
  "<div><i>${ic('lock')}</i>We never post anything for you</div>\n          <div><i>${ic('eye')}</i>Your email is never shown to anyone</div>");
change("email fix: translations", "Add a short bio|", "We never post anything for you|Nous ne publions jamais rien à ta place|Nunca publicamos nada por ti|Nunca publicamos nada por você|Wir posten nie etwas für dich|Non pubblichiamo mai nulla per te|あなたの代わりに投稿することはありません|لا ننشر أي شيء نيابةً عنك\nYour email is never shown to anyone|Ton e-mail n’est jamais montré à personne|Tu correo nunca se muestra a nadie|Seu e-mail nunca é mostrado a ninguém|Deine E-Mail wird niemandem gezeigt|La tua email non viene mai mostrata a nessuno|メールアドレスは誰にも表示されません|لا يظهر بريدك لأي أحد أبدًا\nAdd a short bio|");

// ── Founder, 29 Nov: "add everything useful to connect quicker in real situations" ──
// • the code is in the email's subject ("123456 is your TalkAmigo code"), so it shows in the notification (set in Supabase)
// • "Continue as …" logs straight in while the session is still valid (no new code); otherwise it opens the email screen, filled in
// • the last email used on this phone is filled in; resend after 30 s; "Paste code", "Open Gmail" and "Open Mail" on the code screen
change("quick: continue as (email accounts)", "case 'auth-quick': if(S.signupRec&&S.signupRec.status!=='finished'&&S.acct!=='demo'){",
  "case 'auth-quick': if(S.sbUid&&!UI.authBusy){ UI.authBusy='quick'; render(); SB.token().then(t=>{ UI.authBusy=null; if(t){ UI.auth={mode:'signin',quick:true}; authDone(); } else { UI.auth={mode:'signin',step:'email',m:'email',email:S.authEmail||lastEmail()}; UI.focusId='auth-email'; render(); toast('Your session ended · We’ll email you a new code'); } }); break; } if(S.signupRec&&S.signupRec.status!=='finished'&&S.acct!=='demo'){");
change("quick: remember the last email", "const LNAME_OF=c=>",
  "const lastEmail=()=>{ try{ return localStorage.getItem('ta_last_email')||''; }catch(e){ return ''; } };\nconst keepEmail=em=>{ try{ localStorage.setItem('ta_last_email',em); }catch(e){} };\nconst LNAME_OF=c=>");
change("quick: email filled in", "case 'auth-with': if(UI.authBusy) return; UI.auth.m=v; if(v==='email'){ UI.auth.step='email';",
  "case 'auth-with': if(UI.authBusy) return; UI.auth.m=v; if(v==='email'){ UI.auth.step='email'; if(!UI.auth.email) UI.auth.email=lastEmail();");
change("quick: keep the email, resend after 30 s", "A.email=em; UI.authBusy='send'; render(); SB.sendCode(em).then(()=>{ UI.authBusy=null; if(!UI.auth) return; A.step='code'; A.code=''; A.resendAt=Date.now()+60000;",
  "A.email=em; UI.authBusy='send'; render(); SB.sendCode(em).then(()=>{ UI.authBusy=null; keepEmail(em); S.authEmail=em; if(!UI.auth) return; A.step='code'; A.code=''; A.resendAt=Date.now()+30000;");
change("quick: resend 30 s", "if(UI.auth&&UI.auth.m==='email'){ const A=UI.auth; A.resendAt=Date.now()+60000;", "if(UI.auth&&UI.auth.m==='email'){ const A=UI.auth; A.resendAt=Date.now()+30000;");
change("quick: paste / open mail buttons", "<span class=\"muted\" style=\"font-size:13px\">${A.m==='email'?'':'Demo: any 6 digits work'}</span>",
  "${A.m==='email'?`<span class=\"mailbtns\"><button type=\"button\" class=\"mailb\" data-a=\"code-paste\"><svg viewBox=\"0 0 24 24\"><rect x=\"8\" y=\"8\" width=\"12\" height=\"12\" rx=\"2\"/><path d=\"M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2\"/></svg><span>Paste code</span></button><button type=\"button\" class=\"mailb\" data-a=\"open-mail\" data-v=\"gmail\">Gmail</button><button type=\"button\" class=\"mailb\" data-a=\"open-mail\" data-v=\"mail\">Mail</button></span>`:'<span class=\"muted\" style=\"font-size:13px\">Demo: any 6 digits work</span>'}");
change("quick: paste and open mail actions", "case 'auth-esend': {",
  `case 'code-paste': { const fill=t=>{ const c=String(t||'').replace(/\\D/g,'').slice(0,6); if(c.length!==6){ toast('No 6-digit code to paste · Copy it from the email first'); return; } UI.auth.code=c; render(); const b=phone.querySelector('[data-a=auth-verify]'); if(b) setTimeout(()=>b.click(),200); };
      try{ navigator.clipboard.readText().then(fill,()=>toast('Press and hold the boxes, then tap Paste')); }catch(x){ toast('Press and hold the boxes, then tap Paste'); } break; }
    case 'open-mail': { const u=v==='gmail'?'googlegmail://':'message://'; try{ window.location.href=u; }catch(x){} break; }
    case 'auth-esend': {`);
change("quick: CSS", "</style>", `.mailbtns{display:flex;gap:8px;flex-wrap:wrap}
.mailb{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 13px;border-radius:18px;border:0;background:rgba(255,255,255,.18);color:#fff;font-size:13.5px;font-weight:700}
.mailb svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2}
</style>`);
change("quick: translations", "Add a short bio|", [
  "Paste code|Coller le code|Pegar código|Colar código|Code einfügen|Incolla codice|コードを貼り付け|لصق الرمز",
  "No 6-digit code to paste|Aucun code à 6 chiffres à coller|No hay un código de 6 dígitos para pegar|Nenhum código de 6 dígitos para colar|Kein 6-stelliger Code zum Einfügen|Nessun codice di 6 cifre da incollare|貼り付ける6桁のコードがありません|لا يوجد رمز من 6 أرقام للصق",
  "Copy it from the email first|Copie-le d’abord depuis l’e-mail|Cópialo primero del correo|Copie do e-mail primeiro|Kopier ihn zuerst aus der E-Mail|Copialo prima dall’email|先にメールからコピーしてね|انسخه من البريد أولًا",
  "Press and hold the boxes, then tap Paste|Appuie longuement sur les cases, puis sur Coller|Mantén pulsadas las casillas y toca Pegar|Toque e segure as caixas e depois Colar|Halte die Felder gedrückt und tippe auf Einfügen|Tieni premuto sulle caselle e tocca Incolla|枠を長押しして「ペースト」をタップ|اضغط مطولًا على المربعات ثم اختر لصق",
  "Your session ended|Ta session a expiré|Tu sesión terminó|Sua sessão terminou|Deine Sitzung ist abgelaufen|La sessione è scaduta|セッションが終了しました|انتهت جلستك",
  "We’ll email you a new code|On t’envoie un nouveau code par e-mail|Te enviaremos un nuevo código por correo|Vamos enviar um novo código por e-mail|Wir schicken dir einen neuen Code per E-Mail|Ti mandiamo un nuovo codice via email|新しいコードをメールで送ります|سنرسل لك رمزًا جديدًا بالبريد",
  ].join("\n") + "\nAdd a short bio|");

{ const f="{google:'Google',apple:'Apple',phone:TX('Phone number')}[S.lastAuth]"; const n=html.split(f).length-1; if(n<1) throw new Error('welcome label: '+n); /* other map */ html=html.split("{google:'Google',apple:'Apple',phone:'phone'}[S.lastAuth]").join("{google:'Google',apple:'Apple',phone:'phone',email:'email'}[S.lastAuth]");
  html=html.split(f).join("{google:'Google',apple:'Apple',phone:TX('Phone number'),email:TX('Email')}[S.lastAuth]"); applied.push('Welcome Continue as: email label'); }
change("resend countdown translated", "r.textContent=left?'Resend in 0:'+String(left).padStart(2,'0'):'Resend code';", "r.textContent=TX(left?'Resend in 0:'+String(left).padStart(2,'0'):'Resend code');");
change("code screen: mail buttons on their own row", "</style>", ".pad:has(>.mailbtns){flex-direction:column;align-items:flex-start!important;gap:12px}\n</style>");
// ── Google sign-in (founder, 29 Nov): the app opens Google's own secure window (Google doesn't allow its login inside app
// web views), Supabase sends back a session, and the same server checks as email apply (new account → sign-up steps).
change("google: button asks the app to open Google", "case 'auth-with': if(UI.authBusy) return; UI.auth.m=v;",
  "case 'auth-with': if(UI.authBusy) return; UI.auth.m=v; if(v==='google'&&window.ReactNativeWebView){ UI.authBusy='google'; render(); try{ window.ReactNativeWebView.postMessage(JSON.stringify({type:'oauth',provider:'google',url:SBC.url+'/auth/v1/authorize?provider=google'})); }catch(x){ UI.authBusy=null; render(); } break; }");
change("google: the app hands back the session", "function authDone(){",
  "window.sbOAuth=async function(frag){ UI.authBusy=null; if(!frag){ render(); return; } const q={}; String(frag).replace(/^[#?]/,'').split('&').forEach(kv=>{ const i=kv.indexOf('='); if(i>0) q[decodeURIComponent(kv.slice(0,i))]=decodeURIComponent(kv.slice(i+1).replace(/\\+/g,' ')); });\n  if(q.error||!q.access_token){ render(); toast(q.error_description||'Google sign-in didn’t finish · Try again',5000); return; }\n  try{ const s=SB.wrap({access_token:q.access_token,refresh_token:q.refresh_token,expires_in:+q.expires_in||3600,expires_at:+q.expires_at||0}); SB.keep(s); const u=await SB.call('/auth/v1/user'); s.user=u; SB.keep(s); if(!UI.auth) UI.auth={mode:'signin'}; await sbAfterVerify(s,'google'); }catch(e){ render(); toast(sbErrText(e),5000); } };\nfunction authDone(){");
change("google: translations", "Add a short bio|", "Google sign-in didn’t finish|La connexion Google n’a pas abouti|El inicio de sesión con Google no terminó|O login com Google não terminou|Die Google-Anmeldung wurde nicht abgeschlossen|L’accesso con Google non è stato completato|Googleでのログインが完了しませんでした|لم يكتمل تسجيل الدخول عبر Google\nAdd a short bio|");
// ── Real profiles (roadmap step 2, part 2, founder 29 Nov): profile edits and the photo are saved on the server ──
// • any change to name, bio, city, interests, gender, personal details or privacy switches is sent to Supabase (batched)
// • a username change goes through the server's 30-day rule
// • "Choose photo" / "Take photo" open the iPhone's photo picker / camera, the photo is shrunk and stored in our storage
// • logging in on another phone loads everything back
change("profiles: photo can be a real picture", "<span class=\"face\" style=\"background:${p.color}\">${p.photo?`<span style=\"font-size:1.25em\">${p.photo}</span>`",
  "<span class=\"face\" style=\"background:${p.color}\">${p.photo&&/^https:/.test(p.photo)?`<img src=\"${esc(p.photo)}\" alt=\"\" style=\"width:100%;height:100%;object-fit:cover;border-radius:50%\" draggable=\"false\">`:p.photo?`<span style=\"font-size:1.25em\">${p.photo}</span>`");
change("profiles: sync helpers", "function authDone(){",
`const GENDER_MAP={Woman:'woman',Man:'man','Non-binary':'non_binary','Prefer not to say':'unspecified'};
const GENDER_BACK=Object.fromEntries(Object.entries(GENDER_MAP).map(([a,b])=>[b,a]));
function profSnap(){ const m=S.me||{}, pr=S.prefs||{}; return {display_name:(m.name||'').trim().slice(0,24), bio:(m.bio||'').slice(0,300)||null, city:(m.city||'').trim().slice(0,40)||null,
  show_city:pr.showCity!==false, show_age:pr.showAge!==false, show_online:pr.showOnline!==false, interests:(m.interests||[]).slice(0,60), gender:GENDER_MAP[m.gender]||null,
  details:{mbti:m.mbti||'',zodiac:m.zodiac||'',home:m.home||'',job:m.job||'',school:m.school||'',places:m.places||''}, avatar_url:/^https:/.test(m.photo||'')?m.photo:null}; }
function profSync(){ if(!S.sbUid||!S.sbProfile||!S.onboarded) return; clearTimeout(profSync.t); profSync.t=setTimeout(async()=>{
  const snap=profSnap(), js=JSON.stringify(snap);
  if(S.sbHandle&&S.me.handle&&S.me.handle!==S.sbHandle&&!profSync.uBusy){ profSync.uBusy=true; const want=S.me.handle;
    try{ await SB.rpc('change_username',{p_username:want}); S.sbHandle=want; save(); }catch(e){ S.me.handle=S.sbHandle; save(); render(); toast(/too_soon/.test(e.message)?'You can change your username once every 30 days':sbErrText(e),5000); } profSync.uBusy=false; }
  if(js===S.sbSynced||!snap.display_name) return;
  try{ await SB.call('/rest/v1/profiles?id=eq.'+S.sbUid,{method:'PATCH',body:js,headers:{Prefer:'return=minimal'}}); S.sbSynced=js; saveNow(); }catch(e){ if(e.code!=='offline') console.warn('profile sync',e.message); } },1200); }
window.addEventListener('online',()=>profSync());
// a real photo: the iPhone picker or camera → shrunk to 640 px → our storage → the profile
function pickPhoto(cam){ if(!S.sbUid) return false; const inp=document.createElement('input'); inp.type='file'; inp.accept='image/*'; if(cam) inp.setAttribute('capture','user'); inp.style.display='none';
  inp.onchange=async()=>{ const f=inp.files&&inp.files[0]; inp.remove(); if(!f) return; UI.photoBusy=true; render(); toast('Uploading your photo…');
    try{ const img=await new Promise((ok,ko)=>{ const im=new Image(); im.onload=()=>ok(im); im.onerror=ko; im.src=URL.createObjectURL(f); });
      const sz=640, sc=Math.max(sz/img.width,sz/img.height), c=document.createElement('canvas'); c.width=c.height=sz; const g=c.getContext('2d'); g.drawImage(img,(sz-img.width*sc)/2,(sz-img.height*sc)/2,img.width*sc,img.height*sc);
      const blob=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.86)); const path=S.sbUid+'/avatar-'+Date.now()+'.jpg'; const t=await SB.token();
      const r=await fetch(SBC.url+'/storage/v1/object/avatars/'+path,{method:'POST',headers:{apikey:SBC.key,Authorization:'Bearer '+t,'Content-Type':'image/jpeg','x-upsert':'true'},body:blob});
      if(!r.ok) throw new Error('upload '+r.status);
      S.me.photo=SBC.url+'/storage/v1/object/public/avatars/'+path; S.me.photoBg='#222'; UI.photoBusy=false; if(UI.sheet&&UI.sheet.t==='photopick') UI.sheet=null; save(); render(); profSync(); toast('Photo saved · we check every photo');
    }catch(e){ UI.photoBusy=false; render(); toast('Couldn’t upload the photo · Try again',5000); } };
  document.body.appendChild(inp); inp.click(); return true; }
function authDone(){`);
change("profiles: every save also syncs the profile", "const saveNow=()=>{ clearTimeout(saveNow.t); saveNow.t=0; try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} };",
  "const saveNow=()=>{ clearTimeout(saveNow.t); saveNow.t=0; try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} try{ if(window.profSync) profSync(); }catch(e){} };");
change("profiles: expose sync", "window.SB=SB;", "window.SB=SB; setTimeout(()=>{ window.profSync=profSync; },0);");
change("profiles: sign-up photo buttons use the real picker", "case 'ob-photo': { UI.promise=(document.getElementById('ob-promise')||{}).checked;",
  "case 'ob-photo': { UI.promise=(document.getElementById('ob-promise')||{}).checked; if((v==='lib'||v==='cam')&&S.sbUid&&pickPhoto(v==='cam')) break;");
change("profiles: change photo uses the real picker", "if(sh.t==='photopick') inner=`<div class=\"sheethead\"><h3>Change photo</h3><button class=\"ibtn\" data-a=\"close\" aria-label=\"Close\">${ic('close')}</button></div>",
  "if(sh.t==='photopick') inner=`<div class=\"sheethead\"><h3>Change photo</h3><button class=\"ibtn\" data-a=\"close\" aria-label=\"Close\">${ic('close')}</button></div>${S.sbUid?`<div style=\"display:flex;gap:10px\"><button class=\"btn block\" data-a=\"realphoto\" data-v=\"lib\" ${UI.photoBusy?'disabled':''}>${ic('photo','style=\"width:18px;height:18px\"')} <span>Choose photo</span></button><button class=\"btn block glass\" data-a=\"realphoto\" data-v=\"cam\" ${UI.photoBusy?'disabled':''}>${ic('camera','style=\"width:18px;height:18px\"')} <span>Take photo</span></button></div><span class=\"muted\" style=\"font-size:12.5px;text-align:center\">No nudity, violence, hate symbols or photos of children. Every photo is checked.</span>`:''}`+(S.sbUid?'':`");
change("profiles: change photo sheet end", "<span class=\"muted\" style=\"font-size:12.5px;text-align:center\">Demo photos. In the app you pick from your library or take a photo. Every photo is checked.</span>`;",
  "<span class=\"muted\" style=\"font-size:12.5px;text-align:center\">Demo photos. In the app you pick from your library or take a photo. Every photo is checked.</span>`);");
change("profiles: real photo action", "case 'setphoto':", "case 'realphoto': pickPhoto(v==='cam'); break;\n    case 'setphoto':");
// after the profile is created: remember what the server has
change("profiles: remember the synced state after sign-up", "S.sbProfile=true; save(); act0('ob-next');", "S.sbProfile=true; S.sbHandle=S.me.handle; save(); act0('ob-next');");
// logging in loads every field back
change("profiles: load on log-in", "Object.assign(S.me,{name:p.display_name,handle:p.username,cc:p.country_code,city:p.city||'',bio:p.bio||S.me.bio||''}); S.prefs.showCity=p.show_city;",
  "Object.assign(S.me,{name:p.display_name,handle:p.username,cc:p.country_code,city:p.city||'',bio:p.bio||'',interests:p.interests||[],gender:GENDER_BACK[p.gender]||S.me.gender,photo:p.avatar_url||S.me.photo||''},p.details||{}); if(p.avatar_url) S.me.photoBg='#222'; S.prefs.showCity=p.show_city; S.prefs.showAge=p.show_age; S.prefs.showOnline=p.show_online; S.sbHandle=p.username; S.sbSynced=JSON.stringify(profSnap());");
change("profiles: translations", "Add a short bio|", [
  "Uploading your photo…|Envoi de ta photo…|Subiendo tu foto…|Enviando sua foto…|Dein Foto wird hochgeladen…|Caricamento della foto…|写真をアップロード中…|جارٍ رفع صورتك…",
  "Photo saved|Photo enregistrée|Foto guardada|Foto salva|Foto gespeichert|Foto salvata|写真を保存しました|تم حفظ الصورة",
  "Couldn’t upload the photo|Impossible d’envoyer la photo|No se pudo subir la foto|Não foi possível enviar a foto|Foto konnte nicht hochgeladen werden|Impossibile caricare la foto|写真をアップロードできませんでした|تعذّر رفع الصورة",
  "You can change your username once every 30 days|Tu peux changer ton nom d’utilisateur une fois tous les 30 jours|Puedes cambiar tu nombre de usuario una vez cada 30 días|Você pode mudar seu nome de usuário uma vez a cada 30 dias|Du kannst deinen Benutzernamen alle 30 Tage einmal ändern|Puoi cambiare il nome utente una volta ogni 30 giorni|ユーザー名の変更は30日に1回までです|يمكنك تغيير اسم المستخدم مرة كل 30 يومًا",
  "No nudity, violence, hate symbols or photos of children. Every photo is checked.|Pas de nudité, de violence, de symboles haineux ni de photos d’enfants. Chaque photo est vérifiée.|Sin desnudos, violencia, símbolos de odio ni fotos de niños. Revisamos cada foto.|Sem nudez, violência, símbolos de ódio ou fotos de crianças. Cada foto é verificada.|Keine Nacktheit, Gewalt, Hasssymbole oder Fotos von Kindern. Jedes Foto wird geprüft.|Niente nudità, violenza, simboli d’odio o foto di bambini. Ogni foto viene controllata.|ヌード・暴力・差別的なシンボル・子どもの写真は禁止です。すべての写真を確認します。|ممنوع العري والعنف ورموز الكراهية وصور الأطفال. نراجع كل صورة.",
  ].join("\n") + "\nAdd a short bio|");

// ── Stripe payouts (TEST MODE), founder 29 Nov: "Set up payouts" opens Stripe's real (test) page in the iPhone's secure
// browser; when it closes, the app asks the server for the account status. Bank details and ID go to Stripe only.
change("stripe: payout helpers", "function authDone(){",
`async function payoutsCall(action,extra){ const t=await SB.token(); if(!t) throw Object.assign(new Error('not_signed_in'),{code:'auth'});
  const r=await fetch(SBC.url+'/functions/v1/payouts',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+t,apikey:SBC.key},body:JSON.stringify({action,...(extra||{})})});
  const j=await r.json().catch(()=>({})); if(!r.ok) throw Object.assign(new Error(j.error||('HTTP '+r.status)),{status:r.status}); return j; }
function payoutErr(e){ const m=String(e&&e.message||''); if(/not_configured/.test(m)) return 'Payouts aren’t switched on yet · Try again later'; if(/country_not_supported/.test(m)) return 'Cash-out isn’t available in your country yet'; if((e&&e.code==='auth')||/not_signed_in|no_profile/.test(m)) return 'Log in again to set up payouts'; return 'Couldn’t open Stripe · Try again'; }
async function payoutSetup(){ if(!S.sbUid||!window.ReactNativeWebView) return false; if(UI.payBusy) return true; UI.payBusy=true; render();
  try{ const j=await payoutsCall('onboard',{back:window.__appBack||''}); window.ReactNativeWebView.postMessage(JSON.stringify({type:'browser',url:j.url,back:window.__appBack||''})); }catch(e){ UI.payBusy=false; render(); toast(payoutErr(e),5000); } return true; }
window.sbBrowserClosed=async function(){ if(!UI.payBusy) return; try{ const j=await payoutsCall('status'); UI.payBusy=false; const A=j.account; S.payout=A||null;
    if(A&&A.details_submitted){ if(UI.tapp) UI.tapp.pay={name:S.me.name||'',bank:'Stripe',last4:A.payouts_enabled?'✓':'…',real:true}; toast(A.payouts_enabled?'Payouts ready · Stripe verified your account':'Details sent · Stripe is checking them'); }
    else toast('Payout setup not finished · You can continue any time'); save(); render(); }catch(e){ UI.payBusy=false; render(); toast(payoutErr(e),5000); } };
function authDone(){`);
change("stripe: teacher Get paid step opens Stripe", "<button class=\"btn block tstripe\" data-a=\"sheet\" data-v=\"stripepay\"><span class=\"stripew\">stripe</span> Set up payouts</button>",
  "<button class=\"btn block tstripe\" data-a=\"${S.sbUid&&window.ReactNativeWebView?'payout-setup':'sheet'}\" data-v=\"stripepay\" ${UI.payBusy?'disabled':''}>${UI.payBusy?'<span class=\"spin\"></span>':'<span class=\"stripew\">stripe</span>'} Set up payouts</button>");
change("stripe: payout action", "case 'realphoto':", "case 'payout-setup': payoutSetup(); break;\n    case 'realphoto':");
change("stripe: wallet payout account row", "<span class=\"muted\" style=\"font-size:12.5px;line-height:1.5\">18+ · up to 2 cash-outs a month · EU, UK and Switzerland · paid by our payout partner</span>",
  "<span class=\"muted\" style=\"font-size:12.5px;line-height:1.5\">18+ · up to 2 cash-outs a month · EU, UK and Switzerland · paid by our payout partner</span>${S.sbUid&&window.ReactNativeWebView?`<button class=\"btn small glass\" data-a=\"payout-setup\" ${UI.payBusy?'disabled':''}>${UI.payBusy?'<span class=\"spin\"></span>':ic('wallet','style=\"width:16px;height:16px\"')} <span>${S.payout&&S.payout.payouts_enabled?'Payout account ready · Manage':S.payout&&S.payout.details_submitted?'Stripe is checking your details':'Set up payouts with Stripe'}</span></button>`:''}");
change("stripe: translations", "Add a short bio|", [
  "Payouts aren’t switched on yet|Les versements ne sont pas encore activés|Los pagos aún no están activados|Os pagamentos ainda não estão ativados|Auszahlungen sind noch nicht aktiviert|I pagamenti non sono ancora attivi|受け取り機能はまだ有効ではありません|لم يتم تفعيل المدفوعات بعد",
  "Try again later|Réessaie plus tard|Inténtalo más tarde|Tente mais tarde|Versuch es später noch mal|Riprova più tardi|あとでもう一度試してね|حاول لاحقًا",
  "Log in again to set up payouts|Reconnecte-toi pour configurer les versements|Vuelve a iniciar sesión para configurar los pagos|Entre de novo para configurar os pagamentos|Melde dich erneut an, um Auszahlungen einzurichten|Accedi di nuovo per configurare i pagamenti|受け取り設定のためにもう一度ログインしてね|سجّل الدخول مجددًا لإعداد المدفوعات",
  "Couldn’t open Stripe|Impossible d’ouvrir Stripe|No se pudo abrir Stripe|Não foi possível abrir o Stripe|Stripe konnte nicht geöffnet werden|Impossibile aprire Stripe|Stripeを開けませんでした|تعذّر فتح Stripe",
  "Payouts ready|Versements prêts|Pagos listos|Pagamentos prontos|Auszahlungen bereit|Pagamenti pronti|受け取りの準備完了|المدفوعات جاهزة",
  "Stripe verified your account|Stripe a vérifié ton compte|Stripe verificó tu cuenta|O Stripe verificou sua conta|Stripe hat dein Konto bestätigt|Stripe ha verificato il tuo account|Stripeがアカウントを確認しました|تحقق Stripe من حسابك",
  "Details sent|Informations envoyées|Datos enviados|Dados enviados|Angaben gesendet|Dati inviati|情報を送信しました|تم إرسال البيانات",
  "Stripe is checking them|Stripe les vérifie|Stripe los está revisando|O Stripe está verificando|Stripe prüft sie|Stripe li sta controllando|Stripeが確認中です|يراجعها Stripe",
  "Payout setup not finished|Configuration des versements non terminée|Configuración de pagos sin terminar|Configuração de pagamentos não concluída|Auszahlungseinrichtung nicht abgeschlossen|Configurazione pagamenti non completata|受け取り設定が完了していません|لم يكتمل إعداد المدفوعات",
  "You can continue any time|Tu peux reprendre quand tu veux|Puedes continuar cuando quieras|Você pode continuar quando quiser|Du kannst jederzeit weitermachen|Puoi continuare quando vuoi|いつでも続きから再開できます|يمكنك المتابعة في أي وقت",
  "Set up payouts with Stripe|Configurer les versements avec Stripe|Configurar pagos con Stripe|Configurar pagamentos com o Stripe|Auszahlungen mit Stripe einrichten|Configura i pagamenti con Stripe|Stripeで受け取りを設定|إعداد المدفوعات عبر Stripe",
  "Payout account ready · Manage|Compte de versement prêt · Gérer|Cuenta de cobro lista · Gestionar|Conta de recebimento pronta · Gerenciar|Auszahlungskonto bereit · Verwalten|Conto pagamenti pronto · Gestisci|受取口座の準備完了 · 管理|حساب الاستلام جاهز · إدارة",
  "Stripe is checking your details|Stripe vérifie tes informations|Stripe está revisando tus datos|O Stripe está verificando seus dados|Stripe prüft deine Angaben|Stripe sta controllando i tuoi dati|Stripeが情報を確認中です|يراجع Stripe بياناتك",
  ].join("\n") + "\nAdd a short bio|");

// ── Gender (founder, 30 Nov): required at sign-up (Woman / Man / Non-binary), fixed afterwards, shown as a pill with the age ──
change("gender: sign-up choice under the birthday", "${bd?esc(bdFmt(bd)):'<span>Choose your birthday</span>'}${ic('chev')}</button>`}</div>`; ok=!obWhy(); }",
  "${bd?esc(bdFmt(bd)):'<span>Choose your birthday</span>'}${ic('chev')}</button>`}</div>\n    <div class=\"field\"><span class=\"flab\"><span>I am</span><i class=\"req\">Required</i></span><div class=\"gpick\">${[['Woman','w'],['Man','m'],['Non-binary','n']].map(([g,k])=>`<button type=\"button\" class=\"${me.gender===g?'on':''}\" data-a=\"ob-gender\" data-v=\"${g}\">${gIcon(k,20)}<span>${g}</span></button>`).join('')}</div><span class=\"fhint\">Shown on your profile with your age. You can hide your age in Settings → Privacy.</span></div>`; ok=!obWhy(); }");
change("gender: reason line", "if(!UI.obBday) return 'Choose your birthday';", "if(!UI.obBday) return 'Choose your birthday'; if(!['Woman','Man','Non-binary'].includes(me.gender)) return 'Choose Woman, Man or Non-binary';");
change("gender: pick action", "case 'realphoto':", "case 'ob-gender': S.me.gender=v; save(); render(); break;\n    case 'realphoto':");
change("gender: helpers", "function authDone(){",
`function gIcon(k,s){ const c='currentColor', st='fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
  const p=k==='w'?'<circle cx="12" cy="9" r="5"/><path d="M12 14v8M9 19h6"/>':k==='m'?'<circle cx="10" cy="14" r="5"/><path d="M14 10l6-6M15 4h5v5"/>':'<circle cx="12" cy="12" r="4.5"/><path d="M12 7.5V2M9.5 4h5M12 16.5V22M9.5 20h5"/>';
  return '<svg class="gico" viewBox="0 0 24 24" style="width:'+s+'px;height:'+s+'px;color:'+c+'" '+st+' aria-hidden="true">'+p+'</svg>'; }
const GKEY={Woman:'w',Man:'m','Non-binary':'n'};
function gPill(gender,age,small){ const k=GKEY[gender]; if(!k&&!age) return ''; return '<span class="gpill '+(k||'x')+(small?' sm':'')+'" aria-label="'+esc(TX(gender||''))+(age?' '+age:'')+'">'+(k?gIcon(k,small?11:13):'')+(age?'<b>'+age+'</b>':'')+'</span>'; }
function authDone(){`);
// pill: own Me card (replaces ", 27"), other people's profiles, Connect rows, room person card
change("gender: Me card pill", "${esc(me.name)}${S.prefs.showAge?'<span style=\"font-weight:600;color:var(--muted)\">, '+ageOf()+'</span>':''}</b>",
  "${esc(me.name)}</b>${gPill(me.gender,S.prefs.showAge!==false?ageOf():null)}");
change("gender: profile pill", "<b style=\"font-size:16px\">${p.name}, ${p.age}</b>", "<b style=\"font-size:16px\">${p.name}</b>${gPill(p.gender,p.age)}");
change("gender: Connect row pill", "<b class=\"pname\">${p.name}", "<b class=\"pname\">${p.name}${gPill(p.gender,p.age,1)}");
change("gender: room card pill", "<b class=\"rpn\">${p.name}", "<b class=\"rpn\">${p.name}${gPill(p.gender,p.age,1)}");
// fixed after sign-up: Edit profile shows it, no picker
change("gender: fixed in Edit profile", "row('Gender',me.gender,'sheet','ed:gender','Add (used for search filters)')",
  "`<div class=\"erow\"><span style=\"flex:1\"><small>Gender</small><span>${me.gender?TX(me.gender):'—'}</span></span><span class=\"muted\" style=\"font-size:12px\">Set at sign-up</span></div>`");
// the server gets it at sign-up; afterwards it's never sent (fixed)
change("gender: sent at sign-up", "p_city:S.me.city||null,p_show_city:S.prefs.showCity!==false}", "p_city:S.me.city||null,p_show_city:S.prefs.showCity!==false,p_gender:GENDER_MAP[S.me.gender]}");
change("gender: not part of later profile saves", "interests:(m.interests||[]).slice(0,60), gender:GENDER_MAP[m.gender]||null,", "interests:(m.interests||[]).slice(0,60),");
change("gender: new accounts start without one", "S.me.natives=[]; S.me.langs=[]; S.me.levels={};", "S.me.natives=[]; S.me.langs=[]; S.me.levels={}; S.me.gender='';");
change("gender: CSS", "</style>", `.gpick{display:flex;gap:8px;margin-top:6px}
.gpick button{flex:1;min-height:58px;border-radius:16px;border:0;background:rgba(255,255,255,.16);color:#fff;font-weight:700;font-size:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
.gpick button .gico{color:#fff!important}.gpick button.on{background:#fff!important;color:#C20E1B!important}.gpick button.on span{color:#C20E1B!important}.gpick button span{color:inherit}.gpick button.on .gico{color:#C20E1B!important}
.gpill{display:inline-flex;align-items:center;gap:3px;height:24px;padding:0 8px;border-radius:12px;font-weight:800;font-size:13.5px;vertical-align:middle;margin-inline-start:6px;flex-shrink:0}
.gpill.sm{height:19px;padding:0 6px;font-size:11.5px;border-radius:10px;gap:2px}
.gpill b{font-weight:800}.gpill.w{background:rgba(255,92,138,.16);color:#F04F86}.gpill.m{background:rgba(79,139,255,.16);color:#4A86F7}.gpill.n{background:rgba(167,121,255,.18);color:#9B6BF5}.gpill.x{background:var(--chip);color:var(--muted)}
</style>`);
change("gender: translations", "Add a short bio|", [
  "I am|Je suis|Soy|Eu sou|Ich bin|Sono|私は|أنا",
  "Woman|Femme|Mujer|Mulher|Frau|Donna|女性|امرأة",
  "Man|Homme|Hombre|Homem|Mann|Uomo|男性|رجل",
  "Non-binary|Non-binaire|No binario|Não binário|Nicht-binär|Non binario|ノンバイナリー|غير ثنائي",
  "Choose Woman, Man or Non-binary|Choisis Femme, Homme ou Non-binaire|Elige Mujer, Hombre o No binario|Escolha Mulher, Homem ou Não binário|Wähle Frau, Mann oder Nicht-binär|Scegli Donna, Uomo o Non binario|女性・男性・ノンバイナリーから選んでね|اختر امرأة أو رجل أو غير ثنائي",
  "Shown on your profile with your age. You can hide your age in Settings → Privacy.|Affiché sur ton profil avec ton âge. Tu peux masquer ton âge dans Réglages → Confidentialité.|Se muestra en tu perfil con tu edad. Puedes ocultar tu edad en Ajustes → Privacidad.|Aparece no seu perfil com sua idade. Você pode ocultar a idade em Ajustes → Privacidade.|Wird mit deinem Alter auf deinem Profil gezeigt. Dein Alter kannst du unter Einstellungen → Privatsphäre ausblenden.|Mostrato sul profilo con la tua età. Puoi nascondere l’età in Impostazioni → Privacy.|年齢と一緒にプロフィールに表示されます。年齢は設定 → プライバシーで非表示にできます。|يظهر في ملفك مع عمرك. يمكنك إخفاء عمرك من الإعدادات ← الخصوصية.",
  "Set at sign-up|Choisi à l’inscription|Elegido al registrarte|Definido no cadastro|Bei der Registrierung festgelegt|Scelto all’iscrizione|登録時に設定|حُدد عند التسجيل",
  ].join("\n") + "\nAdd a short bio|");

change("gender: sample people all have one", "function authDone(){", "try{ Object.entries({elodie:'Woman',pablo:'Man',lea:'Woman',diego:'Man',carmen:'Woman',noah:'Man',ines:'Woman',mateo:'Man',emma:'Woman',sofia:'Woman',hugo:'Man',olivia:'Woman',pierre:'Man',valentina:'Woman',james:'Man',chloe:'Non-binary',diegoR:'Man'}).forEach(([k,g])=>{ if(P[k]&&!P[k].gender) P[k].gender=g; }); }catch(e){}\nfunction authDone(){");
// ===== Profile photo full screen, crop circle, "See my profile" (30 Nov 2026) =====
change("photo view: CSS", "</style>", `.pview{background:#000!important;color:#fff;display:flex;flex-direction:column}
.pvtop{display:flex;align-items:center;gap:10px;padding:max(env(safe-area-inset-top),14px) 16px 10px}
.pvtop .pvx{width:44px;height:44px;border-radius:50%;border:0;background:rgba(255,255,255,.14);color:#fff;display:flex;align-items:center;justify-content:center}
.pvtop .pvx svg{width:20px;height:20px;stroke:#fff}
.pvtop .pvsh{height:40px;padding:0 16px;border-radius:20px;border:0;background:rgba(255,255,255,.14);color:#fff;font-weight:700;font-size:14.5px}
.pvimg{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden;touch-action:none;position:relative}
.pvimg .pvpic{width:min(100%,calc(100% - 0px));aspect-ratio:1/1;max-height:100%;display:flex;align-items:center;justify-content:center;transform-origin:center;transition:transform .2s;will-change:transform}
.pvimg .pvpic img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;user-select:none}
.pvimg .pvpic .pvface{width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:rgba(255,255,255,.95);font-weight:800;font-size:min(40vw,180px)}
.pview .pvimg{min-height:40vh}
.pview .pvbtns{overflow-y:auto;min-height:0;flex-shrink:1}
@media (max-height:740px){ .pview .pvbtns{display:grid;grid-template-columns:1fr 1fr;gap:8px} .pview .pvbtns>.pvprev,.pview .pvbtns>.pvb:last-child{grid-column:1/-1} .pview .pvb{min-height:46px;font-size:14.5px;padding:0 12px;gap:8px} .pview .pvprev{padding:10px 12px} .pview .pvprev .pvrow button{width:44px;height:44px} }
.pvhint{text-align:center;font-size:12.5px;color:rgba(255,255,255,.55);padding:6px 16px 0}
.pvbtns{display:flex;flex-direction:column;gap:10px;padding:14px 16px max(env(safe-area-inset-bottom),18px)}
.pvb{min-height:54px;border-radius:16px;border:0;background:#1C1C22;color:#fff;display:flex;align-items:center;gap:12px;padding:0 16px;font-size:16px;font-weight:600;text-align:left;width:100%}
.pvb svg{width:22px;height:22px;stroke:#fff;fill:none;flex-shrink:0}
.pvb[disabled]{opacity:.5}
.pvprev{background:#1C1C22;border-radius:16px;padding:12px 16px;display:flex;flex-direction:column;gap:10px}
.pvprev b{font-size:15px;font-weight:600}
.pvprev .pvrow{display:flex;gap:10px;overflow-x:auto;scrollbar-width:none}
.pvprev .pvrow button{width:56px;height:56px;border-radius:50%;border:0;padding:0;overflow:hidden;flex-shrink:0;background:#333}
.pvprev .pvrow img{width:100%;height:100%;object-fit:cover}
.mypv{margin-top:12px;width:100%;min-height:44px;border-radius:14px;border:0;background:var(--chip);color:var(--ink);display:flex;align-items:center;justify-content:center;gap:8px;font-weight:700;font-size:14.5px}
.mypv svg{width:18px;height:18px}
.mypv svg,.pvbar svg,.pvtime svg{fill:none!important;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.pvbar{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:14px;background:var(--tint);color:var(--tint-text);font-size:13px;font-weight:700}
.pvbar span{flex:1}.pvbar button{border:0;background:var(--brand);color:#fff;border-radius:12px;height:34px;padding:0 12px;font-weight:700;font-size:13px}
.pvtime{display:inline-flex;align-items:center;gap:5px;font-size:12.5px;font-weight:700;color:var(--muted)}
.pvroom{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:18px;background:var(--chip);width:100%;border:0;text-align:left;color:var(--ink)}
.pvroom small{display:block;font-size:11px;font-weight:800;letter-spacing:.04em;color:var(--tint-text)}
.pvroom b{display:block;font-size:15px}.pvroom .pvj{margin-left:auto;background:var(--brand);color:#fff;border-radius:14px;padding:8px 14px;font-weight:800;font-size:14px}
#cropx{position:fixed;inset:0;z-index:2147483000;background:#000;color:#fff;display:flex;flex-direction:column;font-family:-apple-system,system-ui,sans-serif;-webkit-user-select:none;user-select:none}
#cropx .cxh{display:flex;align-items:center;gap:10px;padding:max(env(safe-area-inset-top),18px) 22px 14px;font-size:15px;line-height:1.35}
#cropx .cxh svg{width:22px;height:22px;flex-shrink:0;stroke:#fff;fill:none;stroke-width:2}
#cropx .cxs{flex:1;min-height:0;position:relative;overflow:hidden;touch-action:none}
#cropx .cxs img{position:absolute;left:0;top:0;transform-origin:0 0;max-width:none;pointer-events:none}
#cropx .cxc{position:absolute;border-radius:50%;border:2px dashed rgba(255,255,255,.95);box-shadow:0 0 0 9999px rgba(0,0,0,.55);pointer-events:none}
#cropx .cxz{display:flex;align-items:center;gap:12px;padding:14px 26px 4px}
#cropx .cxz span{font-size:22px;font-weight:300;width:18px;text-align:center;opacity:.8}
#cropx .cxz input{flex:1;accent-color:#E0101F;height:30px}
#cropx .cxt{text-align:center;font-size:13.5px;color:rgba(255,255,255,.7);padding:4px 24px 12px}
#cropx .cxf{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 18px max(env(safe-area-inset-bottom),18px);background:#1A1A1F}
#cropx .cxf button{height:50px;border-radius:25px;border:0;font-size:17px;font-weight:700;padding:0 26px}
#cropx .cxno{background:#2C2C33;color:#fff}#cropx .cxok{background:#E0101F;color:#fff;min-width:110px;white-space:nowrap;padding:0 20px!important}#cropx .cxf button{white-space:normal;line-height:1.15;flex:1 1 0;min-width:0;padding:0 12px!important;font-size:16px}#cropx .cxf .cxr{flex:0 0 50px}#cropx .cxf .cxok{flex:1.4 1 0}
#cropx .cxr{width:50px;padding:0!important;background:transparent!important;color:#fff;display:flex;align-items:center;justify-content:center}
#cropx .cxr svg{width:28px;height:28px;stroke:#fff;fill:none;stroke-width:2;stroke-linecap:round}
</style>`);

change("photo view: code", "function authDone(){", `
// --- the crop screen (HelloTalk style, our red): drag to move, pinch or slider to zoom, rotate ---
function cropPhoto(file){ return new Promise((done)=>{
  const url=URL.createObjectURL(file), img=new Image(); const T=(s)=>{ try{ return TX(s); }catch(e){ return s; } };
  img.onerror=()=>{ URL.revokeObjectURL(url); done(null); };
  img.onload=()=>{
    const ar=document.documentElement.dir==='rtl';
    const w=document.createElement('div'); w.id='cropx'; if(ar) w.dir='rtl';
    w.innerHTML='<div class="cxh"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M12 7v6M12 16.5v.5" stroke-linecap="round"/></svg><span>'+esc(T('A real, clear photo helps you find language partners'))+'</span></div>'
      +'<div class="cxs"><div class="cxc"></div></div>'
      +'<div class="cxz"><span>−</span><input type="range" min="1" max="4" step="0.01" value="1" aria-label="'+esc(T('Zoom'))+'"><span>+</span></div>'
      +'<div class="cxt">'+esc(T('Drag to move · pinch or slide to zoom · keep your face in the circle'))+'</div>'
      +'<div class="cxf"><button class="cxno">'+esc(T('Cancel'))+'</button><button class="cxr" aria-label="'+esc(T('Rotate'))+'"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/></svg></button><button class="cxok">'+esc(T('Use photo'))+'</button></div>';
    document.body.appendChild(w); img.draggable=false; const st=w.querySelector('.cxs'), circ=w.querySelector('.cxc'), zr=w.querySelector('input'); st.insertBefore(img,circ);
    let rot=0, s=1, tx=0, ty=0, D=0, cx=0, cy=0;
    const dims=()=>rot%180?[img.naturalHeight,img.naturalWidth]:[img.naturalWidth,img.naturalHeight];
    const base=()=>{ const [a,b]=dims(); return D/Math.min(a,b); };
    const clamp=()=>{ const [a,b]=dims(), k=base()*s, mx=Math.max(0,(a*k-D)/2), my=Math.max(0,(b*k-D)/2); tx=Math.max(-mx,Math.min(mx,tx)); ty=Math.max(-my,Math.min(my,ty)); };
    const draw=()=>{ clamp(); const k=base()*s; img.style.width=img.naturalWidth+'px'; img.style.height=img.naturalHeight+'px';
      img.style.transform='translate('+(cx+tx)+'px,'+(cy+ty)+'px) rotate('+rot+'deg) scale('+k+') translate('+(-img.naturalWidth/2)+'px,'+(-img.naturalHeight/2)+'px)'; zr.value=s; };
    const lay=()=>{ const r=st.getBoundingClientRect(); D=Math.max(120,Math.min(r.width-24,r.height-24)); cx=r.width/2; cy=r.height/2; Object.assign(circ.style,{width:D+'px',height:D+'px',left:(cx-D/2)+'px',top:(cy-D/2)+'px'}); draw(); };
    lay(); const onR=()=>lay(); window.addEventListener('resize',onR);
    const pts=new Map(); let last=null;
    const snap=()=>{ const v=[...pts.values()]; if(v.length>=2){ const [p,q]=v; return {d:Math.hypot(p.x-q.x,p.y-q.y),x:(p.x+q.x)/2,y:(p.y+q.y)/2}; } return v[0]?{d:0,x:v[0].x,y:v[0].y}:null; };
    st.addEventListener('pointerdown',(e)=>{ st.setPointerCapture(e.pointerId); pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); last=snap(); });
    st.addEventListener('pointermove',(e)=>{ if(!pts.has(e.pointerId)) return; pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); const n=snap(); if(!n||!last) return;
      if(n.d&&last.d){ const ns=Math.max(1,Math.min(4,s*n.d/last.d)), f=ns/s; tx*=f; ty*=f; s=ns; }
      tx+=n.x-last.x; ty+=n.y-last.y; last=n; draw(); });
    const up=(e)=>{ pts.delete(e.pointerId); last=snap(); }; st.addEventListener('pointerup',up); st.addEventListener('pointercancel',up);
    st.addEventListener('wheel',(e)=>{ e.preventDefault(); const ns=Math.max(1,Math.min(4,s*(e.deltaY<0?1.08:1/1.08))), f=ns/s; tx*=f; ty*=f; s=ns; draw(); },{passive:false});
    zr.addEventListener('input',()=>{ const ns=+zr.value, f=ns/s; tx*=f; ty*=f; s=ns; draw(); });
    const close=(v)=>{ window.removeEventListener('resize',onR); w.remove(); URL.revokeObjectURL(url); done(v); };
    w.querySelector('.cxr').onclick=()=>{ rot=(rot+270)%360; [tx,ty]=[ty,-tx]; draw(); };
    w.querySelector('.cxno').onclick=()=>close(null);
    w.querySelector('.cxok').onclick=()=>{ const sz=640, f=sz/D, c=document.createElement('canvas'); c.width=c.height=sz; const g=c.getContext('2d'); g.fillStyle='#000'; g.fillRect(0,0,sz,sz);
      g.translate(sz/2+tx*f,sz/2+ty*f); g.rotate(rot*Math.PI/180); g.scale(base()*s*f,base()*s*f); g.drawImage(img,-img.naturalWidth/2,-img.naturalHeight/2);
      c.toBlob((b)=>close(b),'image/jpeg',.86); };
  };
  img.src=url; }); }
// keep old photos so they can be put back (newest first, max 8)
function photoKeepOld(){ const o=S.me.photo; if(o&&/^https:/.test(o)){ S.me.prevPhotos=[o,...(S.me.prevPhotos||[]).filter(x=>x!==o)].slice(0,8); } }
function photoSetOld(u){ if(!u||u===S.me.photo) return; const cur=S.me.photo; S.me.prevPhotos=(S.me.prevPhotos||[]).filter(x=>x!==u); if(cur&&/^https:/.test(cur)) S.me.prevPhotos=[cur,...S.me.prevPhotos].slice(0,8); S.me.photo=u; S.me.photoBg='#222'; save(); render(); profSync(); toast('Profile photo changed'); }
// the full-screen photo: yours (with change options) or someone else's (look + share)
function vPhoto(id){ const me=id==='me', p=me?{name:S.me.name,photo:S.me.photo,color:S.me.photoBg||'linear-gradient(135deg,#FF4A2E,#B4004E)',video:S.me.video}:P[id];
  if(!p) return '<div class="screen pushed pview" data-swipe></div>';
  const pic=p.photo&&/^https:/.test(p.photo)?'<img src="'+esc(p.photo)+'" alt="" draggable="false">':'<span class="pvface" style="background:'+p.color+'">'+(p.photo?'<span style="font-size:.8em">'+p.photo+'</span>':esc((p.name||'?')[0]))+'</span>';
  const prev=me?(S.me.prevPhotos||[]).filter(u=>u!==S.me.photo):[];
  const real=me&&S.sbUid, dis=UI.photoBusy?'disabled':'';
  const btns=me?'<button class="pvb" data-a="'+(real?'realphoto':'sheet')+'" data-v="'+(real?'lib':'photopick')+'" '+dis+'>'+ic('photo')+'<span>Choose from library</span></button>'
     +'<button class="pvb" data-a="'+(real?'realphoto':'sheet')+'" data-v="'+(real?'cam':'photopick')+'" '+dis+'>'+ic('camera')+'<span>Take a photo</span></button>'
     +(prev.length?'<div class="pvprev"><b>Previous photos</b><div class="pvrow">'+prev.map((u,i)=>'<button data-a="pv-old" data-v="'+i+'" aria-label="Use this photo again"><img src="'+esc(u)+'" alt="" draggable="false"></button>').join('')+'</div></div>':'')
     +'<button class="pvb" data-a="sheet" data-v="intro">'+ic('video')+'<span>'+(S.me.video?'My intro video':'Add an intro video')+'</span></button>'
    :(p.video?'<button class="pvb" data-a="toast" data-v="Playing '+esc(p.name)+'’s intro video (demo)">'+ic('video')+'<span>Watch intro video</span></button>':'');
  return '<div class="screen pushed pview" data-swipe><div class="pvtop"><button class="pvx" data-a="back" aria-label="Close">'+ic('close')+'</button><span style="flex:1"></span><button class="pvsh" data-a="share" data-v="profile|'+id+'">Share</button></div>'
    +'<div class="pvimg" id="pvimg"><span class="pvpic">'+pic+'</span></div><div class="pvhint">Pinch or double-tap to zoom</div>'
    +'<div class="pvbtns">'+btns+'</div></div>'; }
// pinch / double-tap zoom on the full-screen photo (no redraw needed)
(function(){ let z=1,x=0,y=0,pts=new Map(),last=null,tapT=0;
  const el=()=>{ const b=document.getElementById('pvimg'); return b&&b.querySelector('.pvpic'); };
  const put=(anim)=>{ const e=el(); if(!e) return; e.style.transition=anim?'transform .2s':'none'; e.style.transform='translate('+x+'px,'+y+'px) scale('+z+')'; };
  const snap=()=>{ const v=[...pts.values()]; return v.length>=2?{d:Math.hypot(v[0].x-v[1].x,v[0].y-v[1].y),x:(v[0].x+v[1].x)/2,y:(v[0].y+v[1].y)/2}:v[0]?{d:0,x:v[0].x,y:v[0].y}:null; };
  document.addEventListener('pointerdown',(e)=>{ const b=e.target.closest&&e.target.closest('#pvimg'); if(!b) return; if(!pts.size&&!b.dataset.z){ b.dataset.z=1; z=1;x=0;y=0; }
    pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); last=snap();
    if(pts.size===1){ const t=Date.now(); if(t-tapT<300){ if(z>1){ z=1;x=0;y=0; } else z=2.2; put(1); tapT=0; } else tapT=t; } },true);
  document.addEventListener('pointermove',(e)=>{ if(!pts.has(e.pointerId)) return; pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); const n=snap(); if(!n||!last) return;
    if(n.d&&last.d) z=Math.max(1,Math.min(5,z*n.d/last.d)); if(z>1||n.d){ x+=n.x-last.x; y+=n.y-last.y; } last=n; put(0); },true);
  const up=(e)=>{ if(!pts.has(e.pointerId)) return; pts.delete(e.pointerId); last=snap(); if(!pts.size&&z<=1.02){ z=1;x=0;y=0; put(1); } };
  document.addEventListener('pointerup',up,true); document.addEventListener('pointercancel',up,true); })();
function authDone(){`);

// the picker now goes through the crop screen first
change("photo view: crop before upload", "inp.onchange=async()=>{ const f=inp.files&&inp.files[0]; inp.remove(); if(!f) return; UI.photoBusy=true; render(); toast('Uploading your photo…');\n    try{ const img=await new Promise((ok,ko)=>{ const im=new Image(); im.onload=()=>ok(im); im.onerror=ko; im.src=URL.createObjectURL(f); });\n      const sz=640, sc=Math.max(sz/img.width,sz/img.height), c=document.createElement('canvas'); c.width=c.height=sz; const g=c.getContext('2d'); g.drawImage(img,(sz-img.width*sc)/2,(sz-img.height*sc)/2,img.width*sc,img.height*sc);\n      const blob=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.86));",
  "inp.onchange=async()=>{ const f=inp.files&&inp.files[0]; inp.remove(); if(!f) return; const blob=await cropPhoto(f); if(!blob) return; UI.photoBusy=true; render(); toast('Uploading your photo…');\n    try{");
change("photo view: keep the old photo", "S.me.photo=SBC.url+'/storage/v1/object/public/avatars/'+path;", "photoKeepOld(); S.me.photo=SBC.url+'/storage/v1/object/public/avatars/'+path;");
change("photo view: route", "preview:vPreview,", "preview:vPreview,photo:()=>vPhoto(c.id),");
change("photo view: put an old photo back", "case 'realphoto':", "case 'pv-old': photoSetOld((S.me.prevPhotos||[]).filter(u=>u!==S.me.photo)[+v]); break;\n    case 'realphoto':");
// Me card: tap the photo → full screen; new "See my profile" button
change("photo view: Me photo opens full screen", "<button data-a=\"${me.video?'toast':'sheet'}\" data-v=\"${me.video?'Playing your intro video (demo)':'intro'}\" style=\"border:0;background:none;padding:0;position:relative;flex-shrink:0\" aria-label=\"${me.video?'Play my intro video':'Add an intro video'}\">${av('me',72)}",
  "<button data-a=\"go\" data-v=\"photo:me\" style=\"border:0;background:none;padding:0;position:relative;flex-shrink:0\" aria-label=\"See my photo\">${av('me',72)}");
change("photo view: See my profile button", "<span>Views</span></button></div>", "<span>Views</span></button></div><button class=\"mypv\" data-a=\"go\" data-v=\"preview\">${ic('eye')}<span>See my profile as others see it</span></button>");
// other people's profiles: tap the photo → full screen (intro video is in there)
change("photo view: their photo opens full screen", "<button data-a=\"toast\" data-v=\"${p.video?'Playing '+p.name+'’s intro video (demo)':p.name+' hasn’t added an intro video yet'}\" style=\"border:0;background:none;padding:0;position:relative\" aria-label=\"Intro video\">",
  "<button data-a=\"go\" data-v=\"photo:${id}\" style=\"border:0;background:none;padding:0;position:relative\" aria-label=\"See photo\">");
// Edit profile: photo opens full screen, camera button = change photo
change("photo view: edit profile photo", "<div class=\"eav\"><span>${av('me',112)}</span><button class=\"ecam\" data-a=\"sheet\" data-v=\"intro\" aria-label=\"Change photo\">",
  "<div class=\"eav\"><button data-a=\"go\" data-v=\"photo:me\" style=\"border:0;background:none;padding:0\" aria-label=\"See my photo\">${av('me',112)}</button><button class=\"ecam\" data-a=\"go\" data-v=\"photo:me\" aria-label=\"Change photo\">");
// preview: clear bar, local time, and "In a room now · Join" when you host one
change("photo view: preview header", "${topBar('Your profile (preview)')}<div class=\"scroll\"><div class=\"pad\" style=\"display:flex;flex-direction:column;gap:14px;padding-bottom:24px\">\n    <div class=\"glass\" style=\"padding:10px 14px;font-size:13px;font-weight:700;color:var(--tint-text);background:var(--tint);border-color:transparent\">${ic('eye','style=\"width:14px;height:14px;vertical-align:-2px\"')} This is what other people see</div>",
  "${topBar('Your profile (preview)')}<div class=\"scroll\"><div class=\"pad\" style=\"display:flex;flex-direction:column;gap:14px;padding-bottom:24px\">\n    <div class=\"pvbar\">${ic('eye','style=\"width:16px;height:16px\"')}<span>This is what other people see</span><button data-a=\"back\">Close preview</button></div>");
change("photo view: preview photo + time + room", "<div style=\"display:flex;align-items:center;gap:16px\"><span style=\"position:relative\">${av('me',88)}${S.prefs.showOnline?",
  "${(()=>{ const r=(S.rooms||[]).find(x=>x.host==='me'&&!x.ended&&!x.planned), l=!r&&(S.lives||[]).find(x=>x.host==='me'&&!x.ended); const x=r||l; return x?`<button class=\"pvroom\" data-a=\"go\" data-v=\"${r?'room':'live'}:${x.id}\">${av('me',42,{noflag:1})}<span style=\"min-width:0\"><small>${r?'IN A ROOM NOW':'LIVE NOW'}</small><b class=\"uname\">${esc(x.title||'')}</b></span><span class=\"pvj\">Join</span></button>`:''; })()}<div style=\"display:flex;align-items:center;gap:16px\"><button data-a=\"go\" data-v=\"photo:me\" style=\"border:0;background:none;padding:0;position:relative\" aria-label=\"See my photo\">${av('me',88)}</button><span style=\"position:relative;display:none\">${S.prefs.showOnline?");
change("photo view: preview local time", "<span style=\"font-size:12.5px;font-weight:700;color:${S.prefs.showOnline?'var(--good)':'var(--muted)'}\">${S.prefs.showOnline?'● Online now':'Online status hidden'}</span>",
  "<span style=\"font-size:12.5px;font-weight:700;color:${S.prefs.showOnline?'var(--good)':'var(--muted)'}\">${S.prefs.showOnline?'● Online now':'Online status hidden'}</span><span class=\"pvtime\">${ic('clock','style=\"width:13px;height:13px\"')}${new Date().toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'})} <span>local time</span></span>");
change("photo view: translations", "Add a short bio|", [
  "A real, clear photo helps you find language partners|Une vraie photo nette t’aide à trouver des partenaires de langue|Una foto real y clara te ayuda a encontrar compañeros de idioma|Uma foto real e nítida ajuda você a encontrar parceiros de idioma|Ein echtes, klares Foto hilft dir, Sprachpartner zu finden|Una foto vera e nitida ti aiuta a trovare partner linguistici|本物のはっきりした写真は言語パートナー探しに役立ちます|صورة حقيقية وواضحة تساعدك على إيجاد شركاء لغة",
  "Drag to move · pinch or slide to zoom · keep your face in the circle|Fais glisser pour déplacer · pince ou glisse pour zoomer · garde ton visage dans le cercle|Arrastra para mover · pellizca o desliza para hacer zoom · mantén tu cara en el círculo|Arraste para mover · faça pinça ou deslize para dar zoom · mantenha o rosto no círculo|Ziehen zum Verschieben · mit zwei Fingern oder dem Regler zoomen · Gesicht im Kreis halten|Trascina per spostare · pizzica o scorri per lo zoom · tieni il viso nel cerchio|ドラッグで移動 · ピンチかスライダーで拡大 · 顔を円の中に|اسحب للتحريك · قرّب بإصبعين أو بالشريط · أبقِ وجهك داخل الدائرة",
  "Use photo|Utiliser la photo|Usar foto|Usar foto|Foto verwenden|Usa foto|この写真を使う|استخدم الصورة",
  "Rotate|Pivoter|Girar|Girar|Drehen|Ruota|回転|تدوير",
  "Zoom|Zoom|Zoom|Zoom|Zoom|Zoom|ズーム|تكبير",
  "Choose from library|Choisir dans la galerie|Elegir de la galería|Escolher da galeria|Aus der Mediathek wählen|Scegli dalla galleria|ライブラリから選ぶ|اختر من المعرض",
  "Take a photo|Prendre une photo|Hacer una foto|Tirar uma foto|Foto aufnehmen|Scatta una foto|写真を撮る|التقط صورة",
  "Previous photos|Photos précédentes|Fotos anteriores|Fotos anteriores|Frühere Fotos|Foto precedenti|以前の写真|الصور السابقة",
  "Use this photo again|Réutiliser cette photo|Usar esta foto otra vez|Usar esta foto de novo|Dieses Foto wieder verwenden|Usa di nuovo questa foto|この写真をもう一度使う|استخدم هذه الصورة مجددًا",
  "My intro video|Ma vidéo de présentation|Mi vídeo de presentación|Meu vídeo de apresentação|Mein Vorstellungsvideo|Il mio video di presentazione|自己紹介動画|فيديو التعريف الخاص بي",
  "Watch intro video|Voir la vidéo de présentation|Ver vídeo de presentación|Ver vídeo de apresentação|Vorstellungsvideo ansehen|Guarda il video di presentazione|自己紹介動画を見る|شاهد فيديو التعريف",
  "Pinch or double-tap to zoom|Pince ou touche deux fois pour zoomer|Pellizca o toca dos veces para hacer zoom|Faça pinça ou toque duas vezes para dar zoom|Mit zwei Fingern oder Doppeltippen zoomen|Pizzica o tocca due volte per lo zoom|ピンチかダブルタップで拡大|قرّب بإصبعين أو بالنقر مرتين",
  "See my photo|Voir ma photo|Ver mi foto|Ver minha foto|Mein Foto ansehen|Vedi la mia foto|自分の写真を見る|عرض صورتي",
  "See photo|Voir la photo|Ver foto|Ver foto|Foto ansehen|Vedi foto|写真を見る|عرض الصورة",
  "See my profile as others see it|Voir mon profil comme les autres le voient|Ver mi perfil como lo ven los demás|Ver meu perfil como os outros veem|Mein Profil so sehen, wie andere es sehen|Vedi il mio profilo come lo vedono gli altri|他の人から見た自分のプロフィール|اعرض ملفي كما يراه الآخرون",
  "Close preview|Fermer l’aperçu|Cerrar vista previa|Fechar prévia|Vorschau schließen|Chiudi anteprima|プレビューを閉じる|إغلاق المعاينة",
  "local time|heure locale|hora local|hora local|Ortszeit|ora locale|現地時間|التوقيت المحلي",
  "IN A ROOM NOW|DANS UN SALON|EN UNA SALA AHORA|NUMA SALA AGORA|GERADE IN EINEM RAUM|IN UNA STANZA ORA|ルームに参加中|في غرفة الآن",
  "LIVE NOW|EN DIRECT|EN DIRECTO|AO VIVO|JETZT LIVE|IN DIRETTA|ライブ中|مباشر الآن",
  "Profile photo changed|Photo de profil changée|Foto de perfil cambiada|Foto de perfil alterada|Profilfoto geändert|Foto profilo cambiata|プロフィール写真を変更しました|تم تغيير صورة الملف الشخصي",
  ].join("\n") + "\nAdd a short bio|");

// ===== Their local time in chats, from the time zone on their phone (30 Nov 2026) =====
change("tz: phone time zone wins", "function localTime(p){ const tz=TZ_CITY[p.city]||TZ_CC[p.cc]; if(!tz) return '';",
  "function tzOf(p){ return (p&&p.tz)||TZ_CITY[p.city]||TZ_CC[p.cc]||''; }\nfunction myTz(){ try{ return Intl.DateTimeFormat().resolvedOptions().timeZone||''; }catch(e){ return ''; } }\n// short version for the chat header: 08:19 (−6 h)\nfunction chatTime(p){ const tz=tzOf(p); if(!tz) return ''; try{ const now=new Date(), t=now.toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit',timeZone:tz}); const off=z=>new Date(now.toLocaleString('en-US',{timeZone:z})).getTime(); const h=Math.round((off(tz)-off(myTz()))/36e5);\n  return `<span class=\"ctime\" aria-label=\"${TX('Local time')} ${t}\">${ic('clock')}${t}${h?` <small>(${h>0?'+':'−'}${Math.abs(h)} h)</small>`:''}</span>`; }catch(e){ return ''; } }\nfunction localTime(p){ const tz=tzOf(p); if(!tz) return '';");
change("tz: chat header shows their time", "${(UI.typing||{})[id]?'typing…':(p.online?'Online now':'Active today')+' · '+p.city}</span>",
  "${(UI.typing||{})[id]?'typing…':(p.online||!chatTime(p)?(p.online?'Online now':'Active today'):'')}${(UI.typing||{})[id]?'':chatTime(p)}</span>");
change("tz: send my phone's time zone with the profile", "avatar_url:/^https:/.test(m.photo||'')?m.photo:null}; }", "avatar_url:/^https:/.test(m.photo||'')?m.photo:null, time_zone:myTz()||null}; }");
change("tz: CSS", "</style>", `.ctime:first-child{margin-left:0!important}
.ctime{display:inline-flex;align-items:center;gap:3px;margin-left:6px;color:var(--muted);font-weight:600}
.ctime svg{width:12px;height:12px;fill:none;stroke:currentColor;stroke-width:2.2}
.ctime small{font-size:.9em;opacity:.8}
</style>`);

// ===== Full audit fixes, app side (30 Nov 2026) =====
// Supabase client: one shared token refresh, never send a request "logged out" by accident, my_account() for your own data,
// log-out clears this phone first.
change("audit: no request without a login", "if(auth!==false){ const t=await SB.token(); if(t) h.Authorization='Bearer '+t; }",
  "if(auth!==false){ const t=await SB.token(); if(!t){ const x=new Error('not_signed_in'); x.code='auth'; throw x; } h.Authorization='Bearer '+t; }");
change("audit: one token refresh at a time", "async token(){ let s=SB.sess(); if(!s) return null; if((s.expires_at||0)*1000-Date.now()<60000){ try{ const j=await SB.call('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:s.refresh_token})},false); s=SB.wrap(j); SB.keep(s); }catch(e){ if(e.status===400||e.status===401) SB.keep(null); return null; } } return s.access_token; },",
  "async token(){ const s=SB.sess(); if(!s) return null; if((s.expires_at||0)*1000-Date.now()>=60000) return s.access_token;\n    if(!SB._ref) SB._ref=(async()=>{ try{ const j=await SB.call('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:s.refresh_token})},false); const n=SB.wrap(j); if(!n.user&&s.user) n.user=s.user; SB.keep(n); return n.access_token; }catch(e){ if(e.status===400||e.status===401) SB.keep(null); return null; } finally{ setTimeout(()=>{ SB._ref=null; },0); } })();\n    return SB._ref; },");
change("audit: your own account in one call", "async profile(uid){ const r=await SB.call('/rest/v1/profiles?id=eq.'+uid+'&select=*'); return (r&&r[0])||null; },",
  "async profile(){ return (await SB.rpc('my_account'))||null; },");
change("audit: log out clears this phone first", "async logout(){ try{ await SB.call('/auth/v1/logout',{method:'POST'}); }catch(e){} SB.keep(null); }",
  "async logout(){ const s=SB.sess(); SB.keep(null); SB._ref=null; if(!s||!s.access_token) return; try{ await fetch(SBC.url+'/auth/v1/logout',{method:'POST',headers:{apikey:SBC.key,Authorization:'Bearer '+s.access_token}}); }catch(e){} }");

// log-in: finished accounts load everything (birthday, gender, languages…); unfinished ones resume sign-up where they stopped;
// a server/network error is shown instead of being taken for "new account"
change("audit: new log-in flow", "async function sbAfterVerify(s,via){", `async function sbAfterVerify(s,via){ via=via||'email'; const A=UI.auth||(UI.auth={mode:'signin'}); const uid=s.user&&s.user.id; let p=null;
  for(let k=0;;k++){ try{ p=await SB.profile(); break; }catch(e){ if(k<2&&e.code!=='auth'){ await new Promise(r=>setTimeout(r,1000*(k+1))); continue; } SB.keep(null); if(UI.auth){ UI.auth.code=''; UI.auth.step=UI.auth.m==='email'?'email':'pick'; } render(); toast(e.code==='offline'?sbErrText(e):'Couldn’t load your account · Ask for a new code and try again',6000); return; } }
  const fill=()=>{ Object.assign(S.me,{name:p.display_name||'',handle:p.username||'',cc:p.country_code||'',city:p.city||'',bio:p.bio||'',interests:p.interests||[],gender:GENDER_BACK[p.gender]||'',photo:p.avatar_url||'',video:false},p.details||{});
    if(p.birthdate) S.me.bday=p.birthdate; if(p.avatar_url) S.me.photoBg='#222'; S.prefs.showCity=p.show_city!==false; S.prefs.showAge=p.show_age!==false; S.prefs.showOnline=p.show_online!==false; S.sbHandle=p.username;
    const L=p.languages||[], nat=L.filter(x=>x.kind==='native').map(x=>LNAME_OF(x.language_code)), lrn=L.filter(x=>x.kind==='learning');
    S.me.natives=nat; S.me.native=nat[0]||''; S.me.langs=lrn.map(x=>LNAME_OF(x.language_code)); S.me.levels={}; lrn.forEach(x=>{ S.me.levels[LNAME_OF(x.language_code)]=x.level; }); S.me.learning=S.me.langs[0]||''; S.me.level=S.me.levels[S.me.learning]||'';
    S.me.prevPhotos=(S.me.prevPhotos||[]).filter(u=>u!==S.me.photo); try{ S.sbSynced=JSON.stringify(profSnap()); }catch(e){} };
  if(p&&p.signup_done){ const o=acctsLoad(); const hit=Object.values(o).find(a=>a&&a.sbUid===uid); if(S.me.handle&&S.lastAuth&&S.sbUid!==uid) stashAcct();
    if(hit) loadAcct(hit); else if(S.sbUid!==uid) newAcct(via);
    S.sbUid=uid; S.sbProfile=true; S.sbDonePend=false; S.lastAuth=via; S.links=S.links||{}; S.links[via]=true; fill(); if(typeof payoutsCall==='function') payoutsCall('status').then(j=>{ S.payout=j.account||null; save(); }).catch(()=>{});
    if(UI.wLang) S.prefs.appLang=UI.wLang; S.signupRec=S.signupRec||{status:'finished'}; S.onboarded=true; S.toured=true; UI.auth=null; S.tab='moments'; S.stack=[]; save(); render(); toast('Welcome back, '+S.me.name+'!'); return; }
  if(p){ A.mode='create'; A.m=via; A.step=null; authDone(); S.sbUid=uid; S.sbProfile=true; S.lastAuth=via; S.authEmail=(s.user&&s.user.email)||S.authEmail; fill();
    UI.obSrc=true; UI.obStep=!S.me.natives.length?2:!S.me.langs.length?3:4; UI.uname=S.me.handle; save(); render(); toast('Welcome back · Let’s finish your profile'); return; }
  return sbAfterVerify_new(s,via); }
async function sbAfterVerify_new(s,via){`);
change("audit: new accounts skip the old profile check", "async function sbAfterVerify_new(s,via){ via=via||'email'; const A=UI.auth||(UI.auth={mode:'signin'}); const uid=s.user&&s.user.id; let p=null; try{ p=await SB.profile(uid); }catch(e){}",
  "async function sbAfterVerify_new(s,via){ via=via||'email'; const A=UI.auth||(UI.auth={mode:'signin'}); const uid=s.user&&s.user.id; let p=null;");
// Verify tapped twice / auto-check + paste: stay busy until the whole log-in is done
change("audit: verify stays busy until logged in", "SB.verify(A.email,A.code).then(s=>{ UI.authBusy=null; return sbAfterVerify(s); }).catch(e=>{ UI.authBusy=null;",
  "SB.verify(A.email,A.code).then(s=>sbAfterVerify(s)).then(()=>{ UI.authBusy=null; render(); }).catch(e=>{ UI.authBusy=null;");
change("audit: google link with a broken address", "if(i>0) q[decodeURIComponent(kv.slice(0,i))]=decodeURIComponent(kv.slice(i+1).replace(/\\+/g,' ')); });",
  "if(i>0) try{ q[decodeURIComponent(kv.slice(0,i))]=decodeURIComponent(kv.slice(i+1).replace(/\\+/g,' ')); }catch(e){} });");
// the server learns when sign-up is really finished (another phone then opens the app instead of skipping steps)
change("audit: tell the server sign-up is finished", "sigRec('finished'); S.onboarded=true;", "sigRec('finished'); if(S.sbUid){ S.sbDonePend=true; sbFinish(); } S.onboarded=true;");
change("audit: finish helper", "function authDone(){", "function sbFinish(){ if(!S.sbUid||!S.sbDonePend||sbFinish.busy) return; sbFinish.busy=true; SB.rpc('finish_signup').then(()=>{ S.sbDonePend=false; save(); }).catch(()=>{}).finally(()=>{ sbFinish.busy=false; }); }\nfunction authDone(){");
// profile sync: check again when the timer fires (log-out / another account meanwhile), retry the finish flag
change("audit: profile sync checks when it fires", "function profSync(){ if(!S.sbUid||!S.sbProfile||!S.onboarded) return; clearTimeout(profSync.t); profSync.t=setTimeout(async()=>{",
  "function profSync(){ if(!S.sbUid||!S.sbProfile||!S.onboarded) return; if(S.sbDonePend) sbFinish(); clearTimeout(profSync.t); const u0=S.sbUid; profSync.t=setTimeout(async()=>{ if(S.sbUid!==u0||!S.sbProfile||!S.onboarded) return;");
// My languages → saved on the server too
change("audit: language changes saved on the server", "case 'lg-save': { if(!UI.lgd){ pop(); break; }; lgSave();",
  "case 'lg-save': { if(!UI.lgd){ pop(); break; }; lgSave(); if(S.sbUid&&S.sbProfile) SB.rpc('set_languages',{p_native:(S.me.natives||[]).map(langCode),p_learning:(S.me.langs||[]).map(l=>({code:langCode(l),level:(S.me.levels||{})[l]||'A1'}))}).catch(e=>toast(sbErrText(e),5000));");
// log-out: nothing from this account carries over
change("audit: clean log-out", "case 'logout': if(S.sbUid) SB.logout();", "case 'logout': if(S.sbUid) SB.logout(); sbClean();");
change("audit: clean log-out 2", "case 'logoutgo': { if(S.sbUid) SB.logout();", "case 'logoutgo': { if(S.sbUid) SB.logout(); sbClean();");
change("audit: clean helper", "function authDone(){", "function sbClean(){ try{ clearTimeout(profSync.t); }catch(e){} profSync.uBusy=false; UI.payBusy=false; UI.photoBusy=false; UI.unameSrv=null; UI.authBusy=null; try{ window.cropClose&&window.cropClose(); }catch(e){} }\nfunction authDone(){");
// photo upload: needs a login; a cancelled picker leaves nothing behind
change("audit: photo needs a login", "const path=S.sbUid+'/avatar-'+Date.now()+'.jpg'; const t=await SB.token();", "const path=S.sbUid+'/avatar-'+Date.now()+'.jpg'; const t=await SB.token(); if(!t) throw new Error('auth');");
change("audit: cancelled picker", "inp.style.display='none';\n  inp.onchange=", "inp.style.display='none'; inp.addEventListener('cancel',()=>inp.remove());\n  inp.onchange=");
// crop screen: only one at a time; closes on log-out and when a call starts
change("audit: one crop screen", "img.onload=()=>{\n    const ar=document.documentElement.dir==='rtl';", "img.onload=()=>{ if(window.cropClose) window.cropClose();\n    const ar=document.documentElement.dir==='rtl';");
change("audit: crop close handle", "const close=(v)=>{ window.removeEventListener('resize',onR); w.remove(); URL.revokeObjectURL(url); done(v); };",
  "const close=(v)=>{ window.removeEventListener('resize',onR); w.remove(); URL.revokeObjectURL(url); window.cropClose=null; done(v); }; window.cropClose=()=>close(null);");
change("audit: a call closes the crop screen", "function incomingCall(who,type){ if(!who||!P[who]||UI.call||UI.gcall||UI.inCall||isBlocked(who)) return false;",
  "function incomingCall(who,type){ if(!who||!P[who]||UI.call||UI.gcall||UI.inCall||isBlocked(who)) return false; if(window.cropClose) window.cropClose();");
// old photos: never listed twice
change("audit: old photos never twice", "S.me.prevPhotos=(S.me.prevPhotos||[]).filter(x=>x!==u); if(cur&&/^https:/.test(cur)) S.me.prevPhotos=[cur,...S.me.prevPhotos].slice(0,8);",
  "S.me.prevPhotos=(S.me.prevPhotos||[]).filter(x=>x!==u&&x!==cur); if(cur&&/^https:/.test(cur)) S.me.prevPhotos=[cur,...S.me.prevPhotos].slice(0,8);");
// deleting messages never shifts the other messages (replies point at messages by their place in the chat)
change("audit: deleted correction keeps its place", "S.chats[cid].msgs=S.chats[cid].msgs.filter(x=>!(x&&x.f==='fix'&&old&&x.wrong===old)); }",
  "S.chats[cid].msgs.forEach(x=>{ if(x&&x.f==='fix'&&old&&x.wrong===old){ x.f=x.by==='me'?'me':'them'; x.del=true; x.t=''; } }); }");
change("audit: delete for me keeps places", "else S.chats[cid].msgs.splice(+ii,1);",
  "else { const mm=S.chats[cid].msgs[+ii]; if(mm){ mm.hid=true; } S.chats[cid].msgs.forEach(x=>{ if(x&&x.re&&+x.re.i===+ii){ x.re.sn=['This message is no longer here','']; x.re.t=''; } }); }");
// missed call while hosting a live: the chat shows in the list
change("audit: messages deleted for me stay hidden", "const msgs=c.msgs.map((m,i)=>{\n    if(m.f==='fix')", "const msgs=c.msgs.map((m,i)=>{ if(m&&m.hid) return '';\n    if(m.f==='fix')");
change("audit: chat preview skips hidden messages", "const last=(id)=>{const m=S.chats[id].msgs; const x=m[m.length-1];", "const last=(id)=>{const m=S.chats[id].msgs.filter(y=>!(y&&y.hid)); const x=m[m.length-1];");
change("audit: missed call chat in the list", "c.unread=(c.unread||0)+1; save(); return false; }", "c.unread=(c.unread||0)+1; S.order=[who,...S.order.filter(x=>x!==who)]; save(); return false; }");
// time zones: half-hour zones (India +5:30, Newfoundland −3:30) and no date parsing (safe on iPhone)
change("audit: tz offset helper", "function tzOf(p){", "function tzMin(z){ try{ const v=new Intl.DateTimeFormat('en-US',{timeZone:z,timeZoneName:'longOffset'}).formatToParts(new Date()).find(x=>x.type==='timeZoneName').value; const m=v.match(/([+-−])(\\d{1,2}):?(\\d{2})?/); return m?(m[1]==='+'?1:-1)*(+m[2]*60+(+m[3]||0)):0; }catch(e){ return 0; } }\nfunction tzDiff(tz){ const d=tzMin(tz)-tzMin(myTz()); if(!d) return ''; const a=Math.abs(d), s=d>0?'+':'−'; return a%60?s+Math.floor(a/60)+':'+String(a%60).padStart(2,'0'):s+(a/60)+' h'; }\nfunction tzOf(p){");
change("audit: chat time offset", "const off=z=>new Date(now.toLocaleString('en-US',{timeZone:z})).getTime(); const h=Math.round((off(tz)-off(myTz()))/36e5);", "const h=tzDiff(tz);");
change("audit: chat time offset text", "${h?` <small>(${h>0?'+':'−'}${Math.abs(h)} h)</small>`:''}", "${h?` <small>(${h})</small>`:''}");
change("audit: profile time offset", "const off=z=>{ const d=new Date(now.toLocaleString('en-US',{timeZone:z})); return d.getTime(); }; const mine=Intl.DateTimeFormat().resolvedOptions().timeZone; const h=Math.round((off(tz)-off(mine))/36e5);", "const h=tzDiff(tz);");
change("audit: profile time offset text", "${h?` <small>${h>0?'+':'−'}${Math.abs(h)} h</small>`:''}", "${h?` <small>${h}</small>`:''}");

// ── Teachers choose when Stripe pays their bank: every day / every week / every month ──
change("payout schedule: wallet row", "<span>${S.payout&&S.payout.payouts_enabled?'Payout account ready · Manage':S.payout&&S.payout.details_submitted?'Stripe is checking your details':'Set up payouts with Stripe'}</span></button>`:''}",
  "<span>${S.payout&&S.payout.payouts_enabled?'Payout account ready · Manage':S.payout&&S.payout.details_submitted?'Stripe is checking your details':'Set up payouts with Stripe'}</span></button>${S.payout&&S.payout.details_submitted?`<button class=\"btn small glass\" data-a=\"stripe-dash\" ${UI.dashBusy?'disabled':''}>${UI.dashBusy?'<span class=\"spin\"></span>':ic('globe','style=\"width:16px;height:16px\"')} <span>Open my Stripe</span> <span class=\"muted\" style=\"font-weight:600\">· ${TX('payday, bank, documents')}</span></button>`:''}`:''}");
change("payout schedule: sheet", "if(sh.t==='photopick') inner=`", "if(sh.t==='paysched'){ const P0=S.payout||{}, ps=UI.ps||(UI.ps={iv:P0.payout_interval||'weekly',an:P0.payout_anchor||(P0.payout_interval==='monthly'?'1':'friday')}); const wd=['monday','tuesday','wednesday','thursday','friday'], dn=(d)=>new Date(2024,0,d==='monday'?1:d==='tuesday'?2:d==='wednesday'?3:d==='thursday'?4:5).toLocaleDateString(LOC(),{weekday:'long'});\n    const opt=(k,l,sub)=>`<button class=\"psopt ${ps.iv===k?'on':''}\" data-a=\"ps-iv\" data-v=\"${k}\"><span class=\"psr\"></span><span style=\"flex:1;text-align:left\"><b>${l}</b><small>${sub}</small></span></button>`;\n    inner=`<div class=\"sheethead\"><h3>Payout schedule</h3><button class=\"ibtn\" data-a=\"close\" aria-label=\"Close\">${ic('close')}</button></div><span class=\"muted\" style=\"font-size:13.5px\">When Stripe sends your earnings to your bank. Money arrives 1–3 working days later.</span>`\n      +opt('daily','Every day','As soon as money is available')+opt('weekly','Every week','On the day you choose')+(ps.iv==='weekly'?`<div class=\"pschips\">${wd.map(d=>`<button class=\"chip ${ps.an===d?'on':''}\" data-a=\"ps-an\" data-v=\"${d}\">${esc(dn(d))}</button>`).join('')}</div>`:'')\n      +opt('monthly','Every month','On the day you choose')+(ps.iv==='monthly'?`<div class=\"pschips\">${['1','15','31'].map(d=>`<button class=\"chip ${String(ps.an)===d?'on':''}\" data-a=\"ps-an\" data-v=\"${d}\">${d==='31'?'Last day':d==='1'?'1st':'15th'}</button>`).join('')}</div>`:'')\n      +`<button class=\"btn block\" data-a=\"ps-save\" ${UI.psBusy?'disabled':''}>${UI.psBusy?'<span class=\"spin\"></span>':'Save'}</button>`; }\n  if(sh.t==='photopick') inner=`");
change("payout schedule: actions", "case 'realphoto':", `case 'ps-iv': UI.ps=UI.ps||{}; UI.ps.iv=v; UI.ps.an=v==='weekly'?'friday':v==='monthly'?'1':null; render(); break;
    case 'ps-an': UI.ps=UI.ps||{}; UI.ps.an=v; render(); break;
    case 'ps-save': { if(UI.psBusy||!UI.ps) break; UI.psBusy=true; render(); payoutsCall('schedule',{interval:UI.ps.iv,anchor:UI.ps.an}).then(j=>{ UI.psBusy=false; S.payout=Object.assign(S.payout||{},{payout_interval:j.schedule.interval,payout_anchor:j.schedule.anchor}); UI.ps=null; UI.sheet=null; save(); render(); toast('Payout schedule saved · '+schedText()); }).catch(e=>{ UI.psBusy=false; render(); toast(payoutErr(e),5000); }); break; }
    case 'realphoto':`);
change("payout schedule: text helper", "function authDone(){", "function schedText(){ const p=S.payout||{}, iv=p.payout_interval||'weekly', an=p.payout_anchor; if(iv==='daily') return TX('Every day'); if(iv==='monthly') return TX(an==='31'?'Last day of the month':an==='15'?'Every 15th':'Every 1st of the month');\n  const i=['monday','tuesday','wednesday','thursday','friday'].indexOf(an||'friday'); return TX('Every week')+' · '+new Date(2024,0,(i<0?4:i)+1).toLocaleDateString(LOC(),{weekday:'long'}); }\nfunction authDone(){");
change("payout schedule: CSS", "</style>", `.psopt{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;border:0;background:var(--chip);color:var(--ink);width:100%}
.psopt b{display:block;font-size:15px}.psopt small{display:block;color:var(--muted);font-size:12.5px;margin-top:2px}
.psr{width:20px;height:20px;border-radius:50%;border:2px solid var(--muted);flex-shrink:0}
.psopt.on .psr{border:6px solid var(--brand)}
.pschips{display:flex;gap:8px;flex-wrap:wrap;padding:0 4px}
</style>`);
change("audit: translations", "Add a short bio|", [
  "Couldn’t load your account|Impossible de charger ton compte|No se pudo cargar tu cuenta|Não foi possível carregar sua conta|Dein Konto konnte nicht geladen werden|Impossibile caricare il tuo account|アカウントを読み込めませんでした|تعذّر تحميل حسابك",
  "Ask for a new code and try again|Demande un nouveau code et réessaie|Pide un código nuevo e inténtalo otra vez|Peça um novo código e tente de novo|Fordere einen neuen Code an und versuch es noch mal|Chiedi un nuovo codice e riprova|新しいコードをもらってもう一度試してね|اطلب رمزًا جديدًا وحاول مجددًا",
  "Let’s finish your profile|Finissons ton profil|Terminemos tu perfil|Vamos terminar seu perfil|Lass uns dein Profil fertigstellen|Finiamo il tuo profilo|プロフィールを仕上げよう|لننهِ ملفك الشخصي",
  "Payout schedule|Calendrier des versements|Calendario de pagos|Calendário de pagamentos|Auszahlungsplan|Calendario dei pagamenti|受け取りスケジュール|جدول المدفوعات",
  "When Stripe sends your earnings to your bank. Money arrives 1–3 working days later.|Quand Stripe envoie tes gains sur ton compte bancaire. L’argent arrive 1 à 3 jours ouvrés plus tard.|Cuándo Stripe envía tus ganancias a tu banco. El dinero llega de 1 a 3 días hábiles después.|Quando o Stripe envia seus ganhos para o seu banco. O dinheiro chega de 1 a 3 dias úteis depois.|Wann Stripe deine Einnahmen auf dein Bankkonto überweist. Das Geld kommt 1–3 Werktage später an.|Quando Stripe invia i tuoi guadagni alla tua banca. Il denaro arriva 1–3 giorni lavorativi dopo.|Stripeが収益を銀行に送るタイミング。着金は1〜3営業日後です。|متى يرسل Stripe أرباحك إلى بنكك. يصل المال بعد 1–3 أيام عمل.",
  "Every day|Chaque jour|Cada día|Todos os dias|Jeden Tag|Ogni giorno|毎日|كل يوم",
  "Every week|Chaque semaine|Cada semana|Toda semana|Jede Woche|Ogni settimana|毎週|كل أسبوع",
  "Every month|Chaque mois|Cada mes|Todo mês|Jeden Monat|Ogni mese|毎月|كل شهر",
  "As soon as money is available|Dès que l’argent est disponible|En cuanto el dinero esté disponible|Assim que o dinheiro estiver disponível|Sobald Geld verfügbar ist|Appena il denaro è disponibile|お金が使えるようになったらすぐ|بمجرد توفر المال",
  "On the day you choose|Le jour que tu choisis|El día que elijas|No dia que você escolher|An dem Tag, den du wählst|Nel giorno che scegli|選んだ日に|في اليوم الذي تختاره",
  "Last day|Dernier jour|Último día|Último dia|Letzter Tag|Ultimo giorno|月末|آخر يوم",
  "1st|1er|Día 1|Dia 1|1.|1°|1日|اليوم 1",
  "15th|15|Día 15|Dia 15|15.|15|15日|اليوم 15",
  "Last day of the month|Dernier jour du mois|Último día del mes|Último dia do mês|Letzter Tag des Monats|Ultimo giorno del mese|毎月末|آخر يوم في الشهر",
  "Every 15th|Chaque 15 du mois|Cada día 15|Todo dia 15|Jeden 15.|Ogni 15 del mese|毎月15日|كل يوم 15",
  "Every 1st of the month|Chaque 1er du mois|Cada día 1 del mes|Todo dia 1 do mês|Jeden 1. des Monats|Ogni 1° del mese|毎月1日|كل أول الشهر",
  "Payout schedule saved|Calendrier des versements enregistré|Calendario de pagos guardado|Calendário de pagamentos salvo|Auszahlungsplan gespeichert|Calendario dei pagamenti salvato|受け取りスケジュールを保存しました|تم حفظ جدول المدفوعات",
  ].join("\n") + "\nAdd a short bio|");

// ===== Lesson earnings in the Wallet, with fake money for tests (30 Nov 2026) =====
change("earnings: card in the Diamonds tab", "body=`\n    <div class=\"wcard gem\">", "body=`${earnCard()}\n    <div class=\"wcard gem\">");
change("earnings: helpers", "function authDone(){", `function earnMoney(v,c){ try{ return (v/100).toLocaleString(LOC(),{style:'currency',currency:String(c||'eur').toUpperCase(),currencyDisplay:'narrowSymbol'}).replace(/UK£|£UK|GB£|£GB/g,'£').replace(/US\$|\$US/g,'$'); }catch(e){ return (v/100).toFixed(2)+' '+c; } }
function earnLoad(force){ if(!S.sbUid) return; if(!force&&UI.earnAt&&Date.now()-UI.earnAt<20000) return; UI.earnAt=Date.now(); SB.rpc('my_earnings').then(j=>{ UI.earn=j; render(); }).catch(()=>{}); }
function earnCard(){ if(!S.sbUid) return ''; earnLoad(); const E=UI.earn; if(!E) return '<div class="earn"><span class="spin"></span></div>';
  const c=E.currency, ready=S.payout&&S.payout.payouts_enabled, b=UI.earnBusy, min=E.min||1;
  const st={sending:'Sending…',sent:'Sent to your Stripe account',paid:'Paid to your bank',payout_failed:'Bank payout failed · Check your Stripe details',failed:'Not sent · Money is back in your balance'};
  return \`<div class="earn"><div class="earnh"><b>Lesson earnings</b>\${E.test?'<span class="earnt">TEST · fake money</span>':''}</div>
    <b class="earnbig">\${earnMoney(E.available,c)}</b><span class="muted" style="font-size:12.5px">\${TX('Ready to send')}\${E.pending?' · '+earnMoney(E.pending,c)+' '+TX('on hold'):''} · \${E.sold} \${TX(E.sold===1?'lesson sold':'lessons sold')} · \${TX('Paid out')} \${earnMoney(E.paid_out,c)}</span>
    \${ready?\`<button class="btn block" data-a="earn-pay" \${b||E.available<min?'disabled':''}>\${b==='pay'?'<span class="spin"></span>':ic('wallet','style="width:16px;height:16px"')} <span>Send to my Stripe account now</span></button><span class="muted" style="font-size:12px;line-height:1.45"><span>Earnings are also sent automatically every day. Stripe then pays your bank:</span> <b>\${esc(schedText())}</b></span>\`:\`<span class="muted" style="font-size:12.5px">Set up payouts with Stripe below to receive your earnings.</span>\`}
    \${c==='eur'&&!['AT','BE','HR','CY','EE','FI','FR','DE','GR','IE','IT','LV','LT','LU','MT','NL','PT','SK','SI','ES'].includes(S.me.cc)?\`<span class="earnfx">\${ic('globe','style="width:14px;height:14px"')}<span>Earnings are in euros. Stripe converts them to your bank’s currency when it pays you.</span></span>\`:''}
    \${(E.payouts||[]).length?\`<div class="earnl">\${E.payouts.map(p=>\`<div><span>\${new Date(p.at).toLocaleDateString(LOC(),{day:'numeric',month:'short'})}</span><span style="flex:1">\${TX(st[p.status]||p.status)}</span><b>\${earnMoney(p.amount,p.currency)}</b></div>\`).join('')}</div>\`:''}
    \${E.test?\`<div class="earntest"><span>Test tools (only while payments are in test mode)</span><button class="btn small glass" data-a="earn-sim" \${b?'disabled':''}>\${b==='sim'?'<span class="spin"></span>':''}<span>Simulate a student buying my lesson</span></button><button class="btn small glass" data-a="earn-topup" \${b?'disabled':''}>\${b==='top'?'<span class="spin"></span>':''}<span>Add test money to TalkAmigo’s Stripe</span></button></div>\`:''}
  </div>\`; }
function earnErr(e){ const m=String(e&&e.message||''), T2=(a,b)=>TX(a)+' · '+b; if(/platform_balance_low/.test(m)) return T2('TalkAmigo’s Stripe test balance is empty',TX('Tap “Add test money” first')); if(/nothing_to_pay/.test(m)) return T2('Nothing to send yet',TX('The minimum is')+' '+earnMoney((UI.earn||{}).min||1,(UI.earn||{}).currency)); if(/payout_account_not_ready/.test(m)) return TX('Set up payouts with Stripe first'); if(/payout_in_progress/.test(m)) return TX('A payout is already on its way'); if(/test_payments_off|test_only/.test(m)) return TX('Test payments are switched off'); if(/too_many/.test(m)) return TX('That’s enough test sales for this hour'); if(/^stripe:/.test(m)) return TX('Stripe said no')+' · '+m.replace(/^stripe:\s*/,'').slice(0,90); return payoutErr(e); }
function authDone(){`);
change("earnings: actions", "case 'realphoto':", `case 'earn-sim': { if(UI.earnBusy) break; UI.earnBusy='sim'; render(); SB.rpc('simulate_lesson_sale',{p_lesson:'Test lesson'}).then(j=>{ UI.earnBusy=null; earnLoad(true); toast(TX('A student bought your lesson')+' · +'+earnMoney(j.teacher_minor,j.currency)+' '+TX('for you')); }).catch(e=>{ UI.earnBusy=null; render(); toast(earnErr(e),5000); }); break; }
    case 'earn-pay': { if(UI.earnBusy) break; UI.earnBusy='pay'; render(); payoutsCall('teacher_payout').then(j=>{ UI.earnBusy=null; earnLoad(true); toast(earnMoney(j.amount_minor,j.currency)+' '+TX('sent to your Stripe account')+' · '+TX('Stripe pays your bank on your schedule'),5000); }).catch(e=>{ UI.earnBusy=null; render(); toast(earnErr(e),6000); }); break; }
    case 'earn-topup': { if(UI.earnBusy) break; UI.earnBusy='top'; render(); payoutsCall('test_topup',{currency:(UI.earn||{}).currency||'eur'}).then(j=>{ UI.earnBusy=null; render(); toast(TX('Test money added')+' · +'+earnMoney(j.amount_minor,j.currency)+' '+TX('in TalkAmigo’s Stripe')); }).catch(e=>{ UI.earnBusy=null; render(); toast(earnErr(e),5000); }); break; }
    case 'realphoto':`);
change("earnings: CSS", "</style>", `.earn{border-radius:20px;padding:16px;background:var(--chip);display:flex;flex-direction:column;gap:10px}
.earnh{display:flex;align-items:center;gap:8px;justify-content:space-between}.earnh b{font-size:15px}
.earnt{font-size:11px;font-weight:800;letter-spacing:.03em;color:#B45309;background:#FEF3C7;border-radius:8px;padding:3px 8px}
.earnfx{display:flex;gap:6px;align-items:flex-start;font-size:12px;line-height:1.45;color:var(--muted)}.earnfx svg{flex-shrink:0;margin-top:1px;fill:none;stroke:currentColor;stroke-width:2}
.earnbig{font-size:30px;font-weight:800;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.earnl{display:flex;flex-direction:column;gap:6px;font-size:13px}.earnl>div{display:flex;gap:10px;align-items:center}.earnl span:first-child{color:var(--muted);width:52px}
.earntest{display:flex;flex-direction:column;gap:8px;border-top:1px dashed var(--line);padding-top:10px}.earntest>span{font-size:11.5px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.03em}
</style>`);
change("earnings: translations", "Add a short bio|", [
  "Stripe said no|Stripe a refusé|Stripe lo rechazó|O Stripe recusou|Stripe hat abgelehnt|Stripe ha rifiutato|Stripeが拒否しました|رفض Stripe",
  "Earnings are in euros. Stripe converts them to your bank’s currency when it pays you.|Les gains sont en euros. Stripe les convertit dans la devise de ta banque quand il te paie.|Las ganancias están en euros. Stripe las convierte a la moneda de tu banco al pagarte.|Os ganhos são em euros. O Stripe converte para a moeda do seu banco quando paga você.|Einnahmen sind in Euro. Stripe rechnet sie bei der Auszahlung in die Währung deiner Bank um.|I guadagni sono in euro. Stripe li converte nella valuta della tua banca quando ti paga.|収益はユーロです。支払い時にStripeが銀行の通貨に換算します。|الأرباح باليورو. يحوّلها Stripe إلى عملة بنكك عند الدفع لك.",
  "Lesson earnings|Gains des cours|Ganancias de clases|Ganhos das aulas|Einnahmen aus Kursen|Guadagni dalle lezioni|レッスンの収益|أرباح الدروس",
  "TEST · fake money|TEST · faux argent|PRUEBA · dinero falso|TESTE · dinheiro falso|TEST · Spielgeld|TEST · soldi finti|テスト · 架空のお金|تجربة · أموال وهمية",
  "Ready to send|Prêt à envoyer|Listo para enviar|Pronto para enviar|Bereit zum Senden|Pronto da inviare|送金可能|جاهز للإرسال",
  "on hold|en attente|retenido|retido|zurückgehalten|in attesa|保留中|معلّق",
  "lesson sold|cours vendu|clase vendida|aula vendida|Kurs verkauft|lezione venduta|件のレッスン販売|درس مُباع",
  "lessons sold|cours vendus|clases vendidas|aulas vendidas|Kurse verkauft|lezioni vendute|件のレッスン販売|دروس مُباعة",
  "Paid out|Versé|Pagado|Pago|Ausgezahlt|Pagato|支払い済み|تم الدفع",
  "Send to my Stripe account now|Envoyer sur mon compte Stripe maintenant|Enviar a mi cuenta de Stripe ahora|Enviar para minha conta Stripe agora|Jetzt an mein Stripe-Konto senden|Invia ora al mio account Stripe|今すぐStripeアカウントへ送る|أرسل إلى حسابي في Stripe الآن",
  "Earnings are also sent automatically every day. Stripe then pays your bank:|Tes gains sont aussi envoyés automatiquement chaque jour. Stripe paie ensuite ta banque :|Las ganancias también se envían automáticamente cada día. Luego Stripe paga a tu banco:|Os ganhos também são enviados automaticamente todos os dias. Depois o Stripe paga seu banco:|Einnahmen werden außerdem jeden Tag automatisch gesendet. Stripe zahlt dann an deine Bank:|I guadagni vengono anche inviati automaticamente ogni giorno. Poi Stripe paga la tua banca:|収益は毎日自動でも送られます。その後Stripeが銀行に支払います：|تُرسل الأرباح أيضًا تلقائيًا كل يوم. ثم يدفع Stripe إلى بنكك:",
  "Set up payouts with Stripe below to receive your earnings.|Configure les versements avec Stripe ci-dessous pour recevoir tes gains.|Configura los pagos con Stripe abajo para recibir tus ganancias.|Configure os pagamentos com o Stripe abaixo para receber seus ganhos.|Richte unten Auszahlungen mit Stripe ein, um deine Einnahmen zu erhalten.|Configura i pagamenti con Stripe qui sotto per ricevere i tuoi guadagni.|収益を受け取るには下でStripeの受け取り設定をしてね。|اضبط المدفوعات مع Stripe أدناه لتستلم أرباحك.",
  "Sending…|Envoi…|Enviando…|Enviando…|Wird gesendet…|Invio…|送信中…|جارٍ الإرسال…",
  "Sent to your Stripe account|Envoyé sur ton compte Stripe|Enviado a tu cuenta de Stripe|Enviado para sua conta Stripe|An dein Stripe-Konto gesendet|Inviato al tuo account Stripe|Stripeアカウントに送金済み|أُرسل إلى حسابك في Stripe",
  "Paid to your bank|Versé sur ta banque|Pagado a tu banco|Pago no seu banco|An deine Bank ausgezahlt|Pagato sulla tua banca|銀行に支払い済み|دُفع إلى بنكك",
  "Bank payout failed · Check your Stripe details|Le virement bancaire a échoué · Vérifie tes infos Stripe|El pago al banco falló · Revisa tus datos de Stripe|O pagamento ao banco falhou · Confira seus dados no Stripe|Bankauszahlung fehlgeschlagen · Prüf deine Stripe-Daten|Pagamento in banca non riuscito · Controlla i dati Stripe|銀行への支払いに失敗 · Stripeの情報を確認してね|فشل الدفع إلى البنك · تحقّق من بياناتك في Stripe",
  "Not sent · Money is back in your balance|Non envoyé · L’argent est revenu sur ton solde|No enviado · El dinero volvió a tu saldo|Não enviado · O dinheiro voltou ao seu saldo|Nicht gesendet · Das Geld ist wieder in deinem Guthaben|Non inviato · Il denaro è tornato nel saldo|未送金 · 残高に戻りました|لم يُرسل · عاد المال إلى رصيدك",
  "Test tools (only while payments are in test mode)|Outils de test (seulement en mode test)|Herramientas de prueba (solo en modo de prueba)|Ferramentas de teste (só no modo de teste)|Testwerkzeuge (nur im Testmodus)|Strumenti di test (solo in modalità test)|テスト用ツール（テストモードのときだけ）|أدوات التجربة (في وضع التجربة فقط)",
  "Simulate a student buying my lesson|Simuler un élève qui achète mon cours|Simular que un alumno compra mi clase|Simular um aluno comprando minha aula|Simulieren, dass jemand meinen Kurs kauft|Simula uno studente che compra la mia lezione|生徒がレッスンを買ったことにする|محاكاة شراء طالب لدرسي",
  "Add test money to TalkAmigo’s Stripe|Ajouter de l’argent test au Stripe de TalkAmigo|Añadir dinero de prueba al Stripe de TalkAmigo|Adicionar dinheiro de teste ao Stripe do TalkAmigo|Testgeld zu TalkAmigos Stripe hinzufügen|Aggiungi soldi di prova allo Stripe di TalkAmigo|TalkAmigoのStripeにテスト資金を追加|أضف أموال تجربة إلى Stripe الخاص بـ TalkAmigo",
  "A student bought your lesson|Un élève a acheté ton cours|Un alumno compró tu clase|Um aluno comprou sua aula|Jemand hat deinen Kurs gekauft|Uno studente ha comprato la tua lezione|生徒がレッスンを購入しました|اشترى طالب درسك",
  "for you|pour toi|para ti|para você|für dich|per te|があなたに|لك",
  "sent to your Stripe account|envoyé sur ton compte Stripe|enviado a tu cuenta de Stripe|enviado para sua conta Stripe|an dein Stripe-Konto gesendet|inviato al tuo account Stripe|をStripeアカウントに送金|أُرسلت إلى حسابك في Stripe",
  "Stripe pays your bank on your schedule|Stripe paie ta banque selon ton calendrier|Stripe paga a tu banco según tu calendario|O Stripe paga seu banco no seu calendário|Stripe zahlt nach deinem Plan an deine Bank|Stripe paga la tua banca secondo il tuo calendario|Stripeがスケジュール通りに銀行へ支払います|يدفع Stripe إلى بنكك حسب جدولك",
  "Test money added|Argent test ajouté|Dinero de prueba añadido|Dinheiro de teste adicionado|Testgeld hinzugefügt|Soldi di prova aggiunti|テスト資金を追加しました|تمت إضافة أموال التجربة",
  "in TalkAmigo’s Stripe|dans le Stripe de TalkAmigo|en el Stripe de TalkAmigo|no Stripe do TalkAmigo|in TalkAmigos Stripe|nello Stripe di TalkAmigo|（TalkAmigoのStripe）|في Stripe الخاص بـ TalkAmigo",
  "TalkAmigo’s Stripe test balance is empty|Le solde test Stripe de TalkAmigo est vide|El saldo de prueba de Stripe de TalkAmigo está vacío|O saldo de teste do Stripe do TalkAmigo está vazio|TalkAmigos Stripe-Testguthaben ist leer|Il saldo di prova Stripe di TalkAmigo è vuoto|TalkAmigoのStripeテスト残高が空です|رصيد التجربة في Stripe الخاص بـ TalkAmigo فارغ",
  "Tap “Add test money” first|Touche d’abord « Ajouter de l’argent test »|Toca primero «Añadir dinero de prueba»|Toque primeiro em “Adicionar dinheiro de teste”|Tippe zuerst auf „Testgeld hinzufügen“|Tocca prima «Aggiungi soldi di prova»|先に「テスト資金を追加」をタップしてね|اضغط أولًا على «أضف أموال تجربة»",
  "Nothing to send yet|Rien à envoyer pour l’instant|Aún no hay nada que enviar|Nada para enviar ainda|Noch nichts zu senden|Ancora niente da inviare|まだ送るものがありません|لا شيء لإرساله بعد",
  "The minimum is|Le minimum est de|El mínimo es|O mínimo é|Das Minimum ist|Il minimo è|最低額：|الحد الأدنى",
  "Set up payouts with Stripe first|Configure d’abord les versements avec Stripe|Configura primero los pagos con Stripe|Configure primeiro os pagamentos com o Stripe|Richte zuerst Auszahlungen mit Stripe ein|Configura prima i pagamenti con Stripe|先にStripeで受け取り設定をしてね|اضبط المدفوعات مع Stripe أولًا",
  "A payout is already on its way|Un versement est déjà en route|Ya hay un pago en camino|Um pagamento já está a caminho|Eine Auszahlung ist schon unterwegs|Un pagamento è già in arrivo|すでに送金処理中です|هناك دفعة في الطريق بالفعل",
  "Test payments are switched off|Les paiements test sont désactivés|Los pagos de prueba están desactivados|Os pagamentos de teste estão desativados|Testzahlungen sind ausgeschaltet|I pagamenti di prova sono disattivati|テスト決済はオフです|مدفوعات التجربة متوقفة",
  "That’s enough test sales for this hour|Assez de ventes test pour cette heure|Suficientes ventas de prueba por esta hora|Chega de vendas de teste por esta hora|Genug Testverkäufe für diese Stunde|Basta vendite di prova per quest’ora|この1時間のテスト販売は上限です|يكفي هذا من مبيعات التجربة لهذه الساعة",
  ].join("\n") + "\nAdd a short bio|");

// ===== Lesson earnings: the whole journey to the bank (founder picked the mock-up, 30 Nov 2026) =====
// Daily payouts by default; teachers change their payday themselves on Stripe ("Open my Stripe").
// When Stripe needs details to confirm it's them, the Wallet says so and opens the right Stripe page.
change("journey: replace the earnings card", "function earnCard(){", `function payStatusLoad(force){ if(!S.sbUid||!S.payout||typeof payoutsCall!=='function') return; if(!force&&UI.psAt&&Date.now()-UI.psAt<30000) return; UI.psAt=Date.now();
  payoutsCall('status').then(j=>{ if(j.account){ S.payout=Object.assign(S.payout||{},j.account); save(); render(); } }).catch(()=>{}); }
function stripeNeeds(){ const p=S.payout||{}; if(!p.details_submitted&&!p.payouts_enabled) return null; if(p.needs_info||p.paused) return 'now'; if(p.needs_info_soon) return 'soon'; return null; }
function needsCard(){ const n=stripeNeeds(); if(!n) return ''; const d=S.payout.deadline?new Date(S.payout.deadline*1000).toLocaleDateString(LOC(),{day:'numeric',month:'short'}).replace(/\\.$/,''):'';
  return \`<div class="needs \${n}"><b>\${TX(n==='now'?'Stripe needs a few details to keep paying you':'Stripe will soon need a few details')}</b><span>\${TX('Sometimes Stripe asks for information, like a photo of your ID, to make sure it’s really you. It only takes a minute.')}\${d?' '+TX('Before')+' '+esc(d)+'.':''}</span><button class="btn small" data-a="payout-setup" \${UI.payBusy?'disabled':''}>\${UI.payBusy?'<span class="spin"></span>':''}<span>Update my details on Stripe</span></button></div>\`; }
function earnCard(){ if(!S.sbUid) return ''; earnLoad(); payStatusLoad(); const E=UI.earn; if(!E) return '<div class="earn"><span class="spin"></span></div>';
  const c=E.currency, P0=S.payout||{}, ready=P0.payouts_enabled, b=UI.earnBusy, min=E.min||1, sc=P0.currency||c;
  const bank=(P0.bank_payouts||[]), going=bank.find(x=>x.status==='in_transit'||x.status==='pending'), last=bank.find(x=>x.status==='paid');
  const dd=(t)=>new Date(t*1000).toLocaleDateString(LOC(),{weekday:'short',day:'numeric',month:'short'});
  const step=(on,cls,label,val,extra)=>\`<div class="jst"><div class="jrail"><span class="jdot \${cls}">\${cls==='done'?ic('check'):cls==='now'?'<i></i>':''}</span>\${on?'<span class="jln"></span>':''}</div><div class="jtx"><small>\${TX(label)}</small><b>\${val}</b>\${extra?\` <span>\${extra}</span>\`:''}</div></div>\`;
  const inS=P0.in_stripe;
  const s1=step(1,E.available>0?'now':'off','Earned, not sent yet',earnMoney(E.available,c),E.available>0&&E.sold?'':'');
  const s2=step(1,inS>0?'done':'off','In your Stripe account',inS==null?'—':earnMoney(inS,sc),'');
  const s3=going?step(0,'now','On its way to your bank',earnMoney(going.amount,going.currency),TX('arrives')+' '+esc(dd(going.arrival))):last&&!(inS>0)?step(0,'done','Paid to your bank',earnMoney(last.amount,last.currency),esc(dd(last.arrival))):step(0,'off','Next payment to your bank',esc(schedText()),'');
  const hist=bank.slice(0,4).map(x=>\`<div class="jh"><span>\${new Date(x.arrival*1000).toLocaleDateString(LOC(),{day:'numeric',month:'short'})}</span><span style="flex:1">\${earnMoney(x.amount,x.currency)} \${TX('to your bank')}</span><i class="\${x.status==='paid'?'ok':x.status==='failed'||x.status==='canceled'?'bad':'wait'}">\${TX(x.status==='paid'?'Paid ✓':x.status==='failed'||x.status==='canceled'?'Failed':'On the way')}</i></div>\`).join('')
    +(E.payouts||[]).filter(p=>p.status==='sent').slice(0,2).map(p=>\`<div class="jh"><span>\${new Date(p.at).toLocaleDateString(LOC(),{day:'numeric',month:'short'})}</span><span style="flex:1">\${earnMoney(p.amount,p.currency)} \${TX('to your Stripe account')}</span><i class="wait">\${TX('At Stripe')}</i></div>\`).join('');
  return \`\${needsCard()}<div class="earn"><div class="earnh"><b>Lesson earnings</b>\${E.test?'<span class="earnt">TEST · fake money</span>':''}</div>
    <div class="journey">\${s1}\${s2}\${s3}</div>
    \${ready?\`<button class="btn block" data-a="earn-pay" \${b||E.available<min?'disabled':''}>\${b==='pay'?'<span class="spin"></span>':''}<span>\${E.available>=min?TX('Send')+' '+earnMoney(E.available,c)+' '+TX('to Stripe now'):TX('Nothing to send right now')}</span></button>\`:P0.details_submitted?'':\`<span class="muted" style="font-size:12.5px">Set up payouts with Stripe below to receive your earnings.</span>\`}
    <span class="muted" style="font-size:12px;line-height:1.45">\${TX('Earnings go to Stripe automatically every day. Stripe pays your bank on your payday. You can change your payday on Stripe.')}\${sc!=='eur'&&c==='eur'?' '+TX('Your bank receives')+' '+esc(sc.toUpperCase())+'.':''}</span>
    \${hist?\`<div class="jhist">\${hist}</div>\`:''}
    \${E.test?\`<div class="earntest"><span>Test tools (only while payments are in test mode)</span><button class="btn small glass" data-a="earn-sim" \${b?'disabled':''}>\${b==='sim'?'<span class="spin"></span>':''}<span>Simulate a student buying my lesson</span></button><button class="btn small glass" data-a="earn-topup" \${b?'disabled':''}>\${b==='top'?'<span class="spin"></span>':''}<span>Add test money to TalkAmigo’s Stripe</span></button></div>\`:''}
  </div>\`; }
function earnCard_old(){`);
// the payday text now comes from Stripe (what the teacher chose there)
change("journey: payday from Stripe", "function schedText(){ const p=S.payout||{}, iv=p.payout_interval||'weekly', an=p.payout_anchor;",
  "function schedText(){ const p=S.payout||{}, sc=p.schedule||{}, iv=sc.interval||p.payout_interval||'daily', an=sc.interval==='monthly'?String(sc.monthly_anchor||''):sc.interval==='weekly'?(sc.weekly_anchor||'friday'):p.payout_anchor; if(iv==='manual') return TX('When you ask on Stripe');");
change("journey: send refreshes the Stripe numbers", "payoutsCall('teacher_payout').then(j=>{ UI.earnBusy=null; earnLoad(true);", "payoutsCall('teacher_payout').then(j=>{ UI.earnBusy=null; earnLoad(true); setTimeout(()=>payStatusLoad(true),1500);");
// Open my Stripe = their own Stripe page (one-time secure link)
change("journey: open my Stripe", "case 'realphoto':", `case 'stripe-dash': { if(UI.dashBusy) break; UI.dashBusy=true; render(); payoutsCall('dashboard').then(j=>{ UI.dashBusy=false; render(); if(window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({type:'browser',url:j.url})); else window.open(j.url,'_blank'); }).catch(e=>{ UI.dashBusy=false; render(); toast(earnErr(e),5000); }); break; }
    case 'realphoto':`);
// coming back from Stripe refreshes everything
change("journey: back from Stripe refreshes", "window.sbBrowserClosed=async function(){ if(!UI.payBusy) return;", "window.sbBrowserClosed=async function(){ UI.psAt=0; payStatusLoad(true); if(!UI.payBusy) return;");
// once per app start: tell teachers if Stripe needs something
change("journey: reminder when Stripe needs details", "function sbFinish(){", "function stripeNudge(){ if(stripeNudge.done||!S.sbUid||!S.payout||!S.onboarded) return; stripeNudge.done=true; setTimeout(()=>{ payStatusLoad(true); setTimeout(()=>{ const n=stripeNeeds(); if(n==='now') toast(TX('Stripe needs a few details to keep paying you')+' · '+TX('Open your Wallet to update them'),6000); },4000); },3000); }\nsetTimeout(()=>{ try{ stripeNudge(); }catch(e){} },2500);\nfunction sbFinish(){");
change("journey: CSS", "</style>", `.journey{display:flex;flex-direction:column}
.jst{display:flex;gap:12px;align-items:stretch}.jrail{display:flex;flex-direction:column;align-items:center;width:22px;flex-shrink:0}
.jdot{width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;color:#fff;flex-shrink:0;box-sizing:border-box}
.jdot svg{width:13px;height:13px;fill:none;stroke:#fff;stroke-width:3}
.jdot.now{background:var(--brand)}.jdot i{width:8px;height:8px;border-radius:50%;background:#fff}.jdot.done{background:#16A34A}.jdot.off{border:2px solid var(--line);background:transparent}
.jln{flex:1;width:2px;background:var(--line);margin:2px 0;min-height:10px}
.jtx{padding-bottom:12px;flex:1;min-width:0}.jst:last-child .jtx{padding-bottom:0}
.jtx>span{display:block;margin-top:1px}
.jtx small{display:block;font-size:12px;color:var(--muted);font-weight:600}.jtx b{font-size:20px;font-variant-numeric:tabular-nums}.jtx span{font-size:13px;color:var(--muted)}
.jhist{display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--line);padding-top:10px}
.jh{display:flex;align-items:center;gap:10px;font-size:13px}.jh>span:first-child{color:var(--muted);width:46px;flex-shrink:0}
.jh i{font-style:normal;font-size:11px;font-weight:800;border-radius:8px;padding:3px 7px;white-space:nowrap}
.jh i.ok{background:rgba(22,163,74,.14);color:#15803D}.jh i.wait{background:rgba(224,16,31,.10);color:var(--tint-text)}.jh i.bad{background:rgba(224,16,31,.16);color:#B00C18}
:root[data-theme="dark"] .jh i.ok{color:#4ADE80}
.needs{border-radius:18px;padding:14px 16px;display:flex;flex-direction:column;gap:8px;background:#FFF7E6;color:#5C3B00}
.needs.now{background:#FFEDEE;color:#7A0A12}.needs b{font-size:14.5px}.needs span{font-size:13px;line-height:1.45}
.needs .btn{align-self:flex-start}
:root[data-theme="dark"] .needs{background:#2A2110;color:#FFD99A}:root[data-theme="dark"] .needs.now{background:#2A1013;color:#FFB4BA}
</style>`);
change("journey: translations", "Add a short bio|", [
  "Earned, not sent yet|Gagné, pas encore envoyé|Ganado, aún no enviado|Ganho, ainda não enviado|Verdient, noch nicht gesendet|Guadagnato, non ancora inviato|獲得済み・未送金|مكتسب، لم يُرسل بعد",
  "In your Stripe account|Sur ton compte Stripe|En tu cuenta de Stripe|Na sua conta Stripe|Auf deinem Stripe-Konto|Nel tuo account Stripe|Stripeアカウント内|في حسابك على Stripe",
  "On its way to your bank|En route vers ta banque|En camino a tu banco|A caminho do seu banco|Unterwegs zu deiner Bank|In arrivo sulla tua banca|銀行へ送金中|في طريقه إلى بنكك",
  "Paid to your bank|Versé sur ta banque|Pagado a tu banco|Pago no seu banco|An deine Bank ausgezahlt|Pagato sulla tua banca|銀行に支払い済み|دُفع إلى بنكك",
  "Next payment to your bank|Prochain versement sur ta banque|Próximo pago a tu banco|Próximo pagamento ao seu banco|Nächste Zahlung an deine Bank|Prossimo pagamento alla tua banca|次の銀行への支払い|الدفعة التالية إلى بنكك",
  "arrives|arrive le|llega el|chega em|kommt am|arriva il|到着予定|يصل",
  "to your bank|vers ta banque|a tu banco|para seu banco|an deine Bank|alla tua banca|銀行へ|إلى بنكك",
  "to your Stripe account|vers ton compte Stripe|a tu cuenta de Stripe|para sua conta Stripe|an dein Stripe-Konto|al tuo account Stripe|Stripeアカウントへ|إلى حسابك على Stripe",
  "Paid ✓|Versé ✓|Pagado ✓|Pago ✓|Ausgezahlt ✓|Pagato ✓|支払い済み ✓|تم الدفع ✓",
  "Failed|Échec|Falló|Falhou|Fehlgeschlagen|Non riuscito|失敗|فشل",
  "On the way|En route|En camino|A caminho|Unterwegs|In arrivo|送金中|في الطريق",
  "At Stripe|Chez Stripe|En Stripe|No Stripe|Bei Stripe|Su Stripe|Stripeにあり|لدى Stripe",
  "Send|Envoyer|Enviar|Enviar|Sende|Invia|送る：|أرسل",
  "to Stripe now|sur Stripe maintenant|a Stripe ahora|para o Stripe agora|jetzt an Stripe|a Stripe ora|を今すぐStripeへ|إلى Stripe الآن",
  "Nothing to send right now|Rien à envoyer pour l’instant|Nada que enviar ahora|Nada para enviar agora|Gerade nichts zu senden|Niente da inviare ora|今は送るものがありません|لا شيء لإرساله الآن",
  "Earnings go to Stripe automatically every day. Stripe pays your bank on your payday. You can change your payday on Stripe.|Tes gains partent sur Stripe automatiquement chaque jour. Stripe paie ta banque le jour de ton versement. Tu peux changer ce jour sur Stripe.|Tus ganancias van a Stripe automáticamente cada día. Stripe paga a tu banco en tu día de pago. Puedes cambiarlo en Stripe.|Seus ganhos vão para o Stripe automaticamente todos os dias. O Stripe paga seu banco no seu dia de pagamento. Você pode mudar isso no Stripe.|Deine Einnahmen gehen jeden Tag automatisch an Stripe. Stripe zahlt an deinem Zahltag an deine Bank. Den Zahltag kannst du bei Stripe ändern.|I tuoi guadagni vanno su Stripe automaticamente ogni giorno. Stripe paga la tua banca nel tuo giorno di pagamento. Puoi cambiarlo su Stripe.|収益は毎日自動でStripeへ送られます。Stripeが支払日に銀行へ支払います。支払日はStripeで変更できます。|تُرسل أرباحك إلى Stripe تلقائيًا كل يوم. يدفع Stripe إلى بنكك في يوم الدفع. يمكنك تغيير يوم الدفع على Stripe.",
  "Your bank receives|Ta banque reçoit des|Tu banco recibe|Seu banco recebe|Deine Bank erhält|La tua banca riceve|銀行の受取通貨：|يستلم بنكك",
  "Open my Stripe|Ouvrir mon Stripe|Abrir mi Stripe|Abrir meu Stripe|Mein Stripe öffnen|Apri il mio Stripe|自分のStripeを開く|افتح Stripe الخاص بي",
  "payday, bank, documents|jour de versement, banque, documents|día de pago, banco, documentos|dia de pagamento, banco, documentos|Zahltag, Bank, Dokumente|giorno di pagamento, banca, documenti|支払日・銀行・書類|يوم الدفع، البنك، المستندات",
  "Stripe needs a few details to keep paying you|Stripe a besoin de quelques infos pour continuer à te payer|Stripe necesita unos datos para seguir pagándote|O Stripe precisa de alguns dados para continuar pagando você|Stripe braucht ein paar Angaben, um dich weiter zu bezahlen|Stripe ha bisogno di qualche dato per continuare a pagarti|支払いを続けるためにStripeが情報を必要としています|يحتاج Stripe إلى بعض التفاصيل لمواصلة الدفع لك",
  "Stripe will soon need a few details|Stripe aura bientôt besoin de quelques infos|Stripe pronto necesitará unos datos|O Stripe em breve vai precisar de alguns dados|Stripe braucht bald ein paar Angaben|Stripe avrà presto bisogno di qualche dato|まもなくStripeが情報を必要とします|سيحتاج Stripe قريبًا إلى بعض التفاصيل",
  "Sometimes Stripe asks for information, like a photo of your ID, to make sure it’s really you. It only takes a minute.|Parfois Stripe demande des infos, comme une photo de ta pièce d’identité, pour vérifier que c’est bien toi. Ça prend une minute.|A veces Stripe pide información, como una foto de tu documento, para asegurarse de que eres tú. Solo lleva un minuto.|Às vezes o Stripe pede informações, como uma foto do seu documento, para confirmar que é você. Leva só um minuto.|Manchmal fragt Stripe nach Angaben, z. B. einem Foto deines Ausweises, um sicherzugehen, dass du es bist. Das dauert nur eine Minute.|A volte Stripe chiede informazioni, come una foto del documento, per verificare che sia proprio tu. Ci vuole un minuto.|本人確認のため、Stripeが身分証の写真などを求めることがあります。1分で終わります。|يطلب Stripe أحيانًا معلومات، مثل صورة هويتك، للتأكد من أنك أنت. يستغرق الأمر دقيقة.",
  "Before|Avant le|Antes del|Antes de|Vor dem|Entro il|期限：|قبل",
  "Update my details on Stripe|Mettre à jour mes infos sur Stripe|Actualizar mis datos en Stripe|Atualizar meus dados no Stripe|Meine Angaben bei Stripe aktualisieren|Aggiorna i miei dati su Stripe|Stripeで情報を更新|حدّث بياناتي على Stripe",
  "Open your Wallet to update them|Ouvre ton portefeuille pour les mettre à jour|Abre tu cartera para actualizarlos|Abra sua carteira para atualizá-los|Öffne dein Wallet, um sie zu aktualisieren|Apri il portafoglio per aggiornarli|ウォレットを開いて更新してね|افتح محفظتك لتحديثها",
  "When you ask on Stripe|Quand tu le demandes sur Stripe|Cuando lo pidas en Stripe|Quando você pedir no Stripe|Wenn du es bei Stripe anforderst|Quando lo chiedi su Stripe|Stripeで依頼したとき|عندما تطلب ذلك على Stripe",
  ].join("\n") + "\nAdd a short bio|");

const FIT_JS = `<script>
/* [app] make header rows fit the screen (.top = page headers, .sheethead = pop-up titles) */
(function(){
  function over(row){ return row.scrollWidth > row.clientWidth; }
  function cut(h){ return !!h && h.scrollWidth > h.clientWidth; }
  function fitRow(row){
    var h = row.querySelector('h1, h2, h3');
    if (h && h.dataset.fit) { h.style.removeProperty('font-size'); h.style.removeProperty('letter-spacing'); }
    row.style.removeProperty('gap'); row.style.removeProperty('padding-left'); row.style.removeProperty('padding-right'); row.querySelectorAll('.pct').forEach(function(x){ x.style.removeProperty('display'); });
    if (!over(row) && !cut(h)) return;
    if (h) {
      h.dataset.fit = '1';
      var size = parseFloat(getComputedStyle(h).fontSize);
      while ((over(row) || cut(h)) && size > 20) { size -= 1; h.style.setProperty('font-size', size + 'px', 'important'); h.style.setProperty('letter-spacing', '-.03em', 'important'); }
    }
    if (over(row) || cut(h)) row.querySelectorAll('.pct').forEach(function(x){ x.style.setProperty('display', 'none', 'important'); });
    if (over(row) || cut(h)) row.style.setProperty('gap', '4px', 'important');
    if (over(row) || cut(h)) { row.style.setProperty('padding-left', '10px', 'important'); row.style.setProperty('padding-right', '10px', 'important'); }
  }
  var queued = false;
  function fitAll(){ queued = false; document.querySelectorAll('.top, .sheethead').forEach(function(r){ if (r.offsetParent) fitRow(r); }); }
  function soon(){ if (!queued) { queued = true; requestAnimationFrame(fitAll); } }
  new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('resize', soon);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
  soon();
})();
</script>`;
html += FIT_JS; applied.push('headers fit the screen in every language');
// r4: big-text Flicks fit between the top tags and the caption on every phone (measured, so long captions and small screens never overlap)
html += `<script>
(function(){
  var q=false;
  function fit(){ q=false; document.querySelectorAll('.post.ptext').forEach(function(p){ var t=p.querySelector('.ptxt'), c0=p.querySelector('.mcap'), c=c0&&c0.parentElement; if(!t||!c||!p.offsetParent) return;
    var pr=p.getBoundingClientRect(), cr=c.getBoundingClientRect(); if(!pr.height) return;
    var lim=Math.max(60, Math.round(pr.bottom-cr.top+10)); if(t.style.bottom!==lim+'px') t.style.setProperty('bottom',lim+'px','important');
    var big=t.querySelector('.big'); if(!big) return; big.style.removeProperty('font-size'); var fs=parseFloat(getComputedStyle(big).fontSize)||30, n=0;
    while(t.scrollHeight>t.clientHeight+2 && fs>16 && n<12){ fs-=2; n++; big.style.setProperty('font-size',fs+'px','important'); } }); }
  function soon(){ if(!q){ q=true; requestAnimationFrame(fit); } }
  new MutationObserver(soon).observe(document.documentElement,{childList:true,subtree:true}); window.addEventListener('resize',soon); soon();
})();
</script>`; applied.push('r4: big-text Flicks fit above the caption');
 // the beta has no </body>: added at the very end

// ─────────────────────────────────────────────────────────────────────────────
// Admin connection (4 Dec 2026, founder: "we have to be able to control everything").
//   The page's built-in gifts, coin packs, plan prices and money settings become starting values only.
//   At launch (and every time the app comes back to the front) the page reads the lists the admin website
//   edits (gifts, coin_packs, plans, app_config) and uses those instead. The last answer is kept on the phone,
//   so the app still opens with the latest known values when there is no connection.
//   Reports made in the app are sent to the server (Reports page of the admin website), and their status
//   in Settings → Account status comes from the team's real decision.
//   Not followed yet (their wording is fixed in 8 languages in the beta): room time per day, seats on stage,
//   boost lengths, plan names and benefit lists. See docs/features/app-admin-connection.md.
// ─────────────────────────────────────────────────────────────────────────────
change('admin: gift limits can change', "const GIFT_DAY=20000;", "let GIFT_DAY=20000, GIFT_CONFIRM=500, GIFT_SECURE=1000, LESSON_PRICE=0.99; const PP={week:2.99,month:9.99,year:79.99,life:199.99};");
change('admin: diamond rate can change', "const DIAMOND_RATE=0.25;", "let DIAMOND_RATE=0.25;");
change('admin: confirm step follows the setting', "if(g.cost>=500&&!UI.giftOK&&!UI.secOK)", "if(g.cost>=GIFT_CONFIRM&&!UI.giftOK&&!UI.secOK)");
change('admin: Face ID step follows the setting', "if(g.cost>=1000&&needSecure('giftsend'", "if(g.cost>=GIFT_SECURE&&needSecure('giftsend'");
change('admin: gifts switched off are not offered', "GIFTS.filter(x=>!GCATS[UI.gcat||'All']||GCATS[UI.gcat||'All'].includes(x.id))", "GIFTS.filter(x=>!x.off).sort((a,b)=>(a.so||0)-(b.so||0)).filter(x=>!GCATS[UI.gcat||'All']||GCATS[UI.gcat||'All'].includes(x.id))");
change('admin: a gift switched off cannot be sent', "const g=GIFTS.find(x=>x.id===UI.giftSel), to=UI.sheet.to; if(!g||to==='me'||!P[to]) return;", "const g=GIFTS.find(x=>x.id===UI.giftSel), to=UI.sheet.to; if(!g||g.off||to==='me'||!P[to]) return;");
change('admin: gift share wording follows the setting', "That’s 25% of the gift’s coins. Coins have no cash value; gifts can’t be refunded once sent.</span>", "That’s ${Math.round(DIAMOND_RATE*100)}% of the gift’s coins. Coins have no cash value; gifts can’t be refunded once sent.</span>");
{ // the same sentence with another percentage, in every language (built from the beta's own translations of the 25% line)
  const m = html.match(/\nThat’s 25% of the gift’s coins\. Coins have no cash value; gifts can’t be refunded once sent\.\|([^\n]+)\n/);
  if (!m) throw new Error('build-web: gift share line not found in the translation table');
  const t = m[1].split('|'); if (t.length !== 7 || t.some((x) => !/25/.test(x))) throw new Error('build-web: gift share line has an unexpected shape');
  const L = ['fr', 'es', 'pt', 'de', 'it', 'ja', 'ar'];
  const obj = L.map((l, i) => l + ':' + JSON.stringify(t[i].replace('25', '$1'))).join(',');
  change('admin: gift share wording, other percentages: rule', "[/^10 min left in this live$/,'w10aLive']", "[/^That’s (\\d+)% of the gift’s coins\\. Coins have no cash value; gifts can’t be refunded once sent\\.$/,'diaPct'],[/^10 min left in this live$/,'w10aLive']");
  change('admin: gift share wording, other percentages: texts', "w10aLive:{fr:'Plus que 10 min dans ce live'", "diaPct:{" + obj + "},w10aLive:{fr:'Plus que 10 min dans ce live'");
}
{ // plan and lesson prices: one place each instead of numbers written in the screens
  const swap = (name, find, rep, min) => { const n = html.split(find).length - 1; if (n < min) throw new Error(`build-web: "${name}" expected at least ${min}, found ${n}`); html = html.split(find).join(rep); applied.push(name + ' (' + n + ' places)'); };
  swap('admin: yearly Plus price', 'money(79.99)', 'money(PP.year)', 3);
  swap('admin: yearly Plus price in sums', 'priceV(79.99)', 'priceV(PP.year)', 2);
  swap('admin: monthly Plus price in sums', 'priceV(9.99)', 'priceV(PP.month)', 1);
  swap('admin: monthly Plus price', 'money(9.99)', 'money(PP.month)', 4);
  swap('admin: weekly Plus price', 'money(2.99)', 'money(PP.week)', 4);
  swap('admin: Infinity price', 'money(199.99)', 'money(PP.life)', 2);
  swap('admin: prices on the payment sheet', "price:v==='plus'?(yr?79.99:UI.plan==='week'?2.99:9.99):199.99", "price:v==='plus'?(yr?PP.year:UI.plan==='week'?PP.week:PP.month):PP.life", 1);
  swap('admin: lesson price (open now)', 'price:0.99,level:C0.level', 'price:LESSON_PRICE,level:C0.level', 2);
  swap('admin: lesson price (planned)', 'price:.99,level:x.level', 'price:LESSON_PRICE,level:x.level', 2);
  for (const left of ['79.99', '199.99']) if (html.includes(left)) { const i = html.indexOf(left); if (!/PP=\{/.test(html.slice(i - 60, i))) throw new Error('build-web: a plan price is still written in a screen: …' + html.slice(i - 60, i + 20)); }
}
// reports: sent to the team for real; no pretend "we took action" 9 seconds later for signed-in accounts
change('admin: reports reach the team',
  "UI.sheet={t:'repdone',blocked:bl,danger:v==='Someone may be in danger'}; render(); setTimeout(()=>{ r.st='Action taken'; notify('comment','<b>Your report</b> We reviewed it and took action. Thank you.','set:status',null,{style:'safety'}); },9000); break; }",
  "UI.sheet={t:'repdone',blocked:bl,danger:v==='Someone may be in danger'}; render(); if(S.sbUid){ r.at=Date.now(); r.ev=window.repEvidence?window.repEvidence(sh):null; r.wait=1; save(); window.repSend&&window.repSend(); } else setTimeout(()=>{ r.st='Action taken'; notify('comment','<b>Your report</b> We reviewed it and took action. Thank you.','set:status',null,{style:'safety'}); },9000); break; }");
change('admin: report status wording when no action was needed', "\nAction taken|Mesure prise|",
  "\nWe reviewed it. Thank you for telling us.|On l’a examiné. Merci de nous avoir prévenus.|Lo revisamos. Gracias por avisarnos.|Analisamos. Obrigado por nos avisar.|Wir haben es geprüft. Danke für deine Meldung.|L’abbiamo esaminato. Grazie per la segnalazione.|確認しました。ご報告ありがとうございます。|راجعناه. شكرًا لإبلاغنا.\nReviewed|Examiné|Revisado|Analisado|Geprüft|Esaminato|確認済み|تمت المراجعة\nAction taken|Mesure prise|");
html += `<script>
/* [app] admin connection (scripts/build-web.mjs): lists and settings from the server, reports to the team */
(function(){
  var KEY='ta_live_cat', ALIAS={cafe:'coffee',big_heart:'heart',mic_drop:'mic'}, CATN={popular:'Popular',love:'Love',luxury:'Luxury',seasonal:'Seasonal'};
  var CFG=['boost_prices','gift_daily_limit_coins','gift_confirm_from_coins','gift_secure_from_coins','diamond_rate_pct','lesson_price_minor','cashout_tiers'];
  function num(x,lo,hi){ x=+x; return isFinite(x)&&x>=lo&&x<=hi?x:null; }
  function plain(x){ return String(x==null?'':x).replace(/[<>&"'\`]/g,'').slice(0,40); }
  function sig(){ return JSON.stringify([GIFTS,GCATS,PACKS,BOOSTS,PP,GIFT_DAY,GIFT_CONFIRM,GIFT_SECURE,DIAMOND_RATE,LESSON_PRICE,TIERS,TIERS_C]); }
  function apply(d){ if(!d||typeof d!=='object') return false; var before=sig();
    try{ if(Array.isArray(d.gifts)&&d.gifts.length){ var now=Date.now(), seen={};
      d.gifts.forEach(function(r,i){ var id=plain(ALIAS[r.key]||r.key), c=num(r.coins,1,1000000), nm=plain(r.name), e=plain(r.emoji); if(!id||!c||!nm||!e) return;
        var on=r.active!==false&&(!r.starts_at||Date.parse(r.starts_at)<=now)&&(!r.ends_at||Date.parse(r.ends_at)>now);
        var g=GIFTS.find(function(x){ return x.id===id; }); if(!g){ g={id:id}; GIFTS.push(g); }
        g.name=nm; g.e=e; g.cost=c; g.cat=r.category; g.so=i; g.off=!on; if(r.category==='seasonal') g.tag='Seasonal'; else delete g.tag; seen[id]=1; });
      GIFTS.forEach(function(g){ if(!seen[g.id]) g.off=true; });
      if(GIFTS.some(function(g){ return !g.off; })){
        Object.keys(GCATS).forEach(function(k){ if(k!=='All') delete GCATS[k]; });
        Object.keys(CATN).forEach(function(c){ var ids=GIFTS.filter(function(g){ return !g.off&&g.cat===c; }).map(function(g){ return g.id; }); if(ids.length) GCATS[CATN[c]]=ids; });
        if(UI.gcat&&!(UI.gcat in GCATS)) UI.gcat='All';
        var sel=GIFTS.find(function(g){ return g.id===UI.giftSel; }); if(!sel||sel.off) UI.giftSel=GIFTS.filter(function(g){ return !g.off; }).sort(function(a,b){ return (a.so||0)-(b.so||0); })[0].id;
      } else GIFTS.forEach(function(g){ if(seen[g.id]===undefined) g.off=false; });
    } }catch(e){}
    try{ if(Array.isArray(d.packs)){ var rows=d.packs.filter(function(r){ return r.currency==='eur'&&r.active!==false&&num(r.coins,1,10000000)&&num(r.ref_price_minor,1,10000000); });
      if(rows.length){ var base=Math.min.apply(null,rows.map(function(r){ return r.coins/r.ref_price_minor; })); PACKS.length=0;
        rows.forEach(function(r){ var b=Math.floor((r.coins/r.ref_price_minor/base-1)*100+1e-9); PACKS.push([r.coins,r.ref_price_minor/100,b>0?'+'+b+'%':'']); }); } } }catch(e){}
    try{ (d.plans||[]).forEach(function(p){ (p.products||[]).forEach(function(x){ var v=num(x.ref_price_minor,1,10000000); if(!v||x.currency!=='eur') return; v=v/100;
        if(p.key==='plus'&&x.period==='week') PP.week=v; if(p.key==='plus'&&x.period==='month') PP.month=v; if(p.key==='plus'&&x.period==='year') PP.year=v; if(p.key==='infinity'&&x.period==='once') PP.life=v; }); }); }catch(e){}
    try{ var c=d.config||{}, v;
      if(c.boost_prices) Object.keys(BOOSTS).forEach(function(k){ var n=num((c.boost_prices[k]||{}).coins,1,1000000); if(n) BOOSTS[k].cost=n; });
      if((v=num(c.gift_daily_limit_coins,1,100000000))) GIFT_DAY=v;
      if((v=num(c.gift_confirm_from_coins,1,100000000))) GIFT_CONFIRM=v;
      if((v=num(c.gift_secure_from_coins,1,100000000))) GIFT_SECURE=v;
      if((v=num(c.diamond_rate_pct,1,100))) DIAMOND_RATE=v/100;
      if((v=num(c.lesson_price_minor,1,100000))) LESSON_PRICE=v/100;
      var t=c.cashout_tiers; if(t&&typeof t==='object'){ var ok=function(a){ return Array.isArray(a)&&a.length===TIERS.length&&a.every(function(x,i){ return Array.isArray(x)&&x[0]===TIERS[i][0]&&num(x[1],1,100000000); }); };
        Object.keys(t).forEach(function(cur){ var C=cur.toUpperCase(); if(!TIERS_C[C]||!ok(t[cur])) return; TIERS_C[C]=t[cur].map(function(x){ return x[1]/100; }); if(C==='EUR') t[cur].forEach(function(x,i){ TIERS[i][1]=x[1]/100; }); }); }
    }catch(e){}
    return sig()!==before; }
  var busy=false, last=0;
  function load(force){ if(busy||(!force&&Date.now()-last<120000)) return; busy=true; last=Date.now();
    Promise.all([SB.call('/rest/v1/gifts?select=key,name,emoji,coins,category,starts_at,ends_at,active&order=sort',null,false),
      SB.call('/rest/v1/coin_packs?select=product_id,coins,ref_price_minor,currency,active&order=sort',null,false),
      SB.call('/rest/v1/plans?select=key,products,active&order=sort',null,false),
      SB.call('/rest/v1/app_config?select=key,value&key=in.('+CFG.join(',')+')',null,false)])
    .then(function(a){ var cfg={}; (a[3]||[]).forEach(function(r){ cfg[r.key]=r.value; }); var d={at:Date.now(),gifts:a[0],packs:a[1],plans:a[2],config:cfg};
      try{ localStorage.setItem(KEY,JSON.stringify(d)); }catch(e){} if(apply(d)){ try{ render(); }catch(e){} } })
    .catch(function(){ last=0; }).then(function(){ busy=false; }); }
  window.liveCat={load:load,apply:apply};
  try{ if(apply(JSON.parse(localStorage.getItem(KEY)||'null'))) render(); }catch(e){}
  load(true);
  document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible'){ load(); repSend(); } });
  window.addEventListener('online',function(){ load(true); repSend(); });

  /* reports */
  var RKIND={user:'profile',msg:'message',flick:'flick',post:'flick',comment:'comment',room:'room',live:'live'};
  var RWHY={'Harassment or bullying':'harassment','Sexual or inappropriate content':'nudity','Hate speech':'hate','Violence or threats':'violence','Spam or scam':'spam','Asking for money or personal details':'scam','Seems to be under 18':'underage','Someone may be in danger':'danger','Something else':'other'};
  var cut=function(x,n){ return String(x==null?'':x).slice(0,n); };
  window.repEvidence=function(sh){ var ev={kind:sh.k,app_lang:(function(){ try{ return appLang(); }catch(e){ return ''; } })()}; var p=P[sh.by];
    if(p){ ev.shown_name=cut(p.name,60); ev.shown_id=cut(sh.by,60); if(p.handle) ev.username=cut(p.handle,40); if(!p.uid) ev.not_a_real_account=true; }
    try{ if(sh.k==='msg'){ var R=msgRef(sh.id); if(R){ var list=R.grp?S.groups[R.cid].msgs:S.chats[R.cid].msgs;
        ev.messages=list.slice(Math.max(0,R.i-10),R.i+1).map(function(m){ var by=R.grp?m.by:(m.f==='me'?'me':R.cid); return {by:by==='me'?'reporter':cut((P[by]||{}).name||by,60),text:cut(m.t||(m.del?'(deleted)':m.voice||m.v?'(voice message)':m.img?'(photo)':'(other)'),500)}; }); } }
      if(sh.k==='room'||sh.k==='live'){ var x=(sh.k==='live'?S.lives:S.rooms).find(function(y){ return y.id===sh.id; }); if(x) ev.title=cut(x.title,200); }
    }catch(e){}
    return ev; };
  var sending=false;
  function repSend(){ if(sending||!S.sbUid||!Array.isArray(S.reports)) return; var r=S.reports.find(function(x){ return x.wait&&!x.sid; }); if(!r){ repSync(); return; }
    var p=P[r.by]; sending=true;
    SB.rpc('report_create',{p_kind:RKIND[r.k]||'profile',p_id:cut(r.id||r.by||'unknown',100)||'unknown',p_reason:RWHY[r.why]||'other',p_note:null,p_target_user:(p&&p.uid)||null,p_evidence:r.ev||null})
      .then(function(id){ r.sid=id; delete r.wait; delete r.ev; save(); sending=false; repSend(); })
      .catch(function(e){ sending=false; if(e&&(e.code==='offline'||e.code==='auth'||e.status>=500)) return; /* refused for good (e.g. too many in an hour): stop retrying */ delete r.wait; delete r.ev; save(); }); }
  var syncAt=0;
  function repSync(force){ if(!S.sbUid||(!force&&Date.now()-syncAt<60000)) return; var mine=(S.reports||[]).filter(function(x){ return x.sid&&x.st==='Under review'; }); if(!mine.length) return; syncAt=Date.now();
    SB.call('/rest/v1/reports?select=id,status&id=in.('+mine.map(function(x){ return x.sid; }).join(',')+')').then(function(rows){ var ch=false;
      (rows||[]).forEach(function(row){ var r=mine.find(function(x){ return x.sid===row.id; }); if(!r||row.status==='open') return; r.st=row.status==='actioned'?'Action taken':'Reviewed'; ch=true;
        try{ notify('comment',row.status==='actioned'?'<b>Your report</b> We reviewed it and took action. Thank you.':'<b>Your report</b> We reviewed it. Thank you for telling us.','set:status',null,{style:'safety'}); }catch(e){} });
      if(ch){ save(); try{ render(); }catch(e){} } }).catch(function(){ syncAt=0; }); }
  window.repSend=repSend; window.repSync=repSync;
  setTimeout(repSend,3000);
})();
</script>`; applied.push('admin connection: lists and settings from the server, reports to the team');

// iPhone top and bottom space: the app hands the page the real sizes (--sa-top, --sa-bottom…, set in src/web/BetaApp.tsx).
// The web view's own env(safe-area-inset-…) was wrong on the founder's iPhone (page pushed ~59 pt down, tab labels cut).
{ const before = html.length;
  let n = 0;
  html = html.replace(/env\(safe-area-inset-(top|bottom|left|right)(\s*,\s*0px)?\)/g, (m, side) => { n++; return 'var(--sa-' + side + ',0px)'; });
  if (n < 30) throw new Error('build-web: expected 30+ safe-area values, found ' + n);
  applied.push('iPhone top/bottom space from the app (' + n + ' places)'); void before; }

// ─────────────────────────────────────────────────────────────────────────────
fs.mkdirSync('src/web', { recursive: true });
fs.writeFileSync('src/web/page.ts',
  '// GENERATED by scripts/build-web.mjs from docs/handoff/talkamigo-beta.html — do not edit; change the script and re-run.\n'
  + '// eslint-disable-next-line\n'
  + 'export const PAGE_HTML: string = ' + JSON.stringify(html) + ';\n');
console.log('build-web: ' + applied.length + ' changes applied\n  - ' + applied.join('\n  - '));
console.log('page size: ' + (html.length / 1e6).toFixed(2) + ' MB, flags: ' + Object.keys(FLAG_SVGS).length);

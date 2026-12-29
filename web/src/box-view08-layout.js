// Static markup only. All recorder strings enter through textContent. MIT.
export const boxLayout08 = String.raw`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'; connect-src 'none'">
<title>Flight recorder · Runway to Ring</title>
<style>
:root {
 color-scheme:dark;
 --sky:#08131f; --deck:#0d1c2b; --layer:#102437; --ink:#e5f2fa; --muted:#9cb2c5;
 --line:#23394b; --soft:#1b3042; --ice:#82caff; --mint:#67e7c5; --gold:#ffc272;
 --lilac:#c0a3ff; --red:#ff8c80; --blue:#8bceff;
 --mono:"Cascadia Mono","SFMono-Regular",Consolas,"Liberation Mono","Ring CJK","Microsoft YaHei","PingFang SC",monospace;
 --reader:"Segoe UI",Arial,"Ring CJK","Microsoft YaHei","PingFang SC",sans-serif;
 --side:clamp(242px,24%,318px); --pad:18px; --label:122px; --axis:58px;
}
*{box-sizing:border-box}
body{margin:0;font:14px/1.4 var(--reader);font-variant-numeric:tabular-nums;background:var(--sky);color:var(--ink)}
main{margin:auto;max-width:1560px;padding:18px clamp(12px,2.3vw,36px) 20px}
h1,h2,h3,p,ol,dl,dd{margin:0}
button,select,input{color:inherit;font:inherit}
button,select{font-size:12px;font-weight:600;border-radius:6px;line-height:1.2;min-height:32px;background:#132a3e;border:1px solid #324b60;cursor:pointer;padding:6px 10px}
button:hover:not(:disabled),select:hover{background:#1d3a50;border-color:#5a7d97}
button:active:not(:disabled){transform:translateY(1px)}
button:disabled,select:disabled{opacity:.4;cursor:default}
button:focus-visible,select:focus-visible,input:focus-visible,summary:focus-visible,[tabindex]:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
button svg,svg.icon{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;vertical-align:middle}
button,select{touch-action:manipulation}
[hidden]{display:none!important}
.eyebrow,.smallcaps{font-size:10px;font-weight:650;text-transform:uppercase;letter-spacing:1.6px;color:var(--muted)}
.eyebrow{color:var(--gold);font-size:11px}
.mono,time,.numeric,td,output{font-family:var(--mono);font-variant-numeric:tabular-nums}
.muted{color:var(--muted)}
header,.identity,.row,.bar,.heading,.switch,.legend,.tools,.playback,.seek,.clock,.stats,.threads,.track-label,.eventtop,.modes,.marker,.selection,.facts,.tag{display:flex;align-items:center}
header,.bar,.heading,.tools,.track-label,.eventtop,.selection{justify-content:space-between}
header{gap:20px;padding:0 2px 17px}
.identity{gap:14px;min-width:0}
.avatar{height:48px;width:48px;flex:none}
h1{font-size:clamp(19px,2vw,28px);font-weight:570;line-height:1.22;letter-spacing:-.55px;margin-top:4px;overflow-wrap:anywhere}
.titleline{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.titleline .eyebrow{display:inline-flex}
#cause{color:#c2ddf3;padding:2px 6px;background:#20364a;border-radius:4px;font:600 10px/1.2 "Segoe UI",Arial,sans-serif;letter-spacing:.75px;text-transform:uppercase;overflow-wrap:anywhere}
#cause[data-impact=true]{color:#ffb1a2;background:#562d2f}
.meta{display:grid;justify-items:end;gap:4px;flex:none;font-size:12px}
.meta time{color:var(--muted)}
.tag{gap:7px;color:#c1d6e4;font-size:12px}
.tag svg{color:var(--mint)}
.workspace{background:var(--deck);border:1px solid var(--line);border-radius:13px;box-shadow:0 14px 50px #02081219;overflow:hidden}
.tools{gap:12px;flex-wrap:wrap;padding:12px var(--pad);border-bottom:1px solid var(--line)}
.playback,.seek,.threads,.legend,.marker,.modes,.stats,.facts{gap:8px}
.threads{flex-wrap:wrap}
.clock{gap:8px;white-space:nowrap}
#position{font:600 19px var(--mono);letter-spacing:-.5px}
#duration{font:13px var(--mono)}
#tick{font:13px var(--mono);color:#c1d3e0;margin-left:8px;border-left:1px solid #385064;padding-left:12px}
#play{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding-inline:14px;min-width:82px;color:#141e2a;background:var(--gold);border-color:#ffcd8f;font-size:13px}
#play:hover{background:#ffda9e}
#play svg{fill:currentColor;width:13px}
.step{display:inline-flex;align-items:center;justify-content:center;gap:4px;font-family:var(--mono);font-weight:600;padding:6px 8px;min-width:39px}
select{padding:5px 7px}
.switch{padding:3px;gap:1px;border:1px solid #284158;background:#091725;border-radius:8px}
.switch button{padding:6px 11px;min-height:27px;background:transparent;border:0;color:#b9cedf}
.switch [aria-pressed=true]{color:white;background:#28455e}
.overview{display:grid;grid-template-columns:minmax(0,1fr) var(--side);min-width:0}
.recorder,.spatial,.commands,.numbers{min-width:0}
.recorder{display:flex;flex-direction:column;background:linear-gradient(115deg,#102336 0,#0d1b2b 75%)}
.selection{padding:12px var(--pad);gap:8px 16px;flex-wrap:wrap}
#owner{color:var(--mint);font-weight:650;font-size:15px;display:inline-flex;align-items:center;gap:8px}
#owner::before{content:"";height:9px;width:9px;border-radius:3px;background:currentColor;box-shadow:0 0 12px currentColor}
#phase,#frame{color:#c9dcea;font-size:13px}
#phase::before,#frame::before{content:"/";color:#5f7991;margin-right:9px}
#watch{font-size:12px;color:var(--muted)}
.chart{display:grid;grid-template-columns:var(--label) minmax(0,1fr) var(--axis);padding:0 var(--pad);position:relative;isolation:isolate}
.chart .plot{position:relative;min-width:0;cursor:crosshair;touch-action:none;user-select:none}
canvas{display:block;position:absolute;top:0;left:0;width:100%;height:100%}
#cursor{pointer-events:none}
.readouts,.scales{display:grid;grid-template-rows:30px repeat(5,clamp(50px,6.9vh,72px)) 23px}
.readouts>div,.scales>div{border-top:1px solid var(--soft);display:flex;flex-direction:column;justify-content:center;gap:2px;min-width:0}
.readouts>.lane,.scales>.lane{border-top:0}
.readouts .lane{font-size:11px;color:var(--muted)}
.readouts span{font-size:11px;font-weight:550;color:#adc4d6}
.readouts b{color:var(--tone,var(--ink));font-weight:600;font-family:var(--mono);font-size:16px;line-height:1.12;white-space:nowrap}
.readouts b span{font:inherit;color:inherit}.readouts small{color:var(--muted);font:11px/1.1 "Segoe UI",Arial,sans-serif;margin-left:4px}
.scales>div{font:10.5px var(--mono);color:#94aabe;align-items:flex-end;padding:4px 0;justify-content:space-between}
.legend{flex-wrap:wrap;gap:6px 15px;padding:6px var(--pad) 8px;color:var(--muted);font-size:12px}
.marker{gap:5px;font-size:12px;white-space:nowrap}
.marker em{font:12px var(--mono);color:var(--ink)}
.marker i{display:block;width:14px;border-top:2px solid var(--tone)}
.marker.dash i{border-top-style:dashed}
.marker.band i{background:var(--gold);border:0;border-radius:2px;width:7px;height:11px}
.marker.line i{background:var(--tone);width:8px;height:8px;border:0;transform:rotate(45deg)}
.seek{padding:0 var(--pad) 9px;gap:9px}
.seek span{color:var(--muted);font:11px var(--mono);white-space:nowrap}
#scrub{margin:0;width:100%;min-width:40px;height:24px;accent-color:var(--gold);cursor:pointer}
.note{font-size:12px;color:#bed1df;border-top:1px solid var(--line);padding:9px var(--pad);background:#0c1a2a;margin-top:auto;line-height:1.45}
.note[data-warn=true]{background:#2a241f;color:#ffdc9e;border-color:#4c3a25}
.eventpanel{display:flex;flex-direction:column;min-width:0;border-left:1px solid var(--line);background:#0a1726}
.eventtop{padding:14px 14px 9px;gap:5px}
h2{font-size:15px;font-weight:600;letter-spacing:-.15px}
#count{font:12px var(--mono);color:var(--muted)}
#filter{width:102px;min-height:28px;font-size:12px}
#eventstats{color:#a8bed1;font-size:12px;padding:0 14px 11px;border-bottom:1px solid var(--line)}
#events{min-height:225px;flex:1 1 0;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#36516b transparent;padding:0 6px;overscroll-behavior:contain}
#events li{list-style:none}
.entry{text-align:left;background:transparent;border:1px solid transparent;border-radius:5px;display:grid;grid-template-columns:9px minmax(0,1fr) auto;gap:1px 8px;align-items:center;width:100%;padding:10px 7px;position:relative}
.entry::before{content:"";width:7px;height:7px;background:var(--tone);border-radius:50%;box-shadow:0 0 0 3px var(--deck);z-index:1}
.entry::after{content:"";position:absolute;left:10px;top:-1px;bottom:-1px;border-left:1px solid #2b4156}
.entry strong{color:var(--tone);font-weight:600;font-size:13px;overflow-wrap:anywhere}
.entry time{font:11px var(--mono);color:#b3c8d8}
.entry small{grid-column:2/-1;font-size:11.5px;color:#9fb4c6;line-height:1.4;font-weight:400;overflow-wrap:anywhere}
.entry[aria-current=true]{border-color:#3b5368;background:#162c40}
.entry[aria-current=true]::after,.entry:focus-visible::after{display:none}
.entry:focus-visible{outline-offset:-2px}
.empty{color:var(--muted);padding:18px 10px;line-height:1.5}
.bar{padding:10px 13px;gap:8px;border-top:1px solid var(--line)}
.bar button{flex:auto;text-align:center}
#near{color:var(--muted);font-size:11px}
.stats{padding:10px var(--pad);border-top:1px solid var(--line);font-size:12px;color:var(--muted);gap:9px 16px;justify-content:space-between;flex-wrap:wrap}
.stats p{display:inline-flex;flex-wrap:wrap;gap:5px 10px;align-items:baseline}
.stats .smallcaps{font-size:10px;letter-spacing:1px;color:#bed3e6}.stats b{font:600 12px var(--mono);color:#edf7ff}
.stats .facts{gap:5px 16px;flex-wrap:wrap}
.balance{padding:12px var(--pad) 13px;border-top:1px solid var(--line)}
.balance .heading{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px}
#vectors{display:grid;grid-template-columns:repeat(auto-fit,minmax(124px,1fr));gap:8px 17px;margin:9px 0}
#vectors span,#vectors b{display:block;font-size:12px}
#vectors b{font:600 13px/1.7 var(--mono)}
#vectors i{display:block;height:5px;background:linear-gradient(to right,#233748 49%,#b0c3cc 49% 51%,#233748 51%);position:relative}
#vectors i:after{content:'';position:absolute;left:var(--x);width:var(--w);height:100%;background:var(--tone)}
.balance[hidden]{display:none}
.detailgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(325px,1fr) var(--side);border-top:1px solid var(--line)}
.detailgrid>section{padding:14px var(--pad)}
.commands,.numbers{border-left:1px solid var(--line)}
.heading{margin-bottom:12px;gap:10px}
.heading .muted{font-size:12px}
#spatial{position:relative;min-height:185px;flex:1;background:radial-gradient(ellipse at center,#122a3f,#091a29);border:1px solid var(--line);border-radius:8px;overflow:hidden}
.spatial{display:flex;flex-direction:column}
.track-label{margin-top:8px;color:var(--muted);font-size:11px;gap:9px}
#key{display:flex;gap:5px 12px;flex-wrap:wrap;margin-top:10px}
#key .marker{color:#b2c7d7;font-size:11px}
#key i{width:8px;height:8px;background:var(--tone);border:0;border-radius:2px}
table{border-collapse:collapse;width:100%;font-size:12px;line-height:1.3}
th{font-weight:500;text-align:left;color:#adc4d6}
td,th:not(:first-child){text-align:right}
td{color:var(--ink);font-size:13px}
th,td{padding:4px 0}
thead th{padding-top:0;padding-bottom:6px}
tbody tr{border-top:1px solid var(--soft)}
td:nth-child(2),thead th:nth-child(2){color:var(--ice)}
td:nth-child(4),thead th:nth-child(4){color:var(--lilac)}
.explain{font-size:11.5px;line-height:1.4;color:#a5bdd0;margin-top:9px}
#summary{display:grid;gap:6px}
#summary div{display:flex;align-items:baseline;justify-content:space-between;gap:8px;color:#adc3d5;font-size:12px}
dd{font:12.5px var(--mono);color:var(--ink);text-align:right}
details{background:#0b1826;border-top:1px solid var(--line);padding:10px var(--pad)}
summary{font-size:12px;color:#bccfe0;cursor:pointer}
#allvalues{display:grid;grid-template-columns:repeat(auto-fill,minmax(192px,1fr));gap:6px 16px;padding:12px 0 5px}
#allvalues div{display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid var(--soft);font-size:12px;padding-bottom:4px;overflow-wrap:anywhere}
#allvalues dt{color:var(--muted)}#allvalues dd{font-size:12px}
footer{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;font-size:11.5px;color:var(--muted);padding:12px 2px 0}
@media(min-width:1450px){:root{--pad:22px;--label:142px}.readouts b{font-size:18px}.readouts span,.scales>div,.readouts .lane{font-size:12px}.entry strong{font-size:14px}.entry small{font-size:12px}}
@media(max-width:1050px){:root{--pad:13px;--label:103px;--axis:47px;--side:238px}.tools{gap:8px}.clock{gap:5px}#tick{margin-left:4px;padding-left:8px}.eventtop{padding-inline:10px}.bar button{padding-inline:6px}.legend{gap:5px 11px}.detailgrid{grid-template-columns:1fr 1fr}.numbers{grid-column:1/-1;border-left:0;border-top:1px solid var(--line)}#summary{grid-template-columns:repeat(auto-fill,minmax(150px,1fr));column-gap:26px}.readouts b{font-size:14px}}
@media(max-width:840px){
 main{padding:12px}header{padding-bottom:13px}.avatar{width:39px;height:39px}.identity{gap:10px}.overview{display:block}.eventpanel{border:0;border-top:1px solid var(--line)}
 #events{min-height:0;flex:auto;max-height:175px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start}.eventtop{padding:9px 12px 6px}
 #eventstats{padding:0 12px 6px}.entry{padding-block:8px}.bar{padding:7px 12px}.bar button{flex:none;min-width:110px}
 .selection{padding-block:9px}.tools{padding-block:9px}.clock{order:-1}.playback{order:2}.seek{padding-bottom:6px}
 .tools .switch{order:1}.readouts,.scales{grid-template-rows:28px repeat(5,48px) 21px}
 .meta time{font-size:11px}
}
@media(max-width:650px){
 :root{--pad:11px;--label:88px;--axis:35px}
 main{padding:8px}.avatar{width:32px;height:32px}.eyebrow{font-size:9px;letter-spacing:1.35px}header{gap:7px;padding:4px 1px 10px}
 .meta time{display:none}.meta{font-size:10px}.meta .tag{font-size:11px}.tag svg{display:none}
 .tools{justify-content:space-between}.clock{width:100%;gap:7px}#position{font-size:17px}#tick{font-size:12px}.playback{order:1;gap:5px}.tools .switch{order:2}
 .switch button{padding:6px 7px}.threads{flex-wrap:wrap;gap:6px}#play{padding-inline:8px;min-width:70px}.step{min-width:32px;padding-inline:6px}
 .detailgrid{display:block}.commands,.numbers{border-left:0;border-top:1px solid var(--line)}
 .readouts b{font-size:13px}.readouts span,.readouts small{font-size:10px}.scales>div{font-size:9px}.legend{gap:5px 10px}.marker,.marker em{font-size:11px}
 #owner{font-size:13px}#phase,#frame,#watch,.seek span{font-size:11px}.note{font-size:11px}.selection{gap:5px 12px}
 #events{display:block}.workspace{border-radius:10px}.heading{margin-bottom:9px}.track-label{flex-wrap:wrap}
}
@media(max-width:440px){
 :root{--pad:9px;--label:80px;--axis:31px}
 .meta .tag{font-size:10px}.identity{gap:8px}.avatar{width:29px;height:29px}.switch button{padding:5px;font-size:11px}.switch{padding:2px}
 .step svg{display:none}.step{min-width:28px;padding:6px 3px}#rate{font-size:11px;padding:5px 3px}#play{min-width:64px}.readouts b{font-size:12px}
 .readouts small{margin-left:2px;font-size:9px}.marker i{width:11px}.tools{gap:6px}.meta{flex-shrink:1}.readouts,.scales{grid-template-rows:25px repeat(5,46px) 20px}
}
@media(max-width:650px){.stats,.stats b{font-size:11px}.stats .facts{gap:6px 11px}.stats{gap:6px}.titleline{gap:3px 6px}}
.sys-tools,.sys-tools label,.sys-tools .links,#systems .heading,.sys-row{display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px}
.sys-tools{padding:9px var(--pad);border-bottom:1px solid var(--line);background:#0a1928}
.sys-tools label{color:#c9dcea;font-size:12px;margin-right:auto}
.sys-tools button,.sys-tools select,#systems button{min-height:30px;padding:5px 9px}
#inspectSystems{color:var(--mint);border-color:#305a5a}
#systems{border-top:1px solid var(--line);padding:14px var(--pad);scroll-margin-top:6px}
#systems .heading{margin-bottom:8px}
#systems .heading h2{margin-right:auto}
#systems .alert,#sysNote{overflow-wrap:anywhere}
#sysNote{color:#c3d7e6;font-size:12px;line-height:1.5}
#sysNote[data-warn=true]{color:var(--gold)}
.sys-grid{display:grid;grid-template-columns:1fr 1.12fr 1fr;gap:14px 24px;margin-top:13px}
.sys-grid section{min-width:0}
.sys-grid h3{font-size:13px;font-weight:600;color:#c3dcf0;margin-bottom:6px}
.sys-grid table{font-size:12px}
.sys-grid td{font-size:12px;white-space:nowrap;padding:5px 0}
.sys-grid th{overflow-wrap:anywhere}
.sys-grid [data-bad=true],.sys-grid table td[data-bad=true]{color:var(--red)}
.sys-grid tr[data-peak=true] th{color:var(--gold)}
.sys-grid table td{color:#cfe9fb}
.sys-power{display:grid;grid-template-columns:1fr 1fr;gap:5px 12px;margin-top:8px}
.sys-power div{display:flex;flex-wrap:wrap;justify-content:space-between;gap:1px 6px;border-bottom:1px solid var(--soft);padding:3px 0}
.sys-power dt,.sys-power dd,.sys-grid p{font-size:12px}
.sys-power dt,.sys-grid p{color:#b7ccdc}
.sys-row{padding-top:7px;justify-content:space-between}
.sys-row b{font-size:12px;color:#cfe9fb;font-weight:600}
.sys-row output{font-size:12px}
.sys-leg{margin-top:6px;border-top:1px solid var(--soft)}
.sys-leg i{display:block;height:4px;background:var(--soft);border-radius:2px;margin:5px 0}
.sys-leg i:before{content:'';display:block;height:100%;border-radius:2px;width:var(--w,0);background:var(--mint)}
.sys-leg[data-bad=true] i:before{background:var(--red)}
.sys-leg p{font-size:11.5px;line-height:1.5}
.sys-grid .alert{margin-top:8px}
.sys-heat table{table-layout:fixed}
.sys-heat table th:first-child{width:29%}
.sys-heat table+table thead{display:none}
#sysPlots{font-size:12px;gap:7px 12px;display:flex;align-items:center;flex-wrap:wrap;color:#c2d5e3;padding:6px var(--pad) 8px}
@media(max-width:1160px){
 .sys-grid{grid-template-columns:1fr 1fr}
 .sys-grid .sys-thermal{grid-column:1/-1}
 .sys-heat{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 22px}
 .sys-heat table+table thead{display:table-header-group}
}
@media(max-width:720px){
 .sys-grid,.sys-heat{display:block}
 .sys-grid section+section{margin-top:15px}
 .sys-heat table+table thead{display:none}
 .sys-tools button,.sys-tools select,#systems button{font-size:11.5px;padding:5px 7px}
 .sys-tools .links{gap:6px}
}
#cause,.readouts small{font-family:var(--reader)}
.language{display:flex;align-items:center;gap:8px;color:var(--muted);font-size:12px}
.language select{color:var(--ink);min-height:28px;padding:3px 6px}
.heading,.eventtop,.bar,.playback,.clock{flex-wrap:wrap}
#filter{width:auto;max-width:100%;min-width:0}
.sys-tools label,.sys-tools select,.tag,.meta{min-width:0;max-width:100%}
.tag,.marker,#phase,#owner,#frame,#summary div>*,.sys-grid .alert{overflow-wrap:anywhere;white-space:normal}
.readouts span{line-height:1.16}
.readouts b{white-space:normal;overflow-wrap:anywhere}
.readouts b span{white-space:nowrap}
.readouts small{display:inline-block}
.sys-grid th,.sys-grid td{padding-inline:2px}
#allvalues dt{max-width:70%}
@media(max-width:650px){
 header{flex-wrap:wrap}
 .meta{width:100%;display:flex;align-items:center;justify-content:space-between;gap:7px;flex-wrap:wrap}
 .language{font-size:11px;gap:4px}
 .bar button{min-width:0}
 #events .entry{gap:2px 6px}
 .sys-grid table{font-size:11px}
 .sys-grid td{font-size:11px}
}
@media(max-width:400px){.language span{display:none}.sys-grid td{font-size:10px}}
@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}
</style>
</head>
<body>
<main>
<header>
 <div class="identity"><svg class="avatar" viewBox="0 0 48 48" aria-hidden="true"><rect x="1" y="1" width="46" height="46" rx="10" fill="#302b22" stroke="#84623a"/><path d="M6 24H14L18 15 23 33 28 11 33 24H42" fill="none" stroke="#ffc472" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M11 39H37" stroke="#c49b5d" stroke-width="2" stroke-dasharray="2 3"/></svg>
 <div><div class="titleline"><div class="eyebrow">Flight recorder / Web 21</div><span id="cause"></span></div><h1 id="title">Flight data</h1></div></div>
 <div class="meta"><label class="language"><span>Language · 语言 · Idioma</span><select id="reportLanguage" aria-label="Language · 语言 · Idioma"><option lang="en" value="en">English</option><option lang="zh-Hans" value="zh-Hans">简体中文</option><option lang="es" value="es">Español</option></select></label>
 <div class="tag"><svg class="icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 9V6a5 5 0 0 1 10 0v3M4 9h12v8H4z"/></svg>Read-only recording</div><time id="date"></time></div>
</header>
<details id="cell13" hidden style="border:1px solid #36596b;border-radius:8px;padding:12px 16px;margin:0 0 14px;background:#102431">
 <summary style="cursor:pointer;color:#8be5d6;font-weight:600">E-01 · Rescue cell events</summary>
 <p>One occupant. The chart follows the airframe. These timestamps follow the rescue cell, even if the aircraft recorder stopped sooner.</p>
 <div id="cell13-list" style="line-height:1.75;overflow-wrap:anywhere"></div>
</details>
<section class="workspace" aria-label="Recorded flight">
 <div class="tools">
  <div class="clock"><span id="position"></span><span id="duration" class="muted"></span><span id="tick"></span></div>
  <div class="playback">
   <button class="step" id="before" aria-label="Previous tick" title="Previous tick (left arrow)"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3v10M12 3 6 8l6 5Z"/></svg>−1</button>
   <button id="play"><svg viewBox="0 0 16 16" aria-hidden="true"><path id="playIcon" d="M4 2 14 8 4 14Z"/></svg><span id="playWord">Play</span></button>
   <button class="step" id="after" aria-label="Next tick" title="Next tick (right arrow)">+1<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 3v10M4 3l6 5-6 5Z"/></svg></button>
   <select id="rate" aria-label="Playback speed"><option value=".1">0.1×</option><option value=".25">0.25×</option><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="5">5×</option><option value="10">10×</option><option value="20">20×</option></select>
  </div>
  <div class="switch" role="group" aria-label="Visible time span"><button data-window="0" aria-pressed="true">Full clip</button><button data-window="30" aria-pressed="false">Last 30 s</button><button data-window="10" aria-pressed="false">10 s</button><button data-window="1" aria-pressed="false">1 s</button></div>
 </div>
 <div class="sys-tools" id="sysTools" hidden>
   <label>Chart <select id="sysChart"></select></label>
   <div class="links"><button id="sysFirst">First fault</button><button id="sysDamage">First damage</button><button id="sysPeak">Peak heat</button><button id="inspectSystems">Inspect systems ↓</button></div>
 </div>
 <div class="overview">
  <section class="recorder" aria-label="Synchronized flight data">
   <div class="selection">
    <div class="threads"><span id="owner"></span><span id="phase"></span><span id="frame"></span></div><span id="watch"></span>
   </div>
   <div class="chart">
    <div class="readouts" id="values"><div class="lane">Control</div></div>
    <div class="plot" id="plot" title="Speed and climb change reference at the recorded frame boundaries. Select a point to inspect the tick."><canvas id="traces" role="img" aria-label="Control history, drive, thrust, fuel, speed and vertical speed. Select a point or use the time slider."></canvas><canvas id="cursor" aria-hidden="true"></canvas></div>
    <div class="scales" id="scales" aria-hidden="true"><div class="lane"></div></div>
   </div>
   <div class="legend" id="flightLegend">
    <span class="marker dash" style="--tone:var(--ice)"><i></i>Pilot lever <em id="lever"></em></span>
    <span class="marker" style="--tone:var(--gold)"><i></i>Drive request <em id="request"></em></span>
    <span class="marker" style="--tone:var(--mint)"><i></i>Delivered <em id="delivered"></em></span>
    <span class="marker band" title="Shading marks active guard samples"><i></i>Guard active</span>
   </div>
   <div id="sysPlots" hidden></div>
   <div class="seek"><span id="first"></span><input type="range" id="scrub" min="0" step="1" aria-label="Selected recording tick"><span id="last"></span></div>
   <div class="note" id="note" title="Thrust is measured at the start of each recorded integration interval."></div>
  </section>
  <aside class="eventpanel">
   <div class="eventtop"><h2>Events <span id="count"></span></h2><select id="filter" aria-label="Event type"></select></div>
   <p id="eventstats"></p>
   <ol id="events" aria-label="Jump to event"></ol>
   <div class="bar"><button id="prevEvent">← Previous</button><span id="near" class="mono"></span><button id="nextEvent">Next →</button></div>
  </aside>
 </div>
 <div class="stats" aria-label="Selected time span">
  <p><span class="smallcaps">In view</span><span id="evidence"></span></p>
  <div class="facts"><span>Peak thrust <b id="maxthrust"></b></span><span>Peak jets <b id="maxjets"></b></span><span>Peak load <b id="maxload"></b></span></div>
 </div>
 <section id="systems" aria-label="Recorded aircraft systems" hidden>
  <div class="heading"><h2>Aircraft systems</h2><span class="mono muted" id="sysStamp"></span><button id="backToChart">Back to chart ↑</button></div>
  <p id="sysNote"></p>
  <div class="sys-grid" id="sysGrid">
    <section><h3>Power and control</h3>
     <table><thead><tr><th>Feed</th><th>Volts</th><th>Amps</th><th>Reserve</th><th>Display</th><th>Sensor</th></tr></thead><tbody id="sysBus"></tbody></table>
     <dl class="sys-power" id="sysPower"></dl><p id="sysFaults" class="alert"></p>
     <p id="sysReceipt" class="alert"></p><p id="sysChanges" class="alert"></p>
    </section>
    <section><h3>Landing gear</h3><p id="sysCommand"></p><div id="sysLegs"></div></section>
    <section class="sys-thermal"><h3>Heat and damage</h3><div class="sys-heat" id="sysHeat"></div><p class="alert" id="sysHot"></p></section>
  </div>
  <p class="explain">Each tick shows the physical state and sensor validity. Power and current are interval averages. Gear damage shows the reported reason. Inside temperatures come from the equipment beneath each zone. A dash means unavailable.</p>
 </section>
 <section class="balance" id="balance" hidden>
  <div class="heading"><h2>What moved the ship</h2><span class="muted mono" id="upref"></span></div>
  <div id="vectors"></div>
  <p class="explain">Acceleration along local up at the start of this tick. Above zero points up. The net includes contact and other modeled effects. A rotating floor changes how that motion appears.</p>
 </section>
 <div class="detailgrid">
  <section class="spatial"><div class="heading"><h2>Flight path</h2><div class="switch" role="group" aria-label="Path axes"><button id="plan" aria-pressed="true">Plan</button><button id="side" aria-pressed="false">Profile</button></div></div>
   <div id="spatial"><canvas id="track" role="img" aria-label="Recorded positions in the original site frame, colored by control authority."></canvas><canvas id="beacon" aria-hidden="true"></canvas></div>
   <div class="track-label"><span id="axes"></span><span id="projection">Site coordinates</span></div><div id="key"></div>
  </section>
  <section class="commands"><div class="heading"><h2>Control requests</h2><span id="device" class="muted"></span></div>
   <table><thead><tr><th>Axis</th><th>Pilot</th><th>To core</th><th>Director</th></tr></thead><tbody id="inputs"></tbody></table>
   <p class="explain">To core shows requests after city and airport checks, before the flight guard. Director values are cues. A dash means unavailable.</p>
  </section>
  <section class="numbers"><div class="heading"><h2>Aircraft state</h2><span class="muted mono" id="simtime"></span></div><dl id="summary"></dl><p class="explain">Thrust is measured at the start of the tick. The warning reflects the native guard’s estimate.</p></section>
 </div>
 <details id="raw"><summary>All fields for the selected tick</summary><dl id="allvalues"></dl></details>
</section>
<footer><span id="meta"></span><span>Space to play or pause · Arrow keys step one tick · Shift steps one second</span></footer>
</main>
`;

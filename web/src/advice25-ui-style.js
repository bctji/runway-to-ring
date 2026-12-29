// A dark bezel and an ivory checklist. Keep the controls independent of
// the current stage's HUD and readable at system zoom and phone widths.
export const theme25=`
dialog#copilot25{
 --night:#081d2b;--lift:#102b3b;--deep:#142e3d;--ink:#eef8ff;--dim:#aecbd9;--line:#335164;
 --gold:#ffd18a;--mint:#90ebd5;--signal:var(--mint);--edge:clamp(14px,2vw,26px);
 --code:Consolas,"SFMono-Regular","Ring CJK",monospace;
 position:fixed;inset:0;margin:auto;width:min(1000px,96vw);max-width:calc(100vw - 14px);
 height:auto;max-height:calc(100vh - 26px);max-height:calc(100dvh - max(22px,env(safe-area-inset-bottom)) - env(safe-area-inset-top));
 padding:0;border:1px solid #547486;border-radius:18px;overflow:hidden;
 background:var(--night);box-shadow:0 20px 84px #010914bc;color:var(--ink);
 font:500 15px/1.38 "Segoe UI",system-ui,"Ring CJK",sans-serif;font-variant-numeric:tabular-nums;
 text-align:left;letter-spacing:normal;text-transform:none;pointer-events:auto;touch-action:auto;
 user-select:text;visibility:visible!important;opacity:1!important;color-scheme:dark;cursor:default;
}
dialog#copilot25::backdrop{background:rgb(1 10 18/.61);backdrop-filter:blur(3px)}
dialog#copilot25[open]{display:grid!important;grid-template-rows:auto minmax(0,1fr) auto}
dialog#copilot25:not([open]),#copilot25 [hidden]{display:none!important}
#copilot25,#copilot25 *{box-sizing:border-box}
#copilot25 :is(h1,h2,p,ul,ol,form){padding:0;margin:0;min-width:0}
#copilot25[data-level="hold"]{--signal:#ffad95}
#copilot25[data-level="watch"]{--signal:var(--gold)}
#copilot25[data-level="unknown"]{--signal:#bccee1}
#copilot25 :is(button,input){
 font:inherit;letter-spacing:normal;text-transform:none;border-radius:8px;border:1px solid var(--line);
 min-width:0;min-height:43px;color:var(--ink);background:var(--deep);box-shadow:none;max-width:none;
}
#copilot25 button{padding:9px 14px;font-size:14px;font-weight:640;line-height:1.2;cursor:pointer;
 touch-action:manipulation;user-select:none;overflow-wrap:anywhere}
#copilot25 button:disabled{opacity:.55;cursor:default}
#copilot25 button:enabled:hover{border-color:var(--mint);color:var(--mint);background:#193e4e}
#copilot25 :is(input,button):focus-visible{outline:3px solid var(--gold);outline-offset:2px}
#copilot25 :is(.a25-head,.a25-identity,.a25-headkeys,.a25-tools,.a25-label,.a25-open,.a25-also,.a25-also nav,.a25-read>div,form){
 display:flex;align-items:center;gap:10px}
#copilot25 .a25-head{padding:16px var(--edge);border-bottom:1px solid var(--line);gap:22px}
#copilot25 .a25-identity{gap:13px}
#copilot25 .a25-identity svg{color:var(--gold);flex-shrink:0}
#copilot25 .a25-identity b{font:700 12px/1 var(--code);letter-spacing:.15em;color:var(--gold)}
#copilot25 h1{font:680 25px/1.15 "Segoe UI",system-ui,"Ring CJK",sans-serif}
#copilot25 .a25-headkeys{margin-left:auto;gap:8px}
#copilot25 [data-advice25="close"]{color:var(--night);background:var(--ink);border-color:var(--ink)}
#copilot25 .a25-off{border-left:1px solid var(--line);padding:2px 0 2px 21px;line-height:1.28}
#copilot25 .a25-off span{display:block;color:var(--mint);font-size:14px;font-weight:680}
#copilot25 .a25-off span::before{display:inline-block;content:'';width:8px;height:8px;
 background:var(--mint);border-radius:50%;margin:0 8px 1px 0}
#copilot25 .a25-off small{font-size:13px;color:var(--dim)}
#copilot25 .a25-scroll{overflow:auto;overscroll-behavior:contain;scrollbar-color:#648599 var(--night)}
#copilot25 .a25-tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));background:#0f2838;
 border-bottom:1px solid var(--line);padding:0 var(--edge);gap:6px}
#copilot25 .a25-tabs button{background:none;position:relative;border-radius:0;color:var(--dim);
 border:0;min-height:52px;padding:7px 4px;font-size:15px}
#copilot25 .a25-tabs [aria-pressed=true]{color:var(--gold);box-shadow:inset 0 -3px var(--gold)}
#copilot25 .a25-tabs button:focus-visible{outline-offset:-4px}
#copilot25 .a25-layout{display:grid;grid-template-columns:minmax(196px,25%) minmax(0,1fr)}
#copilot25 .a25-topics{padding:24px 15px 18px;background:#091d2a;border-right:1px solid var(--line)}
#copilot25 .a25-cap{font:700 13px/1.25 var(--code);letter-spacing:.075em;color:var(--dim);text-transform:uppercase}
#copilot25 .a25-topics .a25-cap{display:block;margin:0 12px 16px}
#copilot25 .a25-index{display:grid;gap:7px}
#copilot25 .a25-index button{position:relative;background:transparent;color:#d5e6f0;border-color:transparent;min-height:51px;
 text-align:left;font-size:15px;padding:10px 24px 10px 11px}
#copilot25 .a25-index [aria-pressed=true]{color:var(--mint);background:#163d47;border-color:#3d727b}
#copilot25 .a25-index [aria-pressed=true]::after{content:'›';position:absolute;right:10px;top:50%;
 transform:translateY(-54%);font-size:24px}
#copilot25 [data-advice25="back"]{margin-top:18px;background:none;color:var(--dim);font-size:13px}
#copilot25 [data-advice25="back"]::before{content:'←';margin-right:7px}
#copilot25 article{padding:22px var(--edge);min-width:0;background:linear-gradient(128deg,#123040,#0b2333 84%)}
#copilot25 .a25-label{flex-wrap:wrap;gap:7px 12px}
#copilot25 .a25-status{color:var(--signal);border:1px solid currentColor;border-radius:5px;padding:4px 8px;
 font:700 13px/1.2 var(--code);letter-spacing:.04em;text-transform:uppercase}
#copilot25 h2{font:650 16px/1.25 "Segoe UI",system-ui,"Ring CJK",sans-serif;color:#deedf5}
#copilot25 .a25-match{margin-left:auto;font-size:13px;color:var(--dim)}
#copilot25 .a25-summary{font-size:clamp(20px,2.2vw,25px);line-height:1.22;font-weight:650;margin:13px 0 18px;
 letter-spacing:-.01em;overflow-wrap:anywhere}
#copilot25 .a25-list{background:#f5f1e6;color:#132f3a;border-radius:10px;padding:9px 17px 15px;
 border-top:3px solid var(--signal)}
#copilot25 .a25-tools{padding-bottom:8px;border-bottom:1px solid #182d392d;min-height:32px;gap:6px;flex-wrap:wrap}
#copilot25 .a25-tools .a25-cap{color:#345866;margin-right:auto}
#copilot25 .a25-list button{background:#e2e8e2;border-color:#829d9f;color:#133b49;min-height:39px;
 padding:6px 10px;font-weight:680}
#copilot25 .a25-list button:focus-visible{outline-color:#08627b}
#copilot25 .a25-list :is([data-advice25="previous"],[data-advice25="next"]){font:600 24px/1 "Segoe UI",sans-serif;width:42px}
#copilot25 ol{list-style:none}
#copilot25 ol li{display:flex;gap:13px;align-items:baseline;font-size:17px;line-height:1.35;
 font-weight:570;padding-top:12px;overflow-wrap:anywhere}
#copilot25 ol li::before{content:attr(data-n);font:700 15px/1 var(--code);color:#287175}
#copilot25 .a25-open{padding-top:12px;gap:12px}
#copilot25 [data-advice25="service"]{min-height:44px;background:#164253;color:white;flex-shrink:0;max-width:62%}
#copilot25 #a25-reason{font-size:14px;overflow-wrap:anywhere}
#copilot25 .a25-read{padding-top:17px}
#copilot25 .a25-read>div{justify-content:space-between;flex-wrap:wrap;gap:4px 12px}
#copilot25 time{font:600 14px/1.3 var(--code);color:var(--mint)}
#copilot25 ul{list-style:none;margin-top:7px}
#copilot25 ul li{padding:6px 0;border-top:1px solid #90bad329;line-height:1.35;
 font:500 15px/1.4 var(--code);overflow-wrap:anywhere;color:#e1f1fb}
#copilot25 .a25-also{margin-top:15px;gap:8px 14px;flex-wrap:wrap}
#copilot25 .a25-also b{font-size:13px;color:var(--dim)}
#copilot25 .a25-also nav{gap:6px;flex-wrap:wrap}
#copilot25 .a25-also button{border-color:#48677b;padding:7px 11px;min-height:40px;font-size:14px;color:#d7effc}
#copilot25 footer{padding:15px var(--edge);border-top:1px solid var(--line)}
#copilot25 form label{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#copilot25 input{flex:1;width:100%;font-size:16px;min-height:48px;padding:10px 14px;user-select:text;
 color:#f4fbff;background:#041623;border-color:#597589}
#copilot25 input::placeholder{color:#aec7d6}
#copilot25 [type="submit"]{min-height:48px;min-width:113px;font-size:16px;background:var(--gold);color:#0e2331;border-color:var(--gold)}
#copilot25 #a25-help{display:block;padding-top:8px;color:var(--dim);font-size:13px}
@media(pointer:coarse){
 #copilot25 button,#copilot25 .a25-list button,#copilot25 .a25-also button{min-height:45px}
}
@media(max-width:760px){
 #copilot25 .a25-head{gap:12px}#copilot25 .a25-headkeys button{padding:8px 10px}
 #copilot25 .a25-off{padding-left:12px}
 #copilot25 .a25-topics{padding:18px 9px}#copilot25 .a25-index button{font-size:14px}
}
@media(max-width:650px){
 dialog#copilot25{border-radius:13px;--edge:12px}
 #copilot25 .a25-head{padding:10px 12px;gap:6px 10px;flex-wrap:wrap}
 #copilot25 h1{font-size:20px}
 #copilot25 .a25-identity{gap:7px}#copilot25 .a25-identity svg{width:31px;height:36px}
 #copilot25 .a25-identity b{font-size:11px}
 #copilot25 .a25-headkeys{gap:5px;flex-wrap:wrap}
 #copilot25 .a25-headkeys button{font-size:13px;padding:6px 8px}
 #copilot25 .a25-off{display:flex;align-items:center;flex:1 0 100%;order:3;border:0;padding:0;gap:7px}
 #copilot25 .a25-off :is(span,small){font-size:12px}
 #copilot25 .a25-tabs{gap:1px;padding:0 5px}
 #copilot25 .a25-tabs button{font-size:13px;padding:5px 2px;min-height:46px}
 #copilot25 .a25-layout{display:block}
 #copilot25 .a25-topics{padding:9px 12px 12px;border-right:0}
 #copilot25 .a25-topics .a25-cap{display:none}
 #copilot25 .a25-index{display:flex;flex-wrap:wrap;gap:5px}
 #copilot25 .a25-index button{min-height:44px;font-size:13px;flex:1 1 auto;text-align:center;
   border-color:var(--line);padding:7px 11px}
 #copilot25 .a25-index [aria-pressed=true]::after{display:none}
 #copilot25 [data-advice25="back"]{display:none}
 #copilot25 article{padding:15px 12px}
 #copilot25 .a25-summary{margin:12px 0 14px}
 #copilot25 .a25-list{padding:8px 11px 14px}
 #copilot25 .a25-tools .a25-cap{letter-spacing:0;font-size:12px}
 #copilot25 .a25-list button{font-size:13px;padding:5px 8px}
 #copilot25 ol li{font-size:16px;gap:8px}
 #copilot25 .a25-read{padding-top:14px}
 #copilot25 ul li{font-size:14px}#copilot25 footer{padding:10px 12px}
 #copilot25 #a25-help{font-size:12px;padding-top:6px}
 #copilot25 [type="submit"]{min-width:0;font-size:15px;padding:9px 12px}
}
@media(max-height:520px){
 dialog#copilot25[open]{display:block!important;overflow:auto;overscroll-behavior:contain}
 #copilot25 .a25-head{padding-block:7px}
 #copilot25 .a25-scroll{overflow:visible}
 #copilot25 footer{padding-block:8px}
}
`;

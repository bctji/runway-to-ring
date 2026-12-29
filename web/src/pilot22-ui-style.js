// Local to the lunar flight surface. No edits to the orbital cockpit. MIT.
// A narrow portrait must leave a central sightline above the touch controls.
// Keep these dimensions together with the CPU bounds checks.
export const compact22=Object.freeze({maxWidth:480,maxHeight:680,inset:6,
  header:40,caption:52,gap:5,pad:88,instrument:160,actions:46});
const n=compact22;
export const style22=`
body.lunar22> :not(#view,#shutter29,#pilot22,dialog,script,style){display:none!important}
body.lunar22::after,body.lunar22::before{display:none!important}
body.lunar22 #pilot22{visibility:visible!important}
#pilot22{--mint:#87efcd;--blue:#79d9ff;--amber:#ffc47c;--red:#ff9c8b;--ink:#f0f7fc;--dim:#aec7d9;
 --rule:#7da8bc56;--panel:linear-gradient(142deg,#102a3af5,#061725f2 75%);--gap:clamp(8px,1.35vw,22px);
 --t:max(var(--gap),env(safe-area-inset-top));--b:max(var(--gap),env(safe-area-inset-bottom));
 --l:max(var(--gap),env(safe-area-inset-left));--r:max(var(--gap),env(safe-area-inset-right));
 position:fixed;inset:0;z-index:110;color:var(--ink);font:500 14px/1.28 system-ui,"Ring CJK",sans-serif;
 font-variant-numeric:tabular-nums;overscroll-behavior:none;touch-action:none;
 user-select:none;cursor:crosshair;outline:0}
#pilot22,#pilot22 *{box-sizing:border-box}
#pilot22[hidden],#pilot22 [hidden]{display:none!important}
#pilot22 b,#pilot22 strong{font-weight:650}
#pilot22 .p22-box{background:var(--panel);border:1px solid var(--rule);border-radius:14px;box-shadow:0 6px 20px #04131f45}
#pilot22 button{display:flex;position:relative;justify-content:center;align-items:center;gap:7px;
 color:var(--ink);background:#143347;border:1px solid var(--rule);border-radius:8px;
 font:inherit;font-weight:630;min-width:0;min-height:40px;padding:8px 9px;text-align:center;
 cursor:pointer;touch-action:manipulation;overflow-wrap:anywhere}
#pilot22 button:enabled:hover{border-color:var(--mint);filter:brightness(1.18)}
#pilot22 :is(button,input):focus-visible{outline:2px solid #fff;outline-offset:2px}
#pilot22 button:disabled{color:#91aaba;background:#0f2432;border-color:#3450636b;cursor:default}
#pilot22 button.p22-on{background:#104447;color:var(--mint);border-color:#6dd9c1a3}
#pilot22 button.p22-main{background:var(--amber);color:#0e1c29;border-color:var(--amber)}
#pilot22 button.p22-confirm{color:var(--red);border-color:var(--red)}
#pilot22 kbd{font:600 12px/1.1 Consolas,monospace;padding:3px 5px;border:1px solid #bce6fe6b;border-radius:4px}
#pilot22 .p22-main kbd{border-color:#43281266}
#pilot22 .p22-top,#pilot22 .p22-floor{position:absolute;left:var(--l);right:var(--r);display:flex;
 justify-content:space-between;gap:var(--gap);pointer-events:none}
#pilot22 .p22-top{top:var(--t);align-items:flex-start}
#pilot22 .p22-floor{bottom:var(--b);align-items:flex-end}
#pilot22 .p22-top>* ,#pilot22 .p22-floor>*{pointer-events:auto}
#pilot22 .p22-tag,#pilot22 .p22-tools,#pilot22 .p22-line,#pilot22 .p22-terminal{display:flex;align-items:center;gap:9px}
#pilot22 .p22-tag{padding:10px 13px;color:var(--dim);font-size:13px;min-height:45px}
#pilot22 .p22-tag b{font-size:15px;color:var(--mint)}
#pilot22 .p22-tag time{border-left:1px solid var(--rule);padding-left:10px;font:600 15px Consolas,monospace;color:var(--ink)}
#pilot22 .p22-tools{flex-shrink:0}
#pilot22 .p22-tools button{min-height:45px;background:#0b2333f2;padding-inline:14px}
#pilot22 .p22-tools button:last-child{color:var(--mint)}
#pilot22 .p22-note,#pilot22 .p22-help{color:var(--amber);padding:8px 14px;border-radius:8px;background:#041624ed;text-align:center}
#pilot22 .p22-note{font-weight:610;max-width:620px;align-self:center}
#pilot22.p22-warn .p22-note{color:var(--red);box-shadow:inset 0 0 0 1px #fca48e85}
#pilot22 .p22-nav,#pilot22 .p22-energy{padding:13px 16px;min-width:0;width:clamp(238px,22.8vw,338px)}
#pilot22 .p22-line{justify-content:space-between}
#pilot22 .p22-title{font-size:15px;color:var(--amber)}
#pilot22 .p22-title strong{font-size:18px;white-space:nowrap}
#pilot22 .p22-plot{display:grid;grid-template-columns:min(43%,128px) 1fr;align-items:center;gap:10px;margin:4px 0}
#pilot22 .p22-plot canvas{display:block;position:static;width:100%;height:auto;aspect-ratio:1}
#pilot22 .p22-pos{display:grid;gap:3px;min-width:0}
#pilot22 .p22-pos small,#pilot22 .p22-samples span,#pilot22 .p22-lever span,#pilot22 .p22-att{font-size:12px;color:var(--dim)}
#pilot22 .p22-pos b{font-size:clamp(13px,1.05vw,16px);color:var(--amber);white-space:pre-wrap}
#pilot22 .p22-pos small:nth-child(3){margin-top:6px}
#pilot22 .p22-pos b:last-child{color:var(--blue)}
#pilot22 .p22-att{padding-top:8px;border-top:1px solid var(--rule);white-space:pre-wrap}
#pilot22 .p22-att b{color:var(--red)}
#pilot22 .p22-state,#pilot22 .p22-reserve{color:var(--dim);font-size:12px;margin-top:5px}
#pilot22 .p22-state b{color:var(--mint)}
#pilot22.p22-warn .p22-state b{color:var(--red)}
#pilot22 .p22-samples{display:grid;grid-template-columns:.93fr 1.07fr;gap:7px 10px}
#pilot22 .p22-samples div{display:grid;align-content:start;gap:1px}
#pilot22 .p22-samples strong{font-size:clamp(17px,1.47vw,24px);letter-spacing:-.3px;line-height:1.15;white-space:nowrap}
#pilot22 [data-value="vertical"]{color:var(--blue)}
#pilot22 [data-value="margin"]{color:var(--mint)}
#pilot22.p22-warn [data-value="margin"]{color:var(--red)}
#pilot22 .p22-lever{border-top:1px solid var(--rule);padding-top:7px;margin-top:10px}
#pilot22 .p22-lever b{font:650 16px Consolas,monospace}
#pilot22 .p22-rail{position:relative;height:25px;display:grid;align-items:center}
#pilot22 .p22-rail::before,#pilot22 .p22-rail::after{content:"";position:absolute;pointer-events:none}
#pilot22 .p22-rail::before{left:8px;right:8px;height:6px;border-radius:4px;
 background:linear-gradient(90deg,var(--mint) var(--power),#355568 var(--power))}
#pilot22 .p22-rail::after{left:var(--level);margin-left:5px;width:3px;height:16px;background:var(--amber)}
#pilot22 .p22-rail input{display:block;appearance:none;position:relative;z-index:1;margin:0;padding:0;
 background:transparent;border:none;width:100%;height:25px;cursor:ew-resize;touch-action:none}
#pilot22 .p22-rail input::-webkit-slider-thumb{appearance:none;background:#eefaff;height:16px;width:16px;
 border-radius:3px;border:2px solid #051923;box-shadow:0 0 0 1px #dcf2ff}
#pilot22 .p22-rail input::-moz-range-thumb{background:#eefaff;height:14px;width:14px;border-radius:3px;border:1px solid #051923}
#pilot22 .p22-rail input:disabled{opacity:.5;cursor:default}
#pilot22 .p22-refs{font-size:12px;gap:4px}
#pilot22 .p22-refs b{color:var(--amber);font:inherit}
#pilot22 .p22-center{display:grid;gap:8px;justify-items:center;flex:1;max-width:620px}
#pilot22 .p22-actions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;width:100%;padding:9px}
#pilot22 .p22-actions button{font-size:13px;min-height:39px;padding:6px 5px}
#pilot22 .p22-terminal{padding:9px;flex-wrap:wrap;justify-content:center}
#pilot22 .p22-help{font-size:12px;color:#e8f5ff;padding:6px 9px}
#pilot22 .p22-panel{position:absolute;inset:0;background:#020b1499;cursor:auto;
 display:flex;align-items:safe center;justify-content:center;padding:var(--t) var(--r) var(--b) var(--l);
 overflow:auto;overscroll-behavior:contain;touch-action:pan-y}
#pilot22 .p22-sheet{width:min(900px,100%);padding:clamp(14px,2vw,24px)}
#pilot22 .p22-sheet header,#pilot22 .p22-sheet footer{display:flex;align-items:center;justify-content:space-between;gap:12px}
#pilot22 .p22-sheet header button{min-height:48px;padding-inline:20px}
#pilot22 .p22-kicker{font-size:12px;text-transform:uppercase;font-weight:650;letter-spacing:1px;color:var(--mint)}
#pilot22 .p22-sheet h2{font-size:clamp(22px,2vw,30px);margin:3px 0}
#pilot22 .p22-reading{font-size:14px;color:var(--ink);margin:9px 0}
#pilot22 .p22-sheet .p22-note{max-width:none;text-align:left;margin-block:10px 14px}
#pilot22 .p22-grid{display:grid;grid-template-columns:repeat(20,minmax(0,1fr));gap:8px}
#pilot22 .p22-grid button{grid-column:span 5}
#pilot22 .p22-grid button:nth-child(n+13){grid-column:span 4}
#pilot22 .p22-grid button{display:grid;grid-template-columns:1fr auto;gap:5px 6px;text-align:left;
 padding:9px 13px;font-size:15px;min-height:65px;line-height:1.18;touch-action:pan-y}
#pilot22 .p22-grid kbd{grid-row:1;grid-column:2}
#pilot22 .p22-grid small{color:var(--dim);grid-column:1/-1;font:500 12px/1.22 system-ui,"Ring CJK",sans-serif}
#pilot22 .p22-advice{margin-block:14px;font-size:13px;line-height:1.48;color:var(--dim)}
#pilot22 .p22-advice p{margin:2px 0}
#pilot22 .p22-advice p:last-child{color:var(--amber)}
#pilot22 .p22-sheet footer{padding-top:12px;border-top:1px solid var(--rule);font-size:13px;color:var(--mint)}
#pilot22 .p22-sheet footer>span{flex:1;min-width:0}
#pilot22 .p22-sheet footer [data-fly22="test"]{border-color:#edba7899;color:var(--amber)}
#pilot22 .p22-touch{display:none}
#pilot22[data-touch] .p22-touch{position:absolute;left:var(--l);right:var(--r);bottom:var(--b);display:flex;
 align-items:flex-end;justify-content:space-between;pointer-events:none}
#pilot22 .p22-touch>*{pointer-events:auto;touch-action:none}
#pilot22 .p22-touch button{min-height:50px;min-width:76px;background:#153648ef}
#pilot22 .p22-pad{display:grid;place-items:center;width:112px;aspect-ratio:1;border-radius:50%;border:1px solid #acd7edaf;
 background:radial-gradient(#16364cbf 47%,#0a1c2bd9 48% 68%,#b5e4ff83 69%);touch-action:none}
#pilot22 .p22-pad i{pointer-events:none;display:block;width:43px;height:43px;border-radius:50%;background:#789bbebd;border:2px solid #e1f8ff}
#pilot22[data-touch] kbd{display:none}
#pilot22[data-touch].p22-flight .p22-floor{bottom:calc(var(--b) + 123px)}
#pilot22[data-touch] .p22-actions button{min-height:42px}
#pilot22 .p22-grid button.p22-main small{color:#433118}
@media(max-height:640px) and (min-width:681px){
 #pilot22 .p22-sheet{padding:11px 15px}
 #pilot22 .p22-sheet h2{font-size:19px;margin:0}
 #pilot22 .p22-sheet header button{min-height:39px}
 #pilot22 .p22-reading{margin-block:6px;font-size:13px}
 #pilot22 .p22-sheet .p22-note{margin:5px 0 8px;padding:6px 10px}
 #pilot22 .p22-grid{gap:5px}
 #pilot22 .p22-grid button{min-height:52px;font-size:14px;padding:6px 10px;gap:2px 4px}
 #pilot22 .p22-grid small{font-size:11px}
 #pilot22 .p22-advice{margin-block:8px;font-size:12px;line-height:1.28}
 #pilot22 .p22-sheet footer{padding-top:7px}
 #pilot22 .p22-sheet footer button{min-height:33px;padding:5px 10px}
}
@media(max-width:1120px){
 #pilot22 .p22-tag span,#pilot22 .p22-actions kbd{display:none}
 #pilot22 .p22-nav,#pilot22 .p22-energy{padding:10px 12px;width:225px}
 #pilot22 .p22-actions{padding:7px;gap:5px}
 #pilot22 .p22-actions button{font-size:12px}
 #pilot22 .p22-help{font-size:11px}
 #pilot22 .p22-plot{gap:6px}
 #pilot22 .p22-pos b{font-size:12px}
}
@media(max-width:870px){
 #pilot22{--gap:8px;font-size:13px}
 #pilot22 .p22-tools button{padding-inline:10px}
 #pilot22 .p22-tag time,#pilot22 .p22-tools kbd{display:none}
 #pilot22 .p22-center{max-width:40vw}
 #pilot22 .p22-actions{grid-template-columns:repeat(2,minmax(0,1fr))}
 #pilot22 .p22-help{display:none}
 #pilot22 .p22-actions button{min-height:32px}
 #pilot22 .p22-grid button{font-size:14px;padding:8px 10px}
 #pilot22 .p22-terminal{gap:4px}
 #pilot22 .p22-terminal button{min-height:34px;font-size:12px;padding:6px}
}
@media(max-width:680px){
 #pilot22 .p22-top{display:grid;grid-template-columns:auto 1fr;gap:6px}
 #pilot22 .p22-tools{grid-row:1;grid-column:2;justify-self:end}
 #pilot22 .p22-top .p22-note{grid-column:1/-1;font-size:12px;padding:6px 8px;max-width:none}
 #pilot22 .p22-floor{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
 #pilot22 .p22-nav,#pilot22 .p22-energy{width:auto;padding:8px;height:100%}
 #pilot22 .p22-center{grid-row:2;grid-column:1/-1;max-width:none}
 #pilot22 .p22-actions{grid-template-columns:repeat(4,minmax(0,1fr));padding:5px}
 #pilot22 .p22-title,#pilot22 .p22-title strong{font-size:12px}
 #pilot22 .p22-plot{display:flex;flex-direction:column;gap:1px;margin:1px 0}
 #pilot22 .p22-plot canvas{width:74px}
 #pilot22 .p22-pos{gap:1px;text-align:center}
 #pilot22 .p22-pos small{display:none}
 #pilot22 .p22-att{padding-top:4px;font-size:10px;flex-wrap:wrap;gap:2px}
 #pilot22 .p22-state,#pilot22 .p22-reserve{font-size:10px;gap:3px;margin-top:2px}
 #pilot22 .p22-samples{gap:6px}
 #pilot22 .p22-samples strong{font-size:13px}
 #pilot22 .p22-samples span,#pilot22 .p22-lever span,#pilot22 .p22-refs{font-size:10px}
 #pilot22 .p22-refs{flex-wrap:wrap;gap:0}
 #pilot22 .p22-lever{margin-top:6px;padding-top:6px}
 #pilot22 .p22-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
 #pilot22 .p22-grid button:nth-child(n){grid-column:span 1}
 #pilot22 .p22-grid kbd{display:none}
 #pilot22 .p22-sheet header button{padding-inline:9px}
 #pilot22 .p22-terminal{padding:5px}
}
@media(max-width:680px){
 #pilot22 .p22-sheet footer{flex-wrap:wrap}
 #pilot22 .p22-sheet footer>span{flex-basis:100%}
 #pilot22 .p22-sheet header{position:sticky;top:0;background:#0c2130;z-index:1;
   padding:6px 0;border-bottom:1px solid var(--rule)}
}
@media(max-height:550px) and (min-width:500px) and (orientation:landscape){
 #pilot22 .p22-top .p22-note{font-size:11px}
 #pilot22 .p22-help{display:none}
 #pilot22 .p22-plot canvas{width:78px}
 #pilot22 .p22-pad{width:86px}
 #pilot22 .p22-pad i{width:34px;height:34px}
 #pilot22[data-touch].p22-flight .p22-floor{bottom:var(--b);left:calc(var(--l) + 95px);right:calc(var(--r) + 95px)}
 #pilot22[data-touch].p22-flight .p22-center{display:none}
 #pilot22[data-touch].p22-flight .p22-nav,#pilot22[data-touch].p22-flight .p22-energy{max-width:42%}
 #pilot22[data-touch].p22-flight .p22-floor{display:flex;align-items:flex-end}
 #pilot22[data-touch].p22-flight .p22-plot{display:grid;grid-template-columns:39% 1fr}
 #pilot22[data-touch].p22-flight .p22-plot canvas{width:100%}
 #pilot22[data-touch].p22-flight .p22-pos b{font-size:11px}
}
@media(max-width:${n.maxWidth}px) and (max-height:${n.maxHeight}px) and (orientation:portrait){
 #pilot22{--gap:${n.inset}px}
 #pilot22 .p22-top{gap:${n.gap}px;grid-template-columns:minmax(0,1fr) auto}
 #pilot22 .p22-tag{padding:5px 8px;min-height:${n.header}px;min-width:0}
 #pilot22 .p22-tag b{font-size:12px}
 #pilot22 .p22-tools{gap:4px}
 #pilot22 .p22-tools button{font-size:12px;min-height:${n.header}px;padding-inline:8px}
 #pilot22 .p22-top .p22-note{font-size:11px;line-height:1.25;max-height:${n.caption}px;padding:5px 7px;overflow:auto}
 #pilot22 .p22-floor{gap:${n.gap}px}
 #pilot22 .p22-nav,#pilot22 .p22-energy{padding:6px;min-height:${n.instrument}px}
 #pilot22 .p22-plot canvas{width:58px}
 #pilot22 .p22-pos b{font-size:11px;white-space:normal}
 #pilot22 .p22-att,#pilot22 .p22-state{font-size:10px;padding-top:1px;margin-top:2px}
 #pilot22 .p22-samples{gap:4px}
 #pilot22 .p22-samples strong{font-size:12px;letter-spacing:-.25px}
 #pilot22 .p22-samples span{line-height:1.12}
 #pilot22 .p22-lever{padding-top:4px;margin-top:4px}
 #pilot22 .p22-lever b{font-size:12px}
 #pilot22 .p22-refs{line-height:1.15}
 #pilot22 .p22-refs b{font:inherit}
 #pilot22 .p22-terminal{gap:4px}
 #pilot22 .p22-terminal button{min-height:32px}
 #pilot22 .p22-actions{grid-template-columns:repeat(3,minmax(0,1fr));padding:3px;min-height:${n.actions}px}
 #pilot22 .p22-actions button{min-height:38px;font-size:12px}
 #pilot22 .p22-actions button:nth-child(n+4){display:none}
 #pilot22[data-touch].p22-flight .p22-floor{bottom:calc(var(--b) + ${n.pad+n.gap}px)}
 #pilot22 .p22-pad{width:${n.pad}px}
 #pilot22 .p22-pad i{width:33px;height:33px}
 #pilot22 .p22-sheet{padding:9px}
 #pilot22 .p22-sheet .p22-kicker{font-size:10px}
 #pilot22 .p22-sheet header{gap:5px}
 #pilot22 .p22-sheet header button{font-size:12px}
 #pilot22 .p22-sheet h2{font-size:18px}
 #pilot22 .p22-reading,#pilot22 .p22-sheet .p22-note{font-size:12px}
 #pilot22 .p22-grid button{font-size:13px;padding:6px 8px;min-height:56px}
}
`;

// Loaded with the EVA overlay only. Preserve the desktop flight layout on close.
export const moonStyle21=`
body.surface21> :not(#view,#shutter29,#moon21,dialog,style,script){display:none!important}
body.surface21::before,body.surface21::after{display:none!important}
body.surface21 #moon21{visibility:visible!important}
#moon21{--ink:#f2f8ff;--cool:#80efda;--warm:#ffc375;--dim:#b5cedd;--edge:#69889d80;
 --bg:linear-gradient(132deg,#112b3cf7,#081622f2 72%);--pad:clamp(12px,2vw,26px);
 --left:max(var(--pad),env(safe-area-inset-left));--top:max(var(--pad),env(safe-area-inset-top));
 --right:max(var(--pad),env(safe-area-inset-right));--base:max(var(--pad),env(safe-area-inset-bottom));
 position:fixed;inset:0;z-index:100;touch-action:none;overscroll-behavior:none;
 font:500 14px/1.35 system-ui,"Ring CJK",sans-serif;font-variant-numeric:tabular-nums;
 color:var(--ink);user-select:none;cursor:grab;outline:none}
#moon21,#moon21 *{box-sizing:border-box}
#moon21[hidden],#moon21 [hidden]{display:none!important}
#moon21 button{position:relative;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;
 border:1px solid var(--edge);border-radius:10px;min-height:45px;font:inherit;font-weight:650;
 padding:9px 13px;background:#163447;color:var(--ink);text-align:left;touch-action:manipulation}
#moon21 button:enabled:hover{border-color:var(--cool);filter:brightness(1.18)}
#moon21 button:focus-visible{outline:3px solid #fff;outline-offset:1px}
#moon21 button:disabled{background:#0d1f2c;color:#99adbc;cursor:default}
#moon21 button.m21-main{background:var(--warm);color:#132536;border-color:transparent}
#moon21 kbd{font:600 12px/1.22 Consolas,"Ring CJK",monospace;padding:2px 4px;border:1px solid #a6cbdc82;border-radius:4px}
#moon21 .m21-main kbd{border-color:#714d35a6}
#moon21 .m21-box{border:1px solid var(--edge);border-radius:14px;background:var(--bg);box-shadow:0 6px 26px #00101b40}
#moon21 .m21-field{position:absolute;top:var(--top);left:var(--left);right:var(--right);display:flex;
 justify-content:space-between;align-items:flex-start;gap:8px;pointer-events:none}
#moon21 .m21-field button{pointer-events:auto;background:#0a1d2af7;flex-shrink:0}
#moon21 .m21-read{padding:12px 16px;max-width:100%;min-width:0}
#moon21 .m21-line{display:flex;align-items:center;justify-content:space-between;gap:10px}
#moon21 .m21-tag{color:var(--cool);font-size:12px;text-transform:uppercase;font-weight:700;letter-spacing:1.1px}
#moon21 .m21-clock{font:700 21px/1 Consolas,monospace}
#moon21 .m21-met{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(50px,1fr);gap:15px;margin:10px 0 7px}
#moon21 .m21-met div{display:grid;gap:3px;position:relative;padding-bottom:7px}
#moon21 .m21-met span{color:var(--dim);font-size:11px;line-height:1}
#moon21 .m21-met strong{font-size:16px;font-weight:630}
#moon21 .m21-met div::after{content:"";position:absolute;inset:auto 0 0;height:3px;border-radius:2px;
 background:linear-gradient(90deg,var(--cool) var(--v),#334759 var(--v))}
#moon21 .m21-alert{--cool:#ffa493;color:var(--cool)}
#moon21 .m21-info{font-size:12px;color:var(--dim)}
#moon21 .m21-replay{margin-top:6px;color:var(--warm);font-weight:700}
#moon21 .m21-deck{position:absolute;bottom:var(--base);left:50%;transform:translateX(-50%);width:max-content;
 max-width:calc(100% - var(--left) - var(--right));display:grid;justify-items:center;gap:8px;pointer-events:none}
#moon21 .m21-nav{padding:11px 14px;display:flex;align-items:center;gap:16px;max-width:100%}
#moon21 .m21-arrow{position:relative;flex:none;width:47px;height:47px;border:1px solid var(--edge);
 border-radius:50%;background:repeating-conic-gradient(#b9e9ff66 0deg 1deg,transparent 2deg 45deg)}
#moon21 .m21-arrow::before{content:"";position:absolute;inset:4px;border-radius:50%;background:#0d2230}
#moon21 .m21-arrow i{position:absolute;inset:7px;background:var(--warm);clip-path:polygon(50% 0,86% 83%,50% 67%,14% 83%)}
#moon21 .m21-goal{display:flex;flex-direction:column}
#moon21 .m21-goal b{font-size:17px;font-weight:670}
#moon21 .m21-goal span{color:var(--warm)}
#moon21 .m21-home{padding-inline:16px;border-inline:1px solid var(--edge);color:var(--cool)}
#moon21 .m21-home span{color:var(--dim)}
#moon21 .m21-nav button{pointer-events:auto;max-width:220px;min-width:124px}
#moon21 .m21-status{max-width:100%;text-align:center;padding:7px 12px;background:#061521ed;
 color:var(--warm);font-size:14px;border-radius:7px}
#moon21 .m21-hint{font-size:12px;color:#e6f5ff;background:#04111dda;border-radius:6px;padding:5px 10px;text-align:center}
#moon21 .m21-panel{position:absolute;inset:0;background:#020b14a8;overflow:auto;
 overscroll-behavior:contain;cursor:auto;display:flex;align-items:safe center;justify-content:center;
 padding:var(--top) var(--right) var(--base) var(--left);touch-action:pan-y}
#moon21 .m21-sheet{width:min(860px,100%);padding:clamp(14px,2vw,24px)}
#moon21 .m21-sheet h2{margin:2px 0;font-size:clamp(19px,2vw,28px);letter-spacing:-.4px}
#moon21 .m21-sheet p{margin:10px 0;color:var(--dim)}
#moon21 .m21-sheet .m21-status{min-height:34px;text-align:left;margin-block:12px}
#moon21 .m21-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
#moon21 .m21-grid button{flex-direction:column;align-items:flex-start;gap:4px;padding:10px 12px;line-height:1.2;
 overflow-wrap:anywhere;min-height:62px;font-size:15px;touch-action:pan-y}
#moon21 .m21-grid button.m21-next{background:#133e44;border-color:#76e0ce;color:var(--cool)}
#moon21 .m21-grid button.m21-used{color:var(--cool)}
#moon21 .m21-grid small{display:block;font-size:12px;font-weight:500;color:var(--dim)}
#moon21 .m21-grid small:empty{display:none}
#moon21 .m21-sheet footer{padding-top:12px;margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;border-top:1px solid var(--edge)}
#moon21 .m21-touch{display:none}
#moon21[data-touch] .m21-touch{display:flex}
#moon21[data-touch] kbd{display:none}
#moon21[data-touch] .m21-hint{display:none}
#moon21 .m21-stick{position:absolute;bottom:var(--base);left:var(--left);width:122px;aspect-ratio:1;
 align-items:center;justify-content:center;touch-action:none;border-radius:50%;
 background:radial-gradient(#13273887 46%,#0f2233c9 47% 68%,#b7dfefc9 69% 70%,transparent 71%)}
#moon21 .m21-stick i{width:48px;height:48px;border-radius:50%;border:2px solid #e1f8ff;background:#65879fc9;pointer-events:none}
#moon21 .m21-reach{position:absolute;right:var(--right);bottom:var(--base);flex-wrap:wrap;justify-content:flex-end;gap:6px;max-width:164px}
#moon21 .m21-reach button{min-height:50px;background:#0e293bf2;touch-action:none;padding:8px 10px}
#moon21 .m21-reach button:active{background:#165664}
#moon21[data-touch] .m21-deck{bottom:calc(var(--base) + 136px)}
@media(min-width:970px){
 #moon21[data-touch] .m21-deck{max-width:calc(100vw - 400px);bottom:var(--base)}
}
@media(max-width:740px){
 #moon21{--pad:9px;font-size:13px}
 #moon21 .m21-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
 #moon21 .m21-grid button{padding:9px 10px;font-size:14px}
 #moon21 .m21-nav{padding:8px 10px;gap:10px}
 #moon21 .m21-home{padding-inline:8px}
 #moon21 .m21-goal b{font-size:14px}
 #moon21 .m21-nav button{min-width:0;padding:9px}
 #moon21 .m21-read{padding:9px 10px}
 #moon21 .m21-met{gap:6px;grid-auto-columns:minmax(38px,1fr)}
 #moon21 .m21-met strong{font-size:14px}
 #moon21 .m21-met span{font-size:10px;overflow-wrap:anywhere}
 #moon21 .m21-tag{font-size:10px}
 #moon21 .m21-clock{font-size:17px}
 #moon21 .m21-field button{padding:8px 10px}
}
@media(max-width:520px){
 #moon21 .m21-nav{display:grid;grid-template-columns:38px 1fr minmax(72px,34%);gap:4px 9px;width:calc(100vw - var(--left) - var(--right))}
 #moon21 .m21-arrow{width:38px;height:38px;grid-row:1/3}
 #moon21 .m21-nav button{grid-area:1/3/3/4;text-align:center;overflow-wrap:anywhere}
 #moon21 .m21-home{border:0;padding:0;grid-column:2;flex-direction:row;align-items:center;gap:6px;font-size:11px}
 #moon21 .m21-home b,#moon21 .m21-info{font-size:11px}
 #moon21 .m21-met{gap:4px;grid-auto-columns:minmax(0,1fr)}
 #moon21 .m21-sheet .m21-line{flex-wrap:wrap}
 #moon21 kbd{display:none}
}
@media(max-height:520px){
 #moon21 .m21-met{margin-block:6px 0}
 #moon21 .m21-info{display:none}
 #moon21 .m21-deck .m21-hint{display:none}
 #moon21 .m21-stick{width:100px}
 #moon21[data-touch] .m21-deck{bottom:var(--base);max-width:calc(100% - 306px);left:47%}
 #moon21[data-touch] .m21-arrow{display:none}
 #moon21[data-touch] .m21-nav{gap:5px;flex-wrap:wrap;justify-content:center}
 #moon21[data-touch] .m21-nav button{max-width:36%}
}
`;

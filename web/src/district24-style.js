// The stationary card can scroll on a small panel. During a walk the centre
// stays clear for the actual landscape, even on a portrait screen.
export const homeTheme24=`
body.district24:not(.pilot30)> :not(#view,#district24,#history31,dialog,script,style){display:none!important}
body.district24::after,body.district24::before{display:none!important}
#district24{--safe:max(18px,env(safe-area-inset-left));--foam:#9cead4;--honey:#ffd190;--line:#82bcd94a;
 --ink:#edf8fe;--dim:#bbd0df;--base:rgba(5,23,37,.92);position:fixed;inset:0;z-index:109;
 color:var(--ink);font:500 14px/1.35 system-ui,'Ring CJK',sans-serif;pointer-events:none;user-select:none}
#district24 *{box-sizing:border-box}
#district24[hidden],#district24 [hidden]{display:none!important}
#district24 button{color:var(--ink);background:#17384a;pointer-events:auto;
 cursor:pointer;border:1px solid var(--line);border-radius:8px;min-height:45px;
 padding:9px 14px;line-height:1.25;font-family:inherit;font-weight:620;font-size:14px;
 text-align:center;min-width:0;overflow-wrap:anywhere}
#district24 button:enabled:hover{color:var(--foam);border-color:var(--foam);background:#204854}
#district24 button:focus-visible{outline:2px solid var(--honey);outline-offset:2px}
#district24 button:disabled{opacity:.45;cursor:default}
#district24 button.chosen{background:#1d5558;border-color:#87d8c6bf}
#district24 .d24-id,#district24 .d24-actions,#district24 p{position:fixed;top:var(--safe)}
#district24 .d24-id,#district24 p{background:var(--base);border:1px solid var(--line);
 box-shadow:0 7px 26px #00172830;border-radius:10px}
#district24 .d24-id{left:var(--safe);padding:11px 19px 12px;border-left:4px solid var(--foam);max-width:53vw}
#district24 .d24-id strong{display:block;color:var(--foam);font-size:17px;font-weight:690;letter-spacing:.05px}
#district24 .d24-id span{display:block;margin-top:3px;font:600 13px/1.35 Consolas,'Ring CJK',monospace}
#district24 .d24-actions{right:var(--safe);display:flex;justify-content:flex-end;gap:6px;max-width:43vw;flex-wrap:wrap}
#district24 .d24-actions button{background:var(--base);border-color:#7198b789}
#district24 .d24-actions [data-home24="enter"]{color:#092637;background:#95ebd2}
#district24 .d24-actions [data-home24="use"],#district24 button[data-home24="resume"]{background:var(--honey);color:#0a1b27}
#district24 p{left:50%;top:auto;bottom:20px;transform:translateX(-50%);width:max-content;max-width:90vw;padding:8px 14px;
 font:600 13px/1.45 system-ui,'Ring CJK',sans-serif;margin:0;color:#e2eff8;text-align:center}
#district24 .d24-panel{position:fixed;inset:0;display:flex;justify-content:center;align-items:safe center;
 overflow:auto;overscroll-behavior:contain;touch-action:pan-y;padding:20px;background:#04101a70;pointer-events:auto}
#district24 article{width:min(755px,100%);background:linear-gradient(145deg,#123549f7,#081d2bf7 70%);
 border:1px solid #6d899b94;box-shadow:0 20px 54px #00112054;border-radius:19px;padding:24px}
#district24 header{display:flex;justify-content:space-between;gap:10px;align-items:center}
#district24 header small{color:var(--foam);font:700 13px/1.15 Consolas,monospace;letter-spacing:1.2px}
#district24 h2{margin:4px 0 0;font:700 27px/1.14 system-ui,'Ring CJK',sans-serif}
#district24 h3{margin:19px 0 12px;color:var(--honey);font-size:14px}
#district24 nav,#district24 main{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
#district24 nav{margin-top:24px;border-bottom:1px solid var(--line);padding-bottom:17px}
#district24 main{grid-template-columns:repeat(3,minmax(0,1fr))}
#district24 main button{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:5px;min-height:65px;text-align:left}
#district24 main small{font-size:12px;color:var(--dim);overflow:hidden;text-overflow:ellipsis;
 max-width:100%;white-space:nowrap}
#district24 footer{margin-top:20px;font-size:13px;color:var(--dim)}
#district24 .d24-touch{display:none}
@media(pointer:coarse){
 #district24 .d24-touch{display:flex;justify-content:space-between;position:fixed;bottom:13px;left:12px;right:12px}
 #district24 .d24-touch button{padding:3px;min-width:38px;min-height:41px;font-size:16px;background:#112b40d9;touch-action:none}
 #district24 .d24-keys{display:grid;grid-template-columns:repeat(3,1fr);gap:3px}
 #district24 .d24-keys button:first-child{grid-column:2}
 #district24 .d24-keys button:nth-child(2){grid-column:1}
 #district24 p{bottom:111px}
}
@media(max-width:740px),(max-height:575px){
 #district24{--safe:8px}
 #district24 .d24-id{padding:6px 8px;max-width:46vw}
 #district24 .d24-id strong{font-size:14px}
 #district24 .d24-id span{font-size:11px}
 #district24 .d24-actions{max-width:48vw;gap:4px}
 #district24 .d24-actions button{font-size:12px;min-height:36px;padding:6px 8px}
 #district24 .d24-panel{padding:9px}
 #district24 article{padding:14px}
 #district24 h2{font-size:20px}
 #district24 nav{margin-top:13px;padding-bottom:9px}
 #district24 h3{margin:9px 0}
 #district24 article button{font-size:13px;padding:7px;min-height:41px}
 #district24 main button{min-height:52px}
 #district24 main,#district24 nav{gap:5px}
 #district24 footer{margin-top:10px;font-size:12px}
}
@media(max-width:485px){
 #district24 main{grid-template-columns:repeat(2,minmax(0,1fr))}
 #district24 article nav button{font-size:12px}
 #district24 p{font-size:11px}
}
`;

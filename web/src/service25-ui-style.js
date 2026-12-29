// Mounted only during a service session.
export const serviceTheme25=`
body.service25> :not(#service25,#view,dialog,style,script){display:none!important}
body.service25::before,body.service25::after{display:none!important}
body.service25 #service25{visibility:visible!important}
#service25{--cyan:#91f0d8;--ice:#c1d9e8;--ink:#f2f7f9;--amber:#ffcf83;--warn:#ffac91;--edge:#557284a6;--bg:#091d2bf2;
 --space:clamp(11px,2.2vw,28px);--l:max(var(--space),env(safe-area-inset-left));--r:max(var(--space),env(safe-area-inset-right));
 --t:max(var(--space),env(safe-area-inset-top));--b:max(var(--space),env(safe-area-inset-bottom));
 position:fixed;inset:0;z-index:110;outline:none;color:var(--ink);cursor:grab;
 font:500 14px/1.4 "Segoe UI",system-ui,"Ring CJK",sans-serif;font-variant-numeric:tabular-nums;
 touch-action:none;overscroll-behavior:none;user-select:none;text-align:left}
#service25,#service25 *{box-sizing:border-box}
#service25[hidden],#service25 [hidden]{display:none!important}
#service25 :is(p,h2,h3,dl,dd,ol,li){margin:0}
#service25 :is(header,footer,nav,.s25-row){display:flex;align-items:center;justify-content:space-between;gap:10px}
#service25 button{display:flex;position:relative;align-items:center;justify-content:center;gap:5px;cursor:pointer;
 background:#18394c;color:var(--ink);font:inherit;font-weight:650;line-height:1.22;text-align:left;
 border:1px solid var(--edge);border-radius:8px;min-width:0;min-height:44px;padding:10px 13px;touch-action:manipulation}
#service25 button small{display:block;color:var(--ice);font-size:12px;font-weight:500}
#service25 button:disabled{background:#102637;color:#96afbb;cursor:default;border-color:#34526777}
#service25 button:disabled small{color:#8fa8b7}
#service25 button.s25-choice:enabled{background:#154845;color:var(--cyan);border-color:#6bd8c2}
#service25 button:is([data-service25=resume],[data-service25=start-blind]):enabled{
 background:var(--amber);color:#162332;border-color:transparent}
#service25 button[data-service25=start-blind]:enabled small{color:#4c4838}
#service25 button[data-service25=cancel]:enabled{border-color:#cd856a;color:#ffb599;background:#442e32}
#service25 button:enabled:hover{border-color:#eaf8ff;filter:brightness(1.13)}
#service25 button:focus-visible{outline:3px solid white;outline-offset:2px}
#service25 .s25-card{background:var(--bg);border:1px solid var(--edge);border-radius:14px;box-shadow:0 12px 48px #0004}
#service25 .s25-code,#service25 .s25-chip{color:var(--cyan);font:700 12px/1.25 Consolas,"Ring CJK",monospace;
 letter-spacing:1px;text-transform:uppercase}
#service25 .s25-chip{display:inline-flex;justify-content:center;align-items:center;flex:none;
 font-size:18px;height:53px;width:64px;background:#133b40;border:1px solid #68cbb4;border-radius:9px}
#service25 .s25-panel{position:absolute;inset:0;padding:var(--t) var(--r) var(--b) var(--l);background:#03101b85;
 display:flex;justify-content:center;align-items:safe center;cursor:auto;overflow:auto;overscroll-behavior:contain;touch-action:pan-y}
#service25 .s25-panel .s25-card{width:min(960px,100%);padding:clamp(14px,2.2vw,26px);
 background:linear-gradient(130deg,#17354af7,#091d2bfa 62%,#0a2030f7)}
#service25 .s25-panel button{touch-action:pan-y}
#service25 .s25-panel header{border-bottom:1px solid var(--edge);padding-bottom:16px;flex-wrap:wrap;gap:12px}
#service25 header h2{font-size:clamp(20px,2.2vw,27px);line-height:1.2;letter-spacing:-.45px}
#service25 header nav{gap:6px;flex-wrap:wrap}
#service25 .s25-start{padding:24px 0}
#service25 .s25-start h3{font-size:clamp(21px,2.3vw,29px);letter-spacing:-.45px}
#service25 .s25-start p{font-size:16px;line-height:1.45;color:var(--ice);margin-top:7px;max-width:75ch}
#service25 .s25-intro{display:grid;align-items:center;grid-template-columns:1fr 1fr;gap:30px;margin-top:24px}
#service25 .s25-intro ol{padding:0;list-style:none;display:grid;gap:16px}
#service25 .s25-intro li{display:grid;grid-template-columns:33px 1fr;gap:9px;align-items:start}
#service25 .s25-intro b{font:700 19px/1.15 Consolas,monospace;color:var(--amber)}
#service25 .s25-cases{display:grid;gap:8px;grid-template-columns:repeat(2,minmax(0,1fr))}
#service25 .s25-cases button{padding:14px 10px;text-align:center;flex-direction:column;font-size:16px;min-height:64px}
#service25 .s25-cases [data-service25=start-blind]{grid-column:1/-1;padding-block:14px}
#service25 .s25-records{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:15px 0;
 background:#051929aa;border-radius:10px;overflow:hidden}
#service25 .s25-records div{padding:12px 14px;border-right:1px solid #4b73855c}
#service25 .s25-records div:last-child{border:0}
#service25 .s25-records :is(dt,small){font-size:12px;color:var(--ice);display:block}
#service25 .s25-records dd{font-size:clamp(16px,1.75vw,21px);font-weight:650;margin:2px 0;overflow-wrap:anywhere}
#service25 [data-tone=good]{color:var(--cyan)}
#service25 [data-tone=warn]{color:var(--warn)}
#service25 [data-tone=watch]{color:var(--amber)}
#service25 [data-tone=muted]{color:#a6bfcc}
#service25 .s25-tools{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-block:14px}
#service25 .s25-tools button{align-items:flex-start;flex-direction:column;padding:11px 14px;min-height:60px;
 overflow-wrap:anywhere;font-size:15px}
#service25 .s25-banner{padding:10px 12px;background:#081a28c9;border-left:3px solid var(--amber);
 border-radius:0 6px 6px 0;color:var(--amber);font-size:15px;font-weight:600}
#service25 .s25-liveLine{color:var(--ice);font-size:13px;margin-block:10px;flex-wrap:wrap}
#service25 .s25-liveLine b{color:var(--cyan)}
#service25 .s25-panel footer{border-top:1px solid var(--edge);margin-top:15px;padding-top:13px;align-items:center}
#service25 .s25-panel footer>div{display:grid;gap:4px;font-size:13px;color:var(--ice)}
#service25 .s25-panel footer small{font-size:12px}
#service25 [data-service25=exit]{flex:none}
#service25 .s25-hud{position:absolute;inset:var(--t) var(--r) var(--b) var(--l);pointer-events:none}
#service25 .s25-hud button{background:var(--bg);pointer-events:auto}
#service25 .s25-hud header{align-items:flex-start}
#service25 .s25-identity{padding:12px 16px;display:grid;gap:4px;min-width:238px}
#service25 .s25-identity b{font-size:17px}
#service25 .s25-identity span{font-size:12px;color:var(--ice)}
#service25 .s25-hud nav{display:flex;gap:6px}
#service25 .s25-scan{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:68px;height:68px;
 filter:drop-shadow(0 0 1px #061621) drop-shadow(0 0 3px #061621);color:var(--amber)}
#service25 .s25-scan.s25-ready{color:var(--cyan)}
#service25 .s25-scan::before,#service25 .s25-scan::after{content:"";position:absolute;inset:0;
 background:linear-gradient(to right,currentColor 0 27%,transparent 27% 73%,currentColor 73%) center/100% 2px no-repeat}
#service25 .s25-scan::after{transform:rotate(90deg)}
#service25 .s25-hud .s25-bottom{position:absolute;bottom:0;left:50%;transform:translateX(-50%);
 display:grid;justify-items:center;gap:7px;width:max-content;max-width:100%}
#service25 .s25-aim{max-width:100%;text-align:center;padding:11px 16px}
#service25 .s25-aim strong{color:var(--amber);display:block;font-size:15px}
#service25 .s25-aim .s25-read{font:600 13px/1.4 Consolas,"Ring CJK",monospace;margin-top:6px;color:var(--ice)}
#service25 .s25-bar{height:6px;background:#395e71;border-radius:4px;margin-top:9px;overflow:hidden}
#service25 .s25-bar i{display:block;height:100%;background:var(--cyan)}
#service25 .s25-hud .s25-help{color:var(--ice);font-size:12px;padding:5px 10px;border-radius:6px;background:#061624eb;text-align:center}
#service25 .s25-stick,#service25 .s25-lift{display:none}
#service25[data-touch] .s25-help{display:none}
#service25[data-touch] .s25-stick,#service25[data-touch] .s25-lift{display:flex;pointer-events:auto;position:absolute;bottom:0;gap:5px;touch-action:none}
#service25[data-touch] .s25-stick{left:0;justify-content:center;align-items:center;width:112px;aspect-ratio:1;
 border-radius:50%;border:2px solid #9bcad9aa;background:#0b25389e}
#service25 .s25-stick i{width:46px;height:46px;border-radius:50%;border:1px solid #e7fff8;background:#7d9caebe}
#service25 .s25-lift{right:0;flex-direction:column}
#service25 .s25-lift button{touch-action:none;min-width:80px}
#service25[data-touch] .s25-bottom{max-width:calc(100% - 262px)}
@media(max-width:770px){
 #service25 .s25-panel header nav{justify-content:flex-start}
 #service25 .s25-panel header nav button{padding:9px 10px;font-size:13px}
 #service25 .s25-intro{grid-template-columns:1fr;gap:21px}
 #service25 .s25-tools,#service25 .s25-records{grid-template-columns:repeat(2,minmax(0,1fr))}
 #service25 .s25-tools button{padding:8px 11px;font-size:14px}
 #service25 .s25-liveLine{font-size:12px}
 #service25 .s25-identity{min-width:0;padding:8px 11px}
 #service25 .s25-identity b{font-size:14px}
 #service25 .s25-identity span{font-size:11px}
 #service25 .s25-hud button{padding:8px 9px;font-size:13px}
 #service25 .s25-hud header nav{flex-direction:column;align-items:stretch}
 #service25 .s25-bottom nav{flex-wrap:wrap;justify-content:center}
 #service25 .s25-aim strong{font-size:13px}
 #service25 .s25-aim .s25-read{font-size:12px}
}
@media(max-width:610px){
 #service25 .s25-panel footer{align-items:stretch;flex-direction:column}
 #service25 .s25-records div{padding:8px 10px}
 #service25 .s25-liveLine{display:grid;gap:6px}
 #service25 .s25-start{padding:16px 0}
 #service25 .s25-cases button{font-size:14px;min-height:53px}
 #service25[data-touch] .s25-bottom{bottom:123px;max-width:100%}
}
@media(max-height:540px){
 #service25 .s25-help{display:none}
 #service25 .s25-identity{padding:7px 11px}
 #service25 .s25-aim{padding:6px 9px}
 #service25 .s25-bottom nav button{min-height:39px}
 #service25 .s25-hud .s25-bottom{gap:5px}
}
`;

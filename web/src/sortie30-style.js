export const stylePilot30=`
body.pilot30 #hud :is(#controls-strip,#buttons,#quick07,#say,#help,#invite),
body.pilot30 #city-crash,body.pilot30 #city-alert,body.pilot30.stop30 #hud,
body.pilot30>#shutter29,body.pilot30 #communications25,body.pilot30 #equipment-tab,
body.pilot30 #warmer,body.pilot30 #street24,body.pilot30 #replay,body.pilot30 .rewind,
body.pilot30 #quit,body.pilot30 #replay-button{display:none!important}
#sortie30[hidden],#sortie30 [hidden]{display:none!important}
#sortie30{--gold:#ffd08a;--foam:#9beed7;--line:#7096aa65;color:#f1f9ff;
 position:fixed;inset:0;z-index:135;pointer-events:none;font:500 14px/1.33 system-ui,"Ring CJK",sans-serif;user-select:none}
#sortie30 *{box-sizing:border-box}
#sortie30 article{position:absolute;right:max(2.3vw,env(safe-area-inset-right));top:50%;transform:translateY(-50%);
 width:min(470px,96vw);max-height:94dvh;overflow-y:auto;scrollbar-width:thin;
 border:1px solid #79a2b58a;border-top:3px solid var(--gold);border-radius:14px;
 background:linear-gradient(135deg,#113046f7,#061623fa 75%);box-shadow:0 14px 64px #01081170;
 padding:19px 20px 13px;pointer-events:auto;touch-action:pan-y;overscroll-behavior:contain}
#sortie30 small{font-size:11px;line-height:1.25;letter-spacing:.04em;color:#aacadc;display:block}
#sortie30 header small{color:var(--foam);text-transform:uppercase;letter-spacing:.13em;font-weight:700}
#sortie30 h2{font-size:clamp(20px,3vw,29px);letter-spacing:-.025em;line-height:1.07;margin:6px 0 12px}
#sortie30 figure{margin:0 0 10px;display:grid;grid-template-columns:35% auto;align-items:center;gap:13px;border:1px solid var(--line);
 background:#041520;border-radius:7px;overflow:hidden}
#sortie30 canvas{width:100%;height:auto;max-height:77px;object-fit:contain}
#sortie30 figure figcaption{font:600 14px/1.4 Consolas,"Ring CJK",monospace;color:var(--gold);white-space:pre-line}
#sortie30 .strip30{display:grid;grid-template-columns:1.1fr 1fr .7fr;gap:8px}
#sortie30 .strip30 strong{font:600 17px/1.6 Consolas,"Ring CJK",monospace;white-space:nowrap}
#sortie30 p{color:#cce1ee;margin:6px 0 12px;font-size:13px}
#sortie30 .problem{color:#ffb780}
#sortie30 :is(.tools30,.board30,.primary30){display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:6px 0 11px}
#sortie30 .primary30{grid-template-columns:1fr 1fr}
#sortie30 button{min-height:38px;padding:6px 5px;border-radius:6px;cursor:pointer;
 font:640 12px/1.28 system-ui,"Ring CJK",sans-serif;color:#f2faff;pointer-events:auto;
 background:#163648;border:1px solid var(--line);text-align:center;overflow-wrap:anywhere;touch-action:manipulation}
#sortie30 .primary30 button{min-height:42px;font-size:14px}
#sortie30 .tools30{border-top:1px solid var(--line);padding-top:11px}
#sortie30 button.chosen{color:#bffae9;border-color:#6dcbb7;background:#174b4e}
#sortie30 button[data-pilot30="fly"],#sortie30 button[data-pilot30="confirm"]{color:#092131;background:var(--gold);border-color:var(--gold)}
#sortie30 button[data-pilot30="compare"]:enabled{background:var(--foam);color:#092635}
#sortie30 [data-pilot30="compare"] small,#sortie30 [data-pilot30="confirm"] small{color:inherit}
#sortie30 button[data-pilot30="discard"]{color:#ffc39e;border-color:#eea66a}
#sortie30 button:disabled{opacity:.42;cursor:default}
#sortie30 button:enabled:hover,#sortie30 button:focus-visible{outline:2px solid #ffe2b5;outline-offset:1px}
#sortie30 table{width:100%;border-collapse:collapse;margin:9px 0;font-size:13px}
#sortie30 td,#sortie30 th{padding:6px;text-align:right;border-bottom:1px solid var(--line)}
#sortie30 th:first-child{text-align:left;color:var(--foam)}
#sortie30 td{font:14px Consolas,"Ring CJK",monospace}
#sortie30 footer{font-size:12px;color:#aaccdd;margin-top:9px;border-top:1px solid var(--line);padding-top:10px}
#sortie30 .live30{position:absolute;top:max(12px,env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right));
 display:flex;align-items:center;gap:9px;max-width:min(54vw,480px);padding:4px 4px 4px 12px;
 background:#051a29e8;border:1px solid var(--line);border-radius:9px;pointer-events:auto;color:var(--gold)}
#sortie30 .live30 span{font:600 13px/1.4 Consolas,"Ring CJK",monospace}
#sortie30 .live30 i{height:7px;flex:0 0 7px;border-radius:100%;background:currentColor}
#sortie30 .live30.caught{color:var(--foam)}
#sortie30 .live30.warning{color:#ff9f85}
#sortie30 .live30 button{min-width:86px;min-height:32px}
@media(max-height:715px),(max-width:640px){
 #sortie30 article{padding:13px}
 #sortie30 .strip30 strong{font-size:14px}
 #sortie30 figure canvas{max-height:48px}
 #sortie30 button{font-size:11px}
 #sortie30 .live30{gap:4px;padding-left:6px;max-width:45vw}
 #sortie30 .live30 span{font-size:10px}
 #sortie30 .live30 button{font-size:11px;min-width:52px;max-width:76px}
}
`;

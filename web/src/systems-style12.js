// Shared instrument palette. All rules scoped to the two new panels.
export const style12=`
#sys12,#sys12-dialog{
 --c:#88f1d4;--muted:#afc4d8;--line:#344b61;--amber:#ffcc7d;
 font:14px/1.4 system-ui,sans-serif;text-align:left;color:#f2f7fc;
 background:#091524f7;border:1px solid #486077;border-radius:14px;box-shadow:0 20px 65px #0006;
 pointer-events:auto;font-variant-numeric:tabular-nums;color-scheme:dark;scrollbar-width:thin;
 box-sizing:border-box;overscroll-behavior:contain;
}
:is(#sys12,#sys12-dialog) *{box-sizing:border-box}
:is(#sys12,#sys12-dialog) button,#controls-strip #equipment-tab{
 font:600 13px/1.2 system-ui,sans-serif;letter-spacing:0;background:#172b40;
 border:1px solid #435b72;color:#ecf6ff;padding:9px 8px;border-radius:6px;cursor:pointer;pointer-events:auto;
}
#sys12 [hidden],#sys12[hidden],#sys12-dialog [hidden],#controls-strip #equipment-tab[hidden]{display:none!important}
#controls-strip #equipment-tab{color:#8ceddb;background:#0c1d30e8;padding:9px 13px;max-width:220px;min-height:35px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:is(#sys12,#sys12-dialog) header{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;}
:is(#sys12,#sys12-dialog) header button{font-size:24px;line-height:1;padding:4px 10px;color:var(--muted);border-color:#344b61;background:transparent}
:is(#sys12,#sys12-dialog) small{color:var(--c);font:600 11px/1.3 Consolas,monospace;letter-spacing:.11em;text-transform:uppercase}
:is(#sys12,#sys12-dialog) h2{margin:4px 0 0;font-weight:640;letter-spacing:-.025em;line-height:1.18}
:is(#sys12,#sys12-dialog) button:is(:hover,:focus-visible):enabled,#controls-strip #equipment-tab:hover{background:#25465f;border-color:#79b2d5}
:is(#sys12,#sys12-dialog) button:focus-visible{outline:2px solid var(--amber);outline-offset:2px}
:is(#sys12,#sys12-dialog) button:active:enabled{transform:translateY(1px)}
#sys12 button:disabled{opacity:.48;cursor:default}
#sys12-dialog{position:fixed;inset:0;width:min(884px,95vw);margin:auto;padding:clamp(16px,3vw,32px);max-height:94dvh;overflow:auto}
#sys12-dialog::backdrop{background:#030b15bb;backdrop-filter:blur(7px)}
#sys12-dialog h2{font-size:clamp(25px,3vw,36px)}
#sys12-dialog p{color:#b8cada;margin:12px 0 20px;font-size:15px}
#sys12-dialog .flights{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
#sys12-dialog .flights button{text-align:left;padding:14px 17px;display:block;min-width:0;border-radius:9px;background:linear-gradient(125deg,#182c42,#112032);border-color:#334a60}
#sys12-dialog .flights button:hover{border-color:#91d4ff;background:#203f56}
#sys12-dialog .flights button:first-child{background:linear-gradient(115deg,#143f46,#132f41);border-color:#4e9e99}
#sys12-dialog .flights button:first-child:hover{background:#1d5359}
#sys12-dialog .flights button:nth-child(2) small,#sys12-dialog .flights button:nth-child(3) small,#sys12-dialog .flights button:last-child small{color:var(--amber)}
#sys12-dialog strong{font-size:18px;font-weight:640;display:block;margin:5px 0 6px}
#sys12-dialog strong i{float:right;font-style:normal;color:#9dbed9}
#sys12-dialog .flights span{color:#c3d4e5;font-weight:400;font-size:13px;line-height:1.42}
#sys12-dialog footer{display:flex;margin-top:18px;justify-content:space-between;align-items:center;gap:12px;color:var(--muted);font-size:13px}
#sys12{position:fixed;z-index:71;right:max(12px,var(--edge-r));top:calc(var(--edge-t) + 55px);
 max-height:calc(98dvh - var(--edge-t) - 62px);width:min(336px,93vw);padding:16px;overflow:auto}
#sys12 h2{font-size:19px;min-height:23px}#sys12[data-alert=yes] h2{color:var(--amber)}
#sys12 nav,#sys12 footer,#sys12 .switches{display:grid;gap:6px;grid-template-columns:repeat(3,minmax(0,1fr))}
#sys12 .switches{grid-template-columns:repeat(2,minmax(0,1fr));margin-top:12px}
#sys12 nav{padding:4px;border-radius:8px;background:#050f1b;margin:14px 0 16px}
#sys12 nav button,#sys12 footer button{background:transparent;border-color:transparent;color:var(--muted);padding:8px 4px}
#sys12 nav button[aria-pressed=true]{background:#284661;color:#fff;border-color:#527a9c}
#sys12 .sources,#sys12 .pairs,#sys12 .bus{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#sys12 .sources>div,#sys12 .leg{background:#112438;border:1px solid #345267;padding:10px 11px;border-radius:8px}
#sys12 .sources strong{font-size:20px;letter-spacing:-.04em;font-weight:600;display:block;margin:3px 0}
#sys12 .meter{height:4px;width:100%;margin:7px 0 6px;border-radius:4px;background:#344357}
#sys12 .meter i{display:block;height:100%;border-radius:4px;background:var(--c)}
#sys12 p{font:12px/1.4 Consolas,monospace;color:#c5d8e9;margin:0}
#sys12 .net{display:flex;align-items:center;justify-content:space-between;width:56%;margin:auto;height:33px;background:linear-gradient(transparent 48%,#7298b2 48%,#7298b2 52%,transparent 52%)}
#sys12 .net i{height:100%;width:2px;background:#7298b2}
#sys12 .net span{padding:2px 7px;background:#132939;border:1px solid #567482;border-radius:3px;color:#a6d8df;font:600 11px Consolas,monospace}
#sys12 .bus span{background:#16413f;color:#a8f6de;border-radius:4px;padding:6px 2px;text-align:center;font:600 12px Consolas,monospace}
#sys12 .pairs{margin:14px 0;gap:7px 13px}
#sys12 label{display:flex;align-items:center;justify-content:space-between;color:#b1c6da;font-size:12px}
#sys12 label span{font-weight:620;color:#f5f9fd}
#sys12 .leg{margin-top:8px;padding:9px 12px}
#sys12 .leg label{font-size:14px}
#sys12 .leg span{color:var(--c)}
#sys12 [data-dead="1"] strong,#sys12 [data-bad="1"] span,#sys12 .hot,#sys12 [data-e=bypass],#sys12 details [data-e^=short]{color:var(--amber)}
#sys12 [data-dead="1"] i,#sys12 [data-bad="1"] i{background:var(--amber)}
#sys12 .hint{font-size:12px;color:#c6d7e6;border-left:2px solid #71bfc3;padding-left:10px;margin:13px 0;line-height:1.47}
#sys12 details{border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:10px 0}
#sys12 summary{cursor:pointer;color:#c4d5e4;font-weight:600;font-size:13px}
#sys12 details p{font:12px/1.4 system-ui;margin-top:9px}
#sys12 footer{margin-top:8px}#sys12 footer button:last-child{color:var(--c)}
#sys12 .zones{display:grid;grid-template-columns:1.28fr 1fr 1fr .8fr;align-items:center;text-align:right;row-gap:0}
#sys12 .zones span,#sys12 .zones label{font:13px/1.3 Consolas,monospace;padding:7px 0;border-bottom:1px solid #22354b}
#sys12 .zones small{color:var(--muted);padding-bottom:5px}#sys12 .zones small:first-child{text-align:left}
#sys12 .summary{display:flex;justify-content:space-between;color:#a0c4d5;letter-spacing:.02em;margin:11px 0;font:600 13px Consolas,monospace}
body.controls-open #sys12,body:has(#help.shown) #sys12,body:has(dialog[open]) #sys12,body.impact #sys12{display:none}
@media(max-width:800px){#controls-strip #equipment-tab{max-width:94px;padding:8px;font-size:12px}#sys12{width:min(312px,94vw)}}
@media(pointer:coarse){#controls-strip #equipment-tab{position:fixed;right:14px;top:calc(var(--edge-t) + 110px);min-height:42px}#sys12{top:calc(var(--edge-t) + 8px);max-height:95dvh}}
@media(max-width:580px){#sys12-dialog .flights{grid-template-columns:1fr}#sys12-dialog .flights button{padding:12px 14px}}
@media(max-height:720px){#sys12{padding:11px;max-height:calc(100dvh - 67px)}#sys12 nav{margin:8px 0}#sys12-dialog .flights button{padding:10px 13px}#sys12-dialog p{margin:8px 0 12px}}
`;

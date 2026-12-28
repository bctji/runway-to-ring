// Standalone v1 recorder export. All interaction stays in the new document.
// The portable HTML and the allow-scripts sandbox receive exactly the same bytes.
// MIT.
import { boxLayout08 } from './box-view08-layout.js';
import { boxPlots08 } from './box-view08-plots.js';
import { boxReader08 } from './box-view08-reader.js';
import { boxSystems12 } from './box-view12-systems.js';
import { hasSystems12,systemsHeader12 } from './recorder12-systems.js';
import { recorder20,report20,recorderProjection20 } from './i18n/recorder20.js';

const literal = value => JSON.stringify(value).replace(/[<>&\u2028\u2029]/g,
  c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const str = value => typeof value === 'string' ? value : '';
const names = value => Array.isArray(value) ? value.map(str) : [];

export function reviewHTML(clip,language='en') {
  const {version,hz,fields,rows} = clip || {};
  if (version !== 1 || !(hz > 0) || !Number.isFinite(hz) ||
      !Array.isArray(fields) || !fields.every(k=>typeof k==='string') ||
      !fields.includes('tick') || new Set(fields).size!==fields.length ||
      !Array.isArray(rows) || !rows.length) throw Error('A nonempty version 1 flight recording is required.');
  const tick = fields.indexOf('tick');
  let previous = -Infinity;
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== fields.length || !Number.isSafeInteger(row[tick]) ||
        row[tick]<=previous || !row.every(v=>v===null || Number.isFinite(v))) {
      throw Error('Expected one numeric observation per increasing tick.');
    }
    previous = row[tick];
  }
  // Only the public recording crosses the document boundary. Ignore storage
  // keys, transient UI state and any additional properties outside the schema.
  const events = Array.isArray(clip.events) ? clip.events
    .filter(e=>e && Number.isSafeInteger(e.tick))
    .map(e=>({tick:e.tick,type:str(e.type),detail:str(e.detail)})) : [];
  const systems=hasSystems12(clip)?systemsHeader12(clip.systems.trimmedThrough):undefined;
  // A hull recorder may have stopped before the pilot landed. These are
  // discrete seat events only, never extra samples added to the hull trace.
  const cell=clip.escape13;
  const rescue=cell?.version===1&&Array.isArray(cell.events)?cell.events.slice(0,32)
    .filter(e=>e&&Number.isSafeInteger(e.tick)).map(e=>({
     tick:e.tick,type:str(e.type).slice(0,40),detail:str(e.detail).slice(0,170),
     height:Number.isFinite(e.height)?e.height:null,vertical:Number.isFinite(e.vertical)?e.vertical:null
    })):undefined;
  const data = literal({version,hz,fields,rows,events,systems,rescue,title:str(clip.title),cause:str(clip.cause),
    created:str(clip.created),owners:names(clip.owners),phases:names(clip.phases),frames:names(clip.frames)});
  const close = '</'+'script>';
  // Only the bundled font is carried across. A legacy file or a Node
  // export can use the device fallback without a document or font service.
  const lang=['es','zh-Hans'].includes(language)?language:'en';
  const css=globalThis.document?.getElementById?.('ring-cjk-font')?.textContent||'';
  // The OFL notice contains attribution URLs. Carry the comment and data
  // bytes, and generate the single permitted rule without copying other CSS.
  const license=css.match(/^\s*\/\*[\s\S]*?\*\//)?.[0];
  const woff=css.match(/url\(data:font\/woff2;base64,([A-Za-z0-9+/]+=*)\)/)?.[1];
  const font=license&&woff&&!/<\/style/i.test(license)?license+'\n'+
    '@font-face{font-family:"Ring CJK";font-style:normal;font-weight:400;font-display:swap;src:url(data:font/woff2;base64,'+woff+') format("woff2")}':'';
  const layout=boxLayout08.replace('<html lang="en">','<html lang="'+lang+'">')
    .replace('</style>',()=>font+'\n</style>');
  const languageCode='const catalog20='+literal([...recorder20,...report20])+
    ',project20=('+recorderProjection20.toString()+');\n';
  return layout + '<script type="application/json" id="recording">' + data + close +
    '<script>(()=>{"use strict";\n' + languageCode + boxPlots08 + '\n' + (systems?boxSystems12:'') + '\n' + boxReader08 + '\n})();' +
    close + '</body></html>';
}

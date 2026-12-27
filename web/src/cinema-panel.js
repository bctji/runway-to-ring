// Flight Film · screen controls. The native dialog keeps the flight's buttons,
// stick and canvas out of the tab and pointer order until the viewer closes. MIT.
import { ANGLES_OF_VIEW, SPEEDS } from './cinema.js';

const CSS = `
  body.filming :is(#hud,#city-crash,#city-alert,#tour-caption,#cruise-tools,#status:not(.failed)) { display:none !important; }
  body.filming:is(.impact,.clear)::before, body.filming.clear::after { display:none !important; }
  body.filming:is(.impact,.cruising) #view { filter:none; cursor:auto; }
  #buttons #btn-cinema { grid-column:1 / -1; }
  body.walking #buttons #btn-cinema { display:none; }
  #city-crash #cinema-crash { background:#193349; color:#99e7f1; border:1px solid #356070; }
  #cinema {
    --c-edge:clamp(12px,2.4vw,36px); --c-gold:#ffca7a;
    --c-pane:rgba(8,18,30,.92); --c-muted:#beccdd; --c-rule:#aac6df33;
    position:fixed; inset:0; margin:0; border:0; padding:0; background:transparent;
    color:#f7fbff; width:100%; height:100%; max-width:none; max-height:none;
    font:500 14px/1.3 var(--sans); user-select:none; overflow:hidden;
    box-shadow:inset 0 -90px 100px -75px #0009,inset 0 75px 85px -60px #0009;
  }
  #cinema::backdrop { background:transparent; }
  #cinema button {
    -webkit-tap-highlight-color:transparent; border:0; border-radius:6px; background:none;
    color:inherit; cursor:pointer; font:inherit; white-space:nowrap; display:inline-flex;
    align-items:center; justify-content:center; gap:8px; min-height:36px; padding:0 12px;
  }
  #cinema button[hidden] { display:none; }
  #cinema button:hover { background:#b5dcff26; }
  #cinema button[aria-pressed=true] { color:var(--c-gold); background:#ffc57620; box-shadow:inset 0 0 0 1px #ffc57644; }
  #cinema :is(input,button):focus-visible { outline:2px solid #89d9ff; outline-offset:2px; }
  #cinema svg { width:19px; height:19px; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; }
  #cinema header {
    position:absolute; inset:max(var(--c-edge),env(safe-area-inset-top)) max(var(--c-edge),env(safe-area-inset-right)) auto max(var(--c-edge),env(safe-area-inset-left));
    display:flex; align-items:center; justify-content:space-between; gap:8px;
  }
  #cinema .film-name, #cinema #cinema-exit {
    display:flex; align-items:center; gap:14px; background:var(--c-pane); min-height:40px; padding:0 14px;
    border:1px solid var(--c-rule); border-radius:9px; box-shadow:0 3px 14px #0002;
  }
  #cinema .film-name { color:var(--c-muted); font-size:13px; }
  #cinema .film-name b { display:flex; align-items:center; gap:7px; font:600 12px var(--mono); color:var(--c-gold); letter-spacing:.08em; }
  #cinema #cinema-exit:hover { background:#23374a; }
  #cinema kbd { font:500 11px var(--mono); color:var(--c-muted); padding:2px 4px; border:1px solid #abc9e866; border-radius:4px; }
  #cinema footer {
    position:absolute; width:min(730px,calc(100vw - 2 * var(--c-edge) - env(safe-area-inset-left) - env(safe-area-inset-right)));
    bottom:max(var(--c-edge),env(safe-area-inset-bottom)); left:50%; transform:translateX(-50%);
    padding:10px 14px; background:var(--c-pane); border:1px solid var(--c-rule); border-radius:12px;
    box-sizing:border-box; box-shadow:0 6px 28px #0004; backdrop-filter:blur(12px);
  }
  #cinema .line, #cinema .track, #cinema .controls, #cinema .group { display:flex; align-items:center; }
  #cinema .line { gap:8px; margin:0 3px; color:var(--c-muted); font-size:12px; }
  #cinema #cinema-lens { color:#a1e4fe; font-weight:600; }
  #cinema #cinema-stats { margin-left:auto; font:500 12px var(--mono); }
  #cinema .track { gap:11px; margin:3px; font:500 12px var(--mono); }
  #cinema .track span:last-child { color:var(--c-muted); }
  #cinema .bar { flex:1; position:relative; height:24px; display:flex; align-items:center; }
  #cinema .bar i { position:absolute; width:2px; height:14px; background:#abf4f3; pointer-events:none; }
  #cinema #cinema-seek { margin:0; padding:0; cursor:pointer; accent-color:var(--c-gold); width:100%; min-width:0; touch-action:none; }
  #cinema .controls { justify-content:space-between; gap:5px; }
  #cinema .group { gap:2px; }
  #cinema #cinema-play { background:var(--c-gold); color:#10202c; border-radius:50%; width:36px; padding:0; }
  #cinema #cinema-play:hover { background:#ffdc9c; }
  #cinema #cinema-rate { width:57px; font:600 13px var(--mono); }
  #cinema #cinema-arrival { color:#abf4f3; }
  #cinema.clean { box-shadow:none; }
  #cinema.clean :is(header,footer) { display:none; }
  @media (max-width:725px) {
    #cinema button { padding:0 8px; }
    #cinema .controls { flex-wrap:wrap; justify-content:center; }
    #cinema .group:first-child { margin-right:auto; }
    #cinema #cinema-arrival { font-size:12px; }
    #cinema footer { padding:8px 10px; }
  }
  @media (max-width:575px) {
    #cinema .group.angles { order:3; justify-content:space-between; flex-basis:100%; }
    #cinema .angles button { flex:1; font-size:13px; }
    #cinema .film-name span, #cinema kbd, #cinema #cinema-stats { display:none; }
    #cinema .film-name, #cinema #cinema-exit { padding:0 10px; }
    #cinema .line { justify-content:space-between; }
  }
  @media (max-width:365px), (max-height:410px) {
    #cinema { --c-edge:7px; }
    #cinema button { padding:0 5px; min-height:30px; }
    #cinema footer { padding:6px; }
    #cinema .line { display:none; }
    #cinema .track { margin:0 3px 3px; }
  }
`;

const icon = paths => '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths + '</svg>';
const play = icon('<path fill="currentColor" d="M7 4L20 12 7 20Z"/>');
const pause = icon('<path stroke-width="4" d="M8 5V19M16 5V19"/>');
const film = icon('<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M7 5v14M17 5v14M2 10h5M2 14h5M17 10h5M17 14h5"/>');
const clean = icon('<path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5"/>');
const clock = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0') + '.' + Math.floor(10 * seconds % 10);
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };

export class CinemaPanel {
  constructor(exit) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    const box = this.box = document.createElement('dialog');
    box.id = 'cinema';
    box.setAttribute('aria-label', 'Flight film. Escape returns to the flight.');
    box.innerHTML = `
      <header>
        <div class="film-name"><b>${film} FLIGHT FILM</b><span>Live flight paused</span></div>
        <button type="button" id="cinema-exit">Exit film <kbd>Esc</kbd></button>
      </header>
      <footer>
        <div class="line"><span id="cinema-lens"></span><span id="cinema-note"></span><span id="cinema-stats"></span></div>
        <div class="track"><span id="cinema-time"></span><div class="bar">
          <input type="range" min="0" max="1" step="any" value="0" id="cinema-seek" aria-label="Seek in flight film" />
          <i hidden></i></div><span id="cinema-total"></span></div>
        <div class="controls">
          <div class="group">
            <button type="button" id="cinema-back" title="Back 5 seconds · Left arrow">−5s</button>
            <button type="button" id="cinema-play" autofocus></button>
            <button type="button" id="cinema-ahead" title="Forward 5 seconds · Right arrow">+5s</button>
            <button type="button" id="cinema-rate" title="Change playback speed · comma or period"></button>
          </div>
          <div class="group angles" role="group" aria-label="Camera">
            ${ANGLES_OF_VIEW.map((label, i) => '<button type="button" data-angle="' + i + '" title="' + label + ' · ' + (i+1) + '">' + label + '</button>').join('')}
          </div>
          <button type="button" id="cinema-arrival" title="Play the approach again">Arrival</button>
          <button type="button" id="cinema-clean" aria-label="Hide controls. Tap to restore." title="Hide controls · ] or tap to restore">${clean}</button>
        </div>
      </footer>`;
    document.body.append(box);
    const get = name => box.querySelector('#cinema-' + name);
    for (const key of ['play', 'lens', 'note', 'stats', 'time', 'total', 'seek', 'rate', 'arrival']) this[key] = get(key);
    this.angles = [...box.querySelectorAll('[data-angle]')];
    this.tick = box.querySelector('.bar i');
    this.angles.forEach((el, i) => { el.onclick = () => { this.player.angle = i; }; });
    get('clean').onclick = () => box.classList.add('clean');
    get('exit').onclick = exit;
    get('back').onclick = () => this.player.seek(this.player.at - 5);
    get('ahead').onclick = () => this.player.seek(this.player.at + 5);
    this.play.onclick = () => this.player.toggle();
    this.rate.onclick = () => this.speed(1);
    this.arrival.onclick = () => {
      this.player.seek(this.player.film.touch - 12);
      this.player.paused = false;
    };
    this.seek.oninput = () => {
      this.player.paused = true;
      this.player.seek(this.seek.valueAsNumber);
    };
    box.oncancel = e => { e.preventDefault(); exit(); };
    box.onclick = e => {
      if (e.target === box) box.classList.toggle('clean');
      else if (e.detail && e.target.closest('button')) e.target.closest('button').blur();
    };
  }

  speed(by) {
    const i = SPEEDS.indexOf(this.player.rate);
    this.player.rate = SPEEDS[(i + by + SPEEDS.length) % SPEEDS.length];
  }

  open(player) {
    this.player = player;
    const { duration, touch } = player.film;
    this.seek.max = duration;
    put(this.total, clock(duration));
    this.arrival.hidden = this.tick.hidden = touch == null;
    if (touch != null) this.tick.style.left = (100 * touch / duration) + '%';
    this.box.classList.remove('clean');
    this.refresh('Director');
    this.box.showModal();
  }

  close() {
    this.player = null;
    this.box.close();
  }

  refresh(lens) {
    const p = this.player, f = p.film, { s, deck } = p.core;
    const onRing = deck && s.ringRange < 6600 && Math.abs(deck.c) < 500 && deck.height < 850;
    const height = onRing ? deck.height : s.alt;
    const speed = onRing ? Math.hypot(deck.along, deck.across, deck.vertical) : s.tas;
    const end = p.at >= f.duration;
    put(this.lens, lens);
    put(this.stats, Math.round(speed) + ' m/s  ·  ' + Math.round(height) + (onRing ? ' m above floor' : ' m altitude'));
    put(this.note, end ? (f.impact ? '·  Impact' : '·  End of film') : p.paused ? '·  Paused' :
      f.jumps ? '·  Time skips condensed' : f.touch != null && Math.abs(f.touch - p.at) < 1.2 ? '·  Arrival' : '');
    put(this.time, clock(p.at));
    put(this.rate, p.rate + '×');
    if (this.seek.valueAsNumber !== p.at) this.seek.value = p.at;
    const verb = end ? 'Play last 20 seconds again' : p.paused ? 'Play' : 'Pause';
    if (this.play.getAttribute('aria-label') !== verb) {
      this.play.title = verb + ' · Space';
      this.play.setAttribute('aria-label', verb);
      this.play.innerHTML = p.paused ? play : pause;
    }
    this.angles.forEach((el, i) => {
      const active = String(i === p.angle);
      if (el.getAttribute('aria-pressed') !== active) el.setAttribute('aria-pressed', active);
    });
  }
}

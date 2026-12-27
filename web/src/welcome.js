// The opening's choices, shared with the flight log and the result card. MIT.
import { GROUPS } from './front.js';

export const PANELS = { ...GROUPS, go: ['menu', ...GROUPS.go] };
export const MENU_KEY = 'Home';

// This state belongs to a single loaded page, not to a flight. Only activation of
// this button changes it. Hiding the entire HUD for a clean view leaves it intact.
export function bindFlightControls(button, body) {
  const label = button.querySelector('span');
  const set = (open) => {
    body.classList.toggle('controls-open', open);
    body.classList.toggle('alone', !open);   // the score may occupy the space beside the right wing
    button.setAttribute('aria-expanded', String(open));
    label.textContent = open ? 'Hide controls' : 'Flight controls';
  };
  set(false);
  button.addEventListener('click', (event) => {
    set(button.getAttribute('aria-expanded') !== 'true');
    if (event.detail) button.blur();   // keep Enter and Space available for flying after a mouse click
  });
}

// Leave the camera its slow move along the runway, then wait a moment short of brake release.
// Neither opening a help panel nor time spent considering a destination is a request to launch.
export function menuSpeed(titled, reading, secondsLeft) {
  if (reading) return 0;
  if (!titled) return Infinity;
  return secondsLeft > 2 ? 1 : 0;
}

// A phone without translation keys must never be sent to a job that has no Fly button.
// A result card already offers Again, so recommend another job there.
export function nextPlayable(jobs, done, touch, current) {
  const available = jobs.filter((job) => job !== current && (!touch || job.touch));
  return available.find((job) => !done[job.id]) || available.find((job) => done[job.id].mark < 3) || available[0];
}

// A direct link or a choice made before audio initialisation can leave the page waiting
// for a gesture. A saved mute, on the other hand, was a deliberate choice.
export function needsSoundGesture(state) {
  return state === 'waiting for a key or a tap' || state === 'suspended' || state === 'interrupted';
}

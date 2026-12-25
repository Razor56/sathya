const key = 'sathya.pause-motion';
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
const toggle = document.querySelector('#motion');
let paused = false;
try { paused = localStorage.getItem(key) === 'yes'; } catch {}

export function motionOff() {
  return paused || preference.matches;
}

function syncMotion() {
  const off = motionOff();
  root.classList.toggle('still', off);
  if (off) document.querySelectorAll('.confetti').forEach(burst => burst.remove());
  toggle.textContent = off ? '▶ Motion' : 'Ⅱ Motion';
  toggle.setAttribute('aria-label', off ? 'Resume animations' : 'Pause animations');
  toggle.disabled = preference.matches;
  if (preference.matches) toggle.setAttribute('aria-label','Animations paused by device settings');
}

toggle.onclick = () => {
  paused = !paused;
  try { localStorage.setItem(key, paused ? 'yes' : 'no'); } catch {}
  syncMotion();
};
preference.addEventListener('change', syncMotion);
syncMotion();

export function setSky(round) {
  root.dataset.sky = round >= 5 ? 'dusk' : round >= 2 ? 'afternoon' : 'morning';
}

import { QUESTION, CHAPTERS, PICTURES, FINAL } from './content.js';
import { bloom } from './flowers.js';

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));
const seen = new Set();
let museum = null, near = -1, current = -1, walking = false, treeSeen = false;

$('question').textContent = QUESTION;

/* ---------- the "No" button that can never be pressed ---------- */
const no = $('no'), teases = ['Nope, that one is closed today', 'Bubuu bear moved it', 'Out of order, try the other one', 'Still not an option hehe', 'The red one works really well'];
let dodges = 0, dodgeAt = 0;
function dodge(e) {
  e?.preventDefault(); e?.stopPropagation();
  const now = performance.now(); if (now - dodgeAt < 160) return; dodgeAt = now;
  const r = no.getBoundingClientRect(), yes = $('yes').getBoundingClientRect();
  if (!no.classList.contains('loose')) {
    $('invite').append(no); // the ticket's shadow would trap a fixed button
    no.style.left = r.left + 'px'; no.style.top = r.top + 'px'; no.classList.add('loose'); no.offsetWidth;
  }
  const px = e?.clientX ?? r.left, py = e?.clientY ?? r.top; let x, y, tries = 0;
  do { x = 14 + Math.random() * (innerWidth - r.width - 28); y = 14 + Math.random() * (innerHeight - r.height - 28); }
  while (++tries < 60 && (Math.hypot(x + r.width / 2 - px, y + r.height / 2 - py) < Math.min(210, innerWidth * .4) || (x < yes.right + 24 && x + r.width > yes.left - 24 && y < yes.bottom + 24 && y + r.height > yes.top - 24)));
  no.style.left = x + 'px'; no.style.top = y + 'px';
  $('tease').textContent = teases[dodges % teases.length]; dodges++;
  $('yes').style.setProperty('--grow', Math.min(1.22, 1 + dodges * .045));
}
for (const t of ['pointerenter', 'pointerdown', 'touchstart']) no.addEventListener(t, dodge, { passive: false });
no.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); });

/* ---------- music ---------- */
const song = $('song'); let volumeTimer;
const note = on => `<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>${on ? '' : '<path d="M3 3l18 18"/>'}</svg>`;
function musicUI() { const on = !song.paused; $('music').innerHTML = note(on); $('music').setAttribute('aria-pressed', on); $('music').setAttribute('aria-label', on ? 'Pause the song' : 'Play the song'); }
song.addEventListener('play', musicUI); song.addEventListener('pause', musicUI); musicUI();
$('music').onclick = () => song.paused ? song.play().catch(() => {}) : song.pause();
function startSong() {
  song.volume = .15; song.play().catch(() => musicUI()); // called straight from her tap, so phones allow it
  clearInterval(volumeTimer); volumeTimer = setInterval(() => { song.volume = Math.min(.85, song.volume + .03); if (song.volume >= .85) clearInterval(volumeTimer); }, 90);
}
let resume = false;
document.addEventListener('visibilitychange', () => { if (document.hidden) { resume = !song.paused; song.pause(); } else if (resume) song.play().catch(() => {}); });

/* ---------- walking around ---------- */
const nextUnseen = () => { for (let k = 1; k <= PICTURES.length; k++) { const i = (Math.max(current, -1) + k) % PICTURES.length; if (!seen.has(i)) return i; } return -1; };
function updateNext() {
  const b = $('next'), left = nextUnseen();
  b.classList.toggle('quiet', walking);
  b.textContent = walking ? 'Stop here' : near >= 0 && !seen.has(near) ? `Read No. ${near + 1}` : left < 0 ? 'Go to the Christmas tree' : seen.size ? 'Next picture' : 'Show me the first picture';
  $('count').textContent = `${seen.size} / ${PICTURES.length}`; $('count').setAttribute('aria-label', `${seen.size} of ${PICTURES.length} pictures opened`);
}
$('next').onclick = () => {
  hint(false);
  if (walking) return museum.stopWalk();
  if (near >= 0 && !seen.has(near)) return openPicture(near);
  goNext();
};
function goNext() { const i = nextUnseen(); i < 0 ? museum.goTree() : museum.goTo(i, false); }
let hintTimer; function hint(text, ms = 6500) { clearTimeout(hintTimer); if (!text) return $('hint').classList.remove('on'); $('hint').textContent = text; $('hint').classList.add('on'); hintTimer = setTimeout(() => $('hint').classList.remove('on'), ms); }

/* ---------- a picture up close ---------- */
let opener = null;
function show(src, plain) {
  $('viewer').classList.toggle('plain', !!plain); $('v-img').src = src; $('viewer').hidden = false; opener = document.activeElement; museum?.clearKeys(); museum?.pause(true); $('v-close').focus({ preventScroll: true });
  $('viewer').querySelector('article').scrollTop = 0;
}
function openPicture(i) {
  const p = PICTURES[i]; current = i; seen.add(i);
  $('v-no').textContent = `No. ${i + 1}`; $('v-title').textContent = p.title; $('v-text').textContent = p.text; $('v-img').alt = p.title;
  $('v-next').textContent = nextUnseen() < 0 ? 'Go to the Christmas tree' : 'Walk to the next one';
  $('viewer').setAttribute('aria-labelledby', 'v-title'); show(`photos/${i + 1}.jpg`); updateNext();
}
function openBauble(i) { $('v-title').textContent = 'A photo of us from the tree'; $('v-img').alt = 'A photo of us'; show(`photos/u${i + 1}.jpg`, true); }
function closeViewer() { if ($('viewer').hidden) return; $('viewer').hidden = true; museum?.pause(false); if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true }); if (!museum) flatNext(); }
$('v-close').onclick = closeViewer;
$('viewer').addEventListener('click', e => { if (e.target === $('viewer')) closeViewer(); });
$('v-next').onclick = () => { closeViewer(); if (museum) goNext(); };
addEventListener('keydown', e => {
  if ($('viewer').hidden) return;
  if (e.key === 'Escape') closeViewer();
  if (e.key === 'Tab') { const f = $('viewer').classList.contains('plain') ? [$('v-close')] : [$('v-next'), $('v-close')], k = f.indexOf(document.activeElement); e.preventDefault(); f[(k + 1) % f.length].focus(); }
});

/* ---------- thumb stick for phones ---------- */
{
  const s = $('stick'), k = s.firstElementChild; let id = null;
  const move = e => { if (e.pointerId !== id) return; const r = s.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } k.style.transform = `translate(${x * 34}px,${y * 34}px)`; museum.setStick(Math.abs(x) < .15 ? 0 : x, Math.abs(y) < .12 ? 0 : y); };
  const end = e => { if (e.pointerId !== id) return; id = null; k.style.transform = ''; museum.setStick(0, 0); };
  s.addEventListener('pointerdown', e => { id = e.pointerId; s.setPointerCapture(id); hint(false); move(e); }); s.addEventListener('pointermove', move); s.addEventListener('pointerup', end); s.addEventListener('pointercancel', end);
}

/* ---------- the ending ---------- */
async function finale(delay = 4300) {
  treeSeen = true; $('hud').style.opacity = 0; $('hud').inert = true; await wait(delay);
  $('hud').hidden = true; const box = $('wish'); box.textContent = ''; let t = 0;
  FINAL.forEach((line, n) => {
    const p = document.createElement('p');
    line.split(' ').forEach((w, i) => { const s = document.createElement('span'); s.className = 'w'; s.textContent = w; s.style.animationDelay = `${t}s`; t += calm ? 0 : .17; p.append(i ? ' ' : '', s); });
    t += calm ? 0 : .8; box.append(p);
  });
  $('finale').hidden = false; await wait(t * 1000 + 1800); if (museum) $('again').classList.add('on');
}
$('again').onclick = async () => {
  $('again').classList.remove('on');
  await bloom({ midway: () => { $('finale').hidden = true; seen.clear(); current = near = -1; museum.restart(); $('hud').hidden = false; $('hud').inert = false; $('hud').style.opacity = 1; updateNext(); } });
};

/* ---------- if a phone cannot draw 3D, show the pictures one by one ---------- */
let flat = -1; function flatNext() { if (++flat < PICTURES.length) openPicture(flat); else finale(400); }

const hooks = {
  onOpen: openPicture, onBauble: openBauble, onTree: () => finale(),
  onBear: () => hint('Bubuu bear is happy you came', 2600),
  onNear: i => { near = i; updateNext(); }, onWalk: w => { walking = w; updateNext(); },
  onChapter: c => { $('chapter').firstElementChild.textContent = ['Chapter One', 'Chapter Two', 'Chapter Three', 'And then'][c]; $('chapter').lastElementChild.textContent = CHAPTERS[c]; },
};
const loading = (async () => {
  await wait(1500); // let the invitation arrive smoothly first
  try { await Promise.race([Promise.all([document.fonts.load('600 40px Cormorant'), document.fonts.load('600 40px Caveat')]), wait(4000)]); } catch { }
  try { const { createMuseum } = await import('./museum.js'); museum = createMuseum($('view'), hooks); window.__museum = museum; await Promise.race([museum.ready, wait(25000)]); }
  catch (err) { console.error(err); museum = null; }
})();

let accepted = false;
$('yes').onclick = async () => {
  if (accepted) return; accepted = true; startSong(); no.style.pointerEvents = 'none';
  $('invite').classList.add('gone');
  await bloom({
    ready: loading, welcome: $('welcome'), midway: () => {
      $('invite').remove(); $('veil').style.opacity = 0;
      if (!museum) return; museum.start(); $('hud').hidden = false; updateNext();
    }
  });
  if (!museum) return flatNext();
  hint(touch ? 'Drag to look around. Tap the floor to walk there, or tap a picture to read it.' : 'Click the floor to walk, drag to look around, click a picture to read it. Arrow keys work too.', 9000);
};

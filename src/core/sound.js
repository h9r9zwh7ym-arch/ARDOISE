/* Les sons d'Ardoise (dossier `sons/`) : des notes de bois feutré, accordées entre elles, sur un murmure de craie ou de carte.
   Un son accompagne une saisie ou un moment de la partie, jamais la navigation. Ils ne coupent pas la musique du
   téléphone, et sont un plus : un son qui manque ne casse ni ne retarde rien. */

export const SOUNDS = ['touche', 'trait', 'barre', 'carte', 'depart', 'melange', 'eponge', 'juste', 'rate', 'couronne', 'victoire', 'verre', 'temps'];
/** Ce qui se choisit ou se règle du doigt fait « touche » ; le reste (écrans, menus) est muet. */
const PICKS = '.step-b, .tgl, .seg-i, .chip, .pack, .pick, .res, .mem, .kp-k, .kp-row, button.opt-row, [data-act="pr.tap"]';
const REST = 20e3;   // sans aucun son pendant ce temps, la sortie audio s'éteint : elle use la batterie
const able = typeof AudioContext === 'function' && typeof OfflineAudioContext === 'function';

let wanted = () => false, ctx = null, loading = null, idle = 0;
const bank = new Map();   // nom : { buffer, from }

/** Les sons viennent d'être remis : prêts à jouer dès que la promesse est tenue. */
export const soundReady = () => { wake(); return Promise.resolve(loading); };
/** Où commence vraiment le son, en secondes : un MP3 débute par un court silence, qui s'entendrait comme un retard. */
export function onset(data, rate) {
  let top = 0;
  for (const v of data) top = Math.max(top, Math.abs(v));
  const i = data.findIndex(v => Math.abs(v) > top * .02);
  return Math.max(0, i / rate - .002);
}
/** Les fichiers sont lus et décodés d'avance, sans attendre le premier toucher. */
function load() {
  if (!able || loading) return;
  const dec = new OfflineAudioContext(1, 1, 44100);
  loading = Promise.all(SOUNDS.filter(n => !bank.has(n)).map(async n => {
    try {
      const res = await fetch(`sons/${n}.mp3`);
      if (!res.ok) return;
      const buffer = await dec.decodeAudioData(await res.arrayBuffer());
      bank.set(n, { buffer, from: onset(buffer.getChannelData(0), buffer.sampleRate) });
    } catch (e) { loading = null; }   // on réessaiera au prochain toucher
  }));
}
/** Un navigateur n'ouvre le son que pendant un toucher ; après un appel ou une mise en veille, il faut le rouvrir. */
function wake() {
  if (!able || !wanted()) return;
  load();
  try {
    if (!ctx) {
      // iPhone : se mêle à la musique en cours, et se tait avec le bouton silencieux
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
      ctx = new AudioContext({ latencyHint: 'interactive' });
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    rest();
  } catch (e) { /* pas de son : tant pis */ }
}
function rest() {
  clearTimeout(idle);
  idle = setTimeout(() => { if (ctx) ctx.suspend().catch(() => {}); }, REST);
}

/** Joue un son. `rate` : plus aigu ou plus grave ; `volume` : de 0 à 1 ; `delay` : dans combien de ms. */
export function play(name, { rate = 1, volume = 1, delay = 0 } = {}) {
  const s = bank.get(name);
  if (!s || !ctx || !wanted() || document.visibilityState !== 'visible') return;
  const start = () => {
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = s.buffer;
    src.playbackRate.value = rate;
    gain.gain.value = volume;
    src.connect(gain).connect(ctx.destination);
    src.start(ctx.currentTime + delay / 1000, s.from);
    rest();
  };
  try {
    if (ctx.state === 'running') { start(); return; }
    const asked = performance.now();
    ctx.resume().then(() => { if (performance.now() - asked < 250) start(); }, () => {});   // trop tard, il tomberait à côté du geste
  } catch (e) { /* pas de son : tant pis */ }
}
/** Un son à sa place dans une scène (motion.js) ; si on la passe, il ne se joue pas. */
export function cue(take, ms, name, opts) {
  const id = setTimeout(() => play(name, opts), ms);
  take.clean(() => clearTimeout(id));
}

/** `on()` : les sons sont-ils voulus ? À installer avant les actions, qui peuvent retirer le bouton touché. */
export function installSound(root, on) {
  wanted = on;
  ['pointerup', 'click', 'keydown'].forEach(t => root.addEventListener(t, wake, { capture: true, passive: true }));
  root.addEventListener('visibilitychange', () => { if (ctx && document.visibilityState !== 'visible') { clearTimeout(idle); ctx.suspend().catch(() => {}); } });
  root.addEventListener('click', e => {
    const b = e.target.closest(PICKS);
    if (!b || b.disabled) return;
    const d = +b.dataset.d || 0;   // un compteur : + monte, − descend ; ailleurs, jamais deux fois tout à fait la même note
    play('touche', { rate: d ? 1 + .09 * Math.sign(d) : .97 + .06 * Math.random() });
  });
  if (on()) (window.requestIdleCallback || (f => setTimeout(f, 800)))(load);
}

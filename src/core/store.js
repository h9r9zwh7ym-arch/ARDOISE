/* Persistance d'Ardoise : un seul objet JSON dans localStorage.
   Aucun total n'est stocké : tout se recalcule à partir des manches. */

import { sameName, people } from './players.js';

export const KEY = 'ardoise.v1';
export const LEGACY_KEY = 'skullking.v3';   // ancienne app Skull King
export const LEGACY_DARK_KEY = 'sk.dark';

export function emptyDb() {
  return { schema: 1, players: [], games: [], championships: [], current: null, prefs: { theme: 'auto' }, legacyImported: false };
}

let seq = 0;
export function uid(prefix) {
  seq = (seq + 1) % 1e6;
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}${seq.toString(36)}`;
}

export function normName(s) {
  return String(s || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

/** Retrouve un joueur par son nom (sans tenir compte des majuscules ni des accents) ou le crée. */
export function playerByName(db, name, now = Date.now()) {
  const n = normName(name);
  const found = sameName(people(db), n) || sameName(db.players, n);
  if (found) { delete found.gone; return found; }   // supprimé puis rajouté : il retrouve ses parties
  const p = { id: uid('p'), name: n, createdAt: now };
  db.players.push(p);
  return p;
}

/** Reprend la partie de l'ancienne app (clé skullking.v3) dans le nouveau format. */
export function importLegacy(db, legacy, now = Date.now()) {
  if (!legacy || !Array.isArray(legacy.players) || !Array.isArray(legacy.rounds) || !legacy.rounds.length) return null;
  const players = legacy.players.map((n, i) => playerByName(db, normName(n) || `Joueur ${i + 1}`, now));
  const done = !!legacy.done;
  const game = {
    id: uid('g'),
    gameId: 'skull-king',
    status: done ? 'done' : 'playing',
    startedAt: legacy.started || now,
    endedAt: done ? now : null,
    playerIds: players.map(p => p.id),
    format: legacy.mode || 'classique',
    options: {
      scoring: legacy.scoring === 'rascal' ? 'rascal' : 'sk',
      cannonball: !!legacy.cannonball, wager: !!legacy.wager, loot: !!legacy.loot,
      kraken: !!legacy.kraken, whale: !!legacy.whale
    },
    rounds: legacy.rounds.map(R => ({ ...R, destroyed: R.destroyed || 0 })),
    cur: done ? legacy.rounds.length : Math.min(legacy.cur || 0, legacy.rounds.length),
    dealer: legacy.dealer || 0,
    step: 'bid'
  };
  db.games.push(game);
  if (!done) db.current = game.id;
  return game;
}

const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const isId = x => typeof x === 'string' && x.length > 0;

/** Remet d'aplomb des données lues (stockage, sauvegarde) : ce qui est inutilisable est écarté
    au lieu de faire planter l'app ; tout le reste est gardé tel quel. */
export function migrate(raw) {
  const src = isObj(raw) ? raw : {};
  const db = emptyDb();
  db.prefs = { ...(isObj(src.prefs) ? src.prefs : {}) };
  if (!['auto', 'light', 'dark'].includes(db.prefs.theme)) db.prefs.theme = 'auto';
  if ('customGames' in db.prefs) {
    db.prefs.customGames = Array.isArray(db.prefs.customGames)
      ? db.prefs.customGames.filter(t => isObj(t) && typeof t.name === 'string' && t.name.trim() && isObj(t.options)) : [];
  }
  const seenP = new Set();
  db.players = (Array.isArray(src.players) ? src.players : []).filter(p => {
    if (!isObj(p) || !isId(p.id) || typeof p.name !== 'string' || seenP.has(p.id)) return false;
    seenP.add(p.id); return true;
  });
  const seenG = new Set();
  db.games = (Array.isArray(src.games) ? src.games : []).filter(g => {
    if (!isObj(g) || !isId(g.id) || !isId(g.gameId) || seenG.has(g.id)) return false;
    if (!Array.isArray(g.playerIds) || !g.playerIds.length || !g.playerIds.every(isId) || !Array.isArray(g.rounds)) return false;
    seenG.add(g.id); return true;
  }).map(g => ({
    ...g,
    status: g.status === 'done' ? 'done' : 'playing',
    options: isObj(g.options) ? g.options : {},
    cur: Number.isInteger(g.cur) && g.cur >= 0 ? g.cur : g.rounds.length,
    startedAt: Number.isFinite(g.startedAt) ? g.startedAt : 0,
    dealer: Number.isInteger(g.dealer) && g.dealer >= 0 ? g.dealer : 0
  }));
  const cur = db.games.find(g => g.id === src.current);
  db.current = cur && cur.status === 'playing' ? cur.id : null;
  // championnats : un groupe de joueurs suivi sur une année (le classement se recalcule à partir des parties)
  const seenC = new Set();
  db.championships = (Array.isArray(src.championships) ? src.championships : []).filter(c => {
    if (!isObj(c) || !isId(c.id) || seenC.has(c.id) || !Number.isInteger(c.year) || c.year < 2000 || c.year > 2200) return false;
    if (!Array.isArray(c.playerIds) || !c.playerIds.every(isId)) return false;
    seenC.add(c.id); return true;
  }).map(c => ({
    ...c,
    name: typeof c.name === 'string' && c.name.trim() ? c.name.trim().slice(0, 32) : `Championnat ${c.year}`,
    playerIds: [...new Set(c.playerIds)],
    all: !!c.all,
    createdAt: Number.isFinite(c.createdAt) ? c.createdAt : 0
  }));
  db.legacyImported = !!src.legacyImported;
  return db;
}

/** Lit un fichier de sauvegarde (texte JSON) : renvoie les données prêtes à l'emploi, ou lève une erreur lisible. */
export function parseBackup(text) {
  let raw;
  try { raw = JSON.parse(String(text || '').replace(/^﻿/, '')); } catch (e) { raw = null; }
  if (!isObj(raw) || !Array.isArray(raw.players) || !Array.isArray(raw.games)) throw new Error('Ce fichier n’est pas une sauvegarde d’Ardoise');
  const db = migrate(raw);
  db.legacyImported = true;
  return db;
}

/** storage : objet compatible localStorage (injecté pour les tests). */
export const BROKEN_KEY = 'ardoise.v1.illisible';
export function createStore(storage) {
  const get = k => { try { return storage.getItem(k); } catch (e) { return null; } };
  const parse = s => { try { return s ? JSON.parse(s) : null; } catch (e) { return undefined; } };
  return {
    recovered: false,   // vrai si des données illisibles ont été mises de côté au chargement
    load() {
      const text = get(KEY), raw = parse(text);
      // Données présentes mais illisibles : on en garde une copie intacte avant de repartir à zéro,
      // pour ne jamais écraser la seule trace des parties.
      let kept = false;
      if (text && !isObj(raw)) {
        try { storage.setItem(BROKEN_KEY, text); kept = true; } catch (e) { /* copie impossible : on n'écrit rien */ }
        this.recovered = true;
      }
      const db = migrate(raw);
      if (this.recovered) db.legacyImported = true;
      if (!db.legacyImported) {
        const legacy = parse(get(LEGACY_KEY));
        if (legacy) importLegacy(db, legacy);
        if (get(LEGACY_DARK_KEY) === '1' && db.prefs.theme === 'auto') db.prefs.theme = 'dark';
        db.legacyImported = true;   // l'ancienne clé est conservée intacte, par sécurité
        this.save(db);
      } else if (kept) this.save(db);
      return db;
    },
    save(db) {
      try { storage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { return false; }
    }
  };
}

/* ── Rappel de sauvegarde ── */
const REMIND_GAMES = 10, REMIND_DAYS = 30, DAY = 864e5;
/** Où en est la sauvegarde : sa date, les parties finies depuis, et s'il est temps d'y penser (assez de parties, et pas trop souvent). */
export function backupState(db, now = Date.now()) {
  const num = v => (Number.isFinite(v) && v > 0 && v <= now ? v : 0);
  const at = num(db.prefs.savedAt), quiet = Math.max(at, num(db.prefs.saveLater));
  const since = db.games.filter(g => g.status === 'done' && (g.endedAt || g.startedAt || 0) > at).length;
  return { at, since, due: since >= REMIND_GAMES && now - quiet >= REMIND_DAYS * DAY };
}

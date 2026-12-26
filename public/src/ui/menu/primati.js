// Il primo di una pista in ogni modalità, con casco e sigla: menu, selettore dei circuiti e pagina dei record.
import * as REC from '../record.js';
import * as MON from '../mondiale.js';
import * as FINTA from '../classificafinta.js';
import { LIVREE } from '../../sim/race.js';
import { cascoMio, SAGOMA } from '../profilo/caschi.js';
import { profilo, proponiSigla } from '../profilo/profilo.js';

const { esc, fmt } = REC;
export const MODI = [['tempo', 'Time trial'], ['gara', 'Gara']];
const css = (n) => `#${n.toString(16).padStart(6, '0')}`;

/** il primo del mondo; senza rete, o se nel mondo non c'è nessuno, il migliore di questo dispositivo */
export function primo(pk, m, pista) {
  if (pista && FINTA.attiva()) return FINTA.recordFinti([{ pista, pk }])?.[pk]?.[m] || null;
  return MON.recordInCache()?.[pk]?.[m] || REC.board(pk, m)[0] || null;
}

// --- caschi degli altri. Il server manda solo nome e livrea: la sigla viene dal nome, il casco prende i colori dell'auto.
// Le foto si fanno una alla volta, solo a menu fermo, e restano salvate.
const KEY = 'cubo-corse-caschi-altri-v1', DIS = ['tinta', 'meta', 'banda', 'calotta', 'doppia', 'onda', 'spicchi'];
const coda = new Map();
let foto = null, lavora = false;
function salvate() {
  if (!foto) { try { foto = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { foto = {}; } }
  return foto;
}
const immagine = (u) => (/^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(u || '') ? u : '');
function cascoDi(nome, livery) {
  const L = LIVREE[livery] || LIVREE[0], d = DIS[[...nome].reduce((a, c) => a + c.codePointAt(0), 0) % DIS.length], k = `${d}|${L.nome}`, u = immagine(salvate()[k]);
  if (u) return `<img class="casco" src="${u}" alt="">`;
  coda.set(k, { d, a: css(L.base), b: css(L.sec), c: css(L.ter), v: 0, f: 0 });
  return SAGOMA;
}
/** fa le foto che mancano finché `libero()` dice di sì; true se ne ha fatta almeno una */
export async function fotografaCaschi(libero) {
  if (lavora || !coda.size || !libero()) return false;
  lavora = true;
  let fatte = 0;
  try {
    const [{ casco, vista }, { fotografa, chiudiStudio }] = await Promise.all([import('../profilo/casco3d.js'), import('../profilo/studio.js')]);
    try {
      for (const [k, cfg] of [...coda]) {
        if (!libero()) break;
        salvate()[k] = fotografa(casco(cfg), { ...vista(cfg.d), lato: 72 }); coda.delete(k); fatte++;
        await new Promise((r) => { setTimeout(r, 30); });
      }
    } finally { if (fatte && libero()) chiudiStudio(); }
    try { localStorage.setItem(KEY, JSON.stringify(foto)); } catch { /* spazio pieno: si rifanno la volta dopo */ }
  } finally { lavora = false; }
  return fatte > 0;
}

function chi(r) {
  const p = profilo(), nome = String(r.nome || 'Tu'), mio = p && (!r.nome || r.nome === p.nome);
  return `<span class="m-chi" title="${esc(nome)}">${mio ? cascoMio() : cascoDi(nome, r.livery)}<b>${esc(mio ? p.sigla : proponiSigla(nome))}</b></span>`;
}
/** simbolo della modalità, tempo, casco e sigla; un trattino se il tempo non c'è */
export function tempo(pk, m, pista) {
  const x = primo(pk, m, pista);
  return `${REC.iconaModalita(m)}<strong>${x ? fmt(x.tempo) : '–'}</strong>${x ? chi(x) : ''}`;
}

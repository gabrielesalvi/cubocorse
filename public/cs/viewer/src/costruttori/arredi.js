// rev. 14: arredi messi nell'editor (livello 'arredi' della B): maxischermi per il pubblico e pannelli pubblicitari su pareti.
// elemento = { id, classe: 'maxischermo' | 'pannello', punti: [[x, y]], rot (gradi, verso cui guarda: 0 = +x, antiorario),
//              larghezza, altezza (m), quota (m da terra: bordo basso dello schermo / centro del pannello), grafica, testo }
// - maxischermo: punti[0] = centro a terra; due tralicci, schermo LED 16:9 con l'immagine della diretta;
// - pannello: punti[0] = punto della parete cliccato; il pannello sta 4 cm davanti alla parete, rivolto come la sua normale.
// Le grafiche sono inventate (nessun marchio vero), disegnate su canvas.
// 30-11 (Gabriele: «new jersey, gazebo, bandiere e banner, lampioni normali e lampioni giganti da stadio (tipo quelli di
// Monza)… striscioni alle case (non semplici rettangoli, devono sembrare striscioni di stoffa)… manifesti anche sul semplice
// terreno, con un'impalcatura simile a quella del maxischermo, e sulle barriere della pista… contenuto personalizzabile
// partendo da un png»). Classi nuove (vedi arredo()):
// - pannello con supporto 'parete' (come prima) | 'terra' (punti[0] a terra, impalcatura a tubi dietro) | 'barriera'
//   (punti = linea lungo la barriera, già scostata verso la pista; striscia alta `altezza` con la grafica ripetuta);
// - newjersey: punti = linea (≥2), moduli da 2 m, colore 'bianco-rosso' | 'bianco' | 'cemento' (nel gioco è solido);
// - gazebo: punti[0], rot, larghezza × profondita, colore della tenda;
// - bandiera: punti[0], h (asta), stile 'asta' | 'vela', disegno 'italia' | 'scacchi' | colore | 'grafica', rot = vento;
// - banner: punti = due pali, telo teso alto `altezza` col bordo in alto a `h` da terra;
// - lampione: punti[0], rot (verso dello sbraccio), h; torre_faro: punti[0], rot (verso cui guardano i fari), h, larghezza
//   del telaio dei fari. Tutti e due fanno luce di notte (notte.js);
// - striscione: punti[0] sulla parete (come il pannello), telo di stoffa appeso per i due angoli in alto, con pieghe.
// Grafica: `grafica` (indice di GRAFICHE, con `testo` per il testo libero) oppure `immagine` = nome di un file in
// sorgenti/roncadelle/grafiche (cartellaGrafiche()), adattata con `adatta` 'copri' | 'intera' | 'stira' su `fondo_grafica`.
import * as THREE from 'three';
import { Pezzi } from './landmark.js';

export const FORMATI = {
  'orizzontale-grande': { nome: 'Orizzontale 6 × 3 m', larghezza: 6, altezza: 3 },
  'orizzontale-piccolo': { nome: 'Orizzontale 3 × 2 m', larghezza: 3, altezza: 2 },
  'verticale-grande': { nome: 'Verticale 2 × 3 m', larghezza: 2, altezza: 3 },
  'verticale-piccolo': { nome: 'Verticale 1,4 × 2 m', larghezza: 1.4, altezza: 2 },
};
export const SCHERMI = { piccolo: { nome: 'Piccolo 6 × 3,4 m', larghezza: 6 }, grande: { nome: 'Grande 9 × 5 m', larghezza: 9 } };
export const GRAFICHE = [
  { nome: 'Gran Premio di Roncadelle', fondo: '#c8102e', testo: '#ffffff', righe: ['GRAN PREMIO', 'DI RONCADELLE'], segno: 'scacchi' },
  { nome: 'Pneumatici Falco', fondo: '#ffd100', testo: '#111111', righe: ['PNEUMATICI', 'FALCO'], segno: 'gomma' },
  { nome: 'Caffè Castello', fondo: '#3b2417', testo: '#f3e2c4', righe: ['CAFFÈ', 'CASTELLO'], segno: 'tazza' },
  { nome: 'Officina Moro', fondo: '#0b4ea2', testo: '#ffffff', righe: ['OFFICINA', 'MORO'], segno: 'strisce' },
  { nome: 'Radio Pianura 101', fondo: '#5b2a86', testo: '#ffffff', righe: ['RADIO', 'PIANURA 101'], segno: 'onde' },
  { nome: 'Acqua del Mella', fondo: '#e8f4fb', testo: '#0a5c8a', righe: ['ACQUA', 'DEL MELLA'], segno: 'goccia' },
  { nome: 'Testo libero', fondo: '#1d1d1d', testo: '#ffffff', righe: null, segno: null },
];

const TEX = new Map();
/** texture della grafica k per un pannello largo w e alto h (m) */
export function texturePannello(k, w, h, testo = '') {
  const G = GRAFICHE[k] || GRAFICHE[0], asp = Math.max(0.3, Math.min(4, w / h)), chiave = `${k}|${asp.toFixed(2)}|${G.righe ? '' : testo}`;
  if (TEX.has(chiave)) return TEX.get(chiave);
  const W = asp >= 1 ? 1024 : Math.round(1024 * asp), H = asp >= 1 ? Math.round(1024 / asp) : 1024;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  c.fillStyle = G.fondo; c.fillRect(0, 0, W, H);
  const righe = G.righe || (testo || 'Il tuo testo').toUpperCase().split(/\s*\|\s*|\n/).slice(0, 3);
  const vert = H > W, m = Math.min(W, H);
  // segno grafico: a sinistra (orizzontale) o in alto (verticale)
  const sx = vert ? W / 2 : H * 0.55, sy = vert ? H * 0.27 : H / 2, sr = m * (vert ? 0.3 : 0.32);
  c.save(); c.translate(sx, sy); disegnaSegno(c, G, sr, W, H, vert); c.restore();
  // testo
  c.fillStyle = G.testo; c.textAlign = 'center'; c.textBaseline = 'middle';
  const x0 = G.segno ? (vert ? 0 : H * 1.05) : 0, ww = W - x0, cy = vert && G.segno ? H * 0.68 : H / 2, hh = vert && G.segno ? H * 0.5 : H;
  let fs = Math.min(hh / (righe.length * 1.25), 400);
  c.font = `900 ${fs}px "Arial Black", Arial, sans-serif`;
  const larga = Math.max(...righe.map((r) => c.measureText(r).width));
  if (larga > ww * 0.86) { fs *= (ww * 0.86) / larga; c.font = `900 ${fs}px "Arial Black", Arial, sans-serif`; }
  righe.forEach((r, i) => c.fillText(r, x0 + ww / 2, cy + (i - (righe.length - 1) / 2) * fs * 1.12));
  // cornice sottile
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = m * 0.015; c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, W - c.lineWidth, H - c.lineWidth);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  TEX.set(chiave, t); return t;
}
function disegnaSegno(c, G, r, W, H, vert) {
  c.fillStyle = G.testo; c.strokeStyle = G.testo;
  switch (G.segno) {
    case 'scacchi': { const n = 6, l = (2 * r) / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = (i + j) % 2 ? G.testo : '#111'; c.fillRect(-r + i * l, -r + j * l, l, l); } break; }
    case 'gomma': c.fillStyle = '#111'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.fillStyle = '#9a9a9a'; c.beginPath(); c.arc(0, 0, r * 0.55, 0, 7); c.fill(); c.fillStyle = '#111';
      for (let k = 0; k < 5; k++) { c.save(); c.rotate(k * 1.2566); c.fillRect(-r * 0.06, -r * 0.5, r * 0.12, r * 0.45); c.restore(); } break;
    case 'tazza': c.lineWidth = r * 0.12; c.beginPath(); c.moveTo(-r * 0.6, -r * 0.2); c.lineTo(-r * 0.45, r * 0.6); c.lineTo(r * 0.45, r * 0.6); c.lineTo(r * 0.6, -r * 0.2); c.closePath(); c.fill();
      c.beginPath(); c.arc(r * 0.68, r * 0.15, r * 0.22, -1.4, 1.4); c.stroke();
      for (const dx of [-0.25, 0.05, 0.35]) { c.beginPath(); c.moveTo(r * dx, -r * 0.35); c.bezierCurveTo(r * (dx + 0.15), -r * 0.55, r * (dx - 0.15), -r * 0.7, r * dx, -r * 0.9); c.stroke(); } break;
    case 'strisce': c.fillStyle = '#ffffff'; for (let k = 0; k < 3; k++) { c.save(); c.translate(-r * 0.5 + k * r * 0.5, 0); c.transform(1, 0, -0.5, 1, 0, 0); c.fillRect(-r * 0.12, -r, r * 0.24, 2 * r); c.restore(); }
      c.fillStyle = '#e30613'; c.save(); c.translate(r, 0); c.transform(1, 0, -0.5, 1, 0, 0); c.fillRect(-r * 0.12, -r, r * 0.24, 2 * r); c.restore(); break;
    case 'onde': c.lineWidth = r * 0.12; c.fillStyle = G.testo; c.beginPath(); c.arc(-r * 0.6, r * 0.2, r * 0.18, 0, 7); c.fill();
      for (let k = 1; k <= 3; k++) { c.beginPath(); c.arc(-r * 0.6, r * 0.2, r * 0.25 + k * r * 0.33, -0.9, 0.9); c.stroke(); } break;
    case 'goccia': c.fillStyle = '#2a9fd8'; c.beginPath(); c.moveTo(0, -r); c.bezierCurveTo(r * 0.9, -r * 0.1, r * 0.75, r * 0.85, 0, r * 0.85); c.bezierCurveTo(-r * 0.75, r * 0.85, -r * 0.9, -r * 0.1, 0, -r); c.fill(); break;
    default: break;
  }
}

/** immagine della diretta sul maxischermo: tracciato, LIVE, classifica (nomi inventati) */
let TEX_DIRETTA = null;
function textureDiretta(asse) {
  if (TEX_DIRETTA) return TEX_DIRETTA;
  const W = 1024, H = 576, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0e1a2b'); gr.addColorStop(1, '#05080e'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
  if (asse?.length > 10) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of asse) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const k = Math.min(560 / (x1 - x0), 470 / (y1 - y0)), ox = 330 - ((x0 + x1) / 2) * k, oy = 300 + ((y0 + y1) / 2) * k;
    c.lineJoin = 'round'; c.beginPath(); asse.forEach(([x, y], i) => (i ? c.lineTo(ox + x * k, oy - y * k) : c.moveTo(ox + x * k, oy - y * k))); c.closePath();
    c.strokeStyle = '#ffffff'; c.lineWidth = 10; c.stroke(); c.strokeStyle = '#e10600'; c.lineWidth = 4; c.stroke();
    for (const [f, col] of [[0.12, '#ffd100'], [0.37, '#00a0e9'], [0.61, '#ffffff']]) { const [x, y] = asse[Math.floor(f * asse.length)]; c.fillStyle = col; c.beginPath(); c.arc(ox + x * k, oy - y * k, 9, 0, 7); c.fill(); }
  }
  c.fillStyle = '#e10600'; c.fillRect(24, 24, 120, 48); c.fillStyle = '#fff'; c.font = '900 34px Arial'; c.textBaseline = 'middle'; c.fillText('LIVE', 44, 49);
  c.font = '700 26px Arial'; c.fillText('RONCACIRCUIT · GIRO 7/20', 164, 49);
  const nomi = ['ROSSI', 'BIANCHI', 'FERRARI', 'COLOMBO', 'RICCI', 'MARINO', 'GRECO', 'BRUNO'];
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(W - 300, 24, 276, 40 * nomi.length + 16);
  nomi.forEach((n, i) => { c.fillStyle = i < 3 ? '#ffd100' : '#ffffff'; c.font = '700 26px Arial'; c.fillText(`${i + 1}`, W - 284, 52 + i * 40); c.fillText(n, W - 244, 52 + i * 40); c.fillStyle = '#9fb3c8'; c.font = '500 22px Arial'; c.fillText(i ? `+${(i * 1.37).toFixed(1)}` : 'LEADER', W - 120, 52 + i * 40); });
  TEX_DIRETTA = new THREE.CanvasTexture(cv); TEX_DIRETTA.colorSpace = THREE.SRGBColorSpace; TEX_DIRETTA.anisotropy = 4;
  return TEX_DIRETTA;
}

const M = {};
const mat = (k, f) => (M[k] ||= f());
const BOX = new THREE.BoxGeometry(1, 1, 1);
/** piano w × h rivolto verso +y locale, con l'alto dell'immagine verso +z */
const faccia = (w, h) => new THREE.PlaneGeometry(w, h).rotateX(Math.PI / 2).rotateZ(Math.PI);

/** misure di un elemento con i valori predefiniti */
export function misure(e) {
  if (e.classe === 'maxischermo') { const w = e.larghezza || 6; return { w, h: e.altezza || +(w * 9 / 16).toFixed(2), quota: e.quota ?? 3 }; }
  if (e.classe === 'striscione') return { w: e.larghezza || 4, h: e.altezza || 1, quota: e.quota ?? 3 };
  if (e.classe === 'banner') return { w: lunghezza(e.punti), h: e.altezza || 0.9, quota: (e.h ?? 1.8) - (e.altezza || 0.9) / 2 };
  if (e.classe === 'bandiera') return { w: e.larghezza || 1.8, h: e.altezza || 1.2, quota: e.h ?? 6 };
  if (e.classe === 'gazebo') return { w: e.larghezza || 3, h: e.profondita || e.larghezza || 3, quota: 0 };
  if (e.classe === 'newjersey') return { w: lunghezza(e.punti), h: 0.81, quota: 0 };
  if (e.classe === 'lampione' || e.classe === 'torre_faro') return { w: e.larghezza || (e.classe === 'torre_faro' ? 6 : 1.5), h: e.h ?? (e.classe === 'torre_faro' ? 30 : 8.5), quota: 0 };
  if (e.classe === 'pannello' && e.supporto === 'barriera') return { w: lunghezza(e.punti), h: e.altezza || 0.7, quota: e.quota ?? 0.5 };
  const F = FORMATI[e.formato] || FORMATI['orizzontale-grande'];
  return { w: e.larghezza || F.larghezza, h: e.altezza || F.altezza, quota: e.quota ?? (e.supporto === 'terra' ? 3.6 : 2.5) };
}
const lunghezza = (P) => { let l = 0; for (let i = 0; i + 1 < (P?.length || 0); i++) l += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); return +l.toFixed(1); };

export function arredo(e, terreno, { asse = null } = {}) {
  if (NUOVE[e.classe] || (e.classe === 'pannello' && (e.supporto === 'terra' || e.supporto === 'barriera'))) return arredoNuovo(e, terreno);
  const g = new THREE.Group(), [x, y] = e.punti[0], z = terreno.z(x, y), a = THREE.MathUtils.degToRad(e.rot || 0), { w, h, quota } = misure(e);
  g.position.set(x, y, z); g.rotation.z = a - Math.PI / 2;      // locale: x lungo la faccia, y verso cui guarda
  g.userData.arredo = e.id; g.name = e.classe === 'maxischermo' ? 'Maxischermo' : 'Pannello pubblicitario';
  const pezzo = (geo, m, sx, sy, sz, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(px, py, pz); o.name = g.name; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const pick = () => ({ livello: 'Arredi', elemento: g.name, misure: `${w} × ${h} m`, quota_m: quota, ...(e.classe === 'pannello' ? { grafica: nomeGrafica(e) } : {}) });
  if (e.classe === 'maxischermo') {
    const grigio = mat('traliccio', () => new THREE.MeshLambertMaterial({ color: '#8d9399' })), nero = mat('nero', () => new THREE.MeshLambertMaterial({ color: '#1b1d20' }));
    const cemento = mat('zavorra', () => new THREE.MeshLambertMaterial({ color: '#a9a7a0' }));
    const schermo = new THREE.MeshBasicMaterial({ map: textureDiretta(asse), toneMapped: false });
    const top = quota + h + 0.4;
    for (const s of [-1, 1]) {
      const lx = s * (w / 2 - 0.25);
      for (const [dx, dy] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) pezzo(BOX, grigio, 0.06, 0.06, top, lx + dx, -0.6 + dy, top / 2);   // traliccio: 4 montanti
      for (let hz = 0.6; hz < top; hz += 1.2) { pezzo(BOX, grigio, 0.46, 0.04, 0.04, lx, -0.8, hz); pezzo(BOX, grigio, 0.46, 0.04, 0.04, lx, -0.4, hz); pezzo(BOX, grigio, 0.04, 0.46, 0.04, lx - 0.2, -0.6, hz); pezzo(BOX, grigio, 0.04, 0.46, 0.04, lx + 0.2, -0.6, hz); }
      pezzo(BOX, cemento, 1.2, 2.2, 0.6, lx, -0.6, 0.3);                                                         // zavorra
    }
    pezzo(BOX, grigio, w, 0.08, 0.08, 0, -0.6, top);                                                              // trave in cima
    pezzo(BOX, nero, w + 0.3, 0.45, h + 0.3, 0, -0.1, quota + h / 2);                                             // cassa dello schermo
    const s = new THREE.Mesh(faccia(w, h), schermo); s.position.set(0, 0.13, quota + h / 2); s.name = g.name; g.add(s);
    g.children.forEach((o) => (o.userData.pick = pick));
  } else {
    const telaio = mat('telaio', () => new THREE.MeshLambertMaterial({ color: '#d9dadc' }));
    const zc = quota;        // centro del pannello sopra il terreno nel punto cliccato
    pezzo(BOX, telaio, w + 0.1, 0.06, h + 0.1, 0, 0.04, zc);
    const t = textureGrafica(e, w, h);
    const fronte = new THREE.Mesh(faccia(w, h), new THREE.MeshLambertMaterial({ map: t }));
    fronte.position.set(0, 0.075, zc); fronte.name = g.name; fronte.receiveShadow = true; g.add(fronte);
    g.children.forEach((o) => (o.userData.pick = pick));
  }
  return g;
}

export function arredi(elementi, terreno, opz = {}) {
  const g = new THREE.Group(); g.name = 'Arredi';
  for (const e of elementi || []) if (e.punti?.length) g.add(arredo(e, terreno, opz));
  return g;
}

// ================================================================== 30-11: grafiche personalizzate (PNG) e oggetti nuovi
let CARTELLA = new URL('../../../sorgenti/roncadelle/grafiche/', import.meta.url).href;
/** cartella delle immagini personalizzate (URL); senza argomento la ritorna */
export function cartellaGrafiche(url) { if (url) CARTELLA = url.endsWith('/') ? url : url + '/'; return CARTELLA; }
let _pronta = null;
/** fn() quando un'immagine finisce di caricarsi (il visualizzatore ridisegna: rendering a richiesta) */
export function suGraficaPronta(fn) { _pronta = fn; }
const IMG = new Map();
function immagine(file) {
  let r = IMG.get(file); if (r) return r;
  r = { img: new Image(), ok: false, err: false, usi: new Set() };
  r.img.onload = () => { r.ok = true; for (const f of r.usi) f(); _pronta?.(); };
  r.img.onerror = () => { r.err = true; for (const f of r.usi) f(); _pronta?.(); };
  r.img.src = CARTELLA + encodeURIComponent(file);
  IMG.set(file, r); return r;
}
/** nome leggibile della grafica di un elemento */
export function nomeGrafica(e) { return e.immagine ? `immagine ${e.immagine}` : (GRAFICHE[e.grafica] || GRAFICHE[0]).nome; }
/** texture della grafica dell'elemento per una superficie w × h (m): immagine personalizzata o grafica disegnata.
 *  ripeti = la texture si ripete lungo u (manifesti sulle barriere) */
export function textureGrafica(e, w, h, { ripeti = false } = {}) {
  if (!e.immagine) {
    if (!ripeti) return texturePannello(e.grafica ?? 0, w, h, e.testo);
    const ch = `rip|${e.grafica ?? 0}|${w}|${h}|${e.testo || ''}`; if (TEX.has(ch)) return TEX.get(ch);
    const t = texturePannello(e.grafica ?? 0, w, h, e.testo).clone(); t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; TEX.set(ch, t); return t;
  }
  const asp = Math.max(0.15, Math.min(8, w / h)), modo = e.adatta || 'copri', fondo = e.fondo_grafica || '#ffffff';
  const chiave = `img|${e.immagine}|${asp.toFixed(2)}|${modo}|${fondo}|${ripeti}`;
  if (TEX.has(chiave)) return TEX.get(chiave);
  const W = asp >= 1 ? 1024 : Math.round(1024 * asp), H = asp >= 1 ? Math.round(1024 / asp) : 1024;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (ripeti) t.wrapS = THREE.RepeatWrapping;
  const r = immagine(e.immagine);
  const disegna = () => {
    c.fillStyle = fondo; c.fillRect(0, 0, W, H);
    if (r.ok) {
      const iw = r.img.naturalWidth, ih = r.img.naturalHeight;
      if (modo === 'stira') c.drawImage(r.img, 0, 0, W, H);
      else { const k = modo === 'intera' ? Math.min(W / iw, H / ih) : Math.max(W / iw, H / ih), dw = iw * k, dh = ih * k; c.drawImage(r.img, (W - dw) / 2, (H - dh) / 2, dw, dh); }
    } else if (r.err) {
      c.fillStyle = '#c8102e'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `700 ${Math.round(Math.min(W, H) * 0.12)}px Arial`; c.fillText('immagine mancante', W / 2, H * 0.4); c.fillText(e.immagine, W / 2, H * 0.62);
    }
    t.needsUpdate = true;
  };
  disegna(); r.usi.add(disegna); TEX.set(chiave, t); return t;
}

// ------------------------------------------------------------------ stoffa
/** telo largo w e alto h, nel piano verticale x (larghezza) / z (altezza), rivolto verso +y; centrato in 0.
 *  flessione: quanto cala il bordo alto fra i due angoli appesi (m); pieghe: onde lungo la larghezza; ampiezza (m);
 *  vento: 0 = appeso fermo, 1 = gonfio (bandiere: le onde crescono andando verso il bordo libero, x = +w/2) */
function telo(w, h, { flessione = 0.06, pieghe = 3, ampiezza = 0.05, seme = 0, libero = false, vento = 0 } = {}) {
  const sx = Math.max(8, Math.round(w * 6)), sz = Math.max(4, Math.round(h * 6));
  const geo = new THREE.PlaneGeometry(w, h, sx, sz).rotateX(Math.PI / 2).rotateZ(Math.PI);   // come faccia(): immagine dritta vista da +y
  const P = geo.attributes.position, f0 = seme * 1.7, f1 = seme * 0.9 + 1.3;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), tu = (x + w / 2) / w, tv = (z + h / 2) / h;     // tu 0..1 lungo la larghezza, tv 1 = bordo alto
    let y, dz;
    if (libero) {                                              // bandiera: attaccata all'asta in tu = 0, libera in tu = 1
      const a = ampiezza * tu * (0.6 + 0.4 * vento);
      y = a * Math.sin(Math.PI * 2 * (pieghe * tu * 0.5) + f0 + tv * 0.6) + a * 0.35 * Math.sin(Math.PI * 2 * (pieghe * tu) + f1);
      dz = -flessione * tu * tu * (1 - 0.6 * vento) * (0.4 + 0.6 * (1 - tv));
    } else {                                                   // striscione/banner: appeso per i due angoli in alto
      const pancia = 4 * tu * (1 - tu);
      dz = -flessione * pancia * (0.55 + 0.45 * tv) - flessione * 0.35 * pancia * (1 - tv);
      const morbido = 0.35 + 0.65 * (1 - tv);                   // le pieghe si aprono verso il basso
      y = ampiezza * morbido * Math.sin(Math.PI * 2 * pieghe * tu + f0) + ampiezza * 0.4 * Math.sin(Math.PI * 2 * (pieghe * 2.3) * tu + f1) * (1 - tv)
        + ampiezza * 0.8 * Math.exp(-((tu - 0.02) ** 2) / 0.004) * tv * Math.sin(tv * 9)            // pieghe a ventaglio dagli angoli
        + ampiezza * 0.8 * Math.exp(-((tu - 0.98) ** 2) / 0.004) * tv * Math.sin(tv * 9 + 1);
    }
    P.setY(i, P.getY(i) + y); P.setZ(i, z + dz);
  }
  geo.computeVertexNormals();
  return geo;
}
// retro dei teli: la stessa texture con le coordinate u specchiate nella geometria (una copia della texture non si
// aggiornerebbe quando l'immagine PNG arriva dopo)
function uvSpecchiate(geo) { const g = geo.clone(), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); return g; }
/** telo leggibile da tutte e due le parti: davanti la grafica, dietro la stessa specchiata (come un telo stampato vero) */
function dueFacce(geo, tex, nome) {
  const g = new THREE.Group();
  const f = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, side: THREE.FrontSide })); f.name = nome; f.castShadow = f.receiveShadow = true;
  const b = new THREE.Mesh(uvSpecchiate(geo), new THREE.MeshLambertMaterial({ map: tex, side: THREE.BackSide })); b.name = nome; b.receiveShadow = true;
  g.add(f, b); return g;
}
/** bandiera: stoffa stampata in trasparenza, il lato dell'asta è lo stesso da tutte e due le parti */
function stoffaBandiera(geo, tex, nome) {
  const m = new THREE.Mesh(uvSpecchiate(geo), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide })); m.name = nome; m.castShadow = m.receiveShadow = true; return m;
}

// ------------------------------------------------------------------ disegni delle bandiere
const DISEGNI = {
  italia: { nome: 'Italia', bande: ['#009246', '#ffffff', '#ce2b37'] },
  scacchi: { nome: 'A scacchi (arrivo)' },
  verde: { nome: 'Verde', colore: '#1f9d3a' }, gialla: { nome: 'Gialla', colore: '#ffd100' }, rossa: { nome: 'Rossa', colore: '#d0121b' },
  blu: { nome: 'Blu', colore: '#1d4fd8' }, bianca: { nome: 'Bianca', colore: '#f6f6f2' }, nera: { nome: 'Nera', colore: '#141414' },
  grafica: { nome: 'Grafica o immagine' },
};
export const DISEGNI_BANDIERA = Object.fromEntries(Object.entries(DISEGNI).map(([k, v]) => [k, v.nome]));
function textureBandiera(e, w, h) {
  const d = e.disegno || 'italia';
  if (d === 'grafica' || e.immagine) return textureGrafica(e, w, h);
  const chiave = `band|${d}`; if (TEX.has(chiave)) return TEX.get(chiave);
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 256; const c = cv.getContext('2d'), D = DISEGNI[d] || DISEGNI.italia;
  if (D.bande) D.bande.forEach((col, i) => { c.fillStyle = col; c.fillRect((i * 384) / 3, 0, 384 / 3 + 1, 256); });
  else if (d === 'scacchi') { const l = 32; for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f4'; c.fillRect(i * l, j * l, l, l); } }
  else { c.fillStyle = D.colore; c.fillRect(0, 0, 384, 256); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; TEX.set(chiave, t); return t;
}

// ------------------------------------------------------------------ oggetti nuovi
export const NUOVE = { newjersey: 1, gazebo: 1, bandiera: 1, banner: 1, lampione: 1, torre_faro: 1, striscione: 1 };
export const COLORI_TENDA = { bianco: '#f2f2ee', rosso: '#c8102e', blu: '#1d4fd8', giallo: '#ffd100', verde: '#1f8a4c', nero: '#1c1c1c', arancio: '#ff6a13' };
export const COLORI_NJ = { 'bianco-rosso': 'bianco e rosso (plastica)', bianco: 'bianco (plastica)', cemento: 'cemento' };
const K = (h) => new THREE.Color(h);
const matPezzi = () => mat('pezzi-nuovi', () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }));
const matLuce = () => mat('luce-fari', () => new THREE.MeshBasicMaterial({ color: '#fff6d8', toneMapped: false }));
// sezione del new jersey: [scostamento dalla linea, quota], dal piede al colmo (61 cm alla base, 81 di altezza)
const NJ = [[0.305, 0], [0.305, 0.075], [0.2, 0.25], [0.085, 0.81]];

function arredoNuovo(e, terreno) {
  const g = new THREE.Group(); g.userData.arredo = e.id;
  const nomi = { newjersey: 'New jersey', gazebo: 'Gazebo', bandiera: 'Bandiera', banner: 'Banner', lampione: 'Lampione', torre_faro: 'Torre faro', striscione: 'Striscione', pannello: 'Manifesto' };
  g.name = nomi[e.classe] || 'Arredo';
  const M = misure(e);
  const pick = () => ({ livello: 'Arredi', elemento: g.name + (e.supporto === 'terra' ? ' a terra' : e.supporto === 'barriera' ? ' sulla barriera' : ''),
    misure: e.classe === 'newjersey' || e.classe === 'banner' || e.supporto === 'barriera' ? `${M.w} m` : e.classe === 'lampione' || e.classe === 'torre_faro' ? `alta ${M.h} m` : `${M.w} × ${M.h} m`,
    ...(['pannello', 'striscione', 'banner'].includes(e.classe) || (e.classe === 'bandiera' && (e.disegno === 'grafica' || e.immagine)) ? { grafica: nomeGrafica(e) } : {}) });
  const P = new Pezzi(), fine = () => {
    if (P.p.length) { const m = new THREE.Mesh(P.geometria(), matPezzi()); m.name = g.name; m.castShadow = m.receiveShadow = true; g.add(m); }
    g.traverse((o) => { o.userData.pick = pick; if (o !== g && o.parent !== g) o.userData.arredo = e.id; });
    return g;
  };
  const metti = (x, y, rot) => { g.position.set(x, y, terreno.z(x, y)); g.rotation.z = THREE.MathUtils.degToRad(rot || 0) - Math.PI / 2; };   // locale: x lungo la faccia, y verso cui guarda

  if (e.classe === 'newjersey') {
    const pts = e.punti || []; if (pts.length < 2) return fine();
    const cols = e.colore === 'cemento' ? ['#b9b6ad', '#aeaba2'] : e.colore === 'bianco' ? ['#f1f1ee', '#e6e6e2'] : ['#f1f1ee', '#cf1b1b'];
    let k = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue;
      const t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-t[1], t[0]], nm = Math.max(1, Math.round(L / 2));
      for (let j = 0; j < nm; j++, k++) {
        const u0 = (j * L) / nm + 0.01, u1 = ((j + 1) * L) / nm - 0.01, col = K(cols[k % 2]);
        const p0 = [a[0] + t[0] * u0, a[1] + t[1] * u0], p1 = [a[0] + t[0] * u1, a[1] + t[1] * u1], z0 = terreno.z(...p0), z1 = terreno.z(...p1);
        const sez = (p, z, s) => NJ.map(([d, h]) => [p[0] + n[0] * d * s, p[1] + n[1] * d * s, z + h]);
        const A = [...sez(p0, z0, 1), ...sez(p0, z0, -1).reverse()], B = [...sez(p1, z1, 1), ...sez(p1, z1, -1).reverse()];
        for (let q = 0; q + 1 < A.length; q++) P.quad(A[q], B[q], B[q + 1], A[q + 1], col);
        P.quad(A[3], B[3], B[4], A[4], col);                                               // colmo
        for (let q = 1; q + 1 < A.length; q++) { P.tri(A[0], A[q], A[q + 1], col); P.tri(B[0], B[q + 1], B[q], col); }   // testate
      }
    }
    return fine();
  }
  if (e.classe === 'banner') {
    const [a, b] = e.punti || []; if (!a || !b) return fine();
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) return fine();
    const hTop = e.h ?? 1.8, hh = e.altezza || 0.9, za = terreno.z(...a), zb = terreno.z(...b), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const palo = K('#9aa0a6');
    for (const [p, z] of [[a, za], [b, zb]]) { P.cilindro(p[0], p[1], 0.03, z, z + hTop + 0.1, palo, 6); P.cilindro(p[0], p[1], 0.22, z, z + 0.06, K('#4a4d52'), 8); }
    const w = Math.max(0.3, L - 0.12), geo = telo(w, hh, { flessione: 0.035, pieghe: Math.max(1, Math.round(L / 2.5)), ampiezza: 0.025, seme: c[0] });
    const tela = dueFacce(geo, textureGrafica(e, w, hh), g.name);
    tela.position.set(c[0], c[1], (za + zb) / 2 + hTop - hh / 2); tela.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
    g.add(tela);
    for (const p of [a, b]) for (const dz of [hTop - 0.03, hTop - hh + 0.03]) {     // fascette ai pali
      const z = (p === a ? za : zb) + dz; P.scatola(p[0], p[1], [1, 0], 0.09, 0.09, z - 0.02, z + 0.02, K('#222'));
    }
    return fine();
  }
  if (e.classe === 'pannello' && e.supporto === 'barriera') {
    const pts = e.punti || []; if (pts.length < 2) return fine();
    const hh = M.h, zc = M.quota, tex = textureGrafica(e, hh * 4, hh, { ripeti: true }), tile = hh * 4;
    const pos = [], uv = [], idx = []; let acc = 0;
    for (let i = 0; i < pts.length; i++) {
      if (i) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const z = terreno.z(pts[i][0], pts[i][1]);
      pos.push(pts[i][0], pts[i][1], z + zc - hh / 2, pts[i][0], pts[i][1], z + zc + hh / 2); uv.push(acc / tile, 0, acc / tile, 1);
      if (i) { const k = (i - 1) * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    // un numero intero di ripetizioni; u al contrario: la pista sta a sinistra della linea, e chi guarda dalla pista legge da destra verso sinistra della linea
    const reps = Math.max(1, Math.round(acc / tile)); for (let i = 0; i < uv.length; i += 2) uv[i] = reps - uv[i] * (reps / Math.max(1e-6, acc / tile));
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); m.name = g.name; m.receiveShadow = true; g.add(m);
    return fine();
  }
  const [x, y] = e.punti?.[0] || [0, 0]; metti(x, y, e.rot);
  if (e.classe === 'pannello') {                              // manifesto a terra su impalcatura di tubi (come il maxischermo)
    const { w, h, quota } = M, tubo = K('#9aa1a8'), zav = K('#a9a7a0'), top = quota + h / 2;
    const telaio = mat('telaio', () => new THREE.MeshLambertMaterial({ color: '#d9dadc' }));
    const fr = new THREE.Mesh(BOX, telaio); fr.scale.set(w + 0.1, 0.06, h + 0.1); fr.position.set(0, 0.0, quota); fr.castShadow = fr.receiveShadow = true; fr.name = g.name; g.add(fr);
    const fronte = new THREE.Mesh(faccia(w, h), new THREE.MeshLambertMaterial({ map: textureGrafica(e, w, h) })); fronte.position.set(0, 0.035, quota); fronte.name = g.name; fronte.receiveShadow = true; g.add(fronte);
    const nb = Math.max(1, Math.ceil(w / 2)), xs = Array.from({ length: nb + 1 }, (_, i) => -w / 2 + (i * w) / nb), ys = [-0.12, -1.2];
    for (const X of xs) for (const Y of ys) { P.tubo([X, Y, 0], [X, Y, top], 0.048, tubo); P.scatola(X, Y, [1, 0], 0.15, 0.15, 0, 0.02, tubo); }
    for (let z = 1; z <= top + 0.01; z += 1.5) for (const Y of ys) P.tubo([xs[0], Y, z], [xs.at(-1), Y, z], 0.048, tubo);
    for (const X of xs) for (let z = 1; z <= top + 0.01; z += 1.5) P.tubo([X, ys[0], z], [X, ys[1], z], 0.048, tubo);
    for (let i = 0; i < nb; i++) { const s = i % 2 ? 1 : -1; P.tubo([xs[i], ys[1], s > 0 ? 0.1 : top], [xs[i + 1], ys[1], s > 0 ? top : 0.1], 0.04, tubo); }   // diagonali dietro
    for (const X of [xs[0], xs.at(-1)]) P.scatola(X, -1.5, [1, 0], 1.0, 1.2, 0, 0.55, zav);             // zavorre
    return fine();
  }
  if (e.classe === 'striscione') {                            // telo di stoffa appeso alla parete per i due angoli in alto
    const { w, h, quota } = M;
    const geo = telo(w, h, { flessione: Math.min(0.18, 0.03 * w), pieghe: Math.max(2, Math.round(w / 1.3)), ampiezza: 0.045, seme: x + y });
    const tm = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: textureGrafica(e, w, h), side: THREE.DoubleSide }));
    tm.position.set(0, 0.11, quota); tm.name = g.name; tm.castShadow = tm.receiveShadow = true; g.add(tm);
    const corda = K('#e8e2cf');
    for (const s of [-1, 1]) {
      const ax = s * (w / 2), az = quota + h / 2;
      P.tubo([ax, 0.11, az], [ax + s * 0.12, 0.0, az + 0.18], 0.012, corda);                               // corda al chiodo nel muro
      P.scatola(ax + s * 0.12, 0.01, [1, 0], 0.04, 0.03, az + 0.16, az + 0.2, K('#555'));
      P.scatola(ax - s * 0.03, 0.115, [1, 0], 0.035, 0.012, az - 0.05, az - 0.015, K('#c9a227'));         // occhiello
    }
    return fine();
  }
  if (e.classe === 'gazebo') {
    const W = M.w, D = M.h, hg = 2.2, hc = 3.2, tenda = K(COLORI_TENDA[e.colore] || COLORI_TENDA.bianco), ferro = K('#b8bdc2');
    const c4 = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]];
    for (const [a, b] of c4) { P.scatola(a, b, [1, 0], 0.05, 0.05, 0, hg, ferro); P.scatola(a, b, [1, 0], 0.16, 0.16, 0, 0.02, ferro); }
    const top = [0, 0, hc], E = c4.map(([a, b]) => [a, b, hg]);
    for (let i = 0; i < 4; i++) P.tri(E[i], E[(i + 1) % 4], top, i % 2 ? tenda : tenda.clone().multiplyScalar(0.92));
    for (let i = 0; i < 4; i++) { const [a, b] = c4[i], [c, d] = c4[(i + 1) % 4]; P.quad([a, b, hg - 0.25], [c, d, hg - 0.25], [c, d, hg], [a, b, hg], tenda); }   // balza
    for (let i = 0; i < 4; i++) { const [a, b] = c4[i], [c, d] = c4[(i + 1) % 4]; P.tubo([a, b, hg - 0.3], [c, d, hg - 0.3], 0.035, ferro); }
    return fine();
  }
  if (e.classe === 'bandiera') {
    const H = M.quota, palo = K('#c9ccd0');
    if ((e.stile || 'asta') === 'vela') {                     // bandiera a vela: asta che si piega in cima, telo lungo e stretto
      const hv = Math.min(H - 0.6, Math.max(1.5, H * 0.82)), wv = Math.min(1.1, Math.max(0.5, H * 0.2)), base = H - hv;
      const piega = (tv) => 0.55 * wv * tv ** 3;                                     // l'asta curva verso il telo
      for (let i = 0; i < 10; i++) { const t0 = i / 10, t1 = (i + 1) / 10; P.tubo([piega(t0), 0, base + hv * t0], [piega(t1), 0, base + hv * t1], 0.03, palo); }
      P.tubo([0, 0, 0], [0, 0, base], 0.03, palo); P.cilindro(0, 0, 0.3, 0, 0.08, K('#3a3d42'), 10);
      const sx = 8, sz = 24, pos = [], uv = [], idx = [];
      for (let j = 0; j <= sz; j++) {
        const tv = j / sz, xl = piega(tv), larg = wv * (tv < 0.7 ? 1 : Math.cos(((tv - 0.7) / 0.3) * Math.PI / 2) * 0.85 + 0.15);
        for (let i = 0; i <= sx; i++) { const tu = i / sx; pos.push(xl + larg * tu, 0.03 * Math.sin(tu * 3 + tv * 5), base + hv * tv); uv.push(tu, tv); }
      }
      for (let j = 0; j < sz; j++) for (let i = 0; i < sx; i++) { const a = j * (sx + 1) + i; idx.push(a, a + 1, a + sx + 1, a + 1, a + sx + 2, a + sx + 1); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const vela = dueFacce(geo, textureBandiera(e, wv, hv), g.name); vela.rotation.z = Math.PI / 2; g.add(vela);   // locale: il telo nel piano x/z, verso il vento (rot)
      return fine();
    }
    const { w, h } = M;
    P.cilindro(0, 0, 0.045, 0, H, palo, 8); P.cilindro(0, 0, 0.09, H, H + 0.14, K('#d4af37'), 8); P.cilindro(0, 0, 0.25, 0, 0.12, K('#7d8186'), 10);
    const geo = telo(w, h, { libero: true, pieghe: 2.2, ampiezza: 0.16 * w, flessione: 0.12 * h, seme: x - y, vento: 0.6 });
    const tela = stoffaBandiera(geo, textureBandiera(e, w, h), g.name);
    tela.position.set(0.05, w / 2 + 0.05, H - h / 2 - 0.05); tela.rotation.z = Math.PI / 2;   // il telo va dall'asta verso il vento (rot)
    g.add(tela);
    return fine();
  }
  if (e.classe === 'lampione') {                              // come i lampioni della città: palo, sbraccio verso «rot», lampada
    const H = M.h, grigio = K('#8f959b');
    P.cilindro(0, 0, 0.1, 0, H, grigio, 6); P.tubo([0, 0, H - 0.15], [0, 1.5, H - 0.15], 0.08, grigio);
    P.scatola(0, 1.45, [1, 0], 0.28, 0.7, H - 0.39, H - 0.11, K('#5d6268'));
    const v = new THREE.Mesh(BOX, matLuce()); v.scale.set(0.2, 0.5, 0.03); v.position.set(0, 1.45, H - 0.41); v.name = g.name; g.add(v);
    return fine();
  }
  if (e.classe === 'torre_faro') {                            // torre faro da stadio: fusto rastremato, ballatoio, telaio di fari inclinato verso «rot»
    const H = M.h, W = Math.max(3, M.w), grigio = K('#a3a8ad'), scuro = K('#3f4348');
    const seg = 8;
    for (let i = 0; i < seg; i++) {                              // fusto ottagonale che si stringe salendo
      const z0 = (H * i) / seg, z1 = (H * (i + 1)) / seg, r0 = 0.55 - 0.32 * (i / seg), r1 = 0.55 - 0.32 * ((i + 1) / seg);
      for (let k = 0; k < 8; k++) {
        const a0 = (k * Math.PI) / 4, a1 = ((k + 1) * Math.PI) / 4;
        P.quad([Math.cos(a0) * r0, Math.sin(a0) * r0, z0], [Math.cos(a1) * r0, Math.sin(a1) * r0, z0], [Math.cos(a1) * r1, Math.sin(a1) * r1, z1], [Math.cos(a0) * r1, Math.sin(a0) * r1, z1], k % 2 ? grigio : grigio.clone().multiplyScalar(0.94));
      }
    }
    P.cilindro(0, 0, 1.1, 0, 0.5, K('#a9a7a0'), 8);                                               // plinto
    for (let z = 3; z < H - 2; z += 0.4) P.scatola(0.0, -0.3, [1, 0], 0.45, 0.04, z, z + 0.03, scuro);   // scala alla marinara
    P.scatola(0, 0.4, [1, 0], W * 0.8, 1.6, H - 0.2, H - 0.05, scuro);                          // ballatoio
    // telaio dei fari: righe × colonne di proiettori, inclinato di 25° verso il basso, davanti al fusto
    const righe = Math.max(2, Math.round(W / 2.2)), col = Math.max(3, Math.round(W / 0.9)), hT = righe * 0.85, incl = THREE.MathUtils.degToRad(25);
    const telaio = new THREE.Group(); telaio.position.set(0, 0.9, H + 0.2); telaio.rotation.x = -incl;
    const T = new Pezzi();
    T.scatola(0, -0.08, [1, 0], W + 0.3, 0.12, 0, hT + 0.2, scuro);
    for (let r = 0; r < righe; r++) for (let c = 0; c < col; c++) {
      const cx = -W / 2 + (W * (c + 0.5)) / col, cz = 0.15 + r * 0.85;
      T.scatola(cx, 0.12, [1, 0], (W / col) * 0.82, 0.32, cz, cz + 0.62, K('#2b2e33'));
    }
    const tm = new THREE.Mesh(T.geometria(), matPezzi()); tm.name = g.name; tm.castShadow = true; telaio.add(tm);
    const vetri = new THREE.InstancedMesh(BOX, matLuce(), righe * col), m4 = new THREE.Matrix4(); let n = 0;
    for (let r = 0; r < righe; r++) for (let c = 0; c < col; c++) {
      const cx = -W / 2 + (W * (c + 0.5)) / col, cz = 0.15 + r * 0.85 + 0.31;
      m4.compose(new THREE.Vector3(cx, 0.29, cz), new THREE.Quaternion(), new THREE.Vector3((W / col) * 0.7, 0.02, 0.5)); vetri.setMatrixAt(n++, m4);
    }
    vetri.name = g.name; telaio.add(vetri); g.add(telaio);
    return fine();
  }
  return fine();
}

/** 30-11: luci di lampioni e torri faro dell'editor, per la notte (notte.js): [{ p, colore, raggio, forza, terra }] */
export function luciArredi(elementi, terreno) {
  const out = [];
  for (const e of elementi || []) {
    if (!e.punti?.length || (e.classe !== 'lampione' && e.classe !== 'torre_faro')) continue;
    const [x, y] = e.punti[0], a = THREE.MathUtils.degToRad(e.rot || 0), c = Math.cos(a), s = Math.sin(a), z = terreno.z(x, y), H = misure(e).h;
    if (e.classe === 'lampione') out.push({ p: [x + c * 1.45, y + s * 1.45, z + H - 0.4], colore: '#ffe2b0', raggio: 16, forza: 1, tipo: 'lampione' });
    else out.push({ p: [x + c * 1.2, y + s * 1.2, z + H + 0.8], colore: '#f4f7ff', raggio: Math.max(30, H * 1.6), forza: 1.6, forzaLuce: Math.max(6, H * H / 90), tipo: 'torre_faro',
      terra: [x + c * H * 0.85, y + s * H * 0.85] });
  }
  return out;
}

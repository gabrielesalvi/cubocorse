// rev. 17 (Gabriele 12-11): modalità notte, per il visualizzatore (anche nell'editor) e per la guida.
// Nella B la luce viene solo dai fari delle auto (guida) e dalle «lucette» del circuito: semafori, maxischermi, box,
// pensiline dei distributori. Nella A in più i lampioni.
// Tutto nel sistema dei dati (z in alto): il gruppo va dentro il gruppo del mondo.
// - ogni sorgente ha un alone a terra (InstancedMesh additivo) e un punto luminoso (Points additivo): costano due chiamate;
// - poche luci vere (PointLight, numero fisso per non ricompilare gli shader) si spostano sulle sorgenti più vicine al
//   punto che si guarda: illuminano davvero asfalto, muri e auto attorno.
// - 09-12 (Gabriele: «le torri faro inondano l'asfalto di luce in modo fastidioso e totalmente irrealistico»): prima
//   ogni torre era un alone bianco additivo di ~77 m stampato a terra (sopra tutto, anche dove la luce non arriva) più
//   una PointLight da 450 che illuminava in tondo, anche dietro la torre: asfalto bianco bruciato. Ora le torri sono
//   PROIETTORI: SpotLight puntati davanti alla torre (mira), con calo fisico col quadrato della distanza e bordo morbido
//   del fascio; sotto le torri ~1/3 della luce del sole di mezzogiorno (sole 2,4: si guida bene, resta notte), più in là
//   cala. Pochi proiettori veri (numero fisso) sulle torri più vicine; le torri lontane lasciano a terra solo
//   un'impronta debole, che sparisce quando il proiettore vero la prende.
import * as THREE from 'three';
import { luciArredi } from './arredi.js';

const CALDA = '#ffcf8a', FREDDA = '#dfe9ff';
// proiettore di una torre: intensità (cd) ∝ H² (stessa luce a terra a ogni altezza) e alla larghezza del telaio (6 m = 1)
const E_TORRE = 1.1;                                   // illuminamento al centro del fascio (di giorno sole 2,4 + cielo 1,45)
const ANGOLO_TORRE = THREE.MathUtils.degToRad(52), PENOMBRA_TORRE = 1;   // penombra piena: la luce cala dal centro al bordo, niente disco
const IMPRONTA = 0.16;                                 // impronta a terra delle torri lontane (prima 0,88 su 77 m)
const intensitaTorre = (L) => { const h = L.h || 30, a = L.a ?? 1.2 * h, d2 = h * h + a * a; return E_TORRE * d2 / (h / Math.sqrt(d2)) * Math.max(0.6, (L.w || 6) / 6); };
/** la torre punta sulla pista che ha davanti: lungo «rot» il punto più vicino all'asse (fra 6 m e 2,2 H), se la pista passa
 *  entro 18 m da quella direzione; se no 1,2 H davanti. a = distanza in pianta dal fusto alla mira */
function miraSullaPista(L, asse) {
  const h = L.h || 30, d = L.dir || [1, 0], x0 = L.p[0] - d[0] * 1.2, y0 = L.p[1] - d[1] * 1.2;   // L.p è 1,2 m davanti al fusto
  let best = null;
  for (let t = 6; t <= 2.2 * h; t += 1) {
    const x = x0 + d[0] * t, y = y0 + d[1] * t; let m = Infinity;
    for (let i = 0; i < asse.length; i += 2) { const q = asse[i], dd = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (dd < m) m = dd; }
    if (!best || m < best[0]) best = [m, t];
  }
  const t = best && best[0] < 18 * 18 ? best[1] : 1.2 * h;
  L.a = t; L.mira = L.terra = [x0 + d[0] * t, y0 + d[1] * t];
}

/** sorgenti di luce della versione v: [{ p: [x, y, z], colore, raggio, forza }] */
export function luciNotte(dati, v, { lampioni = null, arredi = null } = {}) {
  const { circuito, comune, contesto, versioni, terreno } = dati, lv = versioni[v].livelli, out = [];
  const z = (x, y) => terreno.z(x, y);
  // lampioni (solo A: nella B non ci sono)
  if (v === 'A') for (const q of lampioni?.userData?.luci || []) out.push({ p: q, colore: CALDA, raggio: 16, forza: 1, tipo: 'lampione' });
  // semafori sopraelevati: lanterne
  for (const e of lv.portali?.elementi || []) if (e.xy) out.push({ p: [e.xy[0], e.xy[1], z(e.xy[0], e.xy[1]) + (e.h_m || 5.5)], colore: '#ffd9a8', raggio: 7, forza: 0.5, tipo: 'semaforo' });
  // maxischermi: luce davanti allo schermo
  for (const e of lv.arredi?.elementi || []) {
    if (e.classe !== 'maxischermo' || !e.punti?.length) continue;
    const a = THREE.MathUtils.degToRad(e.rot || 0), [x, y] = e.punti[0], w = e.larghezza || 6, q = e.quota ?? 3;
    out.push({ p: [x + Math.cos(a) * 3, y + Math.sin(a) * 3, z(x, y) + q + w * 0.28], colore: '#cfe0ff', raggio: 18, forza: 1.2, tipo: 'maxischermo' });
  }
  // 30-11: lampioni e torri faro messi nell'editor (arredi = elenco dell'anteprima dell'editor, se no quello del pacchetto)
  const asse = circuito.asse?.punti || [];
  for (const L of luciArredi(arredi || lv.arredi?.elementi || [], terreno)) { if (L.tipo === 'torre_faro' && asse.length) miraSullaPista(L, asse); out.push(L); }
  // box: neon dentro ogni box
  for (const b of comune?.livelli?.box?.volumi || []) {
    const R = b.anello; let cx = 0, cy = 0; for (const p of R) { cx += p[0] / R.length; cy += p[1] / R.length; }
    out.push({ p: [cx, cy, (b.base ?? z(cx, cy)) + 3.6], colore: FREDDA, raggio: 14, forza: 1.4, tipo: 'box' });
  }
  // pensiline dei distributori
  for (const D of circuito.distributori || []) {
    const pens = (contesto.pensiline || []).find((p) => p.id === D.pensilina); if (!pens) continue;
    let cx = 0, cy = 0; for (const p of pens.anello) { cx += p[0] / pens.anello.length; cy += p[1] / pens.anello.length; }
    out.push({ p: [cx, cy, (pens.base ?? z(cx, cy) + 5) - 0.3], colore: FREDDA, raggio: 20, forza: 1.4, tipo: 'distributore' });
  }
  return out;
}

let _tex = null;
function texAlone() {
  if (_tex) return _tex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  _tex = new THREE.CanvasTexture(c); return _tex;
}

export class Notte {
  /** sorgenti = luciNotte(); terreno per appoggiare gli aloni; nLuci = luci vere che si spostano */
  constructor(sorgenti, terreno, { nLuci = 8, nFari = 4 } = {}) {
    this.S = sorgenti; this.g = new THREE.Group(); this.g.name = 'notte'; this.g.visible = false;
    this.torri = sorgenti.map((L, i) => (L.tipo === 'torre_faro' ? i : -1)).filter((i) => i >= 0);
    const n = sorgenti.length;
    if (n) {
      // aloni a terra
      const geo = new THREE.PlaneGeometry(1, 1), mat = new THREE.MeshBasicMaterial({ map: texAlone(), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, vertexColors: false });
      const im = new THREE.InstancedMesh(geo, mat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
      sorgenti.forEach((L, i) => {
        const r = L.raggio * 1.6;
        const [ax, ay] = L.terra || L.p;                              // 30-11: le torri faro illuminano davanti a sé, non ai loro piedi
        if (L.tipo === 'torre_faro') {                                // 09-12: impronta del fascio (ellisse lungo la mira), debole
          const h = L.h || 30, d = L.dir || [1, 0];
          q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(d[1], d[0]));
          m.compose(p.set(ax, ay, terreno.z(ax, ay) + 0.2), q, s.set(h * 2.6, h * 2.0, 1)); q.identity();
        } else m.compose(p.set(ax, ay, terreno.z(ax, ay) + 0.2), q, s.set(r, r, 1));
        im.setMatrixAt(i, m);
        im.setColorAt(i, c.set(L.colore).multiplyScalar(L.tipo === 'torre_faro' ? IMPRONTA : 0.55 * L.forza));
      });
      im.computeBoundingSphere(); im.name = 'Aloni'; im.renderOrder = 3; this.g.add(im); this.aloni = im;
      // punti luminosi (lampade)
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
      sorgenti.forEach((L, i) => { pos.set(L.p, i * 3); c.set(L.colore); col.set([c.r, c.g, c.b], i * 3); });
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 1.6, map: texAlone(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
      pts.name = 'Lampade'; pts.renderOrder = 4; this.g.add(pts);
    }
    // luci vere, numero fisso
    this.luci = [];
    for (let i = 0; i < nLuci; i++) { const l = new THREE.PointLight(0xffffff, 0, 20, 1.6); l.visible = true; this.luci.push(l); this.g.add(l); }
    // 09-12: proiettori delle torri faro, numero fisso (non più di quante torri ci sono)
    this.fari = [];
    for (let i = 0; i < Math.min(nFari, this.torri.length); i++) {
      const l = new THREE.SpotLight(0xf4f7ff, 0, 0, ANGOLO_TORRE, PENOMBRA_TORRE, 2); this.g.add(l, l.target); this.fari.push(l);
    }
    this._t = 1;
  }
  accendi(on) { this.g.visible = on; for (const l of this.luci) l.intensity = on ? l.intensity : 0; }
  /** sposta le luci vere sulle sorgenti più vicine al punto (x, y) dei dati */
  aggiorna(x, y, dt = 1) {
    if (!this.g.visible) return;
    this._t += dt; if (this._t < 0.3) return; this._t = 0;
    // 30-11: le sorgenti grandi (torri faro) passano davanti ai lampioni: conta la distanza meno il raggio
    // 09-12: le torri hanno i loro proiettori: fuori dalle luci puntiformi
    const ord = this.S.map((L, i) => [L.tipo === 'torre_faro' ? Infinity : Math.hypot(L.p[0] - x, L.p[1] - y), i]).sort((a, b) => a[0] - b[0]);
    this.luci.forEach((l, k) => {
      const e = ord[k]; if (!e || e[0] > 260) { l.intensity = 0; return; }
      const L = this.S[e[1]]; l.position.set(L.p[0], L.p[1], L.p[2] - 0.4); l.color.set(L.colore);
      l.distance = L.raggio * 2.4; l.intensity = 45 * L.forza;
    });
    // proiettori sulle torri più vicine (alla zona che illuminano); le altre tengono l'impronta debole a terra
    if (!this.fari.length) return;
    const T = this.torri.map((i) => [Math.hypot(this.S[i].mira[0] - x, this.S[i].mira[1] - y), i]).sort((a, b) => a[0] - b[0]);
    const prese = new Set();
    this.fari.forEach((l, k) => {
      const e = T[k]; if (!e || e[0] > 700) { l.intensity = 0; return; }
      const L = this.S[e[1]], h = L.h || 30, zt = L.p[2] - h - 0.8; prese.add(e[1]);
      l.position.set(L.p[0], L.p[1], L.p[2] - 0.6); l.target.position.set(L.mira[0], L.mira[1], zt); l.target.updateMatrixWorld();
      l.color.set(L.colore); l.distance = h * 6; l.intensity = intensitaTorre(L);
    });
    if (this.aloni?.instanceColor) {
      const c = new THREE.Color();
      for (const i of this.torri) this.aloni.setColorAt(i, c.set(this.S[i].colore).multiplyScalar(prese.has(i) ? 0 : IMPRONTA));
      this.aloni.instanceColor.needsUpdate = true;
    }
  }
}

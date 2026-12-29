import * as THREE from 'three';

// Tasselli: le InstancedMesh che coprono tutto il comune (alberi, auto ferme, finestre, recinzioni…) erano un oggetto
// solo da 4 km, mai scartato dal frustum culling: si disegnava tutto anche alle spalle della camera.
// In guida si usano copie divise in riquadri di LATO metri, ognuna con la sua sfera d'ingombro: three scarta quelle fuori
// campo e quelle lontane si spengono o passano al modello leggero. In mappa resta l'oggetto intero (pochi draw call:
// coi tasselli la vista dall'alto ne faceva ~8000), col modello leggero quando la camera è alta.
// Si dividono solo le mesh pesanti (istanze × triangoli ≥ MIN_TRI) o con un modello leggero.
// Opzioni per mesh (userData dell'InstancedMesh originale):
//   lontano   geometria leggera usata oltre `cambio` metri (stesse matrici e colori di istanza)
//   cambio    distanza del cambio di modello (default 160 m)
//   maxGuida  in guida, oltre questa distanza il tassello si spegne (default 1100 m con modello leggero, sennò 600 m:
//             finestre, comignoli, pali oltre non si distinguono)
//   noTasselli  non dividere (mesh che cambiano le istanze a runtime)
// Dettagli delle facciate (detailRange): in ogni riquadro i pezzi stanno dal più grosso al più sottile (la seconda delle
// tre misure: lo spessore di una stecca, di una ringhiera) e si disegnano solo quelli che da lì fanno quasi un pixel (0,8):
// in un centro storico, a 100 m, l'80% dei pezzi era più sottile di un pixel, un milione di triangoli.
const LATO = 400, FINE = 80, MIN_TRI = 60000, QUOTA_MAPPA = 300;

/** un'InstancedMesh di n istanze con le matrici da scrivere tutte (instanceMatrix.array): il costruttore di three le
 *  riempie una a una con l'identità, ed era metà del tempo di un tassello di centro storico (250.000 pezzi) */
export function istanze(geometry, material, n) {
  const m = new THREE.InstancedMesh(geometry, material, 0);
  m.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16); m.count = n;
  return m;
}

// misure (m) che dividono i pezzi in classi, dalla più grossa; SOTTILE: distanza a cui un pezzo di un metro è 0,8 pixel
const CLASSI = [0.8, 0.4, 0.25, 0.16, 0.12, 0.09, 0.07, 0.055, 0.045, 0.038, 0.034, 0.03, 0.027, 0.024, 0.021, 0.019, 0.016, 0.012, 0], SOTTILE = 1600;
const lungo = (a, b) => Math.sqrt(a[b] * a[b] + a[b + 1] * a[b + 1] + a[b + 2] * a[b + 2]);   // Math.hypot costa dieci volte tanto
/** le istanze idx dalla più grossa alla più sottile, per classi: { idx, fino } (fino[c]: quante ce ne sono fino alla classe c) */
export function perSpessore(a, idx, dim) {
  const n = idx.length, classe = new Uint8Array(n), fino = new Uint32Array(CLASSI.length);
  for (let k = 0; k < n; k++) {
    const b = idx[k] * 16;
    const x = lungo(a, b) * dim.x, y = lungo(a, b + 4) * dim.y, z = lungo(a, b + 8) * dim.z;
    const s = Math.max(Math.min(x, y), Math.min(Math.max(x, y), z));   // quella di mezzo
    let c = 0; while (s < CLASSI[c]) c++;
    classe[k] = c; fino[c]++;
  }
  for (let c = 1; c < fino.length; c++) fino[c] += fino[c - 1];
  const posto = fino.map((_, c) => (c ? fino[c - 1] : 0)), out = new Array(n);
  for (let k = 0; k < n; k++) out[posto[classe[k]]++] = idx[k];
  return { idx: out, fino };
}
/** quante disegnarne a d metri: tutte le classi che hanno pezzi spessi almeno d / SOTTILE */
export function quante(fino, d, scala = 1) {
  const s = d / (SOTTILE * scala);
  let c = 0; while (c < CLASSI.length - 1 && CLASSI[c] > s) c++;
  return fino[c];
}

// un riquadro di dettagli con più di TANTI pezzi si divide in quattro, fino a PICCOLO metri: la distanza decide quali pezzi
// sono più sottili di un pixel, e in un riquadro largo un angolo vicino li teneva tutti (le stecche delle persiane di una
// piazza: 80.000 pezzi, un milione di triangoli); e una facciata sul retro resta nascosta per conto suo
const TANTI = 2500, PICCOLO = 14;
export function infittisci(idx, a, lato, out = []) {
  if (idx.length <= TANTI || lato / 2 < PICCOLO) { out.push(idx); return out; }
  for (const c of inRiquadri(idx, idx.length, a, lato / 2)) infittisci(c, a, lato / 2, out);
  return out;
}
/** le istanze idx (null: le prime n) divise in riquadri di `lato` metri: elenchi di numeri */
function inRiquadri(idx, n, a, lato) {
  const celle = new Map(); let k0 = null, c = null;
  for (let j = 0; j < n; j++) {
    const i = idx ? idx[j] : j, k = Math.floor(a[i * 16 + 12] / lato) * 1048576 + Math.floor(a[i * 16 + 14] / lato);
    if (k !== k0) { k0 = k; c = celle.get(k); if (!c) celle.set(k, (c = [])); }   // i pezzi di una finestra sono vicini
    c.push(i);
  }
  return celle.values();
}

const attaccato = (o, scene) => { while (o) { if (o === scene) return true; o = o.parent; } return false; };

/** la scatola di n istanze (tutte, o quelle di idx) dalle loro matrici: ognuna una palla della sua scala più grande */
export function scatolaIstanze(a, idx, n, reach, box) {
  box.makeEmpty(); const lo = box.min, hi = box.max;
  for (let k = 0; k < n; k++) {
    const b = (idx ? idx[k] : k) * 16;
    const s = reach * Math.sqrt(Math.max(a[b] ** 2 + a[b + 1] ** 2 + a[b + 2] ** 2, a[b + 4] ** 2 + a[b + 5] ** 2 + a[b + 6] ** 2, a[b + 8] ** 2 + a[b + 9] ** 2 + a[b + 10] ** 2));
    if (!s) continue;                              // emptied: it draws nothing, wherever it is
    const x = a[b + 12], y = a[b + 13], z = a[b + 14];
    if (x - s < lo.x) lo.x = x - s; if (y - s < lo.y) lo.y = y - s; if (z - s < lo.z) lo.z = z - s;
    if (x + s > hi.x) hi.x = x + s; if (y + s > hi.y) hi.y = y + s; if (z + s > hi.z) hi.z = z + s;
  }
  return box;
}
/** il gruppo del tassello che contiene la mesh (engine/occlusion.js: nascosto lui, i suoi riquadri non si provano) */
const tassello = (o) => { while (o.parent && !/^(tile|road belt) /.test(o.name)) o = o.parent; return o; };
/** accesi lei e tutto quello che la contiene */
const acceso = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
const copiaRighe = (da, a, idx, k) => { for (let j = 0, q = 0; j < idx.length; j++) for (let e = 0, p = idx[j] * k; e < k; e++) a[q++] = da[p++]; };

/** le istanze di una mesh nell'ordine dato (parti: [{ idx }, …]): matrici, colori e volumi, negli stessi array */
function* riordina(im, parti) {
  function* righe(a, k) {
    const b = new a.constructor(im.count * k); let q = 0, fatti = 0;
    for (const { idx } of parti) { for (const i of idx) for (let e = 0, p = i * k; e < k; e++) b[q++] = a[p++]; if ((fatti += idx.length * k) > 400000) { fatti = 0; yield; } }
    return b;
  }
  // a fette; ma scritte tutte insieme: a metà, un pezzo avrebbe il colore di un altro
  const M = yield* righe(im.instanceMatrix.array, 16), C = im.instanceColor && (yield* righe(im.instanceColor.array, 3)), V = im.userData.volumeIds && (yield* righe(im.userData.volumeIds, 1));
  im.instanceMatrix.array.set(M); im.instanceMatrix.needsUpdate = true;
  if (C) { im.instanceColor.array.set(C); im.instanceColor.needsUpdate = true; }
  if (V) im.userData.volumeIds.set(V);
}
/** la sfera di molte istanze dalla loro scatola: larga un po' di più, ma computeBoundingSphere di three su 280.000 pezzi
 *  era uno scatto di 30 ms */
export function sferaIstanze(im) {
  const g = im.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
  return (im.boundingSphere = scatolaIstanze(im.instanceMatrix.array, null, im.count, g.boundingSphere.radius + g.boundingSphere.center.length(), new THREE.Box3()).getBoundingSphere(new THREE.Sphere()));
}

/** nelle ombre i pezzi più sottili di un punto della loro mappa (circa 10 cm, engine/daylight.js) non lasciano niente: non
 *  si mandano (in una piazza erano due terzi del lavoro delle ombre, rifatte ogni 18 m) */
const OMBRA = CLASSI.indexOf(0.07);
function senzaSottili(hi, fino) {
  let tutti = 0;
  hi.onBeforeShadow = () => { tutti = hi.count; hi.count = Math.min(tutti, fino[OMBRA]); };
  hi.onAfterShadow = () => { hi.count = tutti; };
}

export class Tasselli {
  constructor() { this.accesi = [];   // i riquadri mostrati dall'ultimo aggiorna (engine/occlusion.js prova quelli)
    this.t = []; this.orig = []; this.coda = []; this.scala = 1; }   // scala: fattore sulle distanze (la qualità scelta, engine.js QUALITY)   // coda: mesh trovate e ancora da dividere

  /** cerca InstancedMesh nuove (anche dopo una rigenerazione) e le divide; toglie i tasselli staccati dalla scena */
  scansiona(scene) {
    if (this.coda.length || this.lavoro) return this.avanti(scene);
    this.t = this.t.filter((x) => attaccato(x.hi, scene));
    this.orig = this.orig.filter((x) => attaccato(x.im, scene));
    const da = [];
    const tri = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
    scene.traverse((o) => {
      if (!o.isInstancedMesh || o.userData.tassello || o.userData.diviso || o.userData.noTasselli || !o.parent) return;
      if (o.userData.lontano || o.count * tri(o.geometry) >= MIN_TRI || (o.userData.detailRange && o.count > 1200)) da.push(o);
    });
    this.coda = da;
    return this.avanti(scene);
  }
  /** divide le mesh in coda per qualche ms (tutte insieme, in un centro storico, erano uno scatto di 0,2 s); true se ne
   *  restano: chi chiama torna al prossimo frame */
  avanti(scene) {
    const t0 = performance.now();
    while (performance.now() - t0 < 5) {
      if (!this.lavoro) {
        const im = this.coda.pop(); if (!im) break;
        if (!im.userData.diviso && attaccato(im, scene)) this.lavoro = { im, passi: this.fette(im) };
      } else if (!attaccato(this.lavoro.im, scene) || this.lavoro.passi.next().done) this.lavoro = null;
    }
    return this.coda.length > 0 || !!this.lavoro;
  }
  /** le mesh trovate e non ancora divise */
  *inAttesa() { if (this.lavoro) yield this.lavoro.im; yield* this.coda; }

  dividi(im) { for (const _ of this.fette(im)); }
  /** divide una mesh; si ferma ogni pochi ms (una sola, nel centro di Brescia, sono 280.000 pezzi: era uno scatto di 0,16 s) */
  *fette(im) {
    const n = im.count, a = im.instanceMatrix.array, col = im.instanceColor;
    // a mesh already small (a tile of the engine, 250 m): a light one stays whole (cells only made more draw calls),
    // a heavy one (the details of the old centre of Brescia: 250k boxes a tile) in cells of FINE metres, so the
    // frustum leaves out what is behind and beside the car
    if (!im.boundingSphere) { if (n > 2000) sferaIstanze(im); else im.computeBoundingSphere(); yield; }
    const piccola = im.boundingSphere.radius < LATO * 0.75, pesante = n * ((im.geometry.index ? im.geometry.index.count : im.geometry.attributes.position.count) / 3) >= MIN_TRI;
    const lato = im.userData.detailRange ? 56 : piccola ? (pesante ? FINE : Infinity) : LATO;
    let celle = lato === Infinity ? [Array.from({ length: n }, (_, i) => i)] : [...inRiquadri(null, n, a, lato)];
    yield;
    if (im.userData.detailRange) { const larghe = celle; celle = []; for (const idx of larghe) { infittisci(idx, a, lato, celle); if (idx.length > 8000) yield; } }
    im.updateWorldMatrix(true, false);
    const g = new THREE.Group(); g.name = (im.name || 'istanze') + ' a tasselli';
    g.userData.copie = (im.userData.chioma || im.userData.trunk) ? 'chioma' : true;   // engine/tile-content.js gatherDetails: they go with the mesh
    g.position.copy(im.position); g.quaternion.copy(im.quaternion); g.scale.copy(im.scale);
    const U = im.userData, low = U.lontano, cambio = U.cambio ?? 160, maxG = U.maxGuida ?? (low ? 1100 : 600);
    const copia = (m) => {
      m.castShadow = im.castShadow; m.receiveShadow = im.receiveShadow; m.renderOrder = im.renderOrder;
      m.userData = { ...U, tassello: true }; m.layers.mask = im.layers.mask;
    };
    const mie = [], nuovi = [];
    if (!im.geometry.boundingSphere) im.geometry.computeBoundingSphere();
    const raggio = im.geometry.boundingSphere.radius + im.geometry.boundingSphere.center.length();
    const sottili = U.detailRange && !low;
    if (sottili && !im.geometry.boundingBox) im.geometry.computeBoundingBox();
    const dim = sottili && im.geometry.boundingBox.getSize(new THREE.Vector3());
    const parti = []; let visti = 0;
    for (const idx of celle) { parti.push(sottili ? perSpessore(a, idx, dim) : { idx, fino: null }); if ((visti += idx.length) > 20000) { visti = 0; yield; } }
    // i pezzi delle facciate in memoria una volta sola (erano 300 MB nel centro di Brescia, due volte): la mesh intera nell'ordine
    // dei riquadri, ogni riquadro una finestra sui suoi
    if (sottili) yield* riordina(im, parti);
    let da = 0;
    for (const { idx, fino } of parti) {
      const fin = da + idx.length, hi = istanze(im.geometry, im.material, sottili ? 0 : idx.length);
      if (sottili) { hi.instanceMatrix = new THREE.InstancedBufferAttribute(a.subarray(da * 16, fin * 16), 16); hi.count = idx.length; }
      else copiaRighe(a, hi.instanceMatrix.array, idx, 16);
      if (col) {
        hi.instanceColor = new THREE.InstancedBufferAttribute(sottili ? col.array.subarray(da * 3, fin * 3) : new Float32Array(idx.length * 3), 3);
        if (!sottili) copiaRighe(col.array, hi.instanceColor.array, idx, 3);
      }
      copia(hi);
      if (U.volumeIds) hi.userData.volumeIds = sottili ? U.volumeIds.subarray(da, fin) : Uint32Array.from(idx, i => U.volumeIds[i]);
      if (sottili) { sferaIstanze(hi); if (hi.castShadow) senzaSottili(hi, fino); } else hi.computeBoundingSphere();
      g.add(hi);
      let lo = null;
      if (low) {
        lo = new THREE.InstancedMesh(low, U.matLontano || im.material, 0); lo.count = idx.length;
        lo.instanceMatrix = hi.instanceMatrix; lo.instanceColor = hi.instanceColor;   // stessi buffer, niente copie
        copia(lo); lo.boundingSphere = hi.boundingSphere.clone(); lo.visible = false; g.add(lo);
      }
      const c = hi.boundingSphere.center.clone().applyMatrix4(im.matrixWorld);
      const box = scatolaIstanze(hi.instanceMatrix.array, null, idx.length, raggio, new THREE.Box3()).applyMatrix4(im.matrixWorld);
      nuovi.push({ hi, lo, c, r: hi.boundingSphere.radius, cambio, maxG: U.detailRange ?? maxG, fino, o: hi, box: low ? null : box, top: tassello(im) }); mie.push(nuovi[nuovi.length - 1]); da = fin;
      if ((visti += idx.length) > 20000) { visti = 0; yield; }
    }
    this.t.push(...nuovi); g.visible = false; im.parent.add(g);
    // static like what they copy: their matrices once, not at every frame (engine/tileset.js freeze)
    g.traverse((x) => { x.updateMatrix(); x.matrixAutoUpdate = false; }); g.updateMatrixWorld(true);
    im.userData.diviso = true;
    this.orig.push({ im, g, celle: mie, alto: im.geometry, low, cambio, fine: piccola && pesante,
      bounds: im.boundingSphere.clone().applyMatrix4(im.matrixWorld) });
  }

  /** in guida: tasselli, visibilità e modello per distanza dalla camera; in mappa: oggetti interi, leggeri se la camera è alta */
  aggiorna(pos, guida) {
    const k = this.scala;
    // At street height the orbit camera sees the same fine cells as the car.
    // From above keep whole tiles to limit draw calls.
    for (const o of this.orig) {
      const split = guida || (o.fine && o.bounds.distanceToPoint(pos) < 280);
      o.im.visible = !split; o.g.visible = split;
      if (!split && o.low) o.im.geometry = (pos.y > QUOTA_MAPPA || o.bounds.distanceToPoint(pos) > o.cambio * k) ? o.low : o.alto;
    }

    // in guida una mesh non ancora divisa aspetta spenta (pochi fotogrammi): intera sono tre milioni di triangoli
    for (const im of this.inAttesa()) if (im.userData.detailRange) im.visible = !guida;
    // solo i riquadri dei tasselli accesi: con molti tasselli completi sono migliaia, e si passano a ogni immagine
    this.accesi.length = 0;
    for (const o of this.orig) if (acceso(o.g)) for (const t of o.celle) {
      const d = t.fino && t.box ? t.box.distanceToPoint(pos) : Math.max(0, pos.distanceTo(t.c) - t.r);
      const vis = d < t.maxG * k;
      if (t.lo) { const vicino = d < t.cambio * k; t.hi.visible = vis && vicino; t.lo.visible = vis && !vicino; }
      else t.hi.visible = vis;
      if (vis && t.fino) { t.hi.count = quante(t.fino, d, k); if (!t.hi.count) t.hi.visible = false; }
      if (t.hi.visible) this.accesi.push(t);
    }
  }

  get numero() { return this.t.length; }
}

/** risoluzione adattiva: mentre la vista si muove punta ai 60 fps abbassando il pixel ratio, ma solo se serve davvero.
 *  - Il tempo di un frame è la media degli ultimi, senza i più lunghi: gli scatti di un tassello in costruzione sono
 *    lavoro del processore, meno pixel non li accorciano (prima bastavano quelli a sgranare l'immagine).
 *  - Dopo un calo si controlla che i frame siano più corti. Se non lo sono (processore lento, risparmio energetico che
 *    ferma il browser a 30 fps) l'immagine torna nitida e per RIPROVA ms non si abbassa più.
 *  - Mai sotto `min`: 1 pixel per punto sugli schermi densi, 0,8 sugli altri (a 0,6 l'immagine era sgranata).
 *  lento / veloce: ms per frame oltre i quali si abbassa, sotto i quali si rialza (19 e 17,6: ~52 fps, e il tetto del
 *  vsync a 60 Hz, dove i frame non dicono quanto margine c'è: si prova a rialzare). Un rialzo che fa rallentare torna al
 *  livello di prima, e si riprova dopo 8 s, poi 16, 32… fino a 2 minuti: a piedi, anche da fermi, la vista «si muove»
 *  sempre, e un tentativo ogni 8 s faceva lampeggiare l'immagine tra nitida e no.
 *  fermo(): la vista si è fermata, l'immagine torna piena (il motore la ridisegna una volta). */
const FRAME = 40, SCARTO = 0.15, RIPROVA = 20000, GIU = 0.2, SU = 0.1, ATTESA = 8000, ATTESA_MAX = 128000;
export class Risoluzione {
  constructor(renderer, max = Math.min(devicePixelRatio || 1, 1.5), min = Math.min(max, max >= 1.25 ? 1 : 0.8), { lento = 19, veloce = 17.6 } = {}) {
    this.r = renderer; this.max = max; this.min = min; this.pr = max; this.lento = lento; this.veloce = veloce;
    this.reset();
  }
  reset() {
    this.d = []; this.t = 0; this.ultimo = 0; this.mobile = this.max;   // mobile: il pixel ratio trovato in movimento
    this.alzato = -Infinity; this.tetto = Infinity; this.tettoT = 0;    // l'ultimo rialzo; il livello troppo lento, e quando
    this.attesa = ATTESA;                                               // ms prima di riprovare un livello troppo lento
    this.prova = null; this.inutile = -Infinity;                        // il calo da giudicare { pr, ms }; l'ultimo che non è servito
    this.set(this.max);
  }
  set(pr) { this.pr = Math.max(this.min, Math.min(this.max, pr)); if (Math.abs(this.r.getPixelRatio() - this.pr) > 0.01) this.r.setPixelRatio(this.pr); }
  /** un altro livello: i frame si contano da capo */
  passa(pr, ora) { this.set(pr); this.mobile = this.pr; this.d.length = 0; this.t = ora; }
  /** ms per frame degli ultimi FRAME, senza i più lunghi */
  media() { const s = [...this.d].sort((a, b) => a - b), n = Math.max(1, Math.ceil(s.length * (1 - SCARTO))); let t = 0; for (let i = 0; i < n; i++) t += s[i]; return t / n; }
  /** un frame disegnato mentre la vista si muove */
  frame() {
    const ora = performance.now(), d = this.ultimo ? ora - this.ultimo : 0; this.ultimo = ora;
    if (Math.abs(this.pr - this.mobile) > 0.001) this.passa(this.mobile, ora);   // riparte da dove era arrivata l'ultima volta
    if (!d || d > 250) return;                             // pausa (vista ferma, scheda in secondo piano): non conta
    this.d.push(d); if (this.d.length > FRAME) this.d.shift();
    if (ora - this.t < 700 || this.d.length < 15) return;  // decide al più ogni 0,7 s, su almeno 15 frame
    const ms = this.media(), P = this.prova;
    if (P) {
      if (ms < P.ms * 0.95) this.prova = null;             // il calo è servito
      else if (P.pr - this.pr > 0.35 || this.pr <= this.min + 0.01) {   // non sono i pixel: nitida
        this.prova = null; this.inutile = ora; this.passa(P.pr, ora); return;
      }
    }
    if (ms > this.lento && this.pr > this.min + 0.01) {
      if (ora - this.inutile < RIPROVA) return;
      if (ora - this.alzato < 3000) {                      // il rialzo di poco fa era troppo: com'era prima
        this.tetto = this.pr; this.tettoT = ora; this.alzato = -Infinity; this.attesa = Math.min(ATTESA_MAX, this.attesa * 2);
        this.passa(this.pr - SU, ora); return;
      }
      this.prova ||= { pr: this.pr, ms };
      this.passa(this.pr - GIU, ora);
    } else if (ms < this.veloce && this.pr < this.max - 0.01) {
      const pr = Math.min(this.max, this.pr + SU);
      if (pr < this.tetto - 0.01 || ora - this.tettoT > this.attesa) {
        if (this.alzato > 0) this.attesa = ATTESA;          // il rialzo di prima ha retto: il posto è più leggero
        this.prova = null; this.alzato = ora; this.passa(pr, ora);
      }
    }
  }
  /** la vista è ferma: l'immagine nitida; true se va ridisegnata */
  fermo() { this.ultimo = 0; if (this.pr >= this.max - 0.01) return false; this.set(this.max); return true; }
}

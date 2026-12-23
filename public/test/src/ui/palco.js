// Palco 3D della pagina dei record: il plastico della pista vera (gfx/plastico/) con l'auto del re che rifà il giro del
// record sulla sua traiettoria colorata dalla velocità (e il tuo giro accanto, verde). Si zooma fino a vedere la pista
// vera da vicino; sotto, tre tasti: play/pausa, velocità, mirino per seguire l'auto. Si disegna solo a pagina aperta.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { mappaPista } from '../gfx/plastico/mappa.js';
import { costruisciPlastico } from '../gfx/plastico/costruisci.js';
import { creaVisuale } from '../gfx/auto.js';

const VEL = [1, 2, 4];
const ICONE = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>',
  pausa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" fill="currentColor"/></svg>',
  mirino: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>',
};
// viola del giro più veloce, lo stesso dei settori e del cronometro in gara (style.css --s-viola)
const VIOLA = 0xc77dff, VERDE = 0x3ddc84, AZZURRO = 0x9fd0ff;
// auto ingrandite rispetto al plastico: da lontano si vedono, all'inseguimento stanno nella pista
const SCALA_AUTO = { orbita: 5, segui: 1.25 }, LUNGA = 4.6;

/** luci e ambiente comuni alle due scene */
function luci(scene, r, ombra, lato) {
  const sole = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sole.position.set(lato * 0.55, lato * 0.95, lato * 0.35);
  if (ombra) {
    sole.castShadow = true;
    Object.assign(sole.shadow.camera, { left: -lato, right: lato, top: lato, bottom: -lato, near: 1, far: lato * 4 });
    sole.shadow.mapSize.set(ombra, ombra); sole.shadow.bias = -0.0004; sole.shadow.normalBias = 0.04;
    sole.shadow.camera.updateProjectionMatrix();
  }
  const contro = new THREE.DirectionalLight(0x7fb0ff, 0.9);
  contro.position.set(-lato, lato * 0.4, -lato * 0.8);
  scene.add(sole, contro, new THREE.HemisphereLight(0xdfe8ff, 0x3a2f25, 0.75));
  const pm = new THREE.PMREMGenerator(r);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pm.dispose();
  return sole;
}

/** scia luminosa dietro all'auto: un nastro che si accorcia e sfuma */
class Scia {
  constructor(colore, larga = 0.45, n = 46) {
    this.n = n; this.p = []; this.acc = 0; this.larga = larga;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    const idx = [];
    for (let k = 0; k < n - 1; k++) idx.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
    g.setIndex(idx);
    this.c = new THREE.Color(colore);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.mesh.frustumCulled = false;
  }
  azzera() { this.p = []; }
  aggiungi(x, y, z, dt) {
    this.acc += dt;
    if (this.acc < 0.03 && this.p.length) { this.p[0] = [x, y, z]; } else { this.acc = 0; this.p.unshift([x, y, z]); if (this.p.length > this.n) this.p.pop(); }
    const P = this.mesh.geometry.attributes.position.array, C = this.mesh.geometry.attributes.color.array, m = this.p.length;
    for (let k = 0; k < this.n; k++) {
      const a = this.p[Math.min(k, m - 1)] || [x, y, z], b = this.p[Math.min(k + 1, m - 1)] || a;
      let dx = a[0] - b[0], dz = a[2] - b[2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const f = k < m ? 1 - k / this.n : 0, w = this.larga * f, y = this.larga * 0.3;
      P.set([a[0] - dz * w, a[1] + y, a[2] + dx * w, a[0] + dz * w, a[1] + y, a[2] - dx * w], k * 6);
      const i = f * f;
      C.set([this.c.r * i, this.c.g * i, this.c.b * i, this.c.r * i, this.c.g * i, this.c.b * i], k * 6);
    }
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.color.needsUpdate = true;
  }
}

export class PalcoRecord {
  /** el = contenitore (il canvas va dentro); trackDi(pista) = il Track di una pista voxel (per la sua mappa) */
  constructor(el, { trackDi } = {}) {
    this.el = el; this.trackDi = trackDi;
    this.telefono = document.body.classList.contains('tocco');
    this.canvas = document.createElement('canvas'); this.canvas.className = 'rp-tela';
    // la mappa prende dito, trascinamento e rotella solo a sinistra: dalla parte del record si scorre la pagina
    const scorri = document.createElement('div'); scorri.className = 'rp-scorri';
    el.prepend(this.canvas, scorri);
    try {
      this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { console.warn('palco dei record senza WebGL', e); this.r = null; return; }
    this.r.setPixelRatio(Math.min(devicePixelRatio, this.telefono ? 1.5 : 2));
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.toneMapping = THREE.AgXToneMapping; this.r.toneMappingExposure = 1.1;
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 1, 2000);
    this.sole = luci(this.scene, this.r, this.telefono ? 1024 : 2048, 80);
    // si naviga come nell'editor di Circuit Studio: sinistro sposta, destro gira, rotella verso il puntatore; col dito uno
    // sposta, due zoomano e girano. Finché non si tocca, il plastico gira piano da solo
    this.camera.position.set(0, 120, 200);
    this.ctl = new MapControls(this.camera, this.canvas);
    Object.assign(this.ctl, { enableDamping: true, dampingFactor: 0.12, maxPolarAngle: THREE.MathUtils.degToRad(86),
      zoomToCursor: true, screenSpacePanning: false, rotateSpeed: 0.6, autoRotate: true, autoRotateSpeed: 0.35 });
    this.ctl.addEventListener('start', () => { this.ctl.autoRotate = false; });
    // modo: orbita (libera) o segui (il centro della vista sta sull'auto e ruota con lei); volo = passaggio animato
    this.cam = { modo: 'orbita', volo: null, yaw: null };
    this.play = { t: -1, vel: 1, pausa: false };
    this.scalaAuto = SCALA_AUTO.orbita;
    this.comandi();
  }
  get ok() { return !!this.r; }

  /** sotto il plastico tre tasti: play/pausa, velocità del giro, mirino (segui l'auto) */
  comandi() {
    const h = document.createElement('div');
    h.className = 'rp-comandi';
    h.innerHTML = `<button data-h="play" aria-label="Pausa" title="Pausa">${ICONE.pausa}</button><button data-h="vel" title="Velocità del giro">×1</button><button data-h="mira" aria-label="Segui l'auto" title="Segui l'auto">${ICONE.mirino}</button>`;
    this.el.append(h);
    this.et = document.createElement('div'); this.et.className = 'rp-etichette'; this.el.append(this.et);
    const q = (k) => h.querySelector(`[data-h=${k}]`);
    this.H = { play: q('play'), vel: q('vel'), mira: q('mira'), box: h };
    this.H.play.onclick = () => {
      this.play.pausa = !this.play.pausa;
      this.H.play.innerHTML = this.play.pausa ? ICONE.play : ICONE.pausa;
      this.H.play.setAttribute('aria-label', this.play.pausa ? 'Riparti' : 'Pausa'); this.H.play.title = this.H.play.getAttribute('aria-label');
    };
    this.H.vel.onclick = () => { this.play.vel = VEL[(VEL.indexOf(this.play.vel) + 1) % VEL.length]; this.H.vel.textContent = `×${this.play.vel}`; };
    this.H.mira.onclick = () => this.segui(this.cam.modo !== 'segui');
  }
  /** mirino acceso: la vista vola dietro all'auto del re e la segue (si può girarle intorno e zoomare); spento: torna
   *  a tutto il plastico */
  segui(si) {
    const C = this.cam;
    C.modo = si ? 'segui' : 'orbita'; C.yaw = null;
    C.volo = { t: 0, c0: this.camera.position.clone(), t0: this.ctl.target.clone() };
    this.ctl.enabled = false; this.ctl.autoRotate = false; this.ctl.enablePan = !si;
    this.H.mira.classList.toggle('on', si);
  }
  /** distanza della telecamera che fa stare tutto il plastico nello schermo */
  distanza1() {
    const cam = this.camera, R = this.isola ? this.isola.raggio : 70;
    const fv = THREE.MathUtils.degToRad(cam.fov), fh = 2 * Math.atan(Math.tan(fv / 2) * cam.aspect);
    return (R / Math.sin(Math.min(fv, fh) / 2)) * 0.7;
  }
  /** la vista su tutto il plastico: [posizione, centro] */
  vistaIntera() {
    const d = this.distanza1(), y = this.isola?.ym || 0, az = 0.7, el = 0.62;
    return [new THREE.Vector3(Math.cos(az) * Math.cos(el) * d, y + Math.sin(el) * d, Math.sin(az) * Math.cos(el) * d), new THREE.Vector3(0, y, 0)];
  }
  /** dietro all'auto del re, alla distanza dell'inseguimento: [posizione, centro] */
  vistaAuto() {
    const re = this.re, lc = LUNGA * this.isola.S * SCALA_AUTO.segui, f = new THREE.Vector3(Math.cos(re.st.yaw), 0, Math.sin(re.st.yaw));
    const t = new THREE.Vector3(re.p.x, re.p.y + lc * 0.2, re.p.z);
    return [t.clone().addScaledVector(f, -lc * 5.2).add(new THREE.Vector3(0, lc * 1.9, 0)), t];
  }

  /** il plastico della pista (voce di app.piste; ver = versione dei pacchetti): il vecchio cade giù, il nuovo si posa
   *  appena ci sono i dati (quelli dei pacchetti arrivano dalla rete) */
  mostraPista(pista, ver = 'B') {
    const k = `${pista?.id}|${ver}`;
    if (!this.r || !pista || this.pistaId === k) return;
    this.pistaId = k;
    if (this.vecchia) { this.scene.remove(this.vecchia.isola.gruppo, this.vecchia.isola.nuvole); this.vecchia.isola.libera(); }   // cambi di fila
    if (this.isola) { this.vecchia = { isola: this.isola, t: 0 }; this.togliAuto(); this.isola = null; }
    this.el.classList.add('rp-carica');
    mappaPista(pista, this.trackDi, ver).then((M) => {
      if (this.pistaId !== k) return;
      this.isola = costruisciPlastico(M, { telefono: this.telefono });
      this.scene.add(this.isola.gruppo, this.isola.nuvole);
      this.tCostr = 0; this.play.t = -1; this.ombre = false;
      // vista nuova su tutto il plastico; si può andare dall'auto vista da vicino a due volte il plastico intero
      if (this.cam.modo === 'segui') this.segui(false);
      this.cam.volo = null; this.cam.daPosare = true; this.ctl.enabled = true; this.ctl.autoRotate = true;
      this.el.classList.remove('rp-carica');
      if (this.giroAtteso) { const g = this.giroAtteso; this.giroAtteso = null; this.mostraGiro(g.re, g.mio); }
    }).catch((e) => { console.warn('plastico della pista', pista.id, e); if (this.pistaId === k) this.el.classList.remove('rp-carica'); });
  }

  /** auto che rifà un giro sull'isola: { giro, spec, livrea, stile, nome, colore } */
  creaAuto(a, trasparente) {
    const vis = creaVisuale(a.spec, a.livrea, 1, { stile: a.stile, pbr: true, lontana: false, numeri: !trasparente });
    // il tuo giro: un fantasma verde, come il ghost in gara ma riconoscibile accanto al re
    if (trasparente) vis.group.traverse((o) => {
      if (!o.isMesh) return;
      const conv = (m) => { const c = m.clone(); c.transparent = true; c.opacity = 0.45; c.depthWrite = false; if (c.emissive) { c.emissive.set(0x2bd46f); c.emissiveIntensity = 0.55; } return c; };
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    });
    vis.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const colore = trasparente ? VERDE : a.veloce ? VIOLA : AZZURRO;
    const scia = new Scia(colore);
    this.scene.add(vis.group, scia.mesh);
    const et = document.createElement('div'); et.className = `rp-et-auto${trasparente ? ' tu' : a.veloce ? ' viola' : ''}`; et.textContent = a.nome || 'prova';
    this.et.append(et);
    return { ...a, vis, scia, et, st: {}, i: -1 };
  }
  togliAuto() {
    for (const k of ['re', 'mio']) {
      const a = this[k]; if (!a) continue;
      // i materiali del fantasma verde sono copie sue: vanno liberati a parte
      if (k === 'mio') a.vis.group.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((m) => m.dispose()); });
      this.scene.remove(a.vis.group, a.scia.mesh); a.vis.dispose?.(); a.scia.mesh.geometry.dispose(); a.scia.mesh.material.dispose(); a.et.remove();
      this[k] = null;
    }
    if (this.linea) { this.scene.remove(this.linea); this.linea.geometry.dispose(); this.linea = null; }
  }
  /** re = auto del giro da guardare; mio = il tuo giro (trasparente) o null */
  mostraGiro(re, mio = null) {
    if (!this.r) return;
    if (!this.isola) { this.giroAtteso = { re, mio }; return; }   // il plastico sta ancora arrivando
    this.togliAuto();
    this.re = this.creaAuto(re, false);
    this.mio = mio ? this.creaAuto(mio, true) : null;
    this.linea = this.nastro(re.giro);
    this.linea.visible = false;
    this.scene.add(this.linea);
    if (this.play.t > 0) this.play.t = 0;
  }

  /** traiettoria del giro sull'isola, colorata dalla velocità (rosso piano → verde → azzurro veloce) */
  nastro(giro) {
    const vel = giro.velocita(), vmin = Math.min(...vel), vmax = Math.max(...vel), pos = [], col = [], idx = [], c = new THREE.Color();
    // sulla linea vera del giro, larga un terzo della pista
    // da lontano è il segno del tracciato: almeno ~4 px anche sulle piste strette di città
    const w = Math.max(this.isola.larghezza * 0.42, 0.2), su = this.isola.larghezza * 0.05;
    let prev = null;
    for (let i = 0; i < giro.n; i += 2) {
      const p = this.isola.punto(giro.v(i, 2), giro.v(i, 3), giro.v(i, 4));
      if (prev) {
        let dx = p.x - prev.x, dz = p.z - prev.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const b = pos.length / 3;
        pos.push(p.x - dz * w, p.y + su, p.z + dx * w, p.x + dz * w, p.y + su, p.z - dx * w);
        c.setHSL((0.55 * (vel[i] - vmin)) / Math.max(1, vmax - vmin), 0.95, 0.55);
        col.push(c.r, c.g, c.b, c.r, c.g, c.b);
        if (b >= 2) idx.push(b - 2, b - 1, b, b - 1, b + 1, b);
      }
      prev = p;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.frustumCulled = false;
    return m;
  }

  /** muove un'auto al tempo t del suo giro; ritorna lo stato del giro */
  muovi(a, t, dt, now) {
    const st = a.giro.stato(t, a.st), p = this.isola.punto(st.x, st.y, st.z);
    const s = this.isola.S * this.scalaAuto;
    a.vis.group.scale.setScalar(s);
    a.vis.update({ x: p.x, y: p.y + this.isola.larghezza * 0.02, z: p.z, yaw: st.yaw, pitch: st.pitch, roll: st.roll, bankRoll: 0, wheelSpin: (a.ruote = (a.ruote || 0) + (st.kmh / 3.6 / 0.34) * dt), delta: st.delta, brake: 0, gear: 3, speed: st.kmh / 3.6, rpm: 6000, damage: 0 }, dt, now);
    a.scia.larga = 1.1 * s;            // larga come l'auto
    a.scia.aggiungi(p.x, p.y, p.z, dt);
    a.p = p;
    return st;
  }

  /** misura del canvas: lo rifà se è cambiato; ritorna [larghezza, altezza] in px CSS (0 se nascosto) */
  misura() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return [0, 0];
    const pr = this.r.getPixelRatio();
    if (this.canvas.width !== Math.floor(w * pr) || this.canvas.height !== Math.floor(h * pr)) this.r.setSize(w, h, false);
    return [w, h];
  }

  /** a ogni fotogramma, a pagina aperta */
  disegna(dt) {
    if (!this.r) return;
    const [W, H] = this.misura();
    if (!W) return;
    dt = Math.min(dt, 1 / 20);
    const now = performance.now() / 1000;
    this.el.classList.toggle('verticale', W / H < 0.9);
    this.costruzione(dt);
    this.giro(dt, now);
    this.telecamera(dt, W, H);
    if (this.isola) this.isola.nuvole.rotation.y += dt * 0.01;
    this.r.render(this.scene, this.camera);
    this.etichette(W, H);
  }

  /** isola nuova che si monta, vecchia che cade e sparisce; ombre accese a isola finita (prima cadrebbero male) */
  costruzione(dt) {
    if (this.isola) {
      this.tCostr += dt;
      this.isola.uniformi.uTempo.value = this.tCostr;
      if (!this.ombre && this.tCostr > this.isola.durata + 0.8) { this.ombre = true; this.isola.gruppo.traverse((o) => { if (o.isMesh && o.userData.ombra) o.castShadow = true; }); }
    }
    const V = this.vecchia;
    if (V) {
      V.t += dt;
      V.isola.gruppo.position.y -= 90 * V.t * dt; V.isola.nuvole.position.y -= 40 * V.t * dt;
      if (V.t > 0.9) { this.scene.remove(V.isola.gruppo, V.isola.nuvole); V.isola.libera(); this.vecchia = null; }
    }
  }

  /** avanza il giro (riparte da capo dopo una pausa al traguardo) */
  giro(dt, now) {
    const re = this.re;
    if (!re || !this.isola || this.tCostr < this.isola.durata) return;
    if (this.play.t < 0) { this.play.t = 0; this.linea.visible = true; }
    if (!this.play.pausa) this.play.t += dt * this.play.vel;
    const fine = Math.max(re.giro.durata, this.mio?.giro.durata || 0) + 1.5;
    if (this.play.t > fine) { this.play.t = 0; re.scia.azzera(); this.mio?.scia.azzera(); }
    this.muovi(re, this.play.t, dt, now);
    if (this.mio) this.muovi(this.mio, this.play.t, dt, now);
  }

  /** la vista: libera (MapControls), all'inseguimento dell'auto, o in volo fra le due */
  telecamera(dt, W, H) {
    const C = this.cam, cam = this.camera, ctl = this.ctl, segui = C.modo === 'segui' && !!this.re?.p && !!this.isola;
    cam.aspect = W / H;
    // il plastico a sinistra, nella metà dove si muove (a destra c'è il re e si scorre); in verticale un po' in alto (sotto ci sono il re e i comandi)
    cam.setViewOffset(W, H, W / H >= 1.25 ? W * 0.2 : 0, W / H < 0.9 ? H * 0.1 : 0, W, H);
    cam.updateProjectionMatrix();
    // la prima vista di un plastico nuovo si calcola qui, con la forma vera dello schermo
    if (C.daPosare && this.isola) {
      C.daPosare = false;
      const [p0, t0] = this.vistaIntera();
      cam.position.copy(p0); ctl.target.copy(t0);
      ctl.minDistance = LUNGA * this.isola.S * SCALA_AUTO.segui * 1.5; ctl.maxDistance = this.distanza1() * 2;
    }
    if (C.volo) {
      const [p1, t1] = segui ? this.vistaAuto() : this.vistaIntera();
      C.volo.t = Math.min(1, C.volo.t + dt / 0.9);
      const e = C.volo.t * C.volo.t * (3 - 2 * C.volo.t);
      cam.position.lerpVectors(C.volo.c0, p1, e); ctl.target.lerpVectors(C.volo.t0, t1, e); cam.lookAt(ctl.target);
      if (C.volo.t >= 1) { C.volo = null; ctl.enabled = true; }
    } else {
      if (segui) {
        // il centro della vista va dietro all'auto; la telecamera si sposta con lui e gira con la sua direzione
        const re = this.re, lc = LUNGA * this.isola.S * SCALA_AUTO.segui, d = new THREE.Vector3(re.p.x, re.p.y + lc * 0.2, re.p.z).sub(ctl.target);
        ctl.target.add(d); cam.position.add(d);
        if (C.yaw != null) {
          const o = cam.position.clone().sub(ctl.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), -(re.st.yaw - C.yaw));
          cam.position.copy(ctl.target).add(o);
        }
        C.yaw = re.st.yaw;
      }
      ctl.update(dt);
    }
    this.sopraTerra();
    // le auto sono ingrandite da lontano (si vedono) e a grandezza vera da vicino (stanno nella pista)
    const dist = cam.position.distanceTo(ctl.target), z = dist / this.distanza1();
    this.scalaAuto += (SCALA_AUTO.segui + (SCALA_AUTO.orbita - SCALA_AUTO.segui) * THREE.MathUtils.smoothstep(z, 0.04, 0.6) - this.scalaAuto) * (1 - Math.exp(-dt * 6));
    // la traiettoria colorata segna la pista da lontano; da vicino sparisce (si vede la pista vera)
    if (this.linea) {
      const o = (this.linea.material.opacity += (0.9 * THREE.MathUtils.smoothstep(z, 0.12, 0.35) - this.linea.material.opacity) * (1 - Math.exp(-dt * 4)));
      this.linea.visible = this.play.t >= 0 && o > 0.02;
    }
    cam.near = Math.max(0.004, Math.min(1, dist * 0.02)); cam.far = Math.max(2000, dist * 4);
    cam.updateProjectionMatrix();
  }

  /** la telecamera non passa sotto il terreno (sta almeno mezza auto sopra) e il centro della vista non ci affonda */
  sopraTerra() {
    const I = this.isola; if (!I) return;
    const c = this.camera.position, t = this.ctl.target, m = LUNGA * I.S * SCALA_AUTO.segui * 0.5;
    const h = I.quota(c.x, c.z); if (c.y < h + m) c.y = h + m;
    const ht = I.quota(t.x, t.z); if (t.y < ht) t.y = ht;
  }

  /** nomi sopra le auto (il re sopra, tu sotto: vicini non si coprono) */
  etichette(W, H) {
    const v = new THREE.Vector3();
    for (const a of [this.re, this.mio]) {
      if (!a) continue;
      const vis = a.p && this.play.t >= 0;
      if (vis) v.set(a.p.x, a.p.y + (a === this.mio ? 0 : LUNGA * this.isola.S * this.scalaAuto * 0.4), a.p.z).project(this.camera);
      const dentro = vis && v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1;
      a.et.style.opacity = dentro ? 1 : 0;
      if (dentro) a.et.style.transform = `translate(${((v.x + 1) / 2) * W}px, ${((1 - v.y) / 2) * H}px) translate(-50%, ${a === this.mio ? '90%' : '-100%'})`;
    }
  }
}

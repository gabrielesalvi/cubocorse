// Scena da vetrina (luci e riflessi): fotografa le miniature e mostra i modelli da girare.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function libera(o) { o.traverse((x) => { x.geometry?.dispose(); for (const m of [x.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } }); }

class Studio {
  constructor() {
    this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.r.toneMapping = THREE.NeutralToneMapping; this.r.toneMappingExposure = 0.92;
    this.scena = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(this.r);
    this.scena.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
    const luce = new THREE.DirectionalLight(0xffffff, 1.9); luce.position.set(-2.5, 4, 5);
    const taglio = new THREE.DirectionalLight(0xbfd4ff, 0.9); taglio.position.set(4, 1, 1.5);
    this.scena.add(luce, taglio);
    this.cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
  }
  /** i telefoni reggono pochi disegni 3D aperti insieme: chi ha finito lo libera */
  chiudi() { this.scena.environment.dispose(); this.r.dispose(); this.r.forceContextLoss(); }
  /** i metalli vivono di riflessi: vogliono più ambiente della vernice, che invece si sbiadisce */
  scatta(o) { this.scena.environmentIntensity = o.userData.metallo ? 1.5 : 0.6; this.r.render(this.scena, this.cam); }
  inquadra(w, h, raggio) {
    const v = THREE.MathUtils.degToRad(this.cam.fov / 2), a = w / h;
    this.cam.aspect = a; this.cam.position.set(0, 0, raggio / Math.sin(Math.min(v, Math.atan(Math.tan(v) * a)))); this.cam.lookAt(0, 0, 0); this.cam.updateProjectionMatrix();
  }
}

let foto = null;
export function chiudiStudio() { foto?.chiudi(); foto = null; }
/** miniatura (indirizzo dati) di un modello, girato di yaw e pitch; il modello poi si libera */
export function fotografa(o, { lato = 160, raggio = 1.05, yaw = 0, pitch = 0 } = {}) {
  foto ||= new Studio();
  o.rotation.set(pitch, yaw, 0, 'XYZ');
  foto.r.setPixelRatio(1); foto.r.setSize(lato, lato, false); foto.inquadra(lato, lato, raggio);
  foto.scena.add(o); foto.scatta(o); foto.scena.remove(o);
  const u = foto.r.domElement.toDataURL('image/png');
  libera(o);
  return u;
}

/** un solo modello vivo per volta: si trascina per girarlo, il quadro si sposta nel contenitore che lo chiede */
export class Vetrina {
  constructor() {
    this.s = new Studio(); this.yaw = this.meta = 0; this.pitch = 0; this.vy = 0; this.o = null; this.dove = null;
    const c = this.c = this.s.r.domElement; c.className = 'modello'; c.tabIndex = 0; c.setAttribute('role', 'img');
    c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); this.presa = [e.clientX, e.clientY]; this.vy = 0; };
    c.onpointermove = (e) => { if (!this.presa) return; const dx = e.clientX - this.presa[0], dy = e.clientY - this.presa[1]; this.presa = [e.clientX, e.clientY];
      this.vy = dx * 0.011; this.yaw += this.vy; this.meta = this.yaw; this.pitch = Math.max(-1.1, Math.min(1.1, this.pitch + dy * 0.009)); this.sveglia(); };
    c.onpointerup = c.onpointercancel = () => { this.presa = null; this.sveglia(); };
    c.onkeydown = (e) => { const d = { ArrowLeft: -0.3, ArrowRight: 0.3 }[e.key]; if (d) { this.meta += d; e.stopPropagation(); this.sveglia(); } };
    this.occhio = new ResizeObserver(() => this.sveglia()); this.occhio.observe(c);
  }
  mostra(o, dove, { raggio = 1.1, yaw = 0, pitch = 0, da = yaw, nome = '' } = {}) {
    if (this.o) { this.s.scena.remove(this.o); libera(this.o); }
    this.o = o; this.raggio = raggio; this.s.scena.add(o);
    if (this.dove !== dove) { dove.append(this.c); this.dove = dove; }
    const fermo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.yaw = fermo ? yaw : da; this.meta = yaw; this.pitch = pitch; this.vy = 0; this.c.setAttribute('aria-label', nome);
    this.sveglia();
  }
  chiudi() { cancelAnimationFrame(this.raf); this.raf = 1; this.occhio.disconnect(); if (this.o) libera(this.o); this.o = null; this.s.chiudi(); this.c.remove(); }
  /** cambia modello senza toccare il verso in cui lo si sta guardando */
  sostituisci(o) { this.s.scena.remove(this.o); libera(this.o); this.o = o; this.s.scena.add(o); this.sveglia(); }
  gira() { this.meta = (Math.round(this.meta / Math.PI) + 1) * Math.PI; this.pitch = 0; this.sveglia(); }
  sveglia() { if (!this.raf) this.raf = requestAnimationFrame(() => this.quadro()); }
  quadro() {
    this.raf = 0;
    const w = this.dove?.clientWidth, h = this.dove?.clientHeight;
    if (!this.o || !w || !h) return;
    if (!this.presa) { if (Math.abs(this.vy) > 0.002) { this.yaw += this.vy; this.vy *= 0.94; this.meta = this.yaw; } else this.yaw += (this.meta - this.yaw) * 0.1; }
    this.s.r.setPixelRatio(Math.min(2, devicePixelRatio)); this.s.r.setSize(w, h, false); this.s.inquadra(w, h, this.raggio);
    this.o.rotation.set(this.pitch, this.yaw, 0, 'XYZ');
    this.s.scatta(this.o);
    if (!this.presa && (Math.abs(this.vy) > 0.002 || Math.abs(this.meta - this.yaw) > 0.002)) this.sveglia();
  }
}

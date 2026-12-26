// La scena del menu: l'auto scelta sulla griglia, da girare col dito o col mouse, e la telecamera che passa alla gara.
import * as THREE from 'three';

const FERMO = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ora = () => performance.now();
const morbido = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
const FORZA = 260, ENTRATA = 750, ARRIVO = 1300, VOLO = 1.5;

export class Scena {
  constructor(app) { this.app = app; this.giro = 0; this.arrivo = 0; this.entrata = this.lampo = -1e9; this.partita = false; }

  /** un faretto dalla parte della telecamera: in griglia l'auto sta spesso all'ombra delle tribune e i colori non si vedono */
  aggiungiLuce(M) { const L = new THREE.SpotLight(0xfff1dc, FORZA, 26, 0.5, 0.7, 1.6); M.scene.add(L, L.target); M.faretto = L; }
  /** in gara il faretto si spegne del tutto: una luce in più si pagherebbe a ogni fotogramma */
  luce(on) { if (this.app.mondo?.faretto) this.app.mondo.faretto.visible = on; }
  /** cambiando numero di luci cambiano gli shader: quelli della gara si preparano nel menu, se no il VIA si ferma ad aspettarli */
  async preparaGara() {
    const M = this.app.mondo;
    if (!M?.faretto || M.garaPronta) return;
    M.garaPronta = true; M.faretto.visible = false;
    let p; try { p = M.compilaAsync(); } finally { M.faretto.visible = this.app.mode === 'menu'; }
    try { await p; } catch (e) { console.warn('shader della gara', e); }
  }

  /** aggancia il trascinamento: di lato gira l'auto */
  ascolta(el) {
    let presa = null;
    el.addEventListener('pointerdown', (e) => { presa = { x: e.clientX, id: e.pointerId }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => { if (presa?.id === e.pointerId) { this.giro -= ((e.clientX - presa.x) / innerWidth) * 4.5; presa.x = e.clientX; } });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { presa = null; });
  }

  /** da che lato guardare: davanti, dalla parte dove batte la luce */
  lato() {
    const w = this.app.mondo, d = w.env?.lightDir || w.env?.sunDir || w.cielo?.dir, p = this.app.player;
    return !d || -Math.sin(p.yaw) * d.x + Math.cos(p.yaw) * d.z >= 0 ? 1 : -1;
  }
  angolo() { return this.lato() * 0.6 - this.giro + (FERMO ? 0 : Math.sin(ora() / 5200) * 0.05); }

  /** a ogni fotogramma del menu, dopo che le auto sono al loro posto */
  aggiorna(cam, casa) {
    const p = this.app.player, tel = innerHeight < 520, W = innerWidth, H = innerHeight;
    this.entra(p);
    const arr = FERMO ? 1 : 1 - (1 - Math.min(1, (ora() - this.arrivo) / ARRIVO)) ** 3, a = p.yaw + this.angolo(), d = (tel ? 8.9 : 8.4) + (1 - arr) * 16;
    cam.up.set(0, 1, 0);
    cam.position.set(p.x + Math.cos(a) * d, p.y + 1.75 + (1 - arr) * 9, p.z + Math.sin(a) * d);
    cam.lookAt(p.x, p.y + 0.55, p.z); cam.fov = 40; cam.aspect = W / H;
    // l'auto sta un po' sopra al suo nome, e sul telefono a sinistra della colonna della gara
    if (casa) cam.setViewOffset(W, H, W * (tel ? 0.025 : 0), H * (tel ? 0 : -0.06), W, H); else cam.clearViewOffset();
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    this.avversari(cam, p);
    this.punta(cam, p);
  }
  /** gli avversari scelti, dal più vicino; nessuno nel time trial né davanti all'obiettivo */
  avversari(cam, p) {
    const { race, visuals, settings: s } = this.app;
    race.cars.map((c, k) => [Math.hypot(c.x - p.x, c.z - p.z), c, k]).filter((x) => x[1] !== p).sort((x, y) => x[0] - y[0])
      .forEach(([, c, k], i) => { visuals[k].group.visible = s.modo === 'gara' && i < s.nAuto - 1 && Math.hypot(c.x - cam.position.x, c.z - cam.position.z) > 5; });
  }
  /** l'auto appena scelta arriva da dietro e si ferma sulla sua piazzola */
  entra(p) {
    const t = Math.min(1, (ora() - this.entrata) / ENTRATA), g = this.app.pVis?.group, d = FERMO ? 0 : 15 * (1 - t) ** 3;
    if (g && d) { g.position.x -= Math.cos(p.yaw) * d; g.position.z -= Math.sin(p.yaw) * d; }
  }
  punta(cam, p) {
    const L = this.app.mondo.faretto;
    if (!L) return;
    const a = Math.atan2(cam.position.z - p.z, cam.position.x - p.x) + 0.45;
    L.position.set(p.x + Math.cos(a) * 9, p.y + 6.5, p.z + Math.sin(a) * 9); L.target.position.set(p.x, p.y + 0.3, p.z);
    L.intensity = FORZA * (1 + (FERMO ? 0 : 1.6 * Math.exp(-(ora() - this.lampo) / 160)));          // colore nuovo: un lampo
    L.updateMatrixWorld(); L.target.updateMatrixWorld();
  }

  /** VIA: la telecamera del menu si toglie di mezzo; dalla griglia (non dal time trial, che parte lanciato) vola dietro all'auto */
  parti(cam, vola) {
    cam.clearViewOffset(); this.luce(false);
    this.partita = vola && !FERMO; this.giro0 = this.angolo(); this.giro = 0;
  }
  /** inquadratura dei primi istanti di gara, fra quella del menu e quella di guida; restituisce come rimettere quella di guida */
  volo(cam, p, t) {
    if (!this.partita) return null;
    if (t >= VOLO) { this.partita = false; return null; }
    const k = morbido(t / VOLO), pos = cam.position.clone(), q = cam.quaternion.clone(), fov = cam.fov;
    // si gira intorno all'auto per la via più corta, senza passarci attraverso
    const dx = pos.x - p.x, dz = pos.z - p.z, fine = Math.atan2(dz, dx), da = p.yaw + this.giro0, giro = Math.atan2(Math.sin(fine - da), Math.cos(fine - da));
    const a = da + giro * k, d = 8.4 + (Math.hypot(dx, dz) - 8.4) * k;
    cam.position.set(p.x + Math.cos(a) * d, p.y + 1.75 + (pos.y - p.y - 1.75) * k + Math.sin(k * Math.PI) * 1.6, p.z + Math.sin(a) * d);
    cam.up.set(0, 1, 0); cam.lookAt(p.x, p.y + 0.55, p.z); cam.quaternion.slerp(q, k * k);
    cam.fov = 40 + (fov - 40) * k; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    return () => { cam.position.copy(pos); cam.quaternion.copy(q); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
  }
}

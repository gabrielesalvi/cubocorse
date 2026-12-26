// Comandi del telefono (fase 2b, 22-11-2026; fase 2e, 23-11). Sterzo e pedali si scelgono separatamente nel menu e si
// combinano come si vuole (decisione di Gabriele, 23-11):
//  - sterzo «tasti»: sinistra e destra sotto il pollice sinistro, con la stessa rampa della tastiera;
//  - sterzo «leva»: leva analogica che nasce dove appoggi il pollice nella metà sinistra (formule in leve.js);
//  - sterzo «inclinazione»: il telefono in orizzontale fa da volante (angolo laterale rispetto alla gravità, quindi funziona
//    sia tenendolo dritto sia quasi piatto). Centro tarato da solo in griglia e con il tasto ⊙, angolo pieno regolabile,
//    filtro contro il tremolio della mano;
//  - pedali «tasti»: freno e gas a forma di pedale sotto il pollice destro (con l'inclinazione il freno va a sinistra);
//  - pedali «cursore»: barra verticale a destra, sopra la tacca gas e sotto freno, dosabili (posizione assoluta).
// Dopo il via, mentre si tocca lo schermo, i comandi diventano semitrasparenti e le scritte dei pedali spariscono; tornano
// del tutto visibili quando si tolgono le mani (23-11, Gabriele).
// Gas automatico e freno automatico (src/sim/pedali.js) si accendono a parte, con tutte le combinazioni.
// Produce lo stesso pacchetto della tastiera e del controller (Input.sample in main.js), col tipo 'telefono': in classifica
// un solo simbolo per il telefono, qualunque sia il comando (23-11). I tasti seguono il dito: si scivola da sinistra a destra.
import { PedaliAutomatici } from '../sim/pedali.js';
import { MODELLO } from '../sim/car.js';
import { LEVA, CURSORE, raggioLeva, leggiLeva, leggiCursore, posizioneCursore } from './leve.js';

const $id = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);
/** dispositivo col tocco (telefono, tablet); ?tocco=1 / ?tocco=0 per le prove */
export const DISPOSITIVO_TOCCO = Q.get('tocco') ? Q.get('tocco') === '1'
  : (matchMedia('(pointer: coarse)').matches && (navigator.maxTouchPoints || 0) > 0);
const MANI_VIA = 0.4;      // s senza dita sullo schermo prima che i comandi tornino del tutto visibili

// Pedali disegnati come piastre sportive: vetro scuro con le asole, barra colorata in fondo e un livello che sale dal basso
// quanto il pedale è premuto davvero (anche col gas o il freno automatico). Il gas è stretto e alto, il freno largo.
// I colori e le sfumature stanno nel <svg> nascosto (DEFS), una volta sola per tutti i pedali.
const asole = (x, y0, n, w, passo) => Array.from({ length: n }, (_, k) => `<rect class="asola" x="${x}" y="${y0 + k * passo}" width="${w}" height="5" rx="2.5"/>`).join('');
const DEFS = `<svg class="tdefs" width="0" height="0" aria-hidden="true"><defs>
  <linearGradient id="tc-vetro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a404a" stop-opacity=".78"/><stop offset="1" stop-color="#101318" stop-opacity=".82"/></linearGradient>
  <linearGradient id="tc-gas" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#3bd16f" stop-opacity=".85"/><stop offset="1" stop-color="#3bd16f" stop-opacity=".35"/></linearGradient>
  <linearGradient id="tc-freno" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff3b2f" stop-opacity=".85"/><stop offset="1" stop-color="#ff3b2f" stop-opacity=".35"/></linearGradient>
  <clipPath id="tc-cgas"><path d="M11 3h48a6 6 0 0 1 6 6l-3 106a8 8 0 0 1-8 8H16a8 8 0 0 1-8-8L5 9a6 6 0 0 1 6-6z"/></clipPath>
  <clipPath id="tc-cfreno"><rect x="3" y="3" width="90" height="104" rx="16"/></clipPath></defs></svg>`;
const SVG_GAS = `<svg class="psvg" viewBox="0 0 70 126" aria-hidden="true"><path class="piastra" d="M11 3h48a6 6 0 0 1 6 6l-3 106a8 8 0 0 1-8 8H16a8 8 0 0 1-8-8L5 9a6 6 0 0 1 6-6z"/>
  <rect class="livello" clip-path="url(#tc-cgas)" x="0" y="0" width="70" height="126" fill="url(#tc-gas)"/>${asole(19, 30, 7, 32, 11)}<rect class="accento" x="18" y="110" width="34" height="5" rx="2.5"/></svg>`;
const SVG_FRENO = `<svg class="psvg" viewBox="0 0 96 110" aria-hidden="true"><rect class="piastra" x="3" y="3" width="90" height="104" rx="16"/>
  <rect class="livello" clip-path="url(#tc-cfreno)" x="0" y="0" width="96" height="110" fill="url(#tc-freno)"/>${asole(16, 36, 5, 28, 11)}${asole(52, 36, 5, 28, 11)}<rect class="accento" x="20" y="94" width="56" height="5" rx="2.5"/></svg>`;
// icone dei tasti in SVG: i simboli ◀ ▶ su iPhone diventano emoji
const ico = (d) => `<svg class="tico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICONE = {
  sx: ico('<path d="M15.5 4.5 8 12l7.5 7.5"/>'), dx: ico('<path d="M8.5 4.5 16 12l-7.5 7.5"/>'),
  pausa: ico('<rect class="pieno" x="6" y="5" width="4" height="14" rx="1.2"/><rect class="pieno" x="14" y="5" width="4" height="14" rx="1.2"/>'),
  visuale: ico('<rect x="2" y="6" width="14" height="12" rx="2.5"/><path d="M16 10.5 22 7v10l-6-3.5"/>'),
  recupera: ico('<path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4"/><path d="M4 3.5v4.5h4.5"/>'),
  centra: ico('<circle cx="12" cy="12" r="8"/><circle class="pieno" cx="12" cy="12" r="2.2"/>'),
};

export class Telefono {
  constructor(app) {
    this.app = app;
    this.attivo = DISPOSITIVO_TOCCO;
    this.ultimoTocco = this.attivo ? 1 : 0;     // finché non si usa la tastiera, sul telefono guidano i tocchi
    this.tasti = { sx: false, dx: false, gas: false, freno: false, mano: false };
    this.puntatori = new Map();                  // pointerId → { k: tasto, x, y } (ultima posizione nota del dito)
    this.leva = { id: null, ox: 0, oy: 0, x: 0, y: 0, valore: 0, filtro: 0 };
    this.cursore = { id: null, u: CURSORE.tacca, gas: 0, freno: 0, fg: 0, ff: 0, x: 0, y: 0 };
    this.sblocchi = 0;                           // dita «perse» ripulite (04-12, iPad: tasti rimasti premuti)
    this.steer = 0; this.thr = 0; this.brk = 0;
    this.incl = { grezzo: 0, filtro: 0, centro: 0, segno: 0, ok: false, tempo: 0 };
    this.ped = null; this._race = null;
    this._senzaMani = 99;                        // s dall'ultima volta che c'era un dito sui comandi
    document.body.classList.toggle('tocco', this.attivo);
    if (this.attivo) this._costruisci();
    this.aggiornaSchema();
  }

  get s() { return this.app.settings; }
  /** sterzo: 'tasti' | 'leva' | 'inclinazione' (telComandi = nome di prima del 23-11, per chi aveva già scelto) */
  get sterzo() { const v = this.s.telSterzo || (this.s.telComandi === 'inclinazione' ? 'inclinazione' : 'tasti'); return ['tasti', 'leva', 'inclinazione'].includes(v) ? v : 'tasti'; }
  /** pedali: 'tasti' | 'cursore' */
  get pedali() { return this.s.telPedali === 'cursore' ? 'cursore' : 'tasti'; }
  get schema() { return this.sterzo; }          // compatibilità (prove e misura)
  get tipo() { return 'telefono'; }
  /** guidano i tocchi? (sul telefono sì, finché non si preme un tasto della tastiera dopo l'ultimo tocco) */
  inUso() { return this.attivo && this.ultimoTocco >= this.app.input.ultimaTastiera; }
  /** quante dita stanno sui comandi di guida */
  get dita() { return this.puntatori.size + (this.leva.id !== null ? 1 : 0) + (this.cursore.id !== null ? 1 : 0); }

  // ------------------------------------------------------------------ schermo
  _costruisci() {
    const hud = $id('hud');
    const el = document.createElement('div');
    el.id = 'tocco';
    el.innerHTML = `${DEFS}
      <div class="tz tsx" data-zona="sx">
        <button class="tt sterzo" data-k="sx" aria-label="Sinistra">${ICONE.sx}</button><button class="tt sterzo" data-k="dx" aria-label="Destra">${ICONE.dx}</button>
        <button class="tt pedale freno freno-sx" data-k="freno" aria-label="Freno">${SVG_FRENO}<span class="etichetta">FRENO</span></button>
      </div>
      <div class="zleva" aria-label="Leva dello sterzo"></div>
      <div class="leva riposo" aria-hidden="true"><div class="lbase"><i class="lfreccia">${ICONE.sx}</i><i class="lfreccia">${ICONE.dx}</i></div><div class="lpomo"></div></div>
      <div class="tz tdx" data-zona="dx">
        <button class="tt mano" data-k="mano" aria-label="Freno a mano">FRENO<br>A MANO</button>
        <button class="tt pedale freno freno-dx" data-k="freno" aria-label="Freno">${SVG_FRENO}<span class="etichetta">FRENO</span></button>
        <button class="tt pedale gas" data-k="gas" aria-label="Gas">${SVG_GAS}<span class="etichetta">GAS</span></button>
      </div>
      <div class="zcursore" aria-label="Gas e freno">
        <div class="cbarra"><div class="cgas"></div><div class="cfreno"></div><div class="ctacca"></div><div class="cpomo"></div>
          <span class="etichetta csu">GAS</span><span class="etichetta cgiu">FRENO</span></div>
      </div>
      <div class="tbar">
        <button class="tb" data-azione="pausa" aria-label="Pausa">${ICONE.pausa}</button>
        <button class="tb" data-azione="visuale" aria-label="Cambia visuale">${ICONE.visuale}</button>
        <button class="tb" data-azione="recupera" aria-label="Rimetti in pista">${ICONE.recupera}</button>
        <button class="tb solo-incl" data-azione="centra" aria-label="Centra lo sterzo">${ICONE.centra}</button>
      </div>`;
    hud.appendChild(el);
    this.el = el;
    const segna = () => { this.ultimoTocco = performance.now(); };
    // tasti: ogni dito resta legato al tasto sotto di lui, anche scivolando dentro la stessa zona
    for (const z of el.querySelectorAll('.tz')) {
      const trova = (x, y) => {
        let best = null, bd = Infinity;
        for (const b of z.querySelectorAll('.tt')) {
          if (!b.offsetParent) continue;          // nascosto dallo schema
          const r = b.getBoundingClientRect();
          const dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom), d = dx * dx + dy * dy;
          if (d < bd) { bd = d; best = b; }
        }
        return bd < 60 * 60 ? best : null;       // fino a 60 px fuori dal tasto conta ancora
      };
      const metti = (e) => {
        const b = trova(e.clientX, e.clientY);
        if (b) this.puntatori.set(e.pointerId, { k: b.dataset.k, x: e.clientX, y: e.clientY }); else this.puntatori.delete(e.pointerId);
        this._ricalcola();
      };
      z.addEventListener('pointerdown', (e) => { e.preventDefault(); segna(); try { z.setPointerCapture(e.pointerId); } catch { /* niente */ } metti(e); });
      z.addEventListener('pointermove', (e) => { if (this.puntatori.has(e.pointerId) || e.buttons) metti(e); });
      const via = (e) => { this.puntatori.delete(e.pointerId); this._ricalcola(); };
      z.addEventListener('pointerup', via); z.addEventListener('pointercancel', via); z.addEventListener('lostpointercapture', via);
    }
    // leva: nasce sotto il pollice, un dito solo
    const zl = el.querySelector('.zleva'), L = this.leva;
    zl.addEventListener('pointerdown', (e) => {
      e.preventDefault(); segna();
      // 04-12: un dito nuovo prende la leva anche se ne risulta già uno (su iPad l'alzata del dito vecchio può non
      // arrivare mai: prima la leva restava bloccata e ignorava i tocchi nuovi)
      if (L.id !== null && L.id !== e.pointerId) this.sblocchi++;
      try { zl.setPointerCapture(e.pointerId); } catch { /* niente */ }
      Object.assign(L, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY, valore: 0 });
      this._muoviLeva(e.clientX);
    });
    zl.addEventListener('pointermove', (e) => { if (e.pointerId === L.id) { L.y = e.clientY; this._muoviLeva(e.clientX); } });
    const viaLeva = (e) => { if (e.pointerId === L.id) this._viaLeva(); };
    zl.addEventListener('pointerup', viaLeva); zl.addEventListener('pointercancel', viaLeva); zl.addEventListener('lostpointercapture', viaLeva);
    // cursore: conta l'altezza del dito lungo la barra, ovunque si tocchi nella zona
    const zc = el.querySelector('.zcursore'), C = this.cursore;
    const muoviC = (e) => {
      const r = el.querySelector('.cbarra').getBoundingClientRect();
      C.x = e.clientX; C.y = e.clientY;
      C.u = posizioneCursore(e.clientY, r.top, r.bottom);
      const v = leggiCursore(C.u), zona = v.gas > 0 ? 1 : v.freno > 0 ? -1 : 0;
      if (C.zona !== undefined && zona !== C.zona) this.vibra(8);   // passata la tacca: un colpetto (Android)
      C.zona = zona; C.gas = v.gas; C.freno = v.freno;
      this._disegnaCursore();
    };
    zc.addEventListener('pointerdown', (e) => {
      e.preventDefault(); segna();
      if (C.id !== null && C.id !== e.pointerId) this.sblocchi++;      // 04-12: come la leva, l'ultimo dito comanda
      try { zc.setPointerCapture(e.pointerId); } catch { /* niente */ }
      C.id = e.pointerId; C.zona = undefined; muoviC(e);
    });
    zc.addEventListener('pointermove', (e) => { if (e.pointerId === C.id) muoviC(e); });
    const viaC = (e) => { if (e.pointerId === C.id) this._viaCursore(); };
    zc.addEventListener('pointerup', viaC); zc.addEventListener('pointercancel', viaC); zc.addEventListener('lostpointercapture', viaC);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const b of el.querySelectorAll('.tb')) {
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); segna(); this._azione(b.dataset.azione); });
    }
    addEventListener('resize', () => this._disegnaLeva());
    // 04-12 (iPad): se il sistema si prende un dito (gesti dal bordo, Dock, Centro di Controllo, gesti a 4-5 dita,
    // notifiche, multitasking) Safari a volte non manda né pointerup né pointercancel e gas/freno restano premuti.
    // Gli eventi touch portano l'elenco completo delle dita ancora sullo schermo: a ogni tocco si confronta con le
    // dita che crediamo giù e si tolgono quelle che non ci sono più. Uscendo dalla pagina si rilascia tutto.
    const verifica = (e) => this._verificaDita(e.touches);
    for (const t of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(t, verifica, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.rilascia(); });
    addEventListener('blur', () => this.rilascia());
    addEventListener('pagehide', () => this.rilascia());
    // inclinazione: gravità vista dal telefono
    addEventListener('devicemotion', (e) => this._moto(e));
    // il permesso ai sensori su iPhone va chiesto dentro un tocco: lo chiede il pulsante VIA
    $id('go')?.addEventListener('click', () => this.chiediPermesso(), true);
    this._disegnaLeva(); this._disegnaCursore();
  }

  get raggio() { return raggioLeva(innerHeight, this.s.telLeva || 'media'); }

  _muoviLeva(x) {
    const L = this.leva, r = leggiLeva(L.ox, x, this.raggio);
    const prima = L.valore;
    L.ox = r.ox; L.x = x; L.valore = r.valore;
    if (navigator.vibrate && prima !== 0 && Math.sign(r.valore) !== Math.sign(prima)) this.vibra(6);   // ripassata dal centro
    this._disegnaLeva();
  }

  /** leva: a riposo un cerchio tenue in basso a sinistra; col pollice giù base e pomello sotto il dito */
  _disegnaLeva() {
    const el = this.el?.querySelector('.leva');
    if (!el) return;
    const L = this.leva, R = this.raggio, att = L.id !== null;
    const cx = att ? L.ox : Math.max(R + 24, innerWidth * 0.16), cy = att ? L.oy : innerHeight - Math.max(R + 30, innerHeight * 0.3);
    el.classList.toggle('riposo', !att);
    el.style.cssText = `--r:${R}px;left:${cx}px;top:${cy}px`;
    const dx = att ? Math.max(-R, Math.min(R, L.x - L.ox)) : 0;
    el.querySelector('.lpomo').style.transform = `translate(calc(-50% + ${dx}px), -50%)`;
  }

  _disegnaCursore() {
    const el = this.el?.querySelector('.cbarra');
    if (!el) return;
    const C = this.cursore;
    el.style.setProperty('--g', C.gas.toFixed(3));
    el.style.setProperty('--f', C.freno.toFixed(3));
    el.style.setProperty('--u', C.u.toFixed(3));
    el.classList.toggle('attivo', C.id !== null);
  }

  /** toglie le dita che crediamo giù ma che non sono più sullo schermo (touches = elenco completo del browser) */
  _verificaDita(touches) {
    if (!this.dita) return;
    const pos = Array.from(touches || [], (t) => [t.clientX, t.clientY]);
    const presente = (x, y) => pos.some(([tx, ty]) => (tx - x) ** 2 + (ty - y) ** 2 < 90 * 90);
    let tolti = 0;
    for (const [id, p] of this.puntatori) if (!presente(p.x, p.y)) { this.puntatori.delete(id); tolti++; }
    const L = this.leva, C = this.cursore;
    if (L.id !== null && !presente(L.x, L.y)) { this._viaLeva(); tolti++; }
    if (C.id !== null && !presente(C.x, C.y)) { this._viaCursore(); tolti++; }
    if (tolti) { this.sblocchi += tolti; this._ricalcola(); }
  }

  /** rilascia tutti i comandi (pagina nascosta, pausa, cambio gara) */
  rilascia() {
    if (!this.el) return;
    this.puntatori.clear(); this._ricalcola();
    if (this.leva.id !== null) this._viaLeva();
    if (this.cursore.id !== null) this._viaCursore();
  }

  _viaLeva() { const L = this.leva; L.id = null; L.valore = 0; this._disegnaLeva(); }
  _viaCursore() { const C = this.cursore; C.id = null; C.gas = 0; C.freno = 0; C.u = CURSORE.tacca; this._disegnaCursore(); }

  _ricalcola() {
    const t = { sx: false, dx: false, gas: false, freno: false, mano: false };
    for (const p of this.puntatori.values()) t[p.k] = true;
    this.tasti = t;
    if (this.el) for (const b of this.el.querySelectorAll('.tt')) b.classList.toggle('giu', !!t[b.dataset.k]);
  }

  _azione(a) {
    const app = this.app, I = app.input;
    if (a === 'pausa') { if (app.mode === 'race') app.setPause(!app.paused); }
    else if (a === 'visuale') I.handlers.KeyC?.();
    else if (a === 'recupera') I.handlers.KeyR?.();
    else if (a === 'centra') { this.centra(); app.hud.message('STERZO CENTRATO', 900); }
  }

  /** schema e opzioni dal menu: cosa si vede sullo schermo */
  aggiornaSchema() {
    const B = document.body.classList, st = this.sterzo, pe = this.pedali;
    for (const k of ['tasti', 'leva', 'inclinazione']) B.toggle(`ster-${k}`, st === k);
    for (const k of ['tasti', 'cursore']) B.toggle(`ped-${k}`, pe === k);
    B.toggle('tel-incl', st === 'inclinazione');                 // righe del menu solo per l'inclinazione
    B.toggle('tel-gas-auto', !!this.s.telGas);
    B.toggle('tel-freno-auto', !!this.s.telFreno);
    this._disegnaLeva();
  }

  // ------------------------------------------------------------------ inclinazione
  async chiediPermesso() {
    if (!this.attivo || this.sterzo !== 'inclinazione') return;
    try {
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        const r = await DeviceMotionEvent.requestPermission();
        if (r !== 'granted') this.app.hud?.message?.('INCLINAZIONE NON PERMESSA: USA LEVA O TASTI', 2600);
      }
    } catch { /* niente */ }
  }

  _moto(e) {
    const g = e.accelerationIncludingGravity;
    if (!g || g.x == null) return;
    // gravità nelle coordinate dello schermo (x a destra, y in alto, z verso chi guarda), secondo come è girato
    const ang = ((screen.orientation && screen.orientation.angle) ?? (typeof window.orientation === 'number' ? window.orientation : 0)) * Math.PI / 180;
    const c = Math.cos(ang), s = Math.sin(ang);
    const sx = g.x * c - g.y * s, sy = g.x * s + g.y * c, sz = g.z || 0;
    const n = Math.hypot(sx, sy, sz);
    if (n < 4) return;
    // la specifica dà la reazione alla gravità (verso l'alto); qualche browser la dà al contrario. Tenendo il telefono
    // normalmente (schermo verso chi guarda o verso l'alto) la reazione ha y e z positivi: da lì si capisce il verso
    if (!this.incl.segno && Math.abs(sy + sz) > 3) this.incl.segno = Math.sign(sy + sz);
    const k = this.incl.segno || 1;
    const giuX = -k * sx / n;                               // componente laterale del «giù»: >0 = inclinato a destra
    this.incl.grezzo = Math.asin(Math.max(-1, Math.min(1, giuX)));
    this.incl.ok = true;
  }

  centra() { this.incl.centro = this.incl.filtro; }

  _sterzoIncl(dt) {
    const I = this.incl;
    I.filtro += (I.grezzo - I.filtro) * Math.min(1, dt / 0.06);           // filtro: ~60 ms
    const pieno = ((this.s.telSens || 22) * Math.PI) / 180, morto = 1.5 * Math.PI / 180;
    let a = I.filtro - I.centro;
    a = Math.sign(a) * Math.max(0, Math.abs(a) - morto);
    const x = Math.max(-1, Math.min(1, a / (pieno - morto)));
    return Math.sign(x) * Math.pow(Math.abs(x), 1.2);
  }

  // ------------------------------------------------------------------ pacchetto per la fisica
  leggi(dt, speed) {
    const app = this.app, race = app.race, car = app.player, T = this.tasti, L = this.leva, C = this.cursore;
    if (race !== this._race) { this._race = race; this.rilascia(); this.ped = race && car ? new PedaliAutomatici(car, race.lineaPer(car)) : null; if (race && !race.started) this.centra(); }
    if (race && !race.started && this.sterzo === 'inclinazione') this.centra();      // in griglia il centro segue il telefono
    let steer;
    if (this.sterzo === 'inclinazione' && this.incl.ok) steer = this._sterzoIncl(dt);
    else if (this.sterzo === 'leva') {
      // leva: valore analogico con un filtro corto; dito alzato → al centro in ~0,1 s
      if (L.id !== null) L.filtro += (L.valore - L.filtro) * Math.min(1, dt / LEVA.filtro);
      else L.filtro -= Math.sign(L.filtro) * Math.min(Math.abs(L.filtro), LEVA.ritorno * dt);
      steer = L.filtro;
    } else {
      // tasti: stessa rampa della tastiera (Input.sample in main.js)
      const target = (T.dx ? 1 : 0) - (T.sx ? 1 : 0), S = MODELLO.sterzo;
      const rate = target === 0 ? 6.5 : (Math.sign(target) !== Math.sign(this.steer) && this.steer !== 0 ? S.inverti : S.su / (1 + speed / S.v0));
      const d = target - this.steer;
      steer = this.steer + Math.sign(d) * Math.min(Math.abs(d), rate * dt);
    }
    this.steer = steer;
    let throttle, brake, gasDito, frenoDito;
    if (this.pedali === 'cursore') {
      // cursore: dosato dal dito, con un filtro corto; dito alzato → niente
      const k = Math.min(1, dt / CURSORE.filtro);
      C.fg = C.gas > 0 ? C.fg + (C.gas - C.fg) * k : 0;       // uscendo dalla zona del gas il gas si taglia subito
      C.ff = C.freno > 0 ? C.ff + (C.freno - C.ff) * k : 0;     // (e così il freno)
      throttle = this.thr = C.fg; brake = this.brk = C.ff;
      gasDito = C.fg > 0.02; frenoDito = C.ff > 0.02;
    } else {
      // pedali a schermo: digitali con la stessa morbidezza della tastiera
      this.thr += ((T.gas ? 1 : 0) - this.thr) * Math.min(1, dt * (T.gas ? 7 : 12));
      this.brk += ((T.freno ? 1 : 0) - this.brk) * Math.min(1, dt * (T.freno ? 9 : 14));
      throttle = this.thr; brake = this.brk; gasDito = T.gas; frenoDito = T.freno;
    }
    if (this.ped && race?.started && (this.s.telGas || this.s.telFreno)) {
      const p = this.ped.calcola(!!this.s.telGas, !!this.s.telFreno, gasDito ? throttle : 0, frenoDito ? brake : 0);
      throttle = p.throttle; brake = p.brake;
    }
    return { steer, throttle, brake, handbrake: T.mano };
  }

  /** comandi semitrasparenti e scritte nascoste dopo il via mentre si tocca; tutto visibile a mani ferme (23-11) */
  _vista(dt) {
    if (!this.el) return;
    const race = this.app.race, via = !!(race && race.started && this.app.mode === 'race');
    this._senzaMani = this.dita ? 0 : this._senzaMani + dt;
    const mani = via && this._senzaMani < MANI_VIA;
    if (mani !== this._mani) { this._mani = mani; this.el.classList.toggle('mani', mani); }
  }

  /** quanto sono premuti davvero gas e freno (anche in automatico): il livello colorato dentro i pedali */
  _livelli(car) {
    if (!this.el || !car) return;
    if (!this._ped) this._ped = { gas: [...this.el.querySelectorAll('.tt.gas')], freno: [...this.el.querySelectorAll('.tt.freno')], g: -1, f: -1 };
    const P = this._ped, g = Math.round((car.throttle || 0) * 20) / 20, f = Math.round((car.brake || 0) * 20) / 20;
    if (g !== P.g) { P.g = g; for (const b of P.gas) b.style.setProperty('--p', g); }
    if (f !== P.f) { P.f = f; for (const b of P.freno) b.style.setProperty('--p', f); }
  }

  /** a ogni fotogramma: vista dei comandi; brevi impulsi sui cordoli e fuori pista (Android) */
  frame(dt, car, guida) {
    this._vista(dt);
    this._livelli(car);
    if (!guida || !car || !this.inUso() || !navigator.vibrate) return;
    this._vt = (this._vt || 0) - dt;
    if (this._vt > 0) return;
    if (car.onKerb && car.speed > 8) { this.vibra(14); this._vt = 0.11; }
    else if (car.offroad >= 2 && car.speed > 5) { this.vibra(10); this._vt = 0.2; }
  }

  /** vibrazione leggera (Android; iPhone non la permette) */
  vibra(ms) { if (this.attivo && navigator.vibrate) try { navigator.vibrate(ms); } catch { /* niente */ } }
}


// ------------------------------------------------------------------ app sulla schermata Home (fase 2d)
const UA = navigator.userAgent;
const IPHONE = /iPhone|iPod/.test(UA);
// 25-11 (Gabriele): anche iPad (Safari su iPad si presenta come un Mac: lo si riconosce dallo schermo touch)
const IPAD = /iPad/.test(UA) || (/Macintosh/.test(UA) && (navigator.maxTouchPoints || 0) > 1);
// browser dentro le app (link aperti da Instagram, Facebook, Messenger, LinkedIn, TikTok, Snapchat, Line, app Google):
// lì «Aggiungi alla schermata Home» non c'è, prima bisogna aprire la pagina in Safari. WhatsApp e Telegram usano la
// vista di Safari, che non si distingue da Safari: per loro vale la riga «se non lo vedi» dell'avviso.
const DENTRO_APP = /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|musical_ly|BytedanceWebview|Snapchat|Line\/|GSA\//.test(UA);
const COME_APP = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
const CHIAVE_AVVISO_HOME = 'cubo-corse-avviso-home';

/**
 * service worker (il telefono tiene i file del gioco, versione nel nome della cache), pulsante «Installa» su Android,
 * istruzioni per la schermata Home su iPhone e iPad (una volta, si chiudono con ✕; dai browser dentro le app ogni volta,
 * con «apri in Safari»)
 */
export function preparaApp(versione) {
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register(`sw.js?v=${encodeURIComponent(versione + '-d216366')}`).catch((e) => console.warn('service worker', e));
  document.body.classList.toggle('come-app', COME_APP);
  const header = document.querySelector('#barra .icone');
  if (!header || COME_APP) return;
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    let b = document.getElementById('binstalla');
    if (!b) {
      b = document.createElement('button'); b.id = 'binstalla'; b.className = 'link minstalla'; b.textContent = 'Installa l\'app';
      b.title = 'Cubo Corse sulla schermata Home: si apre a schermo intero e funziona anche senza rete';
      header.prepend(b);
    }
    b.onclick = async () => { try { e.prompt(); await e.userChoice; } catch { /* niente */ } b.remove(); };
  });
  let visto = false;
  try { visto = localStorage.getItem(CHIAVE_AVVISO_HOME) === '1'; } catch { /* niente */ }
  if ((IPHONE || IPAD) && (DENTRO_APP || !visto)) {
    const d = document.createElement('div'); d.id = 'avvisohome';
    const condividi = '<svg viewBox="0 0 20 24" width="14" height="17" aria-hidden="true"><path d="M10 2v13M5 7l5-5 5 5M3 11v10h14V11" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
    d.innerHTML = DENTRO_APP
      ? `<span>Per giocare a <b>schermo intero</b>: apri questa pagina <b>in Safari</b> (menu <b>···</b> → <b>Apri in Safari</b> o <b>Apri nel browser</b>), poi tocca <b>Condividi</b> ${condividi} e <b>Aggiungi alla schermata Home</b>.</span><button aria-label="Chiudi">✕</button>`
      : `<span>Per giocare a <b>schermo intero</b>: tocca <b>Condividi</b> ${condividi} e poi <b>Aggiungi alla schermata Home</b>. Se non lo vedi, apri prima la pagina in Safari.</span><button aria-label="Chiudi">✕</button>`;
    d.querySelector('button').onclick = () => { d.remove(); try { localStorage.setItem(CHIAVE_AVVISO_HOME, '1'); } catch { /* niente */ } };
    document.querySelector('#menu .m-avvisi').append(d);
  }
}

const VERTICALE = matchMedia('(orientation: portrait) and (pointer: coarse)');
/** avviso «Gira lo schermo» (#ruota, lo mostra il CSS): col pulsante dove il browser sa girare da solo (Android), anche
 *  con la rotazione bloccata. verticale() viene chiamata quando si gira in verticale: la gara va in pausa */
export function avvisoRuota(verticale) {
  VERTICALE.addEventListener('change', () => { if (VERTICALE.matches) verticale(); });
  const b = document.querySelector('#ruota button');
  b.hidden = IPHONE || IPAD || !screen.orientation?.lock || !document.documentElement.requestFullscreen;
  b.onclick = async () => {
    try { if (!document.fullscreenElement && !COME_APP) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); }
    catch { b.hidden = true; }
  };
}
export const inVerticale = () => VERTICALE.matches;

/** Android nel browser: al VIA schermo intero e blocco in orizzontale (su iPhone Safari non si può: serve l'app sulla Home) */
export function schermoIntero() {
  if (!DISPOSITIVO_TOCCO || COME_APP || IPHONE || document.fullscreenElement || !document.documentElement.requestFullscreen) return;
  document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    .then(() => screen.orientation?.lock?.('landscape').catch(() => {}))
    .catch(() => {});
}

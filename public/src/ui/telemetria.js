// Telemetria di un tuo ghost, a tutta pagina sopra la pagina dei record. A sinistra la mappa col giro colorato dove dai gas
// e dove freni, sotto i numeri del giro; a destra tre grafici lungo i metri del giro: velocità, pedali (gas sopra la linea,
// freno sotto), sterzo. Un cursore solo per tutto: si muove col mouse o col dito sui grafici o sulla mappa, con le frecce,
// o col play (il giro scorre col suo tempo). Zoom sui settori, con la rotella o col doppio clic per tornare al giro intero.
// I dati vengono da ui/telemetriadati.js.
import { datiTelemetria, indiceA, valoreA, piuVicino } from './telemetriadati.js';
import { fmt } from './ui.js';
import { esc, fmtSett } from './record.js';

// colori: provati per chi non distingue rosso e verde (gas chiaro, freno scuro; e gas sopra la linea, freno sotto)
const COL = { vel: '#338ced', gas: '#4fdc7c', freno: '#e0302a', sterzo: '#d28e05', rilascio: '#7d8794', testo: '#f3f4f6', mut: '#9aa3ae', griglia: 'rgba(255,255,255,.07)', fondo: '#12151c' };
const ZOOM_MIN = 120;               // m: il tratto più corto che si può guardare
const VELOCITA_PLAY = [1, 2, 4];
const PANNELLI = [{ k: 'vel', nome: 'Velocità', quota: 0.42 }, { k: 'pedali', nome: 'Pedali', quota: 0.33 }, { k: 'sterzo', nome: 'Sterzo', quota: 0.25 }];
const MARGINE = { sx: 50, dx: 14, su: 24, giu: 22, fra: 18 };

export class Telemetria {
  constructor() {
    this.el = document.createElement('div');
    this.el.id = 'telemetria';
    this.el.className = 'tele';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Telemetria del giro');
    document.body.appendChild(this.el);
    this.ro = new ResizeObserver(() => this.ridisegna(true));
    window.addEventListener('keydown', (e) => this.tasto(e), true);
  }
  get aperta() { return this.el.classList.contains('show'); }

  /** g = ghost { canali?, dati, tempo, auto, comando, data }; info = { pista (voce dell'elenco), nome, modalita, chi } */
  apri(g, info) {
    this.D = datiTelemetria(g, info.pista);
    this.pista = info.pista;
    this.x0 = 0; this.x1 = this.D.lunghezza;
    this.cur = 0; this.play = false; this.velPlay = 0;
    this.el.innerHTML = this.html(g, info);
    this.el.classList.add('show');
    this.graf = this.el.querySelector('.tl-graf'); this.mappa = this.el.querySelector('.tl-mappa'); this.lettura = this.el.querySelector('.tl-lettura');
    this.collega();
    this.ro.disconnect();
    this.ro.observe(this.graf.parentElement); this.ro.observe(this.mappa.parentElement);
    this.ridisegna(true);
    if (!matchMedia('(pointer: coarse)').matches) this.el.querySelector('.tl-chiudi').focus();   // da tastiera Invio chiude; col dito niente contorno
  }
  chiudi() {
    this.play = false;
    this.ro.disconnect();
    this.el.classList.remove('show');
    this.el.innerHTML = '';
  }

  html(g, info) {
    const D = this.D, R = D.riepilogo, pc = (x) => (x == null ? '—' : `${Math.round(x * 100)}%`);
    const meta = [g.auto, g.comando, (g.data || '').slice(0, 10).split('-').reverse().join('-')].filter(Boolean).map(esc).join(' · ');
    const legenda = D.pedali
      ? `<span><i style="background:${COL.gas}"></i>Gas</span><span><i style="background:${COL.freno}"></i>Freno</span><span><i style="background:${COL.rilascio}"></i>Rilascio</span>`
      : '<span class="tl-scala"><i></i>Velocità: lenta → veloce</span>';
    return `<div class="tl-box">
      <header class="tl-testa">
        <div class="tl-tit"><small>Telemetria · ${info.modalita === 'gara' ? 'Gara' : 'Time trial'}${info.chi ? ` · ${esc(info.chi)}` : ''}</small><b>${esc(info.nome)}</b></div>
        <div class="tl-tempo">${fmt(g.tempo ?? D.durata)}</div>
        <div class="tl-meta">${meta}</div>
        <button class="tl-chiudi" aria-label="Chiudi la telemetria">✕</button>
      </header>
      <div class="tl-corpo">
        <aside class="tl-lato">
          <div class="tl-mappabox"><canvas class="tl-mappa" aria-label="Mappa del giro"></canvas></div>
          <div class="tl-legenda">${legenda}</div>
          <div class="tl-kpi">
            <div><small>Velocità max</small><b>${Math.round(R.vmax)}<em>km/h</em></b></div>
            <div><small>Media</small><b>${Math.round(R.vmedia)}<em>km/h</em></b></div>
            <div><small>Gas a fondo</small><b>${pc(R.gasFondo)}</b></div>
            <div><small>In frenata</small><b>${pc(R.frenata)}</b></div>
          </div>
          <div class="tl-sett">${D.settori.map((x, i) => `<button data-z="${i}" title="Guarda solo il settore ${i + 1}"><small>S${i + 1}</small>${fmtSett(x.tempo)}</button>`).join('')}</div>
        </aside>
        <section class="tl-destra">
          <div class="tl-barra">
            <button class="tl-play" aria-label="Rivedi il giro">▶</button><button class="tl-vel" title="Velocità del play">×1</button>
            <span class="tl-zoom"><button data-z="giro" class="on">Giro intero</button>${D.settori.map((_, i) => `<button data-z="${i}">S${i + 1}</button>`).join('')}</span>
            <span class="tl-aiuto">rotella: zoom · trascina: sposta · doppio clic: giro intero</span>
          </div>
          <div class="tl-grafbox"><canvas class="tl-graf" aria-label="Velocità, pedali e sterzo lungo il giro"></canvas><div class="tl-lettura" aria-live="off"></div></div>
          ${D.pedali ? '' : '<p class="tl-nota">Ghost di prima che il gioco salvasse gas e freno: rifai il giro per vederli.</p>'}
        </section>
      </div>
    </div>`;
  }

  /** pulsanti, mouse e dito su grafici e mappa */
  collega() {
    const E = this.el;
    E.querySelector('.tl-chiudi').onclick = () => this.chiudi();
    E.querySelector('.tl-play').onclick = () => this.alternaPlay();
    E.querySelector('.tl-vel').onclick = (e) => { this.velPlay = (this.velPlay + 1) % VELOCITA_PLAY.length; e.currentTarget.textContent = `×${VELOCITA_PLAY[this.velPlay]}`; };
    E.querySelectorAll('[data-z]').forEach((b) => { b.onclick = () => this.zoomSettore(b.dataset.z); });
    const G = this.graf;
    let trascina = null;
    G.onpointerdown = (e) => {
      G.setPointerCapture(e.pointerId);
      trascina = e.pointerType === 'mouse' && this.zoomato() ? { x: e.clientX, x0: this.x0, x1: this.x1 } : null;
      if (!trascina) this.cursoreDaGrafico(e);
    };
    G.onpointermove = (e) => {
      if (trascina) { const m = ((e.clientX - trascina.x) / this.larghezzaDati()) * (trascina.x1 - trascina.x0); this.finestra(trascina.x0 - m, trascina.x1 - m); return; }
      if (e.pointerType === 'mouse' || e.buttons) this.cursoreDaGrafico(e);
    };
    G.onpointerup = G.onpointercancel = () => { trascina = null; };
    G.onwheel = (e) => { e.preventDefault(); this.zoomRotella(e); };
    G.ondblclick = () => this.zoomSettore('giro');
    const M = this.mappa;
    M.onpointerdown = (e) => { M.setPointerCapture(e.pointerId); this.cursoreDaMappa(e); };
    M.onpointermove = (e) => { if (e.pointerType === 'mouse' || e.buttons) this.cursoreDaMappa(e); };
  }

  /** tasti a telemetria aperta: frecce (cursore), spazio (play), Esc (chiude). Non arrivano al gioco */
  tasto(e) {
    if (!this.aperta) return;
    const passo = ((this.x1 - this.x0) / 200) * (e.shiftKey ? 8 : 1);
    if (e.key === 'Escape') this.chiudi();
    else if (e.key === 'ArrowRight') this.cursore(this.cur + passo, true);
    else if (e.key === 'ArrowLeft') this.cursore(this.cur - passo, true);
    else if (e.key === ' ' && e.target.tagName !== 'BUTTON') this.alternaPlay();
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }

  // ------------------------------------------------------------------ cursore, zoom, play
  cursore(s, segui = false) {
    this.cur = Math.max(0, Math.min(this.D.lunghezza, s));
    if (segui && (this.cur < this.x0 || this.cur > this.x1)) { const w = this.x1 - this.x0; this.finestra(this.cur - w / 2, this.cur + w / 2); return; }
    this.ridisegna();
  }
  cursoreDaGrafico(e) {
    const r = this.graf.getBoundingClientRect();
    this.cursore(this.x0 + ((e.clientX - r.left - MARGINE.sx) / this.larghezzaDati()) * (this.x1 - this.x0));
  }
  cursoreDaMappa(e) {
    const r = this.mappa.getBoundingClientRect(), T = this.trasfMappa;
    if (!T) return;
    const x = (e.clientX - r.left - T.ox) / T.k + T.minx, z = (e.clientY - r.top - T.oy) / T.k + T.minz;
    this.cursore(this.D.s[piuVicino(this.D, x, z).i], true);
  }
  larghezzaDati() { return Math.max(1, this.graf.clientWidth - MARGINE.sx - MARGINE.dx); }
  zoomato() { return this.x1 - this.x0 < this.D.lunghezza - 1; }
  /** mostra da a a b metri (dentro il giro, almeno ZOOM_MIN) */
  finestra(a, b) {
    const L = this.D.lunghezza, w = Math.min(L, Math.max(ZOOM_MIN, b - a));
    a = Math.max(0, Math.min(L - w, a));
    this.x0 = a; this.x1 = a + w;
    this.el.querySelectorAll('.tl-zoom [data-z]').forEach((b2) => b2.classList.toggle('on', b2.dataset.z === 'giro' ? !this.zoomato() : this.zoomSu === +b2.dataset.z && this.zoomato()));
    this.ridisegna(true);
  }
  zoomSettore(z) {
    const S = this.D.settori[+z];
    this.zoomSu = z === 'giro' ? null : +z;
    if (!S) { this.finestra(0, this.D.lunghezza); return; }
    this.finestra(S.da, S.a);
    if (this.cur < S.da || this.cur > S.a) this.cursore(S.da);
  }
  zoomRotella(e) {
    const r = this.graf.getBoundingClientRect(), u = Math.max(0, Math.min(1, (e.clientX - r.left - MARGINE.sx) / this.larghezzaDati()));
    const k = e.deltaY > 0 ? 1.25 : 0.8, w = (this.x1 - this.x0) * k, m = this.x0 + u * (this.x1 - this.x0);
    this.zoomSu = null;
    this.finestra(m - u * w, m - u * w + w);
  }
  alternaPlay() {
    this.play = !this.play;
    this.el.querySelector('.tl-play').textContent = this.play ? '❚❚' : '▶';
    if (!this.play) return;
    let t = valoreA(this.D, 't', this.cur), prima = performance.now();
    if (t >= this.D.durata - 0.05) t = 0;
    const passo = (ora) => {
      if (!this.play || !this.aperta) return;
      t += ((ora - prima) / 1000) * VELOCITA_PLAY[this.velPlay]; prima = ora;
      if (t >= this.D.durata) { t = this.D.durata; this.alternaPlay(); }
      const i = indiceA(this.D, t, 't'), j = Math.min(this.D.n - 1, i + 1), t0 = this.D.t[i], t1 = this.D.t[j];
      this.cursore(this.D.s[i] + (this.D.s[j] - this.D.s[i]) * (t1 > t0 ? (t - t0) / (t1 - t0) : 0), true);
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }

  // ------------------------------------------------------------------ disegno
  /** tutto = anche la mappa di base (cambiano misure o zoom); se no solo cursori e lettura */
  ridisegna(tutto = false) {
    if (!this.aperta || !this.D?.n) return;
    if (tutto || !this.baseMappa) this.preparaMappa();
    this.disegnaMappa();
    this.disegnaGrafici();
    this.mostraLettura();
  }
}

/** canvas alla misura del suo riquadro, nitido sugli schermi densi → contesto in pixel CSS */
function adatta(cv) {
  const box = cv.parentElement, w = box.clientWidth, h = box.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = `${w}px`; cv.style.height = `${h}px`; }
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  return { c, w, h };
}

/** colore di un tratto del giro sulla mappa: gas, freno o rilascio (ghost vecchi: la velocità, dal blu scuro al chiaro) */
function coloreTratto(D, i) {
  const R = D.riepilogo;
  if (!D.pedali) { const u = Math.max(0, Math.min(1, (D.kmh[i] - R.vmin) / (R.vmax - R.vmin || 1))); return `hsl(212 ${55 + 30 * u}% ${28 + 42 * u}%)`; }
  if (D.freno[i] >= 0.1) return COL.freno;
  if (D.gas[i] >= 0.05) return D.gas[i] >= 0.9 ? COL.gas : `rgba(79,220,124,${0.35 + 0.6 * D.gas[i]})`;
  return COL.rilascio;
}

Object.assign(Telemetria.prototype, {
  /** mappa di base (pista, giro colorato, traguardo, settori) in un canvas a parte: col cursore si ridisegna solo il punto */
  preparaMappa() {
    const { w, h } = adatta(this.mappa), D = this.D, P = this.pista?.centro?.length ? this.pista.centro.map((q) => [q[0], q[2], q[3]]) : null;
    const xs = P ? P.map((q) => q[0]) : D.x, zs = P ? P.map((q) => q[1]) : D.z;
    let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity;
    for (let i = 0; i < xs.length; i++) { minx = Math.min(minx, xs[i]); maxx = Math.max(maxx, xs[i]); minz = Math.min(minz, zs[i]); maxz = Math.max(maxz, zs[i]); }
    const pad = 16, k = Math.min((w - 2 * pad) / (maxx - minx || 1), (h - 2 * pad) / (maxz - minz || 1));
    const T = (this.trasfMappa = { k, minx, minz, ox: (w - (maxx - minx) * k) / 2, oy: (h - (maxz - minz) * k) / 2 });
    const px = (x) => T.ox + (x - minx) * k, pz = (z) => T.oy + (z - minz) * k;
    const off = (this.baseMappa ||= document.createElement('canvas'));
    off.width = this.mappa.width; off.height = this.mappa.height;
    const c = off.getContext('2d'), dpr = this.mappa.width / Math.max(1, w);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.lineJoin = c.lineCap = 'round';
    if (P) {   // la strada, larga quanto è (almeno 7 px)
      c.beginPath(); P.forEach((q, i) => (i ? c.lineTo(px(q[0]), pz(q[1])) : c.moveTo(px(q[0]), pz(q[1])))); c.closePath();
      c.strokeStyle = 'rgba(255,255,255,.1)'; c.lineWidth = Math.max(9, (P[0][2] || 12) * k); c.stroke();
    }
    // il giro: fuori dallo zoom più spento
    c.lineWidth = 4;
    for (let i = 1; i < D.n; i++) {
      c.globalAlpha = D.s[i] < this.x0 || D.s[i - 1] > this.x1 ? 0.22 : 1;
      c.strokeStyle = coloreTratto(D, i);
      c.beginPath(); c.moveTo(px(D.x[i - 1]), pz(D.z[i - 1])); c.lineTo(px(D.x[i]), pz(D.z[i])); c.stroke();
    }
    c.globalAlpha = 1;
    segnaMappa(c, D, px, pz);
  },
  disegnaMappa() {
    const { c } = adatta(this.mappa), D = this.D, T = this.trasfMappa;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.baseMappa, 0, 0); c.restore();
    const i = indiceA(D, this.cur), x = T.ox + (valoreA(D, 'x', this.cur) - T.minx) * T.k, y = T.oy + (valoreA(D, 'z', this.cur) - T.minz) * T.k;
    c.beginPath(); c.arc(x, y, 7, 0, 2 * Math.PI); c.fillStyle = '#fff'; c.fill();
    c.lineWidth = 3; c.strokeStyle = COL.fondo; c.stroke();
    c.beginPath(); c.arc(x, y, 11, 0, 2 * Math.PI); c.lineWidth = 1.5; c.strokeStyle = coloreTratto(D, Math.max(1, i)); c.stroke();
  },
});

/** traguardo (VIA) e inizio dei settori dopo il primo sulla mappa */
function segnaMappa(c, D, px, pz) {
  const segno = (s, testo) => {
    const i = indiceA(D, s), x = px(D.x[i]), y = pz(D.z[i]);
    c.beginPath(); c.arc(x, y, 4.5, 0, 2 * Math.PI); c.fillStyle = COL.fondo; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke();
    c.font = '700 italic 13px "Barlow Condensed", sans-serif'; c.lineWidth = 3; c.strokeStyle = COL.fondo; c.fillStyle = COL.testo;
    c.strokeText(testo, x + 8, y - 6); c.fillText(testo, x + 8, y - 6);
  };
  segno(0, 'VIA');
  D.confini.forEach((s, k) => segno(s, `S${k + 2}`));
}

Object.assign(Telemetria.prototype, {
  /** i tre grafici, uno sotto l'altro, sugli stessi metri; cursore e punti sulle linee */
  disegnaGrafici() {
    const { c, w, h } = adatta(this.graf), D = this.D, M = MARGINE;
    const X = (s) => M.sx + ((s - this.x0) / (this.x1 - this.x0)) * (w - M.sx - M.dx);
    const i0 = Math.max(0, indiceA(D, this.x0) - 1), i1 = Math.min(D.n - 1, indiceA(D, this.x1) + 2);
    // senza gas e freno (ghost vecchi) il pannello dei pedali non c'è: gli altri prendono il suo posto
    const lista = D.pedali ? PANNELLI : PANNELLI.filter((p) => p.k !== 'pedali'), somma = lista.reduce((a, p) => a + p.quota, 0);
    const alto = h - M.su - M.giu - M.fra * (lista.length - 1);
    let y = M.su;
    this.pannelli = lista.map((p) => { const r = { ...p, y, h: (alto * p.quota) / somma }; y += r.h + M.fra; return r; });
    c.font = '500 11px Inter, system-ui, sans-serif';
    settoriSuGrafici(c, D, X, this, w, h);
    for (const P of this.pannelli) {
      c.fillStyle = 'rgba(255,255,255,.025)'; c.fillRect(M.sx, P.y, w - M.sx - M.dx, P.h);
      if (P.k === 'vel') pannelloVelocita(c, D, X, P, i0, i1, w);
      else if (P.k === 'pedali') pannelloPedali(c, D, X, P, i0, i1, w);
      else pannelloSterzo(c, D, X, P, i0, i1, w);
      c.restore();
      etichetta(c, P.nome.toUpperCase(), M.sx + 6, P.y + 13, 'left', COL.mut);
      c.font = '500 11px Inter, system-ui, sans-serif';
    }
    asseMetri(c, this.x0, this.x1, X, h);
    // cursore
    const xc = X(this.cur);
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(xc, M.su - 4); c.lineTo(xc, h - M.giu); c.stroke();
    this.xCursore = xc;
  },
});

/** scritta su un fondino scuro (sopra le aree colorate dei grafici resta leggibile) */
function etichetta(c, testo, x, y, allinea, colore = COL.testo) {
  c.font = '700 italic 12px "Barlow Condensed", sans-serif'; c.textAlign = allinea;
  const l = c.measureText(testo).width, x0 = allinea === 'right' ? x - l : x;
  c.fillStyle = 'rgba(18,21,28,.85)'; c.beginPath(); c.roundRect(x0 - 5, y - 11, l + 10, 15, 4); c.fill();
  c.fillStyle = colore; c.fillText(testo, x, y);
}

/** metri in fondo: tacche ogni 100/200/500/1000 m secondo lo zoom */
function asseMetri(c, x0, x1, X, h) {
  const passo = [50, 100, 200, 500, 1000].find((p) => (x1 - x0) / p <= 8) || 2000;
  c.fillStyle = COL.mut; c.textAlign = 'center';
  for (let s = Math.ceil(x0 / passo) * passo; s <= x1; s += passo) c.fillText(s >= 1000 ? `${(s / 1000).toLocaleString('it', { maximumFractionDigits: 2 })} km` : `${s} m`, X(s), h - 6);
}

/** settori: linee tratteggiate dall'alto in basso, nome e tempo sopra; curve: nome sopra la velocità, se c'è posto */
function settoriSuGrafici(c, D, X, V, w, h) {
  const M = MARGINE;
  c.setLineDash([3, 4]); c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1;
  for (const s of D.confini) { if (s < V.x0 || s > V.x1) continue; c.beginPath(); c.moveTo(X(s), M.su - 6); c.lineTo(X(s), h - M.giu); c.stroke(); }
  c.setLineDash([]);
  c.textAlign = 'center'; c.font = '700 italic 13px "Barlow Condensed", sans-serif';
  D.settori.forEach((S, k) => {
    const a = Math.max(S.da, V.x0), b = Math.min(S.a, V.x1);
    if (b - a < (V.x1 - V.x0) * 0.08) return;
    c.fillStyle = COL.testo; c.fillText(`S${k + 1}  ${fmtSett(S.tempo)}`, (X(a) + X(b)) / 2, 14);
  });
  c.font = '500 10.5px Inter, system-ui, sans-serif'; c.fillStyle = COL.mut;
  let fine = M.sx + 84;                          // a destra del titolo «VELOCITÀ»; un nome non tocca il precedente
  for (const cv of D.curve) {
    const x = X(cv.s), testo = cv.nome.length > 16 ? `${cv.nome.slice(0, 15)}…` : cv.nome, mezza = c.measureText(testo).width / 2;
    if (x - mezza < fine + 10 || x + mezza > w - M.dx - 4) continue;
    c.fillText(testo, x, M.su + 12); fine = x + mezza;
  }
}

/** linee di riferimento orizzontali con le etichette a sinistra; y(v) dal valore al pixel. Poi ritaglia sul pannello
 *  (c.save: chi disegna il pannello fa c.restore alla fine) */
function griglia(c, P, valori, y, testo, w) {
  c.strokeStyle = COL.griglia; c.lineWidth = 1; c.fillStyle = COL.mut; c.textAlign = 'right';
  for (const v of valori) {
    const yy = Math.round(y(v)) + 0.5;
    c.beginPath(); c.moveTo(MARGINE.sx, yy); c.lineTo(w - MARGINE.dx, yy); c.stroke();
    c.fillText(testo(v), MARGINE.sx - 6, yy + 4);
  }
  c.save(); c.beginPath(); c.rect(MARGINE.sx, P.y, w - MARGINE.sx - MARGINE.dx, P.h); c.clip();
}

function linea(c, D, k, X, y, i0, i1, colore, spessore = 2) {
  c.beginPath();
  for (let i = i0; i <= i1; i++) { const xx = X(D.s[i]), yy = y(D[k][i]); if (i === i0) c.moveTo(xx, yy); else c.lineTo(xx, yy); }
  c.strokeStyle = colore; c.lineWidth = spessore; c.lineJoin = 'round'; c.stroke();
}

function pannelloVelocita(c, D, X, P, i0, i1, w) {
  let max = 0;
  for (let i = i0; i <= i1; i++) max = Math.max(max, D.kmh[i]);
  const top = Math.max(60, Math.ceil((max * 1.08) / 50) * 50), y = (v) => P.y + P.h - (v / top) * (P.h - 18);
  const passo = top > 200 ? 100 : 50;
  griglia(c, P, Array.from({ length: Math.floor(top / passo) + 1 }, (_, k) => k * passo), y, (v) => `${v}`, w);
  // area sotto la linea, leggera
  const g = c.createLinearGradient(0, P.y, 0, P.y + P.h);
  g.addColorStop(0, 'rgba(51,140,237,.28)'); g.addColorStop(1, 'rgba(51,140,237,0)');
  c.beginPath(); c.moveTo(X(D.s[i0]), y(0));
  for (let i = i0; i <= i1; i++) c.lineTo(X(D.s[i]), y(D.kmh[i]));
  c.lineTo(X(D.s[i1]), y(0)); c.closePath(); c.fillStyle = g; c.fill();
  linea(c, D, 'kmh', X, y, i0, i1, COL.vel);
  P.yDi = { kmh: y };
}

function pannelloPedali(c, D, X, P, i0, i1, w) {
  const mezzo = P.y + P.h / 2, mh = P.h / 2 - 3, yG = (v) => mezzo - v * mh, yF = (v) => mezzo + v * mh;
  griglia(c, P, [1, 0, -1], (v) => mezzo - v * mh, (v) => (v ? '100%' : '0'), w);
  if (!D.pedali) { c.fillStyle = COL.mut; c.textAlign = 'center'; c.fillText('gas e freno non salvati in questo ghost', MARGINE.sx + (w - MARGINE.sx - MARGINE.dx) / 2, mezzo - 6); return; }
  const area = (y, k, colore) => {
    c.beginPath(); c.moveTo(X(D.s[i0]), mezzo);
    for (let i = i0; i <= i1; i++) c.lineTo(X(D.s[i]), y(D[k][i]));
    c.lineTo(X(D.s[i1]), mezzo); c.closePath(); c.globalAlpha = 0.32; c.fillStyle = colore; c.fill(); c.globalAlpha = 1;
    linea(c, D, k, X, y, i0, i1, colore, 1.5);
  };
  area(yG, 'gas', COL.gas);
  area(yF, 'freno', COL.freno);
  // nomi accanto alle aree (gas sopra la linea, freno sotto): non solo il colore dice chi è chi
  etichetta(c, 'GAS ▲', w - MARGINE.dx - 6, P.y + 13, 'right');
  etichetta(c, 'FRENO ▼', w - MARGINE.dx - 6, P.y + P.h - 6, 'right');
  P.yDi = { gas: yG, freno: yF };
}

function pannelloSterzo(c, D, X, P, i0, i1, w) {
  let max = 5;
  for (let i = 0; i < D.n; i++) max = Math.max(max, Math.abs(D.sterzo[i]));
  const top = Math.ceil(max / 5) * 5, mezzo = P.y + P.h / 2, y = (v) => mezzo - (v / top) * (P.h / 2 - 4);
  griglia(c, P, [top, 0, -top], y, (v) => (v ? `${Math.abs(v)}° ${v > 0 ? 'dx' : 'sx'}` : '0'), w);
  linea(c, D, 'sterzo', X, y, i0, i1, COL.sterzo);
  P.yDi = { sterzo: y };
}

Object.assign(Telemetria.prototype, {
  /** la lettura vicino al cursore: dove sei, quando, e i valori di ogni grafico; un punto su ogni linea */
  mostraLettura() {
    const D = this.D, s = this.cur, L = this.lettura, c = this.graf.getContext('2d');
    const v = (k) => valoreA(D, k, s), curva = [...D.curve].reverse().find((x) => x.s <= s + 25 && x.s >= s - 120);
    const st = v('sterzo'), righe = [['vel', 'Velocità', `${Math.round(v('kmh'))} km/h`]];
    if (D.pedali) righe.push(['gas', 'Gas', `${Math.round(v('gas') * 100)}%`], ['freno', 'Freno', `${Math.round(v('freno') * 100)}%`]);
    righe.push(['sterzo', 'Sterzo', Math.abs(st) < 0.5 ? 'dritto' : `${Math.abs(st).toFixed(0)}° ${st > 0 ? 'dx' : 'sx'}`]);
    L.innerHTML = `<div class="tl-dove"><b>${s >= 1000 ? `${(s / 1000).toFixed(2).replace('.', ',')} km` : `${Math.round(s)} m`}</b> <span>${fmt(v('t'))}</span></div>${curva ? `<div class="tl-curva">${esc(curva.nome)}</div>` : ''}`
      + righe.map(([k, n, t]) => `<div class="tl-r"><i style="background:${COL[k === 'vel' ? 'vel' : k]}"></i><span>${n}</span><b>${t}</b></div>`).join('');
    const w = this.graf.clientWidth, lw = L.offsetWidth, x = this.xCursore;
    L.style.left = `${x + 14 + lw > w - 4 ? x - 14 - lw : x + 14}px`;
    // punti sulle linee
    const dpr = this.graf.width / Math.max(1, w);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const P of this.pannelli || []) for (const [k, y] of Object.entries(P.yDi || {})) {
      const val = k === 'kmh' ? v('kmh') : v(k);
      c.beginPath(); c.arc(x, y(val), 4.5, 0, 2 * Math.PI); c.fillStyle = COL[k === 'kmh' ? 'vel' : k]; c.fill();
      c.lineWidth = 2; c.strokeStyle = COL.fondo; c.stroke();
    }
  },
});

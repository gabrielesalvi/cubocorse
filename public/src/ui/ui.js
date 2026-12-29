// Menu, HUD, pausa, risultati, foto: tutto DOM.
// Fase 0 (20-11-2026): un solo menu per le piste di Cubo Corse e di Circuit Studio. Ora, meteo, qualità e filtri
// dipendono dal mondo che disegna la pista (voxel o pacchetto): li passa main.js.
import { chiGuida } from './profilo/caschi.js';
import { iconaMedaglia, LIVELLI } from './profilo/iconamedaglia.js';

const $ = (id) => document.getElementById(id);
export const fmt = (t) => {
  if (!isFinite(t) || t <= 0) return '—';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
};
/** il «Migliore» da mostrare: nel time trial contano solo i giri validi, come per record e medaglie */
export const giroMigliore = (race, p) => (race.timeTrial ? p.bestValido ?? Infinity : p.best);
/** tempo di un settore: secondi con tre decimali (oltre il minuto come fmt) */
export const fmtSett = (t) => (!isFinite(t) || t <= 0 ? '—' : t >= 60 ? fmt(t) : t.toFixed(3));
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

const GHOST_DI = ['no', 'mio', 'sopra', 'campione'];
export const DEFAULTS = { track: 'monza', car: 0, livery: 0, laps: 3, diff: 'normale', grid: 'ultimo', ora: 'oro', meteo: 'sereno', qual: 'auto', fisica: 'arcade', linea: false, lineaColori: 'dinamici', penLimiti: false, penContatti: false, modo: 'gara', ghost: true, nAuto: 10, pedali: 'manuali', danni: 'estetici', telSterzo: 'tasti', telPedali: 'tasti', telLeva: 'media', telGas: false, telFreno: false, telSens: 22,
  // fase 0: modello di guida (Agile = misto, Composta = cubo), sterzo da tastiera per pista (sterzoPista[id] = pronto|dolce,
  // altrimenti quello della pista), versione dei circuiti di Circuit Studio, pubblico, stile delle auto low-poly
  guida: 'misto', sterzoPista: {}, versione: 'B', pubblico: true, stileAuto: 'attuale',
  musica: true };      // la musica delle piste che ce l'hanno (src/audio/musica.js)
/** sterzo da tastiera di partenza: dolce sulle piste di Cubo Corse, pronto su quelle di Circuit Studio (decisione del 19-11) */
export const sterzoPredefinito = (pista) => (pista && pista.mondo === 'pacchetto' ? 'pronto' : 'dolce');

export function loadSettings() {
  try {
    const s = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('cubo-corse') || '{}') };
    if (s.telComandi === 'inclinazione' && !JSON.parse(localStorage.getItem('cubo-corse') || '{}').telSterzo) s.telSterzo = 'inclinazione';   // 23-11: telComandi → telSterzo
    delete s.telComandi;
    return s;
  } catch {
    return { ...DEFAULTS };
  }
}
export function saveSettings(s) {
  try { localStorage.setItem('cubo-corse', JSON.stringify(s)); } catch { /* niente */ }
}

export function showScreen(id, on = true) {
  const el = $(id);
  if (!el) return;
  if (el.classList.contains('screen')) el.classList.toggle('show', on);
  else el.classList.toggle('hidden', !on);
}

let toastT = 0;
export function toast(msg, ms = 2200) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('on'), ms);
}

export function setLoading(p, msg) {
  $('loadbar').style.width = `${Math.round(p * 100)}%`;
  if (msg) $('loadmsg').textContent = msg;
}

/**
 * schermata delle impostazioni (la stessa nel menu e nella pausa). mondi = { voxel: {ORE, METEO, QUALITA, FILTRI,
 * oraPredefinita}, pacchetto: {…} }: ora, meteo, qualità e filtri seguono il mondo della pista scelta (ora e meteo ricordati
 * per mondo: ora_voxel, meteo_pacchetto…). Restituisce pista(), da chiamare quando la pista cambia
 */
export function creaImpostazioni(settings, pista, cambia, mondi) {
  function seg(id, opts, key, valore, quando) {
    const el = $(id);
    if (!el) return;
    el.innerHTML = '';
    for (const [k, label, title] of opts) {
      const b = document.createElement('button');
      b.textContent = label;
      if (title) b.title = title;
      if ((key ? settings[key] : valore) === k) b.classList.add('sel');
      b.onclick = () => {
        if (key) settings[key] = k;
        el.querySelectorAll('button').forEach((x) => x.classList.remove('sel'));
        b.classList.add('sel');
        if (quando) quando(k); else cambia(key);
      };
      el.appendChild(b);
    }
  }
  seg('guida', [['misto', 'Agile', 'ESC che aiuta anche a far girare l\'auto nelle curve lente (sotto i 130 km/h)'], ['cubo', 'Composta', 'ESC solo contro il sovrasterzo (Cubo Corse)']], 'guida');
  seg('stileAuto', [['attuale', 'Facce piatte', 'Auto di Circuit Studio: superfici a facce piatte, dettaglio medio'], ['lowpoly', 'Low poly', 'Poche facce, forme essenziali'], ['realistico', 'Realistici', 'Superfici lisce, vernice lucida, vetri e cerchi metallici (più pesanti)']], 'stileAuto');
  seg('pubblico', [[false, 'No'], [true, 'Sì']], 'pubblico');
  seg('pedali', [['manuali', 'Manuali'], ['freno', 'Freno auto'], ['gas', 'Gas auto']], 'pedali');
  seg('telSterzo', [['tasti', 'Tasti', 'Sinistra e destra col pollice sinistro'], ['leva', 'Leva', 'Leva analogica: nasce dove appoggi il pollice sinistro, più lo sposti più sterzi'], ['inclinazione', 'Inclinazione', 'Il telefono fa da volante']], 'telSterzo');
  seg('telPedali', [['tasti', 'Tasti', 'Freno e gas come pedali, col pollice destro (con l\'inclinazione il freno va a sinistra)'], ['cursore', 'Cursore', 'Barra verticale a destra: sopra la tacca gas, sotto freno, tutti e due dosabili']], 'telPedali');
  seg('telLeva', [['pronta', 'Pronta', 'Sterzo pieno con un piccolo spostamento del pollice'], ['media', 'Media', 'Sterzo pieno a metà strada'], ['dolce', 'Dolce', 'Sterzo pieno con uno spostamento ampio: più preciso']], 'telLeva');
  seg('telGas', [[false, 'No'], [true, 'Sì']], 'telGas');
  seg('telFreno', [[false, 'No'], [true, 'Sì']], 'telFreno');
  seg('telSens', [[15, 'Pronta', 'Sterzo pieno a 15° di inclinazione'], [22, 'Media', 'Sterzo pieno a 22°'], [32, 'Dolce', 'Sterzo pieno a 32°']], 'telSens');
  seg('linea', [[false, 'Nascosta'], [true, 'Visibile']], 'linea');
  seg('lineaColori', [['dinamici', 'Dinamici', 'Il rosso arriva dove devi frenare tu, alla velocità di adesso: più forte arrivi, prima frena'], ['fissi', 'Fissi', 'Gli stessi colori a ogni giro, dalla velocità della traiettoria ideale']], 'lineaColori');
  seg('audio', [[false, 'Acceso'], [true, 'Spento']], 'muto');
  seg('musica', [[true, 'Accesa'], [false, 'Spenta']], 'musica');
  // ghost da sfidare nel time trial; settings.ghost (visibile o no, tasto G) segue la scelta
  if (!GHOST_DI.includes(settings.ghostDi)) settings.ghostDi = settings.ghost === false ? 'no' : 'mio';
  function atmosfera() {
    const tipo = pista().mondo, M = mondi[tipo];
    settings.ora = M.ORE[settings['ora_' + tipo]] ? settings['ora_' + tipo] : M.ORE[settings.ora] ? settings.ora : M.oraPredefinita;
    settings.meteo = M.METEO[settings['meteo_' + tipo]] ? settings['meteo_' + tipo] : M.METEO[settings.meteo] ? settings.meteo : 'sereno';
    seg('qual', [['auto', 'Auto'], ...Object.entries(M.QUALITA).filter(([k]) => k !== 'telefono' || document.body.classList.contains('tocco')).map(([k, v]) => [k, v.nome])], 'qual');
    const F = $('pfilter');
    if (F) F.innerHTML = (M.FILTRI || ['nessuno']).map((f) => `<option>${f}</option>`).join('');
    document.body.classList.toggle('foto-semplice', !M.FILTRI);
  }
  const aggiorna = () => {
    const t = pista(), st = settings.sterzoPista[t.id] || sterzoPredefinito(t);
    document.body.classList.toggle('pacchetto', t.mondo === 'pacchetto');
    atmosfera();
    seg('sterzo', [['pronto', 'Pronto', 'Margine 0,16: le ruote girano subito un po\' oltre la tenuta (come Circuit Studio)'], ['dolce', 'Dolce', 'Margine 0,06: sterzo più progressivo (come Cubo Corse)']], null, st, (k) => { settings.sterzoPista[t.id] = k; cambia('sterzo'); });
  };
  document.querySelectorAll('#impostazioni .cat').forEach((b) => { b.onclick = () => categoria(b.dataset.cat); });
  aggiorna();
  return { pista: aggiorna };
}

/** pannello del menu (le comunicazioni); null = chiude */
export function apriFoglio(nome) {
  document.querySelectorAll('#menu .foglio').forEach((f) => f.classList.toggle('aperto', f.dataset.f === nome));
  $('menu').classList.toggle('con-foglio', !!nome);
}
export const foglioAperto = () => document.querySelector('#menu .foglio.aperto')?.dataset.f || null;

/** parte delle impostazioni in vista (la stessa nel menu e nella pausa) */
export function categoria(cat) {
  document.querySelectorAll('#impostazioni .cat').forEach((b) => b.classList.toggle('sel', b.dataset.cat === cat));
  document.querySelectorAll('#impcorpo .cat-p').forEach((p) => p.classList.toggle('sel', p.dataset.cat === cat));
}

export function outlineSVG(pts) {
  if (!pts || !pts.length) return '<svg></svg>';
  let minx = Infinity, minz = Infinity, maxx = -Infinity, maxz = -Infinity;
  for (const [x, z] of pts) { minx = Math.min(minx, x); maxx = Math.max(maxx, x); minz = Math.min(minz, z); maxz = Math.max(maxz, z); }
  const w = maxx - minx, h = maxz - minz, s = Math.max(w, h);
  const q = pts.map(([x, z]) => [((x - minx) / s) * 100 + (100 - (w / s) * 100) / 2, ((z - minz) / s) * 100 + (100 - (h / s) * 100) / 2]);
  const d = q.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('') + 'Z';
  return `<svg viewBox="-6 -6 112 112" preserveAspectRatio="xMidYMid meet"><path d="${d}" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="9" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>`;
}

// ------------------------------------------------------------------ HUD
/** cronometro viola del giro veloce (classifica, distacchi, avviso) */
export const ICONA_GIRO_VELOCE = '<svg class="icgv" viewBox="0 0 24 24" aria-label="giro veloce"><circle cx="12" cy="14" r="7.5"/><path d="M12 14l3-3M9.5 3h5M12 3v3.5"/></svg>';
/** distacchi a sinistra: aggiornati due volte al secondo (abbastanza per leggerli, non tremano); tendenza su ~2 s */
const DISTACCHI_OGNI = 0.5, TENDENZA_PASSI = 4;

/** «+1.2» fra due auto, o «+1 g» se chi è dietro ha già preso un giro */
export function testoDistacco(race, davanti, dietro, segno = false) {
  const giri = Math.floor((davanti.dist - dietro.dist) / race.track.length);
  if (giri >= 1 && !(davanti.finished && dietro.finished)) return `${segno ? '+' : ''}${giri} g`;
  return (segno ? '+' : '') + race.distacco(davanti, dietro).toFixed(1);
}

export class HUD {
  constructor() {
    this.el = {
      pos: $('hpos'), lap: $('hlap'), laps: $('hlaps'), cur: $('hcur'), best: $('hbest'), last: $('hlast'),
      corner: $('hcorner'), msg: $('hmsg'), board: $('hboard'), spd: $('hspd'), gear: $('hgear'), rev: $('hrev'), gas: $('hgas'), freno: $('hfreno'), lights: $('lights'), cam: $('cam'),
    };
    this.mm = $('minimap').getContext('2d');
    this.msgT = 0;
    this.camT = 0;
    this._boardT = 0;
    this._distT = 0;
    this._gvT = 0;
    this._storia = new Map();   // auto → distacchi degli ultimi aggiornamenti (per la tendenza)
    this._corner = '';
  }
  /** riquadro a sinistra: giro veloce della gara (di chiunque), per 4 s */
  giroVeloce(e) {
    if (!e.annuncia) return;
    $('hgv').innerHTML = `${ICONA_GIRO_VELOCE}<small>Giro veloce</small>${chiGuida(e.car)}<i>${fmt(e.tempo)}</i>`;
    $('hgv').classList.add('on');
    this._gvT = 4;
  }
  /**
   * distacchi in tempo reale a sinistra: da chi ti sta davanti e da chi ti sta dietro; primo → i due dietro, ultimo → i
   * due davanti. Verde se il distacco va a tuo favore negli ultimi ~2 s, rosso se va contro
   */
  distacchi(race, st, player) {
    const el = $('hdist');
    const vivi = st.filter((c) => !c.ritirato);
    const k = vivi.indexOf(player);
    const on = !race.timeTrial && race.started && !player.finished && !player.ritirato && vivi.length > 1 && k >= 0;
    if (on !== this._distOn) { this._distOn = on; el.classList.toggle('hidden', !on); }
    if (!on) { this._storia.clear(); return; }
    const scelti = k === 0 ? vivi.slice(1, 3) : k === vivi.length - 1 ? vivi.slice(Math.max(0, k - 2), k) : [vivi[k - 1], vivi[k + 1]];
    el.innerHTML = scelti.map((c) => {
      const davanti = vivi.indexOf(c) < k;
      const sec = davanti ? race.distacco(c, player) : race.distacco(player, c);
      const h = this._storia.get(c) || [];
      h.push(sec); if (h.length > TENDENZA_PASSI + 1) h.shift();
      this._storia.set(c, h);
      // davanti: distacco che scende = lo stai prendendo; dietro: distacco che sale = lo stai staccando
      const d = h.length > TENDENZA_PASSI ? sec - h[0] : 0, meglio = davanti ? d < -0.05 : d > 0.05, peggio = davanti ? d > 0.05 : d < -0.05;
      const gv = race.giroVeloce?.car === c ? ICONA_GIRO_VELOCE : '';
      return `<li class="${davanti ? 'su' : 'giu'}${meglio ? ' meglio' : peggio ? ' peggio' : ''}"><span class="fr">${davanti ? '▲' : '▼'}</span><span class="n">${st.indexOf(c) + 1}</span>${chiGuida(c, gv)}<b>${davanti ? testoDistacco(race, c, player) : testoDistacco(race, player, c)}</b></li>`;
    }).join('');
  }
  setTrack(track) {
    // contorno per la minimappa
    const pts = [];
    for (let i = 0; i < track.n; i += 4) pts.push([track.px[i], track.pz[i]]);
    let minx = Infinity, minz = Infinity, maxx = -Infinity, maxz = -Infinity;
    for (const [x, z] of pts) { minx = Math.min(minx, x); maxx = Math.max(maxx, x); minz = Math.min(minz, z); maxz = Math.max(maxz, z); }
    const s = 200 / Math.max(maxx - minx, maxz - minz);
    const ox = 120 - ((maxx - minx) * s) / 2, oz = 120 - ((maxz - minz) * s) / 2;
    this.mmT = (x, z) => [ox + (x - minx) * s, oz + (z - minz) * s];
    this.mmPts = pts.map(([x, z]) => this.mmT(x, z));
  }
  /** 27-11: riquadri dei settori (uno per settore) sotto i tempi; si rifanno a ogni gara */
  preparaSettori(n) {
    const el = $('hsett');
    el.innerHTML = Array.from({ length: n }, (_, i) => `<span><small>S${i + 1}</small><b>—</b></span>`).join('');
    this._settEl = [...el.children];
    this._popT = 0;
    $('hsettpop').className = '';
  }
  /** fine di un settore del giocatore: riquadro colorato e, al centro, tempo e distacco per 2,5 s */
  settore(e) {
    const L = this._settEl || [];
    if (e.n === 0) L.forEach((c, i) => i && c.classList.add('vecchio'));
    const c = L[e.n];
    const testo = fmtSett(e.tempo);
    if (c) { c.className = e.colore; c.querySelector('b').textContent = testo; }
    const pop = $('hsettpop');
    const d = e.delta == null || !e.valido ? '' : ` <i>${e.delta < 0 ? '−' : '+'}${Math.abs(e.delta).toFixed(3)}</i>`;
    pop.innerHTML = `<small>S${e.n + 1}</small> ${testo}${d}`;
    pop.className = `on ${e.colore}`;
    this._popT = 2.5;
  }
  /** time trial: la medaglia della sessione accanto a «Migliore» (0 = nessuna). Scintilla quando arriva o sale, poi resta */
  medaglia(livello) {
    if (livello === this._med) return;
    this._med = livello;
    const el = $('hmed'), tipo = LIVELLI[livello - 1];
    el.innerHTML = tipo ? iconaMedaglia(tipo) + '<i></i>'.repeat(5) : '';
    if (tipo) el.setAttribute('aria-label', `Medaglia: ${tipo}`); else el.removeAttribute('aria-label');
  }
  message(text, ms = 1800) {
    this.el.msg.textContent = text;
    this.el.msg.classList.add('on');
    this.msgT = ms / 1000;
  }
  camLabel(text) {
    this.el.cam.textContent = text;
    this.el.cam.classList.add('on');
    this.camT = 1.6;
  }
  lights(n) {
    const L = this.el.lights;
    if (n === 0) { L.classList.add('hidden'); L.classList.remove('go'); return; }
    L.classList.remove('hidden');
    L.classList.toggle('go', n < 0);
    [...L.children].forEach((c, i) => c.classList.toggle('on', n > 0 && i < n));
  }
  /** barrette di gas e freno: quanto è premuto ogni pedale (anche quando lo preme il gas o il freno automatico) */
  pedali(player) {
    const e = this.el, g = Math.round(Math.max(0, Math.min(1, player.throttle || 0)) * 50) / 50, f = Math.round(Math.max(0, Math.min(1, player.brake || 0)) * 50) / 50;
    if (g !== this._gas) { this._gas = g; e.gas.style.transform = `scaleY(${g})`; }
    if (f !== this._freno) { this._freno = f; e.freno.style.transform = `scaleY(${f})`; }
  }
  update(dt, race, player, track) {
    const e = this.el;
    if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) e.msg.classList.remove('on'); }
    if (this.camT > 0) { this.camT -= dt; if (this.camT <= 0) e.cam.classList.remove('on'); }
    if (this._popT > 0) { this._popT -= dt; if (this._popT <= 0) $('hsettpop').classList.remove('on'); }
    if (!player) return;
    const st = race.standings();
    e.pos.textContent = st.indexOf(player) + 1;
    e.lap.textContent = Math.max(1, Math.min(race.laps, player.lap || 1));
    e.laps.textContent = Number.isFinite(race.laps) ? race.laps : '';
    if (this._tt !== !!race.timeTrial) {
      // time trial: niente posizione (sei solo) e giri senza limite
      this._tt = !!race.timeTrial;
      $('hposw').style.display = this._tt ? 'none' : '';
      $('hlapsw').style.display = this._tt ? 'none' : '';
      // il tempo del giro va al centro, sotto il nome della curva
      $('hcrono').classList.toggle('hidden', !this._tt);
      $('hcurrow').style.display = this._tt ? 'none' : '';
    }
    if (this._tt) {
      const lancio = player.lap < 1;
      const t = lancio ? 'GIRO DI LANCIO' : fmt(race.time - player.lapStart).replace('—', '0:00.000');
      if (lancio !== this._lancio) { this._lancio = lancio; $('hcrono').classList.toggle('lancio', lancio); }
      if (t !== this._crono) { this._crono = t; $('hcrono').textContent = t; }
    }
    $('hposn').textContent = '/' + race.cars.length;
    e.cur.textContent = race.started && !player.finished ? fmt(race.time - player.lapStart) : player.finished ? fmt(player.lapTimes.at(-1)) : '0:00.000';
    e.best.textContent = fmt(giroMigliore(race, player));
    e.last.textContent = fmt(player.lapTimes.at(-1));
    // giro invalidato → scritta che resta accanto ai tempi fino a fine giro; l'ultimo giro non valido barrato (Circuit Studio rev. 17)
    const inval = race.started && !player.finished && player.lap > 0 && player.lapPulito === false;
    if (inval !== this._inval) { this._inval = inval; $('hinval').classList.toggle('hidden', !inval); e.cur.classList.toggle('nonvalido', inval); }
    const vu = race._validi?.length ? race._validi.at(-1) === false : false;
    if (vu !== this._invU) { this._invU = vu; e.last.classList.toggle('nonvalido', vu); e.last.title = vu ? 'giro non valido' : ''; }
    // limitatore in corsia box (piste di Circuit Studio con pit.limite)
    const lim = !!player.limitatore;
    if (lim !== this._lim) {
      this._lim = lim; $('hlim').classList.toggle('on', lim);
      // il limite della pista (Spa 80 come in F1, Circuit Studio 60)
      const v = race.track?.pit?.limite; if (lim && v) $('hlimv').textContent = Math.round(v * 3.6);
    }
    // time trial: distacco dal ghost allo stesso punto della pista
    const dg = race.timeTrial ? race.deltaGhost : null;
    if ((dg != null) !== this._dOn) { this._dOn = dg != null; $('hdeltarow').classList.toggle('hidden', !this._dOn); }
    if (dg != null) { const el = $('hdelta'); el.textContent = (dg > 0 ? '+' : '−') + Math.abs(dg).toFixed(2); el.style.color = dg > 0 ? '#ff5a4a' : '#3bd16f'; }
        // stato dell'auto (danni meccanici): sagoma colorata + elenco con integrità
    if (race.danniReali && player.dmg) {
      if (!this._dz) {
        this._dz = { box: $('hdanni'), el: {}, li: {} };
        for (const k of ['muso', 'motore', 'cambio', 'alettone', 'r0', 'r1', 'r2', 'r3']) this._dz.el[k] = $('dz-' + k);
        this._dz.box.querySelectorAll('.dlista li').forEach((li) => { this._dz.li[li.dataset.k] = { li, em: li.querySelector('em'), b: li.querySelector('b') }; });
        this._dz.box.classList.remove('hidden');
      }
      const D = player.dmg, col = (v) => (v <= 0.05 ? '#3bd16f' : v < 0.3 ? '#c8e04a' : v < 0.55 ? '#ffd23f' : v < 0.8 ? '#ff8a2a' : '#ff3b2f');
      const set = (k, v) => { const e = this._dz.el[k]; e.classList.toggle('rotto', v >= 1); e.style.fill = v >= 1 ? '' : col(v); };
      const riga = (k, v) => { const r = this._dz.li[k]; const ok = Math.max(0, 1 - v); r.em.style.width = `${(ok * 100).toFixed(0)}%`; r.em.style.background = col(v); r.b.textContent = v >= 1 ? 'KO' : `${Math.round(ok * 100)}%`; r.li.classList.toggle('rotto', v >= 1); };
      set('muso', D.muso); set('motore', D.motore); set('cambio', D.cambio); set('alettone', D.alettone);
      D.ruote.forEach((v, i) => set('r' + i, v));
      riga('muso', D.muso); riga('motore', D.motore); riga('cambio', D.cambio); riga('alettone', D.alettone); riga('ruote', Math.max(...D.ruote));
    } else if (this._dz) { this._dz.box.classList.add('hidden'); this._dz = null; }
    const pen = player.pen || 0;
    if (pen !== this._pen) { this._pen = pen; $('hpenrow').classList.toggle('hidden', !pen); $('hpen').textContent = `+${pen} s`; }
    // scia: si accende sopra il 5% di resistenza in meno, barra piena al 40%
    const dr = player.draft || 0;
    if (!this._scia) this._scia = { el: $('hscia'), em: $('hscia').querySelector('em'), on: false };
    const on = dr > 0.05;
    if (on !== this._scia.on) { this._scia.on = on; this._scia.el.classList.toggle('on', on); }
    if (on) {
      this._scia.em.style.width = `${Math.min(100, (dr / 0.4) * 100).toFixed(0)}%`;
      const forte = dr > 0.25;
      if (forte !== this._scia.forte) { this._scia.forte = forte; this._scia.el.classList.toggle('forte', forte); }
    }
    const kmh = Math.round(player.speed * 3.6);
    e.spd.textContent = kmh;
    // fermo o sotto i 30 km/h per più di 3 s (gara in corso, auto ancora viva): suggerisci il recupero
    const lenta = race.started && !player.finished && !player.distrutta && player.speed * 3.6 < 30;
    this.lento = lenta ? (this.lento || 0) + dt : 0;
    const rec = this.lento > 3;
    if (rec !== this._rec) { this._rec = rec; $('hrecupero').classList.toggle('on', rec); }
    e.gear.textContent = player.gear === -1 ? 'R' : player.speed < 0.5 && player.throttle < 0.05 ? 'N' : player.gear;
    const rv = Math.max(0, Math.min(1, (player.rpm - 1300) / (8300 - 1300)));
    e.rev.style.width = `${rv * 100}%`;
    e.rev.parentElement.classList.toggle('limit', player.rpm > 8100);
    this.pedali(player);
    const cn = track.cornerAt(player.proj.s) || '';
    if (cn !== this._corner) { this._corner = cn; e.corner.textContent = cn; }
    // classifica (4 volte al secondo)
    this._boardT -= dt;
    if (this._boardT <= 0) {
      this._boardT = 0.25;
      const leader = st[0];
      e.board.innerHTML = st.map((c, i) => {
        let gap = '';
        if (i === 0) gap = c.finished ? 'ARRIVO' : `G${Math.max(1, c.lap)}`;
        else gap = testoDistacco(race, leader, c, true);
        const gv = race.giroVeloce?.car === c ? ICONA_GIRO_VELOCE : '';
        return `<li class="${c === player ? 'me' : ''}"><span class="n">${i + 1}</span>${chiGuida(c, gv)}<span class="g">${gap}</span></li>`;
      }).join('');
    }
    this._distT -= dt;
    if (this._distT <= 0) { this._distT = DISTACCHI_OGNI; this.distacchi(race, st, player); }
    if (this._gvT > 0) { this._gvT -= dt; if (this._gvT <= 0) $('hgv').classList.remove('on'); }
    // minimappa
    const g = this.mm;
    g.clearRect(0, 0, 240, 240);
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 9;
    g.beginPath(); this.mmPts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.closePath(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.stroke();
    const sp = track.pointAt(track.startS, 0);
    const [sx, sz] = this.mmT(sp.x, sp.z);
    g.fillStyle = '#ffd23f'; g.fillRect(sx - 4, sz - 4, 8, 8);
    for (const c of race.cars) {
      const [x, z] = this.mmT(c.x, c.z);
      g.fillStyle = c === player ? '#ff3b2f' : hex(c.livrea.base);
      g.strokeStyle = c === player ? '#fff' : 'rgba(0,0,0,.7)';
      g.lineWidth = 2;
      g.beginPath(); g.arc(x, z, c === player ? 6.5 : 4.5, 0, Math.PI * 2); g.fill(); g.stroke();
    }
  }
}

export function showResults(race) {
  const res = race.results();
  const best = Math.min(...race.cars.map((c) => c.best));
  const me = res.findIndex((r) => r.car === race.player);
  $('rtitle').textContent = race.player && race.player.ritirato ? 'Ritirato · auto distrutta' : me === 0 ? 'Vittoria!' : me >= 0 ? `Arrivato ${me + 1}°` : 'Bandiera a scacchi';
  const lead = res[0].tempo;
  $('rtable').innerHTML = `<tr><th>Pos</th><th>Pilota</th><th>Auto</th><th>Tempo</th><th>Giro migliore</th></tr>` +
    res.map((r, i) => `<tr class="${r.car === race.player ? 'me' : ''}"><td class="p">${r.rit ? '—' : i + 1}</td><td><div class="chi-guida">${chiGuida(r.car)}</div></td><td>${r.car.spec.nome}</td>
      <td>${r.rit ? `<span class="pen">RIT · ${r.giri} giri</span>` : i === 0 ? fmt(r.tempo) : '+' + (r.tempo - lead >= 60 ? fmt(r.tempo - lead) : (r.tempo - lead).toFixed(3))}${r.stimato ? '*' : ''}${r.pen ? ` <span class="pen" title="penalità incluse nel tempo">(+${r.pen} s)</span>` : ''}</td><td style="${r.best === best ? 'color:#c77dff;font-weight:800' : ''}">${fmt(r.best)}${race.giroVeloce?.car === r.car ? ICONA_GIRO_VELOCE : ''}</td></tr>`).join('');
  // 27-11: i tuoi giri con i settori; viola = migliore della gara fra tutte le auto in quel settore
  const p = race.player, nS = (race.confini?.length || 0) + 1;
  $('rsett').innerHTML = p && p.giriSett?.length ? `<h4>I tuoi giri · settori</h4><table class="tsett"><tr><th>Giro</th><th>Tempo</th>${Array.from({ length: nS }, (_, i) => `<th>S${i + 1}</th>`).join('')}</tr>` +
    p.giriSett.map((g, i) => `<tr><td class="p">${i + 1}</td><td>${fmt(p.lapTimes[i])}</td>${Array.from({ length: nS }, (_, k) => {
      const x = g[k]; const c = !x ? '' : x.colore === 'grigio' ? 'grigio' : x.t <= race.bestSett[k] + 1e-9 ? 'viola' : x.t <= p.bestSett[k] + 1e-9 ? 'verde' : '';
      return `<td class="sett ${c}">${x ? fmtSett(x.t) : '—'}</td>`;
    }).join('')}</tr>`).join('') + `<tr class="ideale"><td></td><td>Ideale ${fmt(p.bestSett.reduce((a, b) => a + b, 0))}</td>${p.bestSett.map((t, k) => `<td class="sett ${t <= race.bestSett[k] + 1e-9 ? 'viola' : ''}">${fmtSett(t)}</td>`).join('')}</tr></table>` : '';
}

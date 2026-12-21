// Schermata dei record (30-11-2026 sera, Gabriele: «una pagina a sé per tutta la questione dei record, consultabile per
// ogni pista e ogni modalità»). A tutto schermo dal trofeo del menu, con un indirizzo suo: #record/<pista>/<gara|tempo>.
// In alto il palco 3D (ui/palco.js): il plastico del circuito con l'auto del re che rifà il giro del record (zoomabile,
// con play/pausa, velocità e mirino) e, in evidenza, il re: nome, tempo e la sfida al suo ghost. Ogni variante di un
// circuito è una pista a sé, con la sua scheda nell'elenco. Sopra il palco: pista (elenco completo), versione. Sotto:
//  - a destra la classifica (schede Gara e Time trial), mondiale (primi 50, dieci per pagina col re sempre in cima, oro
//    argento e bronzo, «Sfida» sulle righe col ghost) o del dispositivo;
//  - a sinistra il tuo personale (giro migliore, posizione, settori migliori) con le sfide rapide: il mio, chi mi sta sopra, il campione;
//  - i tuoi giri: tutti i tentativi con tutti i giri, validi e no (il tempo solo sui validi). Dal server (solo i tuoi, da
//    qualunque dispositivo col codice) o, senza server, dallo storico del dispositivo;
//  - in fondo: codice di recupero, «Hai già un codice?», record del dispositivo da mandare, storico delle gare.
import * as REC from './record.js';
import * as MON from './mondiale.js';
import { fmt, raggruppaCircuiti, outlineSVG } from './ui.js';
import { storiaPista, chiaveRecord, versionePista } from './versioni.js';
import { elencoGhost, caricaGhost } from '../gfx/ghost.js';
import { CARS } from '../sim/car.js';
import { PORTO, COLLINE } from '../sim/tracks.js';
import { LIVREE } from '../sim/race.js';
import { PalcoRecord } from './palco.js';
import * as FINTA from './classificafinta.js';
import { Giro, giroRicostruito } from './giro.js';
import { chiudiGhost } from '../sim/ghostdati.js';
import { Telemetria } from './telemetria.js';
import * as PIL from './pilota.js';
import * as COM from './comunicazioni.js';   // 11-12: record battuti
import { preferito, serie } from '../sim/statistiche.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtS = (t) => (Number.isFinite(t) && t > 0 ? (t >= 60 ? fmt(t) : t.toFixed(3)) : '—');
export { ICONA_GARA, ICONA_TEMPO, iconaModalita } from './record.js';
/** simbolo della telemetria: tre tracce su una griglia */
const ICONA_TELE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 20h18" stroke="currentColor" stroke-width="1.6" fill="none" opacity=".5"/><path d="M3 15l4-6 4 3 4-7 6 5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const { iconaModalita } = REC;
const MODI = { gara: 'Gara', tempo: 'Time trial' };
const PER_PAGINA = 10;
const METEO = { sereno: '☀', nuvoloso: '☁', pioggia: '☂' };
const km = (m) => `${(m / 1000).toLocaleString('it-IT', { maximumFractionDigits: 2 })} km`;
/** livrea della riga (indice in LIVREE) o null: dà i colori al tassellino */
const livreaDi = (r) => (Number.isInteger(r?.livery) ? LIVREE[r.livery] || null : null);
const css = (n) => `#${n.toString(16).padStart(6, '0')}`;
/** circuito e variante di una pista («Roncacircuit», «Nenni»; Monza senza variante) */
const nomiPista = (p) => (p.mondo === 'pacchetto' ? { circuito: p.circuitoNome || p.nome, variante: p.variante || '' } : { circuito: p.nome, variante: '' });
const pidDi = (p) => (p.mondo === 'voxel' ? p.id : `${p.id}-${p.versioni.at(-1).k}`);
const ddmm = (d) => (d ? `${d.slice(8, 10)}-${d.slice(5, 7)}` : '');
/** pillolino verticale coi colori dell'auto del tempo (base e secondo colore della livrea); a righe grigie se non si sa */
const tassello = (r) => { const L = livreaDi(r); return `<i class="rp-tassello${L ? '' : ' ignoto'}"${L ? ` style="--c1:${css(L.base)};--c2:${css(L.sec)}"` : ''}></i>`; };
// curve: i pacchetti le hanno contate; per le piste a cubetti quelle numerate dei circuiti veri, le nominate degli altri
const CURVE = { monza: 11, spa: 19, porto: PORTO.curve?.length, colline: COLLINE.curve?.length };
const curveDi = (p) => p.curve || CURVE[p.id] || null;
/** che pista è: vera (rifatta dai dati del circuito), originale (inventata), sulle strade vere (inventata su una mappa reale);
 *  e se è un cittadino o un autodromo */
const TIPI = {
  vero: { nome: 'Reale', titolo: 'Circuito reale, rifatto dai dati veri', ic: '<path d="M4 21V4h12l-2 4 2 4H6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' },
  originale: { nome: 'Originale', titolo: 'Circuito originale, inventato', ic: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' },
  mappa: { nome: 'Mappa reale', titolo: 'Inventato sulle strade vere di un paese', ic: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' },
  citta: { nome: 'Cittadino', titolo: 'Circuito cittadino', ic: '<path d="M3 21V9l5-3v15M8 21V4h8v17M16 21v-9l5 2v7M2 21h20M11 8h2M11 12h2M11 16h2" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' },
  autodromo: { nome: 'Autodromo', titolo: 'Autodromo permanente', ic: '<path d="M7 5h10a5 5 0 010 10h-3l-3 4H7a5 5 0 010-10h3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="7" cy="14" r="1.4" fill="currentColor"/>' },
};
const VERI = new Set(['monza', 'spa']);
const tipoDi = (p) => (p.mondo === 'pacchetto' ? 'mappa' : VERI.has(p.id) ? 'vero' : 'originale');
const genereDi = (p) => (p.mondo === 'pacchetto' || /^Cittadino/.test(p.sottotitolo || '') ? 'citta' : 'autodromo');
const icona = (k) => `<span class="rp-tipo" title="${TIPI[k].titolo}"><svg viewBox="0 0 24 24" aria-hidden="true">${TIPI[k].ic}</svg><small>${TIPI[k].nome}</small></span>`;

export class PaginaRecord {
  /** app = Cubo Corse (piste, settings, avviaSfida, apriStorico) */
  constructor(app) {
    this.app = app;
    this.el = $('recordpag');
    this.fonte = 'mondo';
    this.tok = 0;
    this.ghost = new Map();
    window.addEventListener('hashchange', () => this.daIndirizzo());
  }
  get aperta() { return this.el.classList.contains('show'); }

  /** palco 3D e contenitore del resto: si fanno una volta, il palco resta fra un'apertura e l'altra */
  guscio() {
    if (this.palcoEl) return;
    this.el.innerHTML = '<div class="rp-palco"><div class="rp-sopra"></div><div class="rp-re"></div><div class="rp-scelta hidden" role="dialog" aria-label="Scegli il circuito"></div><div class="rp-senza3d hidden"></div></div><div class="rp"></div>';
    this.palcoEl = this.el.querySelector('.rp-palco');
    this.palco = new PalcoRecord(this.palcoEl, { trackDi: (p) => this.app.datiVoxel?.tracks?.[p.id] });
    if (!this.palco.ok) this.palcoEl.querySelector('.rp-senza3d').classList.remove('hidden');
    this.el.addEventListener('click', (e) => { if (!e.target.closest('.rp-scelta, .rp-scegli')) this.chiudiElenco(); });
  }
  resto() { return this.el.querySelector('.rp'); }
  /** a ogni fotogramma (main.js), a pagina aperta: il palco */
  // (con l'elenco dei circuiti aperto il palco sta fermo: sotto la sfocatura non serve muoverlo)
  disegna(dt) { if (this.vista === 'record' && !this.elencoAperto) this.palco?.disegna(dt); }
  get elencoAperto() { const e = this.palcoEl?.querySelector('.rp-scelta'); return !!e && !e.classList.contains('hidden'); }

  /** apre sulla pista (id del gioco con la variante A/B, es. «roncadelle-nenni-B» o «monza») e la modalità */
  apri(pistaId, modalita, v = null) {
    const a = this.app, t = a.pista();
    // 11-12: dal trofeo con un record battuto da vedere, si apre lì (il più recente)
    const nv = !pistaId && COM.daVedere().find((x) => this.scomponi(COM.pistaDaChiave(x.pk)));
    if (nv) { pistaId = COM.pistaDaChiave(nv.pk); modalita = nv.modalita; v = COM.versioneDaChiave(nv.pk); }
    this.sel = this.scomponi(pistaId || a.pistaId()) || { tId: t.id, ver: a.versione(t) };
    this.modalita = modalita === 'gara' || modalita === 'tempo' ? modalita : a.settings.modo === 'tempo' ? 'tempo' : 'gara';
    this.v = null;
    if (v && v !== this.versioneAttuale() && this.storia().some((e) => e.v === v)) this.v = v;
    this.vista = 'record';
    this.el.classList.add('show');
    this.scriviIndirizzo();
    this.render();
  }
  /** 30-11 notte: le statistiche del pilota (#pilota) */
  apriPilota() {
    if (!this.sel) { const t = this.app.pista(); this.sel = { tId: t.id, ver: this.app.versione(t) }; this.modalita = this.app.settings.modo === 'tempo' ? 'tempo' : 'gara'; }
    this.vista = 'pilota';
    this.el.classList.add('show');
    history.replaceState(null, '', `${location.pathname}${location.search}#pilota`);
    this.renderPilota();
  }
  /** chiude l'elenco dei circuiti se è aperto (Esc chiude prima quello, poi la pagina) */
  chiudiElenco() {
    const el = this.el.querySelector('.rp-scelta');
    if (!el || el.classList.contains('hidden')) return false;
    el.classList.add('hidden'); this.el.querySelector('.rp-scegli')?.setAttribute('aria-expanded', 'false');
    this.el.classList.remove('con-elenco');
    return true;
  }
  chiudi() {
    this.el.classList.remove('show');
    if (location.hash.startsWith('#record')) history.replaceState(null, '', location.pathname + location.search);
  }
  /** #record/<pista>/<modalità> all'avvio o se cambia l'indirizzo */
  daIndirizzo() {
    if (location.hash === '#pilota') { if (this.app.mode === 'menu' && !(this.aperta && this.vista === 'pilota')) this.apriPilota(); return; }
    const m = location.hash.match(/^#record(?:\/([\w-]+))?(?:\/(gara|tempo))?/);
    if (m && this.app.mode === 'menu') { if (!this.aperta || this.vista === 'pilota' || this.pistaId() !== m[1] || this.modalita !== m[2]) this.apri(m[1], m[2]); }
    else if (!m && this.aperta) this.chiudi();
  }
  scriviIndirizzo() { if (this.vista === 'pilota') return; history.replaceState(null, '', `${location.pathname}${location.search}#record/${this.pistaId()}/${this.modalita}`); }

  /** «roncadelle-nenni-B» → { tId: 'roncadelle-nenni', ver: 'B' }; «monza» → { tId: 'monza', ver: '' } */
  scomponi(id) {
    for (const t of this.app.piste) {
      if (t.mondo === 'voxel' && t.id === id) return { tId: t.id, ver: '' };
      if (t.mondo === 'pacchetto') for (const v of t.versioni) if (`${t.id}-${v.k}` === id) return { tId: t.id, ver: v.k };
    }
    return null;
  }
  traccia() { return this.app.piste.find((t) => t.id === this.sel.tId) || this.app.piste[0]; }
  pistaId() { const t = this.traccia(); return t.mondo === 'voxel' ? t.id : `${t.id}-${this.sel.ver || t.versioni.at(-1).k}`; }
  storia() { return storiaPista(this.pistaId()); }
  versioneAttuale() { return this.storia().at(-1).v; }
  pk() { return chiaveRecord(this.pistaId(), this.v ?? this.versioneAttuale()); }
  /** sceglie la pista (variante del circuito, versione A/B tenuta se c'è) e ridisegna */
  scegliPista(p) {
    this.sel = { tId: p.id, ver: p.mondo === 'pacchetto' ? (p.versioni.some((z) => z.k === this.sel.ver) ? this.sel.ver : p.versioni.at(-1).k) : '' };
    this.v = null; this.scriviIndirizzo(); this.render();
  }

  render() {
    this.guscio();
    // la classifica riparte dalla prima pagina quando cambiano pista, modalità o fonte
    const kp = `${this.pistaId()}|${this.v}|${this.modalita}|${this.fonte}`;
    if (kp !== this._kPagina) { this._kPagina = kp; this.pagina = 0; }
    this.palcoEl.classList.remove('hidden');
    const t = this.traccia();
    this.renderSopra(t);
    this.palco.mostraPista(t, this.sel.ver || t.versioni?.at(-1).k || 'B');
    this.palcoEl.querySelector('.rp-senza3d').classList.toggle('hidden', this.palco.ok);
    if (!this.palco.ok) this.palcoEl.querySelector('.rp-senza3d').innerHTML = outlineSVG(t.outline);
    this.renderResto();
    this.carica(++this.tok);
  }

  /** sopra il palco: indietro, pista (apre l'elenco), versione, il tuo pilota */
  renderSopra(t) {
    const storia = this.storia(), att = this.versioneAttuale(), v = this.v ?? att, nuovo = (b) => (b ? ' nuovo' : '');
    const verSel = this.sel.ver || t.versioni?.at(-1).k, data = (d) => (d ? ` · dal ${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}` : '');
    const { circuito, variante } = nomiPista(t);
    const S = this.palcoEl.querySelector('.rp-sopra');
    S.innerHTML = `<div class="rp-sx">
        <div class="rp-riga"><button class="rp-indietro" aria-label="Indietro">‹</button><span class="rp-occhiello">Record</span></div>
        <button class="rp-scegli${nuovo(this.app.piste.some((p) => p !== t && COM.novitaTraccia(p)))}" aria-expanded="false" title="Tutti i circuiti"><b>${esc(circuito)}</b>${variante ? `<em>${esc(variante)}</em>` : ''}<i>▾</i></button>
        <div class="rp-info">${km(t.lunghezza)}${curveDi(t) ? ` · ${curveDi(t)} curve` : ''} · <span title="Versione della pista: quando cambia in un modo che sposta i tempi, la classifica riparte">${storia.length > 1 ? `<select class="rp-vp">${[...storia].reverse().map((e) => `<option value="${e.v}" ${e.v === v ? 'selected' : ''}>pista v${e.v}${e.v === att ? '' : data(e.dal)}</option>`).join('')}</select>` : `pista v${att}`}</span></div>
        ${t.mondo === 'pacchetto' && t.versioni.length > 1 ? `<div class="seg rp-ver">${t.versioni.map((x) => `<button data-v="${x.k}" class="${x.k === verSel ? 'sel' : ''}${nuovo(COM.novitaTraccia(t, { ver: x.k }))}" title="${esc(x.descrizione || '')}">Versione ${x.k}</button>`).join('')}</div>` : ''}
      </div>
      <div class="rp-dx"><button class="rp-apilota">Il tuo pilota</button></div>`;
    const q = (s) => S.querySelector(s), qa = (s) => S.querySelectorAll(s);
    q('.rp-indietro').onclick = () => this.chiudi();
    q('.rp-apilota').onclick = () => this.apriPilota();
    q('.rp-scegli').onclick = () => this.apriElenco();
    qa('.rp-ver button').forEach((b) => { b.onclick = () => { this.sel.ver = b.dataset.v; this.v = null; this.scriviIndirizzo(); this.render(); }; });
    const vp = q('.rp-vp'); if (vp) { vp.onchange = () => { this.v = +vp.value; this.render(); }; vp.onkeydown = (e) => e.stopPropagation(); }
  }

  /** l'elenco di tutte le piste (ogni variante è una pista a sé), a schede, col P1 di ognuna nella modalità scelta */
  apriElenco() {
    const box = this.palcoEl.querySelector('.rp-scelta'), nuovo = (b) => (b ? ' nuovo' : ''), t = this.traccia();
    box.innerHTML = `<div class="rp-scelta-testa"><h3>Scegli il circuito</h3><button class="ico rp-scelta-chiudi" aria-label="Chiudi">✕</button></div>
      <div class="rp-carte">${this.app.piste.map((p) => {
        const { circuito, variante } = nomiPista(p);
        const c = curveDi(p);
        return `<button class="rp-voce${p === t ? ' sel' : ''}${nuovo(COM.novitaTraccia(p))}" data-t="${esc(p.id)}" data-pk="${esc(chiaveRecord(pidDi(p), versionePista(pidDi(p))))}">
          <span class="rp-voce-tipi">${icona(tipoDi(p))}${icona(genereDi(p))}</span>
          <span class="rp-voce-mappa">${outlineSVG(p.outline)}</span><b>${esc(circuito)}</b><em>${esc(variante)}</em>
          <span class="rp-voce-dati"><span><small>Lunghezza</small>${km(p.lunghezza)}</span><span><small>Curve</small>${c ?? '—'}</span></span>
          <span class="rp-voce-re"></span></button>`;
      }).join('')}</div>`;
    box.classList.remove('hidden');
    // con l'elenco aperto sotto non si vede altro (classifica, personale, giri): solo i circuiti
    this.el.classList.add('con-elenco'); this.el.scrollTop = 0;
    this.palcoEl.querySelector('.rp-scegli').setAttribute('aria-expanded', 'true');
    box.querySelector('.rp-scelta-chiudi').onclick = () => this.chiudiElenco();
    box.querySelectorAll('.rp-voce').forEach((b) => {
      b.onclick = () => { this.chiudiElenco(); this.scegliPista(this.app.piste.find((y) => y.id === b.dataset.t)); };
    });
    box.querySelector('.rp-voce.sel')?.focus();
    this.reElenco(box);
  }
  /** il P1 di ogni pista nelle schede dell'elenco (mondo, se no il dispositivo): riquadro P1, colore dell'auto, nome, tempo */
  async reElenco(box) {
    let mondo = null;
    if (FINTA.attiva()) mondo = FINTA.recordFinti(this.app.piste.map((p) => ({ pista: p, pk: chiaveRecord(pidDi(p), versionePista(pidDi(p))) })));
    else try { mondo = MON.server() ? await MON.recordMondiali() : null; } catch { /* senza: il dispositivo */ }
    box.querySelectorAll('.rp-voce').forEach((b) => {
      const r = mondo?.[b.dataset.pk]?.[this.modalita] || REC.board(b.dataset.pk, this.modalita)[0];
      b.querySelector('.rp-voce-re').innerHTML = r
        ? `<span class="rp-p1">P1</span>${tassello(r)}<span class="rp-p1-nome">${esc(String(r.nome || '').toLocaleLowerCase('it'))}</span><span class="rp-p1-t">${fmt(r.tempo)}</span>`
        : '<span class="rp-p1 vuoto">P1</span><i>trono libero</i>';
    });
  }

  /** sotto il palco: a destra la classifica, a sinistra il tuo personale e i tuoi giri; piede */
  renderResto() {
    const server = !!MON.server(), finta = FINTA.attiva(), conMondo = server || finta;
    // 11-12: il record battuto su questa pista e modalità si mostra una volta in testa alla classifica, poi è «visto»
    const nov = COM.daVedere().find((x) => x.pk === this.pk() && x.modalita === this.modalita);
    COM.segnaVisto(this.pk(), this.modalita);
    const novTxt = nov ? COM.testo(nov, this.app.nomiPiste?.[this.pistaId()] || this.traccia().nome, fmt) : null;
    const R = this.resto(), t = this.traccia(), verSel = this.sel.ver || t.versioni?.at(-1).k;
    R.classList.add('rp-ampio');
    // gara e time trial: due schede della stessa classifica, attaccate sopra di lei
    R.innerHTML = `<div class="rp-corpo">
        <section class="rp-class"><div class="rp-modi" role="tablist">${['gara', 'tempo'].map((m) => `<button role="tab" aria-selected="${m === this.modalita}" data-m="${m}" class="${m === this.modalita ? 'on' : ''}${COM.novitaTraccia(t, { ver: verSel, modalita: m }) ? ' nuovo' : ''}">${iconaModalita(m)}${MODI[m]}</button>`).join('')}</div>
          <div class="rp-class-testa"><h3>Classifica</h3></div>
          ${finta ? '<p class="rp-finta">Classifica finta di prova: piloti e tempi inventati (strumenti di prova)</p>' : ''}
          ${novTxt ? `<div class="rp-novita"><b>${esc(novTxt.titolo)}</b>${esc(novTxt.testo)}<button class="rp-novsfida">${esc(novTxt.invito)} ›</button></div>` : ''}
          ${conMondo ? `<div class="rec-fonte"><button data-f="mondo" class="${this.fonte === 'mondo' ? 'on' : ''}">Mondiale</button><button data-f="locale" class="${this.fonte === 'locale' ? 'on' : ''}">Su questo dispositivo</button></div>` : ''}
          <div class="rp-tab"><p class="rec-vuoto">Caricamento…</p></div></section>
        <section class="rp-pers"><h3>Il tuo personale</h3><div class="rp-perscorpo"><p class="rec-vuoto">Caricamento…</p></div></section>
        <section class="rp-giri"><h3>I tuoi giri</h3><div class="rp-giricorpo"><p class="rec-vuoto">Caricamento…</p></div></section>
      </div>
      <div class="rp-piede"></div>`;
    // 11-12: dall'avviso, sfida subito chi ti ha superato (il ghost di chi ti sta sopra, o del campione se eri il re)
    const ns = R.querySelector('.rp-novsfida'); if (ns && nov) ns.onclick = () => this.sfida({ tipo: nov.tipo === 'record' ? 'campione' : 'sopra' });
    R.querySelectorAll('.rec-fonte button').forEach((b) => { b.onclick = () => { this.fonte = b.dataset.f; this.render(); }; });
    R.querySelectorAll('.rp-modi button').forEach((b) => { b.onclick = () => { this.modalita = b.dataset.m; this.scriviIndirizzo(); this.render(); }; });
  }
  righeLocali() { return REC.board(this.pk(), this.modalita).map((r, i) => ({ ...r, pos: i + 1, nome: String(r.nome || '').toLocaleLowerCase('it') })); }

  /**
   * classifica a torre: posizione (oro, argento, bronzo), pillolino coi colori dell'auto, nome e in linea auto, comando,
   * meteo e data, tempo (viola il più veloce) col distacco dal primo, Sfida al ghost
   */
  htmlTorre(righe, mondo, c = null) {
    if (!righe.length) return '<p class="rec-vuoto">Ancora nessun tempo su questa pista. Il primo giro pulito è tuo.</p>';
    const primo = righe[0].pos === 1 ? righe[0].tempo : NaN;
    // dieci per pagina; dalla seconda il re resta in cima
    const pagine = Math.ceil(righe.length / PER_PAGINA), pg = Math.min(this.pagina || 0, pagine - 1);
    const vis = righe.slice(pg * PER_PAGINA, (pg + 1) * PER_PAGINA), re = pg && righe[0].pos === 1 ? righe[0] : null;
    const riga = (r) => {
      const gap = REC.distacco(r.tempo, primo);
      const det = [esc(r.auto || ''), REC.iconaComando(r.comando), METEO[r.meteo] || '', esc(ddmm(r.data))].filter(Boolean).join('<span class="pt">·</span>');
      return `<tr class="${r.mio ? 'mio' : ''}${r.pos <= 3 ? ` p${r.pos}` : ''}">
      <td class="r"><span>${r.pos}</span></td><td class="k">${tassello(r)}</td>
      <td class="n"><div><b>${esc(r.nome)}</b><small>${det}</small></div></td>
      <td class="t${r.pos === 1 ? ' viola' : ''}">${fmt(r.tempo)}${gap ? `<small class="g">${gap}</small>` : ''}</td>
      <td class="sf">${mondo && r.ghost && !r.mio ? `<button class="sfida" data-pos="${r.pos}" title="Sfida il ghost di ${esc(r.nome)} in time trial">Sfida</button>` : ''}</td></tr>`;
    };
    // tu, se non sei nella pagina: in fondo
    const mio = c?.mio || righe.find((r) => r.mio), sep = '<tr class="sep"><td colspan="5">…</td></tr>';
    const fuori = mio && !vis.some((r) => r.mio) && mio !== re ? `${sep}${riga(mio)}` : '';
    const pagin = pagine > 1 ? `<nav class="rp-pagine" aria-label="Pagine della classifica"><button data-p="${pg - 1}" ${pg ? '' : 'disabled'} aria-label="Pagina precedente">‹</button>${Array.from({ length: pagine }, (_, k) => `<button data-p="${k}" class="${k === pg ? 'on' : ''}" ${k === pg ? 'aria-current="page"' : ''} title="Dal ${k * PER_PAGINA + 1}° al ${Math.min(righe.length, (k + 1) * PER_PAGINA)}°">${k + 1}</button>`).join('')}<button data-p="${pg + 1}" ${pg < pagine - 1 ? '' : 'disabled'} aria-label="Pagina successiva">›</button></nav>` : '';
    return `<table class="rec-tab rp-torre">${re ? `${riga(re)}${sep}` : ''}${vis.map(riga).join('')}${fuori}</table>${pagin}${c ? `<div class="rec-tot">${c.totale} ${c.totale === 1 ? 'pilota' : 'piloti'} nel mondo</div>` : ''}`;
  }
  /** la torre nella sua scheda, coi tasti Sfida e le pagine */
  mostraTorre(righe, mondo, c = null) {
    const box = this.el.querySelector('.rp-tab'); if (!box) return;
    box.innerHTML = this.htmlTorre(righe, mondo, c);
    box.querySelectorAll('button.sfida').forEach((b) => { b.onclick = () => this.sfidaPos(+b.dataset.pos); });
    box.querySelectorAll('.rp-pagine button').forEach((b) => { b.onclick = () => { this.pagina = +b.dataset.p; this.mostraTorre(righe, mondo, c); }; });
  }

  async carica(tok) {
    const pk = this.pk(), m = this.modalita, finta = FINTA.attiva(), server = !!MON.server() && !finta, vivo = () => tok === this.tok && this.aperta;
    const E = this.el, q = (s) => E.querySelector(s);
    let cl = null, st = null, err = null;
    if (finta) cl = FINTA.classificaFinta(this.traccia(), pk, m, MON.nomeGiocatore() || REC.ultimoNome() || 'tu');
    else if (server) {
      try { [cl, st] = await Promise.all([MON.classifica(pk, m, 50), MON.storico(pk, m)]); } catch (e) { err = e; }
      if (!vivo()) return;
    }
    // la tua riga senza livrea (server di prima): quella del tuo ghost, se è lo stesso tempo
    const mioG = caricaGhost(pk);
    for (const r of [...(cl?.righe || []), cl?.mio]) if (r?.mio && !Number.isInteger(r.livery) && Number.isInteger(mioG?.livery) && Math.abs(mioG.tempo - r.tempo) < 0.002) r.livery = mioG.livery;
    // classifica
    const loc = this.righeLocali(), daMondo = (server || finta) && this.fonte === 'mondo' && !err;
    if ((server || finta) && this.fonte === 'mondo' && err) q('.rp-tab').innerHTML = `<p class="rec-vuoto">Classifica mondiale non raggiungibile (${esc(err.message)}).</p>`;
    else if (daMondo) this.mostraTorre(cl.righe, true, cl);
    else this.mostraTorre(loc, false);
    this.righe = daMondo ? cl.righe : loc;
    // il re in evidenza sul palco e il suo giro sul plastico
    this.mostraRe(daMondo);
    this.guarda(1, tok);
    // personale
    // il primo di adesso (mondo se c'è, altrimenti il dispositivo): i distacchi del personale e dei tuoi giri sono da lui
    this.primo = cl?.righe?.[0]?.pos === 1 ? cl.righe[0].tempo : loc[0]?.tempo ?? null;
    const dist = (x) => { const d = REC.distacco(x, this.primo); return d ? ` <span class="rp-dist">${d} dal primo</span>` : ''; };
    const mio = cl?.mio, sett = st?.riepilogo?.settori?.length ? st.riepilogo.settori : m === 'tempo' ? REC.settoriRecord(pk) : null;
    const haGhost = !!(server && mio) || (m === 'tempo' && mioG?.dati?.length > 0);
    const sopraEsiste = mio && mio.pos > 1, campioneEsiste = cl?.righe?.length && !(mio && mio.pos === 1);
    const viola = (t) => (Number.isFinite(t) && Number.isFinite(this.primo) && Math.abs(t - this.primo) < 0.0005 ? ' viola' : '');
    q('.rp-perscorpo').innerHTML = `
      <div class="rp-big">${mio ? `<span class="rp-bigt${viola(mio.tempo)}">${fmt(mio.tempo)}</span>${dist(mio.tempo)} <small>${mio.pos}° su ${cl.totale} nel mondo</small>` : loc[0] ? `<span class="rp-bigt${viola(loc[0].tempo)}">${fmt(loc[0].tempo)}</span> <small>migliore sul dispositivo${server ? ' · nel mondo non c\'è ancora' : ''}</small>` : '<small>Ancora nessun giro valido qui.</small>'}</div>
      ${sett && sett.some((x) => Number.isFinite(x)) ? `<div class="rp-sett">${sett.map((x, i) => `<span><small>S${i + 1}</small>${fmtS(x)}</span>`).join('')}<span class="ideale"><small>Ideale</small>${sett.every(Number.isFinite) ? fmt(sett.reduce((a, b) => a + b, 0)) : '—'}</span></div>` : ''}
      <div class="rp-sfide"><small>Sfida in time trial</small>
        <button data-s="mio" ${mio || loc[0] ? '' : 'disabled'}>Il mio ghost</button>
        ${server ? `<button data-s="sopra" ${sopraEsiste ? '' : 'disabled'} title="${mio ? '' : 'Prima manda un tuo giro'}">Chi mi sta sopra</button><button data-s="campione" ${campioneEsiste ? '' : 'disabled'}>Il campione del mondo</button>` : ''}</div>
      <button class="rp-telebtn" ${haGhost ? '' : 'disabled'} title="${haGhost ? 'Velocità, gas, freno e sterzo del tuo giro migliore' : 'Ancora nessun tuo ghost su questa pista'}">${ICONA_TELE}Telemetria</button>`;
    E.querySelectorAll('.rp-sfide button').forEach((b) => { b.onclick = () => this.sfida({ tipo: b.dataset.s }); });
    E.querySelector('.rp-telebtn').onclick = () => this.apriTelemetria(mio && server, m === 'tempo' ? mioG : null);
    // i tuoi giri
    this.giri = { pk, sessioni: [], prima: null };
    if (st) this.mostraGiri(st, false);
    else this.mostraGiriLocali();
    this.piede();
  }

  /** telemetria del tuo giro migliore qui: il tuo ghost del mondo (da qualunque dispositivo) o, se non c'è, quello del
   *  dispositivo (time trial) */
  async apriTelemetria(dalMondo, locale) {
    const pk = this.pk(), m = this.modalita, tok = this.tok;
    let g = null;
    if (dalMondo) { try { g = await MON.ghostMondo({ pista: pk, modalita: m, tipo: 'mio' }); } catch (e) { console.warn('ghost per la telemetria', e); } }
    if (!(g?.dati?.length > 90)) g = locale;
    if (tok !== this.tok || !this.aperta) return;
    if (!(g?.dati?.length > 90)) { this.app.toast('Ghost non disponibile'); return; }
    const t = this.traccia(), nome = t.mondo === 'voxel' ? t.nome : `${t.nome} ${this.sel.ver || ''}`.trim();
    (this.tele ||= new Telemetria()).apri(g, { pista: t, nome, modalita: m });
  }
  get telemetriaAperta() { return !!this.tele?.aperta; }
  chiudiTelemetria() { this.tele?.chiudi(); }

  /** sul palco il re: P1, nome e tempo in grande, auto, sfida al suo ghost; o il trono libero */
  mostraRe(daMondo = this.daMondo) {
    this.daMondo = daMondo;
    const r = this.righe?.[0]?.pos === 1 ? this.righe[0] : null, box = this.palcoEl.querySelector('.rp-re');
    if (!r) { box.innerHTML = '<div class="rp-re-occ"><span class="rp-p1 vuoto">P1</span>Trono libero</div><div class="rp-re-vuoto">Il primo giro pulito ti mette la corona.</div>'; return; }
    const det = [esc(r.auto || ''), REC.iconaComando(r.comando), METEO[r.meteo] || '', esc(ddmm(r.data))].filter(Boolean).join('<span class="pt">·</span>');
    const sfidabile = daMondo && r.ghost && !r.mio;
    box.innerHTML = `<div class="rp-re-occ"><span class="rp-p1">P1</span>Giro più veloce</div>
      <div class="rp-re-nome">${tassello(r)}<b>${esc(String(r.nome || '').toLocaleLowerCase('it'))}</b></div>
      <div class="rp-re-t">${fmt(r.tempo)}</div><div class="rp-re-det">${det}</div>
      ${sfidabile ? `<button class="rp-re-sfida go">Sfida il suo ghost</button>` : r.mio ? '<div class="rp-re-tuo">Il record è tuo</div>' : ''}`;
    const b = box.querySelector('.rp-re-sfida'); if (b) b.onclick = () => this.sfidaPos(1);
  }
  /** sfida il ghost del pilota in posizione `pos` (nella classifica finta i ghost non ci sono) */
  sfidaPos(pos) {
    if (this.righe?.find((x) => x.pos === pos)?.finto) { this.app.toast('Classifica finta di prova: qui i ghost non ci sono'); return; }
    this.sfida(pos === 1 ? { tipo: 'campione' } : { tipo: 'pos', pos });
  }

  /** sul plastico il giro del pilota in posizione `pos` (ghost vero se c'è, se no ricostruito) e il tuo accanto */
  async guarda(pos, tok = this.tok) {
    const r = this.righe?.find((x) => x.pos === pos) || null;
    if (!this.palco?.ok || (pos > 1 && !r)) return;
    const t = this.traccia(), pk = this.pk(), m = this.modalita, k = `${pk}|${m}|${pos}|${r?.tempo}`;
    let g = null;
    if (r?.ghost && !r.finto && MON.server()) {
      try { g = this.ghost.get(k) || (await MON.ghostMondo({ pista: pk, modalita: m, tipo: 'pos', pos })); this.ghost.set(k, g); } catch (e) { console.warn('ghost per il plastico', e); }
      if (tok !== this.tok || !this.aperta) return;
    }
    const mioG = m === 'tempo' ? caricaGhost(pk) : null;
    if (!g?.dati?.length && mioG && r && !MON.server() && Math.abs(mioG.tempo - r.tempo) < 0.002) g = mioG;   // il re del dispositivo col suo ghost
    const spec = (g && (CARS.find((c) => c.id === g.specId) || CARS[g.specIdx])) || CARS.find((c) => c.id === r?.specId || c.nome === r?.auto) || CARS[t.mondo === 'voxel' ? 0 : 3];
    const vero = g?.dati?.length > 90;
    const giro = vero ? new Giro(g.dati, g.canali) : giroRicostruito(t.centro, r?.tempo || t.lunghezza / 41);
    // l'auto coi colori del tempo: quelli del ghost, se no quelli della riga
    const liv = Number.isInteger(g?.livery) ? g.livery : Number.isInteger(r?.livery) ? r.livery : 0;
    const re = { giro, spec, livrea: LIVREE[liv] || LIVREE[0], stile: this.app.settings.stileAuto, nome: r ? String(r.nome).toLocaleLowerCase('it') : '', veloce: pos === 1 };
    const tuo = mioG && !r?.mio && mioG !== g && mioG.dati?.length > 90
      ? { giro: new Giro(mioG.dati, mioG.canali), spec: CARS.find((c) => c.id === mioG.specId) || CARS[mioG.specIdx] || spec, livrea: LIVREE[mioG.livery] || LIVREE[0], stile: this.app.settings.stileAuto, nome: 'tu' }
      : null;
    // il re e la sua riga prendono i colori del ghost se la riga non li aveva
    if (pos === 1 && r && !Number.isInteger(r.livery) && Number.isInteger(g?.livery)) {
      r.livery = g.livery; this.mostraRe();
      const k = this.el.querySelector('.rp-tab tr.p1 td.k'); if (k) k.innerHTML = tassello(r);
    }
    this.palco.mostraGiro(re, tuo);
  }

  mostraGiri(st, aggiungi) {
    const box = this.el.querySelector('.rp-giricorpo');
    if (!box) return;
    this.giri.sessioni.push(...st.sessioni);
    const r = st.riepilogo || this.giri.riepilogo;
    this.giri.riepilogo = r;
    const migl = r?.settori || [];
    const righe = this.giri.sessioni.map((s) => this.htmlSessione(s, migl)).join('');
    box.innerHTML = (r ? `<div class="rp-rie"><span><b>${r.sessioni}</b> tentativi</span><span><b>${r.giri}</b> giri</span><span><b>${r.validi}</b> validi</span><span>migliore <b class="${this.coloreGiro(r.migliore)}">${fmtS(r.migliore)}</b>${r.migliore ? ` <span class="rp-dist">${REC.distacco(r.migliore, this.primo)}</span>` : ''}</span></div>` : '') +
      (righe || '<p class="rec-vuoto">Nessun tentativo su questa pista in questa modalità.</p>') +
      (st.altre ? '<button class="rp-altri">Altri tentativi</button>' : '');
    const altri = box.querySelector('.rp-altri');
    if (altri) altri.onclick = async () => {
      altri.disabled = true;
      try { const nx = await MON.storico(this.giri.pk, this.modalita, this.giri.sessioni.at(-1).id); this.mostraGiri(nx, true); } catch (e) { altri.textContent = e.message; }
    };
  }
  /** senza server (o senza giocatore): lo storico del dispositivo, ultime 50 sessioni */
  mostraGiriLocali() {
    const id = this.pistaId(), v = this.v ?? this.versioneAttuale(), tt = this.modalita === 'tempo';
    const ses = REC.storico().filter((g) => g.pista === id && (g.vPista ?? 1) === v && (g.tipo === 'tempo') === tt && Array.isArray(g.giriDett))
      .map((g) => ({ data: g.data, auto: g.auto, comando: g.comando, pos: tt ? null : g.pos, avversari: null, giri: g.giriDett.map((x, i) => ({ n: i + 1, ...x })) }));
    const giri = ses.flatMap((s) => s.giri), validi = giri.filter((x) => x.valido);
    const settori = [];
    for (const x of validi) (x.sett || []).forEach((t, i) => { if (Number.isFinite(t) && !(settori[i] <= t)) settori[i] = t; });
    const rie = { sessioni: ses.length, giri: giri.length, validi: validi.length, migliore: validi.length ? Math.min(...validi.map((x) => x.tempo)) : null, settori };
    this.mostraGiri({ sessioni: ses, riepilogo: rie, altre: false }, false);
    const box = this.el.querySelector('.rp-giricorpo');
    if (box) box.insertAdjacentHTML('beforeend', `<p class="rp-nota">${MON.server() ? 'I tuoi giri nel mondo compaiono dal primo giro mandato.' : 'Ultimi 50 tentativi di questo dispositivo.'}</p>`);
  }
  /** colore di un tuo tempo come in gara: viola il più veloce di tutti, verde il tuo migliore */
  coloreGiro(t) {
    const pari = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 0.0005;
    return pari(t, this.primo) ? 'viola' : pari(t, this.giri?.riepilogo?.migliore) ? 'verde' : '';
  }
  htmlSessione(s, migl) {
    const gg = s.giri || [], val = gg.filter((x) => x.valido), best = val.length ? Math.min(...val.map((x) => x.tempo)) : null;
    const nS = Math.max(0, ...gg.map((x) => x.sett?.length || 0));
    const d = (s.data || '').replace('T', ' ').slice(0, 16);
    return `<details class="rp-ses"><summary><span class="d">${esc(d)}</span><span>${esc(s.auto || '')}</span><span class="c">${REC.iconaComando(s.comando || '')}</span>
      <span>${gg.length} ${gg.length === 1 ? 'giro' : 'giri'} · ${val.length} validi</span>${s.pos ? `<span>${s.pos}°</span>` : ''}<span class="t ${this.coloreGiro(best)}">${fmtS(best)}${best ? `<small class="rp-dist">${REC.distacco(best, this.primo)}</small>` : ''}</span></summary>
      <table class="rec-tab rp-girit"><tr><th>Giro</th><th>Tempo</th><th title="Distacco dal primo della classifica di adesso">Dal primo</th>${Array.from({ length: nS }, (_, i) => `<th>S${i + 1}</th>`).join('')}</tr>
      ${gg.map((x) => `<tr class="${x.valido && x.tempo === best ? 'me' : ''}"><td>${x.n}</td><td class="tg ${x.valido ? this.coloreGiro(x.tempo) : ''}">${x.valido ? fmt(x.tempo) : '<span class="pen">non valido</span>'}</td><td class="g">${x.valido ? REC.distacco(x.tempo, this.primo) : ''}</td>${Array.from({ length: nS }, (_, i) => { const t = x.sett?.[i]; return `<td class="sett${!x.valido ? ' grigio' : t != null && t === migl[i] ? ' viola' : ''}">${fmtS(t)}</td>`; }).join('')}</tr>`).join('')}</table></details>`;
  }

  /** codice di recupero, «Hai già un codice?», record del dispositivo da mandare, storico delle gare */
  async piede() {
    const box = this.el.querySelector('.rp-piede');
    if (!box) return;
    const server = !!MON.server(), cod = MON.codiceRecupero();
    let offerta = [];
    if (server) { try { const st = await (this._stato || (this._stato = MON.statoServer())); offerta = MON.daMandare(elencoGhost(), st.piste); } catch { this._stato = null; } }
    box.innerHTML = (offerta.length ? `<div class="rec-offerta">Hai ${offerta.length === 1 ? 'un record' : `${offerta.length} record`} del time trial col ghost su questo dispositivo che nel mondo non ci ${offerta.length === 1 ? 'è' : 'sono'} ancora.<div class="btns"><button class="mo-si go">Mandali alla classifica mondiale</button><button class="mo-no">No, grazie</button></div></div>` : '') +
      (server ? `<div class="rec-codice">${cod ? `Il tuo codice: <b>${esc(cod)}</b> · serve a ritrovare i tuoi tempi e i tuoi giri su un altro dispositivo: tienilo da parte.` : 'Il tuo codice per ritrovare tempi e giri su un altro dispositivo arriva col primo giro mandato.'}
        <details><summary>Hai già un codice?</summary><input class="mo-cod" placeholder="CUBO-XXXX-XX" maxlength="14" autocapitalize="characters" autocomplete="off" spellcheck="false"><button class="mo-usa">Usa</button> <span class="mo-esito"></span></details></div>` : '') +
      '<button class="rp-storico link">Storico delle gare</button>';
    box.querySelector('.rp-storico').onclick = () => this.app.apriStorico();
    const inp = box.querySelector('.mo-cod');
    if (inp) {
      const esito = box.querySelector('.mo-esito');
      inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') box.querySelector('.mo-usa').click(); };
      box.querySelector('.mo-usa').onclick = async () => {
        esito.textContent = '…';
        try { const r = await MON.recupera(inp.value); esito.textContent = `Bentornato, ${r.nome}!`; setTimeout(() => this.render(), 1200); } catch (e) { esito.textContent = e.stato === 404 ? 'Codice sconosciuto.' : e.message; }
      };
    }
    const off = box.querySelector('.rec-offerta');
    if (!off) return;
    off.querySelector('.mo-no').onclick = () => { MON.segnaRifiutati(offerta); off.remove(); };
    off.querySelector('.mo-si').onclick = async () => {
      let nome = MON.nomeGiocatore() || REC.ultimoNome();
      if (!nome) nome = await REC.chiediNome(off, 'CLASSIFICA MONDIALE · scegli il tuo nome', '');
      off.innerHTML = 'Invio dei record…';
      let fatti = 0;
      const no = [];
      for (const { pista, g } of offerta) {
        try { await MON.inviaGiro({ pista, modalita: 'tempo', tempo: g.tempo, nome, comando: g.comando || 'tastiera', auto: g.auto || null, specId: g.specId, specIdx: g.specIdx, livery: g.livery, gioco: null, ghost: chiudiGhost(g.dati, g.canali) }); fatti++; } catch (e) {
          no.push(`${pista}: ${e.message}`);
          if (e.stato === 400 || e.stato === 422) MON.segnaRifiutati([{ pista, g }]);
        }
      }
      if (no.length) console.warn('record non mandati:', no);
      this.app.toast(`${fatti} record mandati alla classifica mondiale${no.length ? `, ${no.length} no` : ''}`);
      this.render();
    };
  }

  /** statistiche del pilota: tutti i dispositivi (dal server) o questo dispositivo */
  async renderPilota() {
    const tok = ++this.tok;
    this.guscio();
    this.palcoEl.classList.add('hidden');
    this.resto().classList.remove('rp-ampio');
    this.resto().innerHTML = `<div class="rp-pil"><div class="rp-testa"><button class="rp-indietro" aria-label="Indietro">‹</button><h2>Il tuo pilota</h2><button class="rp-arecord">Record delle piste</button></div><div class="rp-pilcorpo"><p class="rec-vuoto">Caricamento…</p></div></div>`;
    this.resto().querySelector('.rp-indietro').onclick = () => this.chiudi();
    this.resto().querySelector('.rp-arecord').onclick = () => this.apri(this.pistaId(), this.modalita);
    const r = await PIL.statistiche();
    if (tok !== this.tok || !this.aperta) return;
    const st = r.stat, a = this.app, nomeP = (id) => a.nomiPiste?.[id] || id;
    const km = (m) => (m / 1000).toLocaleString('it-IT', { maximumFractionDigits: m < 10000 ? 1 : 0 });
    const hm = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`; };
    const n = (x) => (+x || 0).toLocaleString('it-IT');
    const pl = (x, uno, tanti) => `${n(x)} ${+x === 1 ? uno : tanti}`;
    if (!st.sessioni) { this.el.querySelector('.rp-pilcorpo').innerHTML = '<p class="rec-vuoto">Ancora nessuna partita: le tue statistiche cominciano dalla prima gara o dal primo time trial.</p>'; return; }
    // circuito preferito: tempo alla guida per circuito (le varianti di Roncacircuit insieme)
    const circuiti = raggruppaCircuiti(a.piste), perCirc = {};
    for (const [id, v] of Object.entries(st.perPista)) {
      const t = a.piste.find((x) => id === x.id || id.startsWith(x.id + '-'));
      const c = t ? circuiti.find((x) => x.piste.includes(t)) : null, k = c ? c.nome : nomeP(id);
      const x = perCirc[k] || (perCirc[k] = { metri: 0, secondi: 0, sessioni: 0, giri: 0 });
      for (const f of Object.keys(x)) x[f] += v[f] || 0;
    }
    const pAuto = preferito(st.perAuto, 'metri'), pCirc = preferito(perCirc, 'secondi'), pCom = preferito(st.comandi), pMet = preferito(st.meteo), pOra = preferito(st.ore);
    const sr = serie(st.giorni), g = st.gare;
    const COM = { tastiera: 'Tastiera', controller: 'Controller', telefono: 'Telefono' };
    const tile = (v, l) => `<div class="pil-tile"><b>${v}</b><span>${l}</span></div>`;
    const riga = (l, v) => `<tr><th>${l}</th><td>${v}</td></tr>`;
    const piaz = r.record?.piazzamenti || [];
    const tab = (o, nome) => `<table class="rec-tab pil-tab"><tr><th></th><th class="num">km</th><th class="num">tempo</th><th class="num">partite</th><th class="num">giri</th></tr>${Object.entries(o).sort((x, y) => y[1].metri - x[1].metri).map(([k, v]) => `<tr><td>${esc(nome(k))}</td><td class="num">${km(v.metri)}</td><td class="num">${hm(v.secondi)}</td><td class="num">${n(v.sessioni)}</td><td class="num">${n(v.giri)}</td></tr>`).join('')}</table>`;
    this.el.querySelector('.rp-pilcorpo').innerHTML = `
      <div class="pil-kpi">${tile(km(st.metri), 'km percorsi')}${tile(hm(st.secondi), 'alla guida')}${tile(n(st.sessioni), 'partite')}${tile(n(st.giorni.length), st.giorni.length === 1 ? 'giorno giocato' : 'giorni giocati')}</div>
      <div class="pil-griglia">
        <section><h3>Preferiti</h3><table class="pil-dati">
          ${riga('Auto', pAuto ? `<b>${esc(pAuto.chiave)}</b> · ${km(pAuto.voce.metri)} km, ${n(pAuto.voce.giri)} giri` : '—')}
          ${riga('Circuito', pCirc ? `<b>${esc(pCirc.chiave)}</b> · ${hm(pCirc.voce.secondi)}` : '—')}
          ${riga('Comando', pCom ? `${esc(COM[pCom.chiave] || pCom.chiave)} · ${hm(pCom.valore)}` : '—')}
          ${riga('Meteo', pMet ? esc(a.nomeAtmosfera('meteo', pMet.chiave)) : '—')}
          ${riga('Ora del giorno', pOra ? esc(a.nomeAtmosfera('ora', pOra.chiave)) : '—')}</table></section>
        <section><h3>Gare e time trial</h3><table class="pil-dati">
          ${riga('Gare', `${n(g.n)} · <b>${pl(g.vittorie, 'vittoria', 'vittorie')}</b>, ${pl(g.podi, 'podio', 'podi')}, ${pl(g.ritiri, 'ritiro', 'ritiri')}`)}
          ${riga('Posizione media', g.finite ? `${(g.sommaPos / g.finite).toLocaleString('it-IT', { maximumFractionDigits: 1 })}° su ${pl(g.finite, 'gara finita', 'gare finite')}` : '—')}
          ${riga('Time trial', pl(st.tt.n, 'sessione', 'sessioni'))}
          ${riga('Giri', `${n(st.giri)} · ${pl(st.validi, 'valido', 'validi')} (<b>${st.giri ? Math.round((100 * st.validi) / st.giri) : 0}%</b> puliti)`)}</table></section>
        <section><h3>Velocità</h3><table class="pil-dati">
          ${riga('Velocità massima', st.vmax ? `<b>${n(st.vmax.kmh)} km/h</b> · ${esc(st.vmax.auto || '')}, ${esc(nomeP(st.vmax.pista))}` : '—')}
          ${riga('Giro più veloce in media', st.giroVeloce ? `<b>${st.giroVeloce.kmh.toLocaleString('it-IT')} km/h</b> · ${esc(nomeP(st.giroVeloce.pista))} in ${fmt(st.giroVeloce.tempo)}` : '—')}</table></section>
        <section><h3>Record</h3><table class="pil-dati">
          ${r.record ? riga('Record del mondo', `<b>${n(r.record.mondiali)}</b>`) : ''}
          ${riga('Personali migliorati', n(st.miglioramenti))}
          ${r.record ? piaz.sort((x, y) => x.pos - y.pos).map((x) => riga(`${esc(nomeP(x.pista.replace(/@v\d+$/, '')))} ${iconaModalita(x.modalita)}`, `${x.pos}° su ${x.totale} · ${fmt(x.tempo)}`)).join('') : riga('Nel mondo', 'con la classifica mondiale')}</table></section>
        <section><h3>Costanza</h3><table class="pil-dati">
          ${riga('Prima partita', st.giorni[0] ? esc(st.giorni[0].split('-').reverse().join('-')) : '—')}
          ${riga('Giorni di fila', `${n(sr.attuale)} adesso · ${n(sr.migliore)} al massimo`)}</table></section>
        <section><h3>Incidenti</h3><table class="pil-dati">
          ${riga('Auto distrutte', n(st.distrutte))}
          ${riga('Penalità', st.nPenalita ? `${n(st.nPenalita)} · ${n(st.penalita)} s in tutto` : 'nessuna')}</table></section>
      </div>
      <section class="pil-largo"><h3>Per pista</h3>${tab(st.perPista, nomeP)}</section>
      <section class="pil-largo"><h3>Per auto</h3>${tab(st.perAuto, (k) => k)}</section>
      <p class="rp-nota">${r.fonte === 'mondo' ? 'Tutti i tuoi dispositivi (col tuo codice), comprese le partite giocate prima del primo giro mandato.' : 'Partite giocate su questo dispositivo.'}${r.errore ? ` Server non raggiungibile (${esc(r.errore)}).` : ''}</p>`;
  }

  /** parte il time trial sulla pista della schermata col ghost scelto */
  sfida({ tipo, pos }) {
    this.chiudi();
    this.app.avviaSfida({ pistaId: this.pistaId(), pk: this.pk(), modalita: this.modalita, tipo, pos });
  }
}

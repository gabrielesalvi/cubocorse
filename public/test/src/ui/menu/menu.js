// Menu: la barra in alto (Corri, Record, profilo, audio, impostazioni), uguale in tutte le schermate fuori dalla gara, e la
// schermata di partenza sopra la scena vera (scena.js). Che schermata è aperta lo dicono le pagine stesse, a ogni
// fotogramma: si aprono e si chiudono anche da sole (Esc, controller, indirizzo) e la barra le segue.
import { CARS } from '../../sim/car.js';
import { LIVREE } from '../../sim/race.js';
import * as MON from '../mondiale.js';
import { apriFoglio, foglioAperto, saveSettings } from '../ui.js';
import { giriCoppa } from '../profilo/sblocchi.js';
import { metriGiro } from '../profilo/coppe.js';
import { Scena } from './scena.js';
import { mostraSelettore, tempiSelettore } from './selettore.js';
import { fotografaCaschi } from './primati.js';
import * as P from './pezzi.js';

const $ = (id) => document.getElementById(id);
const PAGINE = { casa: 'casa', piste: 'casa', record: 'record', profilo: 'profilo', impostazioni: 'impostazioni' };
const passo = (L, k, d) => L[(L.indexOf(k) + +d + L.length) % L.length];
const chiavi = (L) => L.map((x) => x[0]);

export class Menu {
  constructor(app, mondi) {
    this.app = app; this.mondi = mondi;
    this.regole = false; this.spiega = false; this.vista = null;
    this.corpo = document.querySelector('#menu .m-corpo'); this.scelta = $('mscelta');
    this.scena = new Scena(app); this.scena.ascolta(document.querySelector('#menu .m-scena'));
    this.azioni = this.creaAzioni();
    this.corpo.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) this.fai(b.dataset.a); });
    // un tocco fuori chiude la spiegazione
    $('menu').addEventListener('pointerdown', (e) => { if (this.spiega && !e.target.closest('.m-spiega, .m-gara')) this.chiudiSpiega(); });
    addEventListener('keydown', (e) => {
      if (this.vista !== 'casa' || foglioAperto() || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.target.closest?.('input, select') || document.querySelectorAll('.screen.show').length > 1) return;
      this.fai(`auto:${e.key === 'ArrowLeft' ? -1 : 1}`);
    });
    addEventListener('casco', () => this.tempi());
    this.disegna();
  }
  mondo() { return this.mondi[this.app.pista().mondo]; }
  /** ghost scelto; senza classifica mondiale c'è solo il proprio */
  ghost() { const k = this.app.settings.ghostDi; return k === 'no' || MON.server() ? k : 'mio'; }

  creaAzioni() {
    const app = this.app, s = app.settings, conta = (k, min, max) => (d) => { s[k] = Math.max(min, Math.min(max, s[k] + +d)); app.onSetting(k); };
    const gira = (k, L) => (d) => { s[k] = passo(chiavi(L), s[k], d); app.onSetting(k); };
    const cielo = (k, L) => () => { s[k] = s[`${k}_${app.pista().mondo}`] = passo(Object.keys(this.mondo()[L]), s[k], 1); app.onSetting(k); };
    return {
      piste: () => this.apriPiste(), record: (m) => app.paginaRec.apri(app.pistaId(), m),
      ora: cielo('ora', 'ORE'), meteo: cielo('meteo', 'METEO'),
      auto: (d) => { s.car = (s.car + +d + CARS.length) % CARS.length; app.onSetting('car'); this.scena.entrata = performance.now(); },
      livrea: (i) => { s.livery = Math.min(LIVREE.length - 1, +i); app.onSetting('livery'); this.scena.lampo = performance.now(); },
      modo: (m) => this.cambiaModo(m), regole: () => this.apriRegole(!this.regole), spiega: () => { this.spiega = !this.spiega; },
      tog: (k) => { s[k] = !s[k]; app.onSetting(k); }, laps: conta('laps', 1, 20), nAuto: conta('nAuto', 1, 10),
      diff: gira('diff', P.DIFF), grid: gira('grid', P.GRIGLIA), danni: gira('danni', P.DANNI),
      ghost: (d) => { s.ghostDi = passo(chiavi(P.GHOST).filter((k) => MON.server() || k === 'mio' || k === 'no'), this.ghost(), d); s.ghost = s.ghostDi !== 'no'; app.onSetting('ghostDi'); },
      percoppa: () => { Object.assign(s, { diff: 'difficile', laps: Math.max(s.laps, giriCoppa(metriGiro(app.pistaId(), app.pista().lunghezza))), nAuto: 10, grid: 'ultimo', danni: 'meccanici', penLimiti: true, penContatti: true }); app.onSetting('diff'); },
      via: () => { if (app._viaInAttesa) { app._viaInAttesa = false; this.avanza(); } else app.go(); },      // un secondo tocco ci ripensa
    };
  }
  fai(a) {
    const [k, v] = a.split(/:(.*)/);
    this.azioni[k](v);
    if (!['piste', 'record', 'regole', 'modo', 'via'].includes(k)) this.disegna();
  }

  /** la schermata di partenza da capo, col fuoco dov'era */
  disegna() {
    const fuoco = this.corpo.contains(document.activeElement) && document.activeElement.dataset.a;
    document.body.classList.toggle('m-regole-su', this.regole && this.app.settings.modo === 'gara');
    this.corpo.innerHTML = `${P.carica(this)}${P.pista(this)}${P.cielo(this)}${P.auto(this)}${P.gara(this)}${P.spiega(this)}`;
    if (fuoco) [...this.corpo.querySelectorAll('[data-a]')].find((b) => b.dataset.a === fuoco)?.focus({ preventScroll: true });
    this.avanza(); this.caschi();
  }
  /** solo i primati: arrivano dalla rete quando vogliono, e il resto non va rifatto sotto il dito */
  tempi() {
    const r = this.corpo.querySelector('.m-record');
    if (r) r.innerHTML = P.record(this);
    if (!this.scelta.classList.contains('hidden')) tempiSelettore(this.scelta, this.app.piste);
    this.caschi();
  }
  caschi() {
    clearTimeout(this._tc);
    const libero = () => this.app.mode === 'menu' && !this.app.misura && !this.app.paginaPro?.aperta && !this.app._prep;
    this._tc = setTimeout(() => fotografaCaschi(libero).then((si) => { if (si) this.tempi(); }).catch((e) => console.warn('caschi', e)), 1200);
  }

  cambiaModo(m) {
    const s = this.app.settings, cambia = () => { s.modo = m; this.spiega = false; this.app.onSetting('modo'); this.disegna(); };
    if (m === s.modo) return;
    if (!this.regole) { cambia(); return; }
    this.apriRegole(false); setTimeout(cambia, 300);        // prima si chiudono le regole, poi si cambia: la colonna non salta
  }
  /** la classe basta: rifare la colonna fermerebbe lo scorrimento */
  apriRegole(si) {
    this.regole = si; document.body.classList.toggle('m-regole-su', si);
    this.corpo.querySelector('.m-gara')?.classList.toggle('aperta', si); this.corpo.querySelector('.m-apri')?.setAttribute('aria-expanded', String(si));
  }
  chiudiSpiega() { this.spiega = false; this.corpo.querySelector('.m-spiega')?.remove(); this.corpo.querySelector('.m-vale')?.setAttribute('aria-expanded', 'false'); }
  apriPiste() {
    this.chiudiSpiega();
    mostraSelettore(this.scelta, { piste: this.app.piste, scelta: this.app.pista(), chiudi: () => this.chiudiPiste(), scelto: (p) => { this.chiudiPiste(); this.scegliPista(p); } });
  }
  chiudiPiste() { this.scelta.classList.add('hidden'); }
  scegliPista(p) {
    const s = this.app.settings;
    if (s.track === p.id) return;
    s.track = p.id; this.app.impostazioni.pista(); this.app.onSetting('track'); this.disegna();
  }

  /** Esc e «indietro»: chiude quello che è aperto sopra la schermata di partenza; false se non c'era niente */
  indietro() {
    if (this.spiega) { this.chiudiSpiega(); return true; }
    if (!this.scelta.classList.contains('hidden')) { this.chiudiPiste(); return true; }
    if (this.regole) { this.apriRegole(false); return true; }
    return false;
  }
  /** chiude tutto tranne `resta`: dalla barra si passa da una pagina all'altra senza tornare indietro */
  chiudi(resta) {
    const a = this.app;
    apriFoglio(null); this.chiudiPiste(); this.chiudiSpiega();
    if (resta !== 'profilo') a.paginaPro?.chiudi();
    if (resta !== 'record' && a.paginaRec?.aperta) a.paginaRec.chiudi();
    if (resta !== 'impostazioni') $('impostazioni').classList.remove('show');
  }

  qualeVista() {
    const a = this.app;
    if (a.mode !== 'menu') return '';
    if (a.paginaPro?.aperta) return 'profilo';
    if ($('impostazioni').classList.contains('show')) return 'impostazioni';
    if (a.paginaRec?.aperta) return 'record';
    return this.scelta.classList.contains('hidden') ? 'casa' : 'piste';
  }
  /** a ogni fotogramma */
  segui() {
    const v = this.qualeVista();
    if (v === this.vista) return;
    this.vista = v; document.body.dataset.vista = v;
    document.querySelectorAll('#barra [data-v]').forEach((b) => { const on = b.dataset.v === PAGINE[v]; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (v === 'casa') this.tempi();
  }
  /** a che punto è la pista, sul VIA e sul tracciato che si disegna */
  avanza() {
    const b = $('go'), c = this.app.carico;
    if (!b) return;
    const f = c == null ? 0 : Math.round(Math.min(1, c) * 100), t = c == null ? 'VIA!' : `${this.app._viaInAttesa ? 'Si parte, ' : 'Pista al '}${f}%`;
    document.body.classList.toggle('m-attesa', c != null);
    b.classList.toggle('carica', c != null); b.querySelector('.go-testo').textContent = t; b.querySelector('.go-barra').style.width = `${f}%`;
    this.corpo.querySelector('.m-carica .fatto').style.strokeDashoffset = 100 - f;
  }
  /** la pista nuova è al suo posto: la telecamera arriva, e intanto si preparano gli shader della gara */
  pistaPronta() { this.scena.arrivo = performance.now(); setTimeout(() => { if (this.app.mode === 'menu' && !this.app._prep) this.scena.preparaGara(); }, 1500); }
  /** scelte cambiate altrove (sfida dai record): si salva e si ridisegna */
  riallinea() { saveSettings(this.app.settings); this.app.impostazioni.pista(); this.disegna(); }
}

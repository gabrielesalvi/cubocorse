// Pagina del profilo: casco e nome a sinistra, premi e statistiche a destra; un premio si apre a schermo intero.
// «Modifica» apre l'officina (officina.js) nello stesso posto. La prima volta si comincia da lì.
import { esc } from '../record.js';
import * as PIL from '../pilota.js';
import { unisci } from '../../sim/statistiche.js';
import { casco, vista, DISEGNI } from './casco3d.js';
import { fotografa, chiudiStudio, Vetrina } from './studio.js';
import { bandiera, Officina } from './officina.js';
import { benvenutoVisto } from './guida.js';
import { preparaMio } from './caschi.js';
import { profilo } from './profilo.js';
import { contatori } from './progressi.js';
import { premiDi } from './premi.js';
import { linguette, scheda, tempiMedaglia } from './schede.js';

const nomeDisegno = (id) => DISEGNI.find((d) => d[0] === id)[1];
/** inquadrature delle miniature */
const FOTO = { spilla: { raggio: 1.12, yaw: -0.3, pitch: 0.14 }, coppa: { raggio: 1.09, yaw: -0.22, pitch: 0.12 }, medaglia: { raggio: 1.04, yaw: -0.2, pitch: 0.1 } };
const forma = (x) => (x.spilla ? 'spilla' : x.coppa ? 'coppa' : 'medaglia');

export class PaginaProfilo {
  constructor(el, app) {
    this.el = el; this.app = app; this.pronte = new Map(); this.coda = [];
    this.officina = new Officina(el, () => { if (profilo()) this.mostra(); else this.chiudi(); });
    // dentro una casella il gioco non ascolta i tasti: Esc si gestisce qui
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.indietro(); } });
  }
  get aperta() { return this.el.classList.contains('show'); }
  apri() {
    this.ling = 'riepilogo'; this.stat = PIL.statisticheDispositivo(); this.nota = 'Partite giocate su questo dispositivo.';
    this.el.classList.add('show');
    if (profilo() && benvenutoVisto()) this.mostra(); else this.modifica();
    this.aggiorna();
  }
  /** le statistiche di tutti i dispositivi, quando il server le ha: intanto si vedono quelle di questo */
  async aggiorna() {
    const giro = this.giro = {}, r = await PIL.statistiche();
    if (this.giro !== giro || r.fonte !== 'mondo') return;
    this.stat = unisci(null, r.stat); this.nota = 'Partite di tutti i tuoi dispositivi; medaglie e coppe di questo.';
    if (this.vetrina) this.riempi();
  }
  modifica() { this.togli(); this.officina.apri(contatori(this.stat)); }

  mostra() {
    const p = this.p = profilo(), q = (s) => this.el.querySelector(s);
    this.el.innerHTML = `<div class="profilo"><div class="pilota"><button type="button" class="tondo indietro" aria-label="Indietro">‹</button><div class="pro-vetrina"></div>
      <div class="chi"><span class="sg">${esc(p.sigla)}</span><span class="nm">${bandiera(p.bandiera)}<span>${esc(p.nome)}</span></span><button type="button" class="modifica">Modifica</button></div></div>
      <div class="premi"><div class="linguette" role="tablist"></div><div class="corpo"></div></div></div>`;
    q('.indietro').onclick = () => this.chiudi(); q('.modifica').onclick = () => this.modifica();
    q('.linguette').onclick = (e) => { const b = e.target.closest('button'); if (b) { this.ling = b.dataset.l; this.riempi(); this.el.querySelector(`[data-l=${this.ling}]`).focus(); } };
    this.vetrina = new Vetrina();
    this.riempi(); this.cascoVivo();
  }
  cascoVivo() { const c = this.p.casco; this.vetrina.mostra(casco(c), this.el.querySelector('.pro-vetrina'), { ...vista(c.d), da: -2.4, nome: 'Il tuo casco: trascina per girarlo' }); }
  /** linguette e scheda aperta, coi dati di adesso */
  riempi() {
    const ho = contatori(this.stat), premi = this.premi = premiDi(this.p, this.stat), c = this.el.querySelector('.corpo');
    this.el.querySelector('.linguette').innerHTML = linguette(premi).map(([k, n, q]) => `<button type="button" role="tab" data-l="${k}" aria-selected="${k === this.ling}">${n}${q ? `<small>${q}</small>` : ''}</button>`).join('');
    c.scrollTop = 0; c.innerHTML = scheda(this.ling, { stat: this.stat, premi, ho, app: this.app, nota: this.nota });
    this.coda.length = 0;
    c.querySelectorAll('button[data-k]').forEach((b) => {
      const { k } = b.dataset, i = +b.dataset.i, x = premi[k][i];
      this.miniatura(b.querySelector('img'), k + x.id + x.tipo, () => x.fai(false), { ...FOTO[forma(x)], lato: 256 });
      b.onclick = () => this.guarda(k, i);
    });
    const im = c.querySelector('img[data-casco]');
    if (im) { const d = im.dataset.casco, cfg = { ...this.p.casco, d }; c.querySelector('.qualecasco').textContent = nomeDisegno(d); this.miniatura(im, `casco${JSON.stringify(cfg)}`, () => casco(cfg), { ...vista(d), lato: 192 }); }
  }
  /** miniature una per fotogramma, così la pagina resta fluida mentre si riempie; quelle già fatte restano */
  miniatura(img, chiave, fai, opz) {
    if (this.pronte.has(chiave)) { img.src = this.pronte.get(chiave); return; }
    this.coda.push(() => { this.pronte.set(chiave, fotografa(fai(), opz)); img.src = this.pronte.get(chiave); });
    this.raf ||= requestAnimationFrame(() => this.scatta());
  }
  scatta() { this.raf = 0; if (!this.vetrina) return; this.coda.shift()?.(); if (this.coda.length) this.raf = requestAnimationFrame(() => this.scatta()); }

  /** premio a schermo intero, da girare; coi due pulsanti si passa agli altri dello stesso tipo */
  guarda(k, i) {
    const el = document.createElement('div'), q = (s) => el.querySelector(s), lista = this.premi[k];
    el.className = 'guarda'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = '<div class="pro-vetrina"></div><div class="tit"></div><button type="button" class="tondo chiudi" aria-label="Chiudi">✕</button><div class="vicini"><button type="button" class="tondo" data-p="-1" aria-label="Precedente">‹</button><button type="button" class="tondo" data-p="1" aria-label="Successivo">›</button></div><button type="button" class="gira">Gira</button>';
    this.el.append(el);
    const metti = () => {
      const x = lista[i];
      q('.gira').hidden = !!x.spilla || x.tipo === 'vuoto';
      q('.tit').innerHTML = `<b>${x.nome}</b><p>${esc(x.titolo)}</p>${x.testo.map((t) => `<p>${esc(t)}</p>`).join('')}${tempiMedaglia(x)}`;
      this.vetrina.mostra(x.fai(true), q('.pro-vetrina'), { raggio: { spilla: 1.3, coppa: 1.16, medaglia: 1.13 }[forma(x)], yaw: -0.25, pitch: x.coppa ? 0.12 : 0.08, da: -0.25 - Math.PI * 1.5, nome: `${x.titolo}, ${x.nome}: trascina per girare` });
    };
    this.via = () => { this.via = null; el.remove(); this.cascoVivo(); this.el.querySelector(`button[data-k="${k}"][data-i="${i}"]`)?.focus(); };
    q('.vicini').onclick = (e) => { const b = e.target.closest('button'); if (b) { i = (i + +b.dataset.p + lista.length) % lista.length; metti(); } };
    q('.gira').onclick = () => this.vetrina.gira(); q('.chiudi').onclick = () => this.via();
    metti(); q('.chiudi').focus();
  }

  /** Esc e «indietro»: prima quello che sta sopra, poi la pagina */
  indietro() { if (this.officina.aperta) this.officina.indietro(); else if (this.via) this.via(); else this.chiudi(); }
  /** toglie la pagina e libera i suoi disegni 3D (i telefoni ne reggono pochi) */
  togli() {
    cancelAnimationFrame(this.raf); this.raf = 0; this.coda.length = 0; this.via = null;
    this.vetrina?.chiudi(); this.vetrina = null; chiudiStudio(); this.el.innerHTML = '';
  }
  chiudi() {
    if (!this.aperta) return;
    if (this.officina.aperta) this.officina.togli();
    this.togli(); this.giro = null; this.el.classList.remove('show');
    preparaMio().catch((e) => console.warn('casco', e));
  }
}

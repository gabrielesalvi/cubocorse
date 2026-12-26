// Officina: la parte della pagina del profilo dove si modificano nome, sigla, bandiera e casco, col casco in 3D da girare.
import { esc } from '../record.js';
import { PAESI, PER_RIGA } from './bandiere.js';
import { casco, vista, DISEGNI, TINTE, VISIERE, FINITURE } from './casco3d.js';
import { CASCO_BASE } from './cascodati.js';
import { fotografa, chiudiStudio, Vetrina } from './studio.js';
import { collegaCampi, campoNome, campoSigla } from './modulo.js';
import { profilo, salva } from './profilo.js';
import { aperto, manca } from './progressi.js';
import { benvenuto } from './guida.js';

const LUCCHETTO = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 9V6.500a4 4 0 0 1 8 0V9" fill="none" stroke="#fff" stroke-width="2"/><rect x="4" y="9" width="12" height="8" rx="2" fill="#fff"/></svg>';

/** bandierina dal foglio unico; vuoto se non è stata scelta */
export function bandiera(codice) {
  const i = PAESI.findIndex((x) => x[0] === codice);
  if (i < 0) return '';
  const righe = Math.ceil(PAESI.length / PER_RIGA), pos = `${((i % PER_RIGA) / (PER_RIGA - 1)) * 100}% ${(Math.floor(i / PER_RIGA) / (righe - 1)) * 100}%`;
  return `<i class="band" role="img" aria-label="${esc(PAESI[i][1])}" title="${esc(PAESI[i][1])}" style="background-position:${pos}"></i>`;
}

const fila = (k, nome, voci) => `<fieldset><legend>${nome}</legend><div class="fila" data-k="${k}">${voci}</div></fieldset>`;
const tinta = (v, colore, nome) => `<button type="button" class="tinta" data-v="${v}" style="background:${colore}" title="${nome}" aria-label="${nome}"></button>`;
const htmlDisegni = (ho) => DISEGNI.map(([id, n]) => { const si = aperto(id, ho); return `<button type="button" class="dis${si ? '' : ' chiuso'}" data-v="${id}" title="${n}" aria-label="${n}${si ? '' : ', da sbloccare'}"><img alt="">${si ? '' : LUCCHETTO}</button>`; }).join('');
const htmlOfficina = (p, ho) => `<div class="officina"><div class="of-vetrina"></div><form autocomplete="off"><div class="campi">
    <div class="due">${campoNome(p.nome)}<label class="lband">Bandiera<button type="button" class="of-band"></button></label>${campoSigla(p.sigla)}</div>
    ${fila('d', 'Disegno <span class="of-quale"></span>', htmlDisegni(ho))}
    ${[['a', 'Colore di base'], ['b', 'Secondo colore'], ['c', 'Terzo colore']].map(([k, n]) => fila(k, n, TINTE.map((t) => tinta(t, t, `${n} ${t}`)).join(''))).join('')}
    <div class="riga2">${fila('v', 'Visiera', VISIERE.map(([n, t], i) => tinta(i, `#${t.toString(16).padStart(6, '0')}`, `Visiera ${n}`)).join(''))}${fila('f', 'Finitura', FINITURE.map((n, i) => `<button type="button" data-v="${i}">${n}</button>`).join(''))}</div>
    </div><div class="sotto"><p class="pr-avviso" role="status"></p><button type="button" class="of-caso">A caso</button><button type="button" class="of-annulla">Annulla</button><button class="go">Salva</button></div></form></div>`;

/** scelta della bandiera con la ricerca (accenti e maiuscole non contano) */
function atlante(dove, ora, scelta) {
  const piatto = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), el = document.createElement('div');
  el.className = 'atlante'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Scegli la bandiera');
  el.innerHTML = `<div class="cerca"><input type="search" placeholder="Cerca un paese" aria-label="Cerca un paese" autocomplete="off"><button type="button" data-p="">Nessuna</button><button type="button" class="via" aria-label="Chiudi">✕</button></div>
    <div class="paesi">${PAESI.map(([c, n]) => `<button type="button" data-p="${c}" aria-pressed="${c === ora}">${bandiera(c)}<span>${esc(n)}</span></button>`).join('')}<p hidden>Nessun paese con questo nome.</p></div>`;
  dove.append(el);
  const cerca = el.querySelector('input'), voci = [...el.querySelectorAll('.paesi button')];
  cerca.onkeydown = (e) => { if (e.key !== 'Escape') e.stopPropagation(); };
  cerca.oninput = () => { const q = piatto(cerca.value.trim()); let n = 0; voci.forEach((b, i) => { b.hidden = !piatto(PAESI[i][1]).includes(q); n += !b.hidden; }); el.querySelector('.paesi p').hidden = n > 0; };
  el.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (!b.classList.contains('via')) scelta(b.dataset.p); el.remove(); };
  el.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' });
}

/** a caso fra i disegni sbloccati, con tre tinte diverse */
function casuale(ho) {
  const uno = (v) => v[Math.floor(Math.random() * v.length)], liberi = DISEGNI.map((x) => x[0]).filter((id) => aperto(id, ho)), t = TINTE.slice().sort(() => Math.random() - 0.5);
  return { d: uno(liberi.length > 1 ? liberi.filter((x) => x !== 'tinta') : liberi), a: t[0], b: t[1], c: t[2], v: Math.floor(Math.random() * VISIERE.length) };
}

export class Officina {
  /** el = dove si disegna; fatto() dopo «Salva» o «Annulla» */
  constructor(el, fatto) { this.el = el; this.fatto = fatto; this.aperta = false; }
  /** ho = contatori degli sblocchi (progressi.js) */
  apri(ho) {
    const p = profilo() || { nome: '', sigla: '', bandiera: '', casco: CASCO_BASE };
    this.aperta = true;
    this.c = { ...p.casco }; this.paese = p.bandiera;
    this.el.innerHTML = htmlOfficina(p, ho);
    const q = (s) => this.el.querySelector(s), F = q('form'), vivo = this.vetrina = new Vetrina();
    // il disegno che si porta già resta valido anche se i contatori di questo dispositivo ripartono da zero
    const libero = (id) => aperto(id, ho) || (id === p.casco.d && !!p.nome);
    const segna = () => { const c = this.c; q('.of-quale').textContent = `· ${DISEGNI.find((x) => x[0] === c.d)[1]}${libero(c.d) ? '' : `: ${manca(c.d, ho)}`}`; q('.sotto .go').disabled = !libero(c.d);
      this.el.querySelectorAll('.fila').forEach((f) => { for (const b of f.children) b.setAttribute('aria-pressed', b.dataset.v === String(c[f.dataset.k])); }); };
    const cambia = () => { segna(); vivo.sostituisci(casco(this.c)); clearTimeout(this.attesa); this.attesa = setTimeout(() => this.provini(), 200); };
    const campi = this.campi = collegaCampi(F, q('.sotto .pr-avviso'), { siglaLibera: !!p.nome });
    const band = () => { q('.of-band').innerHTML = bandiera(this.paese) || 'Scegli'; };
    q('.of-band').onclick = () => atlante(this.el, this.paese, (v) => { this.paese = v; band(); q('.of-band').focus(); });
    this.el.querySelectorAll('.fila').forEach((f) => { f.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const k = f.dataset.k; this.c[k] = k === 'v' || k === 'f' ? +b.dataset.v : b.dataset.v; cambia(); }; });
    q('.of-caso').onclick = () => { Object.assign(this.c, casuale(ho)); cambia(); };
    q('.of-annulla').onclick = () => this.chiudi();
    F.onsubmit = async (e) => { e.preventDefault(); if (!libero(this.c.d) || !(await campi.valido()) || !this.aperta) return; salva({ nome: F.elements.nome.value, sigla: F.elements.sigla.value, bandiera: this.paese, casco: this.c }); this.chiudi(); };
    band(); segna(); this.provini();
    vivo.mostra(casco(this.c), q('.of-vetrina'), { ...vista(this.c.d), raggio: 1.5, nome: 'Il tuo casco: trascina per girarlo' });
    benvenuto(this.el);
  }
  /** i disegni coi colori scelti: uno per fotogramma, così la pagina resta fluida */
  provini() {
    const giro = this.giro = {}, coda = [...this.el.querySelectorAll('.dis')];
    const uno = () => { if (this.giro !== giro || !this.aperta) return; const b = coda.shift(); if (!b) return; b.querySelector('img').src = fotografa(casco({ ...this.c, d: b.dataset.v }), { ...vista(b.dataset.v), lato: 128 }); requestAnimationFrame(uno); };
    uno();
  }
  /** Esc e «indietro»: prima l'elenco delle bandiere o il benvenuto, poi la pagina */
  indietro() {
    const a = this.el.querySelector('.atlante, .benvenuto');
    if (a) a.remove(); else this.chiudi();
  }
  chiudi() { if (this.aperta) { this.togli(); this.fatto(); } }
  togli() {
    this.aperta = false; clearTimeout(this.attesa); this.giro = null; this.campi.ferma();
    this.vetrina.chiudi(); this.vetrina = null; chiudiStudio();
    this.el.innerHTML = '';
  }
}

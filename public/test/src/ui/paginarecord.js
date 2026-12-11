// Schermata dei record (30-11-2026 sera, Gabriele: «una pagina a sé per tutta la questione dei record, consultabile per
// ogni pista e ogni modalità»). A tutto schermo dal trofeo del menu, con un indirizzo suo: #record/<pista>/<gara|tempo>.
// Per la pista scelta (circuito, variante, versione A/B, versione della pista) e la modalità:
//  - classifica mondiale (primi 50, «Sfida» sulle righe col ghost) o del dispositivo;
//  - il tuo personale (giro migliore, posizione, settori migliori) con le sfide rapide: il mio, chi mi sta sopra, il campione;
//  - i tuoi giri: tutti i tentativi con tutti i giri, validi e no (il tempo solo sui validi). Dal server (solo i tuoi, da
//    qualunque dispositivo col codice) o, senza server, dallo storico del dispositivo;
//  - in fondo: codice di recupero, «Hai già un codice?», record del dispositivo da mandare, storico delle gare.
import * as REC from './record.js';
import * as MON from './mondiale.js';
import { fmt, raggruppaCircuiti, outlineSVG } from './ui.js';
import { storiaPista, chiaveRecord } from './versioni.js';
import { elencoGhost } from '../gfx/ghost.js';
import * as PIL from './pilota.js';
import * as COM from './comunicazioni.js';   // 11-12: record battuti
import { preferito, serie } from '../sim/statistiche.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtS = (t) => (Number.isFinite(t) && t > 0 ? (t >= 60 ? fmt(t) : t.toFixed(3)) : '—');
export { ICONA_GARA, ICONA_TEMPO, iconaModalita } from './record.js';
const { iconaModalita } = REC;
const MODI = { gara: 'Gara', tempo: 'Time trial' };

export class PaginaRecord {
  /** app = Cubo Corse (piste, settings, avviaSfida, apriStorico) */
  constructor(app) {
    this.app = app;
    this.el = $('recordpag');
    this.fonte = 'mondo';
    this.tok = 0;
    window.addEventListener('hashchange', () => this.daIndirizzo());
  }
  get aperta() { return this.el.classList.contains('show'); }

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

  render() {
    const t = this.traccia(), circuiti = raggruppaCircuiti(this.app.piste), c = circuiti.find((x) => x.piste.includes(t));
    const storia = this.storia(), att = this.versioneAttuale(), v = this.v ?? att, server = !!MON.server();
    const data = (d) => (d ? ` · dal ${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}` : '');
    // 11-12: il record battuto su questa pista e modalità si mostra una volta in testa alla classifica, poi è «visto»
    const nov = COM.daVedere().find((x) => x.pk === this.pk() && x.modalita === this.modalita);
    COM.segnaVisto(this.pk(), this.modalita);
    const verSel = this.sel.ver || t.versioni?.at(-1).k, nuovo = (b) => (b ? ' nuovo' : '');
    const novTxt = nov ? COM.testo(nov, this.app.nomiPiste?.[this.pistaId()] || t.nome, fmt) : null;
    this.el.innerHTML = `<div class="rp">
      <div class="rp-testa"><button class="rp-indietro" aria-label="Indietro">‹</button><h2>Record</h2><button class="rp-apilota">Il tuo pilota</button>
        <div class="rp-modi" role="tablist">${['gara', 'tempo'].map((m) => `<button data-m="${m}" class="${m === this.modalita ? 'on' : ''}${nuovo(COM.novitaTraccia(t, { ver: verSel, modalita: m }))}">${iconaModalita(m)}${MODI[m]}</button>`).join('')}</div></div>
      <div class="rp-circ ctabs">${circuiti.map((x) => `<button class="ctab${x === c ? ' sel' : ''}${nuovo(x.piste.some((p) => COM.novitaTraccia(p)))}" data-c="${esc(x.id)}">${outlineSVG((x.piste.find((p) => p.id === this.sel.tId) || x.piste[0]).outline)}<b>${esc(x.nome)}</b></button>`).join('')}</div>
      <div class="rp-scelte">
        ${c.piste.length > 1 ? `<div class="seg rp-var">${c.piste.map((p) => `<button data-t="${esc(p.id)}" class="${p === t ? 'sel' : ''}${nuovo(COM.novitaTraccia(p))}">${esc(p.variante || p.nome)}</button>`).join('')}</div>` : ''}
        ${t.mondo === 'pacchetto' && t.versioni.length > 1 ? `<div class="seg rp-ver">${t.versioni.map((x) => `<button data-v="${x.k}" class="${x.k === (this.sel.ver || t.versioni.at(-1).k) ? 'sel' : ''}${nuovo(COM.novitaTraccia(t, { ver: x.k }))}" title="${esc(x.descrizione || '')}">Versione ${x.k}</button>`).join('')}</div>` : ''}
        ${storia.length > 1 ? `<select class="rp-vp" title="Versione della pista: quando cambia in un modo che sposta i tempi, la classifica riparte">${[...storia].reverse().map((e) => `<option value="${e.v}" ${e.v === v ? 'selected' : ''}>v${e.v}${e.v === att ? ' (attuale)' : data(e.dal)}</option>`).join('')}</select>` : `<span class="rp-vp1" title="Versione della pista: quando cambia in un modo che sposta i tempi, la classifica riparte">pista v${att}</span>`}
      </div>
      <div class="rp-corpo">
        <section class="rp-class"><h3>Classifica</h3>
          ${novTxt ? `<div class="rp-novita"><b>${esc(novTxt.titolo)}</b>${esc(novTxt.testo)}<button class="rp-novsfida">${esc(novTxt.invito)} ›</button></div>` : ''}
          ${server ? `<div class="rec-fonte"><button data-f="mondo" class="${this.fonte === 'mondo' ? 'on' : ''}">Mondiale</button><button data-f="locale" class="${this.fonte === 'locale' ? 'on' : ''}">Su questo dispositivo</button></div>` : ''}
          <div class="rp-tab">${!server || this.fonte === 'locale' ? REC.htmlBoard(REC.board(this.pk(), this.modalita), -1, 10) : '<p class="rec-vuoto">Caricamento…</p>'}</div></section>
        <section class="rp-pers"><h3>Il tuo personale</h3><div class="rp-perscorpo"><p class="rec-vuoto">Caricamento…</p></div></section>
        <section class="rp-giri"><h3>I tuoi giri</h3><div class="rp-giricorpo"><p class="rec-vuoto">Caricamento…</p></div></section>
      </div>
      <div class="rp-piede"></div></div>`;
    const E = this.el, q = (s) => E.querySelector(s), qa = (s) => E.querySelectorAll(s);
    q('.rp-indietro').onclick = () => this.chiudi();
    q('.rp-apilota').onclick = () => this.apriPilota();
    qa('.rp-modi button').forEach((b) => { b.onclick = () => { this.modalita = b.dataset.m; this.scriviIndirizzo(); this.render(); }; });
    qa('.rp-circ .ctab').forEach((b) => { b.onclick = () => { const x = circuiti.find((y) => y.id === b.dataset.c); const p = x.piste.find((y) => y.id === this.app.settings.varianteCirc?.[x.id]) || x.piste[0]; this.sel = { tId: p.id, ver: p.mondo === 'pacchetto' ? (this.sel.ver && p.versioni.some((z) => z.k === this.sel.ver) ? this.sel.ver : p.versioni.at(-1).k) : '' }; this.v = null; this.scriviIndirizzo(); this.render(); }; });
    qa('.rp-var button').forEach((b) => { b.onclick = () => { const p = this.app.piste.find((y) => y.id === b.dataset.t); this.sel = { tId: p.id, ver: p.versioni?.some((z) => z.k === this.sel.ver) ? this.sel.ver : p.versioni?.at(-1).k || '' }; this.v = null; this.scriviIndirizzo(); this.render(); }; });
    qa('.rp-ver button').forEach((b) => { b.onclick = () => { this.sel.ver = b.dataset.v; this.v = null; this.scriviIndirizzo(); this.render(); }; });
    const vp = q('.rp-vp'); if (vp) { vp.onchange = () => { this.v = +vp.value; this.render(); }; vp.onkeydown = (e) => e.stopPropagation(); }
    // 11-12: dall'avviso, sfida subito chi ti ha superato (il ghost di chi ti sta sopra, o del campione se eri il re)
    const ns = q('.rp-novsfida'); if (ns && nov) ns.onclick = () => this.sfida({ tipo: nov.tipo === 'record' ? 'campione' : 'sopra' });
    qa('.rec-fonte button').forEach((b) => { b.onclick = () => { this.fonte = b.dataset.f; this.render(); }; });
    this.carica(++this.tok);
  }

  async carica(tok) {
    const pk = this.pk(), m = this.modalita, server = !!MON.server(), vivo = () => tok === this.tok && this.aperta;
    const E = this.el, q = (s) => E.querySelector(s);
    let cl = null, st = null, err = null;
    if (server) {
      try { [cl, st] = await Promise.all([MON.classifica(pk, m, 50), MON.storico(pk, m)]); } catch (e) { err = e; }
      if (!vivo()) return;
    }
    // classifica
    if (server && this.fonte === 'mondo') q('.rp-tab').innerHTML = err ? `<p class="rec-vuoto">Classifica mondiale non raggiungibile (${esc(err.message)}).</p>` : REC.htmlMondiale(cl, false, true);
    E.querySelectorAll('.rp-tab button.sfida').forEach((b) => { b.onclick = () => this.sfida({ tipo: 'pos', pos: +b.dataset.pos }); });
    // personale
    const loc = REC.board(pk, m);
    const mio = cl?.mio, sett = st?.riepilogo?.settori?.length ? st.riepilogo.settori : m === 'tempo' ? REC.settoriRecord(pk) : null;
    const sopraEsiste = mio && mio.pos > 1, campioneEsiste = cl?.righe?.length && !(mio && mio.pos === 1);
    q('.rp-perscorpo').innerHTML = `
      <div class="rp-big">${mio ? `${fmt(mio.tempo)} <small>${mio.pos}° su ${cl.totale} nel mondo</small>` : loc[0] ? `${fmt(loc[0].tempo)} <small>migliore sul dispositivo${server ? ' · nel mondo non c\'è ancora' : ''}</small>` : '<small>Ancora nessun giro valido qui.</small>'}</div>
      ${sett && sett.some((x) => Number.isFinite(x)) ? `<div class="rp-sett">${sett.map((x, i) => `<span><small>S${i + 1}</small>${fmtS(x)}</span>`).join('')}<span class="ideale"><small>Ideale</small>${sett.every(Number.isFinite) ? fmt(sett.reduce((a, b) => a + b, 0)) : '—'}</span></div>` : ''}
      <div class="rp-sfide"><small>Sfida in time trial</small>
        <button data-s="mio" ${mio || loc[0] ? '' : 'disabled'}>Il mio ghost</button>
        ${server ? `<button data-s="sopra" ${sopraEsiste ? '' : 'disabled'} title="${mio ? '' : 'Prima manda un tuo giro'}">Chi mi sta sopra</button><button data-s="campione" ${campioneEsiste ? '' : 'disabled'}>Il campione del mondo</button>` : ''}</div>`;
    E.querySelectorAll('.rp-sfide button').forEach((b) => { b.onclick = () => this.sfida({ tipo: b.dataset.s }); });
    // i tuoi giri
    this.giri = { pk, sessioni: [], prima: null };
    if (st) this.mostraGiri(st, false);
    else this.mostraGiriLocali();
    this.piede();
  }

  mostraGiri(st, aggiungi) {
    const box = this.el.querySelector('.rp-giricorpo');
    if (!box) return;
    this.giri.sessioni.push(...st.sessioni);
    const r = st.riepilogo || this.giri.riepilogo;
    this.giri.riepilogo = r;
    const migl = r?.settori || [];
    const righe = this.giri.sessioni.map((s) => this.htmlSessione(s, migl)).join('');
    box.innerHTML = (r ? `<div class="rp-rie"><span><b>${r.sessioni}</b> tentativi</span><span><b>${r.giri}</b> giri</span><span><b>${r.validi}</b> validi</span><span>migliore <b>${fmtS(r.migliore)}</b></span></div>` : '') +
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
  htmlSessione(s, migl) {
    const gg = s.giri || [], val = gg.filter((x) => x.valido), best = val.length ? Math.min(...val.map((x) => x.tempo)) : null;
    const nS = Math.max(0, ...gg.map((x) => x.sett?.length || 0));
    const d = (s.data || '').replace('T', ' ').slice(0, 16);
    return `<details class="rp-ses"><summary><span class="d">${esc(d)}</span><span>${esc(s.auto || '')}</span><span class="c">${REC.iconaComando(s.comando || '')}</span>
      <span>${gg.length} ${gg.length === 1 ? 'giro' : 'giri'} · ${val.length} validi</span>${s.pos ? `<span>${s.pos}°</span>` : ''}<span class="t">${fmtS(best)}</span></summary>
      <table class="rec-tab rp-girit"><tr><th>Giro</th><th>Tempo</th>${Array.from({ length: nS }, (_, i) => `<th>S${i + 1}</th>`).join('')}</tr>
      ${gg.map((x) => `<tr class="${x.valido && x.tempo === best ? 'me' : ''}"><td>${x.n}</td><td>${x.valido ? fmt(x.tempo) : '<span class="pen">non valido</span>'}</td>${Array.from({ length: nS }, (_, i) => { const t = x.sett?.[i]; return `<td class="sett${!x.valido ? ' grigio' : t != null && t === migl[i] ? ' viola' : ''}">${fmtS(t)}</td>`; }).join('')}</tr>`).join('')}</table></details>`;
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
        try { await MON.inviaGiro({ pista, modalita: 'tempo', tempo: g.tempo, nome, comando: g.comando || 'tastiera', auto: g.auto || null, specId: g.specId, specIdx: g.specIdx, livery: g.livery, gioco: null, ghost: g.dati }); fatti++; } catch (e) {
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
    this.el.innerHTML = `<div class="rp rp-pil"><div class="rp-testa"><button class="rp-indietro" aria-label="Indietro">‹</button><h2>Il tuo pilota</h2><button class="rp-arecord">Record delle piste</button></div><div class="rp-pilcorpo"><p class="rec-vuoto">Caricamento…</p></div></div>`;
    this.el.querySelector('.rp-indietro').onclick = () => this.chiudi();
    this.el.querySelector('.rp-arecord').onclick = () => this.apri(this.pistaId(), this.modalita);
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

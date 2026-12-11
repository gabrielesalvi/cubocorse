// Comunicazioni (11-12-2026, Gabriele: «quando un record viene battuto esca una notifica sul trofeo, nel menu dei circuiti
// ti guida al circuito dove il record è stato battuto, e una sezione comunicazioni con la campanella»; poi: «la notifica deve
// arrivare al giocatore solo quando un suo record del mondo viene battuto o se qualcuno lo supera in classifica»).
// Il gioco chiede al server le TUE posizioni su tutte le piste (GET /posizioni) e le confronta con quelle già viste su questo
// dispositivo. Se a parità del tuo tempo sei sceso in classifica, qualcuno ti ha superato:
//  - eri primo → «Il tuo record del mondo è stato battuto»; se no → «Ti hanno superato in classifica»;
//  - diventa una NOVITÀ per pista+modalità (pallino sul trofeo, sui circuiti, sulle varianti e sulle modalità) finché non la
//    si guarda nella schermata dei record, e un MESSAGGIO nella campanella (letto quando si apre il pannello).
// Al primo controllo (o cambiando server o giocatore) solo la fotografia. Se il tuo tempo è cambiato (ti sei migliorato) si
// aggiorna la fotografia e basta.
import * as MON from './mondiale.js';

const KEY = 'cubo-corse-comunicazioni-v2', MAX = 60;
const _ascolta = [];

function leggi() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d && typeof d === 'object') return d; } catch { /* rotto */ }
  return {};
}
function scrivi(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* spazio pieno */ } }
function stato() {
  const d = leggi(), s = MON.server();
  if (d.server !== s) return { server: s, visti: null, messaggi: d.messaggi || [] };   // cambiando server si riparte dalla fotografia
  d.messaggi = d.messaggi || [];
  return d;
}
const avvisa = (nuovi) => { for (const fn of _ascolta) { try { fn(nuovi); } catch (e) { console.warn('comunicazioni', e); } } };

/** fn(nuovi) quando cambia qualcosa (nuovi = messaggi appena arrivati, anche vuoto quando si segna letto/visto) */
export function quando(fn) { _ascolta.push(fn); }

/** «monza@v3» → «monza»; «roncadelle-nenni-B@v2» → «roncadelle-nenni-B» */
export const pistaDaChiave = (pk) => String(pk).replace(/@v\d+$/, '');
export const versioneDaChiave = (pk) => +(String(pk).match(/@v(\d+)$/)?.[1] || 0) || null;

/** confronto con le tue posizioni appena scaricate (GET /posizioni) */
export function controlla(lista) {
  if (!Array.isArray(lista) || !MON.server()) return [];
  const d = stato(), g = MON.idGiocatore(), nuovi = [];
  if (d.giocatore !== g) d.visti = null;
  if (d.visti) {
    for (const x of lista) {
      const v = d.visti[`${x.pista}|${x.modalita}`];
      if (!v || Math.abs(v.tempo - x.tempo) > 1e-6 || !(x.pos > v.pos)) continue;
      nuovi.push({
        id: `${x.pista}|${x.modalita}|${x.pos}|${x.ultimoSopra?.tempo ?? ''}`, tipo: v.pos === 1 ? 'record' : 'sorpasso', data: new Date().toISOString(),
        pk: x.pista, modalita: x.modalita, mioTempo: x.tempo, prima: v.pos, pos: x.pos, totale: x.totale, quanti: x.pos - v.pos,
        nome: x.ultimoSopra?.nome || '', tempo: x.ultimoSopra?.tempo ?? null, letto: false, visto: false,
      });
    }
  }
  d.server = MON.server(); d.giocatore = g; d.visti = {};
  for (const x of lista) d.visti[`${x.pista}|${x.modalita}`] = { tempo: x.tempo, pos: x.pos };
  if (nuovi.length) {
    const gia = new Set(d.messaggi.map((x) => x.id));
    // la novità per pista e modalità è una sola: l'ultima
    for (const n of nuovi) for (const x of d.messaggi) if (x.pk === n.pk && x.modalita === n.modalita) x.visto = true;
    d.messaggi = [...nuovi.filter((x) => !gia.has(x.id)), ...d.messaggi].slice(0, MAX);
  }
  scrivi(d);
  if (nuovi.length) avvisa(nuovi);
  return nuovi;
}

export const messaggi = () => stato().messaggi;
export const nonLetti = () => messaggi().filter((x) => !x.letto).length;
/** record battuti non ancora guardati nella schermata dei record (il più recente per primo) */
export const daVedere = () => messaggi().filter((x) => !x.visto);

export function segnaLetti() {
  const d = leggi(); if (!d.messaggi?.some((x) => !x.letto)) return;
  d.messaggi.forEach((x) => { x.letto = true; }); scrivi(d); avvisa([]);
}
/** la schermata dei record mostra questa pista (chiave con la versione) e modalità */
export function segnaVisto(pk, modalita) {
  const d = leggi(); let c = false;
  for (const x of d.messaggi || []) if (!x.visto && x.pk === pk && x.modalita === modalita) { x.visto = true; x.letto = true; c = true; }
  if (c) { scrivi(d); avvisa([]); }
}
export function svuota() { const d = leggi(); d.messaggi = []; scrivi(d); avvisa([]); }

/** la pista del gioco t (voxel o pacchetto) ha record da vedere? opzioni: ver (A/B), modalita */
export function novitaTraccia(t, { ver, modalita } = {}) {
  return daVedere().some((x) => {
    if (modalita && x.modalita !== modalita) return false;
    const id = pistaDaChiave(x.pk);
    if (t.mondo === 'voxel') return id === t.id;
    if (!id.startsWith(`${t.id}-`)) return false;
    const k = id.slice(t.id.length + 1);
    return t.versioni?.some((v) => v.k === k) && (!ver || ver === k);
  });
}

/** testo di un messaggio: { titolo, testo, invito } (nomePista = «Monza», «Roncacircuit · Classico B»…).
 *  11-12 (Gabriele: «messaggi un pochino più accattivanti»): tre varianti per tipo, scelte dall'id del messaggio (così lo
 *  stesso messaggio resta uguale ogni volta che lo si apre), col distacco in secondi e un invito a riprendersi il posto */
export function testo(x, nomePista, fmt) {
  const dove = `${nomePista} ${x.modalita === 'tempo' ? 'in time trial' : 'in gara'}`;
  const nome = x.nome || 'Un pilota misterioso';
  const sec = (v) => `${v.toFixed(3).replace('.', ',')}\u00a0s`;
  const dist = Number.isFinite(x.tempo) && Number.isFinite(x.mioTempo) && x.mioTempo > x.tempo ? x.mioTempo - x.tempo : null;
  const per = dist != null ? ` per ${sec(dist)}` : '';
  const giro = Number.isFinite(x.tempo) ? ` in ${fmt(x.tempo)}` : '';
  const altri = x.quanti > 1 ? (x.quanti === 2 ? ' insieme a un altro pilota' : ` insieme ad altri ${x.quanti - 1} piloti`) : '';
  let h = 0; for (const c of String(x.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const una = (v) => v[h % v.length];
  if (x.tipo === 'record') return una([
    { titolo: 'Ti hanno rubato la corona!', testo: `${nome} ha girato${giro} su ${dove} e ti ha strappato il record del mondo${per}. Ora sei ${x.pos}°.`, invito: 'Vai a riprendertelo' },
    { titolo: 'Il tuo record è caduto', testo: `Su ${dove} c'è un nuovo re: ${nome}${giro}, più veloce di te${per}. Il tuo ${fmt(x.mioTempo)} ora vale il ${x.pos}° posto.`, invito: 'Sfida il nuovo campione' },
    { titolo: `${nome} ti ha detronizzato`, testo: `Record del mondo perso su ${dove}: ${per && x.pos === 2 ? `ti mancano ${sec(dist)} per tornare in cima` : `ti ha battuto${per}`}. Ora sei ${x.pos}° su ${x.totale}.`, invito: 'Torna in pista' },
  ]);
  return una([
    { titolo: `${nome} ti è passato davanti`, testo: `Su ${dove} ti ha superato${altri}: sei scivolato dal ${x.prima}° al ${x.pos}° posto su ${x.totale}.`, invito: 'Riprenditi la posizione' },
    { titolo: 'Sorpasso in classifica!', testo: `${nome}${giro} ti ha superato su ${dove}${altri}${per ? ` e ti stacca di ${sec(dist)}` : ''}. Eri ${x.prima}°, ora sei ${x.pos}°.`, invito: 'Sfida chi ti sta sopra' },
    { titolo: 'Ti stanno scappando', testo: `Su ${dove} ${nome} ti ha scavalcato${altri}: dal ${x.prima}° al ${x.pos}° posto${per ? `, e il distacco è di ${sec(dist)}` : ''}.`, invito: 'Vai a ricucire' },
  ]);
}

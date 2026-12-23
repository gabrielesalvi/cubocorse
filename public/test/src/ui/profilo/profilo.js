// Profilo del giocatore, salvato nel browser: { nome, sigla, bandiera, casco }. Senza login: un profilo per dispositivo.
// Chi giocava prima del profilo lo trova già fatto, col nome che usava nei record e una sigla ricavata dal nome.
import * as MON from '../mondiale.js';
import * as REC from '../record.js';
import { siglaVietata } from '../nomi.js';
import { pulisciCasco, CASCO_BASE } from './cascodati.js';
import { PAESI } from './bandiere.js';

const KEY = 'cubo-corse-profilo-v1', KEY_CHIESTO = 'cubo-corse-profilo-chiesto';
const lettere = (t) => String(t || '').normalize('NFD').replace(/[^a-z]/gi, '').toUpperCase();
/** tre lettere maiuscole senza accenti */
export const pulisciSigla = (t) => lettere(t).slice(0, 3);

/** sigla dal nome: le prime tre lettere; se è vietata o il nome è corto, altre combinazioni delle sue lettere */
export function proponiSigla(nome) {
  const parole = String(nome || '').split(/[\s']+/).map(lettere).filter(Boolean), t = parole.join('');
  if (!t) return '';
  const p = t.padEnd(3, 'X'), prove = [p.slice(0, 3), parole.length > 1 ? (parole[0][0] + parole.at(-1)).slice(0, 3) : '', p[0] + p[1] + p.at(-1), p[0] + p[2] + p.at(-1), `${p[0]}XX`];
  return prove.find((s) => s.length === 3 && !siglaVietata(s)) || 'PIL';
}

function pulisci(p) {
  const nome = REC.pulisciNome(p?.nome), sigla = pulisciSigla(p?.sigla);
  if (!nome) return null;
  return { nome, sigla: sigla.length === 3 ? sigla : proponiSigla(nome), bandiera: PAESI.some((x) => x[0] === p.bandiera) ? p.bandiera : '', casco: pulisciCasco(p.casco) };
}
function leggi() { try { return pulisci(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return null; } }

/** il profilo, o null se il giocatore non ha ancora un nome */
export function profilo() {
  const p = leggi();
  if (p) return p;
  const nome = MON.nomeGiocatore() || REC.ultimoNome();
  return nome && nome !== 'pilota' ? pulisci({ nome, sigla: proponiSigla(nome), casco: CASCO_BASE }) : null;
}

/** salva il profilo; i record del dispositivo senza nome o col nome di prima prendono il nuovo. Ritorna il profilo salvato, o null se il nome non va */
export function salva(nuovo) {
  const p = pulisci(nuovo), prima = profilo()?.nome;
  if (!p) return null;
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* spazio pieno: vale fino alla chiusura */ }
  REC.battezza(p.nome, prima);
  if (MON.server() && MON.idGiocatore()) MON.assicuraGiocatore(p.nome).catch((e) => console.warn('nome in classifica', e));   // riparte col prossimo giro
  dispatchEvent(new CustomEvent('profilo', { detail: p }));
  return p;
}
/** giocatore ritrovato col codice: il nome è quello della classifica, il resto rimane */
export function daRecupero(nome) { const p = profilo(); salva({ ...(p || { casco: CASCO_BASE }), nome, sigla: p?.sigla || proponiSigla(nome) }); }

/** il modulo del profilo si apre da solo una volta; dopo resta un pulsante */
export const giaChiesto = () => { try { return localStorage.getItem(KEY_CHIESTO) === '1'; } catch { return false; } };
export function segnaChiesto() { try { localStorage.setItem(KEY_CHIESTO, '1'); } catch { /* si richiede la prossima volta */ } }

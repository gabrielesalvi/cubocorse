// Avviso «È uscita la versione nuova». L'app installata resta in memoria per giorni: riaprendola torna la pagina di prima,
// col codice vecchio. Qui si legge la versione pubblicata e, se è più nuova di quella in uso, nel menu compare una barra col
// tasto Aggiorna (ricarica la pagina: il service worker prende sempre dalla rete il codice nuovo).
import { VERSIONE } from '../versione.js';

const TENTATIVO = 'cubo-corse-aggiorna';    // { versione, quando }: ultima ricarica chiesta da qui
// dopo un rilascio la rete di copie del sito può dare ancora i file vecchi per qualche minuto: se la ricarica non ha portato
// la versione nuova, la barra non torna subito a chiedere la stessa cosa
export const ATTESA = 5 * 60 * 1000;
// «misura» nell'indirizzo: il service worker lascia passare la richiesta. Se la tenesse in copia, senza rete il gioco si
// riaprirebbe col codice vecchio e il numero di versione nuovo
const INDIRIZZO = 'src/versione.js?misura=versione';

const parti = (v) => { const m = /^(\d+)\.(\d+)\.(\d+)(-pre)?$/.exec(v || ''); return m && [+m[1], +m[2], +m[3], m[4] ? 0 : 1]; };

/** la versione a viene dopo la b? (1.10.0 dopo 1.9.0, 1.5.0 dopo 1.5.0-pre; un testo che non è una versione: mai) */
export function piuNuova(a, b) {
  const A = parti(a), B = parti(b);
  if (!A || !B) return false;
  const i = A.findIndex((x, k) => x !== B[k]);
  return i >= 0 && A[i] > B[i];
}

/** numero di versione scritto nel testo di src/versione.js, null se non c'è (per esempio una pagina d'errore) */
export function leggiVersione(testo) {
  const v = /export const VERSIONE = '([^']+)'/.exec(testo)?.[1];
  return parti(v) ? v : null;
}

/** una ricarica verso questa versione è già stata provata da poco? */
export const inAttesa = (tentativo, versione, ora) => tentativo?.versione === versione && ora >= tentativo.quando && ora - tentativo.quando < ATTESA;

/** versione pubblicata sul sito; null senza rete o con una risposta che non si capisce */
async function versionePubblicata() {
  try {
    const r = await fetch(INDIRIZZO, { cache: 'no-store', signal: AbortSignal.timeout?.(8000) });
    return r.ok ? leggiVersione(await r.text()) : null;
  } catch { return null; }
}

function ultimoTentativo() { try { return JSON.parse(sessionStorage.getItem(TENTATIVO)); } catch { return null; } }

function ricarica(versione) {
  if (versione) try { sessionStorage.setItem(TENTATIVO, JSON.stringify({ versione, quando: Date.now() })); } catch { /* memoria del browser spenta */ }
  location.reload();
}

/** barra del menu e tasto del pannello Novità; nelMenu() = si è nel menu (in gara non si controlla e non si ricarica) */
export class Aggiornamenti {
  constructor(nelMenu) {
    this.nelMenu = nelMenu;
    this.barra = document.getElementById('aggiorna');
    this.tasto = document.getElementById('bcerca');
    this.nuova = null;
    this.barra.querySelector('button').onclick = () => { if (this.nelMenu()) ricarica(this.nuova); };
    this.tasto.onclick = () => this.premuto();
  }

  /** legge la versione pubblicata e mostra (o toglie) la barra; ritorna la versione letta */
  async controlla() {
    if (!this.nelMenu()) return null;
    const v = await versionePubblicata();
    if (!v) return null;                    // senza rete: tutto resta com'è
    this.nuova = piuNuova(v, VERSIONE) ? v : null;
    if (this.nuova) this.barra.querySelector('span').textContent = `È uscita la ${v}`;
    this.barra.classList.toggle('hidden', !this.nuova || inAttesa(ultimoTentativo(), v, Date.now()));
    return v;
  }

  /** pannello Novità aperto: il tasto riparte da capo. Dalla pausa non c'è: ricaricare farebbe perdere la gara */
  apriPannello() {
    this.tasto.classList.toggle('hidden', !this.nelMenu());
    this.scrivi('Cerca aggiornamenti', () => this.cerca());
  }
  /** c'è una versione più nuova: il tasto porta lì */
  proponi(v) { this.scrivi(`Aggiorna alla ${v}`, () => ricarica(v)); }
  scrivi(testo, azione) { this.tasto.textContent = testo; this.azione = azione; }
  premuto() { if (this.nelMenu()) this.azione?.(); }

  async cerca() {
    this.scrivi('Cerco…', null);
    const v = await this.controlla();
    if (this.azione) return;                // nel frattempo il pannello è stato riaperto
    if (this.nuova) this.proponi(this.nuova);
    else this.scrivi(v ? 'Hai l\'ultima versione · Ricarica' : 'Il sito non risponde · Ricarica', () => ricarica(null));
  }
}

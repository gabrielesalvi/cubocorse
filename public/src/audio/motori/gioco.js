// I motori scoppio per scoppio dentro al gioco: quale voce ha ogni auto e quanto forte. audio.js li chiama a ogni
// fotogramma; finché il file di un motore non è arrivato, o se non arriva, suona il motore a oscillatori di audio.js.
import { creaVoceIntera, creaVoceLeggera, leggiMotore } from './voce.js';

/** dalla famiglia di audio.js (cilindri o sigla) al motore */
export const QUALE = { 6: 'v6', 8: 'v8', 12: 'v12', b6: 'b6' };
/** quanto forte, a confronto coi motori a oscillatori (tests/audio-motori-browser.py) */
export const FORTE = { mio: 2.5, avversario: 1.5 };

export class MotoriVeri {
  constructor(leggi = leggiMotore) { this.leggi = leggi; this.pronti = new Map(); this.chiesti = new Map(); this.mio = null; this.altri = []; }

  /** tutti i motori, da chiamare appena si può: così la prima partenza li trova già pronti */
  precarica() { return Promise.all(Object.values(QUALE).map((n) => this.chiedi(n))); }
  chiedi(nome) {
    if (!this.chiesti.has(nome)) {
      this.chiesti.set(nome, this.leggi(nome).then((d) => { this.pronti.set(nome, d); }, (e) => {
        console.warn('[motori]', nome, e);
        setTimeout(() => this.chiesti.delete(nome), 20000);      // si riprova più tardi
      }));
    }
    return this.chiesti.get(nome);
  }
  dati(famiglia) {
    const nome = QUALE[famiglia], d = this.pronti.get(nome);
    if (!d) this.chiedi(nome);
    return d || null;
  }

  /** l'auto che si guida → false se deve suonare il motore a oscillatori */
  passoMio(ctx, uscita, dt, famiglia, { volume = 1, ...stato }) {
    const d = this.dati(famiglia);
    if (this.mio && this.mio.nome !== d?.nome) { this.mio.chiudi(); this.mio = null; }
    if (!d) return false;
    this.mio ||= creaVoceIntera(ctx, uscita, d);
    this.mio.aggiorna(dt, { ...stato, volume: volume * FORTE.mio });
    return true;
  }
  /** l'avversario numero i → false come sopra */
  passoAltro(ctx, uscita, i, famiglia, giri, gas, doppler) {
    const d = this.dati(famiglia);
    if (this.altri[i] && this.altri[i].nome !== d?.nome) { this.altri[i].chiudi(); this.altri[i] = null; }
    if (!d) return false;
    this.altri[i] ||= creaVoceLeggera(ctx, uscita, d);
    this.altri[i].aggiorna(giri, gas, FORTE.avversario, doppler);
    return true;
  }
  zitto(i) { this.altri[i]?.tace(); }
  chiudi() { for (const v of [this.mio, ...this.altri]) try { v?.chiudi(); } catch { /* già ferma */ } this.butta(); }
  /** il contesto audio si chiude: le voci non valgono più, i suoni scaricati sì */
  butta() { this.mio = null; this.altri = []; }
}

// La musica delle piste: parte da capo quando si scende in griglia, gira senza stacco, si ferma in pausa dov'era e
// sfuma all'arrivo. I brani sono copie di quelli di sandesain (originali di Gabriele con Claude; suoni MuseScore_General,
// licenza MIT).

/** pista → brano. Ogni file ha un pezzetto in più prima e dopo: si suona da `da` a `da + sec` e si ricomincia */
export const BRANI = {
  colline: { titolo: 'Tarantella in derapata', file: 'tarantella-in-derapata.m4a', da: 0.08275, sec: 35.12195 },
  porto: { titolo: 'Scia di motoscafo', file: 'scia-di-motoscafo.m4a', da: 0.41696, sec: 33.48837 },
};
/** volume rispetto ai suoni del gioco */
export const VOLUME = 1.1;
const SFUMA = { ferma: 0.5, pausa: 0.04 };

/** a che punto del giro si è (s), partiti da `inizio` e suonando da `durata` secondi */
export const punto = (B, inizio, durata) => (inizio + Math.max(0, durata)) % B.sec;

async function scaricaBrano(file) {
  const r = await fetch(new URL(`./brani/${file}`, import.meta.url));
  if (!r.ok) throw new Error(`${r.status} ${r.url}`);
  return new OfflineAudioContext(2, 1, 44100).decodeAudioData(await r.arrayBuffer());      // anche prima del primo tocco
}

export class Musica {
  constructor(scarica = scaricaBrano) { this.scarica = scarica; this.ctx = null; this.uscita = null; this.pista = null; this.suono = null; this.voce = null; this.inizio = 0; }

  collega(ctx, uscita) { this.ctx = ctx; this.uscita = uscita; this.voce = null; }

  /** scarica il brano della pista; in memoria ne resta uno solo */
  prepara(pista) {
    if (pista === this.pista) return;
    this.via('ferma');
    this.pista = pista; this.suono = null; this.inizio = 0;
    const B = BRANI[pista];
    if (!B) return;
    this.scarica(B.file).then((b) => { if (this.pista === pista) this.suono = b; }, (e) => {
      console.warn('[musica]', B.file, e);
      setTimeout(() => { if (this.pista === pista && !this.suono) this.pista = null; }, 20000);      // si riprova più tardi
    });
  }

  /** si scende in griglia: la musica ricomincia dall'inizio */
  daCapo() { this.via('ferma'); this.inizio = 0; }

  /** a ogni fotogramma: stato = 'suona' | 'pausa' | 'ferma' */
  passo(pista, stato) {
    if (stato !== 'suona') { this.via(stato); return; }
    this.prepara(pista);
    if (!this.voce && this.suono && this.ctx) this.parti();
  }

  parti() {
    const B = BRANI[this.pista], c = this.ctx, s = c.createBufferSource(), g = c.createGain(), t = c.currentTime;
    s.buffer = this.suono; s.loop = true; s.loopStart = B.da; s.loopEnd = B.da + B.sec;
    g.gain.value = this.inizio ? 0 : VOLUME;
    if (this.inizio) g.gain.setTargetAtTime(VOLUME, t, 0.03);
    s.connect(g); g.connect(this.uscita); s.start(t, B.da + this.inizio);
    this.voce = { s, g, t };
  }

  via(come) {
    if (this.voce) {
      const { s, g, t } = this.voce, ora = this.ctx.currentTime;
      this.inizio = punto(BRANI[this.pista], this.inizio, ora - t);
      g.gain.setTargetAtTime(0, ora, SFUMA[come]); s.onended = () => g.disconnect(); s.stop(ora + SFUMA[come] * 6);
      this.voce = null;
    }
    if (come === 'ferma') this.inizio = 0;
  }
}

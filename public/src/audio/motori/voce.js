// Le voci dei motori: suonano gli anelli cotti da tools/cuoci-motori.mjs (sintesi.js spiega come nascono).
//  - voce intera, per chi guida: tutti gli anelli girano insieme comandati da una frequenza sola, così restano a tempo fra
//    loro e passando dall'uno all'altro non si sente lo scalino; sopra, turbo, scoppiettii e limitatore;
//  - voce leggera, per gli avversari: un anello alla volta, il più vicino ai loro giri.
import { GIRI, MINIMO, ROSSO, MOTORI, fra } from './sintesi.js';
const stretto = (v, a, b) => Math.max(a, Math.min(b, v));

/** dai campioni decodificati ai pezzi. Ogni decodificatore aggiunge un po' di silenzio davanti: quanto, lo dice lo schiocco
 *  all'inizio del file; attorno a ogni anello c'è il suo seguito, così anche tagliando un campione più in là si ripete bene */
export function taglia(elenco, d) {
  let k = 0;
  for (let i = 1; i < elenco.cerca; i++) if (Math.abs(d[i]) > Math.abs(d[k])) k = i;
  if (!(Math.abs(d[k]) > 0.2)) throw new Error('manca lo schiocco');
  const s = k - elenco.schiocco;
  const pezzo = ({ da, lungo }) => {
    if (da + s + lungo > d.length) throw new Error('il suono è più corto del suo elenco');
    return d.slice(da + s, da + s + lungo);
  };
  return { anelli: elenco.anelli.map(pezzo), botti: elenco.botti.map(pezzo) };
}

/** scarica e prepara un motore: { nome, elenco, anelli, botti } con gli AudioBuffer pronti, uguali per tutte le auto.
 *  Il contesto fuori linea decodifica anche prima del primo tocco e tiene i campioni a 32000 al secondo ovunque */
export async function leggiMotore(nome) {
  const prendi = async (est) => {
    const r = await fetch(new URL(`./suoni/${nome}.${est}`, import.meta.url));
    if (!r.ok) throw new Error(`${r.status} ${r.url}`);
    return est === 'json' ? r.json() : r.arrayBuffer();
  };
  const [elenco, mp3] = await Promise.all([prendi('json'), prendi('mp3')]);
  const suono = await new OfflineAudioContext(1, 1, elenco.fs).decodeAudioData(mp3);
  const P = taglia(elenco, suono.getChannelData(0));
  const buffer = (d) => { const b = new AudioBuffer({ length: d.length, numberOfChannels: 1, sampleRate: elenco.fs }); b.copyToChannel(d, 0); return b; };
  return { nome, elenco, anelli: P.anelli.map(buffer), botti: P.botti.map(buffer) };
}

/** voce leggera di un avversario */
export function creaVoceLeggera(ctx, uscita, dati) {
  const A = dati.elenco.anelli, n = GIRI.length, fuori = ctx.createGain();
  fuori.gain.value = 0; fuori.connect(uscita);
  let ora = null, k = -1, tira = 0;
  const spegni = () => {
    if (!ora) return;
    const { s, g } = ora, t = ctx.currentTime;
    g.gain.setTargetAtTime(0, t, 0.05); s.onended = () => g.disconnect(); s.stop(t + 0.4);
    ora = null; k = -1;
  };
  const accendi = (quale, passo) => {
    spegni();
    const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = dati.anelli[quale]; s.loop = true; s.playbackRate.value = passo;
    g.gain.value = 0; g.gain.setTargetAtTime(1, t, 0.05);
    s.connect(g); g.connect(fuori); s.start(t, Math.random() * s.buffer.duration);
    ora = { s, g }; k = quale;
  };
  return {
    nome: dati.nome,
    aggiorna(giri, gas, volume, doppler) {
      const t = ctx.currentTime;
      fuori.gain.setTargetAtTime(volume, t, 0.08);
      if (gas > 0.35) tira = 1; else if (gas < 0.15) tira = 0;
      const lontano = (i) => Math.abs(Math.log(giri / GIRI[i]));
      let j = 0;
      for (let i = 1; i < n; i++) if (lontano(i) < lontano(j)) j = i;
      if (k >= 0 && lontano(k % n) < lontano(j) + 0.06) j = k % n;      // sul confine fra due anelli non si salta avanti e indietro
      const quale = j + tira * n, passo = giri / 120 / A[quale].hz * doppler;
      if (quale !== k) accendi(quale, passo); else ora.s.playbackRate.setTargetAtTime(passo, t, 0.04);
    },
    /** troppo lontana: niente che giri a vuoto */
    tace: spegni,
    chiudi() { spegni(); setTimeout(() => fuori.disconnect(), 500); },
  };
}

/** il turbo: un fischio sottile che si carica col gas, e lo sfiato quando si chiude */
function creaTurbo(ctx, uscita) {
  const rumore = ctx.createBuffer(1, ctx.sampleRate >> 1, ctx.sampleRate), d = rumore.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const fischio = ctx.createOscillator(), fg = ctx.createGain();
  fg.gain.value = 0; fischio.connect(fg); fg.connect(uscita); fischio.start();
  let carica = 0;
  const sfiato = (forza) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = rumore; f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(3600, t); f.frequency.exponentialRampToValueAtTime(1300, t + 0.3);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.1 * forza, t + 0.015); g.gain.setTargetAtTime(0, t + 0.04, 0.08);
    s.connect(f); f.connect(g); g.connect(uscita); s.onended = () => g.disconnect(); s.start(t); s.stop(t + 0.48);
  };
  return {
    aggiorna(dt, spinta, lasciato) {
      carica += (spinta - carica) * Math.min(1, dt * (spinta > carica ? 2.2 : 7));
      const t = ctx.currentTime;
      fischio.frequency.setTargetAtTime(2600 + 5200 * carica, t, 0.04); fg.gain.setTargetAtTime(0.006 * carica * carica, t, 0.05);
      if (lasciato && carica > 0.35) sfiato(carica);
    },
    ferma() { fischio.stop(); },
  };
}

/** gli scoppiettii: si lascia il gas in alto e per un secondo scoppietta, sempre meno; e uno ogni tanto nei cambi */
function creaScoppiettii(ctx, uscita, botti) {
  let coda = 0, prossimo = 0;
  const botto = (forza, fraSec = 0) => {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = botti[(Math.random() * botti.length) | 0]; s.playbackRate.value = 0.8 + Math.random() * 0.5; g.gain.value = forza;
    s.connect(g); g.connect(uscita); s.onended = () => g.disconnect(); s.start(ctx.currentTime + fraSec);
  };
  return {
    botto,
    aggiorna(dt, giri, u, gas, lasciato) {
      if (lasciato && giri > ROSSO * 0.5) { coda = 0.5 + 0.7 * u; prossimo = 0.08; }
      if (gas > 0.5) coda = 0;
      if (coda <= 0) return;
      coda -= dt;
      if ((prossimo -= dt) > 0) return;
      botto((0.25 + 0.55 * Math.random()) * (0.5 + 0.5 * u));
      prossimo = Math.random() < 0.4 ? 0.045 + Math.random() * 0.03 : 0.1 + Math.random() * 0.2;
    },
  };
}

/** voce intera, per l'auto che si guida */
export function creaVoceIntera(ctx, uscita, dati) {
  const fuori = ctx.createGain(), n = GIRI.length, passo = ctx.createConstantSource(), t0 = ctx.currentTime + 0.05;
  fuori.gain.value = 0; fuori.connect(uscita);
  passo.offset.value = MINIMO / 120; passo.start(t0);
  const anelli = dati.elenco.anelli.map((a, i) => {
    const s = ctx.createBufferSource(), g = ctx.createGain(), k = ctx.createGain();
    s.buffer = dati.anelli[i]; s.loop = true; s.playbackRate.value = 0; k.gain.value = 1 / a.hz;
    passo.connect(k); k.connect(s.playbackRate); g.gain.value = 0; s.connect(g); g.connect(fuori); s.start(t0);
    return { gas: a.gas, s, g };
  });
  const turbo = MOTORI[dati.nome].turbo ? creaTurbo(ctx, fuori) : null, scoppi = creaScoppiettii(ctx, fuori, dati.botti);
  let carico = 0, gasPrima = 0, trema = 0, tTrema = 0, inCambio = 0, tLim = 0;
  const verso = (p, x, tc) => p.setTargetAtTime(x, ctx.currentTime, tc);
  return {
    nome: dati.nome,
    /** limite = il motore batte contro il limitatore: l'accensione si taglia a raffica */
    aggiorna(dt, { giri, gas, volume, limite }) {
      if ((tTrema -= dt) <= 0) { tTrema = 0.09 + Math.random() * 0.12; trema = Math.random() * 2 - 1; }
      const u = stretto((giri - MINIMO) / (ROSSO - MINIMO), 0, 1), veri = giri * (1 + trema * 0.012 * (1 - u) ** 3);   // un filo di incertezza al minimo
      verso(passo.offset, veri / 120, 0.02);
      inCambio -= dt; tLim = limite ? tLim + dt : 0;
      const vuole = inCambio > 0 || tLim % 0.075 > 0.045 ? 0.1 : gas;
      carico += (vuole - carico) * (1 - Math.exp(-dt / (vuole > carico ? 0.05 : 0.07)));
      const W = fra(veri), su = Math.sqrt(stretto(carico, 0, 1)), giu = Math.sqrt(1 - stretto(carico, 0, 1));
      anelli.forEach((a, i) => { const w = W.find(([k]) => k === i % n)?.[1] || 0; verso(a.g.gain, w * (a.gas ? su : giu), 0.018); });
      verso(fuori.gain, volume, 0.04);
      const lasciato = gasPrima > 0.5 && gas <= 0.5;
      turbo?.aggiorna(dt, carico * u ** 0.7, lasciato); scoppi.aggiorna(dt, giri, u, gas, lasciato);
      gasPrima = gas;
    },
    /** cambio di marcia: salendo si taglia il gas un attimo, scalando scoppietta (la doppietta la fa audio.js coi giri) */
    cambio(su) {
      if (su) { inCambio = 0.09; if (Math.random() < 0.5) scoppi.botto(0.35 + 0.35 * Math.random(), 0.03); return; }
      const quanti = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < quanti; i++) scoppi.botto(0.3 + 0.4 * Math.random(), 0.09 + i * 0.06);
    },
    chiudi() {
      verso(fuori.gain, 0, 0.03);
      setTimeout(() => { for (const s of [passo, ...anelli.map((a) => a.s)]) s.stop(); turbo?.ferma(); fuori.disconnect(); }, 200);
    },
  };
}

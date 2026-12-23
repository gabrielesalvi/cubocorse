// Cubo Corse unito (fase 0, 20-11-2026): regole di gara uniche. Base = Circuit Studio (righe «pacchetto»: danni attenuati
// fra IA, profilo dell'IA sul bagnato, piazzole di griglia, IA distrutta o ritirata, limitatore in corsia box, stima dei
// tempi), più le regole che c'erano solo in Cubo Corse (time trial lanciato, danni spenti nel time trial, auto del
// giocatore guidata dall'IA dopo il traguardo, motore KO e auto ferma → distrutta). Auto distrutta tolta dopo 3 s.
// Gara secca: griglia, semaforo, giri, classifica, arrivo.
import { Car, CARS, MODELLI_GUIDA } from './car.js';
import { AIDriver } from './ai.js';
import { profiloIA } from './profili.js';
import { buildRacingLine, buildRacingLineAsync } from './racingline.js';
import { collideCars } from './collide.js';
import { SURF } from './track.js';
import { nuoviDanni } from './car.js';

/** pacchetto: quota dei danni meccanici negli urti senza il giocatore (fra IA, IA contro muro) */
export const DANNI_IA = { auto: 0.35, muro: 0.6 };
/** strisciata contro il muro (22-11): ritmo del danno alle ruote del lato che tocca, oltre la soglia di spinta (g) */
export const STRISCIATA = { k: 0.1, soglia: 0.5 };

/** uscite (4 ruote oltre il cordolo, all'esterno) tollerate con solo un avviso, poi +5 s a ogni uscita */
export const AVVISI_LIMITI = 5;

/** griglia: quanto si mescola l'ordine di bravura (0 = in ordine; 1,5 = al massimo 2 posti lontano dal proprio, 2 = 3 posti) */
export const GRIGLIA_SPARSA = 2;
/** bravura: quanto perde ogni pilota rispetto a quello prima nella lista (Ballarin 1) */
export const BRAVURA_PASSO = 0.009;

/** pilota dell'IA (casco: come in ui/profilo/cascodati.js): i colori [base, secondo, terzo] sono gli stessi per l'auto e per il casco (d: disegno, v: visiera, f: finitura) */
function pilota(nome, num, sigla, [base, sec, ter], d, v, f = 0) {
  const h = (x) => `#${x.toString(16).padStart(6, '0')}`;
  return { nome, num, sigla, livrea: { nome, base, sec, ter }, casco: { d, a: h(base), b: h(sec), c: h(ter), v, f } };
}
// ognuno ha i suoi colori in tutte le gare, con una tinta di base che non ha nessun altro; gli abbinamenti non sono quelli del
// giocatore (LIVREE), così non ci sono due auto identiche. Cambiandoli si rifà data/caschi-ia.webp (tools/caschi-ia.py)
export const PILOTI = [
  pilota('Nico Ballarin', 7, 'BAL', [0xc8102e, 0x15171b, 0xf4f4f1], 'tinta', 1),
  pilota('Sara Lucchesi', 11, 'LUC', [0x0b2a6f, 0xf4f4f1, 0xc8102e], 'banda', 2),
  pilota('Dario Velluti', 23, 'VEL', [0x0f4d38, 0xf5c400, 0xf4f4f1], 'calotta', 0),
  pilota('Mia Castagna', 4, 'CAS', [0xf5c400, 0x1550c4, 0xf4f4f1], 'doppia', 1),
  pilota('Ugo Pradella', 31, 'PRA', [0xf4f4f1, 0x15171b, 0xc8102e], 'banda', 3),
  pilota('Elsa Viganò', 16, 'VIG', [0xff6a13, 0xf4f4f1, 0x15171b], 'spicchi', 0),
  pilota('Kai Morandi', 88, 'MOR', [0x38b4e8, 0x0b2358, 0xf4f4f1], 'calotta', 1),
  pilota('Greta Fumagalli', 52, 'FUM', [0x8fd014, 0x15171b, 0xf4f4f1], 'tinta', 4),
  pilota('Rocco Zanetti', 9, 'ZAN', [0x6b2fa3, 0xf4f4f1, 0xff6fae], 'spicchi', 5),
  pilota('Ivo Sartori', 66, 'SAR', [0x8d959e, 0xff6a13, 0x15171b], 'doppia', 0, 2),
];

// livree fra cui sceglie il giocatore
export const LIVREE = [
  { nome: 'Rosso corsa', base: 0xc8102e, sec: 0xf4f1ea, ter: 0x111111 },
  { nome: 'Blu notte', base: 0x0b2a6f, sec: 0xf2b705, ter: 0xffffff },
  { nome: 'Verde bosco', base: 0x0f5132, sec: 0xe8d9a8, ter: 0x101010 },
  { nome: 'Giallo sole', base: 0xf2c200, sec: 0x111111, ter: 0x1f6fd1 },
  { nome: 'Bianco ghiaccio', base: 0xeeeeea, sec: 0xd2232a, ter: 0x0b5fa5 },
  { nome: 'Arancio', base: 0xff6a13, sec: 0x1a1a1a, ter: 0xffffff },
  { nome: 'Azzurro', base: 0x46b4e6, sec: 0xffffff, ter: 0x0d2b52 },
  { nome: 'Nero opaco', base: 0x141416, sec: 0x9bff3a, ter: 0x666666 },
  { nome: 'Viola', base: 0x5b2a86, sec: 0xff9ec7, ter: 0xffffff },
  { nome: 'Argento', base: 0xa9adb3, sec: 0x0c7c59, ter: 0x111111 },
];

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rlCache = new WeakMap();
export function racingLineFor(track, spec, wet = 0) {
  let m = rlCache.get(track);
  if (!m) rlCache.set(track, (m = {}));
  // pacchetto: sul bagnato l'IA frena prima (profilo di velocità con l'aderenza della pista bagnata, come in car.step)
  const k = `${spec.id}|${wet}`;
  if (!m[k]) m[k] = buildRacingLine(track, spec, { muScale: 1 - 0.24 * wet });
  return m[k];
}

/** 27-11: traiettorie delle auto calcolate prima, a pezzi, mentre la pista si carica dietro il menu (Race le trova pronte).
 *  pronta = { spec, rl } già calcolata (quella di CARS[0] all'asciutto) */
export async function preparaLinee(track, specs, wet = 0, pronta = null) {
  let m = rlCache.get(track);
  if (!m) rlCache.set(track, (m = {}));
  if (pronta && !m[`${pronta.spec.id}|0`]) m[`${pronta.spec.id}|0`] = pronta.rl;
  for (const spec of specs) {
    const k = `${spec.id}|${wet}`;
    if (!m[k]) m[k] = await buildRacingLineAsync(track, spec, { muScale: 1 - 0.24 * wet });
  }
}

/** passo delle tacche per i distacchi in tempo reale (2 m: nei tornanti lenti il distacco resta entro ~20 ms, quanto
 *  gli scatti di car.dist) */
const PASSO_DISTACCHI = 2;

export class Race {
  /**
   * opt: {track, laps, difficulty, grid: 'ultimo'|'caso'|'pole', playerCar (indice CARS) | null (solo IA),
   *       pilota: { nome, sigla } del giocatore, playerLivery, wet, seed, autoIA?: [indici di CARS], griglia?: [{s, d}], lancioTT?: metri}
   */
  constructor(opt) {
    this.opt = opt;
    this.track = opt.track;
    this.laps = opt.laps || 3;
    this.wet = opt.wet || 0;
    this.rand = mulberry32(opt.seed ?? 12345);
    this.cars = [];
    this.drivers = [];
    this.impacts = [];
    this.time = 0;          // dal verde
    this.phase = 'griglia'; // griglia → luci → gara → finita
    this.lights = 0;
    this.lightT = 0;
    this.goDelay = 0.6 + this.rand() * 1.6;
    this.started = false;
    this.events = [];
    // penalità (interruttori del menu): limiti della pista e contatti
    this.penLimiti = !!opt.penLimiti;
    this.penContatti = !!opt.penContatti;
    this.danniReali = !!opt.danniReali && !opt.timeTrial; // danni meccanici (prestazioni, distruzione); mai nel time trial
    this._pairT = new Map();
    const tr = this.track;
    // 27-11 (Gabriele): tempi dei settori, in gara e nel time trial. Confini in metri dalla linea del traguardo: quelli del
    // circuito (pacchetti di Circuit Studio, track.settori) o la pista divisa in tre parti uguali. bestSett = migliori della
    // sessione fra tutte le auto (in gara) o i tuoi migliori di sempre su questa pista (time trial, opt.settoriRecord)
    const Lt = tr.length;
    const conf = (tr.settori && tr.settori.length ? tr.settori.map((x) => tr.wrapS(x - (tr.startS || 0))) : [Lt / 3, (2 * Lt) / 3])
      .filter((x) => x > 30 && x < Lt - 30).sort((a, b) => a - b);
    this.confini = conf;
    this.bestSett = conf.map((_, i) => opt.settoriRecord?.[i] ?? Infinity).concat(opt.settoriRecord?.[conf.length] ?? Infinity);
    // time trial: solo il giocatore, giri illimitati, nessun semaforo, partenza da fermo 200 m prima dell'ultima curva
    // (giro di lancio: si passa il traguardo già lanciati); opt.lancioTT (metri prima del traguardo) la sostituisce
    this.timeTrial = !!opt.timeTrial;
    if (this.timeTrial) { this.laps = Infinity; this.penLimiti = false; this.penContatti = false; }
    const n = this.timeTrial ? 1 : Math.max(1, Math.min(10, Math.round(opt.nAuto || 10)));
    const hasPlayer = opt.playerCar !== null && opt.playerCar !== undefined;
    let pslot = -1;
    if (hasPlayer) {
      pslot = opt.grid === 'pole' ? 0 : opt.grid === 'caso' ? Math.floor(this.rand() * n) : n - 1;
      if (typeof opt.grid === 'number') pslot = Math.max(0, Math.min(n - 1, opt.grid));
    }
    // piloti IA: abilità decrescente lungo la lista (Ballarin il più forte). 15-12: in griglia l'ordine di bravura mescolato
    // un po' (sorteggio col seme della gara): ognuno parte al massimo GRIGLIA_SPARSA·2 − 1 posti lontano dal suo. Prima il più
    // veloce partiva in pole e nessuno sorpassava; mescolata del tutto, un lento in pole faceva da tappo a tutta la gara
    // 15-12: fra un pilota e il successivo 0,9% di ritmo (prima 0,45%): fra vicini 1 s al giro a Monza invece di 0,4,
    // abbastanza perché chi è più veloce chiuda un sorpasso (docs/ia-forza-piloti.html §5). Il primo resta uguale
    const profiles = PILOTI.slice(0, n).map((p, k) => ({ ...p, pilota: k, skill: 1.0 - k * BRAVURA_PASSO - this.rand() * 0.006, aggr: this.rand() }));
    const posto = profiles.map((p, k) => [k + (this.rand() * 2 - 1) * GRIGLIA_SPARSA, p]).sort((a, b) => a[0] - b[0]);
    posto.forEach(([, p], k) => { profiles[k] = p; });
    let ai = 0;
    for (let slot = 0; slot < n; slot++) {
      const isP = slot === pslot;
      // auto dell'IA: opt.autoIA = indici di CARS fra cui scegliere (predefinito: tutte e sei)
      const pool = opt.autoIA && opt.autoIA.length ? opt.autoIA : CARS.map((_, k) => k);
      const specIdx = isP ? opt.playerCar : pool[(slot * 7 + 1) % pool.length];
      const car = new Car(CARS[specIdx], tr, slot);
      // griglia: piazzole del circuito (opt.griglia = [{s, d}], s assoluto sulla pista) o schema generico
      const G = !this.timeTrial && opt.griglia && opt.griglia[slot];
      if (this.timeTrial && this.lancio == null) this.lancio = opt.lancioTT ? -opt.lancioTT : this._partenzaLanciata();
      let dist = this.timeTrial ? this.lancio : -(7 + slot * 8.5);
      let d = this.timeTrial ? 0 : (slot % 2 ? 1 : -1) * tr.w[0] * 0.22;
      if (G) {
        dist = tr.wrapS(G.s - tr.startS);
        if (dist > tr.length / 2) dist -= tr.length;
        d = G.d;
      }
      car.reset(tr.startS + dist, d);
      car.dist = dist;
      car.lap = 0;
      car.lapStart = 0;
      car.lapTimes = [];
      car.best = Infinity;
      // 27-11: settori. sett = tempi del giro in corso, giriSett = un array per ogni giro finito, bestSett = migliori (giri puliti)
      car.sett = []; car.settStart = 0; car.giriSett = []; car.bestSett = this.confini.map(() => Infinity).concat(Infinity);
      car.finished = false;
      car.finishTime = 0;
      car.slot = slot;
      car.passaggi = []; car.passo0 = Math.ceil(dist / PASSO_DISTACCHI);
      if (isP) {
        car.isPlayer = true;
        car.nome = opt.pilota?.nome || 'Tu';
        car.sigla = opt.pilota?.sigla || 'TU';
        car.num = 1;
        car.livery = opt.playerLivery ?? 0;
        car.livrea = LIVREE[car.livery] || LIVREE[0];
        this.player = car;
        this.drivers.push(null);
      } else {
        const prof = profiles[ai];
        car.nome = prof.nome; car.sigla = prof.sigla; car.pilota = prof.pilota;
        car.num = prof.num;
        car.livrea = prof.livrea;
        ai++;
        const drv = new AIDriver(car, racingLineFor(tr, car.spec, this.wet), prof, opt.difficulty, this.rand);
        this.drivers.push(drv);
        // fase 0: l'IA guida col modello del profilo della pista (tempi invariati qualunque guida scelga il giocatore)
        car.modelloGuida = MODELLI_GUIDA[profiloIA(tr).guidaIA] || null;
      }
      car.specIdx = specIdx;
      car.pen = 0; car.avvisi = 0; car._ex = null;
      car.dannoOn = this.danniReali; car.dmg = nuoviDanni(); car.distrutta = false; car.ritirato = false;
      this.cars.push(car);
    }
    // campioni del giro del giocatore (ghost): nel time trial e, dal 30-11, anche in gara (la classifica mondiale vuole il ghost)
    this._rec = []; this._recK = 0;
    if (this.timeTrial) { this.phase = 'gara'; this.started = true; }
  }

  /**
   * fine del settore n per l'auto: tempo, colore come in F1 (viola = migliore della sessione fra tutte le auto, o nel time
   * trial il tuo migliore di sempre su questa pista; verde = tuo migliore della sessione; giallo = più lento; grigio = giro
   * già non valido, non conta per i migliori). Evento solo per il giocatore.
   */
  _settore(car, n) {
    const t = this.time - car.settStart;
    car.settStart = this.time;
    const valido = car.lapPulito !== false;
    const rifViola = this.bestSett[n], rifTuo = car.bestSett[n];
    let colore = 'grigio';
    if (valido) {
      colore = t < rifViola ? 'viola' : t < rifTuo ? 'verde' : 'giallo';
      if (t < rifTuo) car.bestSett[n] = t;
      if (t < rifViola) this.bestSett[n] = t;
    }
    car.sett.push({ t, colore });
    if (car === this.player) {
      const rif = this.timeTrial ? rifViola : rifTuo;   // delta: nel time trial dal tuo migliore di sempre, in gara dal migliore di questa gara
      this.events.push({ t: 'settore', car, n, tempo: t, colore, valido, delta: Number.isFinite(rif) ? t - rif : null, ultimo: n === this.confini.length });
    }
  }

  progress(car) {
    return car.dist;
  }

  /** passo fisso */
  /**
   * time trial: distanza (negativa, dal traguardo) del punto 200 m prima dell'ingresso dell'ultima curva.
   * L'ingresso è dove, risalendo dal centro della curva, la curvatura scende sotto 1/600 m⁻¹.
   */
  _partenzaLanciata() {
    const tr = this.track, L = tr.length;
    if (!tr.curve || !tr.curve.length) return -180;
    const prima = (s) => (((tr.startS - s) % L) + L) % L; // metri dal punto s al traguardo
    const ultima = tr.curve.reduce((a, c) => (prima(c.s) < prima(a.s) ? c : a));
    let s = ultima.s, k = 0;
    while (k < 300 && Math.abs(tr.kappa[Math.floor(tr.wrapS(s) / tr.step) % tr.n]) > 1 / 600) { s -= tr.step; k++; }
    this.curvaLancio = ultima.name;
    return -(prima(s) + 200);
  }

  step(dt, playerInput) {
    const tr = this.track;
    const nUrti = this.impacts.length;
    // semaforo
    if (this.phase === 'griglia') {
      this.lightT += dt;
      if (this.lightT > 1.5) { this.phase = 'luci'; this.lightT = 0; this.lights = 1; this.events.push({ t: 'luce', n: 1 }); }
    } else if (this.phase === 'luci') {
      this.lightT += dt;
      if (this.lights < 5 && this.lightT >= 1) {
        this.lights++; this.lightT = 0; this.events.push({ t: 'luce', n: this.lights });
      } else if (this.lights === 5 && this.lightT >= this.goDelay) {
        this.lights = 0; this.phase = 'gara'; this.started = true; this.events.push({ t: 'via' });
      }
    }
    if (this.started) this.time += dt;

    const env = { wet: this.wet };
    if (this.started) this._scia(dt);
    for (let k = 0; k < this.cars.length; k++) {
      const car = this.cars[k];
      let inp;
      const drv = this.drivers[k];
      if (drv && car.distrutta) inp = { throttle: 0, brake: 1, steer: 0 };   // pacchetto: distrutta, l'IA non guida più
      else if (drv) {
        const stuck = drv.update(dt, this.cars, this);
        inp = drv.inp;
        // pacchetto: ferma per un guasto (motore a pezzi o due ruote rotte) non si rimette in pista: si ritira
        if (stuck && this.danniReali && car.dmg && (car.dmg.motore >= 1 || car.dmg.ruote.filter((r) => r >= 1).length >= 2)) {
          car.distrutta = true; car.ritirato = true; car.tDistrutta = this.time;
          this.events.push({ t: 'distrutta', car, zona: 'guasto' });
        } else if (stuck) this.resetCar(car, drv.rl);
        if (car.finished && this.time - car.finishTime > 3) inp = { ...inp, throttle: Math.min(inp.throttle, 0.3) };
      } else inp = playerInput || { throttle: 0, brake: 0, steer: 0 };
      if (!this.started) {
        inp = { ...inp, brake: 1, handbrake: false, rev: inp.throttle };
        car.rpmRev = inp.rev;
      }
      // pacchetto: limitatore in corsia box (fra i due muretti, dove c'è l'isola), solo per il giocatore
      car.limitatore = false;
      if (car === this.player && tr.pit && tr.pit.limite && tr.inPit(car.proj)) {
        const E = tr.pit.E, i = car.proj.i;
        // corsia vera (Spa): solo fra la linea d'entrata e quella d'uscita del limite, come da regolamento
        if (tr.pit.percorso ? tr.inLimiteCorsia(car.proj) : E.isl0[i] > 0 || E.isl0[(i + 6) % tr.n] > 0 || E.isl0[(i - 6 + tr.n) % tr.n] > 0) {
          car.limitatore = true;
          // oltre il limite: gas tagliato e freno automatico (in arcade come nei giochi, fino al limite)
          if (car.speed > tr.pit.limite + 0.3) inp = { ...inp, throttle: 0, brake: Math.max(inp.brake, Math.min(1, (car.speed - tr.pit.limite) * 0.25)) };
          else if (car.speed > tr.pit.limite) inp = { ...inp, throttle: 0 };
          else if (car.speed > tr.pit.limite - 1.5) inp = { ...inp, throttle: Math.min(inp.throttle, 0.35) };
        }
      }
      const sPrev = car.proj.s;
      car.step(dt, inp, env);
      if (!this.started) { car.vLong = 0; car.vLat = 0; car.r = 0; if (car.gear === -1) car.gear = 1; }  // pacchetto: in griglia il freno non innesta la retro
      if (this.started && !car.finished && car === this.player) this._limiti(car, dt);
      // 30-11 (statistiche del pilota): strada percorsa, tempo alla guida e velocità massima del giocatore, finché corre
      if (this.started && !car.finished && car === this.player) { const v = car.speed; car.odo = (car.odo || 0) + v * dt; car.tGuida = (car.tGuida || 0) + dt; if (v > (car.vmax || 0)) car.vmax = v; }
      if (car === this.player && car.lap > 0 && !car.finished && (this._recK++ % 4 === 0)) {
        const L = tr.length;
        this._rec.push([this.time - car.lapStart, car.dist - (car.lap - 1) * L, car.x, car.y, car.z, car.yaw, car.pitch, car.roll + (car.bankRoll || 0), car.delta || 0, car.throttle || 0, car.brake || 0]);
      }
      // distanza (svolta)
      let ds = car.proj.s - sPrev;
      if (ds > tr.length / 2) ds -= tr.length;
      if (ds < -tr.length / 2) ds += tr.length;
      car.dist += ds;
      if (this.started && !this.timeTrial) this._passaggio(car, ds, dt);
      if (this.started && !car.finished) {
        if (car.lap > 0) {
          const nel = car.dist - (car.lap - 1) * tr.length;
          while (car.sett.length < this.confini.length && nel >= this.confini[car.sett.length]) this._settore(car, car.sett.length);
        }
        const lapsDone = Math.floor(car.dist / tr.length);
        if (car.dist >= 0 && lapsDone + 1 > car.lap) {
          // nuovo giro
          if (car.lap > 0) {
            const lt = this.time - car.lapStart;
            while (car.sett.length < this.confini.length) this._settore(car, car.sett.length);   // (non dovrebbe servire)
            this._settore(car, this.confini.length);                                            // ultimo settore = arrivo al traguardo
            car.giriSett.push(car.sett);
            car.lapTimes.push(lt);
            car.best = Math.min(car.best, lt);
            const valido = car.lapPulito !== false;
            if (valido) car.bestValido = Math.min(car.bestValido ?? Infinity, lt);
            if (car === this.player) (this._validi || (this._validi = [])).push(valido);
            if (valido) this._giroVeloce(car, lt);
            const ev = { t: 'giro', car, tempo: lt, best: lt <= car.best, valido };
            if (car === this.player) { ev.campioni = this._rec; this._rec = []; this._recK = 0; }
            this.events.push(ev);
          }
          car.lap = lapsDone + 1;
          car.lapStart = this.time;
          car.sett = []; car.settStart = this.time;
          car.lapPulito = true;
          if (lapsDone >= this.laps) {
            car.finished = true;
            car.finishTime = this.time;
            car.lap = this.laps;
            this.events.push({ t: 'arrivo', car });
            if (car === this.player) {
              this.phase = 'finita'; this.endTime = this.time;
              // giro di rientro: l'auto del giocatore la guida l'IA (prudente), invece di restare senza pilota (Cubo Corse)
              if (!car.distrutta) this._affidaIA(k);
            }
          }
        }
      }
      if (this.danniReali && car.strisciata) this._dannoStrisciata(car, car.strisciata, dt);
      for (const im of car.impacts) this.impacts.push(im);
      car.impacts.length = 0;
    }
    const nImp = this.impacts.length;
    collideCars(this.cars, this.impacts);
    if (this.started && this.penContatti) for (let k = nImp; k < this.impacts.length; k++) this._contatto(this.impacts[k]);
    if (this.danniReali) {
      for (let k = nUrti; k < this.impacts.length; k++) this._dannoMeccanico(this.impacts[k]);
      // un'auto distrutta resta un ostacolo per 3 s, poi viene tolta (niente più urti, l'IA la ignora)
      // auto distrutta tolta di mezzo dopo 3 s (decisione del 17-11, come Cubo Corse; Circuit Studio aveva 1,5 s)
      for (const c of this.cars) if (c.distrutta && !c.rimossa && this.time - c.tDistrutta > 3) { c.rimossa = true; c.ghost = 1e9; }
      // motore KO e auto ferma: non può più ripartire, quindi è distrutta (ma non dopo aver tagliato il traguardo) (Cubo Corse)
      if (this.started) for (const c of this.cars) {
        if (c.distrutta || c.finished || !c.dmg || c.dmg.motore < 1) { c._ferma = 0; continue; }
        c._ferma = c.speed < 0.5 ? (c._ferma || 0) + dt : 0;
        if (c._ferma > 1) {
          c.distrutta = true; c.ritirato = true; c.tDistrutta = this.time;
          this.events.push({ t: 'distrutta', car: c, zona: 'motore' });
        }
      }
    }
    if (!this.player && this.cars.every((c) => c.finished || c.ritirato)) this.phase = 'finita';
  }

  /**
   * Scia: chi segue un'altra auto entro 45 m, quasi in linea e nella stessa direzione, ha meno resistenza dell'aria
   * (fino al 40% in meno da vicinissimo, sommando più auto al massimo 45%); entro 15 m perde anche un po' di carico
   * (aria sporca, fino al 15%). Solo sopra i 70 km/h.
   */
  _scia(dt) {
    const cars = this.cars;
    for (const A of cars) {
      let libera = 1, sporca = 0;
      if (A.speed > 20 && A.air === 0) {
        for (const B of cars) {
          if (B === A || B.speed < 15 || Math.abs(A.y - B.y) > 3) continue;
          const cb = Math.cos(B.yaw), sb = Math.sin(B.yaw);
          const dx = A.x - B.x, dz = A.z - B.z;
          const dietro = -(dx * cb + dz * sb);                 // quanto A sta dietro B lungo la direzione di B
          if (dietro < 3 || dietro > 45) continue;
          const lat = Math.abs(-dx * sb + dz * cb);
          if (lat > 3.2) continue;
          if (Math.cos(A.yaw - B.yaw) < 0.9) continue;
          const kLat = 1 - (lat / 3.2) ** 2;
          const k = 0.4 * Math.pow(1 - dietro / 45, 0.8) * kLat;
          libera *= 1 - k;
          if (dietro < 15) sporca = Math.max(sporca, 0.15 * (1 - dietro / 15) * kLat);
        }
      }
      const target = Math.min(0.45, 1 - libera);
      A.draft = (A.draft || 0) + (target - (A.draft || 0)) * Math.min(1, dt * 4);
      A.dirty = (A.dirty || 0) + (sporca - (A.dirty || 0)) * Math.min(1, dt * 4);
    }
  }

  /**
   * Danno meccanico da un urto: zona colpita (muso, coda, fianco) in coordinate dell'auto, entità dalla velocità
   * d'impatto (perpendicolare per i muri, relativa fra auto): a = ((v − 3) / 22)^1,6 → ~0,16 a 36 km/h, 1 a 90 km/h.
   * Un frontale o un tamponamento pieno (a ≥ 0,95) o danni accumulati oltre il limite distruggono l'auto.
   */
  _dannoMeccanico(im) {
    const lista = im.type === 'auto' ? [im.a, im.b] : [im.car];
    for (const car of lista) {
      if (!car || car.distrutta || !car.dmg) continue;
      let a = Math.pow(Math.max(0, im.speed - 3) / 22, 1.6) * (im.type === 'auto' ? 0.75 : 1);
      // pacchetto: nel cittadino le IA si toccano spesso (tornanti, muri vicini): fra sole IA danni attenuati,
      // il giocatore li subisce pieni (sia quelli che fa sia quelli che riceve)
      const conGiocatore = lista.includes(this.player) || (im.type === 'auto' && (im.a === this.player || im.b === this.player));
      if (!conGiocatore) a *= im.type === 'auto' ? DANNI_IA.auto : DANNI_IA.muro;
      if (a < 0.01) continue;
      a = Math.min(a, 1.4);
      const D = car.dmg, cy = Math.cos(car.yaw), sy = Math.sin(car.yaw);
      const dx = im.x - car.x, dz = im.z - car.z;
      const lx = dx * cy + dz * sy, lz = -dx * sy + dz * cy; // avanti, destra
      let zona;
      if (lx > 1.1) {
        zona = 'muso';
        D.muso += a * 1.2; D.motore += a * 0.8;
        D.ruote[0] += a * (lz < 0 ? 0.7 : 0.35); D.ruote[1] += a * (lz > 0 ? 0.7 : 0.35);
      } else if (lx < -1.1) {
        zona = 'coda';
        D.alettone += a * 1.2; D.cambio += a * 0.7;
        D.ruote[2] += a * (lz < 0 ? 0.7 : 0.35); D.ruote[3] += a * (lz > 0 ? 0.7 : 0.35);
      } else {
        zona = lz > 0 ? 'fianco destro' : 'fianco sinistro';
        const ant = lz > 0 ? 1 : 0, post = lz > 0 ? 3 : 2;
        D.ruote[lx > 0 ? ant : post] += a; D.ruote[lx > 0 ? post : ant] += a * 0.45;
        D.motore += a * 0.15;
      }
      for (const k of ['muso', 'alettone', 'motore', 'cambio']) D[k] = Math.min(1, D[k]);
      for (let k = 0; k < 4; k++) D.ruote[k] = Math.min(1, D.ruote[k]);
      const somma = D.muso + D.alettone + D.motore + D.cambio + D.ruote.reduce((x, y) => x + y, 0);
      const rotte = D.ruote.filter((r) => r >= 1).length;
      const distrutta = (a >= 0.95 && zona !== 'fianco destro' && zona !== 'fianco sinistro') || somma > 5 || (D.motore >= 1 && rotte >= 2) || rotte >= 3;
      this.events.push({ t: 'danno', car, a, zona, tipo: im.type });
      if (distrutta) {
        car.distrutta = true; car.ritirato = true; car.tDistrutta = this.time;
        this.events.push({ t: 'distrutta', car, zona });
      }
    }
  }

  /** traiettoria e profilo di velocità per l'auto di un giocatore (gas e freno automatici del telefono, fase 2) */
  lineaPer(car) {
    const k = `${car.spec.id}|${this.wet}`;
    if (!this._linee) this._linee = {};
    return this._linee[k] || (this._linee[k] = racingLineFor(this.track, car.spec, this.wet));
  }

  /** misura delle prestazioni (fase 2a, ?misura=1): l'auto del giocatore la guida l'IA, come dopo il traguardo */
  pilotaAutomatico() {
    const k = this.cars.indexOf(this.player);
    if (k >= 0) this._affidaIA(k);
  }

  /** l'auto k passa all'IA (prudente), col modello di guida del profilo della pista: con quello scelto dal giocatore
   *  l'IA a Colline taglia la chicane dei 3290 m */
  _affidaIA(k) {
    const car = this.cars[k], tr = this.track;
    this.drivers[k] = new AIDriver(car, racingLineFor(tr, car.spec, this.wet), { nome: car.nome, skill: 0.97, aggr: 0.1 }, 'normale', this.rand);
    car.modelloGuida = MODELLI_GUIDA[profiloIA(tr).guidaIA] || null;
  }

  /**
   * Danno da strisciata (22-11, opzione B per la M240): appoggiata al muro, l'auto si fa spingere in curva dal muro
   * (alla M240 2,75 g per quasi 3 s, come 3,5 t contro la fiancata). Un urto vero (velocità d'avvicinamento > 1,2 m/s)
   * passa da _dannoMeccanico; la strisciata continua no, e prima non costava niente. Qui la spinta del muro oltre 0,5 g,
   * moltiplicata per la velocità, consuma ruote e sospensioni del lato che tocca:
   *   ritmo = STRISCIATA.k × (g − 0,5) × (v / 30 m/s) al secondo, diviso fra ruota anteriore e posteriore secondo dove tocca.
   * Una toccata breve (0,2 s a 1,5 g) vale ~2%; la M240 appoggiata ~50-70% sulle ruote del lato muro: l'auto tira da
   * quella parte e tiene meno. Solo con «Danni: meccanici» (quindi mai nel time trial); fra sole IA attenuato come gli urti.
   */
  _dannoStrisciata(car, st, dt) {
    if (car.distrutta || !car.dmg) return;
    let r = STRISCIATA.k * Math.max(0, st.g - STRISCIATA.soglia) * (car.speed / 30) * dt;
    if (car !== this.player) r *= DANNI_IA.muro;
    if (r <= 0) return;
    const D = car.dmg, destra = st.lz > 0;
    const ant = destra ? 1 : 0, post = destra ? 3 : 2;
    const fa = Math.max(0.2, Math.min(0.8, 0.5 + st.lx / (2 * car.halfL)));    // quota della ruota anteriore
    const prima = Math.max(D.ruote[ant], D.ruote[post]);
    D.ruote[ant] = Math.min(1, D.ruote[ant] + r * 2 * fa);
    D.ruote[post] = Math.min(1, D.ruote[post] + r * 2 * (1 - fa));
    // avviso a scatti di 0,3 (il HUD mostra «DANNI · FIANCO …» sopra 0,3)
    const dopo = Math.max(D.ruote[ant], D.ruote[post]);
    if (Math.floor(dopo / 0.3) > Math.floor(prima / 0.3)) this.events.push({ t: 'danno', car, a: dopo, zona: destra ? 'fianco destro' : 'fianco sinistro', tipo: 'strisciata' });
    if (D.ruote.filter((x) => x >= 1).length >= 3 && !car.distrutta) {
      car.distrutta = true; car.ritirato = true; car.tDistrutta = this.time;
      this.events.push({ t: 'distrutta', car, zona: destra ? 'fianco destro' : 'fianco sinistro' });
    }
  }

  _penalita(car, sec, motivo) {
    car.pen += sec;
    car.nPen = (car.nPen || 0) + 1;
    this.events.push({ t: 'penalita', car, sec, motivo, tot: car.pen });
  }

  /** limiti della pista: uscita con tutte e quattro le ruote oltre il cordolo */
  _limiti(car, dt) {
    const tr = this.track;
    // in corsia box non si è fuori pista
    const fuori = car.air === 0 && !tr.inPit(car.proj) && car.surfaces.every((t) => t !== SURF.ROAD && t !== SURF.KERB);
    if (fuori && car.speed > 10) {
      if (!car._ex) {
        const i = car.proj.i, d = car.proj.d;
        // interno della curva = dal lato verso cui gira la pista
        const k = tr.kappa[i];
        const interno = Math.abs(k) > 1 / 450 && Math.sign(k) === Math.sign(d);
        car._ex = { t: 0, interno, fatto: false };
      }
      car._ex.t += dt;
      // dentro una curva con tutte le ruote fuori per più di un quarto di secondo = taglio
      if (!car._ex.fatto && car._ex.t > 0.25) {
        car._ex.fatto = true;
        // il giro non vale per i record, con o senza penalità
        if (car.lapPulito) { car.lapPulito = false; this.events.push({ t: 'giroNonValido', car }); }
        if (!this.penLimiti) return;
        if (car._ex.interno) this._penalita(car, 5, 'taglio');
        else {
          // come nel GT: 5 uscite con solo avviso, dalla sesta +5 s ciascuna
          car.avvisi++;
          if (car.avvisi > AVVISI_LIMITI) this._penalita(car, 5, 'limiti');
          else this.events.push({ t: 'avviso', car, n: car.avvisi, max: AVVISI_LIMITI });
        }
      }
      car._back = 0;
    } else if (car._ex) {
      car._back = (car._back || 0) + dt;
      if (car._back > 0.6) car._ex = null; // di nuovo in pista: la prossima uscita conta da capo
    }
  }

  /** contatto fra auto: penalità a chi colpisce col muso, se la responsabilità è chiara */
  _contatto(im) {
    if (im.type !== 'auto' || im.speed < 3.5) return;
    const A = im.a, B = im.b;
    if (A !== this.player && B !== this.player) return; // solo i contatti in cui c'è il giocatore
    if (A.finished || B.finished) return;
    const key = Math.min(A.slot, B.slot) * 100 + Math.max(A.slot, B.slot);
    if (this.time - (this._pairT.get(key) ?? -9) < 3) return; // un urto = una penalità
    this._pairT.set(key, this.time);
    // velocità con cui ciascuno va verso l'altro (normale da A verso B) e punto colpito (muso = offset > 0)
    const vA = A.vx * im.nx + A.vz * im.nz, vB = -(B.vx * im.nx + B.vz * im.nz);
    let colpevole = null;
    if (vA - vB > 1.5 && im.oa > 0) colpevole = A;
    else if (vB - vA > 1.5 && im.ob > 0) colpevole = B;
    if (colpevole) this._penalita(colpevole, 5, 'contatto');
  }

  /** giro più veloce della gara (giri validi). L'avviso a schermo dal 2° giro di chi lo fa: il primo parte da fermo */
  _giroVeloce(car, tempo) {
    if (this.timeTrial || (this.giroVeloce && tempo >= this.giroVeloce.tempo)) return;
    this.giroVeloce = { car, tempo, giro: car.lapTimes.length };
    this.events.push({ t: 'giroVeloce', car, tempo, giro: car.lapTimes.length, annuncia: car.lapTimes.length >= 2 });
  }

  /** ora del passaggio dell'auto da ogni tacca di PASSO_DISTACCHI metri (distanza svolta, giri compresi) */
  _passaggio(car, ds, dt) {
    const P = car.passaggi, k = Math.floor(car.dist / PASSO_DISTACCHI) - car.passo0;
    // ora interpolata dentro il passo: la tacca sta fra la distanza di prima (dist − ds) e quella di adesso
    while (P.length <= k) {
      const tacca = (P.length + car.passo0) * PASSO_DISTACCHI;
      P.push(ds > 1e-6 ? this.time - (dt * Math.max(0, Math.min(ds, car.dist - tacca))) / ds : this.time);
    }
  }

  /** ora in cui l'auto è passata dalla distanza dist (interpolata fra due tacche); null se non c'è ancora passata */
  _oraAl(car, dist) {
    const x = dist / PASSO_DISTACCHI - car.passo0, k = Math.floor(x), P = car.passaggi;
    if (k < 0 || k + 1 >= P.length) return null;
    return P[k] + (P[k + 1] - P[k]) * (x - k);
  }

  /**
   * Distacco vero in secondi fra due auto (davanti, dietro): quanto tempo fa chi è davanti è passato dal punto dove ora
   * si trova chi è dietro. Arrivate tutte e due: differenza dei tempi d'arrivo. Prima che la seconda arrivi dove la
   * prima è partita (griglia): stima da distanza e velocità
   */
  distacco(davanti, dietro) {
    if (davanti.finished && dietro.finished) return dietro.finishTime - davanti.finishTime;
    const t = this._oraAl(davanti, dietro.dist);
    if (t != null) return this.time - t;
    return Math.max(0, davanti.dist - dietro.dist) / Math.max(20, dietro.speed || 40);
  }

  /**
   * Time trial: di nuovo al punto di lancio, già alla velocità della traiettoria (tasto L). Il giro in corso si perde;
   * il cronometro riparte al traguardo come alla prima partenza
   */
  rilancia(rl) {
    const car = this.player;
    if (!this.timeTrial || !car) return false;
    const tr = this.track, s = tr.wrapS(tr.startS + this.lancio), i = Math.floor(s / tr.step) % tr.n;
    car.lancia(s, rl ? rl.off[i] : 0, rl ? rl.v[i] : 40);
    car.dist = this.lancio;
    car.lap = 0; car.lapStart = this.time; car.lapPulito = true;
    car.sett = []; car.settStart = this.time;
    this._rec = []; this._recK = 0;
    this.events.push({ t: 'rilancio', car });
    return true;
  }

  resetCar(car, rl) {
    if (car.distrutta) return;   // pacchetto: un'auto distrutta resta dov'è (prima l'IA la "rimetteva in pista" a ogni passo)
    const tr = this.track;
    const s = car.proj.s;
    let d = 0;
    if (rl) {
      const i = Math.floor(tr.wrapS(s) / tr.step) % tr.n;
      d = rl.off[i];
    }
    const keep = { dist: car.dist };
    car.reset(s, d);
    car.dist = keep.dist;
    car.ghost = 2.5;
    car.lapPulito = false;
    const drv = this.drivers[this.cars.indexOf(car)];
    if (drv) drv.stuck = 0;
    this.events.push({ t: 'reset', car });
  }

  standings() {
    return [...this.cars].sort((a, b) => {
      if (a.ritirato !== b.ritirato) return a.ritirato ? 1 : -1;
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.dist - a.dist;
    });
  }

  /** risultati finali: per chi non è arrivato stima il tempo dalla media */
  results() {
    const L = this.track.length, tot = L * this.laps;
    return this.cars
      .map((c) => {
        let t = c.finishTime, stimato = false;
        if (!c.finished) {
          // pacchetto: la media dal via (partenza da fermo, gara interrotta presto) sottostima molto: si usa il giro
          // migliore dell'auto o, se non ne ha, ~125 km/h di media (un giro da 2:24 a Roncadelle)
          const media = c.dist / Math.max(1, this.time), rif = isFinite(c.best) && c.best > 0 ? L / c.best : 34.7;
          const avg = Math.max(10, media, rif * 0.97);
          t = this.time + (tot - c.dist) / avg;
          stimato = true;
        }
        if (c.ritirato) return { car: c, tempo: Infinity, pen: c.pen || 0, stimato: false, best: c.best, rit: true, giri: Math.max(0, c.lap - 1) };
        return { car: c, tempo: t + (c.pen || 0), pen: c.pen || 0, stimato, best: c.best };
      })
      .sort((a, b) => (a.rit !== b.rit ? (a.rit ? 1 : -1) : a.rit ? b.giri - a.giri : a.tempo - b.tempo));
  }
}

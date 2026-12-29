// Cubo Corse unito (fase 0): la guida dell'IA dipende dal profilo della pista (profili.js). Le righe «pacchetto» sono le
// modifiche di Circuit Studio per le strade strette; ognuna si accende con un parametro del profilo.
import { maxSteer, PICCO_GOMMA } from './car.js';
import { profiloIA } from './profili.js';
// Pilota IA: segue la traiettoria ideale con un inseguitore "pure pursuit",
// regola gas/freno sul profilo di velocità, sorpassa, evita e ogni tanto sbaglia.

export const DIFFICOLTA = {
  facile: { pace: 0.88, err: 1.6, elastico: true },
  normale: { pace: 0.95, err: 1.0, elastico: false },
  difficile: { pace: 0.98, err: 0.55, elastico: false },
};

/** m di rientro per m di pista che si chiedono a un'auto di lato che torna in traiettoria (_offAvanti) */
const RIENTRO = 0.02;

export class AIDriver {
  constructor(car, rl, profile, difficulty, rand = Math.random) {
    this.car = car;
    this.rl = rl;
    this.p = profile; // {skill 0.95..1.02, aggr 0..1, nome}
    this.diff = DIFFICOLTA[difficulty] || DIFFICOLTA.normale;
    this.rand = rand;
    this.offset = 0;
    this.offTarget = 0;
    this.mistake = 0;
    this.mistakeKind = 0;
    this.mistakeSide = 1;   // errore «largo»: +1 = verso destra, -1 = verso sinistra (l'esterno della curva che arriva)
    this.nextMistake = 25 + rand() * 60;
    this.stuck = 0;
    this.attacco = null;    // sorpasso in corso: { o: auto attaccata, lato: +1 destra / -1 sinistra, t: secondi }
    this.pausaAttacco = 0;  // secondi prima di poter riattaccare dopo un attacco lasciato
    this.tenuto = 0;        // secondi passati con la velocità decisa da chi sta davanti
    this._tenutoDa = null;
    this.inp = { throttle: 0, brake: 0, steer: 0, handbrake: false, assist: false };
    this.rubber = 1;
    this.kE = 2.5;
    this.kR = 0;
    this.kH = 0.7;
    this.mode = 'pp';
    this.ppA = 9;
    this.ppB = 0.5;
    const P = profiloIA(car.track), livello = P.perLivello?.[difficulty];
    this.P = livello ? { ...P, ...livello } : P;
    // ritmo della difficoltà proprio del profilo, e aiuti arcade del giocatore (sbandata smorzata, ESC «misto») con lo
    // sterzo libero: l'IA dosa da sola, il tetto della tastiera non le serve
    this.diff = { ...this.diff, pace: this.P.ritmo?.[difficulty] ?? this.diff.pace };
    this.inp.assist = this.inp.sterzoLibero = !!this.P.aiuti;
    this.kP = this.P.kP;   // pacchetto 13-11: guadagno sull'errore laterale (pure pursuit)
  }

  _rl(arr, s) {
    const tr = this.car.track;
    const f = tr.wrapS(s) / tr.step;
    const i = Math.floor(f) % tr.n, j = (i + 1) % tr.n, t = f - Math.floor(f);
    return arr[i] + (arr[j] - arr[i]) * t;
  }
  _rl2yaw(s) {
    const tr = this.car.track;
    const f = tr.wrapS(s) / tr.step;
    const i = Math.floor(f) % tr.n, j = (i + 1) % tr.n, t = f - Math.floor(f);
    const a = this.rl.yaw[i];
    let d = this.rl.yaw[j] - a;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    return a + d * t;
  }
  /**
   * pacchetto 13-11: traiettoria + spostamento (sorpasso, affiancati, errori) nel punto s, tenuto dentro i limiti di
   * QUEL punto. Prima lo spostamento si limitava nel punto dove sta l'auto e valeva uguale fino al punto di mira 10-40 m
   * avanti: se lì la traiettoria si spostava di lato (Cono Ottico), l'auto andava a cercare il muro.
   */
  _dOk(s) {
    const d = this._rl(this.rl.off, s) + this.offset;
    // Cubo Corse: spostamento non limitato, salvo in sorpasso o affiancati (15-12: a Monza l'attaccante mirava fuori pista)
    if (!this.P.dOk && !this.attacco && !this._affiancato) return d;
    const lo = -this._rl(this.rl.limL, s) + 0.3, hi = this._rl(this.rl.limR, s) - 0.3;
    if (this.mistake > 0 && this.mistakeKind === 2) {          // l'errore «largo» può uscire dai limiti, non oltre la barriera
      const tr = this.car.track, f = tr.wrapS(s) / tr.step, i = Math.floor(f) % tr.n;
      return this.mistakeSide > 0 ? Math.min(d, tr.R.barD[i] - this.car.halfW - 0.5) : Math.max(d, -tr.L.barD[i] + this.car.halfW + 0.5);
    }
    return d < lo ? lo : d > hi ? hi : d;
  }

  /**
   * Spostamento o tenuto dentro i limiti dei prossimi P.rientro secondi, non solo di qui: chi sta di lato e arriva
   * dove la traiettoria tocca il bordo deve rientrare prima, se no ci arriva con la velocità laterale di chi va fuori
   */
  _offAvanti(s, v, o) {
    const fine = v * this.P.rientro;
    for (let q = 0; q <= fine; q += 6) {
      const d = this._rl(this.rl.off, s + q);
      if (o > 0) o = Math.min(o, Math.max(0, this._rl(this.rl.limR, s + q) - d - 0.3) + RIENTRO * q);
      else o = Math.max(o, Math.min(0, -this._rl(this.rl.limL, s + q) - d + 0.3) - RIENTRO * q);
    }
    return o;
  }

  /**
   * Sterzo dalla forza che serve: accelerazione laterale della linea poco più avanti (il tempo che l'auto impiega a
   * rispondere) + correzione di scarto e deriva dalla linea; poi l'angolo delle ruote che dà quella forza, dalla curva
   * della gomma. L'inseguitore di un punto a 9 m + 0,5 s nei cambi di direzione gira troppo presto e taglia la S.
   */
  _sterzoForza(s, v, p) {
    const car = this.car, C = this.P.sterzoModello, G = 9.81;
    const sc = this._rl2yaw(s) - Math.atan2(car.vz, car.vx);
    const vLat = v * Math.sin(sc);                       // >0: l'auto va verso sinistra rispetto alla linea
    const e = Math.max(-C.eMax, Math.min(C.eMax, this._dOk(s) - p.d));
    const kap = this._rl(this.rl.kappa, s + v * C.tau);
    const aMax = car.spec.mu * (this.rl.mu ?? 1) * (G + (car.spec.df * v * v) / car.spec.mass);
    const a = Math.max(-aMax, Math.min(aMax, v * v * kap + C.kp * e + C.kd * vLat));
    const y = Math.max(-C.yMax, Math.min(C.yMax, a / aMax + C.kr * (a / Math.max(v, 5) - car.r)));
    const deriva = PICCO_GOMMA * (1 - Math.sqrt(1 - Math.abs(y))) * Math.sign(y);
    return Math.atan2(car.vLat + car.r * car.spec.a, Math.max(car.vLong, 2.5)) + deriva;
  }

  /** m di cui l'auto è all'esterno della posizione voluta, nella curva di adesso; 0 sul dritto */
  _quantoLargo(s, p) {
    const k = this._rl(this.rl.kappa, s);
    return Math.abs(k) > 1 / 400 ? (this._dOk(s) - p.d) * Math.sign(k) : 0;
  }

  /** lato esterno della curva più stretta nei prossimi ~2 s di traiettoria (kappa > 0 = curva a destra → esterno a
   *  sinistra); in rettilineo +1 */
  _esternoCurva(s, v) {
    const tr = this.car.track;
    let k = 0;
    for (let q = s, fine = s + Math.max(40, v * 2); q <= fine; q += tr.step * 2) { const x = this._rl(this.rl.kappa, q); if (Math.abs(x) > Math.abs(k)) k = x; }
    return k > 1e-3 ? -1 : 1;
  }

  /** lato dell'interno della prima curva vera (raggio sotto 150 m) nei prossimi l metri: +1 destra, -1 sinistra, 0 nessuna */
  _internoProssima(s, l) {
    const tr = this.car.track;
    for (let q = s; q <= s + l; q += tr.step * 2) { const k = this._rl(this.rl.kappa, q); if (Math.abs(k) > 1 / 150) return k > 0 ? 1 : -1; }
    return 0;
  }

  /** traiettoria quasi dritta per i prossimi l metri: raggio sopra 150 m e, con attaccoScia, meno di `lat` m/s² di forza
   *  laterale (a 280 km/h anche una piega da 340 m è una curva vera) */
  _dritto(s, l) {
    const tr = this.car.track, C = this.P.attaccoScia;
    const kMax = C ? Math.min(1 / 150, C.lat / Math.max(1, this.car.speed ** 2)) : 1 / 150;
    for (let q = s; q <= s + l; q += tr.step * 2) if (Math.abs(this._rl(this.rl.kappa, q)) > kMax) return false;
    return true;
  }

  _minV(s0, s1) {
    const tr = this.car.track;
    let m = Infinity;
    for (let s = s0; s <= s1; s += tr.step * 2) m = Math.min(m, this._rl(this.rl.vIA, s));
    return m;
  }

  /**
   * Nei prossimi l metri il profilo scende sotto la velocità di adesso. Con attaccoScia il confronto è con la velocità del
   * profilo qui: in scia l'auto lo supera, e senza curve in vista sembrava una frenata (freno a fondo, slancio perso)
   */
  _frenataEntro(s, l, v, pace) {
    const vRif = this.P.attaccoScia ? Math.min(v, this._rl(this.rl.vIA, s) * pace) : v;
    return this._minV(s, s + l) * pace < vRif - 3;
  }

  /**
   * Profilo con attaccoScia: chi è in scia su un dritto abbastanza lungo attacca anche da lontano. A 270 km/h la distanza
   * di sicurezza (~19 m) è più di quella a cui un'auto conta come «davanti» (14 m): chi segue restava fra le due per tutto
   * il dritto, mai «tenuto», e la scia non serviva a niente.
   */
  _attaccaDallaScia(dt, cars, s, v, pace) {
    const C = this.P.attaccoScia, car = this.car, tr = car.track;
    if (!C) return;
    let o = null, min = C.dist;
    if (!this.attacco && this.pausaAttacco <= 0 && (car.draft || 0) > 0.1 && car.dist > Math.min(tr.length * 0.5, 2000)) {
      for (const x of cars) {
        if (x === car || x.rimossa || x.ghost > 0) continue;
        const ds = tr.wrapS(x.proj.s - s);
        if (ds < min && Math.abs(x.proj.d - car.proj.d) < 3) { min = ds; o = x; }
      }
    }
    const libero = o && this._dritto(s, v * C.dritto) && !this._frenataEntro(s, v * C.dritto, v, pace);
    this.inScia = libero ? (this.inScia || 0) + dt : 0;
    if (this.inScia > 0.4 + (1 - (this.p.aggr ?? 0.5)) * 0.8) {
      this.inScia = 0;
      this.attacco = { o, lato: this._internoProssima(s, v * 5) || 1, t: 0, fase: 'scia' };
    }
  }

  /**
   * Attacco in corso, dà lo spostamento voluto. Fasi: «scia» = in linea dietro, più vicino del solito, finché si è a
   * ~10 m o arriva una frenata;
   * «fuori» = di lato, dove c'è spazio (se il varco è chiuso resta in attesa dietro, non torna in linea e riparte)
   * Con attaccoScia esce di lato in base al tempo che manca al contatto (se no arriva addosso prima di essersi spostato e
   * frena), solo se la frenata non è già lì, e controlla lo spazio più avanti: dove la linea attraversa la pista, uno
   * spostamento che adesso ci sta poco dopo è sull'erba
   */
  _portaAttacco(dt, s, v, { offDi, offLo, offHi }) {
    const A = this.attacco, C = this.P.attaccoScia, car = this.car, tr = car.track, frenataVicina = this._frenataVicina;
    let want = 0;
    const o = A.o;
    let ds = o.proj.s - s;
    if (ds > tr.length / 2) ds -= tr.length;
    if (ds < -tr.length / 2) ds += tr.length;
    const sep = car.halfW + (o.halfW || 1) + 0.6, lungo = car.halfL + (o.halfL || 2.4);
    const affiancati = ds < lungo;
    A.ds0 ??= ds;
    if (ds < -(lungo + 3)) this.attacco = null;                                        // passato
    // lasciato: l'altro scappa (più veloce qui), dura troppo, o sono passati 15 s senza affiancarsi (15-12: con 7 s chi
    // va lo 0,9% più forte guadagnava ~3 m e lasciava prima di affiancarsi)
    else if (o.rimossa || ds > A.ds0 + 8 || A.t > 25 || (!affiancati && A.t > 15 && !(C && A.fase === 'scia'))) { this.attacco = null; this.pausaAttacco = 3; }
    else {
      A.t += dt;
      // fionda (15-12): sul dritto resta in scia fino a ~3 m fra i paraurti, poi esce di lato con la velocità presa in
      // scia; esce prima se arriva la frenata o se sta arrivando troppo forte addosso all'altro
      // (la soglia sta 0,5 m sopra la distanza a cui punta in scia, sotto nella velocità: se no si fermava lì appena sopra)
      // Il lato si sceglie qui, quando esce, dove c'è spazio adesso (l'interno della curva che arriva, se no l'altro):
      // scelto all'inizio dell'attacco poteva essere chiuso dal bordo, e l'attaccante restava in linea a 20 cm e inchiodava.
      // Senza spazio da nessuna parte resta in scia
      const daVicino = ds < Math.max(this.P.fionda ? lungo + 3 + v * 0.02 : 10, C ? lungo + 1.5 + (v - o.speed) * C.uscita : 0);
      if (C && A.fase === 'scia' && frenataVicina && ds > lungo + C.vicino) { this.attacco = null; this.pausaAttacco = 0.5; }
      else if (A.fase === 'scia' && (daVicino || frenataVicina || (!C && o.speed < v - 2.5))) {
        const punti = C ? [0, 10, 25, v * C.avanti / 2, v * C.avanti] : [0, 10, 25];
        const okLato = (l) => { const tt = offDi(o) + l * sep * 1.1; return punti.every((q) => tt >= offLo(s + q) && tt <= offHi(s + q)); };
        const interno = this._internoProssima(s, Math.max(60, v * 2.5)) || A.lato;
        const lato = okLato(interno) ? interno : okLato(-interno) ? -interno : 0;
        if (lato) { A.lato = lato; A.fase = 'fuori'; }
      }
      if (A.fase === 'fuori') {
        let lo = offLo(s), hi = offHi(s);
        if (C) for (let k = 1; k <= 4; k++) { const q = s + v * C.avanti * k / 4; lo = Math.max(lo, offLo(q)); hi = Math.min(hi, offHi(q)); }
        want = Math.max(lo, Math.min(hi, offDi(o) + A.lato * sep * 1.1));
        A.libero = Math.abs(want - offDi(o)) > sep - 0.4;   // la mira è davvero di fianco all'altro, non in linea
      }
    }
    return want;
  }

  update(dt, cars, race) {
    const car = this.car, tr = car.track, p = car.proj;
    const v = car.speed;
    const s = p.s;

    // ---- errori occasionali
    this.nextMistake -= dt;
    if (this.nextMistake <= 0 && v > 25) {
      this.mistake = 1.2 + this.rand() * 1.5;
      this.mistakeKind = this.rand() < 0.5 ? 1 : 2; // 1 = frenata lunga, 2 = largo
      if (this.mistakeKind === 2) this.mistakeSide = this._esternoCurva(s, v);
      // più abilità = errori più radi (il vecchio max(0,5, skill − 0,9) valeva 0,5 per tutti). Dal 15-12, con la bravura
      // che fra un pilota e il successivo scende dello 0,9% (race.js BRAVURA_PASSO), ogni posizione sbaglia come prima:
      // Ballarin ogni ~1,26 volte l'intervallo medio, il nono ogni ~0,83
      const bravura = Math.min(1.5, Math.max(0.5, 1 + (this.p.skill - 0.953) * 6));
      this.nextMistake = ((40 + this.rand() * 80) / this.diff.err) * 2 * bravura / 10;
    }
    if (this.mistake > 0) this.mistake -= dt;

    // ---- traffico: sorpasso, affiancati, evitare contatti (15-12, docs/revisione-codice.html)
    // Prima si provava il sorpasso solo se in quel momento si andava più forte dell'auto davanti; ma a 15 m la si segue
    // alla sua velocità, quindi la condizione non si avverava mai e l'IA restava in fila. Ora: chi resta «tenuto» dietro
    // (velocità limitata da chi ha davanti) per un po' attacca, sceglie un lato e ci resta finché passa o lo spazio
    // finisce. Spostamenti misurati rispetto alla traiettoria (off): due auto con off diversi di una larghezza restano
    // affiancate anche in curva. Chi è affiancato lascia lo spazio all'altro; se lo spazio non c'è cede chi è dietro.
    let want = 0, follow = Infinity, followV = 0, followCar = null;
    const myD = p.d;
    const rlD = this._rl(this.rl.off, s);
    const offDi = (o) => o.proj.d - this._rl(this.rl.off, o.proj.s);   // spostamento di o rispetto alla mia traiettoria
    const offLo = (q) => -this._rl(this.rl.limL, q) - this._rl(this.rl.off, q) + 0.3;   // spostamento ammesso in q
    const offHi = (q) => this._rl(this.rl.limR, q) - this._rl(this.rl.off, q) - 0.3;
    const A = this.attacco;
    let capLo = -Infinity, capHi = Infinity, cedi = null;
    this._affiancato = false;
    for (const o of cars) {
      if (o.rimossa) continue; // auto distrutta e tolta dalla pista
      if (o === car || o.ghost > 0) continue;
      let ds = o.proj.s - s;
      if (ds > tr.length / 2) ds -= tr.length;
      if (ds < -tr.length / 2) ds += tr.length;
      const dd = o.proj.d - myD;
      const ov = o.speed;
      const sep = car.halfW + (o.halfW || 1) + 0.6;                 // distanza fra i centri per stare affiancati
      const lungo = car.halfL + (o.halfL || 2.4);
      // davanti e in linea (posizione vera, non quella a cui si mira): da seguire, l'auto più vicina
      // (attaccoScia: chi sta uscendo di lato non la segue più appena le fiancate sono libere, se no perde lo slancio)
      const passa = this.P.attaccoScia && A && A.o === o && A.libero && !this._frenataVicina;
      if (ds > 0 && ds < 14 && Math.abs(dd) < sep - (passa ? 0.45 : 0.1) && ds < follow) { follow = ds; followV = ov; followCar = o; }
      // affiancati (le carrozzerie si sovrappongono in lunghezza): non mirare verso l'altro. La distanza vera fra le
      // fiancate la tiene la guardia più sotto (lo spostamento vale nel punto di mira, dove la traiettoria può essere
      // da tutt'altra parte: in una chicane un limite sulla posizione vera spostava la mira di 7 m)
      // (non chi è lontano di lato: un'auto finita sull'erba a 15 m continuava a lasciare spazio e non rientrava)
      if (Math.abs(ds) < lungo + 1.5 && Math.abs(dd) > 0.8 && Math.abs(dd) < sep + 2.5) {
        this._affiancato = true;
        const oo = offDi(o), sepA = sep + 0.3;
        if (dd > 0) capHi = Math.min(capHi, oo - sepA); else capLo = Math.max(capLo, oo + sepA);
        if (ds > 0 && (!cedi || ds < cedi.ds)) cedi = { o, ds };
      }
    }
    const pace0 = this.diff.pace * this.p.skill;
    const frenataVicina = this._frenataEntro(s, Math.max(30, v * 1.5), v, pace0);
    this._frenataVicina = frenataVicina;
    if (A) want = this._portaAttacco(dt, s, v, { offDi, offLo, offHi });
    this._attaccaDallaScia(dt, cars, s, v, pace0);
    // tenuto dietro abbastanza a lungo, e non in frenata: attacca dal lato dell'interno della prossima curva, se c'è
    // spazio, se no dall'altro
    this.pausaAttacco = Math.max(0, (this.pausaAttacco || 0) - dt);
    // (non nel primo tratto della gara, col gruppo ancora compatto)
    // (e solo con un dritto davanti, dove chi attacca può spingere: un attacco cominciato in curva si esauriva lì)
    if (!this.attacco && this._tenutoDa && !frenataVicina && car.dist > Math.min(tr.length * 0.5, 2000) && this._dritto(s, Math.max(60, v * 2.5)) && this.tenuto > 0.8 + (1 - (this.p.aggr ?? 0.5)) * 1.2 && this.pausaAttacco <= 0 && v > 12) {
      const o = this._tenutoDa;
      if (!o.rimossa && !(o.ghost > 0)) {
        const sep = car.halfW + (o.halfW || 1) + 0.6, oo = offDi(o);
        const ok = (lato) => { const t = oo + lato * sep * 1.1; for (const q of [s, s + 10, s + 25, s + 40]) if (t < offLo(q) || t > offHi(q)) return false; return true; };
        const interno = this._esternoCurva(s, v) > 0 ? -1 : 1;   // _esternoCurva: +1 = esterno a destra (in rettilineo +1)
        const lato = ok(interno) ? interno : ok(-interno) ? -interno : 0;
        if (lato) this.attacco = { o, lato, t: 0, fase: 'scia' };
      }
    }
    // spazio che non c'è: cede chi è dietro (frena dietro l'auto che ha davanti di fianco)
    const nienteSpazio = capLo > capHi || capHi < offLo(s) - 0.3 || capLo > offHi(s) + 0.3;
    if (nienteSpazio && cedi) {
      if (cedi.ds < follow) { follow = Math.max(0, cedi.ds - 4); followV = cedi.o.speed; followCar = cedi.o; }
      if (this.attacco && this.attacco.o === cedi.o) { this.attacco = null; this.pausaAttacco = 2; }
    }
    // profilo con anticipoTraffico: c'è un'auto davanti, quasi in linea? (allora si torna all'anticipo lungo)
    const AT = this.P.anticipoTraffico;
    this._davanti = false;
    if (AT) for (const o of cars) {
      if (o === car || o.rimossa || o.ghost > 0) continue;
      let q = o.proj.s - s; if (q > tr.length / 2) q -= tr.length; if (q < -tr.length / 2) q += tr.length;
      if (q > 0 && q < AT.dist + v * AT.perV && Math.abs(o.proj.d - myD) < AT.lato) { this._davanti = true; break; }
    }
    const lim = 0.3;
    this.offTarget = Math.max(-this.rl.limL[p.i] - rlD + lim, Math.min(this.rl.limR[p.i] - rlD - lim, want));
    if (this.P.rientro) this.offTarget = this._offAvanti(s, v, this.offTarget);
    if (this.mistake > 0 && this.mistakeKind === 2) {
      const prima = this.offTarget;
      this.offTarget += 1.6 * this.mistakeSide;
      // 15-12: il «largo» porta sul cordolo, non oltre (fiancata al massimo 0,3 m fuori dal cordolo, sui prossimi ~1,2 s).
      // Dove la traiettoria passa già sul bordo (Colline, 230 km/h verso i 3800 m) +1,6 m voleva dire l'erba, e
      // sull'erba l'IA frena finché si ferma e va rimessa in pista
      const lato = this.mistakeSide, E = lato > 0 ? tr.R : tr.L;
      let bMin = Infinity;
      for (let k = 0, m = Math.ceil(Math.max(15, v * 1.2) / tr.step); k <= m; k++) {
        const j = (p.i + k) % tr.n; bMin = Math.min(bMin, tr.w[j] / 2 + E.kerb[j] - lato * this.rl.off[j]);
      }
      const bordo = bMin - car.halfW + 0.3;
      if (lato * this.offTarget > bordo) this.offTarget = lato * Math.max(lato * prima, bordo);
    }
    if (this.mistake > 0 && this.mistakeKind === 2 && this.P.erroreLargoLimitato) {
      // pacchetto 13-11: l'errore «largo» porta fuori traiettoria, non dentro il muro: con le barriere vere (A: strade da
      // 6-7 m, transenne sul bordo) +1,6 m senza limite finiva sulla testa della transenna. Fiancata ad almeno 0,5 m.
      // tutto misurato verso il lato dell'errore: lato·spostamento non oltre la barriera più vicina davanti (~1,2 s)
      const lato = this.mistakeSide, E = lato > 0 ? tr.R : tr.L;
      let bMin = Infinity;
      for (let k = 0, m = Math.ceil(Math.max(15, v * 1.2) / tr.step); k <= m; k++) {
        const j = (p.i + k) % tr.n; bMin = Math.min(bMin, E.barD[j] - lato * this.rl.off[j]);
      }
      const fuori = bMin - car.halfW - 0.5;
      if (lato * this.offTarget > fuori) this.offTarget = lato * Math.max(lato * this.offTarget - 1.6, fuori);
    }
    // affiancati: lo spostamento resta dalla sua parte, subito (non col ritardo dello spostamento normale)
    // (mai oltre i limiti della pista: contro il bordo si resta sul bordo, e se lo spazio non basta cede chi è dietro)
    if (capHi < Infinity || capLo > -Infinity) {
      const lo = offLo(s), hi = offHi(s);
      if (!nienteSpazio || !cedi) this.offTarget = Math.max(capLo, Math.min(capHi, this.offTarget));
      this.offTarget = Math.max(lo, Math.min(hi, this.offTarget));
      this.offset += (this.offTarget - this.offset) * Math.min(1, dt * 3);   // più in fretta, ma senza scatti
    } else this.offset += (this.offTarget - this.offset) * Math.min(1, dt * (this.attacco ? 2.5 : 1.4));
    if (this.P.rientro && !(this.mistake > 0 && this.mistakeKind === 2)) this.offset = this._offAvanti(s, v, this.offset);

    // ---- sterzo: anticipo sulla curvatura + errore di direzione + errore laterale
    const sa = s + v * 0.12 + 1;
    const kff = this._rl(this.rl.kappa, sa);
    const wantD = this._dOk(s + v * 0.25 + 2);
    let lineYaw = this._rl2yaw(s + v * 0.1 + 1);
    let he = lineYaw - car.yaw;
    while (he > Math.PI) he -= 2 * Math.PI;
    while (he < -Math.PI) he += 2 * Math.PI;
    const ec = wantD - p.d;
    let delta;
    if (this.P.sterzoModello) delta = this._sterzoForza(s, v, p);
    else if (this.mode === 'pp') {
      // inseguitore "pure pursuit" sulla traiettoria (più morbido ad alta velocità)
      let look = this.ppA + v * this.ppB;
      // pacchetto: nei tornanti stretti (cittadini) un punto di mira lontano fa tagliare l'interno fino al muro
      const kk = Math.max(Math.abs(this._rl(this.rl.kappa, s + 3)), Math.abs(this._rl(this.rl.kappa, s + look * 0.6)));
      if (kk > 1e-4 && this.P.miraCorta) look = Math.min(look, Math.max(4, 0.35 / kk));
      const sl = s + look;
      const tp = tr.pointAt(sl, this._dOk(sl));
      const cy = Math.cos(car.yaw), sy = Math.sin(car.yaw);
      // posizione prevista fra un attimo (compensa l'inerzia)
      const px = car.x + car.vx * 0.08, pz = car.z + car.vz * 0.08;
      const dx = tp.x - px, dz = tp.z - pz;
      const lx = dx * cy + dz * sy, ly = -dx * sy + dz * cy;
      const curv = (2 * ly) / Math.max(1, lx * lx + ly * ly);
      delta = Math.atan(curv * car.L) + (v * curv - car.r) * this.kR;
      // pacchetto 13-11: correzione sull'errore laterale qui e ora. Lo sterzo «geometrico» del pure pursuit non sa che
      // l'auto sottosterza: in curva veloce restava 1-1,5 m fuori traiettoria, e nei cittadini stretti (A: strade da
      // 6-7 m con le transenne sul bordo) ora che le barriere sono quelle vere vuol dire urtarle
      if (this.kP) {
        const e0 = this._dOk(s) - p.d;
        delta += (car.L * this.kP * e0) / (v * v + 25);   // accelerazione laterale ∝ errore (kP in 1/s²)
      }
    } else {
      delta = Math.atan(car.L * kff) + he * this.kH + Math.atan((this.kE * ec) / (v + 3));
      delta += (v * kff - car.r) * this.kR; // smorzamento d'imbardata
    }
    // guardia dei limiti (Cubo Corse, profilo guardiaLimiti): dove all'interno della curva c'è un muro a ridosso del
    // cordolo (città), se l'auto fra un attimo sarà oltre il margine della traiettoria correggi verso il centro.
    // L'inseguitore taglia un po' le curve in ingresso: con una via di fuga è innocuo, contro un muro diventa un urto.
    const kp = tr.kappa[p.i];
    if (this.P.guardiaLimiti && v > 8 && Math.abs(kp) > 1 / 400) {
      const vd = car.vx * tr.nx[p.i] + car.vz * tr.nz[p.i];
      const dPrev = p.d + vd * 0.35, lato = Math.sign(dPrev);
      const E = lato > 0 ? tr.R : tr.L;
      const muro = E.barD[p.i] - tr.w[p.i] / 2 - E.kerb[p.i] < 2.6;
      if (muro && lato === Math.sign(kp)) {
        const oltre = Math.abs(dPrev) - ((lato < 0 ? this.rl.limL[p.i] : this.rl.limR[p.i]) + 0.9);
        if (oltre > 0) delta -= lato * Math.min(0.12, oltre * 0.05);
      }
    }
    const dmax = maxSteer(v);
    this.inp.steer = Math.max(-1, Math.min(1, delta / dmax));

    // ---- velocità
    let pace = this.diff.pace * this.p.skill;
    if (this.diff.elastico && race && race.player) {
      let gap = race.progress(car) - race.progress(race.player);
      if (gap > 120) pace *= 0.95;
      else if (gap < -150) pace *= 1.03;
    }
    // anticipo: la velocità obiettivo è il minimo del profilo nei prossimi anticipo·v metri (profilo)
    const lookV = AT && this._davanti ? Math.max(AT.min, v * AT.anticipo) : Math.max(this.P.anticipoMin, v * this.P.anticipo);
    let vt = this._minV(s, s + lookV) * pace;
    // pacchetto 13-11: fuori traiettoria (sorpasso, affiancati) la curva ha un raggio diverso da quello del profilo:
    // dentro la curva, raggio R - |spostamento|. Si rallenta come se fosse sempre dalla parte stretta.
    if (this.P.rallentaFuori && Math.abs(this.offset) > 0.3) {
      let kk = 0;
      for (let q = s; q <= s + lookV + 20; q += tr.step * 2) kk = Math.max(kk, Math.abs(this._rl(this.rl.kappa, q)));
      vt *= Math.sqrt(Math.max(0.6, 1 - Math.abs(this.offset) * kk));
    } else if ((this.attacco || this._affiancato) && Math.abs(this.offset) > 0.3) {
      // 15-12, in sorpasso o affiancati sulle piste permanenti: si rallenta solo se lo spostamento è verso l'interno di
      // una curva (raggio più stretto); all'esterno il raggio è più largo
      let kk = 0;
      for (let q = s; q <= s + lookV + 20; q += tr.step * 2) { const x = this._rl(this.rl.kappa, q); if (Math.sign(x) === Math.sign(this.offset)) kk = Math.max(kk, Math.abs(x)); }
      vt *= Math.sqrt(Math.max(0.6, 1 - Math.abs(this.offset) * kk));
    }
    if (this.mistake > 0 && this.mistakeKind === 1) vt *= 1.06;
    // di lato e già più all'esterno di quanto vorrebbe: a questa velocità la curva non la tiene
    if (this.P.largo && (this.attacco || this._affiancato) && this._quantoLargo(s, p) > this.P.largo) vt = Math.min(vt, v) * 0.96;
    else if (this.attacco) vt *= this.P.spinta;   // chi attacca usa la tenuta di riserva (profili.js)
    // 15-12: chi attacca, lontano dalle frenate, spinge col gas a fondo. Il profilo accelera con una parte della potenza
    // (accP, accG): l'IA guida un po' sotto il limite, e senza questo attaccante e attaccato andavano uguali, la scia non
    // serviva e il sorpasso non si chiudeva mai
    // (solo sul dritto: in una esse fuori traiettoria il gas a fondo porta fuori pista)
    if (this.attacco && !this._frenataVicina && this._dritto(s, Math.max(30, v * 1.5))) vt = Math.max(vt, v + 4);
    // velocità obiettivo in scia (15-12): sul dritto, con la scia, la velocità «da solo» del profilo non è più il limite,
    // gas a fondo. Prima l'IA in scia andava 0,8 km/h più forte che da sola (Monza), il giocatore 12
    else if ((car.draft || 0) > 0.05 && !this._frenataVicina && this._dritto(s, Math.max(30, v * 1.5))) vt = Math.max(vt, v + 3);
    // tenuto: la velocità la decide chi sta davanti (per più di 0,5 m/s); dopo un po' si attacca (sopra)
    this._tenutoDa = null;
    if (follow < Infinity) {
      // in scia per attaccare, sul dritto: più vicino
      // (anche mentre esce di lato: se torna alla distanza normale, 18 m invece di 8, inchioda e perde la fionda)
      const A2 = this.attacco, scia = A2 && followCar === A2.o && !this._frenataVicina;
      // in scia per attaccare (fionda): a ~3 m fra i paraurti, più 0,02 s per ogni m/s
      // e mentre esce di lato solo quanto basta per non toccarsi (~1 m), se no si adegua a chi ha davanti e perde lo
      // slancio preso in scia
      // (profili senza fionda, le A di Roncadelle: in scia a 5 m + 0,1 s per m/s, come prima)
      const lungoF = scia ? car.halfL + (followCar.halfL || 2.4) : 0, fionda = scia && this.P.fionda;
      const gapWanted = !scia ? 6 + v * 0.18 : !fionda ? 5 + v * 0.1 : A2.fase === 'fuori' && A2.libero ? lungoF + 1.2 : lungoF + 2.5 + v * 0.02;
      if (follow < gapWanted) {
        // in fionda si rallenta al massimo di 2 m/s sotto chi sta davanti: a 6 m e 200 km/h la regola normale frenava al
        // 100% mentre l'auto sterzava per uscire di lato, e l'auto si scomponeva (Treangol A)
        const vf = followV - Math.min(fionda ? 2 : Infinity, (gapWanted - follow) * (!scia && follow < this.P.seguiVicino ? 1 : 0.5));
        if (vf < vt - 0.5) this._tenutoDa = followCar;
        vt = Math.min(vt, vf);
      }
    }
    this.tenuto = this._tenutoDa ? (this.tenuto || 0) + dt : Math.max(0, (this.tenuto || 0) - dt * 0.5);
    // fuori pista: rallenta e torna dentro
    if (car.offroad >= 3) vt = Math.min(vt, v - 1.5);
    const e = vt - v;
    if (e > 0) {
      this.inp.throttle = Math.min(1, this.P.gas0 + e * this.P.gasK);
      this.inp.brake = 0;
    } else {
      // pacchetto 13-11: soglia del freno da 1,2 a DB m/s: con 1,2 l'auto entrava nei tornanti 3-4 km/h sopra il
      // profilo con il gas a 0,25 e allargava di 3 m in uscita (Gombet), ora che le barriere sono quelle vere
      // (Cubo Corse: soglia 1,2 m/s, gas 0,25 fisso sotto la soglia, freno 0,22 · eccesso)
      const DB = this.P.freno;
      this.inp.throttle = e > -DB ? (this.P.gasGraduato ? 0.25 * (1 + e / DB) : 0.25) : 0;
      this.inp.brake = e < -DB ? Math.min(1, -e * this.P.frenoK) : 0;
    }
    // troppo intraversata: alza il piede
    if (car.slipR > 0.16 && v > 10) this.inp.throttle *= 0.4;
    // anteriore oltre il picco (sottosterzo): niente gas. Accelerando l'anteriore si scarica e l'auto allarga, nelle curve
    // veloci prese al limite anche di 8-9 m (Porto, 2100-2200 m, con la linea a tempo minimo)
    if (this.P.sottosterzo && car.slipF > this.P.sottosterzo && v > 10) this.inp.throttle = Math.min(this.inp.throttle, 0.25);

    // pacchetto 13-11: guardia contro le barriere vere. Posizione prevista lungo l'arco che l'auto sta facendo (velocità
    // e imbardata attuali) fra 0,3 e 0,6 s: se lì la fiancata sarebbe a meno di 0,6 m dal corpo di una barriera o di un
    // muro, via il gas, freno e sterzo verso il lato libero, in proporzione. Sulla traiettoria non scatta (la traiettoria
    // tiene la fiancata a 1,1 m dalle barriere): serve dopo un sorpasso, un contatto, un errore.
    this.guardia = 0;
    if (this.P.guardiaSolidi && v > 8 && tr.solSeg) {
      const yv = Math.atan2(car.vz, car.vx);
      let peggio = null;
      for (const T of [0.3, 0.6]) {
        const a = yv + car.r * T / 2, px = car.x + Math.cos(a) * v * T, pz = car.z + Math.sin(a) * v * T;
        const c = tr.distanzaSolidi(px, pz, car.y, this._ds || (this._ds = {}));
        if (!c) continue;
        const gap = c.dist - car.halfW;
        if (gap < 0.6 && (!peggio || gap < peggio.gap)) peggio = { gap, nx: c.nx, nz: c.nz };
      }
      // in traiettoria (entro 0,6 m) la previsione ad arco sbaglia nei tornanti, dove l'imbardata cresce ancora:
      // lì si interviene solo se manca davvero spazio
      const inLinea = Math.abs(this._dOk(s) - p.d) < 0.6;
      if (peggio && (!inLinea || peggio.gap < 0.15)) {
        const u = Math.min(1, (0.6 - peggio.gap) / 1.2);
        const destra = -Math.sin(car.yaw) * peggio.nx + Math.cos(car.yaw) * peggio.nz;   // >0: il lato libero è a destra
        this.inp.steer = Math.max(-1, Math.min(1, this.inp.steer + Math.sign(destra) * u * 0.5));
        this.inp.throttle *= 1 - u;
        this.inp.brake = Math.max(this.inp.brake, u * 0.7);
        this.guardia = u;
      }
    }

    // 15-12: guardia contro le auto di fianco. Distanza fra le fiancate adesso e fra 0,3 e 0,6 s con le velocità laterali
    // di adesso: sotto 0,5 m sterza via in proporzione, e se l'altra è più avanti alza il piede (cede chi è dietro).
    // Gli spostamenti dicono dove le auto mirano, non dove sono: in curva la differenza arriva a 2-3 m
    if (v > 8) {
      const vdMe = car.vx * tr.nx[p.i] + car.vz * tr.nz[p.i];
      let peggio = null;
      for (const o of cars) {
        if (o === car || o.rimossa || o.ghost > 0) continue;
        let ds = o.proj.s - s;
        if (ds > tr.length / 2) ds -= tr.length;
        if (ds < -tr.length / 2) ds += tr.length;
        const lungo = car.halfL + (o.halfL || 2.4), dd = Math.abs(o.proj.d - p.d);
        if (Math.abs(ds) > lungo + 1) continue;
        // in fila (una davanti all'altra, senza sovrapporsi in lunghezza) non è di fianco: nei tornanti lenti in coda ci si
        // avvicina così, e sterzare via a metà curva manda larghe. Alla distanza pensa chi segue
        if (Math.abs(ds) > lungo && dd < car.halfW + (o.halfW || 1)) continue;
        const lato = Math.sign(o.proj.d - p.d) || 1;
        const vdO = o.vx * tr.nx[o.proj.i] + o.vz * tr.nz[o.proj.i];
        let g = Infinity;
        for (const T of [0, 0.3, 0.6]) g = Math.min(g, lato * (o.proj.d + vdO * T - p.d - vdMe * T) - car.halfW - (o.halfW || 1));
        if (g < 0.5 && (!peggio || g < peggio.g)) peggio = { g, lato, ds };
      }
      if (peggio) {
        const u = Math.min(1, (0.5 - peggio.g) / 1.0);
        // verso il lato libero solo se lì c'è ancora pista: da 1,3 m dai limiti della traiettoria in giù sterza sempre meno,
        // sotto 0,3 m non sterza più e tiene la linea (deve spostarsi l'altro). 15-12: a Colline a 230 km/h chi si
        // difendeva, già sul bordo, veniva spinto dalla guardia sul cordolo e con lo slancio finiva sull'erba
        const spazio = peggio.lato > 0 ? p.d + this.rl.limL[p.i] : this.rl.limR[p.i] - p.d;
        if (spazio > 0.3) this.inp.steer = Math.max(-1, Math.min(1, this.inp.steer - peggio.lato * u * 0.35 * Math.min(1, spazio - 0.3)));
        const passa = this.P.attaccoScia && A && A.libero && !this._frenataVicina && peggio.g > 0;   // niente freno: le fiancate non si toccano
        if (peggio.ds > 0.5 && !passa) { this.inp.throttle *= 1 - u; this.inp.brake = Math.max(this.inp.brake, u * 0.4); }
      }
    }

    // ---- bloccata?
    if (race && race.started && v < 2) this.stuck += dt;
    else this.stuck = Math.max(0, this.stuck - dt);
    // contromano / girata
    const along = Math.cos(car.yaw) * tr.tx[p.i] + Math.sin(car.yaw) * tr.tz[p.i];
    if (race && race.started && along < -0.2 && v < 8) this.stuck += dt;
    return this.stuck > 3;
  }
}

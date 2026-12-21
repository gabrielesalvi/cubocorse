// Formato dei dati del ghost (fuori da gfx/ghost.js perché lo usano anche la classifica mondiale e il server):
// campioni del giro ogni 4 passi di fisica, in fila: t (s dal via del giro), s (m percorsi nel giro), x, y, z, yaw,
// beccheggio, rollio, sterzo (angolo delle ruote), gas, freno (0..1); arrotondati ai decimali di DEC.
// I ghost più vecchi hanno solo i primi 9 canali (niente gas e freno) e sono un elenco di numeri semplice. Quelli nuovi,
// verso il server e nel database, sono { canali, dati }: un lettore che conosce solo il formato a 9 li scarta invece di
// leggerli storti. Nel browser il ghost salvato porta il campo `canali` (mancante = 9).
export const CANALI = 11, CANALI_VECCHI = 9;
export const DEC = [3, 2, 2, 2, 2, 3, 3, 3, 3, 2, 2];
export const GAS = 9, FRENO = 10;

/** campioni [[t,s,x,y,z,yaw,pitch,roll,delta,gas,freno], …] → dati piatti arrotondati */
export function datiGhost(campioni) {
  const dati = [];
  for (const c of campioni) for (let k = 0; k < CANALI; k++) dati.push(+c[k].toFixed(DEC[k]));
  return dati;
}

/** ghost da mandare al server o da mettere nel database: elenco semplice se è a 9 canali, se no { canali, dati } */
export const chiudiGhost = (dati, canali = CANALI_VECCHI) => (canali === CANALI_VECCHI ? dati : { canali, dati });

/** ghost arrivato al server o letto dal database, nell'una o nell'altra forma → { canali, dati }, o null se non lo è */
export function apriGhost(g) {
  const [canali, dati] = Array.isArray(g) ? [CANALI_VECCHI, g] : [g?.canali, g?.dati];
  if (canali !== CANALI_VECCHI && canali !== CANALI) return null;
  if (!Array.isArray(dati) || dati.length % canali) return null;
  return { canali, dati };
}

/** solo i primi `a` canali di ogni campione (per i giochi che leggono solo il formato vecchio) */
export function primiCanali(dati, canali, a) {
  if (canali === a) return dati;
  const out = [];
  for (let i = 0; i + canali <= dati.length; i += canali) for (let k = 0; k < a; k++) out.push(dati[i + k]);
  return out;
}

// Formato dei dati del ghost (30-11-2026, fuori da gfx/ghost.js perché lo usano anche la classifica mondiale e il server):
// campioni del giro ogni 4 passi di fisica, 9 canali in fila: t (s dal via del giro), s (m percorsi nel giro), x, y, z,
// yaw, beccheggio, rollio, sterzo; arrotondati ai decimali di DEC.
export const CANALI = 9, DEC = [3, 2, 2, 2, 2, 3, 3, 3, 3];
/** campioni [[t,s,x,y,z,yaw,pitch,roll,delta], …] → dati piatti arrotondati */
export function datiGhost(campioni) {
  const dati = [];
  for (const c of campioni) for (let k = 0; k < CANALI; k++) dati.push(+c[k].toFixed(DEC[k]));
  return dati;
}

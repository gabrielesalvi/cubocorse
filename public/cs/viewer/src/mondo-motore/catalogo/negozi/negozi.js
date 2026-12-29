// Catalogo dei negozi-modello: UNA fonte per l'architetto (che lo chiama con node) e per il generatore della mappa (che lo importa).
// Ogni tipo di attività (pizzeria, bar, banca, posta…) ha un modello riconoscibile — vetrine, tenda, insegna con PAROLA +
// PITTOGRAMMA (mai nome né logo), accessori fuori, dehors — con piccole variazioni stabili dal «seme» (id dell'edificio),
// così tutte le pizzerie si somigliano ma nessuna è identica.
//
// Nessuna dipendenza: niente three.js, niente dati della mappa. Uscita nel formato dei «pezzi» del motore (viewer/pezzi.js,
// RICETTA.md) e del vocabolario della casa (aperture, tende), in coordinate di pianta date da chi chiama.
//
//   riconosci(testo)            'Pizzeria da Mario' → 'pizzeria'   (insegne lette, nomi di Google/OSM)
//   daOSM(tag)                  {amenity: 'bank'} → 'banca'
//   compila(tipo, opz)          il negozio su un tratto di muro (vedi sotto)
//   oggetto(nome, opz)          un oggetto (tavolino, paletto…) → pezzi in pianta
//   CATALOGO, OGGETTI           i dati
//
// Coordinate: «pianta» = metri, x verso est, y verso nord, z dal piede; il muro va da a (sinistra guardandolo da fuori)
// lungo u (versore) e guarda verso n (versore in fuori). Chi chiama passa a, u, n nel suo sistema (pezzi della casa o mondo).

export const VERSIONE = 1;

// ------------------------------------------------------------------------------------------------ tipi di attività
// palette: varianti di colore (una per negozio, dal seme). accessori: {oggetto, n: [min, max], p: probabilità}.
// vetrine: larghezza tipica di una vetrina in m; porta: 'centro' | 'lato'; tenda: probabilità; dehors: probabilità.
export const CATALOGO = {
  pizzeria: { parola: 'PIZZERIA', pitto: 'pizza', sinonimi: ['pizzeria', 'pizza', 'pizze', 'al taglio', 'forno a legna'],
    osm: [['cuisine', 'pizza']], vetrine: 2.0, porta: 'centro', tenda: 0.8, dehors: 0.5,
    palette: [{ fondo: '#8e1b14', testo: '#f6efe2', tenda: '#a3241a' }, { fondo: '#1f5130', testo: '#f6efe2', tenda: '#2a6a3e' }, { fondo: '#f2e6cc', testo: '#8e1b14', tenda: '#b5321f' }],
    accessori: [{ oggetto: 'tavolino', n: [1, 3], con: 'sedie' }, { oggetto: 'lavagna', n: [0, 1] }, { oggetto: 'fioriera', n: [0, 2] }] },
  bar: { parola: 'BAR', pitto: 'tazzina', sinonimi: ['bar', 'caffè', 'caffe', 'caffetteria', 'café', 'cafe', 'bistrot', 'pub', 'aperitivo', 'enoteca'],
    osm: [['amenity', 'cafe'], ['amenity', 'bar'], ['amenity', 'pub']], vetrine: 1.8, porta: 'centro', tenda: 0.9, dehors: 0.6,
    palette: [{ fondo: '#2b2b2b', testo: '#f1d38a', tenda: '#3b3b3b' }, { fondo: '#6b3b22', testo: '#f6efe2', tenda: '#7d4628' }, { fondo: '#1e3a5f', testo: '#f6efe2', tenda: '#264b78' }],
    accessori: [{ oggetto: 'tavolino', n: [2, 4], con: 'sedie' }, { oggetto: 'ombrellone', n: [0, 1], p: 0.5 }, { oggetto: 'fioriera', n: [0, 2] }, { oggetto: 'cestino', n: [0, 1] }] },
  gelateria: { parola: 'GELATERIA', pitto: 'cono', sinonimi: ['gelateria', 'gelato', 'gelati', 'yogurteria', 'cremeria'],
    osm: [['shop', 'ice_cream'], ['amenity', 'ice_cream']], vetrine: 1.8, porta: 'centro', tenda: 0.7, dehors: 0.3,
    palette: [{ fondo: '#f4b6c2', testo: '#5a2330', tenda: '#e88aa0' }, { fondo: '#bfe3e0', testo: '#1d4a47', tenda: '#7cc5bf' }, { fondo: '#fff1c9', testo: '#7a4b12', tenda: '#f0c45a' }],
    accessori: [{ oggetto: 'panchina', n: [0, 1] }, { oggetto: 'tavolino', n: [0, 2], con: 'sedie' }, { oggetto: 'cestino', n: [1, 1] }] },
  ristorante: { parola: 'RISTORANTE', pitto: 'posate', sinonimi: ['ristorante', 'trattoria', 'osteria', 'locanda', 'sushi', 'kebab', 'cucina'],
    osm: [['amenity', 'restaurant'], ['amenity', 'fast_food']], vetrine: 1.6, porta: 'lato', tenda: 0.6, dehors: 0.5,
    palette: [{ fondo: '#3d2b1f', testo: '#e9d9b6', tenda: '#5a4030' }, { fondo: '#5b1a1a', testo: '#efe3c8', tenda: '#6e2222' }, { fondo: '#23412f', testo: '#efe3c8', tenda: '#2e5640' }],
    accessori: [{ oggetto: 'tavolino', n: [1, 3], con: 'sedie' }, { oggetto: 'lavagna', n: [1, 1] }, { oggetto: 'fioriera', n: [1, 2] }] },
  pasticceria: { parola: 'PASTICCERIA', pitto: 'torta', sinonimi: ['pasticceria', 'dolci', 'pasticcini', 'confetteria'],
    osm: [['shop', 'pastry'], ['shop', 'confectionery']], vetrine: 1.8, porta: 'centro', tenda: 0.6, dehors: 0.2,
    palette: [{ fondo: '#f7e3e8', testo: '#7a2a40', tenda: '#d98ba0' }, { fondo: '#efe3cf', testo: '#5b3a1e', tenda: '#c9a46a' }, { fondo: '#2f2a4a', testo: '#f2e2b5', tenda: '#463f6e' }],
    accessori: [{ oggetto: 'tavolino', n: [0, 2], con: 'sedie' }, { oggetto: 'vaso', n: [0, 2] }] },
  panetteria: { parola: 'PANETTERIA', pitto: 'pane', sinonimi: ['panetteria', 'panificio', 'forno', 'pane', 'prestinaio'],
    osm: [['shop', 'bakery']], vetrine: 1.8, porta: 'centro', tenda: 0.5, dehors: 0,
    palette: [{ fondo: '#c98b3a', testo: '#3a2410', tenda: '#b5762a' }, { fondo: '#f1e2c2', testo: '#6b3e14', tenda: '#c79a55' }, { fondo: '#5b3a1e', testo: '#f3e2be', tenda: '#77502c' }],
    accessori: [{ oggetto: 'vaso', n: [0, 2] }, { oggetto: 'cestino', n: [0, 1] }] },
  banca: { parola: 'BANCA', pitto: 'banca', sinonimi: ['banca', 'bancomat', 'credito', 'cassa rurale', 'bcc', 'atm', 'sportello'],
    osm: [['amenity', 'bank'], ['amenity', 'atm']], vetrine: 1.6, porta: 'lato', tenda: 0, dehors: 0,
    palette: [{ fondo: '#123b6d', testo: '#ffffff', tenda: '#123b6d' }, { fondo: '#0f5c4a', testo: '#ffffff', tenda: '#0f5c4a' }, { fondo: '#5a5f66', testo: '#ffffff', tenda: '#5a5f66' }],
    accessori: [{ oggetto: 'bancomat', n: [1, 1], muro: true }, { oggetto: 'paletto', n: [0, 2] }] },
  ufficio_postale: { parola: 'POSTE', pitto: 'busta', sinonimi: ['ufficio postale', 'poste', 'posta', 'postale'],
    osm: [['amenity', 'post_office']], vetrine: 1.6, porta: 'lato', tenda: 0, dehors: 0,
    palette: [{ fondo: '#f5c400', testo: '#1d2f6f', tenda: '#f5c400' }, { fondo: '#1d2f6f', testo: '#f5c400', tenda: '#1d2f6f' }, { fondo: '#f5c400', testo: '#1d2f6f', tenda: '#f5c400' }],
    accessori: [{ oggetto: 'cassetta_posta', n: [1, 1] }, { oggetto: 'bancomat', n: [0, 1], muro: true }] },
  farmacia: { parola: 'FARMACIA', pitto: 'croce', sinonimi: ['farmacia', 'parafarmacia', 'erboristeria'],
    osm: [['amenity', 'pharmacy'], ['shop', 'chemist'], ['shop', 'herbalist']], vetrine: 1.8, porta: 'centro', tenda: 0.2, dehors: 0,
    palette: [{ fondo: '#1a7f3c', testo: '#ffffff', tenda: '#1a7f3c' }, { fondo: '#ffffff', testo: '#1a7f3c', tenda: '#2a8f4c' }, { fondo: '#13582b', testo: '#ffffff', tenda: '#13582b' }],
    accessori: [{ oggetto: 'croce_bandiera', n: [1, 1], muro: true }, { oggetto: 'vaso', n: [0, 2] }] },
  alimentari: { parola: 'ALIMENTARI', pitto: 'cesto', sinonimi: ['alimentari', 'market', 'minimarket', 'drogheria', 'salumeria', 'frutta', 'verdura', 'macelleria', 'gastronomia'],
    osm: [['shop', 'convenience'], ['shop', 'greengrocer'], ['shop', 'butcher'], ['shop', 'deli']], vetrine: 1.8, porta: 'centro', tenda: 0.7, dehors: 0,
    palette: [{ fondo: '#2f6b2f', testo: '#f6efe2', tenda: '#3b8a3b' }, { fondo: '#a8452a', testo: '#f6efe2', tenda: '#c0532f' }, { fondo: '#f0e4c6', testo: '#2f5a2f', tenda: '#6a9a3a' }],
    accessori: [{ oggetto: 'espositore', n: [1, 2] }, { oggetto: 'cestino', n: [0, 1] }] },
  supermercato: { parola: 'SUPERMERCATO', pitto: 'carrello', sinonimi: ['supermercato', 'supermarket', 'ipermercato', 'discount', 'conad', 'coop', 'esselunga', 'lidl', 'eurospin', 'carrefour'],
    osm: [['shop', 'supermarket']], vetrine: 3.0, porta: 'lato', tenda: 0, dehors: 0,
    palette: [{ fondo: '#d6261c', testo: '#ffffff', tenda: '#d6261c' }, { fondo: '#0d4fa0', testo: '#ffffff', tenda: '#0d4fa0' }, { fondo: '#1f7a35', testo: '#ffffff', tenda: '#1f7a35' }],
    accessori: [{ oggetto: 'rastrelliera', n: [1, 1] }, { oggetto: 'cestino', n: [1, 2] }, { oggetto: 'paletto', n: [2, 4] }] },
  tabaccheria: { parola: 'TABACCHI', pitto: 'T', sinonimi: ['tabacchi', 'tabaccheria', 'tabaccaio', 'sali e tabacchi', 'ricevitoria', 'lotto'],
    osm: [['shop', 'tobacco']], vetrine: 1.6, porta: 'centro', tenda: 0.3, dehors: 0,
    palette: [{ fondo: '#1c2b5a', testo: '#ffffff', tenda: '#1c2b5a' }, { fondo: '#111111', testo: '#ffffff', tenda: '#222222' }, { fondo: '#1c2b5a', testo: '#ffffff', tenda: '#2a3d78' }],
    accessori: [{ oggetto: 't_bandiera', n: [1, 1], muro: true }, { oggetto: 'cestino', n: [0, 1] }] },
  parrucchiere: { parola: 'PARRUCCHIERE', pitto: 'forbici', sinonimi: ['parrucchiere', 'parrucchiera', 'acconciature', 'barbiere', 'barber', 'estetica', 'estetista', 'hair'],
    osm: [['shop', 'hairdresser'], ['shop', 'beauty']], vetrine: 1.6, porta: 'lato', tenda: 0.2, dehors: 0,
    palette: [{ fondo: '#1b1b1b', testo: '#f2f2f2', tenda: '#1b1b1b' }, { fondo: '#e8d5d0', testo: '#5a2f3a', tenda: '#b98a93' }, { fondo: '#ffffff', testo: '#2b2b2b', tenda: '#777777' }],
    accessori: [{ oggetto: 'vaso', n: [0, 2] }] },
  edicola: { parola: 'EDICOLA', pitto: 'giornale', sinonimi: ['edicola', 'giornali', 'giornalaio', 'cartoleria', 'libreria', 'libri'],
    osm: [['shop', 'newsagent'], ['shop', 'stationery'], ['shop', 'books']], vetrine: 1.4, porta: 'centro', tenda: 0.5, dehors: 0,
    palette: [{ fondo: '#2b4a7a', testo: '#ffffff', tenda: '#2b4a7a' }, { fondo: '#7a2b2b', testo: '#ffffff', tenda: '#7a2b2b' }, { fondo: '#e9e1cf', testo: '#2b2b2b', tenda: '#9a8a6a' }],
    accessori: [{ oggetto: 'espositore', n: [1, 1] }] },
  fiorista: { parola: 'FIORI', pitto: 'fiore', sinonimi: ['fiorista', 'fiori', 'fioreria', 'piante', 'vivaio', 'garden'],
    osm: [['shop', 'florist'], ['shop', 'garden_centre']], vetrine: 1.6, porta: 'centro', tenda: 0.6, dehors: 0,
    palette: [{ fondo: '#3f6b3a', testo: '#f6efe2', tenda: '#4f8a48' }, { fondo: '#f3e3ea', testo: '#7a2f55', tenda: '#c47a9e' }, { fondo: '#f6efe2', testo: '#3f6b3a', tenda: '#7aa04a' }],
    accessori: [{ oggetto: 'vaso', n: [2, 4] }, { oggetto: 'espositore', n: [0, 1] }] },
};

// ------------------------------------------------------------------------------------------------ oggetti
// fuori: quanto sta lontano dal muro (m) di base; muro: true = attaccato al muro; ingombro [lungo il muro, in fuori]
export const OGGETTI = {
  tavolino: { ingombro: [1.4, 1.4], colore: '#3c3f42' }, sedia: { ingombro: [0.45, 0.45], colore: '#3c3f42' },
  ombrellone: { ingombro: [2.6, 2.6], colore: '#efe6d2' }, fioriera: { ingombro: [0.9, 0.45], colore: '#6b5a48' },
  vaso: { ingombro: [0.5, 0.5], colore: '#a5603c' }, panchina: { ingombro: [1.7, 0.6], colore: '#6b4a2f' },
  cestino: { ingombro: [0.45, 0.45], colore: '#3e4a3c' }, lavagna: { ingombro: [0.65, 0.5], colore: '#1f2a24' },
  espositore: { ingombro: [1.3, 0.6], colore: '#7a5a3a' }, rastrelliera: { ingombro: [2.0, 0.6], colore: '#5f6468' },
  paletto: { ingombro: [0.15, 0.15], colore: '#4a4d50' }, fittone: { ingombro: [0.35, 0.35], colore: '#b9b2a4' },
  dissuasore: { ingombro: [0.25, 0.25], colore: '#3a3d40' }, transenna: { ingombro: [1.5, 0.1], colore: '#5f6468' },
  bancomat: { ingombro: [0.8, 0.3], colore: '#5a6066', muro: true }, cassetta_posta: { ingombro: [0.45, 0.4], colore: '#c8201e' },
  croce_bandiera: { ingombro: [0.15, 0.8], colore: '#19a046', muro: true }, t_bandiera: { ingombro: [0.15, 0.7], colore: '#1c2b5a', muro: true },
  pedana: { ingombro: [3, 2], colore: '#8a6a48' }, lampione: { ingombro: [0.3, 0.3], colore: '#3a3d40' },
};

// ------------------------------------------------------------------------------------------------ riconoscimento
const norm = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function riconosci(testo) {
  const t = ' ' + norm(testo).replace(/[^a-z0-9]+/g, ' ') + ' ';
  let best = null, lung = 0;
  for (const [tipo, d] of Object.entries(CATALOGO)) {
    for (const s of d.sinonimi) {
      const q = ' ' + norm(s) + ' ';
      if (t.includes(q) && q.length > lung) { best = tipo; lung = q.length; }
    }
  }
  return best;
}
export function daOSM(tag) {
  tag = tag || {};
  for (const [tipo, d] of Object.entries(CATALOGO)) if (d.osm.some(([k, v]) => tag[k] === v) && tipo !== 'ristorante') return tipo;
  if (CATALOGO.ristorante.osm.some(([k, v]) => tag[k] === v)) return 'ristorante';
  return tag.name ? riconosci(tag.name) : null;
}

// ------------------------------------------------------------------------------------------------ caso stabile dal seme
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seme) { let a = hash(seme) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const intero = (r, [a, b]) => a + Math.floor(r() * (b - a + 1));
const fr = (x) => Math.round(x * 1000) / 1000;

// ------------------------------------------------------------------------------------------------ oggetti → pezzi
// x, y = punto d'appoggio in pianta; ang = gradi, direzione «lungo il muro» (0 = verso est); il davanti dell'oggetto guarda in fuori.
export function oggetto(nome, { x = 0, y = 0, z = 0, ang = 0, colore, layer = 'accessori', variante = 0 } = {}) {
  const O = OGGETTI[nome]; if (!O) return [];
  const c = colore || O.colore, rad = ang * Math.PI / 180;
  const ux = Math.cos(rad), uy = Math.sin(rad), nx = uy, ny = -ux;           // n: a destra di u = in fuori (gli anelli sono antiorari)
  const P = (lx, ly) => [fr(x + ux * lx + nx * ly), fr(y + uy * lx + ny * ly)];
  const out = [];
  const gruppo = `${nome}@${fr(x)},${fr(y)}`;
  const add = (p, lx = 0, ly = 0) => { const [px, py] = P(lx, ly); out.push({ su: 'pianta', x: px, y: py, rotazione_gradi: fr(ang), layer, oggetto: nome, gruppo, ...p, z: fr(z + (p.z || 0)) }); };
  switch (nome) {
    case 'tavolino': add({ nome: 'tavolino', forma: 'tornito', profilo: [[0.26, 0], [0.26, 0.03], [0.03, 0.06], [0.03, 0.71], [0.36, 0.71], [0.36, 0.75], [0, 0.75]], colore: c, materiale: 'metallo' }); break;
    case 'sedia':
      add({ nome: 'sedile', forma: 'blocco', larghezza_m: 0.42, profondita_m: 0.42, altezza_m: 0.05, z: 0.42, colore: c, materiale: 'metallo' });
      add({ nome: 'schienale', forma: 'blocco', larghezza_m: 0.42, profondita_m: 0.04, altezza_m: 0.42, z: 0.47, colore: c, materiale: 'metallo' }, 0, -0.19);
      add({ nome: 'gamba', forma: 'colonna', diametro_m: 0.05, altezza_m: 0.42, base: false, capitello: false, colore: c, materiale: 'metallo' });
      break;
    case 'ombrellone':
      add({ nome: 'palo dell\'ombrellone', forma: 'colonna', diametro_m: 0.05, altezza_m: 2.4, base: false, capitello: false, colore: '#d8d2c4', materiale: 'metallo' });
      add({ nome: 'telo dell\'ombrellone', forma: 'prisma', lati: 8, raggio_m: 1.3, altezza_m: 0.45, sezioni: [[0, 1], [0.45, 0.02]], z: 2.0, colore: c });
      break;
    case 'fioriera':
      add({ nome: 'fioriera', forma: 'blocco', larghezza_m: 0.9, profondita_m: 0.42, altezza_m: 0.45, colore: c, materiale: 'legno' });
      add({ nome: 'piante', forma: 'blocco', larghezza_m: 0.82, profondita_m: 0.36, altezza_m: 0.35, z: 0.45, colore: '#4f7a3a' });
      break;
    case 'vaso':
      add({ nome: 'vaso', forma: 'tornito', profilo: [[0.16, 0], [0.24, 0.45], [0.26, 0.5], [0, 0.5]], colore: c });
      add({ nome: 'pianta', forma: 'sfera', raggio_m: 0.3, z: 0.42, colore: '#4f7a3a' });
      break;
    case 'panchina':
      add({ nome: 'seduta', forma: 'blocco', larghezza_m: 1.6, profondita_m: 0.42, altezza_m: 0.06, z: 0.42, colore: c, materiale: 'legno' });
      add({ nome: 'schienale', forma: 'blocco', larghezza_m: 1.6, profondita_m: 0.05, altezza_m: 0.4, z: 0.5, colore: c, materiale: 'legno' }, 0, -0.2);
      for (const s of [-0.7, 0.7]) add({ nome: 'piede', forma: 'blocco', larghezza_m: 0.06, profondita_m: 0.45, altezza_m: 0.42, colore: '#3a3d40', materiale: 'metallo' }, s, 0);
      break;
    case 'cestino': add({ nome: 'cestino', forma: 'colonna', diametro_m: 0.4, altezza_m: 0.8, base: false, capitello: false, colore: c, materiale: 'metallo' }); break;
    case 'lavagna':
      add({ nome: 'lavagna', forma: 'blocco', larghezza_m: 0.6, profondita_m: 0.06, altezza_m: 1.0, colore: c }, 0, 0.12);
      add({ nome: 'lavagna (retro)', forma: 'blocco', larghezza_m: 0.6, profondita_m: 0.06, altezza_m: 1.0, colore: '#6b4a2f', materiale: 'legno' }, 0, -0.12);
      break;
    case 'espositore':
      add({ nome: 'espositore', forma: 'blocco', larghezza_m: 1.2, profondita_m: 0.55, altezza_m: 0.75, colore: c, materiale: 'legno' });
      add({ nome: 'merce', forma: 'blocco', larghezza_m: 1.1, profondita_m: 0.45, altezza_m: 0.15, z: 0.75, colore: ['#c9a227', '#b5452a', '#5f8a3a'][variante % 3] });
      break;
    case 'rastrelliera':
      add({ nome: 'rastrelliera', forma: 'blocco', larghezza_m: 2.0, profondita_m: 0.05, altezza_m: 0.08, z: 0.05, colore: c, materiale: 'metallo' });
      for (let k = 0; k < 5; k++) add({ nome: 'archetto', forma: 'blocco', larghezza_m: 0.04, profondita_m: 0.55, altezza_m: 0.75, colore: c, materiale: 'metallo' }, -0.8 + k * 0.4, 0);
      break;
    case 'paletto': add({ nome: 'paletto', forma: 'tornito', profilo: [[0.05, 0], [0.05, 0.85], [0.07, 0.88], [0.07, 0.95], [0, 1.0]], colore: c, materiale: 'metallo' }); break;
    case 'fittone': add({ nome: 'fittone', forma: 'tornito', profilo: [[0.17, 0], [0.17, 0.4], [0.14, 0.55], [0, 0.6]], colore: c, materiale: 'pietra' }); break;
    case 'dissuasore': add({ nome: 'dissuasore', forma: 'colonna', diametro_m: 0.2, altezza_m: 0.7, base: false, capitello: false, colore: c, materiale: 'metallo' }); break;
    case 'transenna':
      for (const s of [-0.7, 0.7]) add({ nome: 'montante', forma: 'colonna', diametro_m: 0.05, altezza_m: 1.0, base: false, capitello: false, colore: c, materiale: 'metallo' }, s, 0);
      for (const h of [0.35, 0.95]) add({ nome: 'traverso', forma: 'blocco', larghezza_m: 1.5, profondita_m: 0.04, altezza_m: 0.05, z: h, colore: c, materiale: 'metallo' });
      break;
    case 'bancomat':
      add({ nome: 'bancomat', forma: 'blocco', larghezza_m: 0.75, profondita_m: 0.12, altezza_m: 1.0, z: 0.7, colore: c, materiale: 'metallo' }, 0, 0.06);
      add({ nome: 'schermo del bancomat', forma: 'blocco', larghezza_m: 0.35, profondita_m: 0.03, altezza_m: 0.28, z: 1.25, colore: '#1b2a3a', materiale: 'vetro' }, 0, 0.13);
      break;
    case 'cassetta_posta':
      add({ nome: 'palo', forma: 'colonna', diametro_m: 0.06, altezza_m: 0.9, base: false, capitello: false, colore: '#4a4d50', materiale: 'metallo' });
      add({ nome: 'cassetta delle lettere', forma: 'blocco', larghezza_m: 0.38, profondita_m: 0.3, altezza_m: 0.5, z: 0.9, colore: c, materiale: 'metallo' });
      break;
    case 'croce_bandiera': case 't_bandiera': {
      const z0 = 3.0, col = c;
      add({ nome: 'staffa', forma: 'blocco', larghezza_m: 0.05, profondita_m: 0.25, altezza_m: 0.05, z: z0 + 0.3, colore: '#4a4d50', materiale: 'metallo' }, 0, 0.12);
      if (nome === 'croce_bandiera') {
        add({ nome: 'croce verde', forma: 'blocco', larghezza_m: 0.08, profondita_m: 0.2, altezza_m: 0.62, z: z0, colore: col }, 0, 0.55);
        add({ nome: 'croce verde', forma: 'blocco', larghezza_m: 0.08, profondita_m: 0.62, altezza_m: 0.2, z: z0 + 0.21, colore: col }, 0, 0.55);
      } else {
        add({ nome: 'insegna T', forma: 'blocco', larghezza_m: 0.08, profondita_m: 0.55, altezza_m: 0.55, z: z0, colore: col }, 0, 0.5);
        add({ nome: 'T', forma: 'blocco', larghezza_m: 0.1, profondita_m: 0.36, altezza_m: 0.08, z: z0 + 0.38, colore: '#ffffff' }, 0, 0.5);
        add({ nome: 'T', forma: 'blocco', larghezza_m: 0.1, profondita_m: 0.09, altezza_m: 0.36, z: z0 + 0.06, colore: '#ffffff' }, 0, 0.5);
      }
      break;
    }
    case 'lampione':
      add({ nome: 'lampione', forma: 'colonna', diametro_m: 0.14, altezza_m: 5.5, base: false, capitello: false, colore: c, materiale: 'metallo' });
      add({ nome: 'testa del lampione', forma: 'blocco', larghezza_m: 0.3, profondita_m: 0.7, altezza_m: 0.15, z: 5.5, colore: c, materiale: 'metallo' }, 0, -0.3);
      break;
    default: break;
  }
  return out;
}

// pedana di un dehors (piano in legno) con fioriere sul bordo: u0..u1 lungo il muro, d0..d1 in fuori (metri)
export function pedana({ a, u, n, u0, u1, d0, d1, colore = '#8a6a48', layer = 'marciapiede', fioriere = true }) {
  const P = (s, d) => [fr(a[0] + u[0] * s + n[0] * d), fr(a[1] + u[1] * s + n[1] * d)];
  const out = [{ su: 'pianta', nome: 'pedana del dehors', forma: 'prisma', x: 0, y: 0, z: 0, punti: [P(u0, d0), P(u1, d0), P(u1, d1), P(u0, d1)],
    altezza_m: 0.12, colore, materiale: 'legno', layer, oggetto: 'pedana' }];
  if (fioriere) {
    const ang = Math.atan2(u[1], u[0]) * 180 / Math.PI;
    for (let s = u0 + 0.5; s <= u1 - 0.4; s += 1.0) { const [x, y] = P(s, d1 - 0.25); out.push(...oggetto('fioriera', { x, y, z: 0.12, ang, layer })); }
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ il negozio su un muro
// opz: { seme, L (lunghezza del muro m), H (altezza del muro m), hp (altezza del piano terra, 3.2), x0, x1 (frazioni del
//        muro occupate dal negozio), a, u, n (geometria in pianta), marciapiede_m (profondità libera davanti, 2.5),
//        dehors (true/false/undefined = dal caso), insegne_dir (prefisso dei file delle insegne) }
// uscita: { tipo, variante, facciata: {aperture, tende}, insegna: {file, x0, x1, y0, y1}, pezzi: [...], note }
export function compila(tipo, opz = {}) {
  const T = CATALOGO[tipo]; if (!T) throw new Error('tipo di negozio sconosciuto: ' + tipo);
  const r = rng((opz.seme || 'x') + ':' + tipo);
  const L = +opz.L || 10, H = +opz.H || 9, hp = +opz.hp || 3.2;
  const x0 = Math.max(0, +(opz.x0 ?? 0)), x1 = Math.min(1, +(opz.x1 ?? 1)), w = (x1 - x0) * L;
  const a = opz.a || [0, 0], u = opz.u || [1, 0], n = opz.n || [0, -1], prof = +(opz.marciapiede_m ?? 2.5);
  const v = Math.floor(r() * T.palette.length), pal = T.palette[v];
  const ang = Math.atan2(u[1], u[0]) * 180 / Math.PI;
  const note = [];
  // vetrine e porta: la porta (1,1 m) al centro o di lato, vetrine a riempire il resto (gap di 0,35 m tra i vani)
  const gap = 0.35, porta = 1.1, aperture = [];
  const fx = (m) => fr(x0 + m / L);
  const lato = T.porta === 'lato' ? (r() < 0.5 ? 'sx' : 'dx') : 'centro';
  const pm = lato === 'centro' ? w / 2 - porta / 2 : lato === 'sx' ? gap : w - gap - porta;
  aperture.push({ tipo: w < 2.2 ? 'porta' : 'portafinestra', x0: fx(pm), x1: fx(pm + porta), piano: 0 });
  const tratti = lato === 'centro' ? [[gap, pm - gap], [pm + porta + gap, w - gap]] : lato === 'sx' ? [[pm + porta + gap, w - gap]] : [[gap, pm - gap]];
  for (const [s0, s1] of tratti) {
    const lung = s1 - s0; if (lung < 0.9) continue;
    const k = Math.max(1, Math.round(lung / (T.vetrine + gap)));
    const lv = (lung - gap * (k - 1)) / k;
    for (let i = 0; i < k; i++) { const s = s0 + i * (lv + gap); aperture.push({ tipo: 'vetrina', x0: fx(s), x1: fx(s + lv), piano: 0 }); }
  }
  const tende = r() < T.tenda ? aperture.filter((q) => q.tipo === 'vetrina').map((q) => ({ x0: q.x0, x1: q.x1, piano: 0, colore: pal.tenda })) : [];
  // insegna: fascia sopra i vani, larga quasi quanto il negozio, alta 0,6-0,8 m, sotto il primo solaio
  // le immagini delle insegne sono 6,5:1 (disegna_insegne.py): si tiene la proporzione, se il negozio è stretto si abbassa
  let hi = 0.6 + r() * 0.2, li = Math.min(w - 0.4, hi * 6.5 * (0.85 + r() * 0.3));
  hi = Math.min(hi, li / 5.5);
  const zi = Math.min(hp - hi - 0.15, 2.95), si = (w - li) / 2;
  const insegna = { file: `${opz.insegne_dir || 'insegne/'}${tipo}-${v + 1}.png`, x0: fx(si), x1: fx(si + li), y0: fr(zi / H), y1: fr((zi + hi) / H) };
  const pezzi = [{ nome: `insegna ${T.parola.toLowerCase()}`, forma: 'ritaglio', su: { lato: opz.lato ?? 0 }, x0: insegna.x0, x1: insegna.x1, y0: insegna.y0, y1: insegna.y1,
    img: insegna.file, sporge_m: 0.06, layer: 'edificio', negozio: tipo }];
  // accessori fuori: in fila davanti al negozio, lasciando 1,2 m di passaggio verso la strada
  const P = (s, d) => [fr(a[0] + u[0] * s + n[0] * d), fr(a[1] + u[1] * s + n[1] * d)];
  const s0 = x0 * L;
  const fuori = Math.max(0, prof - 1.2);
  let cursore = 0.3;
  const posto = (largo) => { if (cursore + largo > w - 0.2) return null; const c = cursore + largo / 2; cursore += largo + 0.3; return s0 + c; };
  const dehors = opz.dehors ?? (r() < T.dehors);
  for (const acc of T.accessori) {
    if (acc.p != null && r() > acc.p) continue;
    const k = intero(r, acc.n), O = OGGETTI[acc.oggetto];
    for (let i = 0; i < k; i++) {
      if (acc.muro) {                                                      // sul muro, accanto alla porta
        const s = s0 + (lato === 'dx' ? Math.max(0.3, pm - 0.7) : Math.min(w - 0.3, pm + porta + 0.6));
        const [x, y] = P(s, 0); pezzi.push(...oggetto(acc.oggetto, { x, y, ang, layer: 'accessori', variante: i })); continue;
      }
      const d = O.ingombro[1] / 2 + 0.15;
      if (d + O.ingombro[1] / 2 > fuori && acc.oggetto !== 'paletto' && acc.oggetto !== 'cestino') { note.push(`${acc.oggetto}: marciapiede troppo stretto`); continue; }
      const s = posto(O.ingombro[0]); if (s == null) { note.push(`${acc.oggetto}: non ci sta`); break; }
      const dd = acc.oggetto === 'paletto' || acc.oggetto === 'cestino' ? Math.max(0.3, prof - 0.4) : d;
      const [x, y] = P(s, dd);
      const z = dehors && acc.con === 'sedie' ? 0.12 : 0;
      pezzi.push(...oggetto(acc.oggetto, { x, y, z, ang, layer: 'accessori', variante: i }));
      if (acc.con === 'sedie') for (const sd of [-1, 1]) { const [sx, sy] = P(s + sd * 0.6, dd); pezzi.push(...oggetto('sedia', { x: sx, y: sy, z, ang: ang + (sd < 0 ? -90 : 90), layer: 'accessori' })); }
    }
  }
  if (dehors && fuori >= 1.5) pezzi.unshift(...pedana({ a, u, n, u0: s0 + 0.1, u1: s0 + w - 0.1, d0: 0.2, d1: Math.min(fuori, 2.4) }));
  else if (dehors) note.push('dehors: marciapiede troppo stretto');
  return { tipo, variante: v + 1, parola: T.parola, pittogramma: T.pitto, colori: pal, facciata: { aperture, ...(tende.length ? { tende } : {}) }, insegna, pezzi, note };
}

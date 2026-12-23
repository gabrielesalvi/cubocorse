// Disegni del casco in ordine, dal più semplice al più esclusivo: come si sbloccano e che cosa richiamano.
// serve: { contatore: quanti }; contatori in progressi.js. Le regole delle coppe stanno qui sotto.
export const SBLOCCHI = [
  { id: 'tinta', serve: {}, testo: 'Subito', richiama: 'I caschi di una volta, di un colore solo.' },
  { id: 'meta', serve: { finite: 1 }, testo: 'Finisci una gara', richiama: 'Le carrozzerie bicolore divise a metà.' },
  { id: 'banda', serve: { vittorie: 1 }, testo: 'Vinci una gara, a qualsiasi difficoltà', richiama: 'La striscia larga sul cofano delle GT anni Sessanta.' },
  { id: 'calotta', serve: { medaglie: 1 }, testo: 'Vinci una medaglia', richiama: 'I primi caschi aperti, con la cupola di un altro colore.' },
  { id: 'doppia', serve: { coppe: 1 }, testo: 'Vinci una coppa', richiama: 'La doppia striscia delle sportive americane.' },
  { id: 'onda', serve: { medaglie: 4 }, testo: 'Vinci 4 medaglie', richiama: 'Le livree con la curva di colore che sale lungo la fiancata.' },
  { id: 'spicchi', serve: { coppe: 4 }, testo: 'Vinci 4 coppe', richiama: 'I berretti a spicchi dei fantini.' },
  { id: 'scacchi', serve: { coppeOro: 4 }, testo: 'Vinci 4 coppe d\'oro', richiama: 'La bandiera a scacchi: è il casco di chi vince le gare.' },
  { id: 'freccia', serve: { medaglieOro: 6 }, testo: 'Vinci 6 medaglie d\'oro', richiama: 'Le frecce dei cartelli a bordo curva: è il casco di chi va forte sul giro.' },
  { id: 'fulmine', serve: { medaglieOro: 8, coppeOro: 8 }, testo: 'Vinci 8 medaglie d\'oro e 8 coppe d\'oro', richiama: 'La saetta dei fumetti: per chi è forte in tutto.' },
];
/** giri per la coppa: almeno 15 km */
export const giriCoppa = (metri) => Math.ceil(15000 / metri);
/** medaglie del time trial, secondi per bronzo, argento e oro: scelti a mano, non seguono i cambi dell'IA */
export const MEDAGLIE = {
  porto: [59, 57.5, 53], colline: [83.5, 80.5, 78], monza: [109, 104.5, 100.5], spa: [145, 139.5, 133],
  'roncadelle-B': [134.5, 131.5, 125], 'roncadelle-nenni-B': [137, 134, 126], 'roncadelle-marconi-ring-B': [61, 59.5, 55], 'roncadelle-treangol-B': [82, 80, 75],
};

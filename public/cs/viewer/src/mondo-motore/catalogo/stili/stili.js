// Catalogo degli stili di edificio: le «grammatiche» con cui il generatore (viewer/gen.js) veste un volume quando
// non c'è una ricetta fatta a mano. Ogni stile dice misure (piani, campate, finestre), tavolozze e dettagli; il seme
// dell'edificio sceglie dentro le tavolozze, così due case dello stesso stile si somigliano senza essere uguali.
//
// Nessuna dipendenza. Colori come numeri 0xRRGGBB (li legge three.js).
//   nome         etichetta nel viewer
//   piano0/piano altezza del piano terra / degli altri piani (m; 99 = un solo spazio alto, es. capannone, chiesa)
//   campata      passo tra le finestre (m); fin: [larghezza, altezza] della finestra; davanzale: quota dal pavimento
//   muri, persiane, telaio, zoccolo, tetto   tavolozze
//   balconi      probabilità per finestra; balconeTipo: ringhiera | ferro | vetro | legno | pietra
//   cornicione, marcapiano, contorni, vetrine, portoni, irregolare   dettagli accesi/spenti
//
// Chi sceglie lo stile: la pipeline (pipeline/tassella.py, STILI_S) dal tipo DBT/OSM; v.stazione → 'stazione';
// una correzione a mano (passo casa) può forzarlo. Aggiungere uno stile: una voce qui, poi (se la pipeline deve
// riconoscerlo da sola) la regola in tassella.py; VERSIONE +1.

export const VERSIONE = 1;

export const STILI = {
  storico: {
    nome: 'Centro storico', piano0: 3.8, piano: 3.2, campata: 3.3, fin: [0.95, 1.75], davanzale: 0.85,
    muri: [0xe8c38a, 0xd9a066, 0xe4b48c, 0xd88f6b, 0xeadcc0, 0xc9a27a, 0xe9cfa0, 0xdcb98f, 0xe7d3b0],
    persiane: [0x3f5d3a, 0x4c6b45, 0x6b4a2f, 0x5a3b26, 0x6f7a62], telaio: 0xeae6dc,
    zoccolo: 0x9b9184, cornicione: true, marcapiano: true, contorni: true, balconi: 0.12, balconeTipo: 'ferro',
    tetto: 0xb0582f,
  },
  dopoguerra: {
    nome: 'Condominio 1950–90', piano0: 3.2, piano: 2.95, campata: 3.1, fin: [1.25, 1.45], davanzale: 0.9,
    muri: [0xe9e2d0, 0xd8cdb5, 0xcfc6b0, 0xe6d7b8, 0xbfb6a6, 0xd9c9a3, 0xe0d2bd, 0xc8bba2],
    mattoni: 0xa65a3f, telaio: 0xd8d5ce, tapparelle: true, zoccolo: 0x8d8a84, balconi: 0.45, balconeTipo: 'cemento',
    tetto: 0xa35634,
  },
  contemporaneo: {
    nome: 'Residenziale contemporaneo', piano0: 3.3, piano: 3.0, campata: 4.2, fin: [2.0, 2.2], davanzale: 0.25,
    muri: [0xf2f0ea, 0xdedad2, 0x8f8a82, 0xc9c2b5, 0xeeeae2, 0x6e6a66], telaio: 0x3a3a3a,
    zoccolo: 0x77736d, balconi: 0.3, balconeTipo: 'vetro', tetto: 0x8a8580,
  },
  rurale: {
    nome: 'Casa rurale / cascina', piano0: 3.4, piano: 3.0, campata: 3.8, fin: [0.8, 1.05], davanzale: 1.0,
    muri: [0xd8c3a0, 0xc8b08c, 0xb9a589, 0xe0cfb0], persiane: [0x5a3b26, 0x6b4a2f], telaio: 0x6b4a2f,
    zoccolo: 0x8f8372, balconi: 0.05, balconeTipo: 'legno', irregolare: true, tetto: 0xa8552f,
  },
  industriale: {
    nome: 'Industriale', piano0: 99, piano: 99, campata: 6.5, fin: [3.2, 1.0], davanzale: 0,
    muri: [0xb9bcbf, 0x9aa3a8, 0xcfd2cc, 0xa9a59a], telaio: 0x4a5258, zoccolo: 0x6f747a, portoni: true, tetto: 0x8d9296,
  },
  commerciale: {
    nome: 'Commerciale', piano0: 4.2, piano: 3.2, campata: 5.0, fin: [1.6, 1.5], davanzale: 0.9,
    muri: [0xe5e1d8, 0xd2cdc2, 0xb7b2a8], telaio: 0x2f3236, zoccolo: 0x55585c, vetrine: true, tetto: 0x8a8580,
  },
  culto: {
    nome: 'Edificio di culto', piano0: 99, piano: 99, campata: 5.5, fin: [1.2, 3.6], davanzale: 3.0,
    muri: [0xe0cfae, 0xd6c3a0, 0xeadfc8], telaio: 0x5a4a3a, zoccolo: 0xa89c88, cornicione: true, tetto: 0xa65430,
  },
  // the small Italian railway station («fabbricato viaggiatori»): two floors, ochre or Pompeian red, white trims,
  // arched doors all along the ground floor, green shutters, hipped roof; the name painted on the front and the blue boards
  stazione: {
    nome: 'Stazione ferroviaria', piano0: 4.4, piano: 3.5, campata: 3.4, fin: [1.1, 2.0], davanzale: 0.95,
    muri: [0xd9b56e, 0xe2c68c, 0xc4684c, 0xe6d6b4], persiane: [0x3f5d3a, 0x4c6b45, 0x5a3b26], telaio: 0xeae6dc,
    zoccolo: 0x8f8577, cornicione: true, marcapiano: true, contorni: true, balconi: 0, tetto: 0xa8552f,
  },
  servizi: {
    nome: 'Servizi / pubblico', piano0: 3.8, piano: 3.4, campata: 3.6, fin: [1.4, 1.8], davanzale: 0.9,
    muri: [0xe8dcc4, 0xd9cbb0, 0xefe6d5], telaio: 0x6a6660, zoccolo: 0x8d8579, marcapiano: true, contorni: true,
    balconi: 0.03, balconeTipo: 'ferro', tetto: 0xa85a34,
  },
};

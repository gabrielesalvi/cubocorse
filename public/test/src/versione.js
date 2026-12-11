// Versione del gioco (21-11-2026): SemVer MAGGIORE.MINORE.CORREZIONE.
// - correzione (1.0.1): correzioni e grafica;
// - minore (1.1.0): piste, auto, modalità o funzioni nuove, oppure fisica cambiata;
// - maggiore (2.0.0): salti grossi (per esempio i record online).
// La imposta tools/rilascio.py al momento della pubblicazione (con il tag git vX.Y.Z); «-pre» = non ancora pubblicata.
// Le novità per chi gioca sono in CHANGELOG.md (pannello «Novità» del menu); le versioni delle piste in data/versioni-piste.json.
export const VERSIONE = '1.2.0';
// 27-11: commit pubblicato (lo scrive strumenti/importa.py di cubocorse-sito; vuoto = copia locale): esce nella riga «Cali»,
// così da ogni misura si capisce con quale versione è stata fatta (anche se l'app sul telefono era rimasta vecchia)
export const COMMIT = '52d39bc';
// 09-12: nome della copia di prova («test»; lo scrive strumenti/importa.py, vuoto altrove). Nelle copie di prova il pannello
// Novità mostra la sezione «Non ancora pubblicato» come versione in arrivo, come in una «-pre»
export const PROVA = 'test';

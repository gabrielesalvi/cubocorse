// engine/old.js MINIMO (vendora-motore.py): il file del server rimanda a tutto il vecchio visualizzatore; il motore usa solo questi nomi.
export { rng, makeMaterials } from '../gen.js';
export { daOSM, riconosci } from '../catalogo/negozi/negozi.js';
export { inventedName } from '../catalogo/negozi/names.js';
export const FILES = {
  outlinesWorker: new URL('../sagome-worker.js', import.meta.url).href,
  roofsWorker: new URL('../scheletri-worker.js', import.meta.url).href,
  skeleton: new URL('../vendor/straight-skeleton/dist/index.js', import.meta.url).href,
  models: new URL('../models/', import.meta.url).href,
  signs: new URL('../catalogo/negozi/insegne/', import.meta.url).href,
};

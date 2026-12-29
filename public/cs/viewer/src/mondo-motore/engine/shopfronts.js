// The signs of the shops. The trade is the real one; the name is invented (catalogs/negozi/names.js), never the real business's.
import { inventedName } from './old.js';

const categories = {
  optician:'OTTICA', clothes:'MODA', shoes:'CALZATURE', books:'LIBRERIA', jewelry:'GIOIELLI', cosmetics:'BELLEZZA',
  beauty:'ESTETICA', perfumery:'PROFUMERIA', tailor:'SARTORIA', sports:'SPORT', computer:'INFORMATICA', mobile_phone:'TELEFONIA',
  electronics:'ELETTRONICA', gift:'REGALI', toys:'GIOCATTOLI', furniture:'ARREDO', travel_agency:'VIAGGI', photographer:'FOTO',
  laundry:'LAVANDERIA', bicycle:'CICLI', hardware:'FERRAMENTA', stationery:'CARTOLERIA', dry_cleaning:'LAVASECCO', pet:'ANIMALI',
  estate_agent:'IMMOBILIARE', deli:'GASTRONOMIA', butcher:'MACELLERIA', greengrocer:'ORTOFRUTTA', car_repair:'OFFICINA',
};
const types={bar:'BAR',ristorante:'RISTORANTE',farmacia:'FARMACIA',alimentari:'ALIMENTARI',fiorista:'FIORI',tabaccheria:'TABACCHI',
  pizzeria:'PIZZERIA',gelateria:'GELATERIA',panetteria:'FORNO',pasticceria:'PASTICCERIA',parrucchiere:'PARRUCCHIERE',
  edicola:'EDICOLA',supermercato:'MARKET',banca:'BANCA',ufficio_postale:'POSTE'};
export const extraShop = cat=>Object.hasOwn(categories,cat);
/** the name on a sign: the invented one, or the trade alone when the record has no name (or an address, a telephone number) */
export function fictionalName(raw, kind, cat = '') {
  const name = String(raw || '').trim();
  return !name || /@|https?:|\d{6}/i.test(name) ? kind : inventedName(name, cat);
}

export function labelFor(a,palette) {
  const trade=categories[a.cat]||types[a.tipo]||'BOTTEGA';
  const name=fictionalName(a.nome,trade,a.cat||a.tipo).toLocaleUpperCase('it-IT');
  const green=a.tipo==='farmacia',flowers=a.tipo==='fiorista';
  const special=green?['#f5f2df','#14694b']:flowers?['#204d42','#fff4d9']:
      a.cat==='clothes'?['#272732','#fff9ec']:a.cat==='optician'?['#1b4754','#f8f6df']:null;
  return {name,trade,green,bg:special?.[0]||palette.fondo,fg:special?.[1]||palette.testo||'#ffffff'};
}

// Each district uses one lazily built sheet for lettering and shop displays.
// UV margins isolate neighbouring panels in the mip chain.
export function shopPanel(out,E,t0,t1,z0,z1,depth,vid,label,display=false) {
  if(!out.shopPanels || t1-t0<.3 || z1-z0<.12)return false;
  out.shopPanels.push({E,t0,t1,z0,z1,depth,vid,label,display});
  return true;
}

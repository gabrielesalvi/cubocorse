// The invented names of shops, bars, banks, offices: the map keeps the trade word (Farmacia, Bar, Studio dentistico) and
// never the name of the real business. An invented name comes from the real one only as a seed: the same business has the
// same name everywhere, two branches of a chain too, and nobody can read the real one in it (at most the first letter of
// a family name is kept). Pure functions: the pipeline writes the names in the map (pipeline/business_names.py), the
// engine asks here for what a map built before still says. An invented name given again comes back as it is.

const plain = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’`´]/g, "'");
const list = (s) => s.trim().split(/\s+/);

// ---------------------------------------------------------------- the words a name keeps
const TRADE = new Set(list(`
  farmacia farmacie parafarmacia comunale erboristeria bar bistrot bistro caffe caffetteria cafe cafeteria coffee pub birreria enoteca vineria
  paninoteca piadineria rosticceria ristorante ristorantino ristopub trattoria osteria hostaria locanda pizzeria pizza pinseria tavola calda
  braceria hamburgeria kebab gelateria gelato pasticceria cioccolateria panificio panetteria forno forneria bakery cremeria yogurteria sushi
  gastronomia salumeria macelleria polleria pescheria ortofrutta frutta verdura alimentari supermercato supermercati minimarket market
  bottega drogheria emporio bazar mercatone spaccio outlet store shop showroom negozio boutique merceria sartoria tessuti tende biancheria
  abbigliamento moda calzature calzoleria pelletteria valigeria gioielleria oreficeria orologeria bigiotteria ottica profumeria estetica estetico
  estetista solarium parrucchiere parrucchieri barbiere barber barbershop acconciature massaggi benessere tatuaggi tattoo palestra fitness piscina
  ferramenta colorificio vetreria falegnameria serramenti infissi idraulica elettricista elettrodomestici elettronica informatica computer telefonia
  casalinghi arredamenti arredamento arredi mobili cucine materassi tappezzeria cornici antiquariato antichita fiori fioreria fiorista vivaio
  cartoleria cartolibreria libreria fumetteria edicola tabaccheria tabacchi tabacchino giocattoli copisteria tipografia stamperia fotografo
  fotografia foto autofficina officina carrozzeria elettrauto gommista gomme pneumatici autolavaggio autoricambi ricambi autoriparazioni
  autoscuola autonoleggio noleggio autosalone concessionaria autodemolizioni moto cicli biciclette carburanti distributore stazione_di_servizio
  lavanderia lavasecco tintoria stireria pulizie hotel albergo motel ostello hostel residence b&b bed breakfast affittacamere
  agriturismo camping campeggio appartamenti banca banco bancomat assicurazioni assicurazione finanziaria mutui prestiti compro oro
  immobiliare immobiliari agenzia viaggi agenzie studio studi legale notarile notaio commercialista commercialisti dentistico odontoiatrico
  medico medici associato associati tecnico veterinario veterinaria ambulatorio poliambulatorio clinica laboratorio fisioterapia fisioterapico
  ortopedia sanitaria dottor dottoressa dott. dott dr. dr dr.ssa avv. avv avvocato avvocati geom. geometra ing. ingegnere architetto arch. rag. onoranze funebri
  pompe impresa costruzioni edilizia impianti fonderia acciaieria acciai meccanica carpenteria torneria trasporti autotrasporti spedizioni logistica
  magazzino cantina cantine distilleria caseificio salumificio azienda agricola discoteca
  cinema multisala centro commerciale complesso galleria assistenza riparazioni consulenza servizi etnico
  moda animali toelettatura armeria nautica chiosco kiosko kiosk`));
const LINK = new Set(list("di da del dello della dei degli delle dell al allo alla ai agli alle il lo la i gli le e ed & - – | / a in per con d l by the of and"));
const LEGAL = /^(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|s\.?t\.?p\.?|s\.?c\.?s\.?|c\.|f\.?lli|onlus)$/;

// ---------------------------------------------------------------- the words an invented name is made of
const STEMS = list(`Anatr Arzill Annaspon Brontol Bubbol Barbott Balzell Barcoll Briciol Ciondol Ciabatt Cocomer Capriol Ciarl Crosticin Dondol
  Dolcezz Dirindin Elefant Erbett Esageran Frottol Farfall Fanfar Fischiett Formicol Frull Gironzol Ghirigor Girandol Gomitol Gongol
  Impiastr Imbut Inciamp Lampion Lustrin Lucciol Limonat Merend Mugugn Mirtill Marmellat Mezzalun Nuvol Nocciol Ninnol Ombrell Origan
  Orsacchin Pantofol Pentol Pinguin Pisol Polpett Passeggin Quaquar Quisquil Ruzzol Ravanell Rimbalz Ricciol Rotol Sgambett Saltell Strampal
  Spettinat Starnut Scivol Svirgol Sonnellin Tamburell Trottol Tentenn Tartufol Tintinn Tremarell Trambust Uvett Uncinett Vongol Vispol Vellut
  Ventaruol Zampill Zuccherin Zufol Zanzar Zuzzurell`);
const ENDINGS = ['ini', 'oni', 'etti', 'elli', 'acci', 'otti'];
// [singular name, its gender]: with an adjective, a sign
const THINGS = [...list(`Gatto Rospo Tasso Riccio Gufo Merlo Grillo Bradipo Pinguino Fenicottero Polpo Galletto Asinello Elefante Bruco Calabrone
  Struzzo Pavone Ranocchio Cuscino Ombrello Mestolo Bottone Aquilone Cappello Lampione Tamburo Paiolo Mappamondo Secchiello Calzino Baffo Campanello
  Cetriolo Carciofo Birillo Gomitolo Scoiattolo Tacchino Cammello`).map((w) => [w, 0]),
...list(`Volpe Lumaca Civetta Oca Rana Talpa Foca Giraffa Marmotta Cicala Zucca Pentola Teiera Ciabatta Trottola Nuvola Mongolfiera
  Carriola Altalena Lucciola Tartaruga Balena Papera Lanterna Bussola Forchetta Carrucola Melanzana Zanzara Gallina Cozza Fisarmonica Poltrona
  Caffettiera Pantofola Sardina`).map((w) => [w, 1])];
const MANNERS = `Distratto Goloso Felice Storto Assonnato Spettinato Curioso Allegro Testardo Raffreddato Innamorato Sbadato Volante Pigro
  Vanitoso Stralunato Gentile Fischiettante Rotondo Ottimista Misterioso Pensieroso Invisibile Spaesato Contento Sorridente Abbronzato
  Frettoloso Emozionato Coraggioso Solitario Arrotolato Chiacchierone Educato Permaloso`.trim().split(/\s+/)
  .map((m) => [m, m.endsWith('one') ? m.slice(0, -1) + 'a' : m.endsWith('o') ? m.slice(0, -1) + 'a' : m]);
const COIN = list(`Zump Plinf Bub Tric Frul Zig Lill Sbir Ciuf Tamb Quinz Zaff Dond Patap Bizz Cuc Tip Raffl Sgniff Trull Zan Flip Mirc Vispr Gnocc Bing Zirl Pluff`),
  TAILS = list('olò alà itì ondo illa etto oppo anda ufù abù iribì olandia opoli erello umpa istrallo'); // brands that are nobody's
// real family names or brands that the pieces above would make: never given
const NEVER = new Set(['caramelli', 'balzelli', 'capriolini', 'farfalletti', 'rotolini', 'rotolone', 'nocciolini', 'formicolini', 'vellutini', 'trottolini', 'ciabattoni', 'mirtillini', 'pentolini', 'nuvolini', 'zigolo', 'cuccetto', 'tipetto', 'tricotilla', 'trullo', 'trullanda', 'bubetto', 'flipperello', 'flipetto', 'gnoccanda', 'gnocchi', 'zanetto', 'zanetti', 'zanella', 'zanotti', 'bingo', 'dondolo']);
// the big shops drawn one by one in the engine (retail-park.js, campo-grande.js, rest-stop.js): the pipeline gives them to the same places
export const DRAWN = ['Svitola', 'Sgambetta', 'Trapanotti', 'Pignatta', 'Zoccolandia', 'Sofficiotti', 'Birillopoli', 'Patatrac', 'Girotondo', 'Iper Carriola',
  'Matassa', 'Casa Cuscino', 'Moto Birulò', 'Valvola', 'Prato Birillo', 'Panzapiena'];

const surname = (stem, end) => stem + end;
const SURNAMES = STEMS.flatMap((s) => ENDINGS.filter((e) => !s.endsWith(e.slice(0, -1))).map((e) => surname(s, e))).filter((n) => !NEVER.has(plain(n)));
const COINED = COIN.flatMap((a) => TAILS.map((b) => a + b)).filter((n) => !NEVER.has(n.toLowerCase()) && !NEVER.has(plain(n)));
const INVENTED = new Set([...SURNAMES, ...COINED, ...DRAWN].map(plain));
const SIGNS = new Set(THINGS.flatMap(([w, f]) => MANNERS.map((m) => plain(`${w} ${m[f]}`))));

/** «Il Gatto Distratto», «L'Oca Felice»; with a word before it, «del Gatto Distratto» */
function sign([word, f], manner, after) {
  const vowel = /^[aeiou]/i.test(word), hard = /^(s[^aeiou]|z|gn|ps)/i.test(word);
  const article = after ? (vowel ? "dell'" : f ? 'della ' : hard ? 'dello ' : 'del ') : vowel ? "L'" : f ? 'La ' : hard ? 'Lo ' : 'Il ';
  return article + word + ' ' + manner[f];
}

// ---------------------------------------------------------------- which kind of name a trade takes
const TAVERN = new Set(list(`bar cafe pub restaurant ristorante pizzeria nightclub ice_cream gelateria hotel guest_house hostel apartment books toys gift pet pets
  veterinary florist fiorista wine alcohol brewery confectionery second_hand antiques herbalist kindergarten games escape_game events_venue farm bakery`));
const MODERN = new Set(list(`supermarket supermercato clothes electronics mobile_phone fitness_centre beauty hairdresser parrucchiere cosmetics perfumery fuel computer
  tattoo sports company it bank banca shoes department_store variety_store mall charging_station telecommunication telecommunications e-cigarette car_wash laundry houseware
  furniture retail commercial industrial warehouse yes car car_rental fast_food bookmaker video_games energy_supplier money_lender insurance hearing_aids`));
const PEOPLE = new Set(list('dentist doctors lawyer notary accountant tax_advisor architect clinic studio engineering'));   // a family name, always
const TITLE = /\b(dott|dottore?|dottoressa|dr|avv|avvocat\w|geom\w*|ing|arch|rag|notaio|legale|dentistico|medico|odontoiatrico|notarile)\b/;
/** what the map calls a kind of business when its name says only a name */
const WORD = { pharmacy: 'Farmacia', farmacia: 'Farmacia', butcher: 'Macelleria', bakery: 'Forno', panetteria: 'Forno', pastry: 'Pasticceria', pasticceria: 'Pasticceria', optician: 'Ottica', jewelry: 'Gioielleria', tailor: 'Sartoria',
  hardware: 'Ferramenta', florist: 'Fiori', tobacco: 'Tabaccheria', tabaccheria: 'Tabaccheria', newsagent: 'Edicola', edicola: 'Edicola', kiosk: 'Chiosco', car_repair: 'Autofficina', tyres: 'Gomme', dentist: 'Studio dentistico',
  doctors: 'Studio medico', clinic: 'Poliambulatorio', veterinary: 'Veterinario', lawyer: 'Studio legale', notary: 'Studio notarile', accountant: 'Commercialista', tax_advisor: 'Commercialista', insurance: 'Assicurazioni',
  estate_agent: 'Immobiliare', travel_agency: 'Viaggi', bank: 'Banca', banca: 'Banca', shoes: 'Calzature', furniture: 'Arredamenti', books: 'Libreria', stationery: 'Cartoleria', photographer: 'Foto', photo: 'Foto',
  greengrocer: 'Ortofrutta', deli: 'Gastronomia', laundry: 'Lavanderia', dry_cleaning: 'Lavasecco', driving_school: 'Autoscuola', funeral_directors: 'Onoranze funebri', hairdresser: 'Parrucchiere',
  bicycle: 'Cicli', car_parts: 'Ricambi', architect: 'Studio', fuel: 'Carburanti', hotel: 'Hotel' };
/** kinds whose names are a company's and nothing else: said with plain words */
const COMMON = { post_office: 'Ufficio postale', ufficio_postale: 'Ufficio postale', atm: 'Bancomat', parcel_locker: 'Armadietto pacchi', charging_station: 'Ricarica auto elettriche', vending_machine: 'Distributore automatico', money_transfer: 'Money transfer' };

// ---------------------------------------------------------------- whose names are kept
const PLACES = new Set(list(`church chapel cathedral monastery place_of_worship religious religion parish wayside_shrine school kindergarten university college library museum
  townhall government police fire_station courthouse public administrative educational_institution hospital healthcare social_facility social_centre community_centre association ngo
  foundation union political_party fiscal_assistance arts_centre theatre artwork attraction information viewpoint observatory train_station bus_station ferry_terminal bicycle_rental
  bicycle_parking parking parking_entrance ticket drinking_water fountain marketplace palace tower ruins bridge castle fort house apartments residential semidetached_house bungalow
  cabin service storage_tank roof sports_centre stadium pitch park garden nature_reserve outdoor guide mortuary animal_shelter childcare language_school music_school waste_disposal construction`));
const OF_PLACE = /\b(chies\w*|cappell\w+|orator\w+|parrocchia\w*|santuario|scuol\w+|asilo|universit\w+|palazz\w+|villa|villaggio|cascina|cascine|casin\w+|casell\w+|castello|forte|fortezza|torre|torri|torretta|batteria|monte|cima|colle|colli|cocca|dosso|dos|bus|passo|sella|sasso|punta|grotta|antro|pozzo|buco|baratro|vaso|lago|fiume|fienile|baita|bivacco|rifugio|malga|mulino|lavatoio|municipi\w*|comune|provincia|regione|biblioteca|muse\w+|teatro|auditorium|monastero|convento|caserma|corpo di guardia|carabinieri|polizia|questura|tribunale|prefettura|procura|stazione ferroviaria|parco|giardin\w+|piazz\w+|centro (sociale|civico|storico|universitario|vaccinale|natatorio)|sala (civica|di lettura)|circolo|associazione|gruppo (alpini|scout|cinofilo|di protezione|protezione)|protezione civile|croce|caritas|congregazione|suore|condominio|residenza|uffici|ufficio|inps|asl|a\.s\.l|ats|obitorio|spedali|ospedale|poliambulatori territoriali|rsa|tomba|lunetta|capitolium|quadriportico|autosilo|ingresso|porta|ponte|deposito polveri|portineria|bocciodromo|palestra comunale|palazzetto|reception|info|cooperativa|casa missionari|casa delle associazioni|monte di pieta|loggia|broletto|\w*soccorso|pubblica assistenza|fondazione|movimento|istituto|sindacat\w+|cisl|c\.i\.s\.l|cgil|acli|centro (di|bresciano down|buddista|ortopedico|per le nuove)|casa di cura|nucleo operativo|alloggio|centrale ponte|archivio|assemblea|congregazione|direzione|libera accademia|masjeed|punto prelievi|protezione|onlus|odv|a\.?s\.?d\.?|delegazione|infrastrutture|entrate|cuca|gola|diaclasi|le grappe|tampel|la tampa|pos de|dos|cocca|passo|punta|grande miglio|piccolo miglio|tronco ovest|welcome point|rugby|basket|federcaccia|club alpino|corri\w+)(?![\w])/;
const OF_BUSINESS = /\b(s\.?r\.?l\.?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|store|shop|boutique|atelier|compro oro|service|officin\w+|meccanic\w+|lattoneria|rettifiche|serramenti|impianti|imballaggi|noleggi|autodemolizioni|gestioni|agenzia|mutui|nutrizionista|osteopata|psicologia|logopedia|fisioterapic\w+|barber|b&b|edicola|distilleria|azienda agricola|agricola|onoranze|studio|lavanderia|cartolibreria|caffe|bar|ristorante|pizzeria|hotel|albergo|trattoria|banca|enoteca|sofa|store|comunicazione|disinfestazioni|promedica|openjobmetis|palestre|magazzino|magszzino|tipolitografia|stampe|serigrafia|cinema|supermercat\w+|centro commerciale|farmacia|parrucchier\w+|carrozzeria|autoriparazioni|autolavaggio|arredamenti|gastronomia)\b/;

/** is this the name of a business? cat: its kind as OpenStreetMap says it; a place without a kind is one only when its name says so */
export function isBusiness(cat, name) {
  const c = String(cat || ''), n = plain(name);
  if (PLACES.has(c)) return /^(house|apartments|public|roof|service|construction)$/.test(c) && OF_BUSINESS.test(n) && !OF_PLACE.test(n);
  if (!c || c === 'craft' || c === 'club') return OF_BUSINESS.test(n) && !/^(monte|cima|passo|bus|dos|grotta|chiesa|circolo|centro sociale)\b/.test(n) || !OF_PLACE.test(n);
  if (c === 'yes') return OF_BUSINESS.test(n) || !OF_PLACE.test(n);
  if (/^(retail|commercial|industrial|office|warehouse)$/.test(c)) return OF_BUSINESS.test(n) || !/\b(palazz\w+|torre|municipi\w*|provincia|comune|ufficio scolastico|tribunale|scuol\w+|chies\w+)\b/.test(n);
  return true;
}

const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
const pick = (a, h) => a[h % a.length];

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
/** can the real name be read in the invented one? words of the trade aside: a piece of four letters in common, or half the letters in the same place */
export function near(invented, real) {
  const words = (s) => plain(s).replace(/stazione di servizio/g, '').split(/[^a-z0-9&]+/).filter((w) => w.length > 1 && !TRADE.has(w) && !LINK.has(w));
  for (const a of words(invented)) for (const b of words(real)) {
    if (a === b) return true;
    const n = Math.max(a.length, b.length);
    if (n >= 4 && distance(a, b) < n * 0.5) return true;
    for (let i = 0; i + 4 <= a.length; i++) if (b.includes(a.slice(i, i + 4))) return true;
  }
  return false;
}

/** the words of a name: those of its trade at the start or at the end, and what is its own */
function take(name) {
  const words = String(name).normalize('NFC').replace(/["«»“”()]/g, ' ').replace(/stazione di servizio/gi, 'Stazione_di_servizio').replace(/caffe'/gi, 'Caffè').replace(/\b(dell|all|d|l|un)['’]/gi, "$1' ").trim().split(/\s+/).filter(Boolean);
  const key = (w) => plain(w).replace(/'$/, '').replace(/[,;:]$/, ''), trade = (w) => TRADE.has(key(w)), link = (w) => LINK.has(key(w)) || LEGAL.test(key(w));
  let n = 0, last = 0, count = 0;
  while (n < words.length && count < 3 && (trade(words[n]) || link(words[n]))) { if (trade(words[n])) { last = n + 1; count++; } n++; }
  const lead = words.slice(0, last);
  let end = words.length, first = end; count = 0;
  while (!lead.length && end > last && count < 2 && (trade(words[end - 1]) || link(words[end - 1]))) { end--; if (trade(words[end])) { first = end; count++; } }
  const own = words.slice(last, lead.length ? words.length : first).filter((w) => !trade(w) && !link(w));
  return { lead: lead.map((w) => w.replace(/[,;:]$/, '').replace(/_/g, ' ')).join(' ').replace(/' /g, "'"), tail: words.slice(first).filter((w) => !LEGAL.test(key(w))).join(' ').replace(/' /g, "'"), own };
}

/** a name this module made: given back as it is */
export function isInvented(name) {
  const words = plain(name).replace(/stazione di servizio/g, '').replace(/(dell|l)'/g, '$1 ').split(/\s+/).filter(Boolean);
  const own = words.filter((w) => !LINK.has(w) && !TRADE.has(w));
  return Object.values(COMMON).some((c) => plain(c) === plain(name)) || SIGNS.has(own.slice(-2).join(' ')) && own.length === 2 || own.length === 1 && INVENTED.has(own[0]) ||
    INVENTED.has(words.join(' ')) || INVENTED.has(words.slice(-2).join(' '));
}

/** the name the map gives to a business. cat: its kind, as OpenStreetMap says it (restaurant, clothes…) or as the shop catalogue does (ristorante) */
export function inventedName(real, cat = '') {
  const name = String(real || '').trim();
  if (Object.hasOwn(COMMON, cat)) return COMMON[cat];
  if (!name || isInvented(name)) return name;
  const { lead, tail, own } = take(name);
  if (!own.length) return name;                                             // «Lavanderia self-service»: nobody's name
  const seed = own.map(plain).join(' '), initial = plain(own[own.length - 1])[0];
  for (let turn = 0; ; turn++) {
    const h = hash(`${seed}#${turn}`), k = (h >>> 8) % 100, wear = hash(`${turn}#${seed}`);
    const kind = cat === 'fuel' ? 'coined' : PEOPLE.has(cat) || TITLE.test(plain(lead)) ? 'surname' : tail || turn > 40 ? (k < 55 ? 'surname' : 'coined') : TAVERN.has(cat) ? (k < 72 ? 'sign' : k < 90 ? 'surname' : 'coined') : MODERN.has(cat) ? (k < 62 ? 'coined' : k < 82 ? 'surname' : 'sign') : (k < 68 ? 'surname' : k < 86 ? 'sign' : 'coined');
    let word;
    if (kind === 'sign') word = sign(pick(THINGS, wear), pick(MANNERS, wear >>> 9), !!lead);
    else if (kind === 'coined') word = pick(COINED, wear);
    else { const same = SURNAMES.filter((s) => s[0].toLowerCase() === initial); word = pick(same.length && turn < 12 ? same : SURNAMES, wear); }
    if (near(word, name)) continue;
    const before = lead || (kind === 'surname' && !tail && WORD[cat]) || '';
    return [before && before[0].toUpperCase() + before.slice(1), word, tail].filter(Boolean).join(' ');
  }
}

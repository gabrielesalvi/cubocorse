// Nome e sigla: controlli mentre si scrive, e il modulo «Crea il tuo profilo» che compare nei risultati al primo giro valido.
import { esc, pulisciNome, pulisciNomeScritto, MAX_NOME } from '../record.js';
import { caricaLista, siglaVietata, verificaNome, vietatoSubito } from '../nomi.js';
import { pulisciSigla, proponiSigla, salva, giaChiesto, segnaChiesto } from './profilo.js';
import { CASCO_BASE } from './cascodati.js';

export const campoNome = (v) => `<label>Nome<input name="nome" maxlength="${MAX_NOME}" autocomplete="nickname" spellcheck="false" value="${esc(v)}"></label>`;
export const campoSigla = (v) => `<label>Sigla<input name="sigla" maxlength="3" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(v)}"></label>`;

/** collega i due campi di un form: pulizia, sigla proposta dal nome finché non la si tocca, avviso sotto.
 *  → { valido(): controlla e mostra l'errore; scritto(): i campi vanno già bene?; ferma() } */
export function collegaCampi(form, avviso, { siglaLibera = false } = {}) {
  const { nome, sigla } = form.elements;
  let attesa = 0, giro = 0, toccata = siglaLibera;
  const mostra = (t, tipo = '') => { avviso.textContent = t; avviso.className = `pr-avviso ${tipo}`; };
  // un nome già usato è solo un avviso: due giocatori possono chiamarsi uguale
  const usato = async () => { const g = ++giro, n = pulisciNome(nome.value); if (!n) return; const r = await verificaNome(n); if (g !== giro) return;
    if (r.vietato) mostra('Questo nome non si può usare, scegline un altro.', 'no'); else if (r.usato) mostra(`C'è già un «${n}» in classifica: se vuoi, scegline un altro.`); };
  nome.oninput = () => {
    const v = pulisciNomeScritto(nome.value), tolto = v !== nome.value;
    if (tolto) nome.value = v;
    if (!toccata) sigla.value = proponiSigla(v);
    mostra(tolto ? 'Solo lettere, con uno spazio alla volta.' : ''); giro++; clearTimeout(attesa); attesa = setTimeout(usato, 350);
  };
  sigla.oninput = () => { toccata = true; sigla.value = pulisciSigla(sigla.value); mostra(''); };
  for (const c of [nome, sigla]) c.onkeydown = (e) => { if (e.key !== 'Escape') e.stopPropagation(); };   // le lettere non sono comandi del gioco
  const valido = async () => {
    await caricaLista();
    const n = pulisciNome(nome.value), err = !n ? 'Scrivi un nome.' : vietatoSubito(n) ? 'Questo nome non si può usare, scegline un altro.'
      : sigla.value.length !== 3 ? 'La sigla deve avere 3 lettere.' : siglaVietata(sigla.value) ? 'Questa sigla non si può usare, scegline un\'altra.' : '';
    if (err) { giro++; clearTimeout(attesa); mostra(err, 'no'); (/sigla/.test(err) ? sigla : nome).focus(); }
    return !err;
  };
  const scritto = () => { const n = pulisciNome(nome.value); return !!n && !vietatoSubito(n) && sigla.value.length === 3 && !siglaVietata(sigla.value); };
  caricaLista();
  return { valido, scritto, ferma: () => { giro++; clearTimeout(attesa); } };
}

/** «Crea il tuo profilo» dentro `el`: → il profilo, o null con «Non ora» o lasciando la schermata (el._lascia(): se nome e
 *  sigla sono già scritti e vanno bene si salvano). La prima volta, o con `subito`, il modulo è già aperto; poi c'è un pulsante */
export function chiediProfilo(el, subito = false) {
  return new Promise((resolve) => {
    const fine = (p) => { delete el._lascia; resolve(p); };
    el._lascia = () => fine(null);
    const apri = () => {
      segnaChiesto();
      el.innerHTML = `<form class="pr-crea" autocomplete="off"><h4>Crea il tuo profilo</h4><p>Con nome e sigla entri nella classifica mondiale. Li chiediamo solo adesso; casco e bandiera li scegli dal menu.</p>
        <div class="pr-campi">${campoNome('')}${campoSigla('')}</div><p class="pr-avviso" role="status"></p><div class="pr-tasti"><button type="button" class="pr-no">Non ora</button><button class="go">Salva</button></div></form>`;
      const F = el.querySelector('form'), campi = collegaCampi(F, F.querySelector('.pr-avviso'));
      const tieni = () => { campi.ferma(); fine(salva({ nome: F.elements.nome.value, sigla: F.elements.sigla.value, casco: CASCO_BASE })); };
      el._lascia = () => { if (campi.scritto()) tieni(); else { campi.ferma(); fine(null); } };
      F.onsubmit = async (e) => {
        e.preventDefault();
        if (!(await campi.valido()) || !el._lascia) return;
        tieni();
      };
      F.querySelector('.pr-no').onclick = () => { campi.ferma(); fine(null); };
      // a fine gara si guarda prima la classifica: la pagina non si sposta, e sul telefono la tastiera non si apre da sola
      if (subito || !document.body.classList.contains('tocco')) setTimeout(() => F.elements.nome.focus({ preventScroll: !subito }), 50);
    };
    if (subito || !giaChiesto()) { apri(); return; }
    el.innerHTML = '<div class="pr-invito"><p>Il giro resta su questo dispositivo: per la classifica mondiale serve un nome.</p><button type="button">Crea il tuo profilo</button></div>';
    el.querySelector('button').onclick = apri;
  });
}

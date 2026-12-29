// A building of the generator described as it is drawn now (casa, origine «generatore»), for editing it by hand.
import { generatedVolume } from './gen-building.js';
import { hex, newOut } from './gen-mesh.js';

const m4 = (x) => Math.round(x * 1e4) / 1e4;
/** A building of the generator described as it is drawn now: the description (casa, origine 'generatore') whose
 *  openings are the generator's own, in metres, so that drawn again it is the same building; then one opening can
 *  change and nothing else. Ignores a recipe the building has (it describes the building as the data make it, with
 *  the other hand fields: colour, style, photos). opz: the options of the drawing (seed, densita, balconi, palette,
 *  zref, override). Returns { ricetta, muro, tetto, piani, stile } (colours '#rrggbb') or null. */
export function describeGenerated(v, sk, opz) {
  const ov = { ...(opz.override?.[v.id] || {}) }; delete ov.ricetta;
  const trace = [];
  generatedVolume(v, 0, { ...opz, lod: 2 }, newOut(), sk, ov, null, trace);
  const I = trace.info; if (!I) return null;
  const fac = new Map(), n = { a: 0, b: 0, n: 0 };
  const wall = (ed) => {
    const key = `${ed.ri}:${ed.i}`;
    if (!fac.has(key)) fac.set(key, { lato: ed.i, ...(ed.ri ? { anello: ed.ri } : {}), larghezza_m: m4(ed.E.L), aperture: [], balconi: [], negozi: [] });
    return fac.get(key);
  };
  for (const { ed, rec: r } of trace) {
    const F = wall(ed), L = ed.E.L, x = (u) => m4(Math.max(0, Math.min(1, u / L)));
    if (r.k === 'el') {
      const { larghezza_m, altezza_m, ...parametri } = r.p;
      const a = { id: 'a' + ++n.a, tipo: r.tipo, x0: x(r.u - larghezza_m / 2), x1: x(r.u + larghezza_m / 2), piano: r.piano, elemento: r.tipo, parametri,
        u_m: r.u, z_m: r.za - I.z0, larghezza_m, altezza_m };
      if (r.insegna) a.insegna = { u0_m: r.insegna[0], u1_m: r.insegna[1], z0_m: r.insegna[2] - I.z0, z1_m: r.insegna[3] - I.z0, colore: hex(r.insegna[6]) };
      if (r.tenda) a.tenda = { u0_m: r.tenda[0], u1_m: r.tenda[1], z0_m: r.tenda[2] - I.z0, z1_m: r.tenda[3] - I.z0, colore: hex(r.tenda[6]) };
      F.aperture.push(a);
    } else if (r.k === 'scatola') {
      const vetro = r.inst === 'vetri', u = (r.t0 + r.t1) / 2;
      F.aperture.push({ id: 'a' + ++n.a, tipo: r.tipo, x0: x(r.t0), x1: x(r.t1), piano: 0, elemento: vetro ? 'finestra' : 'portone',
        parametri: vetro ? { nastro: true, colore_vetro: hex(r.col), spessore_m: r.w1 - r.w0 } : { stile: 'lastra', colore: hex(r.col), spessore_m: r.w1 - r.w0 },
        u_m: u, z_m: r.z0 - I.z0, larghezza_m: r.t1 - r.t0, altezza_m: r.z1 - r.z0 });
    } else if (r.k === 'negozio') {
      F.negozi.push({ id: 'n' + ++n.n, tipo: r.a.tipo, nome: r.a.nome || '', x0: x(r.t0), x1: x(r.t1), u0_m: r.t0, u1_m: r.t1, z_m: r.za - I.z0, piano_terra_m: r.hp });
    } else if (r.k === 'balcone') {
      F.balconi.push({ id: 'b' + ++n.b, x0: x(r.t0), x1: x(r.t1), piano: r.piano, u0_m: r.t0, u1_m: r.t1, z_m: r.zf - I.z0, profondita_m: r.dep,
        parapetto: { ringhiere: 'ringhiera', vetroRing: 'vetro', parapetti: 'muretto' }[r.inst], colore: hex(r.ringh), colore_soletta: hex(r.colS) });
    }
  }
  const facciate = [...fac.values()].map((F) => { for (const k of ['aperture', 'balconi', 'negozi']) if (!F[k].length) delete F[k]; return F; });
  const fh = I.piani > 1 ? (v.h - I.G.piano0) / (I.piani - 1) : v.h;
  const casa = { origine: 'generatore', stile: I.stile, piani: I.piani, altezza_m: v.h,
    tetto: I.forma === 'falde' ? { forma: 'padiglione', pendenza: v.pendenza } : { forma: 'piano' },
    ...(I.piani > 1 ? { altezza_piano_m: m4(fh) } : {}), altezza_piano_terra_m: Math.min(I.G.piano0, v.h), facciate };   // one storey: no storey height
  if (I.forma !== 'falde' && I.forma !== 'piano') return null;              // a roof the description cannot say
  return { ricetta: { casa, tipo: 'edificio del generatore' }, muro: hex(I.muro), tetto: hex(I.tetto), piani: I.piani, stile: I.stile };
}

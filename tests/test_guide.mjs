// The guide in EN and ES must have the same steps as PT: same order, same "show me" targets, same species texts.
import { guide } from '../js/guide.js';
let bad = 0;
const shape = (g) => g.phases.map((ph) => ph.steps.map((s) => ({ go: s.go, optional: s.optional, only: !!s.only, n: s.do.length, title: !!s.title, why: !!s.why })));
for (const sp of [null, 'suinos', 'frango', 'lucro', 'poedeiras', 'leite', 'leitelucro', 'corte', 'caes', 'gatos', 'equinos', 'peixes', 'coelhos']) {
  const ref = JSON.stringify(shape(guide('pt', sp)));
  for (const lang of ['en', 'es']) {
    const g = guide(lang, sp), same = JSON.stringify(shape(g)) === ref;
    const empty = g.phases.flatMap((ph) => ph.steps).some((s) => !s.title || !s.why || s.do.some((x) => typeof x !== 'string' || !x));
    if (!same || empty) { bad++; console.log('FAIL', lang, sp ?? 'first screen', same ? 'empty text' : 'different steps'); }
  }
}
const n = (sp) => guide('pt', sp).phases.flatMap((ph) => ph.steps).length;
console.log(bad ? `${bad} failures` : `ok   guide: PT, EN and ES match (${n('suinos')} steps for swine, ${n('frango')} for broilers, ${n(null)} on the first screen)`);
process.exit(bad ? 1 : 0);

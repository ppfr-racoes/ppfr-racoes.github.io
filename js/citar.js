// "Como citar": the references (the site and the author's workbook) follow ABNT NBR 6023:2025. Fills in the access date (today)
// where there is an address, and copies the text, titles in bold.
// The same file is used in PPFR, PPM, PPFM, PPO and ClickDieta.
const L = {
  pt: ['Como citar', 'Copiar citações', 'Citações copiadas.', 'Selecione o texto acima e copie.'],
  en: ['How to cite', 'Copy citations', 'Citations copied.', 'Select the text above and copy it.'],
  es: ['Cómo citar', 'Copiar citas', 'Citas copiadas.', 'Seleccione el texto de arriba y cópielo.'],
};
const MONTHS = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
const $ = (id) => document.getElementById(id), root = document.documentElement;
const box = $('citacao'), refs = [...box.querySelectorAll('p')], button = $('citar'), said = $('citar-ok'), title = $('citar-t');
const words = () => L[root.lang.slice(0, 2)] ?? L.pt;

const d = new Date();
for (const p of refs) if (p.querySelector('a')) p.append(` Acesso em: ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}.`);

const label = () => { button.textContent = words()[1]; said.textContent = ''; if (title) title.textContent = words()[0]; };
label(); button.hidden = false;
new MutationObserver(label).observe(root, { attributeFilter: ['lang'] });

button.addEventListener('click', async () => {
  const text = refs.map((p) => p.textContent.trim()).join('\n\n');
  const html = refs.map((p) => `<p>${p.innerHTML.replace(/<\/?a\b[^>]*>/g, '').trim()}</p>`).join('');
  const blob = (s, type) => new Blob([s], { type });
  try {
    if (window.ClipboardItem) await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob(text, 'text/plain'), 'text/html': blob(html, 'text/html') })]);
    else await navigator.clipboard.writeText(text);
    said.textContent = words()[2];
  } catch { getSelection().selectAllChildren(box); said.textContent = words()[3]; }
});

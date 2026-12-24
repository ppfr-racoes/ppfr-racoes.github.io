# PPFR

Versão web do PPFR (Programa Prático para Formulação de Ração), do Prof. Manoel Garcia Neto (FMVA Araçatuba, Unesp). Formula a ração de custo mínimo para suínos (v2.0, exigências de Rostagno et al., 2017) e para frangos de corte (v3.0, Rostagno et al., 2024 e NRC). Tem também o frango de corte de lucro máximo (`?a=lucro`), da planilha “PPFR_Frango PNL Lucro Máximo 10” do autor. A pessoa escolhe na primeira tela (`?a=suinos`, `?a=frango` ou `?a=lucro`).

- O site é estático: abra `index.html` por um servidor (por exemplo, `python3 -m http.server`).
- `engine/` contém as fórmulas da planilha original (`book.json`), um avaliador de fórmulas do Excel (`xl.js`) e o modelo do Solver (`ppfr.js`); o frango tem as suas em `frango.json` e `frango.js` (a dose de fitase, única parte não linear, é buscada por grade + seção áurea). A cor da pele (aba CorPele) dá os mínimos de carotenoide amarelo e vermelho da fórmula. O lucro máximo (`lucro.js`, `lucro.json`) põe sobre o `frango.json` a camada de lucro da planilha Lucro Máximo: peso, consumo e cortes pelas equações de Guevara (2004), copiadas da planilha, e as exigências proporcionais à energia da ração. O GRG do Solver vira uma busca da energia (grade + seção áurea), com a ração de custo mínimo em cada energia; `tests/test_engine.mjs` confere as equações contra os valores salvos no Excel e que nenhuma energia da grade dá mais lucro. A otimização usa o HiGHS (`vendor/`, licença MIT).
- `js/species.js` reúne o que muda entre as duas planilhas (tabelas, calculadoras, células, nomes).
- `js/mine.js`: ingredientes e nutrientes acrescentados pelo usuário, como o Excel permite: ingredientes nas linhas vazias da biblioteca (suínos 349–748, frango 349–554) e nutrientes nas linhas reservadas (suínos Nutrientes 162–166, mínimo e máximo; frango 87–90 e 103–105, só mínimo, como no Solver). Nada do que existe muda. Ficam no navegador, e vão junto nas fórmulas salvas, no link e em arquivo. Conferido contra o Excel digitando as mesmas linhas: 62 cenários, resultados idênticos.
- `js/guide.js`: o passo a passo “Como usar” (PT, EN e ES), para quem formula pela primeira vez; cada passo diz o que fazer e por quê, e o botão “Mostrar na tela” aponta a parte do site. `tests/test_guide.mjs` confere que as três línguas têm os mesmos passos.
- `js/run.js` faz uma formulação a partir das escolhas do app e as contas da aba Custos (cada número é uma nova formulação).
- Salvar fórmula e copiar link não enviam nada a servidor: as fórmulas ficam no navegador e o link leva os dados no próprio endereço (depois do `#`).
- Os dados são lidos ao vivo das planilhas Google do autor (suínos em `js/sheet.js`, frango em `js/sheet-frango.js`). Se elas não abrirem, o app usa a cópia embutida do Excel. Só as células com números são lidas; as fórmulas são sempre as do Excel. `tests/test_sheet.mjs` e `tests/test_sheet_frango.mjs` conferem que cada valor da planilha é igual ao do Excel.
- Testes contra o Excel: `node tests/test_engine.mjs`, `node tests/test_sheet.mjs` e `node tests/test_sheet_frango.mjs`. O guia: `node tests/test_guide.mjs`.
- Fonte Archivo (Omnibus-Type), licença SIL Open Font License.

Versão web: Victor Ulian.

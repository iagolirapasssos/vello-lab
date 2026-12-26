// Every text of the interface, in English (the default), Portuguese and Spanish.
export const LANGS = { en: "English", pt: "Português", es: "Español" };
const DICT = {
  // shell
  notebook: ["Notebook", "Caderno", "Cuaderno"],
  untitled: ["Untitled notebook", "Caderno sem título", "Cuaderno sin título"],
  run: ["Run", "Rodar", "Ejecutar"],
  runAll: ["Run all", "Rodar tudo", "Ejecutar todo"],
  stop: ["Stop", "Parar", "Detener"],
  code: ["Code", "Código", "Código"],
  addCode: ["Add a code cell", "Adicionar célula de código", "Añadir celda de código"],
  addText: ["Add a text cell", "Adicionar célula de texto", "Añadir celda de texto"],
  analyses: ["Analyses", "Análises", "Análisis"],
  reference: ["Reference", "Referência", "Referencia"],
  files: ["Files", "Arquivos", "Archivos"],
  values: ["Values", "Valores", "Valores"],
  sources: ["Sources", "Fontes", "Fuentes"],
  checks: ["Checks", "Conferências", "Comprobaciones"],
  open: ["Open", "Abrir", "Abrir"],
  export: ["Export", "Exportar", "Exportar"],
  newNotebook: ["New notebook", "Novo caderno", "Nuevo cuaderno"],
  examples: ["Examples", "Exemplos", "Ejemplos"],
  language: ["Language", "Idioma", "Idioma"],
  // cells
  empty: ["This cell is empty.", "Esta célula está vazia.", "Esta celda está vacía."],
  running: ["Running", "Rodando", "Ejecutando"],
  ran: ["{0} ms", "{0} ms", "{0} ms"],
  waiting: ["Waiting", "Esperando", "Esperando"],
  deleteCell: ["Delete this cell", "Apagar esta célula", "Borrar esta celda"],
  moveUp: ["Move up", "Mover para cima", "Mover arriba"],
  moveDown: ["Move down", "Mover para baixo", "Mover abajo"],
  duplicate: ["Duplicate", "Duplicar", "Duplicar"],
  copyCode: ["Copy", "Copiar", "Copiar"],
  copied: ["Copied", "Copiado", "Copiado"],
  alsoIn: ["{0} is defined in cell {1} too", "{0} também é definido na célula {1}", "{0} también se define en la celda {1}"],
  laterCell: ["{0} comes from cell {1}, below this one", "{0} vem da célula {1}, abaixo desta", "{0} viene de la celda {1}, debajo de esta"],
  staleHint: ["Something it uses changed", "Algo que ela usa mudou", "Algo que usa ha cambiado"],
  outOf: ["{0} of {1}", "{0} de {1}", "{0} de {1}"],
  rows: ["{0} rows", "{0} linhas", "{0} filas"],
  showing: ["showing {0}", "mostrando {0}", "mostrando {0}"],
  // panels
  insert: ["Add to the notebook", "Adicionar ao caderno", "Añadir al cuaderno"],
  searchLibs: ["Search the libraries", "Buscar nas bibliotecas", "Buscar en las bibliotecas"],
  searchRecipes: ["Search", "Buscar", "Buscar"],
  nothingFound: ["Nothing found", "Nada encontrado", "Nada encontrado"],
  noFiles: ["Drop a .csv, .tsv, .txt or .fasta file here, or pick one.", "Arraste um arquivo .csv, .tsv, .txt ou .fasta para cá, ou escolha um.", "Arrastra un archivo .csv, .tsv, .txt o .fasta aquí, o elige uno."],
  pickFiles: ["Choose files", "Escolher arquivos", "Elegir archivos"],
  removeFile: ["Remove", "Remover", "Quitar"],
  useFile: ["Read it in a cell", "Ler em uma célula", "Leer en una celda"],
  noValues: ["Run a cell and its names appear here.", "Rode uma célula e os nomes aparecem aqui.", "Ejecuta una celda y los nombres aparecen aquí."],
  fromCell: ["cell {0}", "célula {0}", "celda {0}"],
  citeHint: ["The works behind the methods that this notebook calls.", "Os trabalhos por trás dos métodos que este caderno usa.", "Los trabajos detrás de los métodos que usa este cuaderno."],
  copyBib: ["Copy as BibTeX", "Copiar como BibTeX", "Copiar como BibTeX"],
  noCites: ["No method with a citation has run yet.", "Nenhum método com citação rodou ainda.", "Ningún método con cita se ha ejecutado aún."],
  checksHint: ["The libraries carry about 700 comparisons against SciPy, Biopython, lifelines and chempy. Run them here, in this browser.", "As bibliotecas trazem cerca de 700 comparações com SciPy, Biopython, lifelines e chempy. Rode aqui, neste navegador.", "Las bibliotecas traen unas 700 comparaciones con SciPy, Biopython, lifelines y chempy. Ejecútalas aquí, en este navegador."],
  // dialogs
  cancel: ["Cancel", "Cancelar", "Cancelar"],
  typed: ["Typed here", "Digitado aqui", "Escrito aquí"],
  // export
  exportNotebook: ["VelloScript program (.velo)", "Programa VelloScript (.velo)", "Programa VelloScript (.velo)"],
  exportHtml: ["Page with the results (.html)", "Página com os resultados (.html)", "Página con los resultados (.html)"],
  exportFigure: ["Save this figure (.svg)", "Salvar esta figura (.svg)", "Guardar esta figura (.svg)"],
  exportTable: ["Save this table (.csv)", "Salvar esta tabela (.csv)", "Guardar esta tabla (.csv)"],
  downloadHint: ["Your browser may ask where to save it.", "Seu navegador pode perguntar onde salvar.", "Tu navegador puede preguntar dónde guardarlo."],
  // misc
  keptHere: ["Kept in this browser", "Guardado neste navegador", "Guardado en este navegador"],
  loading: ["Starting VelloScript", "Iniciando a VelloScript", "Iniciando VelloScript"],
  cores: ["{0} cores", "{0} núcleos", "{0} núcleos"],
  version: ["VelloScript {0}", "VelloScript {0}", "VelloScript {0}"],
  researchOnly: ["These tools describe data. They do not diagnose anybody and they do not decide treatment.", "Estas ferramentas descrevem dados. Elas não diagnosticam ninguém e não decidem tratamento.", "Estas herramientas describen datos. No diagnostican a nadie ni deciden tratamientos."],
  seed: ["Seed", "Semente", "Semilla"],
  seedHint: ["The same seed gives the same random numbers.", "A mesma semente dá os mesmos números aleatórios.", "La misma semilla da los mismos números aleatorios."],
  sidebarHide: ["Hide the panel", "Esconder o painel", "Ocultar el panel"],
  tour: ["What this is", "O que é isto", "Qué es esto"],
};
let lang = "en";
export const setLang = (l) => { lang = DICT.run[["en", "pt", "es"].indexOf(l)] ? l : "en"; };
export const getLang = () => lang;
export function t(key, ...args) {
  const row = DICT[key];
  if (!row) return key;
  const i = { en: 0, pt: 1, es: 2 }[lang] || 0;
  return String(row[i] || row[0]).replace(/\{(\d)\}/g, (_, n) => String(args[+n]));
}
/** Picks the right text of a [en, pt, es] triple that comes from the data files. */
export const pick = (triple) => (Array.isArray(triple) ? triple[{ en: 0, pt: 1, es: 2 }[lang] || 0] || triple[0] : triple || "");

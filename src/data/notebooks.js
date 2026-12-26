// Notebooks that come with the Lab. Each is a valid VelloScript program: `velo run study.velo` runs it too.
// The text cells are written in the three languages; the code is the same in all of them.
const md = (en, pt, es) => [en, pt, es];
const text = (parts, lang) => parts[{ en: 0, pt: 1, es: 2 }[lang] || 0] || parts[0];

/** `#%% md` cell. */
const mdCell = (parts, lang) => `#%% md\n#[\n${text(parts, lang)}\n]#\n`;
const codeCell = (src) => `#%% code\n${src.trim()}\n`;
const head = (title, seed) => `#%% notebook ${JSON.stringify({ title, seed })}\n\n`;

const WELCOME = {
  id: "welcome",
  title: md("First steps", "Primeiros passos", "Primeros pasos"),
  about: md("A figure, a fit and a table, to see how a cell works.", "Um gráfico, um ajuste e uma tabela, para ver como uma célula funciona.", "Un gráfico, un ajuste y una tabla, para ver cómo funciona una celda."),
  source: (lang) => head(text(["First steps", "Primeiros passos", "Primeros pasos"], lang), 7) +
    mdCell(md(
      "# VelloScript Lab\n\nEach cell below is a piece of one VelloScript program. **Ctrl+Enter** runs a cell and every cell that uses its names; the button at the top runs all of them.\n\nOpen **Analyses** on the left to have a whole analysis written for you, with its published data already in place.",
      "# VelloScript Lab\n\nCada célula abaixo é um pedaço de um só programa VelloScript. **Ctrl+Enter** roda a célula e todas as que usam os nomes dela; o botão lá em cima roda todas.\n\nAbra **Análises** à esquerda para ter uma análise inteira escrita para você, já com os dados publicados no lugar.",
      "# VelloScript Lab\n\nCada celda es parte de un solo programa VelloScript. **Ctrl+Enter** ejecuta la celda y todas las que usan sus nombres; el botón de arriba las ejecuta todas.\n\nAbre **Análisis** a la izquierda para que te escriba un análisis completo, con sus datos publicados ya puestos."), lang) +
    codeCell(`use "./lab"
use math

# A damped swing: the first cell makes the numbers.
let t = lab.linspace(0.0, 12.0, 240)
let y = t.map(fn(s) = math.exp(-0.25 * s) * math.cos(3.0 * s))
len(t)`) +
    mdCell(md("## The figure\n\n`lab.figure` makes an empty plot; `.line` adds a curve and `.show()` draws it.",
      "## O gráfico\n\n`lab.figure` cria um gráfico vazio; `.line` acrescenta uma curva e `.show()` desenha.",
      "## El gráfico\n\n`lab.figure` crea un gráfico vacío; `.line` añade una curva y `.show()` la dibuja."), lang) +
    codeCell(`let fig = lab.figure("Damped oscillation", "Time (s)", "Position (m)")
fig.line(t, y, "x(t)")
fig.line(t, t.map(fn(s) = math.exp(-0.25 * s)), "envelope")
fig.hline(0.0)
fig.show()`) +
    mdCell(md("## The fit\n\nThe damping is found again from the numbers, with `scipy.curve_fit`.",
      "## O ajuste\n\nO amortecimento é encontrado de volta a partir dos números, com `scipy.curve_fit`.",
      "## El ajuste\n\nEl amortiguamiento se recupera de los números, con `scipy.curve_fit`."), lang) +
    codeCell(`use scipy as sp

fn model(s: float, a: float, k: float, w: float) = a * math.exp(-k * s) * math.cos(w * s)
let fit = sp.curve_fit(model, t, y, [1.0, 0.1, 2.0])
lab.table([
  {name: "amplitude", value: fit.params[0]},
  {name: "damping", value: fit.params[1]},
  {name: "frequency", value: fit.params[2]},
], nil, "What the fit found", 6)`) +
    mdCell(md("Nothing here leaves your browser: VelloScript is compiled and run on this computer, on every core.",
      "Nada daqui sai do seu navegador: a VelloScript é compilada e executada neste computador, em todos os núcleos.",
      "Nada de aquí sale de tu navegador: VelloScript se compila y se ejecuta en este ordenador, en todos los núcleos."), lang),
};

const SURVIVAL = {
  id: "survival",
  title: md("Survival after treatment", "Sobrevida depois do tratamento", "Supervivencia tras el tratamiento"),
  about: md("Freireich 1963: 6-mercaptopurine against placebo, with the log-rank test and a Cox model.",
    "Freireich 1963: 6-mercaptopurina contra placebo, com o teste log-rank e um modelo de Cox.",
    "Freireich 1963: 6-mercaptopurina frente a placebo, con la prueba log-rank y un modelo de Cox."),
  source: (lang) => head(text(["Survival after treatment", "Sobrevida depois do tratamento", "Supervivencia tras el tratamiento"], lang), 1) +
    mdCell(md(
      "# Remission in leukaemia\n\nThe 42 children of Freireich *et al.* (1963), 21 on 6-mercaptopurine and 21 on placebo, paired by remission status. A `+` marks a child still in remission when the study ended.",
      "# Remissão na leucemia\n\nAs 42 crianças de Freireich *et al.* (1963), 21 com 6-mercaptopurina e 21 com placebo, pareadas pelo estado de remissão. Um `+` marca a criança ainda em remissão quando o estudo acabou.",
      "# Remisión en la leucemia\n\nLos 42 niños de Freireich *et al.* (1963), 21 con 6-mercaptopurina y 21 con placebo, emparejados por el estado de remisión. Un `+` marca al niño aún en remisión al terminar el estudio."), lang) +
    codeCell(`use medicine as med
use "./lab"

let drug_time = [6.0, 6.0, 6.0, 7.0, 10.0, 13.0, 16.0, 22.0, 23.0, 6.0, 9.0, 10.0, 11.0, 17.0, 19.0, 20.0, 25.0, 32.0, 32.0, 34.0, 35.0]
let drug_event = [1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
let placebo_time = [1.0, 1.0, 2.0, 2.0, 3.0, 4.0, 4.0, 5.0, 5.0, 8.0, 8.0, 8.0, 8.0, 11.0, 11.0, 12.0, 12.0, 15.0, 17.0, 22.0, 23.0]
let placebo_event = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
len(drug_time) + len(placebo_time)`) +
    codeCell(`let drug = med.kaplan_meier(drug_time, drug_event)
let placebo = med.kaplan_meier(placebo_time, placebo_event)
lab.survival([{name: "6-MP", curve: drug}, {name: "Placebo", curve: placebo}], "Time in remission", "Weeks", "Still in remission")`) +
    mdCell(md("## Is the difference real?\n\nThe log-rank test compares the two curves over the whole follow-up.",
      "## A diferença é real?\n\nO teste log-rank compara as duas curvas ao longo de todo o acompanhamento.",
      "## ¿La diferencia es real?\n\nLa prueba log-rank compara las dos curvas durante todo el seguimiento."), lang) +
    codeCell(`let lr = med.logrank(drug_time, drug_event, placebo_time, placebo_event)
print("chi2 = " + str(lr.statistic))
print("p = " + str(lr.p_value))
lab.table([
  {name: "median, 6-MP (weeks)", value: drug.median},
  {name: "median, placebo (weeks)", value: placebo.median},
  {name: "log-rank chi2", value: lr.statistic},
  {name: "p", value: lr.p_value},
], nil, "Log-rank test", 6)`) +
    mdCell(md("## How large is the effect?\n\nA Cox model turns the same data into a hazard ratio: how much faster relapse comes on placebo.",
      "## Qual é o tamanho do efeito?\n\nUm modelo de Cox transforma os mesmos dados numa razão de risco: quanto mais rápido a recaída chega com placebo.",
      "## ¿Qué tamaño tiene el efecto?\n\nUn modelo de Cox convierte los mismos datos en una razón de riesgo: cuánto antes llega la recaída con placebo."), lang) +
    codeCell(`let times = drug_time + placebo_time
let events = drug_event + placebo_event
let arm = drug_time.map(fn(v) = [0.0]) + placebo_time.map(fn(v) = [1.0])
let cox = med.cox_regression(times, events, arm)
lab.table([
  {name: "coefficient", value: cox.coefficients[0]},
  {name: "standard error", value: cox.standard_errors[0]},
  {name: "hazard ratio", value: cox.hazard_ratios[0]},
  {name: "p", value: cox.p_values[0]},
], nil, "Cox model, placebo against 6-MP", 6)`) +
    mdCell(md("Freireich *et al.* reported medians of 23 and 8 weeks. The log-rank statistic is 16.79 and the hazard ratio about 4.82, matching `coxph` on the same data.",
      "Freireich *et al.* relataram medianas de 23 e 8 semanas. A estatística log-rank é 16,79 e a razão de risco cerca de 4,82, o mesmo que o `coxph` dá para esses dados.",
      "Freireich *et al.* informaron medianas de 23 y 8 semanas. El estadístico log-rank es 16,79 y la razón de riesgo unos 4,82, igual que `coxph` con estos datos."), lang),
};

const ISING = {
  id: "ising",
  title: md("The Ising model on every core", "O modelo de Ising em todos os núcleos", "El modelo de Ising en todos los núcleos"),
  about: md("A Metropolis sweep across temperatures, one temperature per core, against Onsager's exact curve.",
    "Uma varredura de Metropolis por temperaturas, uma por núcleo, contra a curva exata de Onsager.",
    "Un barrido de Metropolis por temperaturas, una por núcleo, frente a la curva exacta de Onsager."),
  source: (lang) => head(text(["The Ising model", "O modelo de Ising", "El modelo de Ising"], lang), 20) +
    mdCell(md(
      "# Magnetisation of a 2D ferromagnet\n\nA square lattice of spins, one Metropolis sweep after another. Below the critical temperature $Tc = 2 / ln(1 + sqrt 2)$ the spins line up; above it they do not.\n\nEach temperature runs on its own core, so the whole sweep takes about as long as one temperature.",
      "# Magnetização de um ferromagneto 2D\n\nUma rede quadrada de spins, uma varredura de Metropolis atrás da outra. Abaixo da temperatura crítica $Tc = 2 / ln(1 + raiz 2)$ os spins se alinham; acima dela, não.\n\nCada temperatura roda no seu próprio núcleo, então a varredura inteira leva quase o tempo de uma temperatura só.",
      "# Magnetización de un ferroimán 2D\n\nUna red cuadrada de espines, un barrido de Metropolis tras otro. Por debajo de la temperatura crítica $Tc = 2 / ln(1 + raíz 2)$ los espines se alinean; por encima, no.\n\nCada temperatura se ejecuta en su propio núcleo, así que todo el barrido tarda casi lo mismo que una sola temperatura."), lang) +
    codeCell(`use math
use parallel
use "./lab"

let size = 24
let sweeps = 1200

# One temperature: a Metropolis sweep, then the mean magnetisation of the second half.
fn magnetisation(temp: float) {
  var spins = []
  var seed = int(temp * 1000.0) + 12345
  var i = 0
  while i < size * size {
    seed = (seed * 1103515245 + 12345) % 2147483648
    spins.push(seed % 2 == 0 ? 1 : -1)
    i += 1
  }
  var total = 0.0
  var counted = 0
  var sweep = 0
  while sweep < sweeps {
    var k = 0
    while k < size * size {
      seed = (seed * 1103515245 + 12345) % 2147483648
      let at = seed % (size * size)
      let x = at % size
      let y = at / size
      let around = spins[((x + 1) % size) + y * size] + spins[((x + size - 1) % size) + y * size]
        + spins[x + ((y + 1) % size) * size] + spins[x + ((y + size - 1) % size) * size]
      let cost = 2 * spins[at] * around
      seed = (seed * 1103515245 + 12345) % 2147483648
      let roll = float(seed) / 2147483648.0
      if cost <= 0 or roll < math.exp(-float(cost) / temp) { spins[at] = -spins[at] }
      k += 1
    }
    if sweep >= sweeps / 2 {
      var sum = 0
      var j = 0
      while j < size * size { sum += spins[j]; j += 1 }
      total += math.abs(float(sum)) / float(size * size)
      counted += 1
    }
    sweep += 1
  }
  return total / float(counted)
}

let temps = [1.6, 1.8, 2.0, 2.1, 2.2, 2.27, 2.35, 2.5, 2.7, 3.0]
"lattice " + str(size) + "x" + str(size) + ", " + str(sweeps) + " sweeps, " + str(len(temps)) + " temperatures"`) +
    codeCell(`let measured = parallel.map(temps, magnetisation)
let tc = 2.0 / math.log(1.0 + math.sqrt(2.0))

# Onsager's exact result below Tc.
fn exact(temp: float) {
  if temp >= tc { return 0.0 }
  let s = math.sinh(2.0 / temp)
  return math.pow(1.0 - 1.0 / math.pow(s, 4.0), 0.125)
}

let fig = lab.figure("Magnetisation of the 2D Ising model", "Temperature (J/kB)", "|M|")
fig.points(temps, measured, "Metropolis")
let fine = lab.linspace(1.5, 3.0, 200)
fig.line(fine, fine.map(exact), "Onsager, exact")
fig.vline(tc, "Tc")
fig.show()`) +
    codeCell(`lab.table(temps.map(fn(temp) = {
  temperature: temp,
  measured: measured[temps.index_of(temp)],
  exact: exact(temp),
}), nil, "Measured against exact", 4)`),
};

const GENES = {
  id: "genes",
  title: md("From gene to protein", "Do gene à proteína", "Del gen a la proteína"),
  about: md("Reading a FASTA file, translating it, and measuring what comes out.",
    "Ler um arquivo FASTA, traduzir e medir o que sai.",
    "Leer un archivo FASTA, traducirlo y medir lo que sale."),
  files: {
    "insulin.fasta": `>INS human insulin, coding sequence (first 110 bases)
ATGGCCCTGTGGATGCGCCTCCTGCCCCTGCTGGCGCTGCTGGCCCTCTGGGGACCTGAC
CCAGCCGCAGCCTTTGTGAACCAACACCTGTGCGGCTCACACCTGGTG
>INS-B insulin B chain
TTTGTGAACCAACACCTGTGCGGCTCACACCTGGTGGAAGCTCTCTACCTAGTGTGCGGG
GAACGAGGCTTCTTCTACACACCCAAGACC
`,
  },
  source: (lang) => head(text(["From gene to protein", "Do gene à proteína", "Del gen a la proteína"], lang), 1) +
    mdCell(md(
      "# Reading a sequence\n\nThe file `insulin.fasta` is in **Files** on the left. `lab.read_fasta` reads it; drop your own `.fasta` there and change the name.",
      "# Ler uma sequência\n\nO arquivo `insulin.fasta` está em **Arquivos**, à esquerda. `lab.read_fasta` lê o arquivo; solte o seu `.fasta` lá e troque o nome.",
      "# Leer una secuencia\n\nEl archivo `insulin.fasta` está en **Archivos**, a la izquierda. `lab.read_fasta` lo lee; suelta tu propio `.fasta` ahí y cambia el nombre."), lang) +
    codeCell(`use biology as bio
use "./lab"

let seqs = await lab.read_fasta("insulin.fasta")
lab.table(seqs.map(fn(s) = {name: s["name"], bases: len(s["sequence"])}), nil, "What the file holds")`) +
    codeCell(`let dna = seqs[0]["sequence"]
let protein = bio.translate(dna)
print(protein)
lab.table([
  {name: "bases", value: len(dna)},
  {name: "GC content (%)", value: bio.gc_content(dna)},
  {name: "melting temperature (C)", value: bio.melting_temperature(dna[0:20])},
  {name: "amino acids", value: len(protein)},
], nil, "The sequence", 3)`) +
    mdCell(md("## What the protein weighs\n\n`protein_properties` gives the molecular weight, the isoelectric point and the instability index, the same numbers ProtParam reports.",
      "## Quanto a proteína pesa\n\n`protein_properties` dá o peso molecular, o ponto isoelétrico e o índice de instabilidade, os mesmos números que o ProtParam mostra.",
      "## Cuánto pesa la proteína\n\n`protein_properties` da el peso molecular, el punto isoeléctrico y el índice de inestabilidad, los mismos números que informa ProtParam."), lang) +
    codeCell(`let clean = protein.replace("*", "")
let props = bio.protein_properties(clean)
lab.show(props, "Properties of the chain")`) +
    mdCell(md("## How alike are the two?\n\nA Needleman-Wunsch alignment of the two reading frames.",
      "## O quanto as duas se parecem?\n\nUm alinhamento de Needleman-Wunsch entre os dois quadros de leitura.",
      "## ¿Cuánto se parecen las dos?\n\nUn alineamiento de Needleman-Wunsch entre los dos marcos de lectura."), lang) +
    codeCell(`let other = bio.translate(seqs[1]["sequence"]).replace("*", "")
let aligned = bio.align_global(clean, other)
lab.alignment(aligned, [seqs[0]["name"], seqs[1]["name"]], "Global alignment")`),
};

const NIST = {
  id: "nist",
  title: md("A certified fit", "Um ajuste certificado", "Un ajuste certificado"),
  about: md("NIST's Misra1a data, fitted here and compared with the certified values digit by digit.",
    "Os dados Misra1a do NIST, ajustados aqui e comparados com os valores certificados dígito a dígito.",
    "Los datos Misra1a del NIST, ajustados aquí y comparados con los valores certificados dígito a dígito."),
  source: (lang) => head(text(["A certified fit", "Um ajuste certificado", "Un ajuste certificado"], lang), 1) +
    mdCell(md(
      "# Does the fit get the right answer?\n\nNIST publishes data sets with certified parameter values, so a fitting routine can be checked rather than trusted. Misra1a is monomolecular adsorption: $y = b1 (1 - exp(-b2 x))$.",
      "# O ajuste acerta?\n\nO NIST publica conjuntos de dados com valores de parâmetros certificados, para que uma rotina de ajuste possa ser conferida em vez de aceita. O Misra1a é adsorção monomolecular: $y = b1 (1 - exp(-b2 x))$.",
      "# ¿El ajuste acierta?\n\nNIST publica conjuntos de datos con valores certificados, para poder comprobar una rutina de ajuste en vez de confiar en ella. Misra1a es adsorción monomolecular: $y = b1 (1 - exp(-b2 x))$."), lang) +
    codeCell(`use scipy as sp
use math
use "./lab"

let x = [77.6, 114.9, 141.1, 190.8, 239.9, 289.0, 332.8, 378.4, 434.8, 477.3, 536.8, 593.1, 689.1, 760.0]
let y = [10.07, 14.73, 17.94, 23.93, 29.61, 35.18, 40.02, 44.82, 50.76, 55.05, 61.01, 66.4, 75.47, 81.78]

fn misra(t: float, b1: float, b2: float) = b1 * (1.0 - math.exp(-b2 * t))
let fit = sp.curve_fit(misra, x, y, [500.0, 0.0001])
fit.params`) +
    codeCell(`let certified = [238.94212918, 0.00055015643181]
lab.table([
  {name: "b1", found: fit.params[0], certified: certified[0]},
  {name: "b2", found: fit.params[1], certified: certified[1]},
], nil, "Against the certified values", 10)`) +
    codeCell(`let fine = lab.linspace(60.0, 790.0, 200)
let fig = lab.figure("Misra1a", "Pressure", "Volume")
fig.points(x, y, "data")
fig.line(fine, fine.map(fn(t) = misra(t, fit.params[0], fit.params[1])), "fit")
fig.show()`) +
    mdCell(md("The certified values are 2.3894212918E+02 and 5.5015643181E-04, with a residual sum of squares of 1.2455138894E-01.",
      "Os valores certificados são 2,3894212918E+02 e 5,5015643181E-04, com soma dos quadrados dos resíduos de 1,2455138894E-01.",
      "Los valores certificados son 2,3894212918E+02 y 5,5015643181E-04, con suma de cuadrados de los residuos de 1,2455138894E-01."), lang),
};

export default [WELCOME, SURVIVAL, ISING, GENES, NIST];

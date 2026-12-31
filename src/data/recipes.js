// The guided analyses. Each one asks for its inputs and writes ordinary VelloScript cells, so the researcher reads,
// changes and cites the code that ran. Texts are [English, Portuguese, Spanish].
//
// in: [name, label, kind, default, options]   kinds: num, int, expr (of x), text, table (CSV), col (of a table),
//     fasta, choice, bool, lines
// code(v, N, U): v the values, N.name a name that is free in the notebook, U.med the alias of a library there
const T = (en, pt, es) => [en, pt, es];
const q = (s) => JSON.stringify(String(s)).replace(/\{/g, "\\{");
const num = (x) => { const s = String(x).trim().replace(",", "."); return s === "" || !Number.isFinite(Number(s)) ? "0.0" : /^[+-]?\d+$/.test(s) ? s + ".0" : s; };
const int = (x) => String(Math.round(Number(x) || 0));
const list = (s, f = num) => "[" + String(s).split(/[\s;]+|,(?!\d)|,(?=\s)/).filter(Boolean).map(f).join(", ") + "]";
export const plainList = (s) => String(s).trim().split(/[\s,;]+/).filter(Boolean);
const nums = (s) => "[" + plainList(s).map(num).join(", ") + "]";
const words = (s) => "[" + String(s).split(/[\n,;]+/).map((w) => w.trim()).filter(Boolean).map(q).join(", ") + "]";
void list;
const MATH = "sin cos tan asin acos atan atan2 sinh cosh tanh exp log log2 log10 pow".split(" ");
/** x^2 + sin(x) as VelloScript: ** for powers and math. for the functions */
export function expr(s, U) {
  return String(s).trim().replace(/\^/g, "**").replace(/\bln\(/g, "log(")
    .replace(/(^|[^.\w])([a-z]\w*)(?=\s*\()/g, (all, a, f) => (MATH.includes(f) ? `${a}${U.math}.${f}` : all)) || "0.0";
}
const block = (s) => '"""\n' + String(s).trim().replace(/\\/g, "\\\\").replace(/\{/g, "\\{").replace(/"""/g, '\\"\\"\\"') + '\n"""';
const table = (v, U) => (v && typeof v === "object" && v.file ? `await ${U.lab}.read_csv(${q(v.file)})` : `${U.lab}.parse_table(${block(v)})`);
const fasta = (v, U) => (v && typeof v === "object" && v.file ? `await ${U.lab}.read_fasta(${q(v.file)})` : `${U.lab}.parse_fasta(${block(v)})`);

const FREIREICH = "week,relapse,group\n" + [["6-MP", "6 6 6 6+ 7 9+ 10 10+ 11+ 13 16 17+ 19+ 20+ 22 23 25+ 32+ 32+ 34+ 35+"], ["Placebo", "1 1 2 2 3 4 4 5 5 8 8 8 8 11 11 12 12 15 17 22 23"]]
  .flatMap(([g, s]) => s.split(" ").map((w) => `${parseInt(w)},${w.endsWith("+") ? 0 : 1},${g}`)).join("\n");
const PEFR = "wright,mini\n" + "494 512 395 430 516 520 434 428 476 500 557 600 413 364 442 380 650 658 433 445 417 432 656 626 267 260 478 477 178 259 423 350 427 451".split(" ").reduce((a, x, i, all) => (i % 2 ? a : [...a, `${x},${all[i + 1]}`]), []).join("\n");
const BCG = `trial,treated_cases,treated_well,control_cases,control_well
Aronson 1948,4,119,11,128
Ferguson & Simes 1949,6,300,29,274
Rosenthal 1960,3,228,11,209
Hart & Sutherland 1977,62,13536,248,12619
Frimodt-Moller 1973,33,5036,47,5761
Stein & Aronson 1953,180,1361,372,1079
Vandiviere 1973,8,2537,10,619
TPT Madras 1980,505,87886,499,87892
Coetzee & Berjak 1968,29,7470,45,7232
Rosenthal 1961,17,1699,65,1600
Comstock 1974,186,50448,141,27197
Comstock & Webster 1969,5,2493,3,2338
Comstock 1976,27,16886,29,17825`;
const ROC = "rating,disease\n" + [[33, 6, 6, 11, 2], [3, 2, 2, 11, 33]].flatMap((r, d) => r.flatMap((n, i) => Array(n).fill(`${i + 1},${d}`))).join("\n");
const MISRA = "x,y\n" + "77.6 10.07 114.9 14.73 141.1 17.94 190.8 23.93 239.9 29.61 289.0 35.18 332.8 40.02 378.4 44.82 434.8 50.76 477.3 55.05 536.8 61.01 593.1 66.40 689.1 75.47 760.0 81.78".split(" ").reduce((a, x, i, all) => (i % 2 ? a : [...a, `${x},${all[i + 1]}`]), []).join("\n");
export const DATA = { FREIREICH, PEFR, BCG, ROC, MISRA };
const example = T("Example data, made up to show the format.", "Dados de exemplo, inventados para mostrar o formato.", "Datos de ejemplo, inventados para mostrar el formato.");

export const FIELDS = [
  ["physics", T("Physics", "Física", "Física"), "orbit"],
  ["math", T("Mathematics", "Matemática", "Matemáticas"), "function"],
  ["biology", T("Biology", "Biologia", "Biología"), "genetics"],
  ["medicine", T("Medicine", "Medicina", "Medicina"), "stethoscope"],
  ["chemistry", T("Chemistry", "Química", "Química"), "science"],
];

export const RECIPES = [
  // ================= Physics =================
  { id: "projectile", f: "physics", icon: "sports_baseball", t: T("Projectile with air drag", "Projétil com resistência do ar", "Proyectil con resistencia del aire"),
    d: T("Solves the equations of motion with quadratic drag and compares the path with the one in vacuum.", "Resolve as equações de movimento com arrasto quadrático e compara a trajetória com a do vácuo.", "Resuelve las ecuaciones de movimiento con arrastre cuadrático y compara la trayectoria con la del vacío."),
    in: [["v0", T("Launch speed (m/s)", "Velocidade de lançamento (m/s)", "Velocidad de lanzamiento (m/s)"), "num", 45], ["angle", T("Angle (degrees)", "Ângulo (graus)", "Ángulo (grados)"), "num", 40], ["mass", T("Mass (kg)", "Massa (kg)", "Masa (kg)"), "num", 0.145], ["diameter", T("Diameter (m)", "Diâmetro (m)", "Diámetro (m)"), "num", 0.074], ["cd", T("Drag coefficient", "Coeficiente de arrasto", "Coeficiente de arrastre"), "num", 0.35], ["rho", T("Air density (kg/m3)", "Densidade do ar (kg/m3)", "Densidad del aire (kg/m3)"), "num", 1.225]],
    uses: ["physics", "scipy", "math", "lab"],
    code: (v, N, U) => `# drag: F = 1/2 rho Cd A v^2, against the velocity
let ${N.vacuum} = ${U.ph}.projectile(${num(v.v0)}, ${num(v.angle)})
let ${N.k} = 0.5 * ${num(v.rho)} * ${num(v.cd)} * pi * ${num(v.diameter)} ** 2 / 4 / ${num(v.mass)}
fn ${N.flight}(t, y) {
  let speed = sqrt(y[2] ** 2 + y[3] ** 2)
  return [y[2], y[3], -${N.k} * speed * y[2], -${U.ph}.g_earth - ${N.k} * speed * y[3]]
}
let ${N.rad} = ${U.math}.radians(${num(v.angle)})
let ${N.times} = ${U.lab}.linspace(0, ${N.vacuum}.flight_time, 400)
let ${N.path} = ${U.sp}.solve_ivp(${N.flight}, [0.0, ${N.vacuum}.flight_time], [0.0, 0.0, ${num(v.v0)} * ${U.math}.cos(${N.rad}), ${num(v.v0)} * ${U.math}.sin(${N.rad})], "RK45", ${N.times}, 1e-9, 1e-9)
let ${N.air} = ${N.path}.y.filter(p => p[1] >= 0)
${U.lab}.figure("", "x (m)", "y (m)")
  .line(${N.times}.map(t => ${num(v.v0)} * ${U.math}.cos(${N.rad}) * t), ${N.times}.map(t => max(0, ${num(v.v0)} * ${U.math}.sin(${N.rad}) * t - 0.5 * ${U.ph}.g_earth * t * t)), "Vacuum", dash: true)
  .line(${N.air}.map(p => p[0]), ${N.air}.map(p => p[1]), "With drag")
  .show()
{range_vacuum: ${N.vacuum}.range, range_with_drag: ${N.air}[-1][0], height_vacuum: ${N.vacuum}.max_height, height_with_drag: max(${N.air}.map(p => p[1]))}` },
  { id: "oscillator", f: "physics", icon: "vibration", t: T("Damped and driven oscillator", "Oscilador amortecido e forçado", "Oscilador amortiguado y forzado"),
    d: T("Position, energy and phase space of x'' + 2zwx' + w2x = F cos(wd t).", "Posição, energia e espaço de fase de x'' + 2zwx' + w2x = F cos(wd t).", "Posición, energía y espacio de fase de x'' + 2zwx' + w2x = F cos(wd t)."),
    in: [["w", T("Natural frequency w (rad/s)", "Frequência natural w (rad/s)", "Frecuencia natural w (rad/s)"), "num", 2], ["z", T("Damping ratio z", "Fator de amortecimento z", "Factor de amortiguamiento z"), "num", 0.05], ["f", T("Force per mass F", "Força por massa F", "Fuerza por masa F"), "num", 0], ["wd", T("Driving frequency (rad/s)", "Frequência da força (rad/s)", "Frecuencia de la fuerza (rad/s)"), "num", 1.9], ["t", T("Time (s)", "Tempo (s)", "Tiempo (s)"), "num", 40]],
    uses: ["physics", "lab"],
    code: (v, N, U) => `let ${N.osc} = ${U.ph}.oscillator(${num(v.w)}, ${num(v.z)}, ${num(v.f)}, ${num(v.wd)}, t_end: ${num(v.t)}, points: 800)
${U.lab}.line(${N.osc}.t, ${N.osc}.x, xlabel: "Time (s)", ylabel: "Position")
${U.lab}.line(${N.osc}.x, ${N.osc}.v, title: "Phase space", xlabel: "Position", ylabel: "Velocity")
{period: ${N.osc}.period, quality_factor: ${N.osc}.quality_factor, energy_start: ${N.osc}.energy[0], energy_end: ${N.osc}.energy[-1]}` },
  { id: "nbody", f: "physics", icon: "orbit", t: T("Orbits of many bodies", "Órbitas de vários corpos", "Órbitas de varios cuerpos"),
    d: T("Newton's gravitation for any set of bodies, with the energy drift as a check of the integration.", "Gravitação de Newton para qualquer conjunto de corpos, com o desvio da energia para conferir a integração.", "Gravitación de Newton para cualquier conjunto de cuerpos, con la deriva de la energía para comprobar la integración."),
    in: [["bodies", T("Bodies: mass (kg), position (m), velocity (m/s)", "Corpos: massa (kg), posição (m), velocidade (m/s)", "Cuerpos: masa (kg), posición (m), velocidad (m/s)"), "table", "name,mass,x,y,vx,vy\nSun,1.98841e30,0,0,0,0\nVenus,4.8673e24,1.07480e11,0,0,35260\nEarth,5.9722e24,1.47095e11,0,0,30290\nMars,6.4169e23,2.06650e11,0,0,26500"], ["days", T("Days", "Dias", "Días"), "num", 687]],
    uses: ["physics", "lab"],
    code: (v, N, U) => `let ${N.rows} = ${table(v.bodies, U)}
let ${N.orbits} = ${U.ph}.nbody(${N.rows}.map(fn(b) = {mass: b["mass"], position: [b["x"], b["y"], 0.0], velocity: [b["vx"], b["vy"], 0.0]}), ${num(v.days)} * 86400, points: 400)
let ${N.map} = ${U.lab}.figure("", "x (m)", "y (m)")
for i, b in ${N.rows} { ${N.map}.line(${N.orbits}.positions.map(p => p[i][0]), ${N.orbits}.positions.map(p => p[i][1]), str(b["name"])) }
${N.map}.spec["equal"] = true
${N.map}.show()
print("Relative change of the total energy: {${N.orbits}.energy_drift:.2e}")` },
  { id: "transfer", f: "physics", icon: "rocket_launch", t: T("Hohmann transfer and propellant", "Transferência de Hohmann e propelente", "Transferencia de Hohmann y propelente"),
    d: T("The two burns between circular orbits of the Earth, the time and the propellant they cost.", "Os dois impulsos entre órbitas circulares da Terra, o tempo e o propelente que custam.", "Los dos impulsos entre órbitas circulares de la Tierra, el tiempo y el propelente que cuestan."),
    in: [["h1", T("First altitude (km)", "Primeira altitude (km)", "Primera altitud (km)"), "num", 400], ["h2", T("Second altitude (km)", "Segunda altitude (km)", "Segunda altitud (km)"), "num", 35786], ["isp", T("Specific impulse (s)", "Impulso específico (s)", "Impulso específico (s)"), "num", 320]],
    uses: ["physics", "math", "lab"],
    code: (v, N, U) => `let ${N.mu} = 3.986004418e14        # G times the mass of the Earth (m3/s2)
let ${N.earth} = 6378137.0          # radius at the equator (m)
let ${N.move} = ${U.ph}.hohmann_transfer(${N.mu}, ${N.earth} + ${num(v.h1)} * 1000, ${N.earth} + ${num(v.h2)} * 1000)
let ${N.ratio} = ${U.math}.exp(${N.move}.total / (${num(v.isp)} * ${U.ph}.g_earth))
{first_burn_m_s: ${N.move}.delta_v1, second_burn_m_s: ${N.move}.delta_v2, total_m_s: ${N.move}.total,
  transfer_hours: ${N.move}.transfer_time / 3600, propellant_share: 1 - 1 / ${N.ratio}}` },
  { id: "schrodinger", f: "physics", icon: "waves", t: T("Schrodinger equation in one dimension", "Equação de Schrodinger em uma dimensão", "Ecuación de Schrodinger en una dimensión"),
    d: T("Energy levels and waves of an electron in any potential V(x), with x in nanometres and V in electronvolts.", "Níveis de energia e ondas de um elétron em qualquer potencial V(x), com x em nanômetros e V em elétron-volts.", "Niveles de energía y ondas de un electrón en cualquier potencial V(x), con x en nanómetros y V en electronvoltios."),
    in: [["v", T("Potential V(x) in eV, x in nm", "Potencial V(x) em eV, x em nm", "Potencial V(x) en eV, x en nm"), "expr", "0.5 * x^2"], ["a", T("From x (nm)", "De x (nm)", "Desde x (nm)"), "num", -4], ["b", T("To x (nm)", "Até x (nm)", "Hasta x (nm)"), "num", 4], ["levels", T("Levels", "Níveis", "Niveles"), "int", 4], ["points", T("Grid points", "Pontos da grade", "Puntos de la malla"), "int", 160]],
    uses: ["physics", "math", "lab"],
    code: (v, N, U) => `fn ${N.potential}(x) = ${expr(v.v, U)}
let ${N.states} = ${U.ph}.schrodinger_1d(fn(m) = ${N.potential}(m * 1e9) * ${U.ph}.eV, ${num(v.a)} * 1e-9, ${num(v.b)} * 1e-9, points: ${int(v.points)}, levels: ${int(v.levels)})
let ${N.xs} = ${N.states}.x.map(m => m * 1e9)
let ${N.gap} = len(${N.states}.levels) > 1 ? ${N.states}.levels[1].energy_ev - ${N.states}.levels[0].energy_ev : 1.0
let ${N.top} = ${N.states}.levels[-1].energy_ev + 1.5 * ${N.gap}
let ${N.waves} = ${U.lab}.figure("", "x (nm)", "Energy (eV)")
${N.waves}.line(${N.xs}, ${N.xs}.map(x => ${N.potential}(x) <= ${N.top} ? ${N.potential}(x) : nil), "V(x)")
for i, s in ${N.states}.levels {
  let tall = max(s.psi.map(p => p.abs()))
  ${N.waves}.line(${N.xs}, s.psi.map(p => s.energy_ev + 0.4 * ${N.gap} * p / tall), "n = {i}")
}
${N.waves}.show()
${U.lab}.table([{level: i, energy_ev: s.energy_ev} for i, s in ${N.states}.levels])` },
  { id: "tunnel", f: "physics", icon: "blur_linear", t: T("Tunnelling through a barrier", "Tunelamento por uma barreira", "Efecto túnel a través de una barrera"),
    d: T("The exact transmission of a square barrier, below and above its top.", "A transmissão exata de uma barreira quadrada, abaixo e acima do topo.", "La transmisión exacta de una barrera cuadrada, por debajo y por encima de su altura."),
    in: [["v", T("Barrier (eV)", "Barreira (eV)", "Barrera (eV)"), "num", 1], ["w", T("Width (nm)", "Largura (nm)", "Ancho (nm)"), "num", 0.8], ["e", T("Energies up to (eV)", "Energias até (eV)", "Energías hasta (eV)"), "num", 4]],
    uses: ["physics", "math", "lab"],
    code: (v, N, U) => `let ${N.barrier} = ${num(v.v)} * ${U.ph}.eV
let ${N.width} = ${num(v.w)} * 1e-9
fn ${N.transmission}(ev) {
  let energy = ev * ${U.ph}.eV
  if energy < ${N.barrier} { return ${U.ph}.tunneling_probability(energy, ${N.barrier}, ${N.width}) }
  # above the barrier part of the wave still comes back
  let k = sqrt(2 * ${U.ph}.m_e * (energy - ${N.barrier})) / ${U.ph}.hbar
  if k == 0 { return 1 / (1 + ${U.ph}.m_e * ${N.barrier} * ${N.width} ** 2 / (2 * ${U.ph}.hbar ** 2)) }
  return 1 / (1 + ${N.barrier} ** 2 * ${U.math}.sin(k * ${N.width}) ** 2 / (4 * energy * (energy - ${N.barrier})))
}
let ${N.evs} = ${U.lab}.linspace(${num(v.e)} / 400, ${num(v.e)}, 400)
${U.lab}.figure("", "Energy (eV)", "Transmission", yrange: [0.0, 1.05])
  .line(${N.evs}, ${N.transmission})
  .vline(${num(v.v)}, "Top of the barrier")
  .show()` },
  { id: "blackbody", f: "physics", icon: "wb_sunny", t: T("Black-body radiation", "Radiação de corpo negro", "Radiación de cuerpo negro"),
    d: T("Planck's spectrum for several temperatures, Wien's peak and the power per square metre.", "Espectro de Planck para várias temperaturas, pico de Wien e potência por metro quadrado.", "Espectro de Planck para varias temperaturas, pico de Wien y potencia por metro cuadrado."),
    in: [["temps", T("Temperatures (K)", "Temperaturas (K)", "Temperaturas (K)"), "text", "4000 5000 5772"], ["max", T("Up to (nm)", "Até (nm)", "Hasta (nm)"), "num", 2500]],
    uses: ["physics", "lab"],
    code: (v, N, U) => `let ${N.kelvin} = ${nums(v.temps)}
let ${N.nm} = ${U.lab}.linspace(${num(v.max)} / 300, ${num(v.max)}, 300)
let ${N.spectrum} = ${U.lab}.figure("", "Wavelength (nm)", "Spectral radiance (W m-2 sr-1 m-1)")
for T in ${N.kelvin} { ${N.spectrum}.line(${N.nm}, ${N.nm}.map(w => ${U.ph}.planck_spectrum(w * 1e-9, T)), "{T} K") }
${N.spectrum}.show()
${U.lab}.table([{kelvin: T, peak_nm: ${U.ph}.wien_peak(T) * 1e9, power_w_m2: ${U.ph}.stefan_boltzmann_power(1.0, T)} for T in ${N.kelvin}])` },
  { id: "ising", f: "physics", icon: "grid_on", tags: ["#ising"], t: T("Ising model on every core", "Modelo de Ising em todos os núcleos", "Modelo de Ising en todos los núcleos"),
    d: T("Monte Carlo (Metropolis) of the two-dimensional Ising model, one temperature per core, against Onsager's exact solution.", "Monte Carlo (Metropolis) do modelo de Ising em duas dimensões, uma temperatura por núcleo, contra a solução exata de Onsager.", "Monte Carlo (Metropolis) del modelo de Ising en dos dimensiones, una temperatura por núcleo, contra la solución exacta de Onsager."),
    in: [["size", T("Lattice side", "Lado da rede", "Lado de la red"), "int", 24], ["sweeps", T("Sweeps", "Varreduras", "Barridos"), "int", 1500], ["a", T("From temperature", "Da temperatura", "Desde la temperatura"), "num", 1.6], ["b", T("To temperature", "Até a temperatura", "Hasta la temperatura"), "num", 3.2], ["n", T("Temperatures", "Temperaturas", "Temperaturas"), "int", 12]],
    uses: ["parallel", "math", "lab"],
    code: (v, N, U) => `# one lattice: starts with every spin up, drops the first third, then measures (units of J and k = 1)
fn ${N.lattice}(job) {
  let [T, size, sweeps] = job
  let n = size * size
  let spins: [int] = [1 for _ in 0..n]
  let accept = [math.exp(-2.0 * d / T) for d in 0..=4]
  var total = 0.0
  var square = 0.0
  var kept = 0
  for sweep in 0..sweeps {
    for _ in 0..n {
      let i = int(floor(rand() * n))
      let x = i % size
      let y = i // size
      let around = spins[(x + 1) % size + y * size] + spins[(x - 1 + size) % size + y * size] + spins[x + (y + 1) % size * size] + spins[x + (y - 1 + size) % size * size]
      let d = spins[i] * around
      if d <= 0 or rand() < accept[d] { spins[i] = -spins[i] }
    }
    if sweep >= sweeps // 3 {
      var m = 0
      for s in spins { m += s }
      total += (m / n).abs()
      square += (m / n) ** 2
      kept += 1
    }
  }
  let mean = total / kept
  return {temperature: T, magnetization: mean, susceptibility: n * (square / kept - mean ** 2) / T}
}
let ${N.temps} = ${U.lab}.linspace(${num(v.a)}, ${num(v.b)}, ${int(v.n)})
let ${N.runs} = await ${U.parallel}.map(${N.lattice}, ${N.temps}.map(T => [T, ${int(v.size)}, ${int(v.sweeps)}]))
let ${N.critical} = 2 / ${U.math}.log(1 + sqrt(2))
fn ${N.onsager}(T) = T < ${N.critical} ? (1 - ${U.math}.sinh(2 / T) ** -4) ** 0.125 : 0.0
let ${N.fine} = ${U.lab}.linspace(${num(v.a)}, ${num(v.b)}, 300)
${U.lab}.figure("", "Temperature (J/k)", "Magnetization per spin")
  .line(${N.fine}, ${N.onsager}, "Onsager, infinite lattice")
  .points(${N.temps}, ${N.runs}.map(r => r["magnetization"]), "Monte Carlo, ${int(v.size)} x ${int(v.size)}")
  .vline(${N.critical}, "Critical temperature")
  .show()
${U.lab}.table(${N.runs}, digits: 4)` },
  { id: "uncertainty", f: "physics", icon: "straighten", t: T("Uncertainty propagation", "Propagação de incertezas", "Propagación de incertidumbres"),
    d: T("The combined standard uncertainty of a formula, and how much each measurement contributes.", "A incerteza padrão combinada de uma fórmula e quanto cada medida contribui.", "La incertidumbre estándar combinada de una fórmula y cuánto aporta cada medida."),
    in: [["m", T("Measurements", "Medidas", "Medidas"), "table", "name,value,uncertainty\nL,1.500,0.002\nT,2.458,0.005"], ["f", T("Formula with those names", "Fórmula com esses nomes", "Fórmula con esos nombres"), "text", "4 * pi^2 * L / T^2"]],
    uses: ["physics", "math", "lab"],
    code: (v, N, U) => { const rows = headerAndRows(v.m); const names = rows.map((r) => r[0]).filter((n) => /^[A-Za-z_]\w*$/.test(n)); return `let ${N.measured} = ${table(v.m, U)}
fn ${N.formula}(values) {
  let [${names.join(", ")}] = values
  return ${expr(v.f, U)}
}
let ${N.result} = ${U.ph}.propagate_uncertainty(${N.formula}, ${U.lab}.column(${N.measured}, "value"), ${U.lab}.column(${N.measured}, "uncertainty"))
print("{${N.result}.value:.6g} +/- {${N.result}.uncertainty:.2g} ({100 * ${N.result}.relative:.2g}%)")
${U.lab}.bars(${N.measured}.map(m => m["name"]), ${N.result}.contributions.map(c => 100 * c ** 2 / ${N.result}.uncertainty ** 2), ylabel: "Share of the variance (%)")`; } },
  { id: "linefit", f: "physics", icon: "show_chart", t: T("Straight line with error bars", "Reta com barras de erro", "Recta con barras de error"),
    d: T("Weighted least squares, with the errors of the slope and intercept and the chi-square of the fit.", "Mínimos quadrados ponderados, com os erros da inclinação e do intercepto e o qui-quadrado do ajuste.", "Mínimos cuadrados ponderados, con los errores de la pendiente y del intercepto y el chi-cuadrado del ajuste."), note: example,
    in: [["data", T("Data", "Dados", "Datos"), "table", "x,y,error\n0.5,1.62,0.05\n1.0,2.58,0.05\n1.5,3.49,0.06\n2.0,4.61,0.08\n2.5,5.44,0.08\n3.0,6.63,0.10"], ["x", T("x column", "Coluna x", "Columna x"), "col", "x"], ["y", T("y column", "Coluna y", "Columna y"), "col", "y"], ["s", T("Error column", "Coluna do erro", "Columna del error"), "col", "error"]],
    uses: ["physics", "lab"],
    code: (v, N, U) => `let ${N.data} = ${table(v.data, U)}
let ${N.x} = ${U.lab}.column(${N.data}, ${q(v.x)})
let ${N.y} = ${U.lab}.column(${N.data}, ${q(v.y)})
let ${N.err} = ${U.lab}.column(${N.data}, ${q(v.s)})
let ${N.fit} = ${U.ph}.weighted_line_fit(${N.x}, ${N.y}, ${N.err})
let ${N.ends} = [min(${N.x}), max(${N.x})]
${U.lab}.figure("", ${q(v.x)}, ${q(v.y)})
  .line(${N.ends}, ${N.ends}.map(x => ${N.fit}.intercept + ${N.fit}.slope * x), "Fit")
  .points(${N.x}, ${N.y}, "Measured", errors: ${N.err})
  .show()
print("slope     = {${N.fit}.slope:.5g} +/- {${N.fit}.slope_error:.2g}")
print("intercept = {${N.fit}.intercept:.5g} +/- {${N.fit}.intercept_error:.2g}")
print("chi2/dof  = {${N.fit}.reduced_chi2:.3g}, p = {${N.fit}.pvalue:.3g}")` },

  // ================= Mathematics =================
  { id: "integral", f: "math", icon: "function", t: T("Definite integral", "Integral definida", "Integral definida"),
    d: T("Adaptive Gauss-Kronrod quadrature with its error estimate. Use inf for an infinite limit.", "Quadratura adaptativa de Gauss-Kronrod com estimativa do erro. Use inf para um limite infinito.", "Cuadratura adaptativa de Gauss-Kronrod con estimación del error. Usa inf para un límite infinito."),
    in: [["f", T("f(x)", "f(x)", "f(x)"), "expr", "exp(-x^2)"], ["a", T("From", "De", "Desde"), "text", "0"], ["b", T("To", "Até", "Hasta"), "text", "2"]],
    uses: ["scipy", "math", "lab"],
    code: (v, N, U) => { const lim = (s) => (/^[+-]?inf/i.test(String(s).trim()) ? (String(s).trim().startsWith("-") ? "-inf" : "inf") : `float(${expr(s, U)})`); return `fn ${N.f}(x) = ${expr(v.f, U)}
let ${N.area} = ${U.sp}.quad(${N.f}, ${lim(v.a)}, ${lim(v.b)})
let ${N.xs} = ${U.lab}.linspace(${/inf/i.test(v.a) ? "-5.0" : lim(v.a)}, ${/inf/i.test(v.b) ? (/inf/i.test(v.a) ? "5.0" : `${lim(v.a)} + 10`) : lim(v.b)}, 300)
${U.lab}.figure("", "x", "f(x)").band(${N.xs}, ${N.xs}.map(x => 0.0), ${N.xs}.map(x => ${N.f}(x))).line(${N.xs}, ${N.f}).show()
{integral: ${N.area}.value, error_estimate: ${N.area}.error, evaluations: ${N.area}.neval}`; } },
  { id: "ode", f: "math", icon: "timeline", t: T("System of differential equations", "Sistema de equações diferenciais", "Sistema de ecuaciones diferenciales"),
    d: T("One equation per line, such as x' = y. RK45 for ordinary problems, BDF for stiff ones.", "Uma equação por linha, como x' = y. RK45 para problemas comuns, BDF para os rígidos.", "Una ecuación por línea, como x' = y. RK45 para problemas comunes, BDF para los rígidos."),
    in: [["eq", T("Equations", "Equações", "Ecuaciones"), "lines", "x' = 10 * (y - x)\ny' = x * (28 - z) - y\nz' = x * y - 8/3 * z"], ["y0", T("Starting values", "Valores iniciais", "Valores iniciales"), "text", "1 1 1"], ["t", T("Final time", "Tempo final", "Tiempo final"), "num", 30], ["method", T("Method", "Método", "Método"), "choice", "RK45", ["RK45", "BDF"]]],
    uses: ["scipy", "math", "lab"],
    code: (v, N, U) => { const eqs = String(v.eq).split("\n").map((l) => /^\s*([A-Za-z_]\w*)\s*'\s*=\s*(.+)$/.exec(l)).filter(Boolean); const names = eqs.map((e) => e[1]); return `fn ${N.system}(t, state) {
  let [${names.join(", ")}] = state
  return [
${eqs.map((e) => `    ${expr(e[2], U)}`).join(",\n")}
  ]
}
let ${N.t} = ${U.lab}.linspace(0.0, ${num(v.t)}, 2000)
let ${N.sol} = ${U.sp}.solve_ivp(${N.system}, [0.0, ${num(v.t)}], ${nums(v.y0)}, ${q(v.method)}, ${N.t}, 1e-8, 1e-10)
assert(${N.sol}.success, ${N.sol}.message)
let ${N.curves} = ${U.lab}.figure("", "t", "")
${names.map((n, i) => `${N.curves}.line(${N.t}, ${N.sol}.series(${i}), ${q(n)})`).join("\n")}
${N.curves}.show()${names.length > 1 ? `\n${U.lab}.line(${N.sol}.series(0), ${N.sol}.series(${names.length > 2 ? names.length - 1 : 1}), title: "Phase space", xlabel: ${q(names[0])}, ylabel: ${q(names[names.length > 2 ? names.length - 1 : 1])})` : ""}
{final: ${N.sol}.last(), evaluations: ${N.sol}.nfev}`; } },
  { id: "curvefit", f: "math", icon: "auto_graph", t: T("Fit a curve to data", "Ajustar uma curva aos dados", "Ajustar una curva a los datos"),
    d: T("Nonlinear least squares (Levenberg-Marquardt) for any formula, with the errors of the parameters and the residuals. The example is the Misra1a set of NIST.", "Mínimos quadrados não lineares (Levenberg-Marquardt) para qualquer fórmula, com os erros dos parâmetros e os resíduos. O exemplo é o conjunto Misra1a do NIST.", "Mínimos cuadrados no lineales (Levenberg-Marquardt) para cualquier fórmula, con los errores de los parámetros y los residuos. El ejemplo es el conjunto Misra1a del NIST."),
    in: [["data", T("Data", "Dados", "Datos"), "table", MISRA], ["x", T("x column", "Coluna x", "Columna x"), "col", "x"], ["y", T("y column", "Coluna y", "Columna y"), "col", "y"], ["model", T("Model f(x)", "Modelo f(x)", "Modelo f(x)"), "expr", "a * (1 - exp(-b * x))"], ["p", T("Parameters and starting values", "Parâmetros e valores iniciais", "Parámetros y valores iniciales"), "text", "a = 250, b = 0.0005"]],
    uses: ["scipy", "math", "lab"],
    code: (v, N, U) => { const ps = [...String(v.p).matchAll(/([A-Za-z_]\w*)\s*=\s*([-+.\deE]+)/g)].map((m) => [m[1], m[2]]); return `let ${N.data} = ${table(v.data, U)}
let ${N.x} = ${U.lab}.column(${N.data}, ${q(v.x)})
let ${N.y} = ${U.lab}.column(${N.data}, ${q(v.y)})
fn ${N.model}(x, ${ps.map((p) => p[0]).join(", ")}) = ${expr(v.model, U)}
let ${N.fit} = ${U.sp}.curve_fit(${N.model}, ${N.x}, ${N.y}, [${ps.map((p) => num(p[1])).join(", ")}])
let ${N.fine} = ${U.lab}.linspace(min(${N.x}), max(${N.x}), 300)
${U.lab}.figure("", ${q(v.x)}, ${q(v.y)})
  .line(${N.fine}, ${N.fine}.map(x => ${N.model}(x, ...${N.fit}.params)), "Fit")
  .points(${N.x}, ${N.y}, "Data")
  .show()
${U.lab}.figure("Residuals", ${q(v.x)}, "").points(${N.x}, [${N.y}[i] - ${N.model}(${N.x}[i], ...${N.fit}.params) for i in 0..len(${N.x})]).hline(0.0).show()
${U.lab}.table([{parameter: name, value: ${N.fit}.params[i], error: ${N.fit}.errors[i]} for i, name in [${ps.map((p) => q(p[0])).join(", ")}]])
print("sum of squares {${N.fit}.chi2:.8g}")`; } },
  { id: "optimum", f: "math", icon: "target", t: T("Roots and minimum of a function", "Raízes e mínimo de uma função", "Raíces y mínimo de una función"),
    d: T("Finds every root that changes sign between two points, and the lowest point.", "Acha todas as raízes com troca de sinal entre dois pontos, e o ponto mais baixo.", "Halla todas las raíces con cambio de signo entre dos puntos, y el punto más bajo."),
    in: [["f", T("f(x)", "f(x)", "f(x)"), "expr", "x^3 - 4 * x + 1"], ["a", T("From", "De", "Desde"), "num", -3], ["b", T("To", "Até", "Hasta"), "num", 3]],
    uses: ["scipy", "math", "lab"],
    code: (v, N, U) => `fn ${N.f}(x) = ${expr(v.f, U)}
let ${N.xs} = ${U.lab}.linspace(${num(v.a)}, ${num(v.b)}, 401)
let ${N.roots} = [${U.sp}.brentq(${N.f}, ${N.xs}[i], ${N.xs}[i + 1]) for i in 0..400 if ${N.f}(${N.xs}[i]) * ${N.f}(${N.xs}[i + 1]) < 0]
let ${N.start} = sorted(${N.xs}, x => ${N.f}(x))[0]
let ${N.low} = ${U.sp}.minimize(fn(p) = p[0] < ${num(v.a)} or p[0] > ${num(v.b)} ? inf : ${N.f}(p[0]), [${N.start}], 1e-9, 1e-12)
${U.lab}.figure("", "x", "f(x)")
  .line(${N.xs}, ${N.f})
  .hline(0.0)
  .points(${N.roots}, ${N.roots}.map(x => 0.0), "Roots")
  .points([${N.low}.x[0]], [${N.low}.fun], "Minimum")
  .show()
{roots: ${N.roots}, minimum_at: ${N.low}.x[0], minimum: ${N.low}.fun}` },
  { id: "matrix", f: "math", icon: "grid_4x4", t: T("Linear system and eigenvalues", "Sistema linear e autovalores", "Sistema lineal y autovalores"),
    d: T("Solves A x = b, with the determinant, the inverse and, for a symmetric matrix, the eigenvalues.", "Resolve A x = b, com o determinante, a inversa e, para matriz simétrica, os autovalores.", "Resuelve A x = b, con el determinante, la inversa y, para una matriz simétrica, los autovalores."),
    in: [["a", T("Matrix A, one row per line", "Matriz A, uma linha por linha", "Matriz A, una fila por línea"), "lines", "4 1 0\n1 3 1\n0 1 2"], ["b", T("Vector b", "Vetor b", "Vector b"), "text", "1 2 3"]],
    uses: ["scipy", "lab"],
    code: (v, N, U) => `let ${N.A} = [
${String(v.a).trim().split("\n").map((l) => "  " + nums(l)).join(",\n")}
]
let ${N.b} = ${nums(v.b)}
let ${N.solution} = ${U.sp}.solve(${N.A}, ${N.b})
let ${N.symmetric} = ${N.A}.every(r => len(r) == len(${N.A})) and [i for i in 0..len(${N.A})].every(i => [j for j in 0..i].every(j => ${N.A}[i][j] == ${N.A}[j][i]))
${U.lab}.show(${U.sp}.inv(${N.A}), "Inverse")
if ${N.symmetric} { ${U.lab}.show(${U.sp}.eigh(${N.A}).values, "Eigenvalues") }
{x: ${N.solution}, determinant: ${U.sp}.det(${N.A})}` },
  { id: "spectrum", f: "math", icon: "graphic_eq", t: T("Frequency spectrum (FFT)", "Espectro de frequências (FFT)", "Espectro de frecuencias (FFT)"),
    d: T("The amplitude of each frequency in a signal sampled at a steady rate.", "A amplitude de cada frequência em um sinal amostrado a uma taxa constante.", "La amplitud de cada frecuencia en una señal muestreada a un ritmo constante."),
    in: [["f", T("Signal, as a function of t (s)", "Sinal, como função de t (s)", "Señal, como función de t (s)"), "text", "sin(2 * pi * 50 * t) + 0.5 * sin(2 * pi * 120 * t)"], ["rate", T("Samples per second", "Amostras por segundo", "Muestras por segundo"), "num", 1000], ["n", T("Samples", "Amostras", "Muestras"), "int", 1000]],
    uses: ["scipy", "math", "lab"],
    code: (v, N, U) => `fn ${N.signal}(t) = ${expr(v.f, U)}
let ${N.time} = [i / ${num(v.rate)} for i in 0..${int(v.n)}]
let ${N.samples} = ${N.time}.map(t => ${N.signal}(t))
let ${N.wave} = ${U.sp}.fft(${N.samples})
let ${N.half} = ${int(v.n)} // 2
let ${N.hz} = [i * ${num(v.rate)} / ${int(v.n)} for i in 0..${N.half}]
let ${N.amplitude} = [(i == 0 ? 1 : 2) * sqrt(${N.wave}.re[i] ** 2 + ${N.wave}.im[i] ** 2) / ${int(v.n)} for i in 0..${N.half}]
${U.lab}.line(${N.time}, ${N.samples}, title: "Signal", xlabel: "Time (s)")
${U.lab}.line(${N.hz}, ${N.amplitude}, title: "Spectrum", xlabel: "Frequency (Hz)", ylabel: "Amplitude")
${U.lab}.table(sorted([{hz: ${N.hz}[i], amplitude: ${N.amplitude}[i]} for i in 0..${N.half}], r => -r["amplitude"])[0:5], title: "Strongest frequencies")` },
  { id: "groups", f: "math", icon: "compare_arrows", t: T("Compare groups", "Comparar grupos", "Comparar grupos"),
    d: T("Two groups: Welch's t and Mann-Whitney. Three or more: ANOVA and Kruskal-Wallis. With means and 95% intervals.", "Dois grupos: t de Welch e Mann-Whitney. Três ou mais: ANOVA e Kruskal-Wallis. Com médias e intervalos de 95%.", "Dos grupos: t de Welch y Mann-Whitney. Tres o más: ANOVA y Kruskal-Wallis. Con medias e intervalos del 95%."), note: example,
    in: [["data", T("Data", "Dados", "Datos"), "table", "group,value\nA,5.1\nA,4.9\nA,5.6\nA,5.0\nA,5.3\nA,4.7\nB,5.9\nB,6.1\nB,5.5\nB,6.4\nB,5.8\nB,6.0"], ["g", T("Group column", "Coluna do grupo", "Columna del grupo"), "col", "group"], ["y", T("Value column", "Coluna do valor", "Columna del valor"), "col", "value"]],
    uses: ["scipy", "lab"],
    code: (v, N, U) => `let ${N.data} = ${table(v.data, U)}.filter(r => r[${q(v.y)}] != nil)
let ${N.names} = list(set(${N.data}.map(r => str(r[${q(v.g)}]))))
let ${N.groups} = ${N.names}.map(g => ${N.data}.filter(r => str(r[${q(v.g)}]) == g).map(r => float(r[${q(v.y)}])))
let ${N.stats} = ${N.groups}.map(g => ${U.lab}.describe(g))
let ${N.half} = ${N.stats}.map(s => ${U.sp}.t(s.n - 1.0).ppf(0.975) * s.sd / sqrt(s.n))
${U.lab}.table([{group: ${N.names}[i], n: s.n, mean: s.mean, sd: s.sd, ci_low: s.mean - ${N.half}[i], ci_high: s.mean + ${N.half}[i]} for i, s in ${N.stats}])
${U.lab}.bars(${N.names}, ${N.stats}.map(s => s.mean), ylabel: ${q(v.y)}, errors: ${N.half})
let ${N.tests} = len(${N.groups}) == 2 ? {"Welch's t-test": ${U.sp}.ttest_ind(${N.groups}[0], ${N.groups}[1], false), "Mann-Whitney U": ${U.sp}.mannwhitneyu(${N.groups}[0], ${N.groups}[1])} : {"One-way ANOVA": ${U.sp}.f_oneway(...${N.groups}), "Kruskal-Wallis": ${U.sp}.kruskal(...${N.groups})}
${U.lab}.table([{test: name, statistic: r.statistic, p: r.pvalue} for name, r in ${N.tests}])` },
  { id: "regression", f: "math", icon: "scatter_plot", t: T("Correlation and regression line", "Correlação e reta de regressão", "Correlación y recta de regresión"),
    d: T("Least-squares line, Pearson and Spearman correlations, and the residuals.", "Reta de mínimos quadrados, correlações de Pearson e de Spearman, e os resíduos.", "Recta de mínimos cuadrados, correlaciones de Pearson y de Spearman, y los residuos."), note: example,
    in: [["data", T("Data", "Dados", "Datos"), "table", "dose,effect\n1,2.1\n2,3.9\n3,6.2\n4,7.8\n5,10.1\n6,11.7\n7,14.3\n8,15.6"], ["x", T("x column", "Coluna x", "Columna x"), "col", "dose"], ["y", T("y column", "Coluna y", "Columna y"), "col", "effect"]],
    uses: ["scipy", "lab"],
    code: (v, N, U) => `let ${N.data} = ${table(v.data, U)}.filter(r => r[${q(v.x)}] != nil and r[${q(v.y)}] != nil)
let ${N.x} = ${U.lab}.column(${N.data}, ${q(v.x)})
let ${N.y} = ${U.lab}.column(${N.data}, ${q(v.y)})
let ${N.line} = ${U.sp}.linregress(${N.x}, ${N.y})
let ${N.ends} = [min(${N.x}), max(${N.x})]
${U.lab}.figure("", ${q(v.x)}, ${q(v.y)})
  .points(${N.x}, ${N.y}, "Data")
  .line(${N.ends}, ${N.ends}.map(x => ${N.line}.intercept + ${N.line}.slope * x), "Least squares")
  .show()
let ${N.crit} = ${U.sp}.t(len(${N.x}) - 2.0).ppf(0.975)
${U.lab}.table([
  {name: "slope", value: ${N.line}.slope, error: ${N.line}.stderr, low: ${N.line}.slope - ${N.crit} * ${N.line}.stderr, high: ${N.line}.slope + ${N.crit} * ${N.line}.stderr},
  {name: "intercept", value: ${N.line}.intercept, error: ${N.line}.intercept_stderr, low: ${N.line}.intercept - ${N.crit} * ${N.line}.intercept_stderr, high: ${N.line}.intercept + ${N.crit} * ${N.line}.intercept_stderr}
])
{pearson_r: ${N.line}.rvalue, p: ${N.line}.pvalue, r_squared: ${N.line}.rvalue ** 2, spearman: ${U.sp}.spearmanr(${N.x}, ${N.y}).statistic}` },
  { id: "contingency", f: "math", icon: "table_chart", t: T("Table of counts", "Tabela de contagens", "Tabla de frecuencias"),
    d: T("Chi-square test of independence, with the expected counts and, for 2 x 2, Fisher's exact test.", "Teste qui-quadrado de independência, com as contagens esperadas e, em 2 x 2, o teste exato de Fisher.", "Prueba chi-cuadrado de independencia, con las frecuencias esperadas y, en 2 x 2, la prueba exacta de Fisher."), note: example,
    in: [["t", T("Counts, one row per line", "Contagens, uma linha por linha", "Frecuencias, una fila por línea"), "lines", "18 7\n9 16"]],
    uses: ["scipy", "lab"],
    code: (v, N, U) => { const rows = String(v.t).trim().split("\n").map((l) => plainList(l)); return `let ${N.counts} = [${rows.map((r) => "[" + r.map(num).join(", ") + "]").join(", ")}]
let ${N.chi} = ${U.sp}.chi2_contingency(${N.counts})
${U.lab}.show(${N.chi}.expected, "Expected counts")
{chi_square: ${N.chi}.statistic, degrees_of_freedom: ${N.chi}.dof, p: ${N.chi}.pvalue${rows.length === 2 && rows[0].length === 2 ? `, fisher_p: ${U.sp}.fisher_exact(${N.counts}).pvalue` : ""}}`; } },
  { id: "distribution", f: "math", icon: "area_chart", t: T("Explore a distribution", "Explorar uma distribuição", "Explorar una distribución"),
    d: T("Density, tail area and critical value of the normal and Student's t distributions, with sliders.", "Densidade, área da cauda e valor crítico das distribuições normal e t de Student, com controles.", "Densidad, área de la cola y valor crítico de las distribuciones normal y t de Student, con controles."),
    in: [], uses: ["scipy", "lab"],
    code: (v, N, U) => `let ${N.kind} = ${U.lab}.choice("Distribution", ["Normal", "Student's t"])
let ${N.df} = ${N.kind} == "Normal" ? nil : ${U.lab}.slider("Degrees of freedom", 1, 60, 5, 1)
let ${N.at} = ${U.lab}.slider("Observed value", -5.0, 5.0, 1.96, 0.01)
let ${N.dist} = ${N.df} == nil ? ${U.sp}.norm() : ${U.sp}.t(${N.df})
let ${N.xs} = ${U.lab}.linspace(-5, 5, 300)
let ${N.tail} = ${N.xs}.filter(x => x >= ${N.at}.abs())
${U.lab}.figure("", "x", "Density")
  .band(${N.tail}, ${N.tail}.map(x => 0.0), ${N.tail}.map(x => ${N.dist}.pdf(x)), "Tail")
  .line(${N.xs}, fn(x) = ${N.dist}.pdf(x))
  .vline(${N.at})
  .show()
{one_tail_p: ${N.dist}.sf(${N.at}.abs()), two_tail_p: 2 * ${N.dist}.sf(${N.at}.abs()), critical_value_95: ${N.dist}.ppf(0.975)}` },

  // ================= Biology =================
  { id: "gene", f: "biology", icon: "genetics", t: T("Read a DNA sequence", "Ler uma sequência de DNA", "Leer una secuencia de ADN"),
    d: T("GC content along the sequence, open reading frames on both strands, and the protein of the longest one.", "Conteúdo GC ao longo da sequência, quadros de leitura abertos nas duas fitas e a proteína do maior deles.", "Contenido GC a lo largo de la secuencia, marcos de lectura abiertos en ambas hebras y la proteína del más largo."), note: T("The example codes for the human insulin precursor (written from its protein with common codons).", "O exemplo codifica o precursor da insulina humana (escrito a partir da proteína, com códons comuns).", "El ejemplo codifica el precursor de la insulina humana (escrito a partir de su proteína, con codones comunes)."),
    in: [["seq", T("Sequence (FASTA or plain)", "Sequência (FASTA ou texto)", "Secuencia (FASTA o texto)"), "fasta", ">INS\n" + backTranslate("MALWMRLLPLLALLALWGPDPAAAFVNQHLCGSHLVEALYLVCGERGFFYTPKTRREAEDLQVGQVELGGGPGAGSLQPLALEGSLQKRGIVEQCCTSICSLYQLENYCN") + "TAG"], ["min", T("Shortest protein (aa)", "Menor proteína (aa)", "Proteína más corta (aa)"), "int", 30], ["win", T("GC window (bases)", "Janela do GC (bases)", "Ventana de GC (bases)"), "int", 30]],
    uses: ["biology", "lab"],
    code: (v, N, U) => `let ${N.record} = (${fasta(v.seq, U)})[0]
let ${N.dna} = ${N.record}["sequence"]
let ${N.win} = ${int(v.win)}
let ${N.starts} = [i for i in 0..=max(0, len(${N.dna}) - ${N.win})]
${U.lab}.figure("", "Position (bases)", "GC (%)")
  .line(${N.starts}.map(i => i + ${N.win} / 2), ${N.starts}.map(i => 100 * ${U.bio}.gc_content(${N.dna}[i:i + ${N.win}])))
  .hline(100 * ${U.bio}.gc_content(${N.dna}), "Mean")
  .show()
let ${N.orfs} = ${U.bio}.find_orfs(${N.dna}, min_aa: ${int(v.min)})
${U.lab}.table(${N.orfs}[0:20].map(fn(o) = {start: o.start + 1, end: o.end, strand: o.strand, aa: len(o.protein), protein: o.protein}), title: "Open reading frames")
{name: ${N.record}["name"], bases: len(${N.dna}), gc: ${U.bio}.gc_content(${N.dna}), frames: len(${N.orfs})}` },
  { id: "protein", f: "biology", icon: "bubble_chart", t: T("Protein properties", "Propriedades de uma proteína", "Propiedades de una proteína"),
    d: T("Mass, isoelectric point, instability, hydropathy, absorbance at 280 nm and the charge at each pH.", "Massa, ponto isoelétrico, instabilidade, hidropatia, absorbância em 280 nm e a carga em cada pH.", "Masa, punto isoeléctrico, inestabilidad, hidropatía, absorbancia a 280 nm y la carga a cada pH."),
    in: [["seq", T("Protein (FASTA or plain)", "Proteína (FASTA ou texto)", "Proteína (FASTA o texto)"), "fasta", ">example of Biopython's ProtParam\nMAEGEITTFTALTEKFNLPPGNYKKPKLLYCSNGGHFLRILPDGTVDGTRDRSDQHIQLQLSAESVGEVYIKSTETGQYLAMDTSGLLYGSQTPSEECLFLERLEENHYNTYTSKKHAEKNWFVGLKKNGSCKRGPRTHYGQKAILFLPLPV"]],
    uses: ["biology", "lab"],
    code: (v, N, U) => `let ${N.protein} = ${U.bio}.ProteinAnalysis((${fasta(v.seq, U)})[0]["sequence"].replace_all("*", ""))
let ${N.count} = ${N.protein}.count_amino_acids()
${U.lab}.bars(keys(${N.count}), values(${N.count}), ylabel: "Residues")
let ${N.phs} = ${U.lab}.linspace(2, 12, 101)
${U.lab}.figure("", "pH", "Net charge").line(${N.phs}, fn(p) = ${N.protein}.charge_at_pH(p)).hline(0.0).vline(${N.protein}.isoelectric_point(), "pI").show()
let ${N.absorb} = ${N.protein}.molar_extinction_coefficient()
{residues: len(${N.protein}.sequence), mass_da: ${N.protein}.molecular_weight(), isoelectric_point: ${N.protein}.isoelectric_point(),
  instability_index: ${N.protein}.instability_index(), gravy: ${N.protein}.gravy(), aromaticity: ${N.protein}.aromaticity(),
  extinction_reduced: ${N.absorb}[0], extinction_with_cystines: ${N.absorb}[1]}` },
  { id: "align", f: "biology", icon: "align_horizontal_left", t: T("Align two sequences", "Alinhar duas sequências", "Alinear dos secuencias"),
    d: T("Needleman-Wunsch (end to end) or Smith-Waterman (best piece), with affine gaps.", "Needleman-Wunsch (de ponta a ponta) ou Smith-Waterman (melhor trecho), com lacunas afins.", "Needleman-Wunsch (de extremo a extremo) o Smith-Waterman (mejor tramo), con huecos afines."),
    in: [["seqs", T("Two sequences (FASTA)", "Duas sequências (FASTA)", "Dos secuencias (FASTA)"), "fasta", ">Human haemoglobin alpha, first 60\nVLSPADKTNVKAAWGKVGAHAGEYGAEALERMFLSFPTTKTYFPHFDLSHGSAQVKGHGK\n>Human haemoglobin beta, first 60\nVHLTPEEKSAVTALWGKVNVDEVGGEALGRLLVVYPWTQRFFESFGDLSTPDAVMGNPKV"], ["local", T("Best piece only (local)", "Só o melhor trecho (local)", "Solo el mejor tramo (local)"), "bool", false], ["kind", T("Scores", "Pontuação", "Puntuación"), "choice", "BLOSUM62", ["BLOSUM62", "match/mismatch"]], ["open", T("Opening a gap", "Abrir lacuna", "Abrir hueco"), "num", -10], ["extend", T("Extending a gap", "Estender lacuna", "Extender hueco"), "num", -0.5]],
    uses: ["biology", "lab"],
    code: (v, N, U) => `let ${N.pair} = ${fasta(v.seqs, U)}
assert(len(${N.pair}) >= 2, "The alignment needs two sequences")
let ${N.aligned} = ${U.bio}.align(${N.pair}[0]["sequence"], ${N.pair}[1]["sequence"], local: ${v.local ? "true" : "false"}, open_: ${num(v.open)}, extend: ${num(v.extend)}${v.kind === "BLOSUM62" ? ', matrix: "BLOSUM62"' : ""})
${U.lab}.alignment(${N.aligned}, [${N.pair}[0]["name"], ${N.pair}[1]["name"]])
{score: ${N.aligned}.score, identity: ${N.aligned}.identity(), length: len(${N.aligned}.a)}` },
  { id: "tree", f: "biology", icon: "account_tree", t: T("Evolutionary tree", "Árvore evolutiva", "Árbol evolutivo"),
    d: T("Distances between aligned sequences and a neighbour-joining or UPGMA tree, with the Newick text.", "Distâncias entre sequências alinhadas e árvore neighbor-joining ou UPGMA, com o texto Newick.", "Distancias entre secuencias alineadas y árbol neighbor-joining o UPGMA, con el texto Newick."), note: example,
    in: [["seqs", T("Aligned sequences (FASTA)", "Sequências alinhadas (FASTA)", "Secuencias alineadas (FASTA)"), "fasta", ">A\nATGCTAGCTAGGATCCGATTACGGATCCAA\n>B\nATGCTAGCTAGGATCCGATTACGGATTCAA\n>C\nATGTTAGCTAGAATCCGATTGCGGATCCAA\n>D\nATGTTAGCCAGAATCCAATTGCGGATCTAA\n>E\nACGTTGGCCAGAATTCAATTGCGAATCTAA"], ["model", T("Distance", "Distância", "Distancia"), "choice", "kimura", ["kimura", "jukes-cantor", "p"]], ["method", T("Method", "Método", "Método"), "choice", "neighbor_joining", ["neighbor_joining", "upgma"]]],
    uses: ["biology", "lab"],
    code: (v, N, U) => `let ${N.taxa} = ${fasta(v.seqs, U)}
let ${N.names} = ${N.taxa}.map(s => s["name"])
let ${N.dist} = ${U.bio}.distance_matrix(${N.names}, ${N.taxa}.map(s => s["sequence"]), ${q(v.model)})
${U.lab}.heatmap(${N.dist}, x: ${N.names}, y: ${N.names}, zlabel: "Substitutions per site")
let ${N.tree} = ${U.bio}.${v.method === "upgma" ? "upgma" : "neighbor_joining"}(${N.names}, ${N.dist})
${U.lab}.tree(${N.tree})
print(${N.tree}.newick())` },
  { id: "primer", f: "biology", icon: "thermostat", t: T("Primer melting temperature", "Temperatura de fusão de primers", "Temperatura de fusión de cebadores"),
    d: T("Nearest-neighbour Tm of each primer in your buffer, with GC content and length.", "Tm por vizinhos mais próximos de cada primer no seu tampão, com conteúdo GC e tamanho.", "Tm por vecinos más cercanos de cada cebador en tu tampón, con contenido GC y longitud."),
    in: [["p", T("Primers, one per line", "Primers, um por linha", "Cebadores, uno por línea"), "lines", "GTAAAACGACGGCCAGT\nCAGGAAACAGCTATGAC\nCGTTCCAAAGATGTGGGCATGAGCTTAC"], ["c", T("Primer concentration (nM)", "Concentração do primer (nM)", "Concentración del cebador (nM)"), "num", 250], ["na", "Na+ (mM)", "num", 50], ["mg", "Mg2+ (mM)", "num", 1.5], ["dntp", "dNTPs (mM)", "num", 0.2]],
    uses: ["biology", "lab"],
    code: (v, N, U) => `let ${N.primers} = ${words(v.p)}
${U.lab}.table(${N.primers}.map(fn(s) = {
  primer: s, bases: len(s), gc_percent: 100 * ${U.bio}.gc_content(s),
  tm_celsius: ${U.bio}.melting_temp(s, dnac1: ${num(v.c)}, dnac2: 0.0, Na: ${num(v.na)}, Mg: ${num(v.mg)}, dNTPs: ${num(v.dntp)}, saltcorr: 7)
}), digits: 1)` },
  { id: "population", f: "biology", icon: "diversity_3", t: T("Population genetics", "Genética de populações", "Genética de poblaciones"),
    d: T("Hardy-Weinberg equilibrium from genotype counts, and nucleotide diversity and Tajima's D from aligned sequences.", "Equilíbrio de Hardy-Weinberg a partir de contagens de genótipos, e diversidade nucleotídica e D de Tajima a partir de sequências alinhadas.", "Equilibrio de Hardy-Weinberg a partir de recuentos de genotipos, y diversidad nucleotídica y D de Tajima a partir de secuencias alineadas."), note: example,
    in: [["c", T("Counts of AA, Aa, aa", "Contagens de AA, Aa, aa", "Recuentos de AA, Aa, aa"), "text", "298 489 213"], ["seqs", T("Aligned sequences (FASTA)", "Sequências alinhadas (FASTA)", "Secuencias alineadas (FASTA)"), "fasta", ">1\nATGCATTAGCATCCGTA\n>2\nATGCATTAGCGTCCGTA\n>3\nATGCATCAGCATCCGTA\n>4\nATGTATTAGCATCCGTA\n>5\nATGCATTAGCATCCGTG"]],
    uses: ["biology", "lab"],
    code: (v, N, U) => `let ${N.genotypes} = ${nums(v.c)}
let ${N.hw} = ${U.bio}.hardy_weinberg(${N.genotypes})
${U.lab}.table([{genotype: ["AA", "Aa", "aa"][i], observed: ${N.genotypes}[i], expected: ${N.hw}.expected[i]} for i in 0..3], title: "Hardy-Weinberg: chi-square {${N.hw}.statistic:.4g}, p {${N.hw}.pvalue:.4g}")
let ${N.sample} = (${fasta(v.seqs, U)}).map(s => s["sequence"])
let ${N.tajima} = ${U.bio}.tajima_d(${N.sample})
{allele_frequency: ${N.hw}.p, inbreeding: ${N.hw}.inbreeding, nucleotide_diversity: ${U.bio}.nucleotide_diversity(${N.sample}),
  segregating_sites: ${N.tajima}.segregating_sites, theta_w: ${N.tajima}.theta_w, tajima_d: ${N.tajima}.D}` },
  { id: "expression", f: "biology", icon: "scatter_plot", t: T("Differential expression", "Expressão diferencial", "Expresión diferencial"),
    d: T("Welch's t-test for each gene, Benjamini-Hochberg q-values and a volcano plot. For counts of sequencing, tools such as DESeq2 or edgeR model the counts better.", "Teste t de Welch para cada gene, valores q de Benjamini-Hochberg e gráfico de vulcão. Para contagens de sequenciamento, ferramentas como DESeq2 e edgeR modelam melhor as contagens.", "Prueba t de Welch para cada gen, valores q de Benjamini-Hochberg y gráfico de volcán. Para recuentos de secuenciación, herramientas como DESeq2 o edgeR modelan mejor los recuentos."), note: example,
    in: [["data", T("Expression: one gene per row", "Expressão: um gene por linha", "Expresión: un gen por fila"), "table", demoExpression()], ["gene", T("Gene column", "Coluna do gene", "Columna del gen"), "col", "gene"], ["a", T("Columns of group A", "Colunas do grupo A", "Columnas del grupo A"), "text", "a1 a2 a3 a4"], ["b", T("Columns of group B", "Colunas do grupo B", "Columnas del grupo B"), "text", "b1 b2 b3 b4"], ["q", T("Largest q", "Maior q", "q máximo"), "num", 0.05], ["fc", T("Smallest log2 change", "Menor mudança em log2", "Cambio mínimo en log2"), "num", 1]],
    uses: ["biology", "lab"],
    code: (v, N, U) => `let ${N.rows} = ${table(v.data, U)}
let ${N.a} = ${words(plainList(v.a).join(","))}
let ${N.b} = ${words(plainList(v.b).join(","))}
let ${N.levels} = {}
for r in ${N.rows} { ${N.levels}[str(r[${q(v.gene)}])] = ${N.a}.concat(${N.b}).map(c => r[c]) }
let ${N.genes} = ${U.bio}.differential_expression(${N.levels}, [i for i in 0..len(${N.a})], [len(${N.a}) + i for i in 0..len(${N.b})])
${U.lab}.volcano(${N.genes}, ${num(v.q)}, ${num(v.fc)})
let ${N.changed} = ${N.genes}.filter(g => g.significant(${num(v.q)}, ${num(v.fc)}))
print("{len(${N.changed})} of {len(${N.genes})} genes changed")
${U.lab}.table(${N.genes}[0:20].map(fn(g) = {gene: g.gene, mean_a: g.mean_a, mean_b: g.mean_b, log2_change: g.log2_fold_change, p: g.pvalue, q: g.qvalue}))` },
  { id: "enrich", f: "biology", icon: "workspaces", t: T("Gene set enrichment", "Enriquecimento de vias", "Enriquecimiento de vías"),
    d: T("Hypergeometric test for each gene set, with q-values.", "Teste hipergeométrico para cada conjunto de genes, com valores q.", "Prueba hipergeométrica para cada conjunto de genes, con valores q."), note: example,
    in: [["hits", T("Genes found", "Genes encontrados", "Genes encontrados"), "lines", "G1, G2, G3, G4, G5, G11"], ["n", T("Genes measured, one per comma, or a number", "Genes medidos, separados por vírgula, ou um número", "Genes medidos, separados por coma, o un número"), "lines", "40"], ["sets", T("Sets: name: genes", "Conjuntos: nome: genes", "Conjuntos: nombre: genes"), "lines", "Repair: G1, G2, G3, G4, G20\nGlycolysis: G5, G30, G31, G32, G33\nTransport: G11, G12, G13, G14, G15, G16"]],
    uses: ["biology", "lab"],
    code: (v, N, U) => { const sets = String(v.sets).split("\n").map((l) => /^\s*(.+?)\s*:\s*(.+)$/.exec(l)).filter(Boolean); return `let ${N.found} = ${words(v.hits)}
let ${N.universe} = ${/^\s*\d+\s*$/.test(v.n) ? `[i for i in 1..=${int(v.n)}].map(i => "G{i}")` : words(v.n)}
let ${N.sets} = {
${sets.map((s) => `  ${q(s[1])}: ${words(s[2])}`).join(",\n")}
}
${U.lab}.table(${U.bio}.enrichment_many(${N.found}, ${N.universe}, ${N.sets}).map(fn(r) = {
  set: r["name"], overlap: "{r["overlap"]} of {r["set_size"]}", expected: r["expected"], fold: r["fold_enrichment"], p: r["pvalue"], q: r["qvalue"], genes: join(r["genes"], " ")
}))`; } },
  { id: "network", f: "biology", icon: "hub", t: T("Interaction network", "Rede de interações", "Red de interacciones"),
    d: T("Draws a network and ranks its nodes by degree, betweenness and clustering.", "Desenha uma rede e ordena os nós por grau, intermediação e agrupamento.", "Dibuja una red y ordena los nodos por grado, intermediación y agrupamiento."), note: example,
    in: [["edges", T("Links, one pair per line", "Ligações, um par por linha", "Enlaces, un par por línea"), "lines", "P53 MDM2\nP53 ATM\nP53 CHEK2\nATM CHEK2\nMDM2 AKT1\nAKT1 PTEN\nAKT1 MTOR\nMTOR RPS6\nPTEN PIK3CA\nPIK3CA AKT1"]],
    uses: ["biology", "lab"],
    code: (v, N, U) => { const e = String(v.edges).split("\n").map((l) => plainList(l)).filter((p) => p.length >= 2); return `let ${N.net} = ${U.bio}.network([
${e.map((p) => `  [${q(p[0])}, ${q(p[1])}]`).join(",\n")}
])
let ${N.between} = ${N.net}.betweenness()
${U.lab}.network(${N.net}, ${N.between})
${U.lab}.table(sorted(${N.net}.nodes(), n => -${N.between}[n]).map(fn(n) = {node: n, degree: ${N.net}.degree(n), betweenness: ${N.between}[n], clustering: ${N.net}.clustering(n)}))`; } },

  // ================= Medicine =================
  { id: "survival", f: "medicine", icon: "monitor_heart", t: T("Survival of two groups", "Sobrevida de dois grupos", "Supervivencia de dos grupos"),
    d: T("Kaplan-Meier curves with 95% bands, medians and the log-rank test. The example is the 6-MP leukaemia trial of Freireich (1963).", "Curvas de Kaplan-Meier com faixas de 95%, medianas e teste log-rank. O exemplo é o ensaio do 6-MP em leucemia de Freireich (1963).", "Curvas de Kaplan-Meier con bandas del 95%, medianas y prueba log-rank. El ejemplo es el ensayo del 6-MP en leucemia de Freireich (1963)."), cite: ["freireich"],
    in: [["data", T("Data: one patient per row", "Dados: um paciente por linha", "Datos: un paciente por fila"), "table", FREIREICH], ["t", T("Time column", "Coluna do tempo", "Columna del tiempo"), "col", "week"], ["e", T("Event column (1 = event, 0 = censored)", "Coluna do evento (1 = evento, 0 = censura)", "Columna del evento (1 = evento, 0 = censura)"), "col", "relapse"], ["g", T("Group column", "Coluna do grupo", "Columna del grupo"), "col", "group"]],
    uses: ["medicine", "lab"],
    code: (v, N, U) => `let ${N.patients} = ${table(v.data, U)}
let ${N.arms} = list(set(${N.patients}.map(p => str(p[${q(v.g)}]))))
fn ${N.arm}(name) = ${N.patients}.filter(p => str(p[${q(v.g)}]) == name)
fn ${N.time}(rows) = rows.map(p => float(p[${q(v.t)}]))
fn ${N.event}(rows) = rows.map(p => p[${q(v.e)}] == 1 or p[${q(v.e)}] == true)
let ${N.curves} = {}
for name in ${N.arms} { ${N.curves}[name] = ${U.med}.kaplan_meier(${N.time}(${N.arm}(name)), ${N.event}(${N.arm}(name))) }
${U.lab}.survival(${N.curves}, xlabel: ${q(v.t)})
${U.lab}.table([{group: name, patients: c.at_risk[0], events: sum(c.events), median: c.median() ?? "not reached"} for name, c in ${N.curves}])
if len(${N.arms}) == 2 {
  let [a, b] = ${N.arms}.map(name => ${N.arm}(name))
  let test = ${U.med}.logrank_test(${N.time}(a), ${N.event}(a), ${N.time}(b), ${N.event}(b))
  print("Log-rank test: chi-square {test.statistic:.4f}, p = {test.pvalue:.3g}")
}` },
  { id: "cox", f: "medicine", icon: "stacked_line_chart", t: T("Cox proportional hazards", "Riscos proporcionais de Cox", "Riesgos proporcionales de Cox"),
    d: T("Hazard ratios adjusted for each other, with Efron's method for ties, and a forest plot. Categories become 0/1 columns.", "Razões de risco ajustadas entre si, com o método de Efron para empates, e gráfico de floresta. Categorias viram colunas 0/1.", "Razones de riesgo ajustadas entre sí, con el método de Efron para empates, y gráfico de bosque. Las categorías pasan a columnas 0/1."), cite: ["freireich"],
    in: [["data", T("Data: one patient per row", "Dados: um paciente por linha", "Datos: un paciente por fila"), "table", FREIREICH], ["t", T("Time column", "Coluna do tempo", "Columna del tiempo"), "col", "week"], ["e", T("Event column (1 = event, 0 = censored)", "Coluna do evento (1 = evento, 0 = censura)", "Columna del evento (1 = evento, 0 = censura)"), "col", "relapse"], ["x", T("Variables", "Variáveis", "Variables"), "text", "group"]],
    uses: ["medicine", "lab"],
    code: (v, N, U) => `let ${N.patients} = ${table(v.data, U)}
let ${N.labels} = []
let ${N.columns} = []
for name in ${words(plainList(v.x).join(","))} {
  let values = ${U.lab}.column(${N.patients}, name)
  if values.every(x => x is float) { ${N.labels}.append(name)
    ${N.columns}.append(values) }
  else {   # text: one 0/1 column for each category after the first, which is the reference
    let groups = list(set(values))
    for g in groups[1:] { ${N.labels}.append("{name}: {g} vs {groups[0]}")
      ${N.columns}.append(values.map(x => x == g ? 1.0 : 0.0)) }
  }
}
let ${N.cox} = ${U.med}.cox_ph(${N.patients}.map(p => float(p[${q(v.t)}])), ${N.patients}.map(p => p[${q(v.e)}] == 1 or p[${q(v.e)}] == true),
  [${N.columns}.map(c => float(c[i])) for i in 0..len(${N.patients})], ${N.labels})
${U.lab}.forest(${N.cox}.summary().map(fn(r) = {name: r.name, estimate: r.hazard_ratio, lower: r.lower, upper: r.upper}), xlabel: "Hazard ratio (95% CI)", log: true)
${U.lab}.table(${N.cox}.summary())` },
  { id: "dose", f: "medicine", icon: "medication", t: T("Dose-response and IC50", "Dose-resposta e IC50", "Dosis-respuesta e IC50"),
    d: T("Four-parameter logistic curve: IC50, Hill slope and their errors.", "Curva logística de quatro parâmetros: IC50, inclinação de Hill e seus erros.", "Curva logística de cuatro parámetros: IC50, pendiente de Hill y sus errores."), note: example,
    in: [["data", T("Data", "Dados", "Datos"), "table", "dose,viability\n1,98.2\n3,95.1\n10,86.0\n30,68.4\n100,41.9\n300,20.3\n1000,8.8\n3000,4.1"], ["x", T("Dose column", "Coluna da dose", "Columna de la dosis"), "col", "dose"], ["y", T("Response column", "Coluna da resposta", "Columna de la respuesta"), "col", "viability"]],
    uses: ["medicine", "lab"],
    code: (v, N, U) => `let ${N.plate} = ${table(v.data, U)}
let ${N.doses} = ${U.lab}.column(${N.plate}, ${q(v.x)})
let ${N.response} = ${U.lab}.column(${N.plate}, ${q(v.y)})
let ${N.fit} = ${U.med}.dose_response(${N.doses}, ${N.response})
${U.lab}.dose_curve(${N.fit}, ${N.doses}, ${N.response}, xlabel: ${q(v.x)}, ylabel: ${q(v.y)})
{ic50: ${N.fit}.ic50, ic50_error: ${N.fit}.errors[2], hill: ${N.fit}.hill, bottom: ${N.fit}.bottom, top: ${N.fit}.top, r_squared: ${N.fit}.r_squared}` },
  { id: "pk", f: "medicine", icon: "vaccines", t: T("Drug concentration over time", "Concentração do fármaco no tempo", "Concentración del fármaco en el tiempo"),
    d: T("One compartment with oral absorption: a single dose and repeated doses until the steady state.", "Um compartimento com absorção oral: dose única e doses repetidas até o estado estacionário.", "Un compartimento con absorción oral: dosis única y dosis repetidas hasta el estado estacionario."),
    in: [["dose", T("Dose (mg)", "Dose (mg)", "Dosis (mg)"), "num", 500], ["f", T("Bioavailability (0 to 1)", "Biodisponibilidade (0 a 1)", "Biodisponibilidad (0 a 1)"), "num", 0.9], ["ka", T("Absorption ka (1/h)", "Absorção ka (1/h)", "Absorción ka (1/h)"), "num", 1.2], ["half", T("Half-life (h)", "Meia-vida (h)", "Vida media (h)"), "num", 6], ["vol", T("Volume (L)", "Volume (L)", "Volumen (L)"), "num", 40], ["every", T("Every (h)", "A cada (h)", "Cada (h)"), "num", 8], ["n", T("Doses", "Doses", "Dosis"), "int", 8]],
    uses: ["medicine", "math", "lab"],
    code: (v, N, U) => `let ${N.ke} = ${U.math}.log(2) / ${num(v.half)}
let ${N.end} = ${num(v.every)} * ${int(v.n)} + 2 * ${num(v.half)}
let ${N.hours} = ${U.lab}.linspace(0, ${N.end}, 600)
let ${N.single} = ${U.med}.pk_one_compartment(${num(v.dose)}, ${num(v.ka)}, ${N.ke}, ${num(v.vol)}, ${N.hours}, F: ${num(v.f)})
# repeated doses add up (linear kinetics): each one starts its own curve
fn ${N.repeated}(t) = sum([${U.med}.pk_one_compartment(${num(v.dose)}, ${num(v.ka)}, ${N.ke}, ${num(v.vol)}, [t - i * ${num(v.every)}], F: ${num(v.f)}).concentration[0] for i in 0..${int(v.n)} if t >= i * ${num(v.every)}])
${U.lab}.figure("", "Time (h)", "Concentration (mg/L)")
  .line(${N.hours}, ${N.single}.concentration, "Single dose")
  .line(${N.hours}, ${N.repeated}, "Every ${v.every} h")
  .show()
let ${N.steady} = ${U.med}.steady_state(${num(v.dose)}, ${num(v.every)}, ${N.ke}, ${num(v.vol)}, F: ${num(v.f)})
{cmax: ${N.single}.cmax, tmax_h: ${N.single}.tmax, auc: ${N.single}.auc, clearance_l_h: ${N.single}.clearance,
  average_at_steady_state: ${N.steady}.average, hours_to_90_percent: ${N.steady}.time_to_90_percent}` },
  { id: "nca", f: "medicine", icon: "water_drop", t: T("Pharmacokinetics from samples", "Farmacocinética a partir de amostras", "Farmacocinética a partir de muestras"),
    d: T("Non-compartmental analysis: Cmax, AUC, half-life, clearance and volume from measured concentrations.", "Análise não compartimental: Cmax, AUC, meia-vida, depuração e volume a partir de concentrações medidas.", "Análisis no compartimental: Cmax, AUC, vida media, aclaramiento y volumen a partir de concentraciones medidas."), note: example,
    in: [["data", T("Data", "Dados", "Datos"), "table", "hour,mg_per_l\n0,0\n0.5,4.1\n1,6.3\n2,7.4\n4,6.2\n8,3.7\n12,2.2\n24,0.46"], ["t", T("Time column", "Coluna do tempo", "Columna del tiempo"), "col", "hour"], ["c", T("Concentration column", "Coluna da concentração", "Columna de la concentración"), "col", "mg_per_l"], ["dose", T("Dose (mg)", "Dose (mg)", "Dosis (mg)"), "num", 500]],
    uses: ["medicine", "lab"],
    code: (v, N, U) => `let ${N.samples} = ${table(v.data, U)}
let ${N.hours} = ${U.lab}.column(${N.samples}, ${q(v.t)})
let ${N.level} = ${U.lab}.column(${N.samples}, ${q(v.c)})
${U.lab}.figure("", ${q(v.t)}, ${q(v.c)}).line(${N.hours}, ${N.level}).points(${N.hours}, ${N.level}).show()
${U.med}.pk_from_data(${N.hours}, ${N.level}, dose: ${num(v.dose)})` },
  { id: "twobytwo", f: "medicine", icon: "grid_view", t: T("Risk and odds ratios", "Risco relativo e razão de chances", "Riesgo relativo y razón de momios"),
    d: T("Risk ratio, odds ratio, their 95% intervals, the risk difference and the number needed to treat.", "Risco relativo, razão de chances, intervalos de 95%, diferença de risco e número necessário para tratar.", "Riesgo relativo, razón de momios, intervalos del 95%, diferencia de riesgo y número necesario a tratar."), note: example,
    in: [["a", T("Exposed, with the event", "Expostos, com o evento", "Expuestos, con el evento"), "int", 15], ["b", T("Exposed, without", "Expostos, sem", "Expuestos, sin"), "int", 85], ["c", T("Not exposed, with the event", "Não expostos, com o evento", "No expuestos, con el evento"), "int", 30], ["d", T("Not exposed, without", "Não expostos, sem", "No expuestos, sin"), "int", 70]],
    uses: ["medicine", "lab"],
    code: (v, N, U) => `let ${N.counts} = [[${int(v.a)}, ${int(v.b)}], [${int(v.c)}, ${int(v.d)}]]
let ${N.risk} = ${U.med}.risk_ratio(${N.counts})
let ${N.odds} = ${U.med}.odds_ratio(${N.counts})
${U.lab}.forest([
  {name: "Risk ratio", estimate: ${N.risk}.risk_ratio, lower: ${N.risk}.lower, upper: ${N.risk}.upper},
  {name: "Odds ratio", estimate: ${N.odds}.odds_ratio, lower: ${N.odds}.lower, upper: ${N.odds}.upper}
], xlabel: "Ratio (95% CI)", log: true)
{risk_exposed: ${N.risk}.risk_exposed, risk_unexposed: ${N.risk}.risk_unexposed, risk_ratio: ${N.risk}.risk_ratio, odds_ratio: ${N.odds}.odds_ratio,
  risk_difference: ${N.risk}.risk_difference, number_needed: ${N.risk}.number_needed_to_treat, fisher_p: ${N.odds}.pvalue}` },
  { id: "diagnostic", f: "medicine", icon: "biotech", t: T("Diagnostic test", "Teste diagnóstico", "Prueba diagnóstica"),
    d: T("Sensitivity, specificity, likelihood ratios, and what a result means at each prevalence.", "Sensibilidade, especificidade, razões de verossimilhança e o que o resultado significa em cada prevalência.", "Sensibilidad, especificidad, razones de verosimilitud y lo que significa el resultado en cada prevalencia."), note: example,
    in: [["tp", T("True positives", "Verdadeiros positivos", "Verdaderos positivos"), "int", 90], ["fp", T("False positives", "Falsos positivos", "Falsos positivos"), "int", 30], ["fn", T("False negatives", "Falsos negativos", "Falsos negativos"), "int", 10], ["tn", T("True negatives", "Verdadeiros negativos", "Verdaderos negativos"), "int", 170], ["prev", T("Prevalence in your population (%)", "Prevalência na sua população (%)", "Prevalencia en tu población (%)"), "num", 5]],
    uses: ["medicine", "lab"],
    code: (v, N, U) => `let ${N.test} = [[${int(v.tp)}, ${int(v.fp)}], [${int(v.fn)}, ${int(v.tn)}]]
let ${N.shares} = ${U.lab}.linspace(0.1, 99.9, 200)
${U.lab}.figure("", "Prevalence (%)", "Predictive value (%)")
  .line(${N.shares}, ${N.shares}.map(p => 100 * ${U.med}.diagnostic_test(${N.test}, p / 100).ppv), "Positive")
  .line(${N.shares}, ${N.shares}.map(p => 100 * ${U.med}.diagnostic_test(${N.test}, p / 100).npv), "Negative")
  .vline(${num(v.prev)}, "Yours")
  .show()
${U.med}.diagnostic_test(${N.test}, ${num(v.prev)} / 100)` },
  { id: "roc", f: "medicine", icon: "ssid_chart", t: T("ROC curve", "Curva ROC", "Curva ROC"),
    d: T("Area under the curve with its interval, and the threshold of the largest Youden index. The example is the CT ratings of Hanley and McNeil (1982).", "Área sob a curva com intervalo, e o limiar do maior índice de Youden. O exemplo são as notas de tomografia de Hanley e McNeil (1982).", "Área bajo la curva con su intervalo, y el umbral del mayor índice de Youden. El ejemplo son las notas de tomografía de Hanley y McNeil (1982)."),
    in: [["data", T("Data: one person per row", "Dados: uma pessoa por linha", "Datos: una persona por fila"), "table", ROC], ["s", T("Score column", "Coluna da nota", "Columna de la nota"), "col", "rating"], ["y", T("Disease column (1 = yes)", "Coluna da doença (1 = sim)", "Columna de la enfermedad (1 = sí)"), "col", "disease"]],
    uses: ["medicine", "lab"],
    code: (v, N, U) => `let ${N.people} = ${table(v.data, U)}
let ${N.roc} = ${U.med}.roc_curve(${U.lab}.column(${N.people}, ${q(v.s)}), ${N.people}.map(p => p[${q(v.y)}] == 1 or p[${q(v.y)}] == true))
${U.lab}.roc(${N.roc})
{auc: ${N.roc}.auc, standard_error: ${N.roc}.se, lower: ${N.roc}.lower, upper: ${N.roc}.upper, best_threshold: ${N.roc}.best_threshold, youden: ${N.roc}.youden}` },
  { id: "samplesize", f: "medicine", icon: "groups", t: T("Sample size", "Tamanho da amostra", "Tamaño de la muestra"),
    d: T("How many people a two-group study needs, and the power for each size.", "Quantas pessoas um estudo de dois grupos precisa, e o poder para cada tamanho.", "Cuántas personas necesita un estudio de dos grupos, y la potencia para cada tamaño."),
    in: [["kind", T("Compare", "Comparar", "Comparar"), "choice", "means", ["means", "proportions", "survival"]], ["a", T("Difference of means, first proportion or hazard ratio", "Diferença de médias, primeira proporção ou razão de risco", "Diferencia de medias, primera proporción o razón de riesgo"), "num", 5], ["b", T("Standard deviation, second proportion or share with the event", "Desvio padrão, segunda proporção ou parcela com o evento", "Desviación estándar, segunda proporción o parte con el evento"), "num", 12], ["power", T("Power", "Poder", "Potencia"), "num", 0.8], ["alpha", T("Alpha, two-sided", "Alfa, bilateral", "Alfa, bilateral"), "num", 0.05]],
    uses: ["medicine", "lab"],
    code: (v, N, U) => { const f = { means: "sample_size_means", proportions: "sample_size_proportions", survival: "sample_size_survival" }[v.kind] || "sample_size_means"; const event = v.kind === "survival" ? `, event_rate: ${num(v.b)}` : ""; const second = v.kind === "survival" ? "" : `, ${num(v.b)}`; return `let ${N.size} = ${U.med}.${f}(${num(v.a)}${second}, power: ${num(v.power)}, alpha: ${num(v.alpha)}${event})
let ${N.powers} = ${U.lab}.linspace(0.5, 0.98, 60)
${U.lab}.figure("", "People in all", "Power")
  .line(${N.powers}.map(p => ${U.med}.${f}(${num(v.a)}${second}, power: p, alpha: ${num(v.alpha)}${event}).total), ${N.powers})
  .points([${N.size}.total], [${num(v.power)}], "Your study")
  .show()
${N.size}`; } },
  { id: "meta", f: "medicine", icon: "library_books", t: T("Meta-analysis", "Metanálise", "Metaanálisis"),
    d: T("Pools the risk ratios of several trials (DerSimonian-Laird random effects), with heterogeneity and a forest plot. The example is the 13 BCG vaccine trials of Colditz (1994).", "Combina os riscos relativos de vários ensaios (efeitos aleatórios de DerSimonian-Laird), com heterogeneidade e gráfico de floresta. O exemplo são os 13 ensaios da vacina BCG de Colditz (1994).", "Combina los riesgos relativos de varios ensayos (efectos aleatorios de DerSimonian-Laird), con heterogeneidad y gráfico de bosque. El ejemplo son los 13 ensayos de la vacuna BCG de Colditz (1994)."), cite: ["colditz"],
    in: [["data", T("One trial per row", "Um ensaio por linha", "Un ensayo por fila"), "table", BCG], ["name", T("Trial column", "Coluna do ensaio", "Columna del ensayo"), "col", "trial"], ["a", T("Treated, with the event", "Tratados, com o evento", "Tratados, con el evento"), "col", "treated_cases"], ["b", T("Treated, without", "Tratados, sem", "Tratados, sin"), "col", "treated_well"], ["c", T("Control, with the event", "Controle, com o evento", "Control, con el evento"), "col", "control_cases"], ["d", T("Control, without", "Controle, sem", "Control, sin"), "col", "control_well"], ["method", T("Model", "Modelo", "Modelo"), "choice", "random", ["random", "fixed"]]],
    uses: ["medicine", "math", "lab"],
    code: (v, N, U) => `let ${N.trials} = ${table(v.data, U)}
let ${N.ratios} = ${N.trials}.map(t => ${U.med}.risk_ratio([[t[${q(v.a)}], t[${q(v.b)}]], [t[${q(v.c)}], t[${q(v.d)}]]]))
let ${N.effects} = ${N.ratios}.map(r => ${U.math}.log(r.risk_ratio))
let ${N.errors} = ${N.trials}.map(t => sqrt(1 / t[${q(v.a)}] - 1 / (t[${q(v.a)}] + t[${q(v.b)}]) + 1 / t[${q(v.c)}] - 1 / (t[${q(v.c)}] + t[${q(v.d)}])))
let ${N.pooled} = ${U.med}.meta_analysis(${N.effects}, ${N.errors}, ${q(v.method)})
${U.lab}.forest([{name: str(t[${q(v.name)}]), estimate: ${N.ratios}[i].risk_ratio, lower: ${N.ratios}[i].lower, upper: ${N.ratios}[i].upper, weight: ${N.pooled}.weights[i]} for i, t in ${N.trials}],
  {name: "Pooled", estimate: ${U.math}.exp(${N.pooled}.estimate), lower: ${U.math}.exp(${N.pooled}.lower), upper: ${U.math}.exp(${N.pooled}.upper)}, xlabel: "Risk ratio (95% CI)", log: true)
{risk_ratio: ${U.math}.exp(${N.pooled}.estimate), lower: ${U.math}.exp(${N.pooled}.lower), upper: ${U.math}.exp(${N.pooled}.upper), p: ${N.pooled}.pvalue,
  log_estimate: ${N.pooled}.estimate, se: ${N.pooled}.se, tau2: ${N.pooled}.tau2, I2: ${N.pooled}.I2, Q: ${N.pooled}.Q, Q_p: ${N.pooled}.Q_pvalue}` },
  { id: "agreement", f: "medicine", icon: "balance", t: T("Agreement of two methods", "Concordância entre dois métodos", "Concordancia entre dos métodos"),
    d: T("Bland-Altman plot with the bias and the limits of agreement. The example is the peak flow data of their 1986 paper.", "Gráfico de Bland-Altman com o viés e os limites de concordância. O exemplo são os dados de pico de fluxo do artigo deles de 1986.", "Gráfico de Bland-Altman con el sesgo y los límites de concordancia. El ejemplo son los datos de flujo máximo de su artículo de 1986."),
    in: [["data", T("Data", "Dados", "Datos"), "table", PEFR], ["a", T("First method", "Primeiro método", "Primer método"), "col", "wright"], ["b", T("Second method", "Segundo método", "Segundo método"), "col", "mini"]],
    uses: ["medicine", "scipy", "lab"],
    code: (v, N, U) => `let ${N.pairs} = ${table(v.data, U)}
let ${N.agree} = ${U.med}.bland_altman(${U.lab}.column(${N.pairs}, ${q(v.a)}), ${U.lab}.column(${N.pairs}, ${q(v.b)}))
${U.lab}.agreement(${N.agree}, ylabel: ${q(`${v.a} - ${v.b}`)})
# the interval of the bias with Student's t, as in the paper
let ${N.half} = ${U.sp}.t(len(${N.pairs}) - 1.0).ppf(0.975) * ${N.agree}.sd / sqrt(len(${N.pairs}))
{bias: ${N.agree}.bias, bias_low: ${N.agree}.bias - ${N.half}, bias_high: ${N.agree}.bias + ${N.half}, sd: ${N.agree}.sd,
  lower_limit: ${N.agree}.lower_limit, upper_limit: ${N.agree}.upper_limit}` },
  { id: "logistic", f: "medicine", icon: "moving", t: T("Logistic regression", "Regressão logística", "Regresión logística"),
    d: T("Odds ratios of each variable for a yes/no outcome.", "Razão de chances de cada variável para um desfecho sim/não.", "Razón de momios de cada variable para un desenlace sí/no."), note: example,
    in: [["data", T("Data", "Dados", "Datos"), "table", "age,smoker,disease\n34,0,0\n41,1,0\n45,0,0\n48,1,1\n50,0,0\n52,1,0\n55,0,1\n57,1,1\n58,0,0\n60,1,1\n61,0,0\n63,1,1\n64,0,1\n66,0,0\n68,1,1\n70,0,1\n72,1,1\n75,0,1\n39,1,0\n47,0,0\n53,1,1\n59,0,1\n62,1,0\n69,0,0"], ["y", T("Outcome column (1 = yes)", "Coluna do desfecho (1 = sim)", "Columna del desenlace (1 = sí)"), "col", "disease"], ["x", T("Variables", "Variáveis", "Variables"), "text", "age smoker"]],
    uses: ["medicine", "math", "lab"],
    code: (v, N, U) => `let ${N.people} = ${table(v.data, U)}
let ${N.vars} = ${words(plainList(v.x).join(","))}
let ${N.logit} = ${U.med}.logistic_regression(${N.people}.map(p => ${N.vars}.map(x => float(p[x]))), ${N.people}.map(p => p[${q(v.y)}] == 1 or p[${q(v.y)}] == true), ${N.vars})
let ${N.odds} = [{name: ${N.logit}.names[i], estimate: ${N.logit}.odds_ratios[i],
  lower: ${U.math}.exp(${N.logit}.coefficients[i] - 1.959964 * ${N.logit}.errors[i]), upper: ${U.math}.exp(${N.logit}.coefficients[i] + 1.959964 * ${N.logit}.errors[i]), p: ${N.logit}.pvalues[i]} for i in 1..len(${N.logit}.names)]
${U.lab}.forest(${N.odds}, xlabel: "Odds ratio (95% CI)", log: true)
${U.lab}.table(${N.odds})` },
  { id: "epidemic", f: "medicine", icon: "coronavirus", t: T("Epidemic model", "Modelo de epidemia", "Modelo de epidemia"),
    d: T("SEIR model with sliders for the reproduction number and the periods.", "Modelo SEIR com controles para o número de reprodução e os períodos.", "Modelo SEIR con controles para el número de reproducción y los períodos."),
    in: [["n", T("Population", "População", "Población"), "num", 100000], ["i", T("Infected on day 0", "Infectados no dia 0", "Infectados el día 0"), "num", 10], ["days", T("Days", "Dias", "Días"), "num", 200]],
    uses: ["medicine", "lab"],
    code: (v, N, U) => `let ${N.r0} = ${U.lab}.slider("Reproduction number R0", 0.5, 8.0, 2.5, 0.1)
let ${N.latent} = ${U.lab}.slider("Latent period (days)", 1.0, 14.0, 4.0, 0.5)
let ${N.sick} = ${U.lab}.slider("Infectious period (days)", 1.0, 21.0, 6.0, 0.5)
let ${N.wave} = ${U.med}.seir_model(${N.r0} / ${N.sick}, 1 / ${N.latent}, 1 / ${N.sick}, ${num(v.n)}, ${num(v.i)}, ${num(v.days)}, 300)
let ${N.plot} = ${U.lab}.figure("", "Day", "People")
for name in ["susceptible", "exposed", "infected", "recovered"] { ${N.plot}.line(${N.wave}.t, ${N.wave}[name], name.title()) }
${N.plot}.show()
{R0: ${N.r0}, peak_day: ${N.wave}.peak_day, infected_at_peak: ${N.wave}.peak_infected, share_infected_by_the_end: 1 - ${N.wave}.susceptible[-1] / ${num(v.n)}}` },

  // ================= Chemistry =================
  { id: "balance", f: "chemistry", icon: "balance", t: T("Balance a reaction", "Balancear uma reação", "Ajustar una reacción"),
    d: T("Whole-number coefficients, molar masses and the reactant that runs out first.", "Coeficientes inteiros, massas molares e o reagente que acaba primeiro.", "Coeficientes enteros, masas molares y el reactivo que se agota primero."),
    in: [["r", T("Reactants", "Reagentes", "Reactivos"), "text", "C6H12O6, O2"], ["p", T("Products", "Produtos", "Productos"), "text", "CO2, H2O"], ["g", T("Grams of each reactant", "Gramas de cada reagente", "Gramos de cada reactivo"), "text", "100 100"]],
    uses: ["chemistry", "lab"],
    code: (v, N, U) => { const r = String(v.r).split(/[,+;\s]+/).filter(Boolean), g = plainList(v.g); return `let ${N.reaction} = ${U.chem}.balance(${words(r.join(","))}, ${words(String(v.p).split(/[,+;\s]+/).join(","))})
print(${N.reaction})
let ${N.made} = ${U.chem}.limiting_reagent(${N.reaction}, {${r.map((f, i) => `${q(f)}: ${num(g[i] ?? 1)}`).join(", ")}}, grams: true)
${U.lab}.table([{substance: f, molar_mass: ${U.chem}.molar_mass(f), grams_made: g} for f, g in ${N.made}.products], title: "Products")
{limiting: ${N.made}.limiting, leftover_grams: ${N.made}.leftover}`; } },
  { id: "titration", f: "chemistry", icon: "water_ph", t: T("Titration curve", "Curva de titulação", "Curva de titulación"),
    d: T("pH of a weak acid as a strong base is added.", "pH de um ácido fraco conforme se adiciona uma base forte.", "pH de un ácido débil a medida que se añade una base fuerte."),
    in: [["ca", T("Acid (mol/L)", "Ácido (mol/L)", "Ácido (mol/L)"), "num", 0.1], ["va", T("Volume (mL)", "Volume (mL)", "Volumen (mL)"), "num", 25], ["cb", T("Base (mol/L)", "Base (mol/L)", "Base (mol/L)"), "num", 0.1], ["pka", "pKa", "num", 4.76]],
    uses: ["chemistry", "math", "lab"],
    code: (v, N, U) => `let ${N.titration} = ${U.chem}.titration_curve(${num(v.ca)}, ${num(v.va)}, ${num(v.cb)}, 10 ** -${num(v.pka)}, 300)
${U.lab}.figure("", "Base added (mL)", "pH")
  .line(${N.titration}.points.map(p => p["volume"]), ${N.titration}.points.map(p => p["ph"]))
  .vline(${N.titration}.equivalence_volume, "Equivalence")
  .show()
{equivalence_ml: ${N.titration}.equivalence_volume, ph_at_half: ${N.titration}.half_equivalence_ph}` },
  { id: "enzyme", f: "chemistry", icon: "speed", t: T("Enzyme kinetics", "Cinética enzimática", "Cinética enzimática"),
    d: T("Michaelis-Menten fit on the curve itself: Vmax, Km and their errors.", "Ajuste de Michaelis-Menten na própria curva: Vmax, Km e seus erros.", "Ajuste de Michaelis-Menten sobre la propia curva: Vmax, Km y sus errores."), note: example,
    in: [["data", T("Data", "Dados", "Datos"), "table", "substrate,rate\n0.5,1.62\n1,2.81\n2,4.38\n4,6.25\n8,7.60\n16,8.61\n32,9.32"], ["s", T("Substrate column", "Coluna do substrato", "Columna del sustrato"), "col", "substrate"], ["r", T("Rate column", "Coluna da velocidade", "Columna de la velocidad"), "col", "rate"]],
    uses: ["chemistry", "lab"],
    code: (v, N, U) => `let ${N.assay} = ${table(v.data, U)}
let ${N.s} = ${U.lab}.column(${N.assay}, ${q(v.s)})
let ${N.v} = ${U.lab}.column(${N.assay}, ${q(v.r)})
let ${N.mm} = ${U.chem}.fit_michaelis_menten(${N.s}, ${N.v})
let ${N.fine} = ${U.lab}.linspace(0, max(${N.s}) * 1.05, 200)
${U.lab}.figure("", ${q(v.s)}, ${q(v.r)})
  .line(${N.fine}, ${N.fine}.map(s => ${U.chem}.michaelis_menten(s, ${N.mm}.vmax, ${N.mm}.km)), "Fit")
  .points(${N.s}, ${N.v}, "Measured")
  .hline(${N.mm}.vmax, "Vmax")
  .show()
{vmax: ${N.mm}.vmax, vmax_error: ${N.mm}.errors[0], km: ${N.mm}.km, km_error: ${N.mm}.errors[1], r_squared: ${N.mm}.r_squared}` },
];

function headerAndRows(t) { const s = t && typeof t === "object" ? "" : String(t); return s.trim().split("\n").slice(1).map((l) => l.split(/[,;\t]/).map((c) => c.trim())); }
function backTranslate(p) { const C = { A: "GCC", R: "CGG", N: "AAC", D: "GAC", C: "TGC", Q: "CAG", E: "GAG", G: "GGC", H: "CAC", I: "ATC", L: "CTG", K: "AAG", M: "ATG", F: "TTC", P: "CCC", S: "AGC", T: "ACC", W: "TGG", Y: "TAC", V: "GTG" }; return [...p].map((a) => C[a]).join(""); }
function demoExpression() { // 60 made-up genes, 12 of them changed, always the same numbers
  let a = 7; const r = () => { a = (Math.imul(a, 48271) >>> 0) % 2147483647; return a / 2147483647; };
  const g = () => Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r());
  const out = ["gene,a1,a2,a3,a4,b1,b2,b3,b4"];
  for (let i = 1; i <= 60; i++) { const base = 4 + 6 * r(), shift = i <= 6 ? 1.6 + r() : i <= 12 ? -1.6 - r() : 0; const row = []; for (let k = 0; k < 8; k++) row.push(Math.round(2 ** (base + (k > 3 ? shift : 0) + 0.25 * g()) * 10) / 10); out.push(`G${i},${row.join(",")}`); }
  return out.join("\n");
}

// ---------- writing the cells ----------
const ALIAS = { physics: "ph", scipy: "sp", velloscience: "sp", chemistry: "chem", biology: "bio", medicine: "med" };
export const RECIPE = new Map(RECIPES.map((r) => [r.id, r]));
/** taken: Map name -> definition of the notebook (kind, source). Returns {uses: [lines], code}. */
export function writeRecipe(recipe, values, taken = new Map()) {
  const v = {}; for (const [k, , kind, def] of recipe.in) v[k] = values && values[k] !== undefined ? values[k] : kind === "bool" ? !!def : def;
  const U = {}, lines = [];
  for (const lib of recipe.uses) {
    const alias = ALIAS[lib] || lib, source = lib === "lab" ? "./lab" : lib;
    let has = null; for (const [name, d] of taken) if (d.kind === "use" && (d.source === source)) has = name;
    let name = has || alias;
    if (!has) { let i = 2; while (taken.has(name)) name = `${alias}${i++}`; lines.push(lib === "lab" ? (name === "lab" ? 'use "./lab"' : `use "./lab" as ${name}`) : name === lib ? `use ${lib}` : `use ${lib} as ${name}`); }
    U[ALIAS[lib] || lib] = name;
  }
  const own = new Set(), given = {};
  const N = new Proxy({}, { get: (_, k) => { if (given[k]) return given[k]; let n = k, i = 2; while (taken.has(n) || own.has(n)) n = `${k}${i++}`; own.add(n); return (given[k] = n); } });
  return { uses: lines, code: recipe.code(v, N, U) };
}

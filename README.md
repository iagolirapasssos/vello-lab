# VelloScript Lab

A research notebook for physics, mathematics, biology, chemistry and medicine, written in
[VelloScript](https://github.com/iagolirapasssos/velo-lang) and running entirely in the browser.

**[Open the Lab](https://iagolirapasssos.github.io/vello-lab/)**

Every cell is a piece of one VelloScript program, and the notebook you save is a `.velo` file that also
runs in a terminal with `velo run study.velo`. Nothing is uploaded: the compiler, the runtime and the five
science libraries are in the page, and your data and results stay on your computer.

**[Writing your own experiment](docs/writing-experiments.md)** is the guide: the cell model, enough
VelloScript for an experiment, bringing your own data in, controls, every core, your own library, checking
a result against a published number, and one whole experiment from nothing. Every example in it is run by
`npm test`.

## What it does

- **A notebook that shares its names.** A `var` a cell changes is seen by the next cell, functions, classes,
  enums and type aliases cross cells, and the type checker runs on the whole notebook as you type.
- **Forty guided analyses**, each writing the cells for you with published data already in place: survival
  curves and Cox models, meta-analysis with a forest plot, ROC curves, dose-response, pharmacokinetics,
  epidemic models, the Ising model, Schrödinger's equation, orbits, spectra, sequence alignment,
  phylogenetic trees, titration curves, enzyme kinetics and more.
- **Figures drawn as SVG**: lines, points with error bars, bands, bars, histograms, heat maps, survival and
  ROC curves, forest plots, trees, networks and alignments, each exportable on its own.
- **Every core of your computer.** `parallel.map` runs cells across web workers, one per core, so a sweep of
  temperatures or a long simulation takes about as long as one of its parts.
- **A reference** to every function of `scipy`, `physics`, `chemistry`, `biology` and `medicine`, with its
  signature, its comment and its VelloScript source, and completion for all of them in the editor.
- **Sources.** The Lab keeps the papers behind the methods a notebook called, and exports them as BibTeX.
- **Checks you can run yourself**, in your own browser: the comparisons of the libraries against SciPy,
  Biopython, lifelines and chempy that ship with VelloScript.
- Works offline once loaded, and `dist/VelloScript-Lab.html` is the whole Lab in one file.
- Interface in English, Portuguese and Spanish.

## The numbers are checked

The medicine tools are for research, so `npm test` holds results against values published in papers or
certified by standards bodies, not only against the libraries themselves:

| What | Value here | Published |
| --- | --- | --- |
| Log-rank, Freireich 1963 (6-mercaptopurine) | χ² 16.7929, medians 23 and 8 weeks | Freireich *et al.* 1963 |
| Cox model on the same data | coef 1.572125, SE 0.412397, HR 4.81687 | `coxph` (Efron) |
| Meta-analysis of 13 BCG trials (DerSimonian-Laird) | log RR −0.7141172, τ² 0.3087603, Q 152.2330, I² 92.117 % | `metafor::rma(method="DL")` |
| ROC of CT ratings | AUC 0.89317, SE 0.0325 | Hanley & McNeil 1982 |
| Bland-Altman, two peak flow meters | bias −2.118, sd 38.765 | Bland & Altman 1986 |
| Curve fit, Misra1a | 238.942129, 5.5015643e-4, SS 0.12455139 | NIST StRD, certified |
| Escape velocity of the Earth | 11.180 km/s | NASA, 11.186 km/s |
| Critical temperature of the 2D Ising model | 2.269185 | Onsager 1944 |

Three library behaviours the Lab used to work around were fixed upstream in VelloScript 1.7.0, and the
fixes are checked here against 1.8.0: `physics.ising_2d` now gives 0.957 for the magnetisation at
T = 1.8, which is Onsager's exact 0.9565; `physics.tunneling_probability` oscillates above the barrier
instead of returning 1; and `medicine.bland_altman` builds its bias interval from Student's *t* and
honours its `level` argument, giving −22.05 to 17.81 for the two peak flow meters, as the paper does. The
Ising and tunnelling analyses still carry their own version of the calculation, which now agrees with the
library; the agreement analysis recomputes the same interval the library does.

The libraries' own test files compare a few values to one unit in the last place, which a browser's
arithmetic can miss by a single bit; the browser check treats a difference under 1e-12 as noise and fails
on anything larger.

## Running it here

```bash
npm install
npm start           # builds and serves http://localhost:8123
npm test            # build, then every check: engine, analyses, published values, the guide, page, texts: engine, analyses, published values, page, texts
```

`npm run build` writes `dist/`. The first build clones VelloScript's `main` into `vendor/velo-lang`;
`npm run vendor -- 1.8.0` builds against a version published on npm instead, and
`npm run vendor -- ../velo-lang` against a checkout you already have. The weekly workflow *Against the
newest VelloScript* builds the Lab on `main` and runs every check, so a change in the language shows up
here and not in someone's analysis.
`npm run icons` rebuilds the icon font subset (needs Python with `fonttools`).

## How it is put together

| | |
| --- | --- |
| `src/engine/` | compiling a cell, the notebook file, the dependency graph, and the worker that runs it |
| `src/velo/lab.velo` | the figures, tables, files and controls, written in VelloScript itself |
| `src/data/` | the forty analyses, the example notebooks and the citations |
| `src/ui/` | the page: editor, figures, outputs, panels, texts |
| `scripts/` | vendoring VelloScript, generating the catalogue, building, the icon subset |
| `tests/` | the checks `npm test` runs, the guide's examples among them |
| `docs/` | the guide to writing your own experiment |

## Licence

Apache License 2.0, the same as VelloScript. A notebook you write is yours.

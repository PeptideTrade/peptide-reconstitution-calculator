# Peptide Reconstitution & Aliquot Calculator

[Open the web calculator](https://peptidetrade.net/tools/peptide-reconstitution-calculator) · v1.0.0 · Developed and maintained by [peptidetrade.net](https://peptidetrade.net/)

This dependency-free JavaScript module calculates theoretical stock concentration and the volume of stock needed for each aliquot. It uses exact ratios to count complete aliquots before rounding the displayed values. Unrecoverable stock can reduce the number of complete aliquots without changing the concentration.

## Check a volume balance

Save this arithmetic example as `example.mjs` beside `index.mjs` and run `node example.mjs` with Node.js 22 or later. The values are fictional.

```js
import { aliquot, format } from './index.mjs';

const sample = { mass: '6', volume: '12', portion: '0.07' };
const a = aliquot(sample);
console.log(format(a.concentration)); // 0.5
console.log(format(a.draw));          // 0.14
console.log(String(a.count));         // 85
console.log(format(a.remainder));     // 0.1

const b = aliquot({ ...sample, loss: '0.3', replicates: 4 });
console.log(String(b.count));         // 83
console.log(String(b.runs));          // 20
console.log(format(b.remainder));     // 0.08
```

The first result balances in mL with `85 × 0.14 + 0.10 = 12`. The second balances with `83 × 0.14 + 0.08 + 0.30 = 12`. Grouping 83 complete aliquots into sets of four gives 20 complete sets and three extra aliquots. The 0.08 mL remainder is the volume left after counting all 83.

## Measurement assumptions

- `mass` is the amount in mg on the stated measurement basis. `volume` is the **final stock volume in mL**. Substituting the volume added makes the result an estimate. The module cannot infer the final volume or confirm the measured mass.
- Supply either a positive `portion` in mg or both `target` in mg/mL and `finalVolume` in mL per aliquot. The second form gives `portion = target × finalVolume`. The target cannot exceed the stock concentration.
- `loss` is unavailable stock volume in mL and defaults to zero. The module computes `draw = portion ÷ concentration` and `count = floor((volume − loss) ÷ draw)`. An optional positive integer `replicates` gives the number of aliquots per complete run.
- For the concentration equation alone, `solve({ mass, volume, concentration })` accepts any two positive quantities in mg, mL and mg/mL.

Use decimal strings for inputs. Invalid combinations raise a `RangeError` with a `code`. Run `node --test index.test.mjs` to check count boundaries, losses and equivalent input forms. Results cover volume accounting only. Solvent selection, stability and clinical dosing are outside scope.

## References

- [BIPM, The International System of Units (SI)](https://www.bipm.org/en/publications/si-brochure)
- [Hoofnagle et al., recommendations for peptide quantification](https://pmc.ncbi.nlm.nih.gov/articles/PMC4830481/)
- [Reference cases for the calculator suite](https://peptidetrade.net/tools/lab-calculator-checks.csv), rows labelled `reconstitution`

## Citation and license

peptidetrade.net. (2026). *Peptide Reconstitution & Aliquot Calculator* (Version 1.0.0) [Computer software]. Zenodo. [https://doi.org/10.5281/zenodo.25795205](https://doi.org/10.5281/zenodo.25795205)

[GitHub release](https://github.com/PeptideTrade/peptide-reconstitution-calculator/releases/tag/v1.0.0) · [Citation metadata](CITATION.cff)

The [MIT License](LICENSE) covers the source, tests and documentation in this repository. PeptideTrade retains its trademark and logo rights. Linked websites and third-party material remain subject to their own terms.

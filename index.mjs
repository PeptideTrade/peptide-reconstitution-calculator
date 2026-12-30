// Integer ratios preserve the number of complete aliquots before rounding.
function fail(code, details) {
  throw Object.assign(new RangeError(code), { code }, details);
}

function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
}

class Ratio {
  constructor(n, d = 1n) {
    if (d <= 0n) fail('positive');
    const divisor = gcd(n < 0n ? -n : n, d);
    this.n = n / divisor;
    this.d = d / divisor;
    Object.freeze(this);
  }
  sub(b) { return new Ratio(this.n * b.d - this.d * b.n, this.d * b.d); }
  mul(b) { return new Ratio(this.n * b.n, this.d * b.d); }
  div(b) { return new Ratio(this.n * b.d, this.d * b.n); }
  floor() { return new Ratio(this.n / this.d); } // nonnegative counts only
  toString() { return this.d === 1n ? String(this.n) : format(this, 30); }
  toJSON() { return this.toString(); }
}

const pow10 = exp => 10n ** BigInt(exp);

// No digit grouping or partially parsed values. German and French fields also
// accept a decimal comma. Machine values and exports use a decimal point.
export function parse(value, locale = 'en') {
  if (value instanceof Ratio) {
    if (value.n < 0n) fail('number');
    return value;
  }
  if (typeof value !== 'number' && typeof value !== 'string') fail('number');
  let text = String(value).trim();
  if (text.length > 64) fail('number');
  if (/^(de|fr)(-|$)/i.test(locale)) text = text.replace(',', '.');
  const match = /^(\d*\.?\d+)(?:[eE]([+-]?\d{1,3}))?$/.exec(text);
  if (!match || Math.abs(Number(match[2] || 0)) > 100) fail('number');
  const [whole, fraction = ''] = match[1].split('.');
  const scale = fraction.length - Number(match[2] || 0);
  const n = BigInt(whole + fraction);
  return scale < 0 ? new Ratio(n * pow10(-scale)) : new Ratio(n, pow10(scale));
}

function positive(value) {
  const x = parse(value);
  if (!x.n) fail('positive');
  return x;
}

function integer(value) {
  const x = positive(value);
  if (x.d !== 1n) fail('integer');
  return x;
}

export function compare(a, b) {
  const x = a instanceof Ratio ? a : parse(a);
  const y = b instanceof Ratio ? b : parse(b);
  const diff = x.n * y.d - y.n * x.d;
  return diff < 0n ? -1 : diff > 0n ? 1 : 0;
}

// Round once, half up at the requested significant digit. Scientific notation
// avoids displaying tiny, nonzero quantities as zero.
export function format(value, digits = 10) {
  if (!Number.isInteger(digits) || digits < 1 || digits > 30) fail('integer');
  const { n, d } = value instanceof Ratio ? value : parse(value);
  if (n === 0n) return '0';
  if (n < 0n) return '-' + format(new Ratio(-n, d), digits);
  let exp = String(n).length - String(d).length;
  if (n * pow10(Math.max(0, -exp)) < d * pow10(Math.max(0, exp))) exp--;
  const places = digits - 1 - exp;
  const scaled = n * pow10(Math.max(0, places));
  const divisor = d * pow10(Math.max(0, -places));
  let text = String((2n * scaled + divisor) / (2n * divisor));
  if (text.length > digits) exp++;
  text = text.replace(/0+$/, '');
  if (exp < -6 || exp > 20) {
    const mantissa = text.length > 1 ? text[0] + '.' + text.slice(1) : text;
    return mantissa + 'e' + exp;
  }
  if (exp < 0) return '0.' + '0'.repeat(-1 - exp) + text;
  if (text.length <= exp + 1) return text.padEnd(exp + 1, '0');
  return text.slice(0, exp + 1) + '.' + text.slice(exp + 1);
}

/** Supply exactly two of mass (mg), volume (mL), concentration (mg/mL). */
export function solve({ mass, volume, concentration }) {
  if ([mass, volume, concentration].filter(x => x != null).length !== 2) fail('inputs');
  const m = mass == null ? null : positive(mass);
  const v = volume == null ? null : positive(volume);
  const c = concentration == null ? null : positive(concentration);
  return { mass: m ?? v.mul(c), volume: v ?? m.div(c), concentration: c ?? m.div(v) };
}

/** Masses in mg, volumes in mL. Compute complete portions before rounding. */
export function aliquot({ mass, volume, portion, target, finalVolume, loss = 0, replicates }) {
  const stock = solve({ mass, volume });
  const lost = parse(loss);
  if (compare(lost, stock.volume) > 0) fail('loss');
  const usable = stock.volume.sub(lost);
  let amount;
  if (portion != null) {
    if (target != null || finalVolume != null) fail('inputs');
    amount = positive(portion);
  } else {
    if (target == null || finalVolume == null) fail('inputs');
    const concentration = positive(target);
    if (compare(concentration, stock.concentration) > 0) fail('target');
    amount = concentration.mul(positive(finalVolume));
  }
  const draw = amount.div(stock.concentration);
  const count = usable.div(draw).floor();
  return {
    concentration: stock.concentration, portion: amount, draw, count,
    remainder: usable.sub(count.mul(draw)),
    runs: replicates == null ? null : count.div(integer(replicates)).floor(),
  };
}

// Persisted amounts are in halalas. Four fractional halala digits give six
// decimal places in riyals without changing the units of existing journals.
const limit = () => Error("المبلغ يتجاوز الدقة العددية المدعومة");
function units(value, places) {
  const [whole, fraction = ""] = String(value).split(".");
  return BigInt(whole + fraction.padEnd(places, "0"));
}
function decimal(value, places) {
  const digits = String(value < 0n ? -value : value).padStart(places + 1, "0");
  return (
    (value < 0n ? "-" : "") +
    digits.slice(0, -places) +
    "." +
    digits.slice(-places)
  );
}
export function validHalalas(value) {
  return (
    typeof value === "number" &&
    Math.abs(value) <= Number.MAX_SAFE_INTEGER &&
    /^-?\d+(\.\d{1,4})?$/.test(String(value))
  );
}
function halalas(value) {
  const n = Number(decimal(value, 4));
  if (!validHalalas(n) || units(n, 4) !== value) throw limit();
  return n;
}
export function cents(input) {
  const value = String(input).trim();
  if (!/^\d+(?:\.\d{0,6}0*)?$/.test(value))
    throw Error("أدخل مبلغًا موجبًا بحد أقصى ست منازل عشرية");
  const [whole, fraction = ""] = value.split(".");
  return halalas(BigInt(whole + fraction.slice(0, 6).padEnd(6, "0")));
}
export function addAmounts(a, b) {
  if (Number.isSafeInteger(a) && Number.isSafeInteger(b)) {
    const sum = a + b;
    if (!Number.isSafeInteger(sum)) throw limit();
    return sum;
  }
  return halalas(units(a, 4) + units(b, 4));
}
export function riyals(value) {
  // Shift the decimal point before converting to Excel's numeric cell value.
  return Number(String(value) + "e-2");
}
export function editAmount(value) {
  const text = decimal(units(value, 4), 6);
  const [whole, fraction] = text.split(".");
  return whole + "." + fraction.replace(/0+$/, "").padEnd(2, "0");
}

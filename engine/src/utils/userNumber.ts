/**
 * A number typed into a text field. The whole text must be the number:
 * `parseFloat` read "1,5" as 1 and "12px" as 12 without a word. A decimal
 * comma ("1,5", as German and many other locales write it) is accepted when the
 * text has no point. Returns NaN for anything else, including non-finite values.
 */
export function parseUserNumber(text: string): number {
  let value = text.trim();
  if (!value) {
    return NaN;
  }
  if (!value.includes('.') && /^[+-]?\d*,\d+(?:e[+-]?\d+)?$/i.test(value)) {
    value = value.replace(',', '.');
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : NaN;
}

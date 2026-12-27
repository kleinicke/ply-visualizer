/** Point sizes at the sliders' four decimals; smaller ones would read as 0.0000. */
export function pointSizeText(size: number): string {
  return size > 0 && size < 0.0001 ? size.toExponential(1) : size.toFixed(4);
}

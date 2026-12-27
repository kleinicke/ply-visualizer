/**
 * The message of a thrown value, for text shown to the user. Interpolating an
 * Error directly prefixes its class ("Error: …"), which reads as a doubled
 * label inside a sentence that already says what failed.
 */
export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

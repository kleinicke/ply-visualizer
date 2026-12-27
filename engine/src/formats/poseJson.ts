/**
 * The JSON of a pose or camera profile. Pose dumps from Python often hold bare
 * `NaN` and `Infinity`, which JSON does not allow; they are read as null.
 */
export function parsePoseJson(text: string): any {
  try {
    return JSON.parse(text);
  } catch (error) {
    const sanitized = text.replace(/-?\bInfinity\b|\bNaN\b/g, 'null');
    if (sanitized === text) {
      throw error;
    }
    return JSON.parse(sanitized);
  }
}

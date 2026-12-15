import * as THREE from 'three';

export function createRotationMatrix(axis: 'x' | 'y' | 'z', angle: number): THREE.Matrix4 {
  const matrix = new THREE.Matrix4();
  switch (axis) {
    case 'x':
      matrix.makeRotationX(angle);
      break;
    case 'y':
      matrix.makeRotationY(angle);
      break;
    case 'z':
      matrix.makeRotationZ(angle);
      break;
  }
  return matrix;
}

export function createTranslationMatrix(x: number, y: number, z: number): THREE.Matrix4 {
  const matrix = new THREE.Matrix4();
  matrix.makeTranslation(x, y, z);
  return matrix;
}

export function createQuaternionMatrix(x: number, y: number, z: number, w: number): THREE.Matrix4 {
  const quaternion = new THREE.Quaternion(x, y, z, w);
  quaternion.normalize();
  const matrix = new THREE.Matrix4();
  matrix.makeRotationFromQuaternion(quaternion);
  return matrix;
}

export function createAngleAxisMatrix(axis: THREE.Vector3, angle: number): THREE.Matrix4 {
  const quaternion = new THREE.Quaternion();
  quaternion.setFromAxisAngle(axis.normalize(), angle);
  const matrix = new THREE.Matrix4();
  matrix.makeRotationFromQuaternion(quaternion);
  return matrix;
}

export function parseSpaceSeparatedValues(input: string): number[] {
  if (!input.trim()) {
    return [];
  }

  // Remove brackets, parentheses, and normalize whitespace/separators
  const cleaned = input
    .replace(/[\[\](){}]/g, '') // Remove brackets/parentheses
    .replace(/[,;]/g, ' ') // Replace commas/semicolons with spaces
    .replace(/\s+/g, ' ') // Normalize multiple spaces to single
    .trim();

  return finiteTokens(cleaned.split(' ')) ?? [];
}

/**
 * Every token as a finite number, or null when any is not one. Dropping the
 * unreadable tokens let "1 x 2 3" pass as a 3-vector, and parseFloat let
 * "Infinity" or "2abc" through.
 */
function finiteTokens(tokens: string[]): number[] | null {
  const values = tokens.map(token =>
    /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(token) ? Number(token) : NaN
  );
  return values.every(Number.isFinite) ? values : null;
}

export function parseMatrixInput(input: string): number[] | null {
  try {
    // Remove brackets, commas, and other unwanted characters, keep numbers, spaces, dots, minus signs
    // Pasted NumPy output ("array([[1., 0.], ...], dtype=float32)") is accepted too.
    const cleaned = input
      .replace(/\b(?:np\.|numpy\.)?(?:array|matrix)\b|\bdtype\s*=\s*[\w.]+/gi, ' ')
      .replace(/[\[\](){},;]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // Split by whitespace and parse numbers
    const values = cleaned ? finiteTokens(cleaned.split(/\s+/)) : [];

    // Should have exactly 16 numbers
    if (!values || values.length !== 16) {
      console.warn(
        `Matrix parsing: Expected 16 numbers, got ${values ? values.length : 'a non-number'}`
      );
      return null;
    }

    console.log(`✅ Matrix parsed successfully: ${values.length} numbers`);
    return values;
  } catch (error) {
    console.error('Matrix parsing error:', error);
    return null;
  }
}

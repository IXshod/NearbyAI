import { tokenize } from "../lib/text";

export const EMBED_DIM = 512;

function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function addFeature(vector: Float32Array, feature: string, weight: number): void {
  const hash = fnv1a(feature);
  const index = hash % EMBED_DIM;
  const sign = (hash & 0x80000000) === 0 ? 1 : -1;
  vector[index] = (vector[index] ?? 0) + sign * weight;
}

/**
 * Deterministic local embedding: signed feature hashing of words, word pairs and
 * character trigrams. No model download, no network, same result on every run.
 */
export function embed(text: string): Float32Array {
  const vector = new Float32Array(EMBED_DIM);
  const tokens = tokenize(text);
  if (tokens.length === 0) return vector;

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i]!;
    addFeature(vector, `w:${token}`, 1);
    const next = tokens[i + 1];
    if (next) addFeature(vector, `b:${token}_${next}`, 0.6);
    if (token.length >= 5) {
      for (let j = 0; j + 3 <= token.length; j += 1) {
        addFeature(vector, `c:${token.slice(j, j + 3)}`, 0.35);
      }
    }
  }

  let norm = 0;
  for (let i = 0; i < EMBED_DIM; i += 1) norm += (vector[i] ?? 0) ** 2;
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < EMBED_DIM; i += 1) vector[i] = (vector[i] ?? 0) / norm;
  }
  return vector;
}

export function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  for (let i = 0; i < EMBED_DIM; i += 1) dot += (a[i] ?? 0) * (b[i] ?? 0);
  return dot;
}

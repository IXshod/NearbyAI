import { describe, expect, test } from "bun:test";

import { chunkText, normalize, snippet, tokenize } from "../src/lib/text";
import { embed, cosine, EMBED_DIM } from "../src/rag/embeddings";

describe("text normalisation", () => {
  test("removes French accents and case", () => {
    expect(normalize("Boîte de Nuit à La Marsa")).toBe("boite de nuit a la marsa");
  });

  test("unifies Arabic letter forms and removes diacritics", () => {
    expect(normalize("مَقْهَى")).toBe(normalize("مقهي"));
    expect(normalize("أكل")).toBe(normalize("اكل"));
    expect(normalize("مطعمٌ")).toBe("مطعم");
  });

  test("tokenize drops stopwords in every language", () => {
    expect(tokenize("the best restaurant near me")).not.toContain("the");
    expect(tokenize("le meilleur restaurant près de moi", "fr")).not.toContain("le");
    expect(tokenize("مطعم قريب مني", "ar")).not.toContain("مني");
  });
});

describe("chunking", () => {
  test("keeps short documents in one chunk", () => {
    expect(chunkText("Short text.").length).toBe(1);
  });

  test("splits a long text and keeps an overlap", () => {
    const text = Array.from({ length: 30 }, (_, index) => `Phrase numéro ${index} sur la ville.`).join(" ");
    const chunks = chunkText(text, 160, 40);
    expect(chunks.length).toBeGreaterThan(2);
    for (const chunk of chunks) expect(chunk.length).toBeLessThan(260);
  });

  test("snippet returns a short window", () => {
    const text = "a ".repeat(200) + "nightclub near the beach";
    expect(snippet(text, "nightclub", 80).length).toBeLessThanOrEqual(84);
  });
});

describe("embeddings", () => {
  test("vectors have the fixed dimension and unit norm", () => {
    const vector = embed("club de course à La Marsa");
    expect(vector.length).toBe(EMBED_DIM);
    const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
    expect(norm).toBeCloseTo(1, 4);
  });

  test("similar sentences score higher than unrelated ones", () => {
    const query = embed("restaurant de poisson");
    const close = embed("seafood restaurant with fresh fish");
    const far = embed("escape room for children");
    expect(cosine(query, close)).toBeGreaterThan(cosine(query, far));
  });
});

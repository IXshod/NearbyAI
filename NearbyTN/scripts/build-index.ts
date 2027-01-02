/**
 * Indexing phase of the RAG pipeline: read the JSON records, chunk them in the
 * three languages, embed every chunk and write a small index report.
 * Run: bun run index
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { buildCorpus } from "../src/rag/corpus";
import { EMBED_DIM } from "../src/rag/embeddings";

const started = performance.now();
const corpus = buildCorpus();
const elapsed = performance.now() - started;

const byLang = { en: 0, fr: 0, ar: 0 };
const byKind = { place: 0, event: 0 };
for (const chunk of corpus.chunks) {
  byLang[chunk.lang] += 1;
  byKind[chunk.kind] += 1;
}

const report = {
  builtAt: new Date().toISOString(),
  documents: { places: corpus.places.size, events: corpus.events.size },
  chunks: corpus.chunks.length,
  chunksByLanguage: byLang,
  chunksByKind: byKind,
  embedding: { model: "hashed-ngrams-v1", dimensions: EMBED_DIM, normalized: true },
  averageChunkTokens: Number(corpus.avgLength.toFixed(1)),
  vocabulary: corpus.idf.size,
  buildMs: Number(elapsed.toFixed(1)),
};

const out = join(import.meta.dir, "..", "data", ".index.json");
writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`, "utf8");

console.log("NearbyTN index built");
console.log(`  places: ${report.documents.places}`);
console.log(`  events: ${report.documents.events}`);
console.log(`  chunks: ${report.chunks} (en ${byLang.en} / fr ${byLang.fr} / ar ${byLang.ar})`);
console.log(`  vocabulary: ${report.vocabulary} tokens, avg chunk ${report.averageChunkTokens} tokens`);
console.log(`  build time: ${report.buildMs} ms`);
console.log(`  report: ${out}`);

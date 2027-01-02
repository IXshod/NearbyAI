import type { Lang } from "../types";

const STOPWORDS: Record<Lang, Set<string>> = {
  en: new Set([
    "a", "an", "the", "and", "or", "of", "to", "in", "on", "at", "for", "with", "near", "nearby",
    "me", "my", "i", "we", "is", "are", "be", "some", "any", "what", "which", "where", "show",
    "find", "looking", "look", "want", "would", "like", "can", "you", "there", "this", "that",
    "from", "about", "good", "best", "please", "go", "going", "tonight", "now",
  ]),
  fr: new Set([
    "le", "la", "les", "un", "une", "des", "de", "du", "et", "ou", "a", "au", "aux", "en", "dans",
    "sur", "pour", "avec", "pres", "proche", "moi", "je", "nous", "est", "sont", "etre", "quel",
    "quelle", "quels", "ou", "montre", "trouve", "cherche", "veux", "voudrais", "comme", "tu",
    "il", "y", "ce", "cette", "ces", "bon", "meilleur", "svp", "aller", "ce soir", "maintenant",
  ]),
  ar: new Set([
    "في", "من", "على", "الى", "إلى", "عن", "مع", "و", "او", "أو", "هل", "ما", "ماذا", "ابحث",
    "أبحث", "ابحث", "قرب", "قريب", "مني", "لي", "أنا", "انا", "هو", "هي", "يوجد", "توجد", "أفضل",
    "افضل", "الآن", "الان", "اريد", "أريد", "ابغى",
  ]),
};

let allStopwords: Set<string> | null = null;

function everyStopword(): Set<string> {
  if (!allStopwords) {
    allStopwords = new Set([...STOPWORDS.en, ...STOPWORDS.fr, ...STOPWORDS.ar]);
  }
  return allStopwords;
}

const ARABIC_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;

/** Normalise text for search: lower case, no accents, Arabic letters unified. */
export function normalize(input: string): string {
  let text = (input ?? "").toString();
  text = text.replace(ARABIC_DIACRITICS, "");
  text = text.replace(/\u0640/g, ""); // tatweel
  text = text
    .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627") // alef forms
    .replace(/\u0649/g, "\u064A") // alef maqsura
    .replace(/\u0629/g, "\u0647") // teh marbuta
    .toLowerCase();
  text = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  text = text.replace(/[^\p{L}\p{N}]+/gu, " ");
  return text.replace(/\s+/g, " ").trim();
}

function stripArabicArticle(token: string): string {
  if (token.length > 4 && token.startsWith("\u0627\u0644")) return token.slice(2);
  return token;
}

/** Split normalised text into searchable tokens. */
export function tokenize(input: string, lang?: Lang): string[] {
  const normalized = normalize(input);
  if (!normalized) return [];
  const stop = lang ? STOPWORDS[lang] : everyStopword();
  const out: string[] = [];
  for (const raw of normalized.split(" ")) {
    if (!raw) continue;
    if (raw.length < 2 && !/^\d$/.test(raw)) continue;
    const token = stripArabicArticle(raw);
    if (stop.has(token) || stop.has(raw)) continue;
    out.push(token);
  }
  return out;
}

/** Split a text into overlapping chunks. Chunks break on sentence marks when possible. */
export function chunkText(text: string, size = 320, overlap = 60): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= size) return [clean];

  const sentences = clean.match(/[^.!?;\u061F\u06D4]+[.!?;\u061F\u06D4]*/g) ?? [clean];
  const chunks: string[] = [];
  let buffer = "";

  const push = () => {
    const trimmed = buffer.trim();
    if (trimmed) chunks.push(trimmed);
    buffer = "";
  };

  for (const sentence of sentences) {
    let piece = sentence.trim();
    while (piece.length > size) {
      // Very long sentence: hard split with overlap.
      if (buffer) push();
      chunks.push(piece.slice(0, size).trim());
      piece = piece.slice(size - overlap).trim();
    }
    if (!piece) continue;
    if ((buffer + " " + piece).trim().length <= size) {
      buffer = (buffer + " " + piece).trim();
    } else {
      push();
      buffer = piece;
    }
  }
  push();

  if (chunks.length > 1 && overlap > 0) {
    // Add a small tail of the previous chunk so an idea is not cut in two.
    for (let i = 1; i < chunks.length; i += 1) {
      const previous = chunks[i - 1] ?? "";
      const tail = previous.slice(Math.max(0, previous.length - overlap));
      const current = chunks[i] ?? "";
      if (!current.startsWith(tail)) chunks[i] = `${tail} ${current}`.trim();
    }
  }
  return chunks;
}

/** Highlight-free snippet around the first matching token. */
export function snippet(text: string, query: string, max = 180): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const tokens = tokenize(query);
  let at = -1;
  for (const token of tokens) {
    const index = normalize(clean).indexOf(token);
    if (index >= 0) {
      at = index;
      break;
    }
  }
  if (at < 0) return `${clean.slice(0, max).trim()}…`;
  const start = Math.max(0, at - 60);
  return `${start > 0 ? "…" : ""}${clean.slice(start, start + max).trim()}…`;
}

export function titleCase(value: string): string {
  return value
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

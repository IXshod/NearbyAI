import type { Localized } from "../types";
import { normalize } from "./text";

export interface HobbyRule {
  key: string;
  /** Tags in the dataset that belong to this hobby. */
  tags: string[];
  /** Words that point to the hobby, in the three languages. */
  terms: string[];
}

/** Hobbies the page offers. A hobby is a group of dataset tags. */
export const HOBBY_RULES: HobbyRule[] = [
  {
    key: "running",
    tags: ["running", "training"],
    terms: ["running", "run", "jog", "jogging", "course a pied", "course à pied", "جري"],
  },
  { key: "padel", tags: ["padel"], terms: ["padel", "بادل"] },
  { key: "football", tags: ["football"], terms: ["football", "foot", "soccer", "كرة القدم"] },
  {
    key: "sailing",
    tags: ["sailing", "kayak"],
    terms: ["sailing", "sail", "kayak", "voile", "إبحار", "ابحار"],
  },
  { key: "yoga", tags: ["yoga", "wellness"], terms: ["yoga", "pilates", "يوغا"] },
  {
    key: "music",
    tags: ["music", "live-music", "jazz", "concert", "vinyl"],
    terms: ["music", "musique", "jazz", "concert", "gig", "موسيقى", "جاز", "حفل"],
  },
  {
    key: "nightlife",
    tags: ["party", "house", "dance", "late-night", "night"],
    terms: ["party", "clubbing", "nightclub", "boite", "boîte", "soiree", "soirée", "ديسكو", "سهرة", "ملهى"],
  },
  {
    key: "art",
    tags: ["culture", "museum", "art", "cinema"],
    terms: ["art", "museum", "musée", "musee", "cinema", "cinéma", "culture", "exposition", "فن", "متحف", "سينما"],
  },
  {
    key: "food",
    tags: ["seafood", "vegetarian", "traditional", "street-food"],
    terms: ["food", "cuisine", "seafood", "street food", "طعام", "أكل", "اكل"],
  },
  { key: "market", tags: ["market", "vintage"], terms: ["market", "souk", "marché", "marche", "سوق"] },
  { key: "family", tags: ["family", "kids"], terms: ["family", "kids", "children", "famille", "enfants", "عائلة", "أطفال"] },
  { key: "outdoor", tags: ["outdoor", "sunset", "beach"], terms: ["outdoor", "beach", "plage", "park", "parc", "شاطئ", "حديقة"] },
];

export const HOBBY_LABELS: Record<string, Localized> = {
  running: { en: "Running", fr: "Course", ar: "جري" },
  padel: { en: "Padel", fr: "Padel", ar: "بادل" },
  football: { en: "Football", fr: "Football", ar: "كرة القدم" },
  sailing: { en: "Sailing", fr: "Voile", ar: "إبحار" },
  yoga: { en: "Yoga", fr: "Yoga", ar: "يوغا" },
  music: { en: "Music", fr: "Musique", ar: "موسيقى" },
  nightlife: { en: "Nightlife", fr: "Vie nocturne", ar: "حياة ليلية" },
  art: { en: "Art", fr: "Art", ar: "فن" },
  food: { en: "Food", fr: "Cuisine", ar: "طعام" },
  market: { en: "Market", fr: "Marché", ar: "سوق" },
  family: { en: "Family", fr: "Famille", ar: "عائلة" },
  outdoor: { en: "Outdoor", fr: "Plein air", ar: "هواء الطلق" },
};

export function hobbyTags(key: string): string[] {
  return HOBBY_RULES.find((rule) => rule.key === key)?.tags ?? [];
}

/** Read a hobby from free text. Returns null when no hobby word is present. */
export function detectHobby(text: string): HobbyRule | null {
  const normalized = normalize(text);
  return HOBBY_RULES.find((rule) => rule.terms.some((term) => normalized.includes(normalize(term)))) ?? null;
}

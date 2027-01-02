import type { Coordinates, Lang } from "../types";

const EARTH_RADIUS_KM = 6371;

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in kilometres. */
export function haversineKm(a: Coordinates, b: Coordinates): number {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function isValidCoordinates(value: unknown): value is Coordinates {
  if (!value || typeof value !== "object") return false;
  const point = value as Coordinates;
  return (
    typeof point.lat === "number" &&
    typeof point.lon === "number" &&
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lon) &&
    Math.abs(point.lat) <= 90 &&
    Math.abs(point.lon) <= 180
  );
}

const LOCALES: Record<Lang, string> = { en: "en-GB", fr: "fr-FR", ar: "ar-TN" };

/** "850 m" / "1,2 km" / "١٫٢ كم" depending on the language. */
export function formatDistance(km: number | null | undefined, lang: Lang): string {
  if (km === null || km === undefined || !Number.isFinite(km)) return "—";
  const locale = LOCALES[lang];
  if (km < 1) {
    const meters = Math.round(km * 1000 / 10) * 10;
    const value = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(meters);
    return lang === "ar" ? `${value} م` : `${value} m`;
  }
  const digits = km < 10 ? 1 : 0;
  const value = new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(km);
  return lang === "ar" ? `${value} كم` : `${value} km`;
}

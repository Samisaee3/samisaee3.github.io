// Jordan as a simulated market (added 2026-12-25). One table feeds both platforms.
//
// VERIFIED: the Google ids, names, types and "Active" status come from the official file
// geotargets-2026-10-06.csv (https://developers.google.com/google-ads/api/data/geotargets, read 2026-12-25,
// sha256 e2f2a2be6759005266986384001358affeca7d6f5931e52a3eae6eb2a2524e4e): Jordan is criterion 2400 (not 2000 + ISO number).
// The file has 138 Active JO rows; this table carries the country, all 12 governorates, all 11 cities and the
// municipality. Districts and neighborhoods are left out because no share could be sourced for them (the engine still
// accepts their ids). The file has no City row for Zarqa, Mafraq or Jerash. It is used for ids only, never for performance.
//
// SIMULATED (assumptions, not platform data): every `share`, the Meta keys and the CPM index.
//  - Governorate shares approximate the Department of Statistics' population split. They add up to 63.5% central,
//    28.65% north and 8.0% south, against 63.3% / 28.6% / 8.1% published by the Higher Population Council (July 2025):
//    https://www.hpc.org.jo/sites/default/files/jordan_demographic_indicators_sheet_july._2025_0.pdf
//  - City shares are rough guesses.
//  - Meta's own region and city keys come from its Targeting Search API and need an access token, so these are simulator
//    keys: ISO 3166-2 codes ("JO-AM") like the existing "US-TX", and "city:jo-..." for cities.

export interface JordanPlace {
  googleId: number | null;
  /** Key on the simulated Meta side; null when Ads Manager would list it only as its governorate / city. */
  metaKey: string | null;
  name: string;
  nameAr: string;
  /** Google canonical name, exactly as in the CSV (comma, no space). */
  canonicalName: string | null;
  type: "Country" | "Governorate" | "City" | "Municipality";
  /** metaKey of the governorate. */
  parent: string | null;
  /** Share of Jordan's people (0-1). Assumption. */
  share: number;
  lat?: number;
  lng?: number;
}

const gov = (googleId: number, code: string, name: string, nameAr: string, share: number): JordanPlace => ({
  googleId, metaKey: `JO-${code}`, name: `${name} Governorate`, nameAr: `محافظة ${nameAr}`, canonicalName: `${name} Governorate,Jordan`, type: "Governorate", parent: "JO", share,
});
const city = (googleId: number | null, slug: string, name: string, nameAr: string, govName: string, govCode: string, share: number, lat: number, lng: number): JordanPlace => ({
  googleId, metaKey: `city:jo-${slug}`, name, nameAr, canonicalName: googleId === null ? null : `${name},${govName} Governorate,Jordan`, type: "City", parent: `JO-${govCode}`, share, lat, lng,
});

export const JORDAN_PLACES: readonly JordanPlace[] = [
  { googleId: 2400, metaKey: "JO", name: "Jordan", nameAr: "الأردن", canonicalName: "Jordan", type: "Country", parent: null, share: 1 },
  gov(9069818, "AM", "Amman", "العاصمة عمّان", 0.42),
  gov(9069823, "IR", "Irbid", "إربد", 0.185),
  gov(9069822, "AZ", "Zarqa", "الزرقاء", 0.143),
  gov(9069827, "MA", "Mafraq", "المفرق", 0.058),
  gov(9069819, "BA", "Balqa", "البلقاء", 0.052),
  gov(9069820, "KA", "Karak", "الكرك", 0.033),
  gov(9069817, "JA", "Jerash", "جرش", 0.025),
  gov(9069828, "MD", "Madaba", "مادبا", 0.02),
  gov(9069825, "AQ", "Aqaba", "العقبة", 0.02),
  gov(9069824, "AJ", "Ajloun", "عجلون", 0.0185),
  gov(9069826, "MN", "Ma'an", "معان", 0.017),
  gov(9069821, "AT", "Tafilah", "الطفيلة", 0.01),
  city(9197682, "amman", "Amman", "عمّان", "Amman", "AM", 0.38, 31.9539, 35.9106),
  city(1009022, "irbid", "Irbid", "إربد", "Irbid", "IR", 0.07, 32.5556, 35.85),
  city(null, "zarqa", "Zarqa", "الزرقاء", "Zarqa", "AZ", 0.065, 32.0728, 36.088),
  city(9215443, "russeifa", "Russeifa", "الرصيفة", "Zarqa", "AZ", 0.045, 32.0178, 36.0464),
  city(9249410, "ar-ramtha", "Ar-Ramtha", "الرمثا", "Irbid", "IR", 0.015, 32.5592, 36.0069),
  city(9208456, "aqaba", "Aqaba", "العقبة", "Aqaba", "AQ", 0.016, 29.532, 35.0063),
  city(9213453, "as-salt", "As-Salt", "السلط", "Balqa", "BA", 0.013, 32.0392, 35.7272),
  city(9228778, "madaba", "Madaba", "مادبا", "Madaba", "MD", 0.011, 31.716, 35.7939),
  city(null, "mafraq", "Mafraq", "المفرق", "Mafraq", "MA", 0.01, 32.3429, 36.208),
  city(null, "jerash", "Jerash", "جرش", "Jerash", "JA", 0.006, 32.2747, 35.8961),
  city(9234822, "ajloun", "Ajloun", "عجلون", "Ajloun", "AJ", 0.004, 32.3326, 35.7517),
  city(9245480, "maan", "Ma'an", "معان", "Ma'an", "MN", 0.005, 30.1962, 35.7341),
  city(9247744, "al-karak", "Al-Karak", "الكرك", "Karak", "KA", 0.004, 31.1853, 35.7048),
  city(9257220, "tafilah", "Tafilah", "الطفيلة", "Tafilah", "AT", 0.003, 30.8375, 35.6042),
  { googleId: 9253767, metaKey: null, name: "Greater Amman Municipality", nameAr: "أمانة عمّان الكبرى", canonicalName: "Greater Amman Municipality,Amman Governorate,Jordan", type: "Municipality", parent: "JO-AM", share: 0.38 },
];

/**
 * Adults (18+) reachable on Meta in Jordan: 5.45 million, Facebook's potential ad reach in late 2026 per DataReportal,
 * "Digital 2027: Jordan" (published 2026-11-05, https://datareportal.com/reports/digital-2027-jordan). A third-party
 * reading of Meta's planning tools, used only to size the simulated audience.
 */
export const JORDAN_META_ADULTS = 5_450_000;
/**
 * ASSUMPTION: Meta CPM in Jordan against the US average. Meta publishes no such index, and no neutral Jordan figure was found.
 * 0.2 is kept because it lands inside what is published nearby (read 2026-12-25): $1.50-$6.00 from one Jordan agency
 * (abulnazzal.com/en/blog/facebook-ads-cost-jordan), $1.62-$2.24 a month for all brands in the Middle East (Emplifi, Nov 2025 to
 * Sept 2026) and $1.81 in Egypt (Lebesgue, July 2026). Replace it in a campaign plan.
 */
export const JORDAN_CPM_INDEX = 0.2;
/**
 * Adult age split of Facebook users in Jordan, November 2026: NapoleonCat (data from Meta's marketing API, CC BY 4.0),
 * https://napoleoncat.com/stats/social-media-users-in-jordan/ read 2026-12-25. Rescaled to add up to 1.
 * Much younger than the US split in benchmarks.ts: 62% are under 35 against 34%.
 */
export const JORDAN_AGE_SHARE = { "18-24": 0.262, "25-34": 0.358, "35-44": 0.181, "45-54": 0.105, "55-64": 0.06, "65+": 0.034 } as const;
/** Women among Facebook users in Jordan, same source and date. */
export const JORDAN_FEMALE_SHARE = 0.466;
/** Each app's ad reach against JORDAN_META_ADULTS: Facebook 5.45M, Instagram 4.70M (DataReportal, Digital 2027: Jordan). */
export const JORDAN_PLATFORM_REACH = { facebook: 1, instagram: 0.86 } as const;

/**
 * Google Search cost per click in Jordan by business type, USD [low, high]. ONE AGENCY'S OWN FIGURES, not Google's: AlGurus,
 * "Google Ads cost in Jordan 2026" (updated 2026-10-14, "AlGurus campaign data", no sample size or period given),
 * https://algurus.com/google-ads-cost-in-jordan-2026-real-pricing-guide/ read 2026-12-25. A second Jordan agency gives other
 * numbers for the same trades, so treat them as a starting point and replace them with your own account's CPC.
 * `null` = no published range for the trade; the estimate then falls back to the US benchmark x JORDAN_CPM_INDEX.
 */
export const JORDAN_SEARCH_CPC: Record<string, readonly [number, number] | null> = {
  dtc_apparel: [0.1, 0.8], ecommerce_general: [0.1, 0.8], supplements: [0.1, 0.8], pet_subscription: [0.1, 0.8],
  restaurant: [0.1, 0.5], b2b_saas: [0.5, 2.5], online_course: [0.3, 1.5],
  mobile_app: null, home_services: null, mortgage: null, cleaning_service: null, local_general: null,
};
/** Middle of the published range on a log scale (prices spread by ratio, not by difference). */
export const jordanSearchCpc = (vertical: string): number | null => {
  const r = JORDAN_SEARCH_CPC[vertical];
  return r ? Math.round(Math.sqrt(r[0] * r[1]) * 100) / 100 : null;
};

/** ASSUMPTION: Google search demand in Jordan against the US. Only used when a non-Jordan brand targets Jordan. */
export const JORDAN_SEARCH_WEIGHT = 0.012;

const AR_BY_GOOGLE = new Map(JORDAN_PLACES.filter((p) => p.googleId !== null).map((p) => [p.googleId!, p.nameAr]));
const AR_BY_META = new Map(JORDAN_PLACES.filter((p) => p.metaKey !== null).map((p) => [p.metaKey!, p.nameAr]));
/** Arabic search aliases (labels stay in English, like the rest of the UI). */
/** iPhone share of phones and tablets in Jordan, StatCounter, August 2026: https://gs.statcounter.com/os-market-share/mobile/jordan */
export const JORDAN_IOS_SHARE = 0.239;
export const isJordanGoogleId = (id: number): boolean => AR_BY_GOOGLE.has(id);
export const arabicNameOfGoogleGeo = (id: number): string | undefined => AR_BY_GOOGLE.get(id);
export const arabicNameOfMetaLocation = (key: string): string | undefined => AR_BY_META.get(key);

const km = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const rad = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
};

/** A dropped pin counts as Jordan when it is within 25 km of a listed Jordan city (no border data is bundled). */
export const isJordanPoint = (lat: number, lng: number): boolean => JORDAN_PLACES.some((p) => p.lat !== undefined && km(lat, lng, p.lat, p.lng!) <= 25);

/**
 * Rough share of Jordan's people inside a circle. SIM MODEL: each city's people are spread evenly over a disc sized at
 * 8,000 people per square km, so a small circle in Amman takes part of the city instead of all or nothing.
 */
export function jordanShareInRadius(lat: number, lng: number, radiusKm: number): number {
  let share = 0;
  for (const p of JORDAN_PLACES) {
    if (p.type !== "City" || p.lat === undefined) continue;
    const cityKm = Math.sqrt((p.share * 11_900_000) / 8_000 / Math.PI);
    const d = km(lat, lng, p.lat, p.lng!);
    if (d >= cityKm + radiusKm) continue;
    const inside = d + Math.min(cityKm, radiusKm) <= Math.max(cityKm, radiusKm) ? 1 : (cityKm + radiusKm - d) / (2 * Math.min(cityKm, radiusKm));
    share += p.share * Math.min(1, (radiusKm / cityKm) ** 2) * inside;
  }
  return Math.min(1, share);
}

/**
 * Ramadan 1, Eid al-Fitr 1 and Eid al-Adha 1 by Gregorian year, from the Umm al-Qura calendar (computed once and stored, so
 * every machine gets the same dates). Jordan announces the real start after the moon sighting, so it can be a day off: for
 * 2027 the expected dates are 8 February and 9 or 10 March (https://blog.wego.com/ramadan-in-jordan/, 2026-04-21).
 */
const HIJRI: Array<[ramadan: string, fitr: string, adha: string]> = [
  ["2025-03-01", "2025-03-30", "2025-06-06"], ["2026-02-18", "2026-03-20", "2026-05-27"], ["2027-02-08", "2027-03-09", "2027-05-16"],
  ["2028-01-28", "2028-02-26", "2028-05-05"], ["2029-01-16", "2029-02-14", "2029-04-24"], ["2030-01-05", "2030-02-04", "2030-04-13"],
  ["2030-12-26", "2031-01-24", "2031-04-02"], ["2031-12-16", "2032-01-14", "2032-03-22"],
];

const plus = (date: string, n: number): string => new Date(Date.parse(date + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);

/**
 * Jordan's retail year, in place of the US calendar in benchmarks.ts. The dates are real; every multiplier is an ASSUMPTION
 * for practice (no published Jordan figures were found). Same units as retailCalendar(): 1 = an ordinary day.
 */
export function jordanCalendar(date: string): { cost: number; demand: number; events: string[] } {
  const day = (cost: number, demand: number, ...events: string[]) => ({ cost, demand, events });
  const within = (from: string, to: string) => date >= from && date <= to;
  for (const [ramadan, fitr, adha] of HIJRI) {
    if (within(plus(ramadan, -14), plus(ramadan, -1))) return day(1.1, 1.12, "Getting ready for Ramadan");
    if (within(ramadan, plus(fitr, -11))) return day(1.12, 1.02, "Ramadan");
    if (within(plus(fitr, -10), plus(fitr, -1))) return day(1.35, 1.4, "Ramadan", "Eid al-Fitr shopping");
    if (within(fitr, plus(fitr, 3))) return day(0.92, 0.7, "Eid al-Fitr");
    if (within(plus(adha, -10), plus(adha, -1))) return day(1.15, 1.18, "Eid al-Adha shopping");
    if (within(adha, plus(adha, 3))) return day(0.92, 0.72, "Eid al-Adha");
  }
  const y = Number(date.slice(0, 4));
  // White Friday: the week of the fourth Friday of November.
  const firstFriday = 1 + ((5 - new Date(Date.UTC(y, 10, 1)).getUTCDay() + 7) % 7);
  const white = `${y}-11-${String(firstFriday + 21).padStart(2, "0")}`;
  if (date === white) return day(1.5, 1.9, "White Friday");
  if (within(plus(white, -4), plus(white, 3))) return day(1.3, 1.4, "White Friday week");
  if (within(`${y}-03-14`, `${y}-03-21`)) return day(1.06, 1.15, "Mother's Day shopping (March 21)");
  if (within(`${y}-08-15`, `${y}-09-05`)) return day(1.08, 1.12, "Back to school");
  return day(1, 1);
}

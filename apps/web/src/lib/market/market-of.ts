import { JORDAN_PLACES } from "@paperbid/engine/market";

/** Country and language a business sells in, from its keyword market. */
export function marketOf(brand: { google?: unknown } | null | undefined): { country: "JO" | "US"; language: "ar" | "en" } {
  const code = (brand?.google as { locationCode?: number } | undefined)?.locationCode;
  return code !== undefined && JORDAN_PLACES.some((p) => p.googleId === code) ? { country: "JO", language: "ar" } : { country: "US", language: "en" };
}

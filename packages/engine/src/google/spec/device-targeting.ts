// Campaign device targeting for Display, Video and Demand Gen: device types, operating systems, device brands,
// carriers and Wi-Fi. Added in this fork, 2026-12-25.
// Sources: https://support.google.com/google-ads/answer/1722028 (which campaign types, TV screens on Display and Video
// only) and https://support.google.com/google-ads/answer/7101715 (operating systems, device models, carriers whatever
// the connection, Wi-Fi traffic = everyone on Wi-Fi whatever their carrier).
import { JORDAN_IOS_SHARE } from "../../market/jordan.ts";
import type { Device, GoogleCampaignType, GoogleDeviceTargeting } from "../types.ts";

export const DEVICE_TARGETING_TYPES: readonly GoogleCampaignType[] = ["DISPLAY", "VIDEO", "DEMAND_GEN"];

/**
 * Share of phones and tablets per operating system. Jordan: StatCounter, August 2026
 * (https://gs.statcounter.com/os-market-share/mobile/jordan). Elsewhere an even split: ASSUMPTION.
 */
const OS_SHARE = { JO: { ANDROID: 1 - JORDAN_IOS_SHARE, IOS: JORDAN_IOS_SHARE }, other: { ANDROID: 0.5, IOS: 0.5 } } as const;

export const MOBILE_OPERATING_SYSTEMS = [
  { id: "ANDROID", label: "Android" },
  { id: "IOS", label: "iOS" },
] as const;

/** Brands instead of single models. The share inside each operating system is an ASSUMPTION, not published data. */
export const DEVICE_BRANDS = [
  { id: "APPLE", label: "Apple", os: "IOS", share: 1 },
  { id: "SAMSUNG", label: "Samsung", os: "ANDROID", share: 0.45 },
  { id: "XIAOMI", label: "Xiaomi", os: "ANDROID", share: 0.18 },
  { id: "HUAWEI", label: "Huawei", os: "ANDROID", share: 0.12 },
  { id: "HONOR", label: "Honor", os: "ANDROID", share: 0.08 },
  { id: "OPPO", label: "Oppo", os: "ANDROID", share: 0.05 },
  { id: "INFINIX", label: "Infinix", os: "ANDROID", share: 0.04 },
] as const;

/**
 * Jordan's three mobile operators with Google's carrier criterion ids, from the official table
 * https://developers.google.com/static/google-ads/api/data/tables/mobilecarriers.csv (read 2026-12-25). Equal shares
 * are an ASSUMPTION.
 */
export const JORDAN_CARRIERS = [
  { id: "JO_ZAIN", criterionId: 72460, label: "Zain (Jordan)", share: 1 / 3 },
  { id: "JO_ORANGE", criterionId: 72462, label: "Orange (Jordan)", share: 1 / 3 },
  { id: "JO_UMNIAH", criterionId: 72461, label: "Umniah (Jordan)", share: 1 / 3 },
] as const;
export const WIFI_NETWORK = "WIFI";
/** ASSUMPTION: share of phone and tablet impressions on Wi-Fi. */
const WIFI_SHARE = 0.6;

/** Share of Display, Video and Demand Gen impressions per device type (simulator model). */
const DEVICE_SHARE: Record<Device, number> = { MOBILE: 0.7, DESKTOP: 0.2, TABLET: 0.06, CONNECTED_TV: 0.04 };

/** Share of phones and tablets that match the operating system, brand and network choices (0 to 1). */
export function mobileMatchShare(t: GoogleDeviceTargeting, jordan: boolean): number {
  const os = jordan ? OS_SHARE.JO : OS_SHARE.other;
  const osOn = (id: "ANDROID" | "IOS") => !t.operatingSystems.length || t.operatingSystems.includes(id);
  const hardware = t.brands.length
    ? DEVICE_BRANDS.reduce((a, b) => a + (t.brands.includes(b.id) && osOn(b.os) ? os[b.os] * b.share : 0), 0)
    : (osOn("ANDROID") ? os.ANDROID : 0) + (osOn("IOS") ? os.IOS : 0);
  if (!t.networks.length) return hardware;
  const carriers = jordan ? JORDAN_CARRIERS.reduce((a, c) => a + (t.networks.includes(c.id) ? c.share : 0), 0) : 0;
  const network = 1 - (1 - (t.networks.includes(WIFI_NETWORK) ? WIFI_SHARE : 0)) * (1 - carriers);
  return hardware * network;
}

/** What is left of each device type after targeting, as shares of all impressions. null targeting = everything. */
export function deviceShares(t: GoogleDeviceTargeting | null | undefined, jordan: boolean): Record<Device, number> {
  if (!t) return DEVICE_SHARE;
  const on = (d: Device) => !t.devices.length || t.devices.includes(d);
  const mobile = mobileMatchShare(t, jordan);
  return {
    MOBILE: on("MOBILE") ? DEVICE_SHARE.MOBILE * mobile : 0,
    DESKTOP: on("DESKTOP") ? DEVICE_SHARE.DESKTOP : 0,
    TABLET: on("TABLET") ? DEVICE_SHARE.TABLET * mobile : 0,
    CONNECTED_TV: on("CONNECTED_TV") ? DEVICE_SHARE.CONNECTED_TV : 0,
  };
}

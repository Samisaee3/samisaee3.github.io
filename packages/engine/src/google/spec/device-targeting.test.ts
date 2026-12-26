import { test } from "node:test";
import assert from "node:assert/strict";
import { advance } from "../../core/engine.ts";
import { addMediaCampaign, workspaceWithGoogle } from "../delivery/fixtures.ts";
import { deviceShares, mobileMatchShare } from "./device-targeting.ts";

const none = { devices: [], operatingSystems: [], brands: [], networks: [] };
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);

test("shares: no limit keeps everyone, each choice narrows, Jordan uses its own operating system split", () => {
  near(mobileMatchShare(none, true), 1);
  near(mobileMatchShare({ ...none, operatingSystems: ["ANDROID"] }, true), 0.761);
  near(mobileMatchShare({ ...none, brands: ["APPLE"] }, true), 0.239);
  near(mobileMatchShare({ ...none, networks: ["JO_ZAIN", "JO_ORANGE", "JO_UMNIAH"] }, true), 1);
  // Wi-Fi traffic adds everyone on Wi-Fi, whatever the carrier.
  assert.ok(mobileMatchShare({ ...none, networks: ["JO_ZAIN", "WIFI"] }, true) > mobileMatchShare({ ...none, networks: ["JO_ZAIN"] }, true));
  near(mobileMatchShare({ ...none, networks: ["JO_ZAIN"] }, false), 0);
  assert.deepEqual(deviceShares({ ...none, devices: ["DESKTOP"] }, true), { MOBILE: 0, DESKTOP: 0.2, TABLET: 0, CONNECTED_TV: 0 });
});

test("delivery: a targeted campaign reports only its devices, and an impossible carrier serves nothing", () => {
  const run = (deviceTargeting: Parameters<typeof deviceShares>[0]) => {
    const { state, customerId } = workspaceWithGoogle({ seed: 22 });
    const d = addMediaCampaign(state, customerId, "DISPLAY");
    state.google.campaigns[d.campaignId]!.deviceTargeting = deviceTargeting;
    const s = advance(state, 72);
    const devices = new Set(s.stats.flatMap((r) => (r.segment?.device ? [r.segment.device] : [])));
    return { devices: [...devices].sort(), impressions: s.stats.filter((r) => (r.keys?.grain ?? "base") === "base" && !r.segment).reduce((a, r) => a + (r.metrics.impressions ?? 0), 0) };
  };
  assert.ok(run(null).devices.length > 1);
  const tablet = run({ ...none, devices: ["TABLET"] });
  assert.deepEqual(tablet.devices, ["TABLET"]);
  assert.ok(tablet.impressions > 0);
  assert.equal(run({ ...none, devices: ["MOBILE"], networks: ["JO_ZAIN"] }).impressions, 0, "a Jordan carrier has no users in a US market");
});

// Compares the options this simulator knows with the platforms' own open API definitions, and prints Markdown.
//
//   node scripts/spec-coverage.mjs --google <folder> --meta <folder> > docs/COVERAGE.md
//
// --google  the unpacked `google-ads` package from PyPI (Apache-2.0)
// --meta    a clone of https://github.com/facebook/facebook-business-sdk-codegen. Its license only covers use with Meta's
//           own services, so never copy its files into this repository. This script only reads value names to count them.
//
// It is a text search: a value counts as known when its exact name appears in the simulator's code. A known name isn't
// proof that it works like the real platform, and a missing one may be retired, regional or API-only. Use it to find
// gaps, then check the current UI or Help Center before building anything.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (n) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : null);
const [google, meta] = [arg("--google"), arg("--meta")];
if (!google && !meta) {
  console.error("Usage: node scripts/spec-coverage.mjs --google <folder> --meta <folder>");
  process.exit(2);
}
const words = (...dirs) => {
  const out = new Set();
  for (const d of dirs)
    for (const f of readdirSync(join(root, d), { recursive: true }))
      if (/\.tsx?$/.test(f) && !/\.test\.|node_modules/.test(f)) for (const w of readFileSync(join(root, d, f), "utf8").match(/[A-Za-z][A-Za-z0-9_]+/g) ?? []) out.add(w);
  return out;
};
const table = (title, rows) => {
  const total = rows.reduce((n, r) => n + r.all.length, 0);
  const missing = rows.reduce((n, r) => n + r.missing.length, 0);
  console.log(`\n## ${title}: ${total - missing} of ${total} (${Math.round((100 * (total - missing)) / total)}%)\n\n| Option list | Known | Not found |\n|---|---|---|`);
  for (const r of rows) console.log(`| ${r.name} | ${r.all.length - r.missing.length}/${r.all.length} | ${r.missing.map((x) => `\`${x}\``).join(", ")} |`);
};
console.log("# Option coverage against the official API definitions\n\nMade by `scripts/spec-coverage.mjs`. Read the notes at the top of that file before using the numbers.");

if (google) {
  const base = join(google, "google/ads/googleads");
  const v = readdirSync(base).filter((x) => /^v\d+$/.test(x)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))).at(-1);
  const known = words("packages/engine/src/google", "packages/engine/src/compat/google", "packages/engine/src/policy", "apps/web/src/components/google");
  const lists = "advertising_channel_type advertising_channel_sub_type bidding_strategy_type ad_type asset_type asset_field_type criterion_type campaign_primary_status_reason ad_group_type conversion_action_type conversion_action_category recommendation_type keyword_match_type call_to_action_type experiment_type audience_insights_dimension user_list_type attribution_model positive_geo_target_type target_impression_share_location proximity_radius_units price_extension_type promotion_extension_occasion lead_form_field_user_input_type lead_form_call_to_action_type ad_network_type simulation_type shared_set_type change_event_resource_type brand_safety_suitability placement_type demand_gen_channel_strategy frequency_cap_event_type".split(" ");
  const rows = lists.map((name) => ({ name, file: join(base, v, "enums/types", `${name}.py`) })).filter((x) => existsSync(x.file)).map(({ name, file }) => {
    const all = [...readFileSync(file, "utf8").matchAll(/^ {8}([A-Z][A-Z0-9_]+) = \d+/gm)].map((m) => m[1]).filter((x) => x !== "UNSPECIFIED" && x !== "UNKNOWN");
    return { name, all, missing: all.filter((x) => !known.has(x)) };
  });
  table(`Google Ads API ${v}`, rows);
}

if (meta) {
  const known = new Set([...words("packages/engine/src/meta", "packages/engine/src/compat/meta", "apps/web/src/components/meta", "apps/web/src/lib/meta")].map((x) => x.toLowerCase()));
  const specs = join(meta, "api_specs/specs");
  const want = /^(Campaign_bid_strategy|AdSet_(billing_event|optimization_goal|bid_strategy)|AdCreative_(call_to_action_type|object_type)|Ad_(configured|effective)_status|AdRule(EvaluationSpec|ExecutionSpec|Filters|Trigger)_|Targeting_device|CustomConversion_custom_event)/;
  const enums = JSON.parse(readFileSync(join(specs, "enum_types.json"), "utf8")).filter((e) => want.test(e.name) && e.values);
  table("Meta Marketing API values", enums.map((e) => {
    const all = e.values.filter((x) => x !== "UNKNOWN" && x !== "DEFAULT");
    return { name: e.name, all, missing: all.filter((x) => !known.has(x.toLowerCase())) };
  }));
  const camel = (x) => x.replace(/_/g, "");
  table("Meta Marketing API fields", ["Campaign", "AdSet", "Ad", "AdCreative", "Targeting"].map((name) => {
    const all = JSON.parse(readFileSync(join(specs, `${name}.json`), "utf8")).fields.map((f) => f.name);
    return { name, all, missing: all.filter((x) => !known.has(x) && !known.has(camel(x))) };
  }));
}

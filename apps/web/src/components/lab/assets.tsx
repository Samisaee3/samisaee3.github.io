"use client";
// Upload real product photos and finished designs, and see them inside the simulated ads before anything is launched.

import { useMemo, useRef, useState } from "react";
import { Trash2, Upload } from "lucide-react";
import { plans, type SimState } from "@paperbid/engine";
import { Badge, Button, Select, toast } from "@/components/ui";
import { aspectLabel, prepareImage } from "@/lib/meta/create/media";
import { AdPreview, type AdPreviewProps } from "@/components/meta/create/ad-preview";
import { MetaThemeStyles } from "@/components/meta/manage/ui/theme";
import { GoogleTheme } from "@/components/google/shell/theme";
import { DisplayAdPreview, FeedAdPreview, SearchAdPreview } from "@/components/google/editors/previews";
import type { SimImage } from "@/components/google/create/lib/engine";
import { LabPanel, usePlanRun, type Plan } from "./campaign-lab";

type Asset = Plan["assets"][number];
const PLACEHOLDER = { src: "/brands/_generic/not-uploaded-square.svg", width: 1200, height: 1200 };
const GOOGLE_FIELD = { MARKETING_IMAGE: "Google أفقي 1.91:1", SQUARE_MARKETING_IMAGE: "Google مربع 1:1", PORTRAIT_MARKETING_IMAGE: "Google عمودي 4:5", LOGO: "شعار Google" } as const;

export function LabAssets({ plan, state }: { plan: Plan; state: SimState }) {
  const run = usePlanRun();
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    for (const f of files) {
      try {
        const p = await prepareImage(f);
        const r = await run<{ id: string }>("plan.addAsset", { planId: plan.id, asset: { name: p.name, role: "design", src: p.src, width: p.width, height: p.height, bytes: p.bytes } });
        if (r) setPreviewId(r.id);
      } catch (e) {
        toast({ variant: "error", title: f.name, description: (e as Error).message });
      }
    }
    if (file.current) file.current.value = "";
    setBusy(false);
  };
  const pictures = plan.assets.filter((a) => a.role !== "logo");
  const shown = pictures.find((a) => a.id === previewId) ?? pictures[0];
  return (
    <LabPanel
      id="lab-assets"
      title="أصول المنتج والتصاميم"
      aside={
        <>
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" multiple className="sr-only" aria-label="اختر صوراً" tabIndex={-1} onChange={(e) => void onFiles(e.target.files)} />
          <Button size="sm" variant="primary" loading={busy} disabled={plan.assets.length >= plans.MAX_ASSETS} icon={<Upload className="size-4" aria-hidden="true" />} onClick={() => file.current?.click()}>
            ارفع صوراً
          </Button>
        </>
      }
    >
      <p className="max-w-[70ch] text-sm text-ps-ink-2">
        تبقى الصور في مساحة عملك المحلية، وتُحفظ منها نسخة مضغوطة للمعاينة. {plan.assets.length === 0 && "لا يوجد أصل مرفوع، لذلك تظهر في الإعلانات صورة بديلة مكتوب عليها أنها ليست أصلاً معتمداً."}
      </p>
      {plan.assets.length > 0 && (
        <ul className="mt-4 divide-y divide-ps-rule border-y border-ps-rule">
          {plan.assets.map((a) => (
            <AssetRow key={a.id} plan={plan} asset={a} current={a.id === shown?.id} onPreview={() => setPreviewId(a.id)} />
          ))}
        </ul>
      )}
      <Previews plan={plan} state={state} asset={shown} />
    </LabPanel>
  );
}

function AssetRow({ plan, asset: a, current, onPreview }: { plan: Plan; asset: Asset; current: boolean; onPreview: () => void }) {
  const run = usePlanRun();
  const g = plans.googleFieldFor(a);
  const update = (patch: object) => void run("plan.updateAsset", { planId: plan.id, assetId: a.id, ...patch });
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={a.src} alt="" className="size-14 rounded border border-ps-rule object-contain" />
      <div className="min-w-40 flex-1">
        <p dir="auto" className="truncate text-sm font-medium">{a.name}</p>
        <p className="ps-tnum text-xs text-ps-ink-3">
          <bdi dir="ltr">
            {a.width}×{a.height}
          </bdi>
          {" · "}
          <bdi dir="ltr">{aspectLabel(a.width, a.height)}</bdi>
        </p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {a.role !== "logo" && <Badge tone={plans.fitsMeta(a) ? "info" : "warn"}>{plans.fitsMeta(a) ? "تصلح لـ Meta" : "أصغر من 600×600 لـ Meta"}</Badge>}
          <Badge tone={g ? "info" : "warn"}>{g ? GOOGLE_FIELD[g] : "المقاس غير مقبول في Google"}</Badge>
        </div>
      </div>
      <Select aria-label={`نوع ${a.name}`} className="w-36" value={a.role} onChange={(e) => update({ role: e.target.value })} options={[{ value: "design", label: "تصميم جاهز" }, { value: "product", label: "صورة منتج" }, { value: "logo", label: "شعار" }]} />
      <label className="flex min-h-9 items-center gap-2 text-sm">
        <input type="checkbox" checked={a.approval === "confirmed_by_user"} onChange={(e) => update({ approval: e.target.checked ? "confirmed_by_user" : "unconfirmed" })} />
        أؤكد أنه معتمد
      </label>
      {a.role !== "logo" && (
        <Button size="sm" variant="secondary" aria-pressed={current} onClick={onPreview}>
          {current ? "معروض" : "عاين"}
        </Button>
      )}
      <Button size="sm" variant="ghost" aria-label={`احذف ${a.name}`} icon={<Trash2 className="size-4" aria-hidden="true" />} onClick={() => void run("plan.removeAsset", { planId: plan.id, assetId: a.id })} />
    </li>
  );
}

const PLAN_ACCOUNT = "act_plan_preview";

function Previews({ plan, state, asset }: { plan: Plan; state: SimState; asset: Asset | undefined }) {
  const i = plan.inputs;
  const pic = asset ?? PLACEHOLDER;
  const logo = plan.assets.find((a) => a.role === "logo");
  // The Meta preview reads pictures and names from a workspace, so give it one that holds this plan's ad. Nothing is saved.
  const previewState = useMemo(() => {
    const image = { hash: "plan", accountId: PLAN_ACCOUNT, name: "", src: pic.src, width: pic.width, height: pic.height, bytes: 1, createdAt: state.now, generated: false, appeal: 0.5 };
    return {
      ...state,
      accounts: { ...state.accounts, [PLAN_ACCOUNT]: { brandId: "plan" } },
      brands: { ...state.brands, plan: { id: "plan", name: i.brandName, website: i.website, identity: { pageName: i.brandName, logo: logo?.src ?? PLACEHOLDER.src } } },
      meta: { ...state.meta, images: { ...state.meta.images, plan: image } },
    } as unknown as SimState;
  }, [state, pic.src, pic.width, pic.height, i.brandName, i.website, logo?.src]);
  const creative = {
    format: "SINGLE", media: [{ kind: "image", id: "plan" }], primaryTexts: i.meta.primaryTexts, headlines: i.meta.headlines, descriptions: i.meta.descriptions, callToAction: i.meta.callToAction,
    destination: { type: "WEBSITE", url: i.website, displayLink: null },
  } as unknown as NonNullable<AdPreviewProps["creative"]>;
  const image = (a: { src: string; width: number; height: number }): SimImage => ({ width: a.width, height: a.height, fileSizeBytes: 1, mimeType: "image/png", alt: "", placeholder: { background: "#eee", foreground: "#333", glyph: "" }, dataUrl: a.src });
  const g = { headline: i.google.headlines[0]!, description: i.google.descriptions[0]!, businessName: i.brandName, image: image(pic), logo: logo ? image(logo) : null };
  const frame = (label: string, node: React.ReactNode) => (
    <figure className="min-w-0">
      <figcaption className="mb-2 text-xs text-ps-ink-3">{label}</figcaption>
      <div dir="ltr" className="flex justify-center overflow-x-auto rounded-lg bg-[#eceff2] p-4">
        {node}
      </div>
    </figure>
  );
  return (
    <div className="mt-5" data-testid="plan-previews">
      <h3 className="text-sm font-semibold">معاينة داخل الإعلان</h3>
      <p className="mt-1 text-xs text-ps-ink-3">معاينات المحاكي تقريبية، والقص الفعلي يختلف بين مواضع العرض.</p>
      <MetaThemeStyles />
      <div className="meta-ui mt-3 grid gap-4 lg:grid-cols-2">
        {frame("Meta: Facebook Feed", <AdPreview accountId={PLAN_ACCOUNT} creative={creative} previewState={previewState} placement="facebook:feed" />)}
        {frame("Meta: Instagram Stories", <AdPreview accountId={PLAN_ACCOUNT} creative={creative} previewState={previewState} placement="instagram:story" size="sm" />)}
      </div>
      <GoogleTheme className="mt-4 grid gap-4 lg:grid-cols-2">
        {i.google.type === "SEARCH" ? (
          <>
            {frame("Google Search", <SearchAdPreview headlines={i.google.headlines.slice(0, 3)} descriptions={i.google.descriptions.slice(0, 2)} finalUrl={i.website} businessName={i.brandName} logo={g.logo} />)}
            {frame("Google: التصميم في شبكة العرض (للمعاينة فقط في حملة Search)", <DisplayAdPreview {...g} variant="square" />)}
          </>
        ) : (
          <>
            {frame("Google Demand Gen: YouTube", <FeedAdPreview surface="YouTube" {...g} />)}
            {frame("Google Demand Gen: Discover", <FeedAdPreview surface="Discover" {...g} />)}
          </>
        )}
      </GoogleTheme>
    </div>
  );
}

"use client";
// /start: one press sets up a Jordanian practice business with both ad accounts, for people who don't read English setup forms.
// The same commands as /onboarding, which stays one link away for a business of your own.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { startLesson } from "@/components/academy/store";
import { buildEstimatedBrand } from "@/lib/market/byo";
import { writeLive } from "@/lib/sim/live-clock";
import { useSim } from "@/lib/sim/provider";

const JORDAN = 2400;
const FUNDS = 5_000;
/** Made-up businesses. The average sale is an example in US dollars, like every amount in the simulator. */
const SAMPLES = [
  { id: "shop", title: "متجر سماعات", about: "بيع عبر الموقع مع توصيل", vertical: "other", aov: 35, description: "سماعات لاسلكية مع توصيل لكل المحافظات", seedKeywords: ["سماعات لاسلكية", "سماعات بلوتوث", "سماعات رياضية"] },
  { id: "clinic", title: "عيادة أسنان", about: "حجوزات ومكالمات", vertical: "local_services", aov: 120, description: "عيادة أسنان في عمّان للتنظيف والتبييض والتقويم", seedKeywords: ["دكتور اسنان", "تبييض اسنان", "تقويم اسنان"] },
  { id: "courses", title: "مركز لغات", about: "تسجيل طلاب عبر نموذج أو واتساب", vertical: "education", aov: 90, description: "دورات لغة إنجليزية ومحادثة للكبار والطلاب", seedKeywords: ["دورة انجليزي", "تعلم محادثة انجليزي", "دورات لغات"] },
  { id: "perfume", title: "متجر عطور", about: "هدايا ومواسم مثل العيد", vertical: "beauty", aov: 45, description: "عطور رجالية ونسائية وهدايا مع تغليف وتوصيل", seedKeywords: ["عطور رجالية", "عطور نسائية", "هدايا عطور"] },
] as const;

const fromAnotherDay = (now: string) => Math.abs(Date.now() - new Date(now).getTime()) > 86_400_000;
const followRealTime = (id: string, now: string) => writeLive(id, { real: Date.now(), sim: new Date(now).getTime() });

export function QuickStart() {
  const { state, client, dispatch } = useSim();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<string | null>(null);
  const accounts = state ? Object.values(state.accounts).length : 0;

  const create = async (x: (typeof SAMPLES)[number]) => {
    if (!state || busy) return;
    setBusy(x.id);
    setError(null);
    try {
      // Work already in this browser stays: a workspace with accounts, or one from another day, isn't touched.
      if (accounts || fromAnotherDay(state.now)) await client.createWorkspace({ name: x.title });
      else await dispatch({ type: "workspace.rename", payload: { name: x.title } });
      const brand = buildEstimatedBrand({ name: x.title, website: "https://example.com", description: x.description, vertical: x.vertical, aov: x.aov, seedKeywords: [...x.seedKeywords], locationCode: JORDAN });
      const run = async (type: string, payload: unknown) => {
        const r = await dispatch<{ id: string }>({ type, payload });
        if (!r.ok) throw new Error(r.error?.message);
        return r;
      };
      const added = await run("brand.add", { brand });
      const brandId = added.data?.id ?? Object.keys(added.state.brands).at(-1);
      await run("account.create", { platform: "meta", name: x.title, brandId, startingFunds: FUNDS });
      const last = await run("account.create", { platform: "google", name: x.title, brandId, startingFunds: FUNDS });
      // First steps go smoothly; planned platform glitches can be turned on later in Settings.
      await run("settings.update", { chaosLevel: 0 });
      followRealTime(last.state.id, last.state.now);
      setMade(x.title);
    } catch {
      setError("لم يكتمل التجهيز. حدّث الصفحة وجرّب مرة أخرى.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <main className="ps-surface flex-1" lang="ar" dir="rtl">
      <div className="mx-auto w-full max-w-[46rem] px-4 pb-20 pt-10 sm:px-6">
        {made ? (
          <section aria-labelledby="made">
            <h1 id="made" className="text-3xl font-bold">
              جاهز: {made}
            </h1>
            <p className="mt-3 max-w-[60ch] leading-loose text-ps-ink-2">
              عندك حساب Google Ads وحساب Meta Ads، في كل واحد 5,000 دولار تجريبية. الأسماء والأزرار هناك بالإنجليزية كما في المنصتين الحقيقيتين، ولوحة الدرس تشرحها بالعربية وأنت تعمل.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                variant="primary"
                size="lg"
                onClick={() => {
                  startLesson("g1");
                  router.push("/google/aw/campaigns/new");
                }}
              >
                ابدأ الدرس الأول
              </Button>
              <ButtonLink href="/google/aw/campaigns" size="lg">
                افتح Google Ads
              </ButtonLink>
              <ButtonLink href="/meta/adsmanager/manage/campaigns" size="lg">
                افتح Meta Ads
              </ButtonLink>
            </div>
            <h2 className="mt-10 text-lg font-semibold">بعد نشر أول حملة</h2>
            <p className="mt-2 max-w-[60ch] leading-loose text-ps-ink-2">
              الإعلان يحتاج مراجعة ثم وقتاً ليظهر. اضغط <bdi className="font-semibold">+1d</bdi> في الشريط العلوي لتمرّر يوماً، أو <bdi className="font-semibold">+1w</bdi> لأسبوع، ثم شاهد النتائج.
            </p>
          </section>
        ) : (
          <>
            <h1 className="text-3xl font-bold">اختر نشاطاً تتدرب عليه</h1>
            <p className="mt-3 max-w-[60ch] leading-loose text-ps-ink-2">أنشطة خيالية في السوق الأردني. اضغط واحداً ليُفتح لك حساب Google Ads وحساب Meta Ads بمال تجريبي.</p>
            {accounts > 0 && <p className="mt-3 max-w-[60ch] text-sm leading-relaxed text-ps-ink-2">عملك السابق يبقى محفوظاً. يُفتح النشاط الجديد في مساحة عمل مستقلة، وتتنقل بينها من القائمة العلوية.</p>}
            <ul className="mt-6 divide-y divide-ps-rule overflow-hidden rounded-xl border border-ps-rule bg-ps-card">
              {SAMPLES.map((x) => (
                <li key={x.id} className="flex items-center gap-4 px-4 py-4 sm:px-5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-semibold">{x.title}</span>
                    <span className="block text-ps-ink-2">{x.about}</span>
                  </span>
                  <Button loading={busy === x.id} disabled={!state || (!!busy && busy !== x.id)} onClick={() => void create(x)} aria-label={`ابدأ: ${x.title}`}>
                    ابدأ
                  </Button>
                </li>
              ))}
            </ul>
            {error && (
              <p role="alert" className="mt-4 rounded-md border border-ps-alert/40 bg-ps-alert-soft px-3 py-2">
                {error}
              </p>
            )}
            <p className="mt-6 leading-loose text-ps-ink-2">
              عندك نشاط حقيقي تريد التدرب عليه؟{" "}
              <Link href="/onboarding" className="ps-focus font-semibold text-ps-primary underline">
                أدخل بياناته بنفسك
              </Link>{" "}
              (النموذج بالإنجليزية، ولا يُرسل شيء خارج جهازك).
            </p>
          </>
        )}
      </div>
    </main>
  );
}

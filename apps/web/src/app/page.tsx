// Public landing page (Arabic). The table is the engine's own sample model; the picture is the simulator itself.
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { simulate } from "@paperbid/engine";
import { PublicPage } from "@/components/marketing/chrome";
import { Demonstration } from "@/components/marketing/demonstration";
import { StartButton } from "@/components/marketing/start";
import { ButtonLink } from "@/components/ui/button";
import { LESSONS } from "@/lib/academy/lessons";
import { COURSES } from "@/lib/learning/content";
import { HOME_DESCRIPTION, HOME_TITLE, share } from "@/lib/seo";
import shot from "../../public/simulator.png";

export const metadata: Metadata = { title: { absolute: HOME_TITLE }, ...share({ title: HOME_TITLE, description: HOME_DESCRIPTION, path: "/" }) };

const SAMPLE = simulate({ platform: "meta", dailyBudget: 20, days: 28, baseCpm: 2.4, ctr: 0.012, cvr: 0.03, seed: 7 }).map(({ day, spend, conversions, learning }) => ({ day, spend, conversions, learning }));

const lessons = COURSES.reduce((a, c) => a + c.units.reduce((b, u) => b + u.lessons.length, 0), 0);
const cases = COURSES.reduce((a, c) => a + c.cases.length, 0);
const PLACES = [
  { href: "/academy/paths", title: "المسارات", body: `${lessons} درساً في ستة مسارات: جوجل، وميتا، وتيك توك وسناب، وSEO، وإدارة السوشال، والميديا باير. كل درس موقف مع عميل، تقرر فيه وتعرف السبب.` },
  { href: "/google/aw/campaigns", title: "محاكي Google Ads", body: "Search وPerformance Max وDemand Gen وVideo وDisplay وShopping وApp. مع الكلمات المفتاحية ومحاكي العروض والتجارب." },
  { href: "/meta/adsmanager/manage/campaigns", title: "محاكي Meta Ads", body: "كل أهداف الحملات، والجماهير، والنماذج الفورية، والكتالوج، واختبارات A/B، ومراجعة الإعلان ورفضه." },
  { href: "/simulators", title: "مهام داخل المحاكي", body: `${LESSONS.length} مهمة: لوحة عربية تشرح الخطوة وتدلّك على الزر وتتأكد من حسابك أنك أنجزتها.` },
  { href: "/academy/cases", title: "حالات للتشخيص", body: `${cases} مشكلة عملاء بأرقامها: إنفاق يطير، وتحويلات منفوخة، وطلبات توقفت فجأة.` },
  { href: "/seo", title: "مختبر SEO", body: "أصلح صفحات تجريبية أو افحص صفحتك، وشاهد كيف تظهر في نتائج البحث." },
  { href: "/planner", title: "مخطط المحتوى", body: "رتّب منشورات حساباتك على تقويم يعرف حدود كل شبكة، وصدّرها ملفاً." },
];

export default function Landing() {
  return (
    <PublicPage>
      <main className="flex-1">
        <section className="mx-auto w-full max-w-[72rem] px-4 pt-12 sm:px-6 sm:pt-16">
          <h1 className="max-w-[20ch] text-balance text-4xl font-bold leading-[1.3] sm:text-5xl sm:leading-[1.3]">اغلط في حملتك هنا، قبل أن تدفع ثمن الغلط.</h1>
          <p className="mt-5 max-w-[56ch] text-lg leading-loose text-ps-ink-2">تعلّم بالعربية من مواقف مع عملاء تدريبيين، ثم نفّذ الحملة بيدك في محاكي Google أو محاكي Meta بمال تجريبي، ومرّر أسبوعاً في ثوانٍ لترى ما نجح وما ضاع.</p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <StartButton id="start" />
            <ButtonLink href="/simulators" size="lg">
              افتح المحاكيات
            </ButtonLink>
          </div>
          <p className="mt-3 text-sm text-ps-ink-2">مجاني، بلا تسجيل ولا بطاقة. الأفضل على شاشة حاسوب.</p>
          <Image src={shot} alt="محاكي إعلانات Google: رسم بنقرات حملتين وتكلفتهما خلال ثلاثة أسابيع، وتحته جدول الحملات" priority sizes="(min-width: 1152px) 1104px, 100vw" className="mt-10 h-auto w-full rounded-xl border border-ps-rule shadow-ps" />
        </section>

        <section aria-labelledby="demo" className="mx-auto grid w-full max-w-[72rem] items-center gap-8 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1fr_1.15fr] lg:gap-14">
          <div>
            <h2 id="demo" className="text-3xl font-bold leading-snug">جرّبها الآن: 20 دولاراً في اليوم</h2>
            <p className="mt-4 max-w-[48ch] leading-loose text-ps-ink-2">حملة جديدة تبيع منتجاً. في أول الأيام تكون المبيعات متقلبة لأن النظام ما زال يتعلم، ثم تستقر. اضغط الزر وراقب تكلفة البيعة قبل أن تحكم على الحملة.</p>
          </div>
          <Demonstration days={SAMPLE} />
        </section>

        <section aria-labelledby="inside" className="border-y border-ps-rule bg-ps-card">
          <div className="mx-auto w-full max-w-[72rem] px-4 py-14 sm:px-6 sm:py-20">
            <h2 id="inside" className="text-3xl font-bold">ماذا يوجد في الداخل</h2>
            <ul className="mt-8 divide-y divide-ps-rule border-y border-ps-rule">
              {PLACES.map((p) => (
                <li key={p.href}>
                  <Link href={p.href} className="ps-focus group grid gap-1 py-5 sm:grid-cols-[14rem_1fr] sm:gap-8">
                    <span className="text-lg font-semibold group-hover:text-ps-primary group-hover:underline">{p.title}</span>
                    <span className="max-w-[65ch] leading-loose text-ps-ink-2">{p.body}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="honest" className="mx-auto w-full max-w-[72rem] px-4 py-14 sm:px-6 sm:py-20">
          <h2 id="honest" className="text-3xl font-bold">ما الذي لا يفعله</h2>
          <p className="mt-4 max-w-[65ch] leading-loose text-ps-ink-2">
            لا يخبرك كم ستربح حملتك الحقيقية. الخطوات والقواعد مبنية على وثائق Google وMeta، أما الأسعار وسلوك المنافسين فتقديرات للتدريب. استعمله لتتقن الخطوات والقرارات، ثم ابدأ حملتك الحقيقية بميزانية صغيرة.
          </p>
        </section>
      </main>
    </PublicPage>
  );
}

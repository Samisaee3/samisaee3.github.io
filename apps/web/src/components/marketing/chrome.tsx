// Header and footer of the public pages (landing, privacy, terms). Arabic, right to left.
import Link from "next/link";
import { Alexandria } from "next/font/google";
import { PaperbidGlyph } from "@/components/shell/mark";
import { SITE } from "@/lib/site";

const arabic = Alexandria({ subsets: ["arabic", "latin"], variable: "--font-ar", display: "swap" });

export function PublicPage({ children }: { children: React.ReactNode }) {
  return (
    <div lang="ar" dir="rtl" className={`${arabic.variable} ps-surface flex min-h-dvh flex-col`} style={{ fontFamily: "var(--font-ar), system-ui, sans-serif" }}>
      <header className="border-b border-ps-rule bg-ps-card">
        <div className="mx-auto flex w-full max-w-[72rem] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="ps-focus flex items-center gap-2 rounded-md font-semibold">
            <PaperbidGlyph size={26} />
            {SITE.nameAr}
          </Link>
          <nav aria-label="الرئيسية" className="flex items-center gap-1 text-sm">
            <Link href="/academy" className="ps-focus rounded-md px-3 py-2 hover:bg-ps-paper-2">
              الدروس
            </Link>
            <Link href="/home" className="ps-focus rounded-md px-3 py-2 hover:bg-ps-paper-2">
              المحاكي
            </Link>
          </nav>
        </div>
      </header>
      {children}
      <footer className="mt-auto border-t border-ps-rule bg-ps-card text-sm leading-relaxed text-ps-ink-2">
        <div className="mx-auto grid w-full max-w-[72rem] gap-6 px-4 py-8 sm:px-6 md:grid-cols-[1.6fr_1fr]">
          <div className="max-w-[62ch]">
            <p>
              أداة تعليمية مستقلة. لا تصرف مالاً ولا تنشر إعلانات ولا تتصل بأي حساب إعلاني، ونتائجها لا تتنبأ بأداء حملة حقيقية. لا علاقة لها بشركتي Google وMeta ولا ترعاها أي منهما،
              وأسماؤهما علامات تجارية لأصحابها.
            </p>
            <p className="mt-3">
              نسخة معدّلة من{" "}
              <a className="ps-focus underline" href={SITE.original.repo} target="_blank" rel="noreferrer">
                {SITE.original.name}
              </a>{" "}
              من عمل {SITE.original.author}، برخصة AGPL-3.0. ليست النسخة الأصلية، ولا يتبناها صاحبها.
            </p>
          </div>
          <nav aria-label="روابط الموقع" className="grid content-start gap-2 md:justify-self-end">
            <a className="ps-focus w-fit underline" href={SITE.repo} target="_blank" rel="noreferrer">
              الكود المصدري
            </a>
            <a className="ps-focus w-fit underline" href={`${SITE.repo}/issues`} target="_blank" rel="noreferrer">
              أبلغ عن مشكلة
            </a>
            <Link className="ps-focus w-fit underline" href="/privacy">
              الخصوصية
            </Link>
            <Link className="ps-focus w-fit underline" href="/terms">
              الشروط
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

export function LegalPage({ title, sections }: { title: string; sections: Array<{ title: string; body: React.ReactNode }> }) {
  return (
    <PublicPage>
      <main className="mx-auto w-full max-w-[46rem] px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-bold">{title}</h1>
        <p className="ps-tnum mt-2 text-sm text-ps-ink-2">آخر تحديث: {SITE.legalUpdated}</p>
        {sections.map((s) => (
          <section key={s.title} className="mt-8 leading-loose [&_a]:underline [&_li]:ms-5 [&_li]:list-disc [&_p+p]:mt-3">
            <h2 className="mb-2 text-xl font-semibold">{s.title}</h2>
            {s.body}
          </section>
        ))}
      </main>
    </PublicPage>
  );
}

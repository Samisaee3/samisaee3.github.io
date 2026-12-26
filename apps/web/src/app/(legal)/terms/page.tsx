import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/chrome";
import { SITE } from "@/lib/site";
import { share } from "@/lib/seo";

export const metadata: Metadata = {
  title: "الشروط",
  ...share({ title: "الشروط | مختبر الحملات", description: "شروط استعمال المحاكي: للتعليم فقط، بلا مال حقيقي وبلا ضمان.", path: "/terms" }),
};

export default function Terms() {
  return (
    <LegalPage
      title="الشروط"
      sections={[
        { title: "للتعليم فقط", body: <p>كل الأموال والحملات والنتائج هنا تجريبية. لا يتصل الموقع بحسابات إعلانية ولا يصرف ولا ينشر. لا تبنِ قرار صرف حقيقي على أرقام المحاكي وحدها.</p> },
        { title: "العلامات التجارية", body: <p>Google وGoogle Ads وYouTube وMeta وFacebook وInstagram علامات لأصحابها، وتُذكر هنا لوصف ما يحاكيه الموقع. لا صلة له بهذه الشركات. والأنشطة الجاهزة والمنافسون داخل المحاكي خياليون.</p> },
        {
          title: "الرخصة والمصدر",
          body: (
            <p>
              البرنامج مرخّص برخصة <a href={`${SITE.repo}/blob/main/LICENSE`} target="_blank" rel="noreferrer">AGPL-3.0</a>، و<a href={SITE.repo} target="_blank" rel="noreferrer">كوده الكامل متاح</a>. هو نسخة
              معدّلة من <a href={SITE.original.repo} target="_blank" rel="noreferrer">{SITE.original.name}</a>، وحقوق العمل الأصلي محفوظة لصاحبه {SITE.original.author}. لا تمنحك الرخصة حق استعمال اسم المشروع الأصلي أو شعاره.
            </p>
          ),
        },
        { title: "بلا ضمان", body: <p>يُقدَّم الموقع كما هو، بلا أي ضمان صريح أو ضمني. لا يتحمل القائمون عليه خسارة بيانات أو أرباح أو قرارات بُنيت عليه، ضمن ما يسمح به القانون. قد يتغير الموقع أو يتوقف في أي وقت.</p> },
      ]}
    />
  );
}

import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/chrome";
import { SITE } from "@/lib/site";
import { share } from "@/lib/seo";

export const metadata: Metadata = {
  title: "الخصوصية",
  ...share({ title: "الخصوصية | مختبر الحملات", description: "حملاتك التجريبية محفوظة في متصفحك فقط. لا حسابات ولا تتبّع.", path: "/privacy" }),
};

export default function Privacy() {
  return (
    <LegalPage
      title="الخصوصية"
      sections={[
        { title: "أين تُحفظ بياناتك", body: <p>كل ما تنشئه (الأنشطة والحملات والنتائج والدروس وصورك المرفوعة) يبقى في متصفحك على جهازك، ولا يُرسل إلينا. لا حسابات في الموقع، ولا ملفات تعريف ارتباط، ولا أدوات تحليل أو تتبّع.</p> },
        { title: "الاستضافة", body: <p>الموقع مستضاف على GitHub Pages. تستقبل GitHub ما يستقبله أي مضيف عند فتح صفحة، مثل عنوان IP ونوع المتصفح، وتسري عليه سياسة الخصوصية الخاصة بها.</p> },
        { title: "الحذف والنسخ الاحتياطي", body: <p>مسح بيانات الموقع من المتصفح يحذف كل شيء نهائياً. احفظ نسخة قبل ذلك من صفحة Settings، ثم Export، واحفظ تقدّمك في الدروس من صفحة «تقدّمي». لا تنتقل البيانات وحدها بين متصفح وآخر.</p> },
        { title: "الأسئلة", body: <p>افتح سؤالاً في <a href={`${SITE.repo}/issues`} target="_blank" rel="noreferrer">صفحة المشروع على GitHub</a>. ما تكتبه هناك علني.</p> },
      ]}
    />
  );
}

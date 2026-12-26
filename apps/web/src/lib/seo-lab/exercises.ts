// SEO exercises: a page with one kind of problem to fix. An exercise is done when its checks pass (lib/seo-lab/check.ts).
import { checkPage, type CheckId, type SeoPage } from "./check.ts";

export interface Exercise {
  id: string;
  title: string;
  explain: string;
  must: CheckId[];
  page: SeoPage;
}

const good: Omit<SeoPage, "id"> = {
  topic: "عطور رجالية في عمان",
  title: "عطور رجالية في عمّان مع توصيل في اليوم نفسه",
  description: "تشكيلة عطور رجالية خشبية وحمضية، أسعارها واضحة، والدفع عند الاستلام داخل عمّان.",
  slug: "عطور-رجالية",
  h1: "عطور رجالية",
  body: "اختر من عطور رجالية خشبية للشتاء وحمضية للصيف. كل عطر مكتوب معه حجمه وسعره ومدة ثباته كما جرّبناه.\n\n## التوصيل في عمان\nنوصل الطلب في اليوم نفسه إذا وصلنا قبل الثانية ظهراً، والدفع عند الاستلام.\n\nتبحث عن هدية؟ شاهد [هدايا عطور للرجال](/هدايا-رجالية).",
  images: [{ file: "عطر-خشبي-رجالي.jpg", alt: "زجاجة عطر خشبي رجالي سوداء على طاولة" }],
  noindex: false,
};
const page = (id: string, over: Partial<SeoPage>): SeoPage => ({ ...good, id, ...over });

export const EXERCISES: Exercise[] = [
  { id: "title", title: "عنوان الصفحة", must: ["title", "titleTopic", "stuffing"], explain: "العنوان هو أول ما يقرؤه الباحث في النتيجة. اجعله يصف هذه الصفحة وحدها، وابدأ بالأهم. لا تكرر الكلمة لتحسين الترتيب، فالتكرار يُعد حشواً.", page: page("title", { title: "الرئيسية" }) },
  { id: "description", title: "وصف النتيجة", must: ["description"], explain: "الوصف لا يرفع الترتيب، لكنه يقنع بالنقر. اكتب ما لا يقوله العنوان: السعر، التوصيل، ما يميزك. قد يعرض Google نصاً آخر من الصفحة إذا كان أنسب للبحث.", page: page("description", { description: "عطور رجالية في عمّان مع توصيل في اليوم نفسه" }) },
  { id: "url", title: "الرابط", must: ["url"], explain: "رابط من كلمات بلغة جمهورك، مفصولة بشرطة. العربية مقبولة. ولا داعي لتغيير روابط قديمة تعمل لمجرد تجميلها.", page: page("url", { slug: "product_id=4471" }) },
  { id: "body", title: "نص للناس", must: ["body", "stuffing", "heading"], explain: "فكّر بما كتبه الباحث وأجبه مباشرة. لا يوجد عدد كلمات مطلوب، ولا نسبة تكرار مثالية.", page: page("body", { h1: "", body: "عطور رجالية عطور رجالية عطور رجالية في عمان أفضل عطور رجالية عطور رجالية رخيصة عطور رجالية أصلية عطور رجالية عمان عطور رجالية" }) },
  { id: "images", title: "الصور", must: ["images"], explain: "النص البديل يصف الصورة لمن لا يراها ولمحرك البحث. جملة عادية تكفي، واسم الملف يساعد قليلاً.", page: page("images", { images: [{ file: "IMG_2044.jpg", alt: "" }] }) },
  { id: "links", title: "الروابط الداخلية", must: ["links"], explain: "Google يكتشف صفحاتك من الروابط. اجعل نص الرابط يصف الصفحة التالية، لا «اضغط هنا».", page: page("links", { body: good.body.replace("[هدايا عطور للرجال](/هدايا-رجالية)", "[اضغط هنا](#)") }) },
  { id: "index", title: "صفحة لا تظهر أبداً", must: ["index"], explain: "قبل أن تكتب أي شيء جديد، تأكد أن الصفحة مسموح بفهرستها. وسم noindex منسي يخفي أفضل صفحة.", page: page("index", { noindex: true }) },
];

export const exerciseDone = (e: Exercise, p: SeoPage): boolean => checkPage(p).filter((f) => e.must.includes(f.id)).every((f) => f.level !== "error");

/** What Google's SEO starter guide says not to spend time on. */
export const MYTHS: Array<{ myth: string; truth: string }> = [
  { myth: "وسم meta keywords يرفع الترتيب", truth: "بحث Google لا يستخدمه." },
  { myth: "المقال يجب أن يصل إلى عدد كلمات معين", truth: "الطول وحده لا يؤثر. اكتب ما يكفي ليجيب." },
  { myth: "يجب أن يكون في الصفحة H1 واحد وترتيب محدد للعناوين", truth: "الترتيب الجيد يفيد قارئ الشاشة، ولا يوجد عدد مثالي عند Google." },
  { myth: "المحتوى المكرر يسبب عقوبة", truth: "هو غير فعّال، لكنه لا يسبب عقوبة يدوية بحد ذاته." },
  { myth: "وضع الكلمة في اسم النطاق يكفي", truth: "أثره قليل جداً خارج شكل النتيجة." },
  { myth: "E-E-A-T عامل ترتيب", truth: "ليس عاملاً بحد ذاته، بل فكرة تساعدك على تقييم محتواك." },
];

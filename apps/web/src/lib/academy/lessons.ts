// Missions: Arabic click-through tasks for the Google Ads and Meta Ads simulators. Each step says what to do and why, names the
// screen, and carries a check that reads the workspace: a step is done when the account really is in that state, and it
// opens again if you undo it. `find` lists on-screen labels, in English as in the simulator, that "show me" points at;
// lessons.test.ts makes sure every one of them exists in the interface.
//
// Order: account structure > measurement > settings > keywords > ads > launch > search terms > reading numbers > tools, then
// Meta. Facts about the platforms come from the help pages in each lesson's `source`.
import { market, type SimState } from "@paperbid/engine";

export interface DoStep {
  kind: "do";
  id: string;
  title: string;
  why: string;
  how: string;
  href: string;
  /** The screen belongs to one campaign: open it on the first Search campaign. */
  campaign?: true;
  find: string[];
  done(s: SimState): boolean;
}
export interface AskStep {
  kind: "ask";
  id: string;
  title: string;
  options: string[];
  correct: number;
  explain: string;
}
export type Step = DoStep | AskStep;
export interface Lesson {
  id: string;
  track: "google" | "meta";
  /** The unit of the Google or Meta course that this mission practises (content/learn/courses.json). */
  unit: number;
  title: string;
  intro: string;
  /** The wrong idea this lesson corrects. */
  myth: string;
  minutes: number;
  source: string;
  steps: Step[];
}

const all = <T>(r: Record<string, T> | undefined): T[] => Object.values(r ?? {});
const search = (s: SimState) => all(s.google.campaigns).filter((c) => c.type === "SEARCH" && c.status !== "REMOVED" && !c.isDraft);
const live = (s: SimState) => search(s).filter((c) => c.status === "ENABLED");
const groups = (s: SimState, id: string) => all(s.google.adGroups).filter((g) => g.campaignId === id && g.status !== "REMOVED");
const keywords = (s: SimState) => {
  const ids = new Set(search(s).map((c) => c.id));
  return all(s.google.adGroupCriteria).flatMap((k) => (ids.has(k.campaignId) && !k.negative && k.status !== "REMOVED" && k.target.kind === "KEYWORD" ? [k.target] : []));
};
const links = (s: SimState, type: string) => all(s.google.assetLinks).filter((l) => l.fieldType === type && l.status === "ENABLED").length;
const conversions = (s: SimState) => all(s.google.conversionActions).filter((a) => a.status === "ENABLED");
const spend = (s: SimState, platform: "google" | "meta") => s.stats.some((r) => r.platform === platform && (r.metrics.spend ?? 0) > 0);

/** An entity with its unpublished edits applied, as the editor shows it. */
const now = <T extends { draft: { changes: object } | null }>(x: T): T => ({ ...x, ...(x.draft?.changes ?? {}) });
const alive = <T extends { deletedAt: string | null; archivedAt: string | null }>(x: T) => !x.deletedAt && !x.archivedAt;
const metaCampaigns = (s: SimState) => all(s.meta.campaigns).filter(alive).map(now);
const metaSets = (s: SimState) => all(s.meta.adSets).filter(alive).map(now);
const inObjective = (s: SimState, objective: string) => {
  const ids = new Set(metaCampaigns(s).filter((c) => c.objective === objective).map((c) => c.id));
  return metaSets(s).filter((a) => ids.has(a.campaignId));
};

const inJordan = (s: SimState) => all(s.brands).some((b) => b.seasonality?.calendar === "JO" || market.isJordanGoogleId(b.google?.locationCode ?? 0));
const account = (s: SimState, platform: "google" | "meta") => all(s.accounts).some((a) => a.platform === platform);

const NEW_GOOGLE = "/google/aw/campaigns/new";
const NEW_META = "/meta/adsmanager/manage/campaigns";

export const LESSONS: Lesson[] = [
  {
    id: "g1", track: "google", unit: 3, minutes: 8, title: "بنية الحساب: حملة ثم مجموعة ثم إعلان",
    intro: "على Meta أنت تقاطع الناس وهم يتصفحون. على بحث Google الناس يكتبون ما يريدون، وأنت تظهر لهم في تلك اللحظة. لذلك كل شيء هنا يبدأ من كلمة البحث.",
    myth: "الحملة والإعلان شيء واحد. الصحيح: الحملة تحمل الميزانية والموقع والمزايدة، والمجموعة تحمل كلمات متقاربة، والإعلان هو النص الذي يراه الباحث.",
    source: "https://support.google.com/google-ads/answer/2375404",
    steps: [
      { kind: "do", id: "jo", title: "أنشئ نشاطاً تجارياً في الأردن", why: "كل الأرقام (الجمهور، الأسعار، المواسم) تتبع سوق النشاط.", how: "اضغط «ابدأ» بجانب أي نشاط، أو أدخل نشاطك بنفسك.", href: "/start", find: ["ابدأ"], done: inJordan },
      { kind: "do", id: "acct", title: "افتح حساب Google Ads تجريبياً", why: "الحساب هو ملف العميل: فوترة، عملة ومنطقة زمنية. والمال هنا وهمي.", how: "يُفتح مع النشاط في الضغطة نفسها.", href: "/start", find: ["ابدأ"], done: (s) => account(s, "google") },
      { kind: "do", id: "camp", title: "أنشئ حملة بحث (Search)", why: "حملة البحث هي أوضح مكان لتتعلم العلاقة بين الكلمة والإعلان والنتيجة.", how: "اختر هدفاً مثل Website traffic، ثم Search، وأكمل الخطوات حتى Publish campaign.", href: NEW_GOOGLE, find: ["Publish campaign", "Next", "Continue", "Search", "Website traffic"], done: (s) => search(s).length > 0 },
      { kind: "do", id: "groups", title: "أضف مجموعة إعلانية ثانية للحملة نفسها", why: "كل مجموعة لموضوع واحد، حتى يطابق نص الإعلان ما كتبه الباحث.", how: "مثال: مجموعة لعطور الرجال ومجموعة لعطور النساء.", href: "/google/aw/adgroups/new", find: ["Save"], done: (s) => search(s).some((c) => groups(s, c.id).length >= 2) },
      { kind: "ask", id: "q", title: "أين تضبط الميزانية اليومية؟", options: ["في الإعلان", "في المجموعة الإعلانية", "في الحملة"], correct: 2, explain: "في Google الميزانية على مستوى الحملة. في Meta يمكن أن تكون على الحملة أو على المجموعة." },
    ],
  },
  {
    id: "g2", track: "google", unit: 4, minutes: 6, title: "قِس البيع قبل أن تصرف",
    intro: "بدون إجراء تحويل، Google تعرف من نقر فقط ولا تعرف من اشترى. والمزايدة الذكية تتعلم من التحويلات، فلا شيء تتعلمه بدونها.",
    myth: "Google تعرف المبيعات وحدها. الصحيح: أنت من يعرّف الإجراء ويضع الوسم على الموقع.",
    source: "https://support.google.com/google-ads/answer/1722022",
    steps: [
      { kind: "do", id: "conv", title: "أنشئ إجراء تحويل", why: "الشراء للمتجر، والاتصال أو النموذج للعيادة والخدمات.", how: "اضغط Create conversion action واختر Website، ثم Purchase أو النوع المناسب.", href: "/google/aw/conversions/new", find: ["Website", "Save"], done: (s) => conversions(s).length > 0 },
      { kind: "do", id: "primary", title: "تأكد أنه إجراء أساسي (Primary)", why: "الأساسي فقط يدخل عمود Conversions وتستخدمه المزايدة. الثانوي للمراقبة.", how: "افتح الإجراء وراجع Primary action.", href: "/google/aw/conversions", find: ["Primary action", "+ Create conversion action"], done: (s) => conversions(s).some((a) => a.primaryForGoal) },
      { kind: "do", id: "tag", title: "ركّب وسم Google (تجريبياً)", why: "الوسم هو الذي يرسل خبر الشراء إلى الحساب.", how: "اتبع خطوات التركيب في صفحة Google tag.", href: "/google/aw/googletag", find: ["Set up the Google tag", "Save"], done: (s) => all(s.google.customers).some((c) => c.googleTag.installed) },
      { kind: "ask", id: "q", title: "عندك إجراءان أساسيان: «شراء» و«مشاهدة صفحة». ما المشكلة؟", options: ["لا مشكلة", "المزايدة ستطارد مشاهدات الصفحة لأنها أسهل", "لن يعمل الحساب"], correct: 1, explain: "إذا كان الأساسي حدثاً سهلاً، ستجلب لك المزايدة الكثير منه بدل المبيعات. اجعل مشاهدة الصفحة ثانوية." },
    ],
  },
  {
    id: "g3", track: "google", unit: 9, minutes: 7, title: "إعدادات الحملة: الموقع واللغة والشبكة",
    intro: "هذه الإعدادات تُنسى كثيراً لأن الافتراضي يبدو جيداً، وهي أول ما يفحصه من يدقق حساباً.",
    myth: "استهداف الأردن يعني أن إعلانك يظهر داخل الأردن فقط. الصحيح: الافتراضي يشمل أيضاً المهتمين بالأردن من خارجه.",
    source: "https://support.google.com/google-ads/answer/1722038",
    steps: [
      { kind: "do", id: "loc", title: "استهدف الأردن أو مدينة فيه", why: "عيادة في عمّان لا تستفيد من نقرة في العقبة.", how: "من إعدادات الحملة افتح Locations واكتب Amman أو عمّان.", href: "/google/aw/settings", campaign: true, find: ["Locations"], done: (s) => { const ids = new Set(search(s).map((c) => c.id)); return all(s.google.campaignCriteria).some((k) => ids.has(k.campaignId) && !k.negative && k.status !== "REMOVED" && ((k.target.kind === "LOCATION" && market.isJordanGoogleId(k.target.geoTargetConstantId)) || (k.target.kind === "PROXIMITY" && market.isJordanPoint(k.target.lat, k.target.lng)))); } },
      { kind: "do", id: "presence", title: "اختر الموجودين في الموقع فقط (Presence)", why: "يمنع ظهور إعلان توصيل في عمّان لشخص في الخليج بحث عن عمّان.", how: "افتح Location options واختر Presence.", href: "/google/aw/settings", campaign: true, find: ["Location options", "Locations"], done: (s) => search(s).some((c) => c.geoTargetTypeSetting.positiveGeoTargetType === "PRESENCE") },
      { kind: "do", id: "network", title: "أبقِ شبكة العرض خارج حملة البحث", why: "نقرات العرض أرخص لكنها ليست من شخص يبحث، فتخلط أرقامك وأنت تتعلم.", how: "افتح Networks وأزل Include Google Display Network.", href: "/google/aw/settings", campaign: true, find: ["Networks", "Include Google Display Network"], done: (s) => search(s).some((c) => !c.networkSettings.targetContentNetwork) },
      { kind: "ask", id: "q", title: "ميزانيتك 10 يومياً، وصرفت الحملة 18 في يوم. ما التفسير؟", options: ["خطأ في الفوترة", "طبيعي: اليوم قد يصل إلى ضعف المتوسط والشهر محدود", "أحدهم غيّر الميزانية"], correct: 1, explain: "الميزانية متوسط يومي. قد يصل يوم إلى ضعفها، لكن الشهر لا يتجاوز 30.4 ضعف المتوسط اليومي." },
    ],
  },
  {
    id: "g4", track: "google", unit: 6, minutes: 8, title: "الكلمات المفتاحية وأنواع المطابقة",
    intro: "الكلمة التي تضيفها ليست ما يكتبه الناس حرفياً. نوع المطابقة يحدد كم تبتعد Google عن كلمتك.",
    myth: "المطابقة التامة تعني النص نفسه حرفاً بحرف. الصحيح: تشمل أيضاً عبارات بالمعنى نفسه أو القصد نفسه.",
    source: "https://support.google.com/google-ads/answer/7478529",
    steps: [
      { kind: "do", id: "exact", title: "أضف كلمة بمطابقة تامة [ ]", why: "أضيق نوع وأوضح نية: [شراء عطر رجالي].", how: "اكتب الكلمة بين قوسين مربعين.", href: "/google/aw/keywords/new", find: ["Save"], done: (s) => keywords(s).some((k) => k.matchType === "EXACT") },
      { kind: "do", id: "phrase", title: "أضف كلمة بمطابقة العبارة \" \"", why: "وسط بين الدقة والوصول: \"عطور رجالية\".", how: "اكتب الكلمة بين علامتي تنصيص.", href: "/google/aw/keywords/new", find: ["Save"], done: (s) => keywords(s).some((k) => k.matchType === "PHRASE") },
      { kind: "do", id: "five", title: "اجمع خمس كلمات عربية على الأقل", why: "الناس في الأردن يكتبون بالعربية وبأشكال مختلفة: توصيل، سعر، قريب مني.", how: "خذ أفكاراً من Keyword Planner ثم أضفها. الأحجام هنا تقديرات من المحاكي.", href: "/google/aw/keywordplanner", find: ["Discover new keywords"], done: (s) => keywords(s).filter((k) => /\p{Script=Arabic}/u.test(k.text)).length >= 5 },
      { kind: "do", id: "neg", title: "أضف كلمة سلبية واحدة", why: "«وظائف» و«مجاني» تجلب نقرات لا تشتري.", how: "اضغط Add negative keywords واكتب: وظائف.", href: "/google/aw/keywords/negative", find: ["Add negative keywords", "Negative keywords"], done: hasNegative },
      { kind: "ask", id: "q", title: "أضفت «مجاني» سلبية. هل تمنع «ببلاش»؟", options: ["نعم، السلبية تفهم المعنى", "لا، السلبية لا تشمل المرادفات"], correct: 1, explain: "الكلمات السلبية لا تطابق المرادفات. أضف كل صيغة تريد منعها." },
    ],
  },
  {
    id: "g5", track: "google", unit: 7, minutes: 8, title: "إعلان البحث المتجاوب والأصول",
    intro: "تكتب أنت عدة عناوين وأوصاف، وتركّب Google منها ما يناسب كل بحث.",
    myth: "قوة الإعلان Excellent تعني مبيعات أكثر. الصحيح: هي تقيس التنوع والملاءمة، والحكم للتحويلات.",
    source: "https://support.google.com/google-ads/answer/7684791",
    steps: [
      { kind: "do", id: "rsa", title: "إعلان فيه 8 عناوين و3 أوصاف على الأقل", why: "كلما تنوعت العناوين زادت التركيبات التي تجربها Google.", how: "العنوان حتى 30 حرفاً والوصف حتى 90. اذكر المنتج، التوصيل، السعر، ودعوة للشراء.", href: "/google/aw/ads/new", find: ["Save"], done: (s) => all(s.google.ads).some((a) => a.type === "RESPONSIVE_SEARCH_AD" && a.status !== "REMOVED" && a.headlines.length >= 8 && a.descriptions.length >= 3) },
      { kind: "do", id: "sitelinks", title: "أضف رابطَي أقسام (Sitelinks)", why: "تكبّر مساحة إعلانك وتأخذ الزائر مباشرة إلى القسم الذي يريده.", how: "مثال: عطور رجالية، عروض اليوم.", href: "/google/aw/assets/new", find: ["Sitelink", "Save"], done: (s) => links(s, "SITELINK") >= 2 },
      { kind: "do", id: "callouts", title: "أضف وسيلتَي شرح (Callouts)", why: "جمل قصيرة تطمئن: الدفع عند الاستلام، توصيل داخل عمّان.", how: "اختر Callout واكتب جملتين.", href: "/google/aw/assets/new", find: ["Callout", "Save"], done: (s) => links(s, "CALLOUT") >= 2 },
      { kind: "ask", id: "q", title: "ثبّتَّ (Pin) كل العناوين في أماكنها. ماذا خسرت؟", options: ["لا شيء", "قدرة Google على تجربة تركيبات", "الإعلان سيُرفض"], correct: 1, explain: "التثبيت يقلل التركيبات الممكنة. ثبّت فقط ما يجب أن يظهر دائماً." },
    ],
  },
  {
    id: "g6", track: "google", unit: 9, minutes: 6, title: "شغّل الحملة وقدّم الوقت",
    intro: "في الواقع تنتظر أياماً. هنا تقدّم الساعة من الشريط العلوي وترى ما حدث.",
    myth: "حملة Enabled تعني أنها تظهر. الصحيح: قد تكون مفعّلة ولا تظهر بسبب مراجعة أو ميزانية أو كلمات بلا بحث.",
    source: "https://support.google.com/google-ads/answer/2549115",
    steps: [
      { kind: "do", id: "on", title: "حملة بحث مفعّلة (Enabled)", why: "الحملة الموقوفة لا تدخل المزاد.", how: "في جدول الحملات اضغط النقطة بجانب اسم الحملة واختر Enable.", href: "/google/aw/campaigns", find: ["Status: "], done: (s) => live(s).length > 0 },
      { kind: "do", id: "week", title: "قدّم الوقت حتى يبدأ الصرف", why: "البيانات تحتاج وقتاً، والتحويلات قد تتأخر عن النقرة.", how: "اضغط +1w في الشريط العلوي. إذا لم يصرف شيئاً فتأكد من الرصيد والكلمات.", href: "/google/aw/campaigns", find: ["+1w"], done: (s) => spend(s, "google") },
      { kind: "ask", id: "q", title: "مرّ يومان وعندك 12 نقرة بلا مبيعات. ماذا تفعل؟", options: ["أوقف الحملة", "أغيّر كل الإعلانات", "أنتظر، فالعيّنة صغيرة، وأراجع عبارات البحث"], correct: 2, explain: "12 نقرة لا تثبت شيئاً. راجع هل العبارات مناسبة، واترك الباقي حتى تتجمع بيانات." },
    ],
  },
  {
    id: "g7", track: "google", unit: 6, minutes: 6, title: "نظّف عبارات البحث",
    intro: "تقرير Search terms يريك ما كتبه الناس فعلاً. هذا أهم روتين أسبوعي في حملات البحث.",
    myth: "عبارات البحث هي كلماتي المفتاحية نفسها. الصحيح: الكلمة ما تشتريه، والعبارة ما كتبه الباحث.",
    source: "https://support.google.com/google-ads/answer/2472708",
    steps: [
      { kind: "do", id: "terms", title: "حملة فيها نقرات لتظهر عباراتها", why: "بدون نقرات لا يوجد ما تنظفه.", how: "افتح التقرير ورتّب حسب التكلفة. إذا كان فارغاً فقدّم الوقت.", href: "/google/aw/searchterms", find: ["Add as negative keyword", "Search terms", "+1w"], done: (s) => s.stats.some((r) => r.platform === "google" && r.keys?.grain === "searchTerm" && (r.metrics.clicks ?? 0) > 0) },
      { kind: "do", id: "neg3", title: "اجعل السلبيات ثلاثاً على الأقل", why: "كل عبارة تستبعدها توفر مالاً يذهب إلى عبارة تبيع.", how: "حدد العبارة غير المناسبة ثم Add as negative keyword.", href: "/google/aw/searchterms", find: ["Add as negative keyword", "Search terms"], done: (s) => negatives(s) >= 3 },
      { kind: "ask", id: "q", title: "عبارة صرفت كثيراً بلا بيع لكنها تصف منتجك تماماً. أول خطوة؟", options: ["أستبعدها فوراً", "أفحص صفحة الهبوط والسعر، وأقارن الصرف بتكلفة التحويل المقبولة", "أرفع المزايدة"], correct: 1, explain: "العبارة مناسبة، فقد تكون المشكلة في الصفحة أو في قلة البيانات. الاستبعاد للعبارات غير المناسبة." },
    ],
  },
  {
    id: "g8", track: "google", unit: 8, minutes: 8, title: "المزايدة والأرقام التي تهم",
    intro: "أربعة أرقام تكفي للبداية: التكلفة، التحويلات، تكلفة التحويل (CPA)، وقيمة التحويل مقابل التكلفة (ROAS).",
    myth: "نسبة نقر عالية تعني حملة رابحة. الصحيح: الربح هو هامشك ناقص تكلفة جلب الطلب.",
    source: "https://support.google.com/google-ads/answer/17061251",
    steps: [
      { kind: "ask", id: "cpa", title: "صرفت 60 وجاءت 4 طلبات، وربحك من الطلب قبل الإعلان 12. ما الحكم؟", options: ["CPA = 15، خاسرة 3 في كل طلب", "CPA = 4، رابحة", "CPA = 15، رابحة"], correct: 0, explain: "60 ÷ 4 = 15 للطلب، وأنت تربح 12 قبل الإعلان. كل طلب يخسر 3، إلا إذا عاد الزبون واشترى مرة أخرى." },
      { kind: "do", id: "bid", title: "حملة بحث تزايد على التحويلات", why: "بعد أن صار القياس صحيحاً، دع المزايدة تطارد الشراء لا النقرة.", how: "من إعدادات الحملة افتح Bidding واختر Conversions.", href: "/google/aw/settings", campaign: true, find: ["Bidding"], done: (s) => search(s).some((c) => ["MAXIMIZE_CONVERSIONS", "TARGET_CPA", "MAXIMIZE_CONVERSION_VALUE", "TARGET_ROAS"].includes(c.bidding.type)) },
      { kind: "do", id: "channels", title: "حدّد أولوية القنوات", why: "أداة بدأت في تشرين الأول 2026: بدل أن توقف الشركاء أو شبكة العرض، تخفّض أولويتهم وتحدد لهم نسبة من ميزانيتك اليومية.", how: "من إعدادات الحملة افتح Channel Prioritization، فعّل Use campaign-level settings، واجعل قناة Low مع نسبة مثل 5%.", href: "/google/aw/settings", campaign: true, find: ["Channel Prioritization"], done: (s) => search(s).some((c) => c.channelPriorities?.searchPartners.priority === "LOW" || c.channelPriorities?.display.priority === "LOW") },
      { kind: "ask", id: "target", title: "هدفك CPA 10 والحملة تحقق 5 وهي Limited by budget. ماذا يحدث منذ آب 2026؟", options: ["تبقى على 5", "تقترب من 10 لأنها تعمل على هدفك المكتوب", "تتوقف"], correct: 1, explain: "منذ 17 آب 2026 تعمل الحملات المحدودة بالميزانية أقرب إلى الهدف المكتوب. إذا كان 5 هو ما تريده فاكتب 5. المحاكي يطبق هذا." },
    ],
  },
  {
    id: "g9", track: "google", unit: 11, minutes: 8, title: "أدوات متقدمة: الجماهير المركّبة والقواعد الآلية",
    intro: "بعد أن تعمل الحملة، أدوات تقلل العمل اليدوي وتزيد الدقة.",
    myth: "إضافة جمهور لحملة بحث تضيّقها دائماً. الصحيح: وضع Observation يراقب فقط ولا يقلل الوصول.",
    source: "https://support.google.com/google-ads/answer/9066030",
    steps: [
      { kind: "do", id: "combined", title: "أنشئ جمهوراً مركّباً", why: "«مهتم بالجمال» و«في السوق لشراء هدية» معاً أدق من كل واحد وحده.", how: "افتح Combined segments، اختر شرائح، ثم Narrow segments (AND)، واستبعد بـ NOT إن أردت.", href: "/google/aw/audiencemanager", find: ["Combined segments", "Combined segment"], done: (s) => all(s.google.combinedSegments).some((c) => c.status !== "REMOVED" && (c.include.length > 1 || c.exclude.length > 0)) },
      { kind: "do", id: "rule", title: "أنشئ قاعدة آلية", why: "مثال: أوقف الكلمة التي صرفت أكثر من ضعف CPA المقبول بلا تحويل.", how: "اضغط زر الإضافة، حدد الشرط، وعاين النتيجة قبل الحفظ.", href: "/google/aw/rules", find: ["Create rule", "Save rule"], done: (s) => all(s.google.automatedRules).length > 0 },
      { kind: "ask", id: "q", title: "توصيات Google ترفع Optimization score. هل تطبقها كلها؟", options: ["نعم، الدرجة هي الأداء", "لا، أقرأ كل توصية وأطبق ما يخدم هدفي"], correct: 1, explain: "الدرجة ليست ربحاً. بعض التوصيات يرفع الميزانية أو يوسع المطابقة. اقرأ ثم قرر." },
    ],
  },
  {
    id: "m1", track: "meta", unit: 3, minutes: 8, title: "حملة مبيعات بدل ترويج منشور",
    intro: "أنت تعرف المحتوى. الجديد هنا أن تختار نتيجة تجارية، وتعطي النظام إشارة شراء يتعلم منها.",
    myth: "زر الترويج (Boost) يكفي للبيع. الصحيح: حملة Sales مع حدث Purchase تطلب من النظام أشخاصاً يشترون، لا من يتفاعلون.",
    source: "https://www.facebook.com/business/help/1438417719786914",
    steps: [
      { kind: "do", id: "acct", title: "افتح حساب Meta تجريبياً", why: "مثل حساب Google: ملف مستقل بمال وهمي.", how: "يُفتح مع النشاط في الضغطة نفسها.", href: "/start", find: ["ابدأ"], done: (s) => account(s, "meta") },
      { kind: "do", id: "pixel", title: "اربط مصدر بيانات نشطاً (Dataset)", why: "هو ما يخبر Meta بأن الزائر اشترى.", how: "اضغط Connect data واتبع الخطوات.", href: "/meta/events_manager", find: ["Connect data"], done: (s) => all(s.meta.datasets).some((d) => d.connections.some((c) => c.status === "active")) },
      { kind: "do", id: "sales", title: "أنشئ حملة بهدف Sales", why: "الهدف يحدد لمن يظهر إعلانك.", how: "اضغط Create ثم Sales.", href: NEW_META, find: ["Create"], done: (s) => metaCampaigns(s).some((c) => c.objective === "OUTCOME_SALES") },
      { kind: "do", id: "event", title: "التحويل على الموقع وحدثه Purchase", why: "إذا اخترت حدثاً أسهل ستحصل على الأسهل.", how: "في المجموعة الإعلانية: Website ثم Purchase.", href: NEW_META, find: ["Performance goal", "Edit"], done: (s) => inObjective(s, "OUTCOME_SALES").some((a) => a.conversionLocation.startsWith("WEBSITE") && /purchase/i.test(String(a.conversionEvent?.eventName ?? ""))) },
    ],
  },
  {
    id: "m2", track: "meta", unit: 6, minutes: 8, title: "الجمهور والتصاميم",
    intro: "جمهور Meta في الأردن صغير نسبياً، والتضييق الزائد يرفع السعر ويمنع التعلم.",
    myth: "كلما أضفت اهتمامات صار الاستهداف أدق. الصحيح: مع Advantage+ audience اهتماماتك اقتراح، والتصميم هو من يختار الجمهور.",
    source: "https://www.facebook.com/business/help/273363992030035",
    steps: [
      { kind: "do", id: "jo", title: "مجموعة إعلانية تستهدف الأردن", why: "الموقع قيد حقيقي يلتزم به النظام، لا اقتراح.", how: "في Locations اكتب Jordan أو عمّان.", href: NEW_META, find: ["Locations", "Edit"], done: (s) => metaSets(s).some((a) => a.audience.locations.include.length > 0 && a.audience.locations.include.every((l) => l.countryCode === "JO")) },
      { kind: "do", id: "place", title: "أبقِ Advantage+ placements", why: "النظام ينقل الميزانية إلى المكان الأرخص للنتيجة.", how: "في Placements اختر Advantage+ placements.", href: NEW_META, find: ["Advantage+ placements", "Placements", "Edit"], done: (s) => metaSets(s).some((a) => a.placements.mode === "advantage") },
      { kind: "do", id: "ads", title: "إعلانان مختلفان في المجموعة نفسها", why: "زاوية عن المنتج وزاوية عن الهدية تصلان إلى ناس مختلفين. تغيير لون الخلفية وحده لا يكفي.", how: "كرر الإعلان ثم غيّر الصورة والنص.", href: "/meta/adsmanager/manage/ads", find: ["Duplicate", "Create"], done: (s) => metaSets(s).some((a) => all(s.meta.ads).filter((x) => x.adSetId === a.id && alive(x)).length >= 2) },
      { kind: "ask", id: "q", title: "بعد يومين عدّلت الميزانية 60% والنص والجمهور. ماذا يحدث للتعلم؟", options: ["يستمر", "يبدأ من جديد"], correct: 1, explain: "التعديلات الكبيرة تعيد مرحلة التعلم. اجمع تعديلاتك مرة واحدة، واترك الحملة بعدها." },
    ],
  },
  {
    id: "m3", track: "meta", unit: 9, minutes: 8, title: "واتساب واختبار A/B",
    intro: "كثير من البيع في الأردن يتم بالمحادثة والدفع عند الاستلام. جرّب حملة رسائل، ثم قارن بين فكرتين بشكل عادل.",
    myth: "الإعلان ذو التكلفة الأقل اليوم هو الفائز. الصحيح: الفرق الصغير في أيام قليلة قد يكون صدفة.",
    source: "https://www.facebook.com/business/help/1738164643098669",
    steps: [
      { kind: "do", id: "wa", title: "مجموعة إعلانية وجهتها WhatsApp", why: "الزبون يسأل عن السعر والتوصيل قبل أن يطلب.", how: "اختر Message destinations ثم WhatsApp.", href: NEW_META, find: ["WhatsApp", "Create"], done: (s) => metaSets(s).some((a) => a.messagingApps.includes("whatsapp")) },
      { kind: "do", id: "run", title: "شغّل حملة حتى تصرف", why: "لا قرار بدون بيانات.", how: "انشر الحملة ثم قدّم الوقت أسبوعاً.", href: NEW_META, find: ["+1w", "Publish"], done: (s) => spend(s, "meta") },
      { kind: "do", id: "ab", title: "أنشئ اختبار A/B", why: "الاختبار يقسم الجمهور حتى لا يرى الشخص النسختين.", how: "غيّر شيئاً واحداً فقط: التصميم مثلاً.", href: "/meta/experiments/new", find: ["Publish test"], done: (s) => all(s.meta.experiments).length > 0 },
      { kind: "ask", id: "q", title: "النسخة أ: 10 طلبات بتكلفة 5. النسخة ب: 7 طلبات بتكلفة 7. القرار؟", options: ["أ فازت، أوقف ب", "أكمل الاختبار، فالأعداد صغيرة", "ب أفضل"], correct: 1, explain: "بأعداد بهذا الصغر قد ينقلب الترتيب. أكمل حتى تنتهي المدة وتقرأ درجة الثقة." },
    ],
  },
  {
    id: "g10", track: "google", unit: 5, minutes: 7, title: "ابنِ خطة كلمات في Keyword Planner",
    intro: "قبل أن تصرف، تعرف كم شخصاً يبحث وكم تكلّف النقرة تقريباً. هذه الأرقام تقرر هل الميزانية معقولة.",
    myth: "الكلمة ذات البحث الأكبر هي الأفضل. الصحيح: كلمة أقل بحثاً وأوضح نية قد تبيع أكثر بتكلفة أقل.",
    source: "https://support.google.com/google-ads/answer/7337243",
    steps: [
      { kind: "do", id: "plan", title: "احفظ خطة فيها خمس كلمات على الأقل", why: "الخطة تجمع أفكارك وتوقعاتها في مكان واحد قبل أن تصير حملة.", how: "اضغط Discover new keywords واكتب ما تبيعه، ثم أضف الكلمات المناسبة إلى الخطة. من صفحة Forecast احفظ الخطة.", href: "/google/aw/keywordplanner", find: ["Discover new keywords", "Forecast"], done: (s) => all(s.google.keywordPlans).some((p) => p.status !== "REMOVED" && p.adGroups.reduce((n, g) => n + g.keywords.length, 0) >= 5) },
      { kind: "do", id: "ar", title: "ثلاث كلمات عربية على الأقل في الخطة", why: "أغلب البحث المحلي بالعربية، والمنافسة على الكلمة الإنجليزية مختلفة.", how: "جرّب الاسم مع نية: سعر، توصيل، قريب مني.", href: "/google/aw/keywordplanner", find: ["Discover new keywords"], done: (s) => all(s.google.keywordPlans).some((p) => p.status !== "REMOVED" && p.adGroups.flatMap((g) => g.keywords).filter((k) => /\p{Script=Arabic}/u.test(k.text)).length >= 3) },
      { kind: "ask", id: "q", title: "كلمتان: «سماعات» بحثها كبير، و«شراء سماعات بلوتوث» بحثها قليل. ميزانيتك صغيرة. بأيهما تبدأ؟", options: ["سماعات، لأن البحث أكبر", "شراء سماعات بلوتوث، لأن النية أوضح", "الاثنتان بالميزانية نفسها"], correct: 1, explain: "«سماعات» يكتبها من يريد صورة أو إصلاحاً أو معلومة. بميزانية صغيرة ابدأ بمن يريد الشراء." },
    ],
  },
  {
    id: "g11", track: "google", unit: 10, minutes: 8, title: "شخّص حملتك بأرقامها",
    intro: "العميل يسأل: لماذا هذه النتيجة؟ الجواب في ثلاثة أماكن: حصة الظهور، والأجهزة، والأيام.",
    myth: "إذا قلّ الظهور فارفع العرض. الصحيح: اعرف أولاً هل ضاع الظهور بسبب الميزانية أم بسبب الترتيب.",
    source: "https://support.google.com/google-ads/answer/2497703",
    steps: [
      { kind: "do", id: "weeks", title: "بيانات أسبوعين على الأقل", why: "أسبوع واحد يتأثر بيوم سيئ أو عطلة.", how: "اضغط +1w في الشريط العلوي حتى يصبح عندك 14 يوماً من الصرف.", href: "/google/aw/campaigns", find: ["+1w"], done: (s) => spendDays(s, "google") >= 14 },
      { kind: "ask", id: "budget", title: "حصة الظهور المفقودة بسبب الميزانية 45%، وبسبب الترتيب 5%، وتكلفة التحويل ممتازة. ماذا تفعل؟", options: ["أحسّن جودة الإعلان", "أزيد الميزانية تدريجياً", "أوقف الحملة"], correct: 1, explain: "الإعلان ينافس جيداً لكن المال ينتهي مبكراً. زد الميزانية بخطوات وراقب تكلفة التحويل." },
      { kind: "ask", id: "rank", title: "العكس: المفقودة بسبب الترتيب 60%، وبسبب الميزانية صفر. أول ما تراجعه؟", options: ["الميزانية", "ملاءمة الإعلان والصفحة، ثم العرض", "اللغة"], correct: 1, explain: "المال موجود لكنك تخسر المزاد. الترتيب يعتمد على العرض وجودة الإعلان والصفحة معاً." },
      { kind: "do", id: "device", title: "عدّل الأجهزة أو جدول الإعلان في حملة", why: "إذا كان الهاتف يصرف أكثر ويبيع أقل، أو الليل بلا طلبات، فالقرار هنا.", how: "من Ad schedule أضف ساعات عملك، أو من Devices عدّل العرض لجهاز.", href: "/google/aw/adschedule", find: ["Ad schedule", "Edit"], done: (s) => all(s.google.campaignCriteria).some((k) => k.status !== "REMOVED" && (k.target.kind === "AD_SCHEDULE" || (k.target.kind === "DEVICE" && k.bidModifier != null && k.bidModifier !== 1))) },
    ],
  },
  {
    id: "g12", track: "google", unit: 12, minutes: 9, title: "وسّع إلى قناة ثانية بميزانية منفصلة",
    intro: "بعد أن تثبت حملة البحث، جرّب Performance Max أو Demand Gen بميزانيتها وحدها، وقِس ما أضافته.",
    myth: "كل التحويلات في الحملة الجديدة مكسب جديد. الصحيح: بعضها كان سيأتي من حملة البحث. قارن مجموع الحساب قبل وبعد.",
    source: "https://support.google.com/google-ads/answer/10724817",
    steps: [
      { kind: "do", id: "second", title: "أنشئ حملة Performance Max أو Demand Gen أو Video", why: "تصل إلى ناس لا يبحثون عنك الآن.", how: "من New campaign اختر الهدف ثم نوع الحملة، وأكمل حتى Publish campaign.", href: NEW_GOOGLE, find: ["Publish campaign", "Next", "Continue"], done: (s) => all(s.google.campaigns).some((c) => ["PERFORMANCE_MAX", "DEMAND_GEN", "VIDEO"].includes(c.type) && c.status !== "REMOVED" && !c.isDraft) },
      { kind: "do", id: "keep", title: "حملة البحث ما زالت مفعّلة", why: "لا توقف ما يعمل لتجرب شيئاً جديداً.", how: "تأكد من حالة حملة البحث في جدول الحملات.", href: "/google/aw/campaigns", find: ["Status: "], done: (s) => live(s).length > 0 },
      { kind: "ask", id: "q", title: "الحملة الجديدة جابت 20 طلباً، ومجموع طلبات الحساب زاد 4 فقط. ماذا تستنتج؟", options: ["الحملة الجديدة ممتازة", "أغلب طلباتها كانت ستأتي أصلاً", "حملة البحث معطلة"], correct: 1, explain: "المهم هو الزيادة في مجموع الحساب. هنا أضافت 4 طلبات فقط مقابل ميزانيتها كلها." },
    ],
  },
  {
    id: "m4", track: "meta", unit: 4, minutes: 6, title: "قياس يصمد",
    intro: "البكسل وحده يفقد جزءاً من المشتريات بسبب المتصفحات. لهذا يرسل الموقع الحدث من الخادم أيضاً.",
    myth: "البكسل و Conversions API يضاعفان العدد. الصحيح: مع رقم حدث مشترك تحذف Meta النسخة المكررة.",
    source: "https://www.facebook.com/business/help/2041148702652965",
    steps: [
      { kind: "do", id: "both", title: "بكسل و Conversions API معاً", why: "ما يضيع من المتصفح يصل من الخادم.", how: "اضغط Connect data ثم Web، وعند اختيار طريقة الربط خذ Conversions API and Meta Pixel.", href: "/meta/events_manager", find: ["Conversions API", "Connect data"], done: (s) => all(s.meta.datasets).some((d) => d.connections.filter((c) => c.status === "active").length >= 2) },
      { kind: "ask", id: "dup", title: "Meta تقول 168 شراء والمتجر فيه 86. أول شك؟", options: ["الإعلان ممتاز", "الحدث يُرسل مرتين بلا رقم حدث مشترك", "المتجر ضيّع طلبات"], correct: 1, explain: "الضعف تقريباً يعني غالباً أن البكسل والخادم يرسلان الشراء نفسه من غير Event ID موحد." },
      { kind: "ask", id: "late", title: "حملة أمس تظهر بلا مشتريات. متى تحكم؟", options: ["الآن", "بعد أن يمر وقت الإسناد وتتجمع الأحداث", "بعد شهر"], correct: 1, explain: "المشتريات تُنسب إلى يوم التفاعل وقد تصل متأخرة. أعطها أياماً قبل القرار." },
    ],
  },
  {
    id: "m5", track: "meta", unit: 5, minutes: 7, title: "جمهور مخصص وجمهور مشابه",
    intro: "أغلى جمهور عندك هو من يعرفك. ابنِ جمهوراً من زوارك، ثم اطلب من Meta من يشبه أفضلهم.",
    myth: "كل المشابهين مثل بعض. الصحيح: المصدر هو الذي يقرر. مشابه المشترين أقوى من مشابه كل الزوار.",
    source: "https://www.facebook.com/business/help/164749007013531",
    steps: [
      { kind: "do", id: "custom", title: "أنشئ جمهوراً مخصصاً", why: "زوار الموقع أو المتفاعلون مع حسابك أقرب للشراء.", how: "اضغط Create audience ثم Custom audience، واختر المصدر ومدة الاحتفاظ.", href: "/meta/adsmanager/audiences", find: ["Custom audience", "Create audience"], done: (s) => all(s.meta.customAudiences).some((a) => a.type === "custom" && a.status !== "deleted") },
      { kind: "do", id: "lookalike", title: "أنشئ جمهوراً مشابهاً", why: "يوسّع الوصول إلى من يشبه مصدرك.", how: "اضغط Create audience ثم Lookalike audience، واختر المصدر والنسبة.", href: "/meta/adsmanager/audiences", find: ["Lookalike audience", "Create audience"], done: (s) => all(s.meta.customAudiences).some((a) => a.type === "lookalike" && a.status !== "deleted") },
      { kind: "ask", id: "q", title: "حملة لجلب زبائن جدد في الأردن. من تستبعد؟", options: ["من اشترى مؤخراً", "من عمره أقل من 30", "سكان عمّان"], correct: 0, explain: "استبعاد من اشترى يمنع أن تدفع لتصل إلى زبون عندك أصلاً." },
    ],
  },
  {
    id: "m6", track: "meta", unit: 7, minutes: 6, title: "الميزانية ومرحلة التعلم",
    intro: "كل مجموعة تحتاج نحو 50 نتيجة في الأسبوع لتخرج من التعلم. كثرة المجموعات تقسّم المال والإشارة.",
    myth: "مجموعات أكثر تعني اختباراً أفضل. الصحيح: بميزانية صغيرة تبقى كلها في Learning limited.",
    source: "https://www.facebook.com/business/help/112167992830700",
    steps: [
      { kind: "do", id: "cbo", title: "حملة بميزانية على مستوى الحملة", why: "يوزع النظام المال على المجموعة الأفضل بدل أن تقسمه أنت.", how: "في إعدادات الحملة فعّل ميزانية الحملة في قسم Budget.", href: NEW_META, find: ["Budget", "Edit"], done: (s) => metaCampaigns(s).some((c) => c.advantageCampaignBudget && c.budget) },
      { kind: "do", id: "week", title: "أسبوع من الصرف بلا تعديل كبير", why: "كل تعديل كبير يعيد التعلم من الصفر.", how: "انشر الحملة ثم اضغط +1w.", href: NEW_META, find: ["+1w"], done: (s) => spendDays(s, "meta") >= 7 },
      { kind: "ask", id: "q", title: "تكلفة الشراء 10، وميزانيتك 20 يومياً على 5 مجموعات. ما المشكلة؟", options: ["لا مشكلة", "كل مجموعة ستحصل على 3 مشتريات أسبوعياً تقريباً، بعيداً عن 50", "الميزانية كبيرة"], correct: 1, explain: "20 × 7 = 140 في الأسبوع، أي 14 شراء موزعة على 5 مجموعات. ادمجها في مجموعة أو اثنتين." },
    ],
  },
  {
    id: "m7", track: "meta", unit: 8, minutes: 8, title: "كتالوج وإعلانات منتجات",
    intro: "بدل أن تصمم إعلاناً لكل منتج، ترفع المنتجات مرة وتعرض Meta المناسب لكل شخص.",
    myth: "الكتالوج للمتاجر الضخمة فقط. الصحيح: يفيد من بضع عشرات من المنتجات إذا كانت الصور والأسعار مرتبة.",
    source: "https://www.facebook.com/business/help/125074381480892",
    steps: [
      { kind: "do", id: "items", title: "كتالوج فيه خمسة منتجات على الأقل", why: "بدون منتجات لا يوجد ما يُعرض.", how: "إذا لم يكن عندك كتالوج فاضغط Create catalog أولاً، ثم افتحه واضغط Add items. تستطيع رفع ملف منتجات بالدينار.", href: "/meta/commerce", find: ["Add items", "Items", "Create catalog"], done: (s) => all(s.meta.catalogs).some((c) => all(s.meta.products).filter((p) => p.catalogId === c.id).length >= 5) },
      { kind: "do", id: "campaign", title: "حملة Sales مربوطة بالكتالوج", why: "هنا تتحول المنتجات إلى إعلانات تلقائية.", how: "في إعدادات حملة المبيعات فعّل Catalog واختر الكتالوج.", href: NEW_META, find: ["Catalog", "Edit"], done: (s) => metaCampaigns(s).some((c) => c.objective === "OUTCOME_SALES" && c.catalogId) },
      { kind: "ask", id: "q", title: "منتج نفد من المخزون وما زال «in stock» في الكتالوج. ماذا يحدث؟", options: ["يتوقف وحده", "تدفع على نقرات لمنتج لا يُباع", "يرتفع سعره"], correct: 1, explain: "Meta تصدّق الكتالوج. حدّث التوفر كلما تغيّر المخزون." },
    ],
  },
  {
    id: "m8", track: "meta", unit: 10, minutes: 7, title: "تقرير وقاعدة تحميك",
    intro: "الإدارة اليومية تقرير ثابت تقرؤه بسرعة، وقاعدة توقف الخسارة وأنت نائم.",
    myth: "أراقب الحساب كل ساعة. الصحيح: راجع مرة في اليوم وضع حدوداً آلية، فالتعديل الكثير يضر التعلم.",
    source: "https://www.facebook.com/business/help/1694779440789213",
    steps: [
      { kind: "do", id: "report", title: "احفظ تقريراً", why: "تقارن الشيء نفسه كل مرة بدل أن تبني الجدول من جديد.", how: "افتح Ads Reporting، اختر الأعمدة والتقسيم، ثم Save.", href: "/meta/adsmanager/reporting", find: ["Save", "Create report"], done: (s) => all(s.meta.savedReports).length > 0 },
      { kind: "do", id: "rule", title: "أنشئ قاعدة آلية", why: "مثال: أوقف الإعلان إذا صرف ضعف تكلفة الشراء المقبولة بلا شراء.", how: "اضغط Create rule، حدد الشرط والإجراء.", href: "/meta/adsmanager/rules", find: ["Create rule"], done: (s) => all(s.meta.rules).length > 0 },
      { kind: "ask", id: "q", title: "التكرار صعد من 1.8 إلى 4.5، ونسبة النقر نزلت للنصف، والجمهور نفسه. التشخيص؟", options: ["إرهاق الإعلان، جهّز تصميماً بزاوية جديدة", "البكسل معطل", "الميزانية قليلة"], correct: 0, explain: "الناس أنفسهم رأوا الإعلان مرات كثيرة. الحل زاوية جديدة لا لون جديد." },
    ],
  },
];

const spendDays = (s: SimState, platform: "google" | "meta") => new Set(s.stats.filter((r) => r.platform === platform && (r.metrics.spend ?? 0) > 0).map((r) => r.date)).size;

function negatives(s: SimState): number {
  const kw = (t: { kind: string }) => t.kind === "KEYWORD";
  return [...all(s.google.campaignCriteria), ...all(s.google.adGroupCriteria)].filter((k) => k.negative && k.status !== "REMOVED" && kw(k.target)).length + all(s.google.sharedCriteria).filter((k) => kw(k.target)).length;
}
function hasNegative(s: SimState): boolean {
  return negatives(s) > 0;
}

/** The step works on a Search campaign, and there is none yet. */
export const needsCampaign = (step: DoStep, s: SimState | null): boolean => (!!step.campaign || /\/(adgroups|keywords|ads)\/new$/.test(step.href)) && !!s && search(s).length === 0;

/** Where a step happens in this workspace. */
export const stepHref = (step: DoStep, s: SimState | null): string => {
  const c = step.campaign && s ? search(s)[0] : undefined;
  return c ? `${step.href}?campaignId=${encodeURIComponent(c.id)}` : step.href;
};

export type Answers = Record<string, number>;
export const answerKey = (l: Lesson, step: Step) => `${l.id}.${step.id}`;
export const stepDone = (l: Lesson, step: Step, s: SimState | null, a: Answers): boolean => (step.kind === "ask" ? a[answerKey(l, step)] === step.correct : !!s && step.done(s));
export const lessonProgress = (l: Lesson, s: SimState | null, a: Answers) => {
  const done = l.steps.map((x) => stepDone(l, x, s, a));
  return { done, count: done.filter(Boolean).length, next: done.indexOf(false) };
};

/** The missions that practise one unit of a course. Only the Google and Meta courses have a simulator. */
export const missionsFor = (courseId: string, unit: number): Lesson[] => LESSONS.filter((l) => l.track === courseId && l.unit === unit);

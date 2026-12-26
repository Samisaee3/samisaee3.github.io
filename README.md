<div dir="rtl">

# مختبر الحملات (Hamla Lab)

محاكٍ مجاني لإعلانات Google وMeta بالمال التجريبي، بدروس عربية وسوق أردني. أنشئ حملة، مرّر الأيام في ثوانٍ، وتعلّم من النتائج.

**جرّبه:** https://samisaee3.github.io

- لا يتصل بأي حساب إعلاني، ولا يصرف، ولا ينشر
- بلا تسجيل. كل ما تنشئه يبقى في متصفحك
- نتائجه للتدريب، ولا تتنبأ بأداء حملة حقيقية

## كيف يبقى الموقع شغالاً

الموقع ملفات ثابتة على GitHub Pages، فلا خادم يتوقف. كل تعديل على فرع `main` يمر على فحص الأنواع والاختبارات وفحص المتصفح (`.github/workflows/deploy.yml`)، ولا يُنشر إلا إذا نجحت كلها. إن فشل شيء تبقى آخر نسخة سليمة على الإنترنت.

## التشغيل على جهازك

</div>

```
npm ci
npm run dev                # http://localhost:3000
npm run build:static       # the public site, in apps/web-static/out
node scripts/serve-static.mjs
npm test
```

<div dir="rtl">

على Windows: انقر مرتين على `run-windows.bat`. التفاصيل في [docs/WINDOWS.md](docs/WINDOWS.md).

للمطوّر أو Codex: ابدأ من [AGENTS.md](AGENTS.md)، ثم [خطة العمل](docs/CODEX_PLAN.md) و[سجل التغييرات](docs/HANDOFF.md).

## المصدر والرخصة

هذه نسخة معدّلة من [Paperbid](https://github.com/fakepersonvm/paperbid) من عمل Brayden Cruz، وليست النسخة الأصلية ولا يتبناها صاحبها. الرخصة [AGPL-3.0](LICENSE)، وانظر [NOTICE](NOTICE) و[TRADEMARKS.md](TRADEMARKS.md). أسماء الحزم الداخلية (`@paperbid/*`) بقيت كما هي في الكود.

لا علاقة للمشروع بشركتي Google وMeta. أسماؤهما علامات تجارية لأصحابها، وتُذكر لوصف ما يُحاكى فقط.

</div>

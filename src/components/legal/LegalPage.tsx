import React, { useEffect } from 'react';

type Section = { title: string; body: string[] };

const UPDATED = '30 نوفمبر 2026';
const PHONE = '01060918977';
const ADDRESS = 'كوبري واحد بحر البقر - أمام موقف السيارات، مركز الحسينية، الشرقية';

const PRIVACY: Section[] = [
  {
    title: '1. ما البيانات التي نجمعها',
    body: [
      'عند حجز موعد: الاسم، رقم الموبايل، التاريخ والوقت المختارين، نوع الزيارة، وأي ملاحظة تكتبها بنفسك. لا نطلب رقما قوميا ولا بيانات دفع.',
      'عند تفعيل الإشعارات (اختياري): رمز تقني للجهاز (Push token) يسمح لنا بإرسال تنبيهات من العيادة. لا نربطه باسمك أو رقمك.',
      'إحصائيات زيارات مجهولة: نستخدم Vercel Web Analytics لعد الزوار والصفحات المفتوحة. لا يستخدم ملفات تعريف ارتباط (كوكيز) ولا يحدد هوية شخص بعينه. لا نحسب زيارات لوحة الإدارة.',
    ],
  },
  {
    title: '2. لماذا نستخدمها',
    body: [
      'الاسم والرقم والموعد: لتسجيل الحجز والتواصل معك لتأكيده أو تعديله.',
      'الإشعارات: لإبلاغك بمواعيد العمل أو الإعلانات المهمة.',
      'الإحصائيات: لفهم عدد زوار الموقع وتحسينه.',
      'لا نبيع بياناتك ولا نستخدمها للإعلانات.',
    ],
  },
  {
    title: '3. من يطلع عليها',
    body: [
      'فريق العيادة المخول (الطبيب والسكرتارية) فقط، من خلال لوحة إدارة محمية بحساب. نستخدم مزودي خدمة تقنيين لتشغيل الموقع: Supabase (قاعدة البيانات)، Vercel (الاستضافة والإحصائيات)، وGoogle Firebase (الإشعارات). لا نشارك بياناتك مع أي جهة أخرى إلا إذا طلب القانون ذلك.',
    ],
  },
  {
    title: '4. مدة الاحتفاظ',
    body: [
      'نحتفظ ببيانات الحجز طوال مدة التعامل مع العيادة (مدى الحياة)، ويمكنك طلب حذفها في أي وقت وفق البند التالي. رمز الإشعارات يبقى حتى تلغي الإشعارات أو تتوقف عن استخدام الموقع.',
    ],
  },
  {
    title: '5. حقوقك',
    body: [
      `تقدر تطلب منا الاطلاع على بياناتك أو تصحيحها أو حذفها، وتقدر تلغي الإشعارات في أي وقت من إعدادات المتصفح. تواصل معنا على ${PHONE} أو في العيادة: ${ADDRESS}.`,
    ],
  },
  {
    title: '6. معلومة طبية مهمة',
    body: [
      'الموقع للتعريف بالعيادة وحجز المواعيد، ولا يقدم تشخيصا أو علاجا. لا تكتب في الملاحظات بيانات طبية حساسة، وفي الحالات الطارئة اتصل بالإسعاف أو اذهب لأقرب مستشفى.',
    ],
  },
  {
    title: '7. تحديث السياسة',
    body: ['قد نحدّث هذه الصفحة، وتاريخ آخر تحديث يظهر في أعلاها.'],
  },
];

const TERMS: Section[] = [
  {
    title: 'شروط الاستخدام',
    body: [
      '1. الموقع يعرّف بعيادة د. محمد السيد العطار ويتيح طلب حجز موعد.',
      '2. المعلومات الطبية في الموقع للتوعية العامة ولا تغني عن الكشف والاستشارة الطبية.',
      '3. طلب الحجز عبر الموقع لا يُعد موعدا مؤكدا إلا بعد أن تؤكده العيادة مع المريض. المواعيد حسب مواعيد العمل المعلنة، وقد تتغير للظروف.',
      '4. التزم بحضور الموعد، وإذا لم تقدر تحضر أبلغنا قبله بوقت كاف.',
      '5. اكتب بياناتك الصحيحة (الاسم ورقم موبايل شغال). لا تستخدم بيانات شخص آخر دون علمه.',
      '6. يُمنع إساءة استخدام الموقع أو إرسال طلبات وهمية أو محاولة الدخول للوحة الإدارة.',
      '7. يحق لك إلغاء الحجز في أي وقت دون أي رسوم.',
      '8. قد نعدّل هذه الشروط، واستمرارك في استخدام الموقع يعني موافقتك على النسخة المحدثة.',
      '9. القانون المطبق هو القانون المصري.',
    ],
  },
];

export const LegalPage: React.FC<{ kind: 'privacy' | 'terms' }> = ({ kind }) => {
  const isPrivacy = kind === 'privacy';
  const heading = isPrivacy ? 'سياسة الخصوصية' : 'شروط الاستخدام';
  const sections = isPrivacy ? PRIVACY : TERMS;

  useEffect(() => {
    const prev = document.title;
    document.title = `${heading} | د. محمد السيد العطار`;
    window.scrollTo({ top: 0 });
    return () => { document.title = prev; };
  }, [heading]);

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-800">
      <header className="bg-white border-b border-slate-200 px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <span className="font-bold text-sm">عيادة د. محمد السيد العطار</span>
          <a href="/" className="text-sm font-bold text-brand-royal hover:underline">الرجوع إلى الموقع</a>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-black">{heading}</h1>
          {isPrivacy && <p className="text-xs text-slate-500">آخر تحديث: {UPDATED}</p>}
        </div>
        {sections.map((s) => (
          <section key={s.title} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
            {(isPrivacy || sections.length > 1) && <h2 className="font-bold text-base">{s.title}</h2>}
            {s.body.map((p) => (
              <p key={p} className="text-sm leading-7 text-slate-700">{p}</p>
            ))}
          </section>
        ))}
        {!isPrivacy && <p className="text-xs text-slate-500">آخر تحديث: {UPDATED}</p>}
        <p className="text-xs text-slate-500">
          للتواصل: <span dir="ltr">{PHONE}</span> | {ADDRESS}
        </p>
        <nav className="flex gap-4 text-xs text-slate-500">
          <a href="/privacy" className="underline">سياسة الخصوصية</a>
          <a href="/terms" className="underline">شروط الاستخدام</a>
        </nav>
      </main>
    </div>
  );
};

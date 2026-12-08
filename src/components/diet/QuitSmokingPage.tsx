import React, { useEffect } from 'react';
import { ArrowRight, AlertTriangle, Clock, CigaretteOff, Lightbulb, CalendarCheck, ListChecks } from 'lucide-react';
import { Header } from '../layout/Header';
import { Footer } from '../layout/Footer';
import { ClinicNoticeBanner } from '../layout/ClinicNoticeBanner';
import { SheetDownload } from './SheetDownload';
import { DIET_PLANS } from '../../data/dietPlans';

/** The doctor's quit-smoking handout (4 A4 pages) as its own small page. Wording is the doctor's. */
const SHEET = '/downloads/quit-smoking-plan.pdf';

const go = (path: string) => (e: React.MouseEvent) => {
  e.preventDefault();
  window.history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'instant' });
};

const TIMELINE: [string, string][] = [
  ['بعد 20 دقيقة', 'النبض والضغط بيقلوا.'],
  ['بعد 12 ساعة', 'أول أكسيد الكربون في دمك بيخرج.'],
  ['بعد أسبوعين لـ 3 شهور', 'الدورة الدموية ووظايف الرئة بيتحسنوا.'],
  ['بعد 1 لـ 9 شهور', 'الكحة وضيق النفس بيقلوا.'],
  ['بعد سنة', 'خطر أمراض القلب بينزل للنص.'],
  ['بعد 5 سنين', 'خطر الجلطة الدماغية يقرب من غير المدخنين.'],
  ['بعد 10 سنين', 'خطر سرطان الرئة بينزل للنص.'],
];

const CRAVINGS = [
  'الرغبة بتاخد 5 دقايق وبتعدي، سواء دخنت أو لأ.',
  'اشرب مية باردة على مهل.',
  'امضغ علكة.',
  'نفس عميق 5 مرات.',
  'كلم حد.',
  'قوم اتحرك أو اطلع بره 3 دقايق.',
];

const BEFORE = [
  'اختار يوم محدد خلال أسبوعين، وقوله لحد قريب منك.',
  'شيل كل السجاير والطفايات والولاعات من البيت والعربية والشغل.',
  'اكتب المحفزات بتاعتك: القهوة، الأصحاب، التوتر، بعد الأكل، السواقة، الموبايل.',
  'جهز بديل لكل واحد: مية، علكة، مكسرات، مشي قصير، نفس عميق.',
];

const MISTAKES = [
  'سيجارة واحدة بس. مفيش سيجارة واحدة.',
  'القهوة مع أصحاب مدخنين في أول أسبوعين.',
  'تقليل عدد السجاير بدل الوقف الكامل.',
  'إنك تفتكر الدوا هيشتغل من غير ما تغيّر الروتين.',
];

const FOLLOW_UP = ['بعد أسبوع من يوم الإقلاع.', 'بعد شهر.', 'بعد 3 شهور.'];

const Card: React.FC<{ icon: React.ReactNode; title: string; children: React.ReactNode }> = ({ icon, title, children }) => (
  <section className="rounded-2xl border border-slate-200 bg-white p-5">
    <h2 className="flex items-center gap-2 font-extrabold text-lg text-brand-royal-dark mb-3">
      <span className="w-9 h-9 rounded-xl bg-brand-royal/10 text-brand-royal flex items-center justify-center shrink-0">{icon}</span>
      {title}
    </h2>
    {children}
  </section>
);

const Bullets: React.FC<{ items: string[] }> = ({ items }) => (
  <ul className="space-y-2">
    {items.map((it) => (
      <li key={it} className="flex gap-2.5 text-slate-700 text-[15px] leading-relaxed">
        <span className="mt-2 w-2 h-2 rounded-full bg-brand-cyan shrink-0" />
        <span>{it}</span>
      </li>
    ))}
  </ul>
);

export const QuitSmokingPage: React.FC = () => {
  useEffect(() => {
    const prev = document.title;
    document.title = 'خطة الإقلاع عن التدخين | عيادة د. محمد السيد العطار';
    return () => { document.title = prev; };
  }, []);

  return (
    <div className="min-h-screen bg-brand-bg" dir="rtl">
      <ClinicNoticeBanner />
      <Header />
      <main className="max-w-4xl mx-auto px-4 pt-8 pb-4">
        <a href="/#diet" onClick={go('/#diet')} className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-royal mb-5 hover:underline">
          <ArrowRight className="w-4 h-4" /> الرجوع لموقع العيادة
        </a>

        <div className="flex items-center gap-3 mb-2">
          <span className="w-12 h-12 rounded-xl bg-brand-royal text-white flex items-center justify-center shrink-0"><CigaretteOff className="w-6 h-6" /></span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-royal-dark">خطة الإقلاع عن التدخين</h1>
        </div>
        <p className="border-r-4 border-brand-lime pr-3 text-slate-600 mb-6">
          خطة 12 أسبوع، أسبوع بأسبوع، من الدكتور محمد السيد العطار. الخطة دي ماشية مع الدوا اللي الدكتور هيحدده.
        </p>

        <SheetDownload
          large
          href={SHEET}
          fileName="elattar-clinic-quit-smoking-plan.pdf"
          title="خطة الإقلاع عن التدخين كاملة (PDF)"
          note="4 صفحات بحجم A4 — تقدر تحفظها على الموبايل أو تطبعها."
        />

        <div className="mt-6 grid md:grid-cols-2 gap-4">
          <Card icon={<Clock className="w-5 h-5" />} title="إيه اللي بيحصل لما تبطل">
            <ul className="space-y-2">
              {TIMELINE.map(([when, what]) => (
                <li key={when} className="text-[15px] leading-relaxed text-slate-700">
                  <strong className="text-brand-royal-dark">{when}:</strong> {what}
                </li>
              ))}
            </ul>
          </Card>

          <Card icon={<Lightbulb className="w-5 h-5" />} title="لما تجيلك الرغبة">
            <Bullets items={CRAVINGS} />
            <p className="mt-3 rounded-xl bg-brand-lime-light px-3 py-2 text-sm text-slate-700 leading-relaxed">
              المهم إنك متستناهش لحد ما تعدي، لأنها بتعدي.
            </p>
          </Card>

          <Card icon={<CalendarCheck className="w-5 h-5" />} title="قبل يوم الإقلاع">
            <Bullets items={BEFORE} />
          </Card>

          <Card icon={<ListChecks className="w-5 h-5" />} title="أخطاء بتوقع الناس">
            <Bullets items={MISTAKES} />
            <p className="mt-3 text-sm text-slate-700 leading-relaxed">
              ولو رجعت دخنت: ده مش فشل، ده جزء من الطريق. معظم اللي بيبطلوا بيحاولوا أكتر من مرة. حدد إيه اللي وقعك بالظبط، وارجع توقف في نفس اليوم أو اليوم اللي بعده، مش الشهر الجاي.
            </p>
          </Card>
        </div>

        <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-extrabold text-lg text-brand-royal-dark mb-2">أعراض الانسحاب والمتابعة</h2>
          <p className="text-[15px] leading-relaxed text-slate-700">
            عصبية، صداع، صعوبة تركيز، زيادة شهية، كحة، صعوبة نوم. دي طبيعية، وبتوصل أشدها في أول أسبوع، وبتخف بعد 2 لـ 4 أسابيع. مش علامة إن حاجة غلط، دي علامة إن جسمك بيرجع طبيعي.
          </p>
          <p className="mt-3 text-[15px] leading-relaxed text-slate-700">
            <strong className="text-brand-royal-dark">المتابعة في العيادة:</strong>{' '}
            {FOLLOW_UP.join(' ')}
          </p>
        </section>

        <div className="mt-4 rounded-2xl bg-brand-royal-dark text-white p-5 flex gap-3 leading-relaxed">
          <AlertTriangle className="w-6 h-6 text-yellow-300 shrink-0 mt-0.5" />
          <div>
            <strong className="block text-yellow-300 mb-1">متى تتواصل مع الدكتور؟</strong>
            <span>لو حسيت بألم في الصدر أو ضيق نفس شديد أو إغماء، اتصل بالإسعاف 123 فوراً. ولو الأعراض خفيفة أو متكررة، تعالى العيادة.</span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <a href="/booking" className="px-5 py-2.5 rounded-xl bg-brand-royal text-white font-bold hover:bg-brand-royal-dark transition">احجز كشف أونلاين</a>
          <a href={`/diet/${DIET_PLANS[0].slug}`} onClick={go(`/diet/${DIET_PLANS[0].slug}`)} className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 font-bold text-brand-royal-dark hover:border-brand-cyan transition inline-flex items-center gap-2">
            الأنظمة الغذائية <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </main>
      <Footer />
    </div>
  );
};

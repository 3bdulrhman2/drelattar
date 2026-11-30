import React, { useEffect, useState } from 'react';
import { ArrowRight, ArrowLeft, Phone, MapPin, Clock, CheckCircle2, XCircle, Scale, Lightbulb, AlertTriangle, Salad, Bone, Thermometer, Droplet, Heart, Leaf, Droplets, Shield, Wind, TrendingUp } from 'lucide-react';
import { DIET_PLANS, DIET_NOTE } from '../../data/dietPlans';
import { PREVIEW_BASE as B } from '../../lib/previewMode';
import { Header } from '../layout/Header';
import { Footer } from '../layout/Footer';
import { ClinicNoticeBanner } from '../layout/ClinicNoticeBanner';
import type { DietBlock, DietPlan, DietTone } from '../../data/dietPlans';

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  bone: Bone, thermometer: Thermometer, droplet: Droplet, heart: Heart, leaf: Leaf,
  droplets: Droplets, shield: Shield, wind: Wind, 'trending-up': TrendingUp, scale: Scale,
};

const TONE: Record<DietTone, { box: string; head: string; dot: string; Icon: React.ComponentType<{ className?: string }> }> = {
  best: { box: 'bg-emerald-50 border-emerald-200', head: 'text-emerald-800', dot: 'bg-emerald-500', Icon: CheckCircle2 },
  avoid: { box: 'bg-rose-50 border-rose-200', head: 'text-rose-800', dot: 'bg-rose-500', Icon: XCircle },
  moderate: { box: 'bg-amber-50 border-amber-200', head: 'text-amber-800', dot: 'bg-amber-500', Icon: Scale },
  tips: { box: 'bg-sky-50 border-sky-200', head: 'text-sky-800', dot: 'bg-sky-500', Icon: Lightbulb },
};

const CLINIC_PHONE = '01060918977';
const DOCTOR_PHONE = '01007347945';
const ADDRESS = 'كوبري واحد بحر البقر - أمام موقف السيارات';

const go = (path: string) => (e: React.MouseEvent) => {
  e.preventDefault();
  window.history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'instant' });
};

const goSection = (id: string) => (e: React.MouseEvent) => {
  e.preventDefault();
  window.history.pushState(null, '', `${B}/#${id}`);
  window.dispatchEvent(new PopStateEvent('popstate'));
  let n = 0;
  const t = setInterval(() => {
    const el = document.getElementById(id);
    if (el) { el.scrollIntoView({ block: 'start' }); clearInterval(t); } else if (++n > 40) clearInterval(t);
  }, 50);
};

const Block: React.FC<{ block: DietBlock }> = ({ block }) => {
  const s = TONE[block.tone];
  return (
    <div className={`rounded-2xl border p-5 ${s.box}`}>
      <h3 className={`flex items-center gap-2 font-extrabold text-lg mb-3 ${s.head}`}>
        <s.Icon className="w-5 h-5" />{block.title}
      </h3>
      <ul className="space-y-2">
        {block.items.map((it) => (
          <li key={it} className="flex gap-2.5 text-slate-700 text-[15px] leading-relaxed">
            <span className={`mt-2 w-2 h-2 rounded-full shrink-0 ${s.dot}`} />
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

/** Home page section: a grid of cards, one per diet sheet. */
export const DietSection: React.FC = () => (
  <section id="diet" className="py-16 sm:py-20 bg-white" dir="rtl">
    <div className="max-w-6xl mx-auto px-4">
      <div className="text-center mb-10">
        <span className="inline-flex items-center gap-2 text-brand-royal bg-brand-cyan/10 px-4 py-1.5 rounded-full text-sm font-bold mb-3">
          <Salad className="w-4 h-4" /> نصائح غذائية للمريض
        </span>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-royal-dark">الأنظمة الغذائية</h2>
        <p className="text-slate-600 mt-2 max-w-2xl mx-auto">إرشادات الأكل المناسبة لكل حالة، من الدكتور محمد السيد العطار. اختر حالتك لتقرأ النظام.</p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {DIET_PLANS.map((p) => {
          const Icon = ICONS[p.icon] || Salad;
          return (
            <a key={p.slug} href={`${B}/diet/${p.slug}`} onClick={go(`${B}/diet/${p.slug}`)}
              className="group flex flex-col items-center text-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-white hover:border-brand-cyan hover:shadow-lg transition p-4">
              <span className="w-12 h-12 rounded-xl bg-brand-royal text-white flex items-center justify-center group-hover:scale-105 transition"><Icon className="w-6 h-6" /></span>
              <span className="font-bold text-brand-royal-dark text-sm sm:text-[15px] leading-snug">{p.title.replace('نظام الأكل ', '')}</span>
            </a>
          );
        })}
      </div>
      <p className="text-center text-xs text-slate-500 mt-2">{DIET_NOTE}</p>
    </div>
  </section>
);

const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen bg-brand-bg" dir="rtl">
    <ClinicNoticeBanner />
    <Header />
    <main className="max-w-4xl mx-auto px-4 pt-8 pb-4">
      {children}</main>
    <Footer />
  </div>
);

const PlanView: React.FC<{ plan: DietPlan }> = ({ plan }) => {
  const Icon = ICONS[plan.icon] || Salad;
  const idx = DIET_PLANS.findIndex((p) => p.slug === plan.slug);
  const next = DIET_PLANS[(idx + 1) % DIET_PLANS.length];
  return (
    <>
      <div className="flex items-center gap-3 mb-2">
        <span className="w-12 h-12 rounded-xl bg-brand-royal text-white flex items-center justify-center shrink-0"><Icon className="w-6 h-6" /></span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-royal-dark">{plan.title}</h1>
      </div>
      <p className="border-r-4 border-brand-lime pr-3 text-slate-600 mb-6">{plan.goalLabel} {plan.goal}</p>
      <div className="grid md:grid-cols-2 gap-4">
        {plan.blocks.map((b) => <Block key={b.title} block={b} />)}
      </div>
      <div className="mt-4 rounded-2xl bg-brand-royal-dark text-white p-5 flex gap-3 leading-relaxed">
        <AlertTriangle className="w-6 h-6 text-yellow-300 shrink-0 mt-0.5" />
        <p><strong className="text-yellow-300">{plan.callout.label}</strong> {plan.callout.text}</p>
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <a href={`${B}/booking`} className="px-5 py-2.5 rounded-xl bg-brand-royal text-white font-bold hover:bg-brand-royal-dark transition">احجز كشف أونلاين</a>
        <a href={`${B}/diet/${next.slug}`} onClick={go(`${B}/diet/${next.slug}`)} className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 font-bold text-brand-royal-dark hover:border-brand-cyan transition inline-flex items-center gap-2">{next.title.replace('نظام الأكل ', '')} <ArrowLeft className="w-4 h-4" /></a>
      </div>
    </>
  );
};

/** /diet (all sheets) and /diet/<slug> (one sheet). */
export const DietPage: React.FC = () => {
  // The page switches between sheets without a route change, so follow the address bar here.
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const sync = () => setPath(window.location.pathname);
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  const m = path.toLowerCase().match(/^\/diet\/([a-z-]+)\/?$/);
  const plan = m ? DIET_PLANS.find((p) => p.slug === m[1]) : undefined;
  useEffect(() => {
    const prev = document.title;
    document.title = plan ? `${plan.title} | عيادة د. محمد السيد العطار` : 'الأنظمة الغذائية | عيادة د. محمد السيد العطار';
    return () => { document.title = prev; };
  }, [plan]);
  return (
    <Shell>
      <a href={`${B}/#diet`} onClick={goSection('diet')} className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-royal mb-5 hover:underline"><ArrowRight className="w-4 h-4" /> الرجوع لموقع العيادة</a>
      {plan ? <PlanView plan={plan} /> : (
        <>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-royal-dark mb-2">الأنظمة الغذائية</h1>
          <p className="text-slate-600 mb-6">اختر حالتك لتقرأ نظام الأكل المناسب.</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {DIET_PLANS.map((p) => {
              const Icon = ICONS[p.icon] || Salad;
              return (
                <a key={p.slug} href={`${B}/diet/${p.slug}`} onClick={go(`${B}/diet/${p.slug}`)} className="flex items-center gap-3 rounded-2xl bg-white border border-slate-200 hover:border-brand-cyan hover:shadow p-4 transition">
                  <span className="w-11 h-11 rounded-xl bg-brand-royal text-white flex items-center justify-center shrink-0"><Icon className="w-5 h-5" /></span>
                  <span className="font-bold text-brand-royal-dark">{p.title}</span>
                </a>
              );
            })}
          </div>
        </>
      )}
    </Shell>
  );
};
  let n = 0;
  const t = setInterval(() => {
    const el = document.getElementById(id);
    if (el) { el.scrollIntoView({ block: 'start' }); clearInterval(t); } else if (++n > 40) clearInterval(t);
  }, 50);
};

const Block: React.FC<{ block: DietBlock }> = ({ block }) => {
  const s = TONE[block.tone];
  return (
    <div className={`rounded-2xl border p-5 ${s.box}`}>
      <h3 className={`flex items-center gap-2 font-extrabold text-lg mb-3 ${s.head}`}>
        <s.Icon className="w-5 h-5" />{block.title}
      </h3>
      <ul className="space-y-2">
        {block.items.map((it) => (
          <li key={it} className="flex gap-2.5 text-slate-700 text-[15px] leading-relaxed">
            <span className={`mt-2 w-2 h-2 rounded-full shrink-0 ${s.dot}`} />
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

/** Home page section: a grid of cards, one per diet sheet. */
export const DietSection: React.FC = () => (
  <section id="diet" className="py-16 sm:py-20 bg-white" dir="rtl">
    <div className="max-w-6xl mx-auto px-4">
      <div className="text-center mb-10">
        <span className="inline-flex items-center gap-2 text-brand-royal bg-brand-cyan/10 px-4 py-1.5 rounded-full text-sm font-bold mb-3">
          <Salad className="w-4 h-4" /> نصائح غذائية للمريض
        </span>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-royal-dark">الأنظمة الغذائية</h2>
        <p className="text-slate-600 mt-2 max-w-2xl mx-auto">إرشادات الأكل المناسبة لكل حالة، من الدكتور محمد السيد العطار. اختر حالتك لتقرأ النظام.</p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {DIET_PLANS.map((p) => {
          const Icon = ICONS[p.icon] || Salad;
          return (
            <a key={p.slug} href={`${B}/diet/${p.slug}`} onClick={go(`${B}/diet/${p.slug}`)}
              className="group flex flex-col items-center text-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-white hover:border-brand-cyan hover:shadow-lg transition p-4">
              <span className="w-12 h-12 rounded-xl bg-brand-royal text-white flex items-center justify-center group-hover:scale-105 transition"><Icon className="w-6 h-6" /></span>
              <span className="font-bold text-brand-royal-dark text-sm sm:text-[15px] leading-snug">{p.title.replace('نظام الأكل ', '')}</span>
            </a>
          );
        })}
      </div>
      <p className="text-center text-xs text-slate-500 mt-2">{DIET_NOTE}</p>
    </div>
  </section>
);

const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen bg-brand-bg" dir="rtl">
    <ClinicNoticeBanner />
    <Header />
    <main className="max-w-4xl mx-auto px-4 pt-8 pb-4">
      {children}</main>
    <Footer />
  </div>
);

const PlanView: React.FC<{ plan: DietPlan }> = ({ plan }) => {
  const Icon = ICONS[plan.icon] || Salad;
  const idx = DIET_PLANS.findIndex((p) => p.slug === plan.slug);
  const next = DIET_PLANS[(idx + 1) % DIET_PLANS.length];
  return (
    <>
      <div className="flex items-center gap-3 mb-2">
        <span className="w-12 h-12 rounded-xl bg-brand-royal text-white flex items-center justify-center shrink-0"><Icon className="w-6 h-6" /></span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-royal-dark">{plan.title}</h1>
      </div>
      <p className="border-r-4 border-brand-lime pr-3 text-slate-600 mb-6">{plan.goalLabel} {plan.goal}</p>
      <div className="grid md:grid-cols-2 gap-4">
        {plan.blocks.map((b) => <Block key={b.title} block={b} />)}
      </div>
      <div className="mt-4 rounded-2xl bg-brand-royal-dark text-white p-5 flex gap-3 leading-relaxed">
        <AlertTriangle className="w-6 h-6 text-yellow-300 shrink-0 mt-0.5" />
        <p><strong className="text-yellow-300">{plan.callout.label}</strong> {plan.callout.text}</p>
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <a href={`${B}/booking`} className="px-5 py-2.5 rounded-xl bg-brand-royal text-white font-bold hover:bg-brand-royal-dark transition">احجز كشف أونلاين</a>
        <a href={`${B}/diet/${next.slug}`} onClick={go(`${B}/diet/${next.slug}`)} className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 font-bold text-brand-royal-dark hover:border-brand-cyan transition inline-flex items-center gap-2">{next.title.replace('نظام الأكل ', '')} <ArrowLeft className="w-4 h-4" /></a>
      </div>
    </>
  );
};

/** /diet (all sheets) and /diet/<slug> (one sheet). */
export const DietPage: React.FC = () => {
  const m = window.location.pathname.toLowerCase().match(/^\/diet\/([a-z-]+)\/?$/);
  const plan = m ? DIET_PLANS.find((p) => p.slug === m[1]) : undefined;
  useEffect(() => {
    const prev = document.title;
    document.title = plan ? `${plan.title} | عيادة د. محمد السيد العطار` : 'الأنظمة الغذائية | عيادة د. محمد السيد العطار';
    return () => { document.title = prev; };
  }, [plan]);
  return (
    <Shell>
      <a href={`${B}/#diet`} onClick={goSection('diet')} className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-royal mb-5 hover:underline"><ArrowRight className="w-4 h-4" /> الرجوع لموقع العيادة</a>
      {plan ? <PlanView plan={plan} /> : (
        <>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-royal-dark mb-2">الأنظمة الغذائية</h1>
          <p className="text-slate-600 mb-6">اختر حالتك لتقرأ نظام الأكل المناسب.</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {DIET_PLANS.map((p) => {
              const Icon = ICONS[p.icon] || Salad;
              return (
                <a key={p.slug} href={`${B}/diet/${p.slug}`} onClick={go(`${B}/diet/${p.slug}`)} className="flex items-center gap-3 rounded-2xl bg-white border border-slate-200 hover:border-brand-cyan hover:shadow p-4 transition">
                  <span className="w-11 h-11 rounded-xl bg-brand-royal text-white flex items-center justify-center shrink-0"><Icon className="w-5 h-5" /></span>
                  <span className="font-bold text-brand-royal-dark">{p.title}</span>
                </a>
              );
            })}
          </div>
        </>
      )}
    </Shell>
  );
};

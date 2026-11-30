import React from 'react';
import { Stethoscope } from 'lucide-react';
import { useContent } from '../../context/ContentContext';
import { computePresence } from '../layout/DoctorPresence';
import { getCairoTodayString } from '../../lib/cairoTime';

export const PresenceToggle: React.FC = () => {
  const { data, updatePresence } = useContent();
  const ov = (data.visibility as any)?.presence as { mode: 'auto' | 'in' | 'out'; date: string } | undefined;
  const today = getCairoTodayString();
  const mode = ov && ov.date === today ? ov.mode : 'auto';
  const st = computePresence(new Date(), ov, data.bookingSettings?.isClosedToday);
  const opt = (m: 'auto' | 'in' | 'out', label: string) => (
    <button type="button" onClick={() => updatePresence({ mode: m, date: today })} aria-pressed={mode === m}
      className={`px-4 py-2 rounded-xl text-sm font-bold border transition ${mode === m ? 'bg-brand-royal text-white border-brand-royal' : 'bg-white text-slate-700 border-slate-300 hover:border-brand-cyan'}`}>{label}</button>
  );
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 mb-6" dir="rtl" data-testid="presence-toggle">
      <h3 className="flex items-center gap-2 font-extrabold text-brand-royal-dark mb-1"><Stethoscope className="w-5 h-5" /> مؤشر "الدكتور في العيادة الآن"</h3>
      <p className="text-sm text-slate-600 mb-3">الوضع التلقائي يعتمد على مواعيد العمل. لو الدكتور وصل بدري أو اتأخر أو مش موجود، اختار يدوياً. الاختيار اليدوي يسري لليوم الحالي فقط ويرجع تلقائي من اليوم التالي.</p>
      <div className="flex flex-wrap gap-2 mb-3">{opt('auto', 'تلقائي حسب المواعيد')}{opt('in', 'الدكتور موجود الآن')}{opt('out', 'الدكتور غير موجود')}</div>
      <p className="text-sm">الظاهر للزوار الآن: <strong className={st.inClinic ? 'text-emerald-700' : 'text-slate-600'}>{st.inClinic ? 'الدكتور في العيادة الآن' : 'الدكتور غير موجود بالعيادة حالياً'}</strong></p>
    </div>
  );
};

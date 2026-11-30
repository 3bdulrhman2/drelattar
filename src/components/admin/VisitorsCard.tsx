import React, { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';

type Range = { visitors: number; pageviews: number };
type Stats = { today: Range; week: Range; month: Range };

// Visitor counts for the admin Overview. Numbers come from Vercel Web Analytics
// through /api/visitors, which only answers signed-in clinic staff.
export const VisitorsCard: React.FC = () => {
  const [stats, setStats] = useState<Stats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
        const token = data.session?.access_token;
        if (!token) throw new Error('no session');
        const res = await fetch('/api/visitors', { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error('bad status');
        const json = await res.json();
        if (active) setStats(json);
      } catch {
        if (active) setFailed(true);
      }
    })();
    return () => { active = false; };
  }, []);

  const items: { label: string; value?: Range }[] = [
    { label: 'اليوم', value: stats?.today },
    { label: 'آخر 7 أيام', value: stats?.week },
    { label: 'آخر 30 يوم', value: stats?.month },
  ];

  return (
    <div className="bg-slate-800/80 p-6 rounded-3xl border border-slate-700/60 space-y-4">
      <h3 className="text-base font-bold text-white flex items-center gap-2">
        <Users className="w-5 h-5 text-brand-cyan" />
        <span>زوار الموقع</span>
      </h3>
      {failed ? (
        <p className="text-xs text-slate-400">تعذر تحميل إحصائيات الزوار الآن. حاول مرة أخرى لاحقاً.</p>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          {items.map((it) => (
            <div key={it.label} className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/40 space-y-1">
              <span className="text-slate-400 text-xs">{it.label}</span>
              <p className="text-2xl font-black text-white">{it.value ? it.value.visitors : '...'}</p>
              <p className="text-slate-400 text-[11px]">
                {it.value ? `${it.value.pageviews} مشاهدة صفحة` : ''}
              </p>
            </div>
          ))}
        </div>
      )}
      <p className="text-[11px] text-slate-500">الأعداد من إحصائيات Vercel وتبدأ من 30 نوفمبر 2026. زيارات لوحة الإدارة غير محسوبة.</p>
    </div>
  );
};

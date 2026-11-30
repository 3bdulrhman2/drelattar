import React, { useEffect, useState } from 'react';
import { Check, X, Trash2, RefreshCw } from 'lucide-react';
import { fetchAllComments, setCommentStatus, deleteComment } from '../../../lib/patientComments';
import type { PatientComment } from '../../../lib/patientComments';
import { StarsDisplay } from '../../reviews/PatientComments';

const LABEL = { pending: 'بانتظار الموافقة', approved: 'ظاهر على الموقع', rejected: 'مرفوض' } as const;
const COLOR = { pending: 'bg-amber-100 text-amber-800', approved: 'bg-emerald-100 text-emerald-800', rejected: 'bg-slate-200 text-slate-600' } as const;

export const CommentsTab: React.FC = () => {
  const [items, setItems] = useState<PatientComment[]>([]);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);
  const load = async () => {
    setLoading(true);
    try { setItems(await fetchAllComments()); setErr(''); } catch { setErr('تعذر تحميل التعليقات.'); }
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);
  const act = async (fn: () => Promise<void>) => { try { await fn(); await load(); } catch { setErr('تعذر تنفيذ العملية.'); } };
  const pending = items.filter((i) => i.status === 'pending').length;
  return (
    <div className="space-y-5" dir="rtl">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-brand-royal-dark">تعليقات المرضى</h2>
          <p className="text-sm text-slate-600">لا يظهر أي تعليق للزوار إلا بعد موافقتك. بانتظار الموافقة: <strong>{pending}</strong></p>
        </div>
        <button onClick={() => void load()} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50" aria-label="تحديث"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /></button>
      </div>
      {err && <p className="text-rose-700 font-bold text-sm" role="alert">{err}</p>}
      {!loading && items.length === 0 && <p className="text-slate-500">لا توجد تعليقات بعد.</p>}
      <ul className="space-y-3">
        {items.map((c) => (
          <li key={c.id} className="rounded-2xl border border-slate-200 bg-white p-4" data-testid="admin-comment">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="font-bold text-brand-royal-dark flex items-center gap-2">{c.author_name} <StarsDisplay rating={c.rating} /></div>
              <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${COLOR[c.status]}`}>{LABEL[c.status]}</span>
            </div>
            <p className="text-slate-700 whitespace-pre-line break-words mb-3">{c.comment}</p>
            <div className="flex flex-wrap gap-2">
              {c.status !== 'approved' && <button onClick={() => void act(() => setCommentStatus(c.id, 'approved'))} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-sm font-bold"><Check className="w-4 h-4" /> موافقة ونشر</button>}
              {c.status === 'approved' && <button onClick={() => void act(() => setCommentStatus(c.id, 'pending'))} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-white text-sm font-bold">إخفاء</button>}
              {c.status === 'pending' && <button onClick={() => void act(() => setCommentStatus(c.id, 'rejected'))} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-600 text-white text-sm font-bold"><X className="w-4 h-4" /> رفض</button>}
              <button onClick={() => { if (window.confirm('حذف التعليق نهائياً؟')) void act(() => deleteComment(c.id)); }} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 text-sm font-bold"><Trash2 className="w-4 h-4" /> حذف</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

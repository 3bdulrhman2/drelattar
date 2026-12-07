import { Header } from '../layout/Header';
import { Footer } from '../layout/Footer';
import { ClinicNoticeBanner } from '../layout/ClinicNoticeBanner';
import React, { useEffect, useRef, useState } from 'react';
import { MessageSquareText, Send, CheckCircle2, ArrowRight, User, Star } from 'lucide-react';
import { fetchApprovedComments, submitComment } from '../../lib/patientComments';
import { TurnstileWidget } from '../../lib/turnstile';
import type { PatientComment } from '../../lib/patientComments';

const fmt = (iso: string) => new Intl.DateTimeFormat('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));

export const StarsDisplay: React.FC<{ rating: number | null | undefined; className?: string }> = ({ rating, className = 'w-4 h-4' }) => {
  if (!rating) return null;
  return (
    <span className="inline-flex items-center gap-0.5" dir="ltr" role="img" aria-label={`التقييم ${rating} من 5`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`${className} ${n <= rating ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-200'}`} />)}
    </span>
  );
};

const RATING_WORDS = ['', 'سيئ', 'مقبول', 'جيد', 'جيد جداً', 'ممتاز'];

const StarInput: React.FC<{ value: number; onChange: (n: number) => void }> = ({ value, onChange }) => (
  <div>
    <div className="flex items-center justify-center gap-1" dir="ltr" role="radiogroup" aria-label="التقييم">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} من 5`} onClick={() => onChange(n)}
          className="w-12 h-12 flex items-center justify-center rounded-full transition active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan">
          <Star className={`w-9 h-9 transition-colors ${n <= value ? 'fill-amber-400 text-amber-400' : 'fill-slate-100 text-slate-300'}`} />
        </button>
      ))}
    </div>
    <div className="text-center text-sm font-bold text-amber-600 mt-0.5" aria-live="polite">{value} من 5 - {RATING_WORDS[value]}</div>
  </div>
);

export const CommentForm: React.FC = () => {
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [rating, setRating] = useState(5);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const [tsToken, setTsToken] = useState('');
  const reqId = useRef<string>(crypto.randomUUID());
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr('');
    const r = await submitComment(name, text, reqId.current, rating, tsToken);
    setBusy(false);
    if (r.ok) { setDone(true); setName(''); setText(''); setRating(5); setTsToken(''); reqId.current = crypto.randomUUID(); } else setErr(r.message || 'تعذر الإرسال.');
  };
  if (done) {
    return (
      <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-6 text-center" role="status">
        <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
        <p className="font-bold text-emerald-800">شكراً لتعليقك</p>
        <p className="text-sm text-emerald-700 mt-1">هيظهر على الموقع بعد ما الدكتور يراجعه ويوافق عليه.</p>
        <button type="button" onClick={() => setDone(false)} className="mt-3 text-sm font-bold text-brand-royal underline">أضف تعليق آخر</button>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4" dir="rtl">
      <h3 className="font-extrabold text-lg text-brand-royal-dark flex items-center gap-2"><MessageSquareText className="w-5 h-5" /> اكتب تعليقك</h3>
      <div>
        <div className="block text-sm font-bold text-slate-700 mb-1 text-center">تقييمك للعيادة</div>
        <StarInput value={rating} onChange={setRating} />
      </div>
      <div>
        <label htmlFor="pc-name" className="block text-sm font-bold text-slate-700 mb-1">الاسم</label>
        <input id="pc-name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} autoComplete="name"
          className="w-full rounded-xl border border-slate-300 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-cyan" placeholder="اسمك (ممكن الاسم الأول بس)" />
      </div>
      <div>
        <label htmlFor="pc-text" className="block text-sm font-bold text-slate-700 mb-1">تعليقك</label>
        <textarea id="pc-text" value={text} onChange={(e) => setText(e.target.value)} required minLength={5} maxLength={600} rows={4}
          className="w-full rounded-xl border border-slate-300 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-cyan" placeholder="اكتب رأيك في تجربتك مع العيادة" />
        <div className="text-xs text-slate-500 mt-1 text-left" dir="ltr">{text.length}/600</div>
      </div>
      {err && <p className="text-sm text-rose-700 font-bold" role="alert">{err}</p>}
      <TurnstileWidget onToken={setTsToken} />
      <button type="submit" disabled={busy} className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-royal text-white font-bold hover:bg-brand-royal-dark disabled:opacity-60 transition">
        <Send className="w-4 h-4" /> {busy ? 'جاري الإرسال...' : 'إرسال التعليق'}
      </button>
      <p className="text-xs text-slate-500">التعليق بيتراجع من الدكتور قبل ما يظهر للجميع.</p>
    </form>
  );
};

export const CommentsList: React.FC<{ reloadKey?: number }> = ({ reloadKey }) => {
  const [items, setItems] = useState<PatientComment[] | null>(null);
  useEffect(() => { let on = true; void fetchApprovedComments().then((r) => { if (on) setItems(r); }); return () => { on = false; }; }, [reloadKey]);
  if (!items || items.length === 0) return null;
  return (
    <ul className="space-y-3" aria-label="تعليقات المرضى">
      {items.map((c) => (
        <li key={c.id} className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-3 mb-1.5">
            <span className="w-9 h-9 rounded-full bg-brand-royal/10 text-brand-royal flex items-center justify-center"><User className="w-4 h-4" /></span>
            <div className="leading-tight"><div className="font-bold text-brand-royal-dark">{c.author_name}</div><div className="text-xs text-slate-500">{fmt(c.created_at)}</div></div>
            {c.rating ? <span className="mr-auto"><StarsDisplay rating={c.rating} /></span> : null}
          </div>
          <p className="text-slate-700 leading-relaxed whitespace-pre-line break-words">{c.comment}</p>
        </li>
      ))}
    </ul>
  );
};

/** Home section placed right after the review cards. */
export const PatientCommentsSection: React.FC = () => (
  <section id="comments" className="py-14 bg-brand-bg" dir="rtl">
    <div className="max-w-3xl mx-auto px-4 space-y-6">
      <div className="text-center">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-royal-dark">تعليقات المرضى</h2>
        <p className="text-slate-600 mt-1">شاركنا رأيك، وهيظهر بعد مراجعة الدكتور.</p>
      </div>
      <CommentsList />
      <CommentForm />
    </div>
  </section>
);

/** Standalone shareable page at /review. */
export const ReviewPage: React.FC = () => (
  <div className="min-h-screen bg-brand-bg" dir="rtl">
    <ClinicNoticeBanner />
    <Header />
    <main className="max-w-2xl mx-auto px-4 py-8 space-y-6">
      <p className="text-slate-700 leading-relaxed">اكتب اسمك وتعليقك عن تجربتك مع العيادة. التعليق بيظهر على الموقع بعد ما الدكتور يراجعه.</p>
      <CommentForm />
      <a href="/#comments" onClick={(e) => { e.preventDefault(); window.history.pushState(null, '', '/#comments'); window.dispatchEvent(new PopStateEvent('popstate')); let n = 0; const t = setInterval(() => { const el = document.getElementById('comments'); if (el) { el.scrollIntoView({ block: 'start' }); clearInterval(t); } else if (++n > 40) clearInterval(t); }, 50); }} className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-royal hover:underline"><ArrowRight className="w-4 h-4" /> موقع العيادة</a>
    </main>
    <Footer />
  </div>
);

import { isPreviewMode } from '../../lib/previewMode';
import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Calendar,
  Clock,
  User,
  Phone,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  MapPin,
  Stethoscope,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  MessageCircle,
  CalendarOff,
} from 'lucide-react';
import { useSiteContent, useLang } from '../../i18n';
import { supabase } from '../../lib/supabase';
import { useBookingContent, readBooked, writeBooked, takeEarlyBooked } from '../../lib/bookingCache';
import {
  getCairoDateTime,
  generateDaySlots,
  getUpcomingCairoDays,
  formatTimeArabic,
  formatTimeArabicFull,
  formatTimeEnglish,
  formatAppointmentDateArabic,
  formatAppointmentDateEnglish,
  isDateClosed,
} from '../../lib/cairoTime';

const NO_BOOKED: string[] = [];

const CONSULT_PRICE = 250;
const FOLLOWUP_PRICE = 100;
const OTHER_SERVICES: { ar: string; price: number }[] = [
  { ar: 'رسم قلب مع الكشف', price: 50 },
  { ar: 'رسم قلب منفرد', price: 100 },
  { ar: 'جلسة تنفس', price: 25 },
  { ar: 'محلول حديد', price: 100 },
  { ar: 'محلول عادي', price: 25 },
  { ar: 'تقييم للعملية مع رسم قلب', price: 300 },
];

export const PublicBookingModule: React.FC = () => {
  const { data, addBookingAppointment } = useBookingContent();
  const { t, isEn } = useLang();
  const { bookingSettings, clinic, doctor } = data;

  const { cairoTodayStr } = getCairoDateTime();
  const advanceDaysCount = Number(bookingSettings.maxAdvanceDays) > 0 ? Number(bookingSettings.maxAdvanceDays) : 14;
  const upcomingDays = useMemo(() => getUpcomingCairoDays(advanceDaysCount), [cairoTodayStr, advanceDaysCount]);

  // Form State
  const [selectedDate, setSelectedDate] = useState<string>(upcomingDays[0]?.dateStr || cairoTodayStr);
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [service, setService] = useState('كشف باطنة عامة ورعاية حرجة');
  const [notes, setNotes] = useState('');
  const [bookingType, setBookingType] = useState<'consultation' | 'followup'>('consultation');
  const [submittedBooking, setSubmittedBooking] = useState<{
    id: string;
    patientName: string;
    patientPhone: string;
    date: string;
    time: string;
    service: string;
    bookingType: 'consultation' | 'followup';
  } | null>(null);

  // Dynamic hours from admin panel
  const workingHoursConfig = useMemo(() => ({
    startTimeRegular: bookingSettings.startTime || '13:00',
    endTimeRegular: bookingSettings.endTime || '21:00',
    startTimeFriday: bookingSettings.startTimeFriday || '16:00',
    endTimeFriday: bookingSettings.endTimeFriday || '22:00',
    slotDurationMinutes: bookingSettings.slotDurationMinutes || 60,
    minAdvanceHours: Number(bookingSettings.minAdvanceHours) > 0 ? Number(bookingSettings.minAdvanceHours) : 3,
  }), [bookingSettings]);

  const advanceDaysLabelAr = advanceDaysCount === 1
    ? 'متاح لـ يوم واحد قادم'
    : advanceDaysCount === 2
      ? 'متاح لـ يومين قادمين'
      : advanceDaysCount <= 10
        ? `متاح لـ ${advanceDaysCount} أيام قادمة`
        : `متاح لـ ${advanceDaysCount} يوماً قادماً`;

  const availableSlotsLabelAr = (n: number) =>
    n === 1 ? 'موعد واحد متاح'
      : n === 2 ? 'موعدان متاحان'
        : n <= 10 ? `${n} مواعيد متاحة`
          : `${n} موعداً متاحاً`;

  const slotIntervalLabel = useMemo(() => {
    const mins = Number(bookingSettings.slotDurationMinutes) || 60;
    if (mins === 15) return t('كل ربع ساعة');
    if (mins === 30) return t('كل نصف ساعة');
    if (mins === 45) return t('كل ساعة إلا ربع');
    return t('كل ساعة');
  }, [bookingSettings.slotDurationMinutes, t]);

  const [bookedMap,setBookedMap]=useState<Record<string,string[]>>(readBooked);
  const [verifiedDates,setVerifiedDates]=useState<Record<string,boolean>>({});
  const [availabilityError,setAvailabilityError]=useState(false);
  const [submitError,setSubmitError]=useState('');
  const preview=isPreviewMode();
  const [phoneError,setPhoneError]=useState('');
  const [showAllDays,setShowAllDays]=useState(false);
  const [isSubmitting,setIsSubmitting]=useState(false);
  const request=useRef<{fingerprint:string;id:string}|null>(null);
  const bookedTimesForSelectedDate=bookedMap[selectedDate]||NO_BOOKED;
  // Slots show at once from cached data. "Verified" means a fresh database read for this date arrived.
  const availabilityVerified=!!verifiedDates[selectedDate];
  const availabilityReady=!availabilityError;
  const applyBooked=(date:string,rows:any[])=>{
    const times=rows.map((r:any)=>r.appointment_time);
    setBookedMap(prev=>({...prev,[date]:times}));writeBooked(date,times);
    setVerifiedDates(prev=>({...prev,[date]:true}));setAvailabilityError(false);
  };
  const refreshAvailability = async (preserveSubmitError = false) => {
    if(!supabase||!bookingSettings.isEnabled){setAvailabilityError(true);return;}
    const {data:rows,error}=await supabase.rpc('get_booked_slots',{p_date:selectedDate});
    if(error){setAvailabilityError(true);if(!preserveSubmitError)setSubmitError(t('تعذر تحديث المواعيد. راجع العيادة قبل إرسال طلب مختلف.'));return;}
    applyBooked(selectedDate,rows||[]);
  };
  useEffect(()=>{
    let active=true;setAvailabilityError(false);setSelectedTime('');setSubmitError('');
    setVerifiedDates(prev=>({...prev,[selectedDate]:false}));
    const client=supabase;
    if(client&&bookingSettings.isEnabled){
      (async()=>{
        const early=takeEarlyBooked(selectedDate);
        if(early){const rows=await early;if(!active)return;if(rows){applyBooked(selectedDate,rows);return;}}
        const {data:rows,error}=await client.rpc('get_booked_slots',{p_date:selectedDate});
        if(!active)return;
        if(error){setAvailabilityError(true);setSubmitError(t('تعذر التحقق من المواعيد. لم يُرسل أي طلب.'));return;}
        applyBooked(selectedDate,rows||[]);
      })();
    }
    return()=>{active=false;};
  },[selectedDate,bookingSettings.isEnabled]);
  // Quietly read the next few days so switching days is instant too.
  useEffect(()=>{
    const client=supabase;
    if(!client||!bookingSettings.isEnabled)return;
    let active=true;
    const id=setTimeout(()=>{
      upcomingDays.slice(0,7).forEach(d=>{
        if(d.dateStr===selectedDate)return;
        client.rpc('get_booked_slots',{p_date:d.dateStr}).then(({data:rows,error}:any)=>{
          if(!active||error)return;
          const times=(rows||[]).map((r:any)=>r.appointment_time);
          setBookedMap(prev=>({...prev,[d.dateStr]:times}));writeBooked(d.dateStr,times);
        });
      });
    },600);
    return()=>{active=false;clearTimeout(id);};
  },[bookingSettings.isEnabled,upcomingDays]);

  // Check if selected date is closed by admin, secretary or holiday
  const selectedDateClosure = useMemo(() => {
    return isDateClosed(selectedDate, bookingSettings);
  }, [selectedDate, bookingSettings]);

  // Generate slots (1 per hour) for selected date, applying:
  // 1. Dynamic operating hours from admin
  // 2. 1 slot per hour
  // 3. Minimum 3 hours advance booking rule
  // 4. Omission of already booked slots
  // 5. Total closure of day if clinic is closed
  const availableSlots = useMemo(() => {
    if (!availabilityReady || selectedDateClosure.isClosed) return [];
    const allSlots = generateDaySlots(selectedDate, bookedTimesForSelectedDate, workingHoursConfig);
    return allSlots.filter((s) => s.isAvailable);
  }, [selectedDate, bookedTimesForSelectedDate, workingHoursConfig, selectedDateClosure, availabilityReady]);

  useEffect(()=>{
    if(selectedTime&&availabilityVerified&&!availableSlots.some(s=>s.time===selectedTime)){
      setSelectedTime('');setSubmitError(prev=>prev||t('هذا الموعد لم يعد متاحاً. اختر موعداً آخر.'));
    }
  },[availableSlots,availabilityVerified]);

  // Preview only: accept Arabic digits, +20 / 0020 prefixes, and check for an Egyptian mobile number.
  const normalizePhone = (raw: string) => {
    let v = raw
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
      .replace(/[^0-9+]/g, '');
    if (v.startsWith('+20')) v = '0' + v.slice(3);
    else if (v.startsWith('0020')) v = '0' + v.slice(4);
    return v.replace(/\+/g, '');
  };
  const isValidEgyptMobile = (v: string) => /^01[0125]\d{8}$/.test(v);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if(isSubmitting||!availabilityVerified)return;
    setSubmitError('');
    if (selectedDateClosure.isClosed) {
      alert(`${t('عذراً، هذا اليوم غير متاح للحجز')} (${isEn ? t('العيادة مغلقة') : (selectedDateClosure.reason || t('العيادة مغلقة'))}). ${t('يرجى اختيار يوم آخر.')}`);
      return;
    }
    if (!patientName.trim() || !patientPhone.trim() || !selectedDate || !selectedTime) {
      alert(t('يرجى ملء جميع البيانات الأساسية واختيار موعد الكشف'));
      return;
    }

    // Availability is advisory. The server is authoritative, and a retry must
    // be allowed to recover an already-saved receipt after a lost response.
    if (preview && !isValidEgyptMobile(normalizePhone(patientPhone))) {
      setPhoneError(t('رقم الموبايل غير صحيح. اكتب 11 رقم يبدأ بـ 010 أو 011 أو 012 أو 015.'));
      return;
    }
    const input={patientName:patientName.trim(),patientPhone:preview?normalizePhone(patientPhone):patientPhone.trim(),appointmentDate:selectedDate,appointmentTime:selectedTime,bookingType};
    const fingerprint=JSON.stringify(input);
    if(request.current?.fingerprint!==fingerprint)request.current={fingerprint,id:crypto.randomUUID()};
    setIsSubmitting(true);
    try {
      // Preview copy (/new) never writes a real booking.
      const receipt=isPreviewMode()?{id:'معاينة-فقط-لم-يُحفظ-حجز'}:await addBookingAppointment(input,request.current.id);
      setSubmittedBooking({id:receipt.id,patientName:input.patientName,patientPhone:input.patientPhone,
        date:selectedDate,time:selectedTime,service:'زيارة العيادة',bookingType});
      request.current=null;
    } catch(error) {
      setSubmitError(error instanceof Error?error.message:t('لم يتم حفظ الطلب.'));
      await refreshAvailability(true);
      return;
    } finally {setIsSubmitting(false);}

    // Reset fields
    setSelectedTime('');
    setPatientName('');
    setPatientPhone('');
    setNotes('');
    setBookingType('consultation');
  };

  const servicesList = [
    'كشف باطنة عامة ورعاية حرجة',
    'فحص الموجات فوق الصوتية (السونار)',
    'تخطيط ورسم كهربية القلب (ECG)',
    'متابعة وتشخيص السكري ومقاومة الإنسولين',
    'ضبط ضغط الدم والدهون والوقاية الوعائية',
    'تشخيص أمراض الجهاز الهضمي والكبد والقولون',
    'جلسات أكسجين وتنفس بالبخار (Nebulizer)',
    'استشارة طبية وفحص شامل',
  ];

  const slotLabel = (time: string) => (isEn ? formatTimeEnglish(time) : formatTimeArabic(time));
  const slotLabelFull = (time: string) => (isEn ? formatTimeEnglish(time) : formatTimeArabicFull(time));
  const dateLabel = (dateStr: string) => (isEn ? formatAppointmentDateEnglish(dateStr) : formatAppointmentDateArabic(dateStr));

  if (!bookingSettings.isEnabled) return null;
  return (
    <section id="booking" className={`${preview ? 'py-4 lg:py-24' : 'py-16 lg:py-24'} bg-gradient-to-b from-white via-purple-50/30 to-brand-bg relative overflow-hidden`}>
      
      {/* Background Glow Orbs */}
      <div className="absolute top-1/4 right-0 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-0 w-96 h-96 bg-brand-royal/5 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        
        {/* Section Heading */}
        <div className={`text-center max-w-2xl mx-auto ${preview ? 'mb-4 space-y-1' : 'mb-10 space-y-3'}`}>
          <div className={`${preview ? 'hidden sm:inline-flex' : 'inline-flex'}  items-center gap-2 px-4 py-1.5 rounded-full bg-purple-100 text-purple-900 border border-purple-200 text-xs font-bold shadow-xs`}>
            <Calendar className="w-4 h-4 text-purple-700" />
            <span>{t('نظام الحجز المسبق الإلكتروني')}</span>
          </div>

          <h2 className={`${preview ? 'text-lg' : 'text-2xl'} sm:text-3xl lg:text-4xl font-black text-brand-dark leading-tight`}>
            {preview && !isEn ? <>احجز موعد كشفك مسبقاً<br />بكل سهولة</> : t('احجز موعد كشفك مسبقاً بكل سهولة')}
          </h2>

          <p className={`${preview ? 'hidden sm:block ' : ''}text-xs sm:text-sm md:text-base text-brand-muted leading-relaxed`}>
            {t('اختر الموعد المناسب لك من المواعيد المتاحة', 'Choose the appointment that suits you from the available slots')}
          </p>
        </div>

        {/* BOOKING SUCCESS SCREEN */}
        {submittedBooking ? (
          <div className="bg-white rounded-3xl p-6 sm:p-10 border border-emerald-200 shadow-xl text-center space-y-6 animate-fadeIn">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                {t('تم استلام طلب الحجز بنجاح')}
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-brand-dark">
                {t('أهلاً بك يا')} {submittedBooking.patientName}{t('، طلبك مسجل لدينا!')}
              </h3>
              <p className="text-xs sm:text-sm text-brand-muted max-w-md mx-auto">
                {t('تم حفظ طلبك بحالة انتظار المراجعة. الموعد غير مؤكد نهائياً حتى تؤكده العيادة.')}
              </p>
            </div>

            {/* Appointment Ticket Card */}
            <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 max-w-md mx-auto text-right space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('رقم الحجز:')}</span>
                <span className="font-mono font-bold text-brand-royal text-sm">{submittedBooking.id}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('اسم المريض:')}</span>
                <span className="font-bold text-slate-800">{submittedBooking.patientName}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('رقم التواصل:')}</span>
                <span className="font-mono font-bold text-slate-800" dir="ltr">{submittedBooking.patientPhone}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('الطبيب:')}</span>
                <span className="font-bold text-slate-800">{doctor.nameAr}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('تاريخ الحجز:')}</span>
                <span className="font-bold text-purple-700">{dateLabel(submittedBooking.date)}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('موعد الزيارة (توقيت القاهرة):')}</span>
                <span className="font-black text-emerald-700 text-sm">{slotLabelFull(submittedBooking.time)}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('نوع الحجز:')}</span>
                <span className="font-bold text-slate-800">
                  {submittedBooking.bookingType === 'followup' ? t('إعادة (متابعة)') : t('كشف')}
                  {' - '}
                  {submittedBooking.bookingType === 'followup' ? FOLLOWUP_PRICE : CONSULT_PRICE} {t('جنيهاً')}
                </span>
              </div>
              {submittedBooking.bookingType === 'followup' && (
                <p className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  {t('الرجاء إرسال الروشتة على الواتساب')}
                </p>
              )}
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('نوع الخدمة:')}</span>
                <span className="font-bold text-slate-800">{t(submittedBooking.service)}</span>
              </div>
              <div className="flex items-start justify-between pt-1">
                <span className="text-slate-500 shrink-0">{t('مقر العيادة:')}</span>
                <span className="font-medium text-slate-700 text-left">{clinic.address}</span>
              </div>
            </div>

            {/* WhatsApp Confirmation Action with Exact User Template */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <a
                href={import.meta.env.MODE === 'isolated' ? undefined : `https://wa.me/201060918977?text=${encodeURIComponent(
                  isEn
                    ? `Hello, I would like to confirm an appointment at the clinic.\n\nPatient name: ${submittedBooking.patientName}\nContact number: ${submittedBooking.patientPhone}\nBooking number: ${submittedBooking.id}\nBooking date: ${dateLabel(submittedBooking.date)}\nVisit time: ${slotLabelFull(submittedBooking.time)}\nBooking type: ${submittedBooking.bookingType === 'followup' ? `Follow-up, ${FOLLOWUP_PRICE} EGP` : `Consultation, ${CONSULT_PRICE} EGP`}${submittedBooking.bookingType === 'followup' ? '\nI am attaching the prescription in this chat.' : ''}\n\nThank you.`
                    : `السلام عليكم، أرغب في تأكيد حجز موعد بالعيادة.\n\nاسم المريض: ${submittedBooking.patientName}\nرقم التواصل: ${submittedBooking.patientPhone}\nرقم الحجز: ${submittedBooking.id}\nتاريخ الحجز: ${dateLabel(submittedBooking.date)}\nموعد الزيارة: ${slotLabelFull(submittedBooking.time)}\nنوع الحجز: ${submittedBooking.bookingType === 'followup' ? `إعادة (متابعة)، ${FOLLOWUP_PRICE} جنيهاً` : `كشف، ${CONSULT_PRICE} جنيهاً`}${submittedBooking.bookingType === 'followup' ? '\nسأرفق الروشتة في هذه المحادثة.' : ''}\n\nشكرًا لحضرتكم.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm px-6 py-3 rounded-xl transition-all shadow-md"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{import.meta.env.MODE === 'isolated' ? t('التواصل الخارجي معطل في النسخة التجريبية') : t('مراجعة طلب الموعد مع العيادة عبر الواتساب')}</span>
              </a>

              <button
                onClick={() => setSubmittedBooking(null)}
                className="px-5 py-3 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs transition-colors"
              >
                {t('حجز موعد آخر')}
              </button>
            </div>
          </div>
        ) : (
          /* MAIN BOOKING FORM */
          <form
            onSubmit={handleSubmit}
            className={`bg-white rounded-3xl ${preview ? 'p-4 space-y-5' : 'p-6 space-y-8'} sm:p-10 border border-brand-border/80 shadow-soft sm:space-y-8 text-right`}
          >
            
            {submitError && <p role="alert" className="p-4 rounded-xl bg-red-50 text-red-800">{submitError}</p>}
            {/* STEP 1: SELECT DATE */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm sm:text-base font-bold text-brand-dark flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-purple-700 text-white text-xs flex items-center justify-center font-bold">1</span>
                  <span>{t('اختر يوم الكشف:')}</span>
                </h3>
                <span className="text-xs text-brand-muted">{isEn ? <>{t('متاح لـ')} {advanceDaysCount} {t('يوماً قادمة')}</> : advanceDaysLabelAr}</span>
              </div>

              {/* Day selection pills carousel */}
              <div className={preview ? 'flex flex-wrap justify-center gap-2 pt-1' : 'flex items-center gap-2 overflow-x-auto pb-2 pt-1 no-scrollbar'}>
                {(preview && !showAllDays ? upcomingDays.slice(0, 8) : upcomingDays).map((day) => {
                  const isSelected = selectedDate === day.dateStr;
                  const dayClosure = isDateClosed(day.dateStr, bookingSettings);
                  return (
                    <button
                      key={day.dateStr}
                      type="button"
                      onClick={() => {
                        setSelectedDate(day.dateStr);
                        setSelectedTime(''); // Reset selected time when date changes
                      }}
                      className={`${preview ? 'min-w-0 w-[calc(25%-6px)] px-1 py-2' : 'shrink-0 px-4 py-2.5'} rounded-2xl border text-center transition-all ${
                        isSelected
                          ? 'bg-purple-700 border-purple-700 text-white shadow-md scale-[1.02]'
                          : dayClosure.isClosed
                          ? 'bg-rose-50/70 border-rose-200 text-slate-600 hover:bg-rose-100/60'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-purple-50 hover:border-purple-200'
                      }`}
                    >
                      <span className="block text-xs font-bold leading-tight">{isEn ? day.dayNameEn : day.dayNameAr}</span>
                      <span className={`block text-[10px] mt-0.5 ${isSelected ? 'text-purple-200' : 'text-slate-400'}`}>
                        {isEn ? day.dateFormattedEn : day.dateFormattedAr}
                      </span>
                      {dayClosure.isClosed && (
                        <span className={`block text-[9px] font-black mt-0.5 ${isSelected ? 'text-rose-200' : 'text-rose-500'}`}>
                          {t('إجازة / مغلق')}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {preview && upcomingDays.length > 8 && (
                <button type="button" onClick={() => setShowAllDays(v => !v)} className="w-full text-xs font-bold text-purple-700 py-1.5">
                  {showAllDays ? t('عرض أيام أقل') : t('عرض باقي الأيام')}
                </button>
              )}
            </div>

            {/* STEP 2: SELECT TIME SLOT (1 SLOT PER HOUR - DISAPPEARS WHEN BOOKED) */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <h3 className="text-sm sm:text-base font-bold text-brand-dark flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-purple-700 text-white text-xs flex items-center justify-center font-bold">2</span>
                  <span>{t('اختر التوقيت المتاح')} ({slotIntervalLabel}):</span>
                </h3>
                <span className="text-xs font-bold text-purple-700">
                  {selectedDateClosure.isClosed ? t('مغلق') : !availabilityVerified ? '' : isEn ? `${availableSlots.length} ${t('مواعيد شاغرة متاحة')}` : availableSlotsLabelAr(availableSlots.length)}
                </span>
              </div>
              {selectedDateClosure.isClosed ? (
                <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-bold text-center flex flex-col items-center gap-2">
                  <CalendarOff className="w-6 h-6 text-rose-600 animate-pulse" />
                  <span>{isEn ? t('نعتذر، العيادة مغلقة في هذا اليوم ولا يتم استقبال حجوزات جديدة.') : (selectedDateClosure.reason || 'نعتذر، العيادة مغلقة في هذا اليوم ولا يتم استقبال حجوزات جديدة.')}</span>
                  <span className="text-[11px] font-normal text-rose-600">{t('يرجى اختيار يوم آخر متاح من الأيام الموضحة بالأعلى.')}</span>
                </div>
              ) : availabilityError ? (
                  <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-2">
                    <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
                    <p className="text-xs sm:text-sm font-bold text-rose-900">
                      {t('تعذر تحميل مواعيد هذا اليوم حالياً')}
                    </p>
                    <p className="text-xs text-rose-700">
                      {t('يرجى إعادة اختيار اليوم مرة أخرى، أو الاتصال بالعيادة مباشرة إذا استمرت المشكلة.')}
                    </p>
                  </div>
              ) : availableSlots.length > 0 ? (
                <div className={preview ? 'flex flex-wrap justify-center gap-2 sm:grid sm:grid-cols-4 md:grid-cols-6 sm:gap-2.5' : 'grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 sm:gap-2.5'}>
                  {availableSlots.map((slot) => {
                    const isSelected = selectedTime === slot.time;
                    return (
                      <button
                        key={slot.time}
                        type="button"
                        onClick={() => setSelectedTime(slot.time)}
                        className={`${preview ? 'w-[calc(50%-4px)] sm:w-auto ' : ''}py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                          isSelected
                            ? 'bg-emerald-600 border-emerald-600 text-white shadow-md scale-105'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-emerald-50 hover:border-emerald-300'
                        }`}
                      >
                        <Clock className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-slate-400'}`} />
                        <span>{isEn ? slot.labelEn : slot.labelAr}</span>
                      </button>
                    );
                  })}
                </div>
              ) : !availabilityVerified ? (
                <div className="min-h-[7rem]" aria-hidden="true" />
              ) : (
                <div className="p-6 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-2">
                  <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
                  <p className="text-xs sm:text-sm font-bold text-amber-900">
                    {t('عذراً، اكتملت جميع المواعيد المتاحة لهذا اليوم')} ({selectedDate})
                  </p>
                  <p className="text-xs text-amber-700">
                    {t('يرجى اختيار يوم آخر من الأيام بالأعلى، أو الاتصال بالعيادة مباشرة للحالات الطارئة.')}
                  </p>
                </div>
              )}

              {selectedTime && (
                <p className="text-xs font-bold text-emerald-600 flex items-center gap-1.5 pt-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t('الموعد المختار:')} {slotLabel(selectedTime)}{preview ? '' : <> {t('بتوقيت القاهرة')}</>}</span>
                </p>
              )}
            </div>

            {/* STEP 3: PATIENT INFORMATION */}
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <h3 className="text-sm sm:text-base font-bold text-brand-dark flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-purple-700 text-white text-xs flex items-center justify-center font-bold">3</span>
                <span>{t('بيانات المريض للتأكيد:')}</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                
                {/* Patient Name */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t('اسم المريض ثلاثي / رباعي *')}
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      placeholder={t('مثال: أحمد محمد علي')}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3 py-2.5 text-xs sm:text-sm text-brand-dark placeholder-slate-400 focus:outline-hidden focus:border-purple-600 focus:bg-white transition-colors"
                    />
                    <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                  </div>
                </div>

                {/* Patient Phone */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t('رقم هاتف المريض أو المرافق (للتأكيد) *')}
                  </label>
                  <div className="relative">
                    <input
                      type="tel"
                      required
                      value={patientPhone}
                      onChange={(e) => { setPatientPhone(preview ? normalizePhone(e.target.value) : e.target.value); if (phoneError) setPhoneError(''); }}
                      {...(preview ? { inputMode: 'numeric' as const, autoComplete: 'tel', maxLength: 14, 'aria-invalid': !!phoneError } : {})}
                      placeholder="010xxxxxxxx"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3 py-2.5 text-xs sm:text-sm text-brand-dark placeholder-slate-400 focus:outline-hidden focus:border-purple-600 focus:bg-white transition-colors text-right"
                    />
                    <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                  </div>
                  {preview && phoneError && <p role="alert" className="mt-1.5 text-xs font-bold text-red-600">{phoneError}</p>}
                </div>


              </div>
            </div>

            {/* STEP 4: BOOKING TYPE */}
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <h3 className="text-sm sm:text-base font-bold text-brand-dark flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-purple-700 text-white text-xs flex items-center justify-center font-bold">4</span>
                <span>{t('نوع الحجز:')}</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([
                  { id: 'consultation', label: 'كشف', price: CONSULT_PRICE },
                  { id: 'followup', label: 'إعادة (متابعة)', price: FOLLOWUP_PRICE },
                ] as const).map((o) => (
                  <button
                    type="button"
                    key={o.id}
                    onClick={() => setBookingType(o.id)}
                    aria-pressed={bookingType === o.id}
                    className={`text-right rounded-xl border px-4 py-3 transition-colors ${bookingType === o.id ? 'border-purple-700 bg-purple-50 ring-1 ring-purple-700' : 'border-slate-200 bg-slate-50 hover:border-purple-300'}`}
                  >
                    <span className="block text-sm font-bold text-brand-dark">{t(o.label)}</span>
                    <span className="block text-xs text-brand-muted mt-0.5">{t('السعر:')} {o.price} {t('جنيهاً')}</span>
                  </button>
                ))}
              </div>
              {bookingType === 'followup' && (
                <div className="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-xl px-4 py-3 space-y-1">
                  <p>{t('الإعادة متاحة خلال شهر من الكشف، وبحد أقصى 4 زيارات إعادة في الشهر.')}</p>
                  <p className="font-bold">{t('الرجاء إرسال الروشتة على الواتساب')}</p>
                </div>
              )}
              <div>
                <p className="text-xs font-bold text-slate-600 mb-2">{t('خدمات أخرى بالعيادة (الدفع في العيادة):')}</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {OTHER_SERVICES.map((sv) => (
                    <div key={sv.ar} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                      <span className="block font-bold text-slate-700">{t(sv.ar)}</span>
                      <span className="block text-brand-muted">{sv.price} {t('جنيهاً')}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* SUBMIT BUTTON */}
            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs text-brand-muted">
                {t('* تُراجع إتاحة الموعد عند الحفظ. الطلب ينتظر تأكيد العيادة.')}
              </div>

              <button
                type="submit"
                disabled={!selectedTime || isSubmitting || !availabilityVerified}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-purple-700 via-indigo-600 to-brand-royal text-white font-bold text-xs sm:text-sm px-8 py-3.5 rounded-xl shadow-md hover:shadow-lg disabled:opacity-50 disabled:pointer-events-none hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                <Calendar className="w-4 h-4 text-brand-lime" />
                <span>
                  {isSubmitting ? t('جار حفظ الطلب...') : selectedTime
                    ? `${t('إرسال طلب الحجز')} (${slotLabel(selectedTime)})`
                    : t('اختر التوقيت أولاً لتأكيد الحجز')}
                </span>
              </button>
            </div>

          </form>
        )}

      </div>
    </section>
  );
};
const FOLLOWUP_PRICE = 100;
const OTHER_SERVICES: { ar: string; price: number }[] = [
  { ar: 'رسم قلب مع الكشف', price: 50 },
  { ar: 'رسم قلب منفرد', price: 100 },
  { ar: 'جلسة تنفس', price: 25 },
  { ar: 'محلول حديد', price: 100 },
  { ar: 'محلول عادي', price: 25 },
  { ar: 'تقييم للعملية مع رسم قلب', price: 300 },
];

export const PublicBookingModule: React.FC = () => {
  const { data, addBookingAppointment } = useBookingContent();
  const { t, isEn } = useLang();
  const { bookingSettings, clinic, doctor } = data;

  const { cairoTodayStr } = getCairoDateTime();
  const advanceDaysCount = Number(bookingSettings.maxAdvanceDays) > 0 ? Number(bookingSettings.maxAdvanceDays) : 14;
  const upcomingDays = useMemo(() => getUpcomingCairoDays(advanceDaysCount), [cairoTodayStr, advanceDaysCount]);

  // Form State
  const [selectedDate, setSelectedDate] = useState<string>(upcomingDays[0]?.dateStr || cairoTodayStr);
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [service, setService] = useState('كشف باطنة عامة ورعاية حرجة');
  const [notes, setNotes] = useState('');
  const [bookingType, setBookingType] = useState<'consultation' | 'followup'>('consultation');
  const [submittedBooking, setSubmittedBooking] = useState<{
    id: string;
    patientName: string;
    patientPhone: string;
    date: string;
    time: string;
    service: string;
    bookingType: 'consultation' | 'followup';
  } | null>(null);

  // Dynamic hours from admin panel
  const workingHoursConfig = useMemo(() => ({
    startTimeRegular: bookingSettings.startTime || '13:00',
    endTimeRegular: bookingSettings.endTime || '21:00',
    startTimeFriday: bookingSettings.startTimeFriday || '16:00',
    endTimeFriday: bookingSettings.endTimeFriday || '22:00',
    slotDurationMinutes: bookingSettings.slotDurationMinutes || 60,
    minAdvanceHours: Number(bookingSettings.minAdvanceHours) > 0 ? Number(bookingSettings.minAdvanceHours) : 3,
  }), [bookingSettings]);

  const advanceDaysLabelAr = advanceDaysCount === 1
    ? 'متاح لـ يوم واحد قادم'
    : advanceDaysCount === 2
      ? 'متاح لـ يومين قادمين'
      : advanceDaysCount <= 10
        ? `متاح لـ ${advanceDaysCount} أيام قادمة`
        : `متاح لـ ${advanceDaysCount} يوماً قادماً`;

  const availableSlotsLabelAr = (n: number) =>
    n === 1 ? 'موعد واحد متاح'
      : n === 2 ? 'موعدان متاحان'
        : n <= 10 ? `${n} مواعيد متاحة`
          : `${n} موعداً متاحاً`;

  const slotIntervalLabel = useMemo(() => {
    const mins = Number(bookingSettings.slotDurationMinutes) || 60;
    if (mins === 15) return t('كل ربع ساعة');
    if (mins === 30) return t('كل نصف ساعة');
    if (mins === 45) return t('كل ساعة إلا ربع');
    return t('كل ساعة');
  }, [bookingSettings.slotDurationMinutes, t]);

  const [bookedMap,setBookedMap]=useState<Record<string,string[]>>(readBooked);
  const [verifiedDates,setVerifiedDates]=useState<Record<string,boolean>>({});
  const [availabilityError,setAvailabilityError]=useState(false);
  const [submitError,setSubmitError]=useState('');
  const preview=isPreviewMode();
  const [phoneError,setPhoneError]=useState('');
  const [showAllDays,setShowAllDays]=useState(false);
  const [isSubmitting,setIsSubmitting]=useState(false);
  const request=useRef<{fingerprint:string;id:string}|null>(null);
  const bookedTimesForSelectedDate=bookedMap[selectedDate]||NO_BOOKED;
  // Slots show at once from cached data. "Verified" means a fresh database read for this date arrived.
  const availabilityVerified=!!verifiedDates[selectedDate];
  const availabilityReady=!availabilityError;
  const applyBooked=(date:string,rows:any[])=>{
    const times=rows.map((r:any)=>r.appointment_time);
    setBookedMap(prev=>({...prev,[date]:times}));writeBooked(date,times);
    setVerifiedDates(prev=>({...prev,[date]:true}));setAvailabilityError(false);
  };
  const refreshAvailability = async (preserveSubmitError = false) => {
    if(!supabase||!bookingSettings.isEnabled){setAvailabilityError(true);return;}
    const {data:rows,error}=await supabase.rpc('get_booked_slots',{p_date:selectedDate});
    if(error){setAvailabilityError(true);if(!preserveSubmitError)setSubmitError(t('تعذر تحديث المواعيد. راجع العيادة قبل إرسال طلب مختلف.'));return;}
    applyBooked(selectedDate,rows||[]);
  };
  useEffect(()=>{
    let active=true;setAvailabilityError(false);setSelectedTime('');setSubmitError('');
    setVerifiedDates(prev=>({...prev,[selectedDate]:false}));
    const client=supabase;
    if(client&&bookingSettings.isEnabled){
      (async()=>{
        const early=takeEarlyBooked(selectedDate);
        if(early){const rows=await early;if(!active)return;if(rows){applyBooked(selectedDate,rows);return;}}
        const {data:rows,error}=await client.rpc('get_booked_slots',{p_date:selectedDate});
        if(!active)return;
        if(error){setAvailabilityError(true);setSubmitError(t('تعذر التحقق من المواعيد. لم يُرسل أي طلب.'));return;}
        applyBooked(selectedDate,rows||[]);
      })();
    }
    return()=>{active=false;};
  },[selectedDate,bookingSettings.isEnabled]);
  // Quietly read the next few days so switching days is instant too.
  useEffect(()=>{
    const client=supabase;
    if(!client||!bookingSettings.isEnabled)return;
    let active=true;
    const id=setTimeout(()=>{
      upcomingDays.slice(0,7).forEach(d=>{
        if(d.dateStr===selectedDate)return;
        client.rpc('get_booked_slots',{p_date:d.dateStr}).then(({data:rows,error}:any)=>{
          if(!active||error)return;
          const times=(rows||[]).map((r:any)=>r.appointment_time);
          setBookedMap(prev=>({...prev,[d.dateStr]:times}));writeBooked(d.dateStr,times);
        });
      });
    },600);
    return()=>{active=false;clearTimeout(id);};
  },[bookingSettings.isEnabled,upcomingDays]);

  // Check if selected date is closed by admin, secretary or holiday
  const selectedDateClosure = useMemo(() => {
    return isDateClosed(selectedDate, bookingSettings);
  }, [selectedDate, bookingSettings]);

  // Generate slots (1 per hour) for selected date, applying:
  // 1. Dynamic operating hours from admin
  // 2. 1 slot per hour
  // 3. Minimum 3 hours advance booking rule
  // 4. Omission of already booked slots
  // 5. Total closure of day if clinic is closed
  const availableSlots = useMemo(() => {
    if (!availabilityReady || selectedDateClosure.isClosed) return [];
    const allSlots = generateDaySlots(selectedDate, bookedTimesForSelectedDate, workingHoursConfig);
    return allSlots.filter((s) => s.isAvailable);
  }, [selectedDate, bookedTimesForSelectedDate, workingHoursConfig, selectedDateClosure, availabilityReady]);

  useEffect(()=>{
    if(selectedTime&&availabilityVerified&&!availableSlots.some(s=>s.time===selectedTime)){
      setSelectedTime('');setSubmitError(prev=>prev||t('هذا الموعد لم يعد متاحاً. اختر موعداً آخر.'));
    }
  },[availableSlots,availabilityVerified]);

  // Preview only: accept Arabic digits, +20 / 0020 prefixes, and check for an Egyptian mobile number.
  const normalizePhone = (raw: string) => {
    let v = raw
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
      .replace(/[^0-9+]/g, '');
    if (v.startsWith('+20')) v = '0' + v.slice(3);
    else if (v.startsWith('0020')) v = '0' + v.slice(4);
    return v.replace(/\+/g, '');
  };
  const isValidEgyptMobile = (v: string) => /^01[0125]\d{8}$/.test(v);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if(isSubmitting||!availabilityVerified)return;
    setSubmitError('');
    if (selectedDateClosure.isClosed) {
      alert(`${t('عذراً، هذا اليوم غير متاح للحجز')} (${isEn ? t('العيادة مغلقة') : (selectedDateClosure.reason || t('العيادة مغلقة'))}). ${t('يرجى اختيار يوم آخر.')}`);
      return;
    }
    if (!patientName.trim() || !patientPhone.trim() || !selectedDate || !selectedTime) {
      alert(t('يرجى ملء جميع البيانات الأساسية واختيار موعد الكشف'));
      return;
    }

    // Availability is advisory. The server is authoritative, and a retry must
    // be allowed to recover an already-saved receipt after a lost response.
    if (preview && !isValidEgyptMobile(normalizePhone(patientPhone))) {
      setPhoneError(t('رقم الموبايل غير صحيح. اكتب 11 رقم يبدأ بـ 010 أو 011 أو 012 أو 015.'));
      return;
    }
    const input={patientName:patientName.trim(),patientPhone:preview?normalizePhone(patientPhone):patientPhone.trim(),appointmentDate:selectedDate,appointmentTime:selectedTime,bookingType};
    const fingerprint=JSON.stringify(input);
    if(request.current?.fingerprint!==fingerprint)request.current={fingerprint,id:crypto.randomUUID()};
    setIsSubmitting(true);
    try {
      // Preview copy (/new) never writes a real booking.
      const receipt=isPreviewMode()?{id:'معاينة-فقط-لم-يُحفظ-حجز'}:await addBookingAppointment(input,request.current.id);
      setSubmittedBooking({id:receipt.id,patientName:input.patientName,patientPhone:input.patientPhone,
        date:selectedDate,time:selectedTime,service:'زيارة العيادة',bookingType});
      request.current=null;
    } catch(error) {
      setSubmitError(error instanceof Error?error.message:t('لم يتم حفظ الطلب.'));
      await refreshAvailability(true);
      return;
    } finally {setIsSubmitting(false);}

    // Reset fields
    setSelectedTime('');
    setPatientName('');
    setPatientPhone('');
    setNotes('');
    setBookingType('consultation');
  };

  const servicesList = [
    'كشف باطنة عامة ورعاية حرجة',
    'فحص الموجات فوق الصوتية (السونار)',
    'تخطيط ورسم كهربية القلب (ECG)',
    'متابعة وتشخيص السكري ومقاومة الإنسولين',
    'ضبط ضغط الدم والدهون والوقاية الوعائية',
    'تشخيص أمراض الجهاز الهضمي والكبد والقولون',
    'جلسات أكسجين وتنفس بالبخار (Nebulizer)',
    'استشارة طبية وفحص شامل',
  ];

  const slotLabel = (time: string) => (isEn ? formatTimeEnglish(time) : formatTimeArabic(time));
  const slotLabelFull = (time: string) => (isEn ? formatTimeEnglish(time) : formatTimeArabicFull(time));
  const dateLabel = (dateStr: string) => (isEn ? formatAppointmentDateEnglish(dateStr) : formatAppointmentDateArabic(dateStr));

  if (!bookingSettings.isEnabled) return null;
  return (
    <section id="booking" className={`${preview ? 'py-4 lg:py-24' : 'py-16 lg:py-24'} bg-gradient-to-b from-white via-purple-50/30 to-brand-bg relative overflow-hidden`}>
      
      {/* Background Glow Orbs */}
      <div className="absolute top-1/4 right-0 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-0 w-96 h-96 bg-brand-royal/5 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        
        {/* Section Heading */}
        <div className={`text-center max-w-2xl mx-auto ${preview ? 'mb-4 space-y-1' : 'mb-10 space-y-3'}`}>
          <div className={`${preview ? 'hidden sm:inline-flex' : 'inline-flex'}  items-center gap-2 px-4 py-1.5 rounded-full bg-purple-100 text-purple-900 border border-purple-200 text-xs font-bold shadow-xs`}>
            <Calendar className="w-4 h-4 text-purple-700" />
            <span>{t('نظام الحجز المسبق الإلكتروني')}</span>
          </div>

          <h2 className={`${preview ? 'text-lg' : 'text-2xl'} sm:text-3xl lg:text-4xl font-black text-brand-dark leading-tight`}>
            {preview && !isEn ? <>احجز موعد كشفك مسبقاً<br />بكل سهولة</> : t('احجز موعد كشفك مسبقاً بكل سهولة')}
          </h2>

          <p className={`${preview ? 'hidden sm:block ' : ''}text-xs sm:text-sm md:text-base text-brand-muted leading-relaxed`}>
            {t('اختر الموعد المناسب لك من المواعيد المتاحة', 'Choose the appointment that suits you from the available slots')}
          </p>
        </div>

        {/* BOOKING SUCCESS SCREEN */}
        {submittedBooking ? (
          <div className="bg-white rounded-3xl p-6 sm:p-10 border border-emerald-200 shadow-xl text-center space-y-6 animate-fadeIn">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                {t('تم استلام طلب الحجز بنجاح')}
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-brand-dark">
                {t('أهلاً بك يا')} {submittedBooking.patientName}{t('، طلبك مسجل لدينا!')}
              </h3>
              <p className="text-xs sm:text-sm text-brand-muted max-w-md mx-auto">
                {t('تم حفظ طلبك بحالة انتظار المراجعة. الموعد غير مؤكد نهائياً حتى تؤكده العيادة.')}
              </p>
            </div>

            {/* Appointment Ticket Card */}
            <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 max-w-md mx-auto text-right space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('رقم الحجز:')}</span>
                <span className="font-mono font-bold text-brand-royal text-sm">{submittedBooking.id}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('اسم المريض:')}</span>
                <span className="font-bold text-slate-800">{submittedBooking.patientName}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('رقم التواصل:')}</span>
                <span className="font-mono font-bold text-slate-800" dir="ltr">{submittedBooking.patientPhone}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('الطبيب:')}</span>
                <span className="font-bold text-slate-800">{doctor.nameAr}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('تاريخ الحجز:')}</span>
                <span className="font-bold text-purple-700">{dateLabel(submittedBooking.date)}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('موعد الزيارة (توقيت القاهرة):')}</span>
                <span className="font-black text-emerald-700 text-sm">{slotLabelFull(submittedBooking.time)}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('نوع الحجز:')}</span>
                <span className="font-bold text-slate-800">
                  {submittedBooking.bookingType === 'followup' ? t('إعادة (متابعة)') : t('كشف')}
                  {' - '}
                  {submittedBooking.bookingType === 'followup' ? FOLLOWUP_PRICE : CONSULT_PRICE} {t('جنيهاً')}
                </span>
              </div>
              {submittedBooking.bookingType === 'followup' && (
                <p className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  {t('الرجاء إرسال الروشتة على الواتساب')}
                </p>
              )}
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('نوع الخدمة:')}</span>
                <span className="font-bold text-slate-800">{t(submittedBooking.service)}</span>
              </div>
              <div className="flex items-start justify-between pt-1">
                <span className="text-slate-500 shrink-0">{t('مقر العيادة:')}</span>
                <span className="font-medium text-slate-700 text-left">{clinic.address}</span>
              </div>
            </div>

            {/* WhatsApp Confirmation Action with Exact User Template */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <a
                href={import.meta.env.MODE === 'isolated' ? undefined : `https://wa.me/201060918977?text=${encodeURIComponent(
                  isEn
                    ? `Hello, I would like to confirm an appointment at the clinic.\n\nPatient name: ${submittedBooking.patientName}\nContact number: ${submittedBooking.patientPhone}\nBooking number: ${submittedBooking.id}\nBooking date: ${dateLabel(submittedBooking.date)}\nVisit time: ${slotLabelFull(submittedBooking.time)}\nBooking type: ${submittedBooking.bookingType === 'followup' ? `Follow-up, ${FOLLOWUP_PRICE} EGP` : `Consultation, ${CONSULT_PRICE} EGP`}${submittedBooking.bookingType === 'followup' ? '\nI am attaching the prescription in this chat.' : ''}\n\nThank you.`
                    : `السلام عليكم، أرغب في تأكيد حجز موعد بالعيادة.\n\nاسم المريض: ${submittedBooking.patientName}\nرقم التواصل: ${submittedBooking.patientPhone}\nرقم الحجز: ${submittedBooking.id}\nتاريخ الحجز: ${dateLabel(submittedBooking.date)}\nموعد الزيارة: ${slotLabelFull(submittedBooking.time)}\nنوع الحجز: ${submittedBooking.bookingType === 'followup' ? `إعادة (متابعة)، ${FOLLOWUP_PRICE} جنيهاً` : `كشف، ${CONSULT_PRICE} جنيهاً`}${submittedBooking.bookingType === 'followup' ? '\nسأرفق الروشتة في هذه المحادثة.' : ''}\n\nشكرًا لحضرتكم.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm px-6 py-3 rounded-xl transition-all shadow-md"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{import.meta.env.MODE === 'isolated' ? t('التواصل الخارجي معطل في النسخة التجريبية') : t('مراجعة طلب الموعد مع العيادة عبر الواتساب')}</span>
              </a>

              <button
                onClick={() => setSubmittedBooking(null)}
                className="px-5 py-3 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs transition-colors"
              >
                {t('حجز موعد آخر')}
              </button>
            </div>
          </div>
        ) : (
          /* MAIN BOOKING FORM */
          <form
            onSubmit={handleSubmit}
            className={`bg-white rounded-3xl ${preview ? 'p-4 space-y-5' : 'p-6 space-y-8'} sm:p-10 border border-brand-border/80 shadow-soft sm:space-y-8 text-right`}
          >
            
            {submitError && <p role="alert" className="p-4 rounded-xl bg-red-50 text-red-800">{submitError}</p>}
            {/* STEP 1: SELECT DATE */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm sm:text-base font-bold text-brand-dark flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-purple-700 text-white text-xs flex items-center justify-center font-bold">1</span>
                  <span>{t('اختر يوم الكشف:')}</span>
                </h3>
                <span className="text-xs text-brand-muted">{isEn ? <>{t('متاح لـ')} {advanceDaysCount} {t('يوماً قادمة')}</> : advanceDaysLabelAr}</span>
              </div>

              {/* Day selection pills carousel */}
              <div className={preview ? 'flex flex-wrap justify-center gap-2 pt-1' : 'flex items-center gap-2 overflow-x-auto pb-2 pt-1 no-scrollbar'}>
                {(preview && !showAllDays ? upcomingDays.slice(0, 8) : upcomingDays).map((day) => {
                  const isSelected = selectedDate === day.dateStr;
                  const dayClosure = isDateClosed(day.dateStr, bookingSettings);
                  return (
                    <button
                      key={day.dateStr}
                      type="button"
                      onClick={() => {
                        setSelectedDate(day.dateStr);
                        setSelectedTime(''); // Reset selected time when date changes
                      }}
                      className={`${preview ? 'min-w-0 w-[calc(25%-6px)] px-1 py-2' : 'shrink-0 px-4 py-2.5'} rounded-2xl border text-center transition-all ${
                        isSelected
                          ? 'bg-purple-700 border-purple-700 text-white shadow-md scale-[1.02]'
                          : dayClosure.isClosed
                          ? 'bg-rose-50/70 border-rose-200 text-slate-600 hover:bg-rose-100/60'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-purple-50 hover:border-purple-200'
                      }`}
                    >
                      <span className="block text-xs font-bold leading-tight">{isEn ? day.dayNameEn : day.dayNameAr}</span>
                      <span className={`block text-[10px] mt-0.5 ${isSelected ? 'text-purple-200' : 'text-slate-400'}`}>
                        {isEn ? day.dateFormattedEn : day.dateFormattedAr}
                      </span>
                      {dayClosure.isClosed && (
                        <span className={`block text-[9px] font-black mt-0.5 ${isSelected ? 'text-rose-200' : 'text-rose-500'}`}>
                          {t('إجازة / مغلق')}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {preview && upcomingDays.length > 8 && (
                <button type="button" onClick={() => setShowAllDays(v => !v)} className="w-full text-xs font-bold text-purple-700 py-1.5">
                  {showAllDays ? t('عرض أيام أقل') : t('عرض باقي الأيام')}
                </button>
              )}
            </div>

            {/* STEP 2: SELECT TIME SLOT (1 SLOT PER HOUR - DISAPPEARS WHEN BOOKED) */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <h3 className="text-sm sm:text-base font-bold text-brand-dark flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-purple-700 text-white text-xs flex items-center justify-center font-bold">2</span>
                  <span>{t('اختر التوقيت المتاح')} ({slotIntervalLabel}):</span>
                </h3>
                <span className="text-xs font-bold text-purple-700">
                  {selectedDateClosure.isClosed ? t('مغلق') : !availabilityVerified ? '' : isEn ? `${availableSlots.length} ${t('مواعيد شاغرة متاحة')}` : availableSlotsLabelAr(availableSlots.length)}
                </span>
              </div>
              {selectedDateClosure.isClosed ? (
                <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-bold text-center flex flex-col items-center gap-2">
                  <CalendarOff className="w-6 h-6 text-rose-600 animate-pulse" />
                  <span>{isEn ? t('نعتذر، العيادة مغلقة في هذا اليوم ولا يتم استقبال حجوزات جديدة.') : (selectedDateClosure.reason || 'نعتذر، العيادة مغلقة في هذا اليوم ولا يتم استقبال حجوزات جديدة.')}</span>
                  <span className="text-[11px] font-normal text-rose-600">{t('يرجى اختيار يوم آخر متاح من الأيام الموضحة بالأعلى.')}</span>
                </div>
              ) : availabilityError ? (
                  <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-2">
                    <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
                    <p className="text-xs sm:text-sm font-bold text-rose-900">
                      {t('تعذر تحميل مواعيد هذا اليوم حالياً')}
                    </p>
                    <p className="text-xs text-rose-700">
                      {t('يرجى إعادة اختيار اليوم مرة أخرى، أو الاتصال بالعيادة مباشرة إذا استمرت المشكلة.')}
                    </p>
                  </div>
              ) : availableSlots.length > 0 ? (
                <div className={preview ? 'flex flex-wrap justify-center gap-2 sm:grid sm:grid-cols-4 md:grid-cols-6 sm:gap-2.5' : 'grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 sm:gap-2.5'}>
                  {availableSlots.map((slot) => {
                    const isSelected = selectedTime === slot.time;
                    return (
                      <button
                        key={slot.time}
                        type="button"
                        onClick={() => setSelectedTime(slot.time)}
                        className={`${preview ? 'w-[calc(50%-4px)] sm:w-auto ' : ''}py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                          isSelected
                            ? 'bg-emerald-600 border-emerald-600 text-white shadow-md scale-105'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-emerald-50 hover:border-emerald-300'
                        }`}
                      >
                        <Clock className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-slate-400'}`} />
                        <span>{isEn ? slot.labelEn : slot.labelAr}</span>
                      </button>
                    );
                  })}
                </div>
              ) : !availabilityVerified ? (
                <div className="min-h-[7rem]" aria-hidden="true" />
              ) : (
                <div className="p-6 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-2">
                  <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
                  <p className="text-xs sm:text-sm font-bold text-amber-900">
                    {t('عذراً، اكتملت جميع المواعيد المتاحة لهذا اليوم')} ({selectedDate})
                  </p>
                  <p className="text-xs text-amber-700">
                    {t('يرجى اختيار يوم آخر من الأيام بالأعلى، أو الاتصال بالعيادة مباشرة للحالات الطارئة.')}
                  </p>
                </div>
              )}

              {selectedTime && (
                <p className="text-xs font-bold text-emerald-600 flex items-center gap-1.5 pt-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t('الموعد المختار:')} {slotLabel(selectedTime)} {t('بتوقيت القاهرة')}</span>
                </p>
              )}
            </div>

            {/* STEP 3: PATIENT INFORMATION */}
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <h3 className="text-sm sm:text-base font-bold text-brand-dark flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-purple-700 text-white text-xs flex items-center justify-center font-bold">3</span>
                <span>{t('بيانات المريض للتأكيد:')}</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                
                {/* Patient Name */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t('اسم المريض ثلاثي / رباعي *')}
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      placeholder={t('مثال: أحمد محمد علي')}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3 py-2.5 text-xs sm:text-sm text-brand-dark placeholder-slate-400 focus:outline-hidden focus:border-purple-600 focus:bg-white transition-colors"
                    />
                    <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                  </div>
                </div>

                {/* Patient Phone */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t('رقم هاتف المريض أو المرافق (للتأكيد) *')}
                  </label>
                  <div className="relative">
                    <input
                      type="tel"
                      required
                      value={patientPhone}
                      onChange={(e) => { setPatientPhone(preview ? normalizePhone(e.target.value) : e.target.value); if (phoneError) setPhoneError(''); }}
                      {...(preview ? { inputMode: 'numeric' as const, autoComplete: 'tel', maxLength: 14, 'aria-invalid': !!phoneError } : {})}
                      placeholder="010xxxxxxxx"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3 py-2.5 text-xs sm:text-sm text-brand-dark placeholder-slate-400 focus:outline-hidden focus:border-purple-600 focus:bg-white transition-colors text-right"
                    />
                    <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                  </div>
                  {preview && phoneError && <p role="alert" className="mt-1.5 text-xs font-bold text-red-600">{phoneError}</p>}
                </div>


              </div>
            </div>

            {/* STEP 4: BOOKING TYPE */}
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <h3 className="text-sm sm:text-base font-bold text-brand-dark flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-purple-700 text-white text-xs flex items-center justify-center font-bold">4</span>
                <span>{t('نوع الحجز:')}</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([
                  { id: 'consultation', label: 'كشف', price: CONSULT_PRICE },
                  { id: 'followup', label: 'إعادة (متابعة)', price: FOLLOWUP_PRICE },
                ] as const).map((o) => (
                  <button
                    type="button"
                    key={o.id}
                    onClick={() => setBookingType(o.id)}
                    aria-pressed={bookingType === o.id}
                    className={`text-right rounded-xl border px-4 py-3 transition-colors ${bookingType === o.id ? 'border-purple-700 bg-purple-50 ring-1 ring-purple-700' : 'border-slate-200 bg-slate-50 hover:border-purple-300'}`}
                  >
                    <span className="block text-sm font-bold text-brand-dark">{t(o.label)}</span>
                    <span className="block text-xs text-brand-muted mt-0.5">{t('السعر:')} {o.price} {t('جنيهاً')}</span>
                  </button>
                ))}
              </div>
              {bookingType === 'followup' && (
                <div className="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-xl px-4 py-3 space-y-1">
                  <p>{t('الإعادة متاحة خلال شهر من الكشف، وبحد أقصى 4 زيارات إعادة في الشهر.')}</p>
                  <p className="font-bold">{t('الرجاء إرسال الروشتة على الواتساب')}</p>
                </div>
              )}
              <div>
                <p className="text-xs font-bold text-slate-600 mb-2">{t('خدمات أخرى بالعيادة (الدفع في العيادة):')}</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {OTHER_SERVICES.map((sv) => (
                    <div key={sv.ar} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                      <span className="block font-bold text-slate-700">{t(sv.ar)}</span>
                      <span className="block text-brand-muted">{sv.price} {t('جنيهاً')}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* SUBMIT BUTTON */}
            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs text-brand-muted">
                {t('* تُراجع إتاحة الموعد عند الحفظ. الطلب ينتظر تأكيد العيادة.')}
              </div>

              <button
                type="submit"
                disabled={!selectedTime || isSubmitting || !availabilityVerified}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-purple-700 via-indigo-600 to-brand-royal text-white font-bold text-xs sm:text-sm px-8 py-3.5 rounded-xl shadow-md hover:shadow-lg disabled:opacity-50 disabled:pointer-events-none hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                <Calendar className="w-4 h-4 text-brand-lime" />
                <span>
                  {isSubmitting ? t('جار حفظ الطلب...') : selectedTime
                    ? `${t('إرسال طلب الحجز')} (${slotLabel(selectedTime)})`
                    : t('اختر التوقيت أولاً لتأكيد الحجز')}
                </span>
              </button>
            </div>

          </form>
        )}

      </div>
    </section>
  );
};

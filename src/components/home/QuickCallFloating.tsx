import React from 'react';
import { Phone, MessageCircle, MapPin, Calendar } from 'lucide-react';
import { useSiteContent, useLang } from '../../i18n';
import { isPreviewMode } from '../../lib/previewMode';

export const QuickCallFloating: React.FC = () => {
  const { data, isBackendSynced } = useSiteContent();
  const { t } = useLang();
  const { clinic, social, bookingSettings } = data;
  const showBook = bookingSettings.isEnabled || !isBackendSynced;
  const preview = isPreviewMode();
  const onBookingPage = typeof window !== 'undefined' && /^(\/new)?\/book(ing)?\/?$/.test(window.location.pathname);

  const goBooking = (e: React.MouseEvent) => {
    e.preventDefault();
    if (onBookingPage) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.history.pushState(null, '', preview ? '/new/booking' : '/booking');
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  // Live site keeps the current bar. The new bar shows only on the hidden /new preview.
  if (!preview) {
  return (
      <div className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-white/95 backdrop-blur-md border-t border-brand-border/80 p-2.5 px-4 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
        <div className="max-w-md mx-auto flex items-center justify-between gap-3">
          {/* Direct Call Button */}
          <a
            href={`tel:${clinic.phoneClinic}`}
            className="flex-1 flex items-center justify-center gap-2 bg-brand-royal text-white py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md active:scale-95 transition-all"
          >
            <Phone className="w-4 h-4 text-brand-lime" />
            <span>{t('اتصال بالعيادة')}</span>
          </a>
  
          {/* WhatsApp Button */}
          <a
            href={social.whatsappClinic}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 text-white py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md active:scale-95 transition-all"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{t('واتساب')}</span>
          </a>
  
          {/* Location Button */}
          <a
            href={clinic.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('الموقع على الخريطة')}
            className="p-2.5 bg-slate-100 text-brand-royal rounded-xl border border-slate-200 active:scale-95 transition-all"
          >
            <MapPin className="w-4 h-4 text-brand-medical" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-white/95 backdrop-blur-md border-t border-brand-border/80 p-2.5 px-4 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
      <div className="max-w-md mx-auto flex items-center gap-2.5">
        {/* Direct Call Button */}
        <a
          href={`tel:${clinic.phoneClinic}`}
          aria-label={t('اتصال بالعيادة')}
          className="shrink-0 w-12 h-12 flex items-center justify-center bg-brand-royal text-white rounded-xl shadow-md active:scale-95 transition-all"
        >
          <Phone className="w-5 h-5 text-brand-lime" />
        </a>

        {/* WhatsApp Button */}
        <a
          href={social.whatsappClinic}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('واتساب')}
          className="shrink-0 w-12 h-12 flex items-center justify-center bg-emerald-600 text-white rounded-xl shadow-md active:scale-95 transition-all"
        >
          <MessageCircle className="w-5 h-5" />
        </a>

        {/* Location Button */}
        <a
          href={clinic.googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('الموقع على الخريطة')}
          className="shrink-0 w-12 h-12 flex items-center justify-center bg-slate-100 text-brand-royal rounded-xl border border-slate-200 active:scale-95 transition-all"
        >
          <MapPin className="w-5 h-5 text-brand-medical" />
        </a>

        {/* Book Button */}
        {showBook && (
          <a
            href="/booking"
            onClick={goBooking}
            className="flex-1 h-12 flex items-center justify-center gap-2 bg-gradient-to-r from-purple-700 via-indigo-600 to-brand-royal text-white rounded-xl font-bold text-sm shadow-md active:scale-95 transition-all"
          >
            <Calendar className="w-4 h-4 text-brand-lime" />
            <span>{t('احجز موعدك')}</span>
          </a>
        )}
      </div>
    </div>
  );
};

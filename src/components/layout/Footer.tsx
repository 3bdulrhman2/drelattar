import React from 'react';
import { Phone, Clock, MapPin, ExternalLink, ShieldCheck, Heart, ArrowUp } from 'lucide-react';
import { useSiteContent, useLang } from '../../i18n';
import { isNewSite } from '../../lib/previewMode';

interface FooterProps {
  onNavigateAdmin?: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigateAdmin }) => {
  const { data } = useSiteContent();
  const { t } = useLang();
  const { clinic, doctor, social } = data;

  // On the hidden /new copy the section links work from the diet and review pages too.
  const onHome = () => /^\/?$/.test(window.location.pathname);
  const navHref = (href: string) => (isNewSite() && !onHome() ? '/' + href : href);
  const navClick = (href: string) => (e: React.MouseEvent) => {
    if (!isNewSite() || onHome()) return;
    e.preventDefault();
    const id = href.slice(1);
    {
      window.history.pushState(null, '', '/#' + id);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
    let n = 0;
    const timer = setInterval(() => {
      const el = document.getElementById(id);
      if (el) { el.scrollIntoView({ block: 'start' }); clearInterval(timer); } else if (++n > 40) clearInterval(timer);
    }, 50);
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navLinks = [
    { name: t('الرئيسية'), href: '#hero' },
    { name: t('عن الدكتور'), href: '#about' },
    { name: t('الخدمات الطبية'), href: '#services' },
    { name: t('التجهيزات الطبية'), href: '#equipment' },
    { name: t('آراء المرضى'), href: '#reviews' },
    { name: t('الأسئلة الشائعة'), href: '#faq' },
    { name: t('موقع العيادة'), href: '#location' },
    { name: t('اتصل بنا'), href: '#contact' },
  ];

  return (
    <footer className="bg-brand-darker text-white pt-16 pb-24 lg:pb-12 border-t border-white/10 relative overflow-hidden">
      {/* Subtle top glow */}
      <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-brand-royal via-brand-cyan to-brand-lime" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-12 border-b border-white/10">
          
          {/* Brand & Doctor Info Column */}
          <div className="lg:col-span-5 space-y-5 text-right">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-white p-1 shrink-0 shadow-md">
                <img
                  src="/brand/clinic-logo.png"
                  alt={clinic.name}
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white leading-tight">
                  {doctor.nameAr}
                </h3>
                <p className="text-xs text-brand-cyan mt-0.5">
                  {doctor.title}
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-md">
              {t('عيادة متخصصة في أمراض الباطنة العامة والعناية المركزة والحالات الحرجة. نقدم رعاية طبية شاملة ومتابعة دقيقة لمرضى السكري، ضغط الدم، القلب، الصدر، وجلسات التنفس والأكسجين.')}
            </p>

            <div className="flex items-center gap-3 pt-1">
              {/* Facebook */}
              <a
                href={social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-blue-600 flex items-center justify-center transition-colors text-white"
                title={t('فيسبوك')}
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
              </a>

              {/* Instagram */}
              <a
                href={social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-pink-600 flex items-center justify-center transition-colors text-white"
                title={t('إنستغرام')}
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
              </a>

              {/* TikTok */}
              <a
                href={social.tiktok}
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-black flex items-center justify-center transition-colors text-white"
                title={t('تيك توك')}
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
                </svg>
              </a>

              {/* Google Maps Link */}
              <a
                href={clinic.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-emerald-600 flex items-center justify-center transition-colors text-white"
                title={t('خرائط Google')}
              >
                <MapPin className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Quick Links Column */}
          <div className="lg:col-span-3 space-y-4 text-right">
            <h4 className="text-sm font-bold text-white tracking-wide border-b border-white/10 pb-2">
              {t('أقسام الموقع')}
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
              {navLinks.map((link) => (
                <li key={link.name}>
                  <a
                    href={navHref(link.href)}
                    onClick={navClick(link.href)}
                    className="hover:text-brand-cyan transition-colors block py-0.5"
                  >
                    {link.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact and Hours Column */}
          <div className="lg:col-span-4 space-y-4 text-right">
            <h4 className="text-sm font-bold text-white tracking-wide border-b border-white/10 pb-2">
              {t('بيانات التواصل والمواعيد')}
            </h4>
            
            <div className="space-y-3 text-xs sm:text-sm text-slate-300">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-brand-cyan shrink-0 mt-0.5" />
                <span className="leading-relaxed">{clinic.address}</span>
              </div>

              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-brand-lime shrink-0" />
                <div>
                  <p>{t('السبت إلى الخميس: 1:00 م حتى 9:00 م')}</p>
                  <p className="text-[11px] text-slate-400">{t('الجمعة: 4:00 م حتى 10:00 م')}</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <Phone className="w-4 h-4 text-brand-medical shrink-0" />
                <div className="space-y-0.5" dir="ltr">
                  <a href={`tel:${clinic.phoneClinic}`} className="block font-bold hover:text-brand-cyan">
                    {clinic.phoneClinic} {t('(العيادة)')}
                  </a>
                  <a href={`tel:${clinic.phoneDoctor}`} className="block font-bold text-slate-400 hover:text-white">
                    {clinic.phoneDoctor} {t('(الطبيب)')}
                  </a>
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* Bottom Bar: Copyright */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400 text-center sm:text-right">
          <div>
            <p>
              {t('جميع الحقوق محفوظة ©')} {new Date().getFullYear()} {clinic.name}.
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t('تصميم وتطوير هندسي فائق للمواقع الطبية المتخصصة.')}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <a href="/privacy" className="text-[11px] text-slate-400 hover:text-white underline">{t('سياسة الخصوصية')}</a>
            <a href="/terms" className="text-[11px] text-slate-400 hover:text-white underline">{t('شروط الاستخدام')}</a>
            <button
              onClick={scrollToTop}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition-colors flex items-center gap-1 text-[11px]"
            >
              <span>{t('للأعلى')}</span>
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

      </div>
    </footer>
  );
};

import React, { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import { useContent } from './context/ContentContext';
import { useLang } from './i18n';
import { Header } from './components/layout/Header';
import { Hero } from './components/home/Hero';
import { TrustIndicators } from './components/home/TrustIndicators';
import { AboutDoctor } from './components/home/AboutDoctor';
import { Services } from './components/home/Services';
import { Equipment } from './components/home/Equipment';
import { Reviews } from './components/home/Reviews';
import { FAQ } from './components/home/FAQ';
import { ClinicLocation } from './components/home/ClinicLocation';
import { ContactSection } from './components/home/ContactSection';
import { QuickCallFloating } from './components/home/QuickCallFloating';
import { BookingPage } from './components/booking/BookingPage';
import { Footer } from './components/layout/Footer';
import { AdminLogin } from './components/admin/AdminLogin';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { DoctorCard } from './components/card/DoctorCard';
import { SecretaryLogin } from './components/secretary/SecretaryLogin';
import { SecretaryDashboard } from './components/secretary/SecretaryDashboard';
import { ClinicNoticeBanner } from './components/layout/ClinicNoticeBanner';
import { NotificationPromptModal } from './components/layout/NotificationPromptModal';
import { LegalPage } from './components/legal/LegalPage';
import { DietSection, DietPage } from './components/diet/DietPlans';
import { QuitSmokingPage } from './components/diet/QuitSmokingPage';
import { PatientCommentsSection, ReviewPage } from './components/reviews/PatientComments';
import { DoctorPresence } from './components/layout/DoctorPresence';
import type { SecretaryAccount } from './types';
import { PREVIEW_BASE, isPreviewPath, isPreviewMode, isNewSite } from './lib/previewMode';
import { Bell } from 'lucide-react';
const PosterPopup = React.lazy(() => import('./components/home/PosterPopup'));
// Dec 3 holiday poster popup. Self-expires after Dec 3, 2026 (Cairo). To remove earlier, set SHOW_POSTER to false.
const SHOW_POSTER = Date.now() < Date.parse('2026-12-04T00:00:00+02:00');

type AppRoute = 'public' | 'admin' | 'card' | 'booking' | 'secretary' | 'privacy' | 'terms' | 'diet' | 'review' | 'quit-smoking';

const detectRoute = (): AppRoute => {
  const raw = window.location.pathname.toLowerCase();
  // Hidden preview at /new: only the public home and booking page exist there.
  if (isPreviewPath(raw)) {
    if (/^\/new\/diet(\/[a-z-]+)?\/?$/.test(raw)) return 'diet';
    if (/^\/new\/review\/?$/.test(raw)) return 'review';
    if (/^\/new\/quit-smoking\/?$/.test(raw)) return 'quit-smoking';
    return /^\/new\/book(ing)?\/?$/.test(raw) ? 'booking' : 'public';
  }
  // The English version lives under /en; strip that prefix before routing.
  const path = raw === '/en' || raw === '/en/' ? '/' : raw.startsWith('/en/') ? raw.slice(3) : raw;
  const hash = window.location.hash.toLowerCase();

  if (/^\/privacy\/?$/.test(path)) return 'privacy';
  if (/^\/terms\/?$/.test(path)) return 'terms';
  if (/^\/diet(\/[a-z-]+)?\/?$/.test(raw)) return 'diet';
  if (/^\/review\/?$/.test(raw)) return 'review';
  if (/^\/quit-smoking\/?$/.test(raw)) return 'quit-smoking';

  if (path.startsWith('/admin') || hash.includes('admin')) {
    return 'admin';
  }
  if (path.startsWith('/secretary') || hash.includes('secretary')) {
    return 'secretary';
  }
  if (
    path.startsWith('/card') ||
    path.startsWith('/vcard') ||
    path.startsWith('/pay') ||
    hash.includes('card') ||
    hash.includes('pay')
  ) {
    return 'card';
  }
  if (
    path.startsWith('/booking') ||
    path.startsWith('/book') ||
    hash === '#booking' ||
    hash.includes('booking')
  ) {
    return 'booking';
  }
  return 'public';
};

export const AppContent: React.FC = () => {
  const { user, logout } = useAuth();
  const { isEn } = useLang();
  const homePath = isEn ? '/en' : '/';
  const { data } = useContent();

  const [route, setRoute] = useState<AppRoute>(detectRoute);

  useEffect(() => {
    if (import.meta.env.MODE !== 'isolated') return;
    const stopExternalContact = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest('a');
      const href = anchor?.getAttribute('href');
      if (!href) return;
      const target = new URL(href, window.location.href);
      if (target.origin !== window.location.origin || !['http:', 'https:'].includes(target.protocol)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    document.addEventListener('click', stopExternalContact, true);
    document.addEventListener('auxclick', stopExternalContact, true);
    return () => {
      document.removeEventListener('click', stopExternalContact, true);
      document.removeEventListener('auxclick', stopExternalContact, true);
    };
  }, []);

  useEffect(() => {
    if (!isPreviewMode()) return;
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    document.querySelectorAll('meta[name="robots"]').forEach((m) => { if (m !== meta) m.setAttribute('content', 'noindex, nofollow'); });
    return () => { meta.remove(); };
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(detectRoute());
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateToAdmin = () => {
    window.history.pushState(null, '', '/admin');
    setRoute('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToSecretary = () => {
    window.history.pushState(null, '', '/secretary');
    setRoute('secretary');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToPublic = () => {
    window.history.pushState(null, '', isPreviewMode() ? PREVIEW_BASE : homePath);
    setRoute('public');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToBooking = () => {
    window.history.pushState(null, '', isPreviewMode() ? PREVIEW_BASE + '/booking' : '/booking');
    setRoute('booking');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  // Route: Digital Smart Card (Direct link: /card or /pay)
  if (route === 'card') {
    return <DoctorCard />;
  }

  // Route: Dedicated Booking Page (Direct link: /booking)
  if (route === 'booking') {
    return (
      <BookingPage
        onBackToSite={navigateToPublic}
        onNavigateAdmin={navigateToAdmin}
      />
    );
  }

  if (route === 'diet') return <DietPage />;
  if (route === 'review') return <ReviewPage />;
  if (route === 'quit-smoking') return <QuitSmokingPage />;

  if (route === 'privacy' || route === 'terms') {
    return <LegalPage kind={route} />;
  }

  if (route === 'secretary') {
    // Keep the form mounted through Auth callbacks so a denied login keeps its error.
    if (user) {
      const admin = user.role === 'admin';
      const account: SecretaryAccount = {id:user.id, username:user.email, name:user.name,
        isActive:true, createdAt:'', permissions:{canManageBookings:true,canCloseToday:admin,
        canCloseSpecificDates:admin,canScheduleHolidays:admin,canPostAnnouncements:admin}};
      return <SecretaryDashboard account={account} onLogout={() => {void logout();}} onBackToSite={navigateToPublic}/>;
    }
    return <SecretaryLogin onBackToSite={navigateToPublic}/>;
  }
  if (route === 'admin') {
    if (user?.role === 'admin') return <AdminDashboard onBackToSite={navigateToPublic}/>;
    if (user) return <p role="alert" dir="rtl">هذا الحساب غير مخول بدخول لوحة الإدارة. استخدم بوابة السكرتارية.</p>;
    return <AdminLogin onBackToSite={navigateToPublic}/>;
  }

  // Public Clinic Website (Default)
  return (
    <div className="min-h-screen flex flex-col bg-brand-bg text-brand-dark selection:bg-brand-cyan/20 selection:text-brand-royal overflow-x-hidden w-full max-w-full relative">
      
      {/* Unified Clinic Notice / Closure / Announcement Banner */}
      <ClinicNoticeBanner />

      {/* Header Navigation */}
      <Header onNavigateAdmin={navigateToAdmin} />

      {/* Main Sections */}
      {isNewSite() && <DoctorPresence />}
      <main className="flex-1">
        {/* Hero Screen */}
        <Hero onNavigateBooking={navigateToBooking} />

        {/* Verified Trust Indicators */}
        <TrustIndicators />

        {/* About the Doctor */}
        <AboutDoctor />

        {/* 13 Exact Medical Services */}
        <Services />

        {/* 4 Diagnostic Medical Equipment (NO vacuum device) */}
        <Equipment />

        {/* Diet advice pages (doctor's sheets as web pages) */}
        {isNewSite() && <DietSection />}

        {/* Patient Reviews & Google Attribution */}
        <Reviews />

        {/* Patient comments (shown only after admin approval) */}
        {isNewSite() && <PatientCommentsSection />}

        {/* 8 Authoritative FAQ Questions */}
        <FAQ />

        {/* Clinic Location & Google Maps */}
        <ClinicLocation />

        {/* Functional Contact Actions */}
        <ContactSection />
      </main>

      {/* Footer */}
      <Footer onNavigateAdmin={navigateToAdmin} />

      {/* Floating Quick Action Bar for Mobile */}
      <QuickCallFloating />

      {/* Polite Initial Visitor Notification Activation Prompt */}
      <NotificationPromptModal />

      {/* Closable announcement poster on the home page (/ and /new) */}
      {SHOW_POSTER && (isPreviewMode() || window.location.pathname === '/') && (<React.Suspense fallback={null}><PosterPopup /></React.Suspense>)}

    </div>
  );
};

export default AppContent;

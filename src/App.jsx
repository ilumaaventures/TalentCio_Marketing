import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
// import Assistant from './components/Assistant/Assistant';
import CookieConsentBanner from './components/CookieConsentBanner';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ApplicantProtectedRoute from './components/ApplicantProtectedRoute';
import { ApplicantAuthProvider } from './context/ApplicantAuthContext';
import { trackPageView } from './lib/analytics';

const ApplicantLogin = lazy(() => import('./pages/ApplicantLogin'));
const ApplicantRegister = lazy(() => import('./pages/ApplicantRegister'));
const ApplicantProfile = lazy(() => import('./pages/ApplicantProfile'));
const CompanyLogin = lazy(() => import('./pages/CompanyLogin'));
const Home = lazy(() => import('./pages/Home'));
const Jobs = lazy(() => import('./pages/Jobs'));
const JobDetail = lazy(() => import('./pages/JobDetail'));
const DemoRequest = lazy(() => import('./pages/DemoRequest'));
const MyApplications = lazy(() => import('./pages/MyApplications'));
const Features = lazy(() => import('./pages/Features'));
const Pricing = lazy(() => import('./pages/Pricing'));
const About = lazy(() => import('./pages/About'));
const Contact = lazy(() => import('./pages/Contact'));
const Solutions = lazy(() => import('./pages/Solutions'));
const TalentSphere = lazy(() => import('./pages/TalentSphere'));
const Programs = lazy(() => import('./pages/Programs'));
const Industries = lazy(() => import('./pages/Industries'));
const Insights = lazy(() => import('./pages/Insights'));
const TermsOfService = lazy(() => import('./pages/TermsOfService'));
const PrivacyPolicy = lazy(() => import('./pages/DataPrivacyPage'));
const CookiesPolicy = lazy(() => import('./pages/CookiePreferencesPage'));

function ScrollManager() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const element = document.querySelector(location.hash);

      if (element) {
        window.requestAnimationFrame(() => {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        return;
      }
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [location.pathname, location.hash]);

  return null;
}

function AnalyticsPageTracker() {
  const location = useLocation();

  useEffect(() => {
    const pagePath = `${location.pathname}${location.search}${location.hash}`;
    trackPageView(pagePath);
  }, [location.pathname, location.search, location.hash]);

  return null;
}

function RoutedApp() {
  const location = useLocation();
  const isCompanyLogin = location.pathname === '/company/login';

  return (
    <>
      <ScrollManager />
      <AnalyticsPageTracker />
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            borderRadius: '16px',
            border: '1px solid #dbe7f8',
            background: '#ffffff',
            color: '#0f172a'
          }
        }}
      />
      <CookieConsentBanner />
      {!isCompanyLogin && <Navbar />}
      <Suspense fallback={<div className="min-h-[60vh] bg-white" />}>
        <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/features" element={<Features />} />
        <Route path="/pricing" element={<Pricing />} />
        <Route path="/about" element={<About />} />
        <Route path="/solutions" element={<Solutions />} />
        <Route path="/talentsphere" element={<TalentSphere />} />
        <Route path="/programs" element={<Programs />} />
        <Route path="/industries" element={<Industries />} />
        <Route path="/insights" element={<Insights />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/cookies" element={<CookiesPolicy />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/jobs/:id" element={<JobDetail />} />
        <Route path="/demo" element={<DemoRequest />} />
        <Route path="/company/login" element={<CompanyLogin />} />
        <Route path="/applicant/login" element={<ApplicantLogin />} />
        <Route path="/applicant/register" element={<ApplicantRegister />} />
        <Route
          path="/profile"
          element={(
            <ApplicantProtectedRoute>
              <ApplicantProfile />
            </ApplicantProtectedRoute>
          )}
        />
        <Route
          path="/my-applications"
          element={(
            <ApplicantProtectedRoute>
              <MyApplications />
            </ApplicantProtectedRoute>
          )}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      {!isCompanyLogin && <Footer />}
      {/* <Assistant /> */}
    </>
  );
}

export default function App() {
  return (
    <Router>
      <ApplicantAuthProvider>
        <RoutedApp />
      </ApplicantAuthProvider>
    </Router>
  );
}

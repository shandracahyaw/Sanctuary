/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Component, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Shell } from './components/layout/Shell';
import { AuthProvider, useAuth } from '@/src/contexts/AuthContext';
import { SidebarProvider } from '@/src/contexts/SidebarContext';
import { LanguageProvider, useLanguage } from '@/src/contexts/LanguageContext';
import { Login } from './components/auth/Login';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Curriculum = lazy(() => import('./pages/Curriculum'));
const SessionEvaluation = lazy(() => import('./pages/SessionEvaluation'));
const Uas = lazy(() => import('./pages/Uas'));
const GradeCard = lazy(() => import('./pages/GradeCard'));
const SubjectMap = lazy(() => import('./pages/SubjectMap'));
const Transcript = lazy(() => import('./pages/Transcript'));
const Downloads = lazy(() => import('./pages/Downloads'));
const Profile = lazy(() => import('./pages/Profile'));

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  declare props: { children: React.ReactNode };
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application ErrorBoundary caught an error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-studelle-emerald-dark text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-studelle-cream text-studelle-emerald rounded-3xl p-8 shadow-2xl space-y-5 text-center border border-studelle-emerald/10">
            <h2 className="text-2xl font-serif font-bold">MyUT</h2>
            <p className="text-sm font-medium text-studelle-emerald/80">
              Terjadi kendala saat memuat tampilan. Silakan muat ulang halaman.
            </p>
            {this.state.errorMessage && (
              <p className="text-xs font-mono bg-studelle-emerald/5 p-3 rounded-xl text-studelle-emerald/70 break-words">
                {this.state.errorMessage}
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-3 px-5 rounded-2xl bg-studelle-emerald text-white text-xs font-bold tracking-widest uppercase hover:bg-studelle-accent transition-all cursor-pointer"
            >
              Muat Ulang / Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const PageLoader = () => {
  const { language } = useLanguage();
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
      <div className="w-10 h-10 border-4 border-studelle-gold/20 border-t-studelle-gold rounded-full animate-spin" />
      <p className="text-xs font-semibold tracking-widest text-studelle-cream/60 uppercase">
        {language === 'en' ? 'Loading page...' : 'Memuat halaman...'}
      </p>
    </div>
  );
};

const AppContent = () => {
  const { userId, loading } = useAuth();
  const { language } = useLanguage();

  if (loading) {
    return (
      <div className="min-h-screen bg-studelle-cream flex items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 opacity-10 mix-blend-multiply bg-pattern pointer-events-none" />
        <div className="space-y-8 flex flex-col items-center relative z-10">
          <div className="w-16 h-16 border-4 border-studelle-emerald/5 border-t-studelle-emerald rounded-full animate-[spin_0.6s_linear_infinite]" />
          <div className="text-center animate-pulse">
            <h2 className="text-3xl font-serif font-bold text-studelle-gold tracking-tighter">MyUT</h2>
            <p className="text-[10px] font-semibold tracking-[0.2em] text-studelle-emerald/30 mt-3">
              {language === 'en' ? 'Securing Your Academic Portal' : 'Mengenkripsi Ruang Akademik Anda'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!userId) {
    return <Login />;
  }

  return (
    <Router>
      <Shell>
        <AppErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/kurikulum" element={<Curriculum />} />
              <Route path="/evaluasi" element={<SessionEvaluation />} />
              <Route path="/uas" element={<Uas />} />
              <Route path="/khs" element={<GradeCard />} />
              <Route path="/peta-bidang-ilmu" element={<SubjectMap />} />
              <Route path="/transkrip" element={<Transcript />} />
              <Route path="/unduhan" element={<Downloads />} />
              <Route path="/profil" element={<Profile />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AppErrorBoundary>
      </Shell>
    </Router>
  );
};

export default function App() {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <LanguageProvider>
          <SidebarProvider>
            <AppContent />
          </SidebarProvider>
        </LanguageProvider>
      </AuthProvider>
    </AppErrorBoundary>
  );
}

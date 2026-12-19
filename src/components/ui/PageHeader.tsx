import React from 'react';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLanguage } from '@/src/contexts/LanguageContext';
import { LanguageToggle } from '@/src/components/ui/LanguageToggle';
import { FullscreenToggle } from '@/src/components/ui/FullscreenToggle';
import { ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { resolveProfilePhotoUrl } from '@/src/lib/utils';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';

interface PageHeaderProps {
  title: string;
  showStatus?: boolean;
}

const TITLE_TRANSLATIONS: Record<string, { id: string; en: string }> = {
  'beranda': { id: 'Beranda', en: 'Dashboard' },
  'dashboard': { id: 'Beranda', en: 'Dashboard' },
  'kurikulum': { id: 'Kurikulum', en: 'Academic Curriculum' },
  'informasi kurikulum': { id: 'Informasi Kurikulum', en: 'Academic Curriculum' },
  'curriculum specification': { id: 'Informasi Kurikulum', en: 'Academic Curriculum' },
  'evaluasi tuton': { id: 'Evaluasi Tuton', en: 'Tuton Evaluation' },
  'evaluasi sesi': { id: 'Evaluasi Sesi', en: 'Session Evaluation' },
  'jadwal & evaluasi uas': { id: 'Jadwal & Evaluasi UAS', en: 'Examination Timetable & Results' },
  'jadwal & hasil uas': { id: 'Jadwal & Hasil UAS', en: 'Examination Timetable & Results' },
  'uas / ujian': { id: 'UAS / Ujian', en: 'Examinations' },
  'kartu hasil studi': { id: 'Kartu Hasil Studi', en: 'Semester Grade Report (KHS)' },
  'academic grade card': { id: 'Kartu Hasil Studi', en: 'Semester Grade Report (KHS)' },
  'khs': { id: 'KHS', en: 'Semester Grade Report (KHS)' },
  'peta bidang ilmu': { id: 'Peta Bidang Ilmu', en: 'Academic Subject Map' },
  'transkrip nilai': { id: 'Transkrip Nilai', en: 'Academic Transcript' },
  'transkrip akademik': { id: 'Transkrip Akademik', en: 'Academic Transcript' },
  'transkrip': { id: 'Transkrip', en: 'Academic Transcript' },
  'pusat unduhan': { id: 'Pusat Unduhan', en: 'Download Centre' },
  'unduhan': { id: 'Unduhan', en: 'Download Centre' },
  'profil pengguna': { id: 'Profil Pengguna', en: 'User Profile' },
  'profil': { id: 'Profil', en: 'User Profile' },
};

export const PageHeader = ({ title, showStatus = false }: PageHeaderProps) => {
  const { profile, user } = useAuth();
  const { language, formatAcademicDate } = useLanguage();
  const displayName = profile?.displayName || user?.displayName || 'User';
  const photoURL = resolveProfilePhotoUrl(profile, user);
  const today = formatAcademicDate(new Date(), language);

  // Compute translated title if known (case-insensitive)
  const normalizedKey = title.trim().toLowerCase();
  const matched = TITLE_TRANSLATIONS[normalizedKey];
  const displayTitle = matched 
    ? (language === 'en' ? matched.en : matched.id)
    : title;

  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
      <div className="space-y-1">
        <div className="flex items-center gap-4">
          <div className="w-1.5 h-8 bg-studelle-accent rounded-full animate-pulse" />
          <h2 className="text-4xl md:text-5xl font-serif font-bold tracking-tight text-studelle-cream">{displayTitle}</h2>
        </div>
        {profile?.currentPhaseLabel && (
          <p className="text-[10px] font-black tracking-[0.3em] text-[#FDFBD3] uppercase italic ml-5 opacity-90">
            {language === 'en'
              ? profile.currentPhaseLabel
                  .replace(/PERIODE/gi, 'PERIOD')
                  .replace(/REGISTRASI/gi, 'REGISTRATION')
                  .replace(/EVALUASI/gi, 'EVALUATION')
                  .replace(/GANJIL/gi, 'ODD')
                  .replace(/GENAP/gi, 'EVEN')
                  .replace(/AKTIF/gi, 'ACTIVE')
              : profile.currentPhaseLabel}
          </p>
        )}
      </div>
      
      <motion.div 
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        className="flex items-center gap-3 sm:gap-4 opacity-90 self-end md:self-auto"
      >
        <FullscreenToggle />
        <LanguageToggle variant="pill" className="shrink-0" />

        <div className="text-right">
          <p className="text-sm font-serif font-bold tracking-wide text-studelle-cream">{displayName}</p>
          <p className="text-[10px] font-medium tracking-[0.15em] text-studelle-gold uppercase">{today}</p>
        </div>
        
        {showStatus ? (
          <ShieldCheck size={28} className="text-studelle-gold drop-shadow-md shrink-0" />
        ) : (
          <div className="w-12 h-12 rounded-2xl overflow-hidden border border-white/20 bg-white/5 shrink-0 shadow-xl ring-2 ring-studelle-emerald/20">
            <ProfileAvatar src={photoURL} alt="Profile" />
          </div>
        )}
      </motion.div>
    </div>
  );
};

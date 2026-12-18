import React, { useEffect } from 'react';
import { useAuth } from '@/src/contexts/AuthContext';
import { saveUserProfile } from '@/src/services/firestoreService';
import { getCurrentSemesterType, getCurrentAcademicYearForPhase, getDynamicSemesterNumber } from '@/src/lib/dateUtils';

export const ProfileAutoSync = () => {
  const { userId, profile, refreshProfile } = useAuth();

  useEffect(() => {
    if (userId && profile) {
      const currentYear = getCurrentAcademicYearForPhase();
      const currentPhase = getCurrentSemesterType();
      const currentFullPhase = `Semester ${currentYear} ${currentPhase}`;
      const calculatedSemester = getDynamicSemesterNumber();

      const needsNimDefault = !profile.nim || profile.nim === '000000000';
      const needsProdiDefault = !profile.programStudy || profile.programStudy === 'Prodi Belum Set';
      const needsFacultyDefault = !profile.faculty || profile.faculty === 'Fakultas Belum Set';
      const needsSemesterDefault = !profile.semester;
      const needsPhaseUpdate = profile.currentPhaseLabel !== currentFullPhase;

      if (
        needsNimDefault ||
        needsProdiDefault ||
        needsFacultyDefault ||
        needsSemesterDefault ||
        needsPhaseUpdate
      ) {
        const updatedProfile = {
          ...profile,
          ...(needsNimDefault ? { nim: '051225896' } : {}),
          ...(needsProdiDefault ? { programStudy: 'SISTEM INFORMASI' } : {}),
          ...(needsFacultyDefault ? { faculty: 'SAINS DAN TEKNOLOGI' } : {}),
          ...(needsSemesterDefault ? { semester: calculatedSemester } : {}),
          currentPhaseLabel: currentFullPhase,
          lastPhaseLabel: currentFullPhase,
          lastAutoSync: new Date().toISOString(),
        };

        saveUserProfile(userId, updatedProfile)
          .then(() => {
            refreshProfile();
          })
          .catch((err) => {
            console.warn('Profile auto-sync skipped:', err);
          });
      }
    }
  }, [userId, profile, refreshProfile]);

  return null;
};

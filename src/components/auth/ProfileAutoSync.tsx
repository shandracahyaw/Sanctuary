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
      
      // Determine the target semester:
      // If profile has no semester or was stuck on 4 while current phase is 2026/2027 Ganjil (should be 5), sync to calculatedSemester.
      // Otherwise, preserve profile.semester if user has customized it.
      let targetSemester = profile.semester;
      if (!targetSemester || (targetSemester === 4 && calculatedSemester === 5) || profile.lastPhaseLabel !== currentFullPhase) {
        targetSemester = calculatedSemester;
      }

      const needsUpdate = 
        profile.nim !== '051225896' || 
        profile.programStudy !== 'SISTEM INFORMASI' || 
        profile.faculty !== 'SAINS DAN TEKNOLOGI' ||
        profile.semester !== targetSemester ||
        profile.currentPhaseLabel !== currentFullPhase;

      if (needsUpdate) {
        const updatedProfile = {
          ...profile,
          nim: '051225896',
          programStudy: 'SISTEM INFORMASI',
          faculty: 'SAINS DAN TEKNOLOGI',
          semester: targetSemester,
          currentPhaseLabel: currentFullPhase,
          lastPhaseLabel: currentFullPhase,
          lastAutoSync: new Date().toISOString()
        };
        
        saveUserProfile(userId, updatedProfile).then(() => {
          refreshProfile();
        });
      }
    }
  }, [userId, profile, refreshProfile]);

  return null;
};

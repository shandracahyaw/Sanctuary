export const getIndonesianDate = (date: Date = new Date()) => {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(date);
};

export const getCurrentSemesterType = (date: Date = new Date()) => {
  const month = date.getMonth(); // 0-11
  // User logic: Jan-Jun (0-5) -> Genap, Jul-Des (6-11) -> Ganjil
  return (month >= 0 && month <= 5) ? 'Genap' : 'Ganjil';
};

export const getCurrentAcademicYearForPhase = (date: Date = new Date()) => {
  const year = date.getFullYear();
  const month = date.getMonth();
  
  if (month >= 6) {
    return `${year}/${year + 1}`;
  } else {
    return `${year - 1}/${year}`;
  }
};

/**
 * Calculates the dynamic semester number based on start year (default 2024 Ganjil).
 * For 2024 Ganjil (Jul-Dec 2024): Semester 1
 * For 2024 Genap  (Jan-Jun 2025): Semester 2
 * For 2025 Ganjil (Jul-Dec 2025): Semester 3
 * For 2025 Genap  (Jan-Jun 2026): Semester 4
 * For 2026 Ganjil (Jul-Dec 2026): Semester 5
 */
export const getDynamicSemesterNumber = (date: Date = new Date(), startYear: number = 2024) => {
  const currentYear = date.getFullYear();
  const currentMonth = date.getMonth();
  
  const academicStartYear = currentMonth >= 6 ? currentYear : currentYear - 1;
  const seasonIndex = currentMonth >= 6 ? 0 : 1;
  
  const diffYears = academicStartYear - startYear;
  const termIndex = diffYears * 2 + seasonIndex;
  
  const calculated = 1 + termIndex;
  return Math.max(1, Math.min(8, calculated));
};

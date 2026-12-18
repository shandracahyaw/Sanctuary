import React, { createContext, useContext, useState, useEffect } from 'react';

export type Language = 'id' | 'en';

export interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: string, fallback?: string) => string;
  translateCourseName: (courseName: string, overrideLang?: Language) => string;
  translateBidangIlmu: (bidang: string, overrideLang?: Language) => string;
  translateCourseType: (type: string, overrideLang?: Language) => string;
  translateCategory: (category: string, overrideLang?: Language) => string;
  translateStatus: (status: string, overrideLang?: Language) => string;
  translatePredikat: (ipkOrPredikat: string | number, overrideLang?: Language) => string;
  formatAcademicDate: (date?: Date | string, overrideLang?: Language) => string;
}

// Course Translation Dictionary (Indonesian -> British English)
export const COURSE_TRANSLATIONS: Record<string, string> = {
  // Semester 1
  'bahasa indonesia': 'Indonesian Language',
  'pendidikan pancasila': 'Pancasila & Civic Education',
  'pendidikan agama islam': 'Islamic Religious Education',
  'pendidikan agama kristen': 'Christian Religious Education',
  'pendidikan agama katolik': 'Catholic Religious Education',
  'pendidikan agama hindu': 'Hindu Religious Education',
  'pendidikan agama buddha': 'Buddhist Religious Education',
  'pendidikan agama khonghucu': 'Confucian Religious Education',
  'pendidikan kewarganegaraan': 'Citizenship Education',
  'pemrograman berbasis desktop': 'Desktop Application Programming',
  'bahasa inggris akademik': 'Academic English',
  'bahasa inggris niaga': 'Business English',
  'bahasa inggris': 'English for Business',
  'matematika dasar': 'Core Mathematics',
  'belajar di era digital': 'Learning in the Digital Age',
  'kewirausahaan di era digital': 'Entrepreneurship in the Digital Age',

  // Semester 2
  'struktur data dan algoritma': 'Data Structures and Algorithms',
  'algoritma dan pemrograman': 'Algorithms and Programming',
  'dasar pemrograman r': 'Fundamentals of R Programming',
  'dasar-dasar pemrograman r': 'Fundamentals of R Programming',
  'struktur data': 'Data Structures',
  'sistem basis data': 'Database Systems',
  'basis data': 'Databases',
  'pengantar matematika': 'Introduction to Mathematics',
  'pengantar sistem informasi': 'Introduction to Information Systems',
  'sistem operasi': 'Operating Systems',
  'metode statistik': 'Statistical Methods',
  'aljabar linear elementer': 'Elementary Linear Algebra',
  'aljabar linear': 'Linear Algebra',

  // Semester 3
  'jaringan komputer': 'Computer Networks',
  'pemrograman berbasis web': 'Web Application Programming',
  'pemrograman web': 'Web Programming',
  'interaksi manusia dan komputer': 'Human-Computer Interaction',
  'arsitektur dan organisasi komputer': 'Computer Architecture and Organisation',
  'arsitektur & organisasi komputer': 'Computer Architecture & Organisation',
  'sistem informasi manajemen': 'Management Information Systems',
  'proses bisnis': 'Business Processes',
  'komunikasi bisnis dan teknis': 'Business and Technical Communication',
  'komunikasi bisnis & teknis': 'Business and Technical Communication',
  'teori organisasi': 'Organisational Theory',

  // Semester 4
  'analisis dan perancangan sistem': 'Systems Analysis and Design',
  'analisis & perancangan sistem': 'Systems Analysis and Design',
  'analisis dan visualisasi data': 'Data Analysis and Visualisation',
  'analisis & visualisasi data': 'Data Analysis and Visualisation',
  'analisis sistem informasi': 'Information Systems Analysis',
  'rekayasa perangkat lunak': 'Software Engineering',
  'rekayasa kebutuhan': 'Requirements Engineering',
  'keamanan sistem informasi': 'Information Systems Security',
  'kecerdasan buatan': 'Artificial Intelligence',
  'tata kelola teknologi informasi': 'IT Governance',
  'tata kelola ti': 'IT Governance',
  'kalkulus diferensial': 'Differential Calculus',
  'kalkulus integral': 'Integral Calculus',
  'kalkulus': 'Calculus',
  'pengantar bisnis dan manajemen': 'Introduction to Business and Management',
  'pengantar bisnis': 'Introduction to Business',
  'pengantar akuntansi': 'Introduction to Accounting',
  'pengantar ekonomi mikro': 'Introduction to Microeconomics',
  'pengantar ekonomi makro': 'Introduction to Macroeconomics',
  'manajemen': 'Management',

  // Semester 5 & 6
  'data science dan analitika terapan': 'Data Science and Applied Analytics',
  'data science & analytics': 'Data Science & Analytics',
  'data science': 'Data Science',
  'manajemen proyek sistem informasi': 'Information Systems Project Management',
  'manajemen proyek ti': 'IT Project Management',
  'aljabar linear elementer (revisi)': 'Elementary Linear Algebra (Resit)',
  'analisis dan perancangan sistem (revisi)': 'Systems Analysis and Design (Resit)',
  'sistem pendukung keputusan': 'Decision Support Systems',
  'enterprise resource planning (erp)': 'Enterprise Resource Planning (ERP)',
  'enterprise resource planning': 'Enterprise Resource Planning',

  // Semester 7 & 8
  'metodologi penelitian ti': 'IT Research Methodology',
  'metodologi penelitian': 'Research Methodology',
  'tugas akhir program (tap)': 'Final Programme Project (TAP)',
  'tugas akhir program': 'Final Programme Project',
  'karya ilmiah sistem informasi': 'Undergraduate Academic Paper: Information Systems',
  'karya ilmiah': 'Undergraduate Academic Paper',

  // Electives & Additional UT Courses
  'pemrograman berorientasi objek': 'Object-Oriented Programming',
  'pemrograman berbasis piranti bergerak': 'Mobile Application Programming',
  'pemrograman berbasis peranti bergerak': 'Mobile Application Programming',
  'pemrograman mobile': 'Mobile Application Development',
  'pemrograman bergerak': 'Mobile Application Development',
  'komputasi awan': 'Cloud Computing',
  'kriptografi': 'Cryptography',
  'keamanan jaringan': 'Network Security',
  'pengujian perangkat lunak': 'Software Testing & Quality Assurance',
  'audit sistem informasi': 'Information Systems Audit',
  'manajemen risiko ti': 'IT Risk Management',
  'arsitektur enterprise': 'Enterprise Architecture',
  'kecerdasan bisnis': 'Business Intelligence',
  'penggalian data': 'Data Mining',
  'machine learning': 'Machine Learning',
  'internet of things': 'Internet of Things (IoT)',
  'logika informatika': 'Computing Logic',
  'logika matematika': 'Mathematical Logic',
  'statistika terapan': 'Applied Statistics',
  'riset operasi': 'Operations Research',
  'perilaku organisasi': 'Organisational Behaviour',
  'manajemen sumber daya manusia': 'Human Resource Management',
  'manajemen pemasaran': 'Marketing Management',
  'manajemen keuangan': 'Financial Management',
  'manajemen operasi': 'Operations Management',
  'kewirausahaan': 'Entrepreneurship',
  'etika profesi': 'Professional Ethics in IT',
  'praktik kerja lapangan': 'Industrial Placement',
  'magang': 'Internship',
  'kuliah kerja nyata (kkn)': 'Community Service Programme (KKN)'
};

// Word substitutions for fuzzy course title translation into British English
const WORD_REPLACEMENTS: [RegExp, string][] = [
  [/\bmatematika dasar\b/gi, 'Core Mathematics'],
  [/\bbelajar di era digital\b/gi, 'Learning in the Digital Age'],
  [/\bkewirausahaan di era digital\b/gi, 'Entrepreneurship in the Digital Age'],
  [/\bdasar(?:-dasar)? pemrograman r\b/gi, 'Fundamentals of R Programming'],
  [/\banalisis (?:dan|&) visualisasi data\b/gi, 'Data Analysis and Visualisation'],
  [/\bkomunikasi bisnis (?:dan|&) teknis\b/gi, 'Business and Technical Communication'],
  [/\bproses bisnis\b/gi, 'Business Processes'],
  [/\bteori organisasi\b/gi, 'Organisational Theory'],
  [/\bpemrograman berbasis desktop\b/gi, 'Desktop Application Programming'],
  [/\bpemrograman berbasis web\b/gi, 'Web Application Programming'],
  [/\bpemrograman berbasis p[ie]ranti bergerak\b/gi, 'Mobile Application Programming'],
  [/\bpemrograman berbasis mobile\b/gi, 'Mobile Application Programming'],
  [/\bpemrograman web\b/gi, 'Web Programming'],
  [/\bpemrograman berorientasi objek\b/gi, 'Object-Oriented Programming'],
  [/\bpemrograman\b/gi, 'Programming'],
  [/\bdata science dan analitika terapan\b/gi, 'Data Science and Applied Analytics'],
  [/\banalisis (?:dan|&) perancangan sistem\b/gi, 'Systems Analysis and Design'],
  [/\banalisis (?:dan|&) perancangan\b/gi, 'Analysis and Design'],
  [/\bsistem informasi manajemen\b/gi, 'Management Information Systems'],
  [/\bpengantar sistem informasi\b/gi, 'Introduction to Information Systems'],
  [/\bpengantar bisnis dan manajemen\b/gi, 'Introduction to Business and Management'],
  [/\bpengantar bisnis\b/gi, 'Introduction to Business'],
  [/\bpengantar akuntansi\b/gi, 'Introduction to Accounting'],
  [/\bpengantar matematika\b/gi, 'Introduction to Mathematics'],
  [/\bpengantar\b/gi, 'Introduction to'],
  [/\brekayasa perangkat lunak\b/gi, 'Software Engineering'],
  [/\brekayasa kebutuhan\b/gi, 'Requirements Engineering'],
  [/\bperangkat lunak\b/gi, 'Software'],
  [/\bperangkat keras\b/gi, 'Hardware'],
  [/\bkeamanan sistem informasi\b/gi, 'Information Systems Security'],
  [/\bkeamanan jaringan\b/gi, 'Network Security'],
  [/\bkeamanan komputer\b/gi, 'Computer Security'],
  [/\bkeamanan\b/gi, 'Security'],
  [/\bkecerdasan buatan\b/gi, 'Artificial Intelligence'],
  [/\btata kelola teknologi informasi\b/gi, 'IT Governance'],
  [/\btata kelola\b/gi, 'Governance'],
  [/\bkalkulus diferensial\b/gi, 'Differential Calculus'],
  [/\bkalkulus integral\b/gi, 'Integral Calculus'],
  [/\bkalkulus\b/gi, 'Calculus'],
  [/\bmanajemen proyek sistem informasi\b/gi, 'Information Systems Project Management'],
  [/\bmanajemen proyek\b/gi, 'Project Management'],
  [/\bmanajemen sistem informasi\b/gi, 'Information Systems Management'],
  [/\bmanajemen sumber daya manusia\b/gi, 'Human Resource Management'],
  [/\bmanajemen keuangan\b/gi, 'Financial Management'],
  [/\bmanajemen pemasaran\b/gi, 'Marketing Management'],
  [/\bmanajemen operasi\b/gi, 'Operations Management'],
  [/\bmanajemen\b/gi, 'Management'],
  [/\bsistem pendukung keputusan\b/gi, 'Decision Support Systems'],
  [/\bsistem basis data\b/gi, 'Database Systems'],
  [/\bbasis data\b/gi, 'Databases'],
  [/\bsistem operasi\b/gi, 'Operating Systems'],
  [/\bsistem informasi\b/gi, 'Information Systems'],
  [/\bteknologi informasi\b/gi, 'Information Technology'],
  [/\bmetodologi penelitian\b/gi, 'Research Methodology'],
  [/\btugas akhir program\b/gi, 'Final Programme Project'],
  [/\btugas akhir\b/gi, 'Final Project'],
  [/\bkarya ilmiah\b/gi, 'Undergraduate Academic Paper'],
  [/\bpendidikan pancasila\b/gi, 'Pancasila & Civic Education'],
  [/\bpendidikan kewarganegaraan\b/gi, 'Citizenship Education'],
  [/\bpendidikan agama islam\b/gi, 'Islamic Religious Education'],
  [/\bpendidikan agama\b/gi, 'Religious Education'],
  [/\bbahasa indonesia\b/gi, 'Indonesian Language'],
  [/\bbahasa inggris akademik\b/gi, 'Academic English'],
  [/\bbahasa inggris niaga\b/gi, 'Business English'],
  [/\bbahasa inggris\b/gi, 'English for Business'],
  [/\bmetode statistik\b/gi, 'Statistical Methods'],
  [/\bstatistika terapan\b/gi, 'Applied Statistics'],
  [/\bstatistika\b/gi, 'Statistics'],
  [/\bstatistik\b/gi, 'Statistics'],
  [/\baljabar linear elementer\b/gi, 'Elementary Linear Algebra'],
  [/\baljabar linear\b/gi, 'Linear Algebra'],
  [/\bjaringan komputer\b/gi, 'Computer Networks'],
  [/\binteraksi manusia dan komputer\b/gi, 'Human-Computer Interaction'],
  [/\binteraksi manusia-komputer\b/gi, 'Human-Computer Interaction'],
  [/\bkomputasi awan\b/gi, 'Cloud Computing'],
  [/\bkriptografi\b/gi, 'Cryptography'],
  [/\bkomunikasi data\b/gi, 'Data Communications'],
  [/\barsitektur dan organisasi komputer\b/gi, 'Computer Architecture and Organisation'],
  [/\barsitektur komputer\b/gi, 'Computer Architecture'],
  [/\borganisasi komputer\b/gi, 'Computer Organisation'],
  [/\blogika matematika\b/gi, 'Mathematical Logic'],
  [/\bteori graf\b/gi, 'Graph Theory'],
  [/\briset operasi\b/gi, 'Operations Research'],
  [/\bperilaku organisasi\b/gi, 'Organisational Behaviour'],
  [/\bkewirausahaan\b/gi, 'Entrepreneurship'],
  [/\betika profesi\b/gi, 'Professional Ethics in IT'],
  [/\bpraktikum\b/gi, 'Practicum'],
  [/\brevisi\b/gi, 'Resit'],
  [/\bdiulang\b/gi, 'Repeated']
];

const isIndonesianTitleAllCaps = (original: string): boolean => {
  const withoutSuffix = original.replace(/\s*\((revisi|r|diulang)\)/gi, '').trim();
  const letters = (withoutSuffix || original).replace(/[^a-zA-Z]/g, '');
  return letters.length >= 2 && letters === letters.toUpperCase();
};

export const translateCourseName = (courseName: string, overrideLang: Language = 'en'): string => {
  if (!courseName || typeof courseName !== 'string') return '-';
  if (overrideLang === 'id') return courseName;

  const trimmed = courseName.trim().replace(/\s+/g, ' ');
  const lower = trimmed.toLowerCase();
  const applyCaps = (result: string) => (isIndonesianTitleAllCaps(trimmed) ? result.toUpperCase() : result);

  // Check direct dictionary hit
  if (COURSE_TRANSLATIONS[lower]) {
    return applyCaps(COURSE_TRANSLATIONS[lower]);
  }

  // Check if it has (Revisi) or (R) or (Diulang)
  const isRevisi = /\((revisi|r|diulang)\)/i.test(trimmed);
  const cleanName = trimmed.replace(/\s*\((revisi|r|diulang)\)/i, '').trim().toLowerCase();

  if (COURSE_TRANSLATIONS[cleanName]) {
    const base = isRevisi ? `${COURSE_TRANSLATIONS[cleanName]} (Resit)` : COURSE_TRANSLATIONS[cleanName];
    return applyCaps(base);
  }

  // Perform smart word replacements for custom user-created courses
  let translated = trimmed;
  for (const [regex, replacement] of WORD_REPLACEMENTS) {
    translated = translated.replace(regex, replacement);
  }

  if (isRevisi && !translated.toLowerCase().includes('(resit)')) {
    translated = `${translated.replace(/\s*\((revisi|r|diulang)\)/i, '').trim()} (Resit)`;
  }

  return applyCaps(translated);
};

// Bidang Ilmu translation mapping
export const BIDANG_ILMU_TRANSLATIONS: Record<string, { id: string; en: string }> = {
  'Matakuliah Wajib Umum dan Kebangsaan': {
    id: 'Matakuliah Wajib Umum dan Kebangsaan',
    en: 'General & National Compulsory Courses'
  },
  'Matakuliah Bahasa Inggris': {
    id: 'Matakuliah Bahasa Inggris',
    en: 'English Language Courses'
  },
  'Matakuliah Matematika & Statistika': {
    id: 'Matakuliah Matematika & Statistika',
    en: 'Mathematics & Statistics Courses'
  },
  'Matakuliah Pemrograman dan Komputasi': {
    id: 'Matakuliah Pemrograman dan Komputasi',
    en: 'Programming & Computing Courses'
  },
  'Matakuliah Data Science & Analytics': {
    id: 'Matakuliah Data Science & Analytics',
    en: 'Data Science & Analytics Courses'
  },
  'Matakuliah Pengembangan Sistem Informasi': {
    id: 'Matakuliah Pengembangan Sistem Informasi',
    en: 'Information Systems Development Courses'
  },
  'Matakuliah Infrastruktur Jaringan & Keamanan TI': {
    id: 'Matakuliah Infrastruktur Jaringan & Keamanan TI',
    en: 'Network Infrastructure & IT Security Courses'
  },
  'Matakuliah Bisnis, Manajemen & IT Governance': {
    id: 'Matakuliah Bisnis, Manajemen & IT Governance',
    en: 'Business, Management & IT Governance Courses'
  }
};

// General UI Translations (Indonesian <-> British English)
export const UI_TRANSLATIONS: Record<string, { id: string; en: string }> = {
  // Navigation
  'nav.home': { id: 'Beranda', en: 'Dashboard' },
  'nav.curriculum': { id: 'Kurikulum', en: 'Curriculum' },
  'nav.tuton': { id: 'Evaluasi Tuton', en: 'Tuton Evaluation' },
  'nav.uas': { id: 'UAS / Ujian', en: 'Examinations' },
  'nav.khs': { id: 'Kartu Hasil Studi', en: 'Grade Report' },
  'nav.subject_map': { id: 'Peta Bidang Ilmu', en: 'Subject Map' },
  'nav.transcript': { id: 'Transkrip Nilai', en: 'Transcript' },
  'nav.downloads': { id: 'Pusat Unduhan', en: 'Downloads' },
  'nav.profile': { id: 'Profil', en: 'Profile' },
  'nav.student': { id: 'Mahasiswa', en: 'Student' },
  'nav.logout': { id: 'Keluar dari Sistem', en: 'Sign Out' },

  // Common Academic Terms
  'academic.semester': { id: 'Semester', en: 'Semester' },
  'academic.course_code': { id: 'Kode MK', en: 'Course Code' },
  'academic.course_name': { id: 'Nama Matakuliah', en: 'Course Title' },
  'academic.credits': { id: 'SKS', en: 'Credits' },
  'academic.grade': { id: 'Nilai', en: 'Grade' },
  'academic.grade_point': { id: 'Bobot', en: 'Grade Point' },
  'academic.quality_points': { id: 'Mutu', en: 'Quality Points' },
  'academic.remarks': { id: 'Keterangan', en: 'Status' },
  'academic.status': { id: 'Status', en: 'Status' },
  'academic.passed': { id: 'Lulus', en: 'Pass' },
  'academic.failed': { id: 'Tidak Lulus', en: 'Fail' },
  'academic.lecturer': { id: 'Dosen Pengampu', en: 'Lecturer' },
  'academic.faculty': { id: 'Fakultas', en: 'Faculty' },
  'academic.program': { id: 'Program Studi', en: 'Study Programme' },
  'academic.nim': { id: 'NIM', en: 'Student ID (NIM)' },
  'academic.active_semester': { id: 'Semester Aktif', en: 'Current Semester' },
  'academic.upbjj': { id: 'UPBJJ-UT Daerah', en: 'Regional Centre' },
  'academic.total_credits': { id: 'Total SKS', en: 'Total Credits' },
  'academic.total_quality_points': { id: 'Total Mutu', en: 'Total Quality Points' },
  'academic.gpa_term': { id: 'IPS (Indeks Prestasi Semester)', en: 'Semester GPA (IPS)' },
  'academic.gpa_cum': { id: 'IPK (Indeks Prestasi Kumulatif)', en: 'Cumulative GPA (CGPA)' },
  'academic.classification': { id: 'Predikat Kelulusan', en: 'Degree Classification' },

  // Buttons & Actions
  'action.save': { id: 'Simpan', en: 'Save' },
  'action.cancel': { id: 'Batal', en: 'Cancel' },
  'action.delete': { id: 'Hapus', en: 'Delete' },
  'action.edit': { id: 'Ubah', en: 'Edit' },
  'action.add': { id: 'Tambah', en: 'Add' },
  'action.print': { id: 'Cetak', en: 'Print' },
  'action.print_pdf': { id: 'Cetak PDF', en: 'Print PDF' },
  'action.download': { id: 'Unduh', en: 'Download' },
  'action.download_pdf': { id: 'Unduh Dokumen PDF', en: 'Download PDF Document' },
  'action.filter': { id: 'Saring', en: 'Filter' },
  'action.search': { id: 'Cari', en: 'Search' },
  'action.processing': { id: 'Memproses...', en: 'Processing...' },
  'action.close': { id: 'Tutup', en: 'Close' },
  'action.confirm': { id: 'Konfirmasi', en: 'Confirm' },

  // Curriculum Page
  'curriculum.title': { id: 'Kurikulum Akademik', en: 'Academic Curriculum' },
  'curriculum.add_title': { id: 'Tambah Matakuliah', en: 'Add Course' },
  'curriculum.edit_title': { id: 'Edit Matakuliah', en: 'Edit Course' },
  'curriculum.add_desc': { id: 'Input Rincian Struktur Akademik Baru', en: 'Enter New Course Details' },
  'curriculum.edit_desc': { id: 'Perbarui Rincian Struktur Akademik', en: 'Update Course Details' },
  'curriculum.category': { id: 'Kategori', en: 'Category' },
  'curriculum.course_code': { id: 'Kode Matakuliah', en: 'Course Code' },
  'curriculum.course_name': { id: 'Nama Matakuliah', en: 'Course Title' },
  'curriculum.credits': { id: 'Bobot SKS', en: 'Credits (SKS)' },
  'curriculum.type': { id: 'Jenis Matakuliah', en: 'Course Type' },
  'curriculum.compulsory': { id: 'Wajib', en: 'Compulsory' },
  'curriculum.elective': { id: 'Pilihan', en: 'Elective' },
  'curriculum.lecturer': { id: 'Dosen Pengampu', en: 'Lecturer' },
  'curriculum.save_btn': { id: 'Simpan Matakuliah', en: 'Save Course' },
  'curriculum.update_btn': { id: 'Perbarui Matakuliah', en: 'Update Course' },
  'curriculum.cancel_btn': { id: 'Batal Edit', en: 'Cancel Edit' },
  'curriculum.list_title': { id: 'Daftar Struktur Akademik Resmi', en: 'Official Academic Structure' },
  'curriculum.total_load': { id: 'Total Beban Studi:', en: 'Total Study Load:' },
  'curriculum.no_courses': { id: 'Belum ada matakuliah untuk Semester', en: 'No courses registered for Semester' },

  // Evaluation Page
  'evaluation.log_title': { id: 'Log Data Penilaian', en: 'Assessment Score Entry' },
  'evaluation.session': { id: 'Sesi', en: 'Session' },
  'evaluation.meeting': { id: 'Pertemuan', en: 'Meeting' },
  'evaluation.type': { id: 'Jenis Penilaian', en: 'Assessment Component' },
  'evaluation.attendance': { id: 'Kehadiran', en: 'Attendance' },
  'evaluation.discussion': { id: 'Tuton', en: 'Tuton (Discussion/Task)' },
  'evaluation.assignment': { id: 'TMK', en: 'TMK (Coursework Assignment)' },
  'evaluation.score': { id: 'Nilai (0-100)', en: 'Score (0–100)' },
  'evaluation.save_score': { id: 'Simpan', en: 'Save Score' },
  'evaluation.performance_board': { id: 'Performance Board', en: 'Performance Board' },
  'evaluation.board_sub': { id: 'Detail Evaluasi Sesi Akademik', en: 'Academic Tutorial Session Breakdown' },
  'evaluation.grand_total': { id: 'GRAND TOTAL NILAI AKHIR', en: 'FINAL TUTON TOTAL SCORE' },
  'evaluation.est_final': { id: 'Nilai Akhir Est.', en: 'Est. Final Score' },
  'evaluation.term_avg': { id: 'Rata-Rata Smt', en: 'Semester Average' },

  // UAS / Exam Page
  'uas.title': { id: 'Jadwal & Hasil UAS', en: 'Examination Timetable & Results' },
  'uas.add_title': { id: 'Tambah Jadwal & Hasil UAS', en: 'Add Examination Schedule & Results' },
  'uas.edit_title': { id: 'Edit Jadwal & Hasil UAS', en: 'Edit Examination Schedule & Results' },
  'uas.exam_date': { id: 'Tanggal Ujian', en: 'Examination Date' },
  'uas.exam_session': { id: 'Sesi Ujian', en: 'Exam Session' },
  'uas.exam_time': { id: 'Waktu (Otomatis)', en: 'Scheduled Time (Automatic)' },
  'uas.exam_venue': { id: 'Lokasi Ujian', en: 'Examination Venue' },
  'uas.select_course': { id: 'Pilih Matakuliah', en: 'Select Registered Course' },
  'uas.total_questions': { id: 'Jumlah Soal', en: 'Total Questions' },
  'uas.correct_answers': { id: 'Hasil (Jawaban Benar)', en: 'Result (Correct Answers)' },
  'uas.save_schedule': { id: 'Simpan Jadwal UAS', en: 'Save Exam Schedule' },
  'uas.update_schedule': { id: 'Perbarui Jadwal UAS', en: 'Update Exam Schedule' },
  'uas.table_title': { id: 'Jadwal UAS', en: 'Examination Timetable' },
  'uas.table_sub': { id: 'Daftar Matakuliah & Perolehan Nilai Hasil Ujian', en: 'Examined Courses & Score Summary' },

  // KHS / Grade Card Page
  'khs.term_gpa': { id: 'Indeks Prestasi Semester', en: 'Semester Grade Point Average (IPS)' },
  'khs.cum_gpa': { id: 'IP Kumulatif', en: 'Cumulative GPA (CGPA)' },
  'khs.centralised_eval': { id: 'Evaluasi Terpusat', en: 'Centralised Assessment' },
  'khs.completed_credits': { id: 'SKS Terselesaikan', en: 'Credits Completed' },
  'khs.degree_target': { id: 'Target 144 SKS', en: 'Degree Target: 144 Credits' },
  'khs.record_grade': { id: 'Input Capaian', en: 'Record Grade' },
  'khs.record_sub': { id: 'Registrasi Nilai Akademik Baru', en: 'Register Academic Grade' },
  'khs.grade_point': { id: 'Nilai Mutu', en: 'Grade Point' },
  'khs.quality_total': { id: 'Total Mutu', en: 'Quality Points' },
  'khs.pass_status': { id: 'Status Kelulusan', en: 'Pass Status' },
  'khs.save_grade': { id: 'Simpan Capaian', en: 'Save Grade' },
  'khs.update_grade': { id: 'Perbarui Capaian', en: 'Update Grade' },
  'khs.processed_credits': { id: 'SKS Terproses', en: 'Credits Processed' },
  'khs.no_grades': { id: 'Belum ada rincian nilai di Semester', en: 'No grade records for Semester' },

  // Subject Map Page
  'subject_map.title': { id: 'Peta Bidang Ilmu', en: 'Academic Subject Map' },
  'subject_map.active_gpa': { id: 'IP Bidang Ilmu Aktif', en: 'Active Subject Field GPA' },
  'subject_map.active_stats': { id: 'Statistik Bidang Aktif', en: 'Active Field Statistics' },
  'subject_map.overall_gpa': { id: 'IPK Keseluruhan Bidang Ilmu', en: 'Overall Subject Map CGPA' },
  'subject_map.print_field': { id: 'Cetak Bidang', en: 'Print Field' },
  'subject_map.print_all': { id: 'Cetak Semua', en: 'Print All' },
  'subject_map.select_group': { id: 'Pilih Kelompok Bidang Ilmu:', en: 'Select Subject Field Category:' },
  'subject_map.core_cats': { id: '8 Kategori Utama', en: '8 Core Categories' },
  'subject_map.registered_courses': { id: 'Matakuliah Terdaftar', en: 'Registered Courses' },
  'subject_map.manage_title': { id: 'Kelola Pemetaan Matakuliah', en: 'Manage Subject Mapping' },
  'subject_map.manage_sub': { id: 'Distribusi Matakuliah ke Bidang Ilmu', en: 'Course Distribution across Subject Fields' },
  'subject_map.inventory': { id: 'Daftar Matakuliah Bidang Ilmu', en: 'Subject Field Course Inventory' },
  'subject_map.search_ph': { id: 'Cari matakuliah...', en: 'Search courses...' },

  // Profile Page
  'profile.title': { id: 'Profil Pengguna', en: 'User Profile' },
  'profile.sync_title': { id: 'Sinkronisasi Identitas', en: 'Identity Synchronisation' },
  'profile.sync_sub': { id: 'Perbarui Informasi Profil Secara Real-time', en: 'Update student profile details in real time' },
  'profile.full_name': { id: 'Nama Lengkap', en: 'Full Name' },
  'profile.username': { id: 'Username', en: 'Username' },
  'profile.nim': { id: 'Nomor Induk Mahasiswa (NIM)', en: 'Student Identification Number (NIM)' },
  'profile.faculty': { id: 'Fakultas', en: 'Faculty' },
  'profile.program': { id: 'Program Studi', en: 'Study Programme' },
  'profile.save_changes': { id: 'Simpan Perubahan', en: 'Save Changes' },
  'profile.account_security': { id: 'Keamanan Akun', en: 'Account Security' },
  'profile.account_security_desc': { id: 'Kelola kredensial dan otentikasi untuk melindungi data akademik anda secara aman.', en: 'Manage credentials and authentication to protect your academic records.' },
  'profile.manage_security': { id: 'Kelola Keamanan', en: 'Manage Security' },
  'profile.logout_title': { id: 'Logout', en: 'Sign Out' },
  'profile.logout_desc': { id: 'Selesaikan sesi akademik saat ini dan amankan portal anda.', en: 'Conclude your current academic session and secure your portal.' },
  'profile.logout_btn': { id: 'Keluar dari Sistem', en: 'Sign Out of System' },
  'profile.modal_title': { id: 'Selesaikan Sesi Ini?', en: 'Conclude This Session?' },
  'profile.modal_desc': { id: 'Portal akademik anda akan terkunci secara otomatis setelah anda keluar.', en: 'Your academic portal will be locked automatically once you sign out.' },
  'profile.modal_confirm': { id: 'Ya, Saya Ingin Keluar', en: 'Yes, Sign Me Out' },

  // Downloads Page
  'downloads.title': { id: 'Pusat Unduhan', en: 'Download Centre' },
  'downloads.subtitle': { id: 'Arsip Digital Terpadu', en: 'Integrated Digital Archive' },
  'downloads.desc': { 
    id: 'Sistem Generasi Dokumen Resmi MyUT dengan Enkripsi Digital', 
    en: 'Official MyUT Document Generation System with Digital Verification' 
  },
  'downloads.doc_lang': { id: 'Pilih Bahasa Berkas:', en: 'Select Document Language:' },
  'downloads.indonesian': { id: 'Bahasa Indonesia (ID)', en: 'Indonesian (ID)' },
  'downloads.british': { id: 'Bahasa Inggris British (EN)', en: 'British English (EN)' },
  'downloads.scope': { id: 'Cakupan Dokumen', en: 'Document Scope' },
  'downloads.all_semesters': { id: 'Semua Semester (Kumulatif)', en: 'All Semesters (Cumulative)' },
  'downloads.select_period': { id: 'Pilih Semester', en: 'Select Semester' },
  'downloads.select_field': { id: 'Pilih Bidang Ilmu', en: 'Select Subject Field' },
  'downloads.security_title': { id: 'Keamanan Dokumen Digital', en: 'Digital Document Security' },
  'downloads.security_desc': { 
    id: 'Seluruh berkas yang dihasilkan otomatis oleh sistem MyUT tersemat tanda tangan digital (e-Sign) terverifikasi untuk menjamin keaslian dokumen akademik anda.', 
    en: 'All documents generated automatically by the MyUT system include verified digital authenticity markers to safeguard your official academic records.' 
  }
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('myut_language');
      return saved === 'en' ? 'en' : 'id';
    } catch {
      return 'id';
    }
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem('myut_language', lang);
    } catch {
      // ignore
    }
  };

  const toggleLanguage = () => {
    setLanguage(language === 'id' ? 'en' : 'id');
  };

  const t = (key: string, fallback?: string): string => {
    if (UI_TRANSLATIONS[key]) {
      return UI_TRANSLATIONS[key][language];
    }
    return fallback || key;
  };

  const translateCourseNameForContext = (courseName: string, overrideLang?: Language): string => {
    return translateCourseName(courseName, overrideLang || language);
  };

  const translateBidangIlmu = (bidang: string, overrideLang?: Language): string => {
    const lang = overrideLang || language;
    if (!bidang) return '-';
    if (lang === 'id') return bidang;

    if (BIDANG_ILMU_TRANSLATIONS[bidang]) {
      return BIDANG_ILMU_TRANSLATIONS[bidang].en;
    }

    const matchedKey = Object.keys(BIDANG_ILMU_TRANSLATIONS).find(
      key => key.toLowerCase() === bidang.toLowerCase().trim()
    );
    if (matchedKey) {
      return BIDANG_ILMU_TRANSLATIONS[matchedKey].en;
    }

    // Fallback: format nicely without awkward "Courses:" prefix
    const cleaned = bidang
      .replace(/^Matakuliah\s+/i, '')
      .replace(/Wajib Umum dan Kebangsaan/gi, 'General & National Compulsory')
      .replace(/Bahasa Inggris/gi, 'English Language')
      .replace(/Matematika & Statistika/gi, 'Mathematics & Statistics')
      .replace(/Pemrograman dan Komputasi/gi, 'Programming & Computing')
      .replace(/Pengembangan Sistem Informasi/gi, 'Information Systems Development')
      .replace(/Infrastruktur Jaringan & Keamanan TI/gi, 'Network Infrastructure & IT Security')
      .replace(/Bisnis, Manajemen & IT Governance/gi, 'Business, Management & IT Governance')
      .trim();
    return cleaned.endsWith('Courses') ? cleaned : `${cleaned} Courses`;
  };

  const translateCourseType = (type: string, overrideLang?: Language): string => {
    const lang = overrideLang || language;
    if (lang === 'id') return type || 'Wajib';
    const norm = (type || '').toLowerCase();
    if (norm.includes('pilihan') || norm.includes('elective')) return 'Elective';
    return 'Compulsory';
  };

  const translateCategory = (category: string, overrideLang?: Language): string => {
    const lang = overrideLang || language;
    if (lang === 'id') return category || 'Non BPro';
    const norm = (category || '').toLowerCase();
    if (norm === 'bpro') return 'BPro (Practical)';
    if (norm.includes('tap')) return 'TAP (Final Project)';
    return 'Non-BPro (Standard)';
  };

  const translateStatus = (status: string, overrideLang?: Language): string => {
    const lang = overrideLang || language;
    if (lang === 'id') {
      if (status === 'Pass' || status === 'LL') return 'Lulus';
      if (status === 'Fail' || status === 'TL') return 'Tidak Lulus';
      return status;
    }
    const norm = (status || '').toLowerCase();
    if (norm === 'lulus' || norm === 'll' || norm === 'pass') return 'Pass';
    if (norm === 'tidak lulus' || norm === 'tl' || norm === 'fail') return 'Fail';
    if (norm === 'aktif') return 'Active';
    if (norm === 'cuti') return 'On Leave';
    if (norm === 'non-aktif') return 'Inactive';
    return status;
  };

  const translatePredikat = (ipkOrPredikat: string | number, overrideLang?: Language): string => {
    const lang = overrideLang || language;
    let ipk = 0;
    if (typeof ipkOrPredikat === 'number') {
      ipk = ipkOrPredikat;
    } else {
      const parsed = parseFloat(ipkOrPredikat);
      if (!isNaN(parsed)) {
        ipk = parsed;
      } else {
        const text = String(ipkOrPredikat ?? '').toUpperCase();
        if (text.includes('CUMLAUDE') || text.includes('PUJIAN')) {
          return lang === 'en' ? 'WITH DISTINCTION (CUM LAUDE)' : 'DENGAN PUJIAN (CUMLAUDE)';
        }
        if (text.includes('SANGAT MEMUASKAN')) {
          return lang === 'en' ? 'VERY SATISFACTORY' : 'SANGAT MEMUASKAN';
        }
        if (text.includes('MEMUASKAN')) {
          return lang === 'en' ? 'SATISFACTORY' : 'MEMUASKAN';
        }
        if (text.includes('CUKUP')) {
          return lang === 'en' ? 'PASS' : 'CUKUP';
        }
        return lang === 'en' ? 'FAIL' : 'KURANG';
      }
    }

    if (lang === 'id') {
      if (ipk >= 3.51) return 'DENGAN PUJIAN (CUMLAUDE)';
      if (ipk >= 3.01) return 'SANGAT MEMUASKAN';
      if (ipk >= 2.76) return 'MEMUASKAN';
      if (ipk >= 2.00) return 'CUKUP';
      return 'KURANG';
    } else {
      if (ipk >= 3.51) return 'WITH DISTINCTION (CUM LAUDE)';
      if (ipk >= 3.01) return 'VERY SATISFACTORY';
      if (ipk >= 2.76) return 'SATISFACTORY';
      if (ipk >= 2.00) return 'PASS';
      return 'FAIL';
    }
  };

  const formatAcademicDate = (date: Date | string = new Date(), overrideLang?: Language): string => {
    const lang = overrideLang || language;
    const d = typeof date === 'string' ? new Date(date) : date;
    const validDate = isNaN(d.getTime()) ? new Date() : d;

    if (lang === 'en') {
      return new Intl.DateTimeFormat('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(validDate);
    }

    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(validDate);
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        toggleLanguage,
        t,
        translateCourseName: translateCourseNameForContext,
        translateBidangIlmu,
        translateCourseType,
        translateCategory,
        translateStatus,
        translatePredikat,
        formatAcademicDate
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

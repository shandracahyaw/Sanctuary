import React, { useEffect, useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { TrendingUp, Star, CircleCheck, Heart, Award, BookOpen, BarChart2, ChevronDown, Printer, Loader2 } from 'lucide-react';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLanguage } from '@/src/contexts/LanguageContext';
import { PageHeader } from '@/src/components/ui/PageHeader';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { subscribeCourses, subscribeGrades, getEvaluations } from '@/src/services/firestoreService';
import { cn, resolveProfilePhotoUrl } from '@/src/lib/utils';
import jsPDF from 'jspdf';
import {
  UT_COLORS,
  drawUTHeader,
  drawUTIdentityCard,
  drawUTSummaryStrip,
  drawUTSignature,
  finalizeUTPdfChrome,
  formatFacultyDisplay,
  formatStudyProgramDisplay,
  formatUTSignatureDate,
  prepareUTPdfAssets,
  runUTAutoTable,
  styleUTSummaryRowCell,
} from '@/src/lib/utPdfTemplate';
import { 
  ResponsiveContainer, 
  ComposedChart, 
  LineChart,
  Bar, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend 
} from 'recharts';

const ALL_GRADES = ['A', 'A-', 'B', 'B-', 'C', 'C-', 'D', 'E'];

const GRADE_POINT_MAP: Record<string, number> = {
  'A': 4.0,
  'A-': 3.5,
  'B': 3.0,
  'B-': 2.5,
  'C': 2.0,
  'C-': 1.5,
  'D': 1.0,
  'E': 0.0,
};

const GRADE_DESC_MAP: Record<string, { id: string; en: string }> = {
  'A': { id: 'Sangat Baik (Istimewa)', en: 'Excellent (4.00)' },
  'A-': { id: 'Baik Sekali', en: 'Very Good (3.50)' },
  'B': { id: 'Baik', en: 'Good (3.00)' },
  'B-': { id: 'Cukup Baik', en: 'Above Average (2.50)' },
  'C': { id: 'Cukup', en: 'Satisfactory (2.00)' },
  'C-': { id: 'Kurang Baik', en: 'Marginal Pass (1.50)' },
  'D': { id: 'Kurang', en: 'Minimum Pass (1.00)' },
  'E': { id: 'Tidak Lulus', en: 'Fail (0.00)' },
};

const Dashboard = () => {
  const { user, userId, profile } = useAuth();
  const { language, translateCourseName, translateStatus } = useLanguage();
  const isEn = language === 'en';
  const [courses, setCourses] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [evaluationsMap, setEvaluationsMap] = useState<Record<string, any[]>>({});
  const [selectedGrade, setSelectedGrade] = useState<string>('A');
  const [pdfGradeOption, setPdfGradeOption] = useState<string>('A');
  const [selectedDonutSem, setSelectedDonutSem] = useState<number | null>(null);
  const [downloadingGradePdf, setDownloadingGradePdf] = useState<boolean>(false);

  useEffect(() => {
    if (userId) {
      const unsubCourses = subscribeCourses(userId, (data) => setCourses(data || []));
      const unsubGrades = subscribeGrades(userId, (data) => setGrades(data || []));
      return () => {
        unsubCourses();
        unsubGrades();
      };
    }
  }, [userId]);

  // Subscribe evaluations for all active courses to calculate Tuton semester averages
  // Use stable ID list to ensure continuous real-time synchronization
  const courseIdsKey = useMemo(() => {
    return courses.map(c => c.id).sort().join(',');
  }, [courses]);

  useEffect(() => {
    if (userId && courses.length > 0) {
      const unsubs = courses.map(course => 
        getEvaluations(userId, course.id, (evalsData) => {
          setEvaluationsMap(prev => ({
            ...prev,
            [course.id]: evalsData || []
          }));
        })
      );
      return () => unsubs.forEach(u => u());
    }
  }, [userId, courseIdsKey]);

  // Helper calculation for course final evaluation (tuton) grade
  const getScoreFromList = (list: any[], session: number, type: string) => {
    const item = list.find(e => e.session === session && e.type === type);
    return item ? item.score : 0;
  };

  const isTutonAvailable = (session: number, sem: number, category: string, courseName: string) => {
    if (category === 'BPro') return false;
    const norm = (courseName || '').toLowerCase().trim();

    // Sistem Informasi Manajemen / MIS rule: ONLY sessions 1, 2, 4, 6, 8
    const isSIManajemen = 
      (norm.includes('sistem informasi') && norm.includes('manajemen')) ||
      (norm.includes('information system') && norm.includes('management')) ||
      (norm.includes('sim') && (norm.includes('manajemen') || norm.includes('management'))) ||
      norm.includes('mis');

    // Manajemen (General) rule: ALL 8 sessions available
    const isManajemenGeneral = 
      !isSIManajemen && (
        norm === 'manajemen' ||
        norm === 'management' ||
        norm.includes('pengantar manajemen') ||
        norm.includes('manajemen umum') ||
        (norm.includes('manajemen') && !norm.includes('sistem informasi')) ||
        (norm.includes('management') && !norm.includes('information system'))
      );

    if (norm.includes('kalkulus diferensial') || norm.includes('calculus') || 
        norm.includes('pengantar bisnis') || norm.includes('introduction to business') || 
        isManajemenGeneral) {
      return [1, 2, 3, 4, 5, 6, 7, 8].includes(session);
    }

    const isRevisi = norm.includes('revisi') || norm.includes('diulang') || norm.includes('(r)');
    const isRetake = (norm.includes('aljabar linear') || norm.includes('analisis dan perancangan')) && (sem >= 4 || isRevisi);
    const isPancasila = norm.includes('pancasila');

    if (isSIManajemen || sem >= 4 || isRevisi || isRetake || isPancasila) {
      return [1, 2, 4, 6, 8].includes(session);
    }
    return [1, 2, 3, 4, 5, 6, 7, 8].includes(session);
  };

  const calculateCourseTutonTotal = (evalsList: any[], sem: number, category: string, courseName: string = '') => {
    const currentIsBPro = category === 'BPro';
    
    if (currentIsBPro) {
      const tmkSessions = [3, 5, 7];
      const tmkSum = tmkSessions.reduce((sum, s) => sum + getScoreFromList(evalsList, s, 'TMK'), 0);
      return tmkSum / 3;
    } else {
      const kehSessions = [1, 2, 3, 4, 5, 6, 7, 8];
      const tutSessions = [1, 2, 3, 4, 5, 6, 7, 8].filter(s => isTutonAvailable(s, sem, category, courseName));
      const tmkSessions = [3, 5, 7];

      const kehSum = kehSessions.reduce((sum, s) => sum + getScoreFromList(evalsList, s, 'Kehadiran'), 0);
      const tutSum = tutSessions.reduce((sum, s) => sum + getScoreFromList(evalsList, s, 'Tuton'), 0);
      const tmkSum = tmkSessions.reduce((sum, s) => sum + getScoreFromList(evalsList, s, 'TMK'), 0);

      const kehAvg = kehSessions.length > 0 ? kehSum / kehSessions.length : 0;
      const tutAvg = tutSessions.length > 0 ? tutSum / tutSessions.length : 0;
      const tmkAvg = tmkSessions.length > 0 ? tmkSum / tmkSessions.length : 0;

      return (kehAvg * 0.2) + (tutAvg * 0.3) + (tmkAvg * 0.5);
    }
  };

  // Robust grade lookup helpers matching course metadata
  const getGradeSks = (g: any) => {
    if (g.sks !== undefined && g.sks !== null && Number(g.sks) > 0) return Number(g.sks);
    const c = courses.find(course => course.id === g.courseId || (course.code && course.code === g.courseCode));
    return Number(c?.sks || 0);
  };

  const getGradeSemester = (g: any) => {
    if (g.semester !== undefined && g.semester !== null && Number(g.semester) > 0) return Number(g.semester);
    const c = courses.find(course => course.id === g.courseId || (course.code && course.code === g.courseCode));
    return Number(c?.semester || 1);
  };

  const getGradeTotalPoint = (g: any) => {
    const sks = getGradeSks(g);
    const point = g.point !== undefined && g.point !== null ? Number(g.point) : 0;
    if (g.totalPoint !== undefined && g.totalPoint !== null && g.totalPoint !== '') {
      return Number(g.totalPoint);
    }
    return sks * point;
  };

  // Calculate IPK and SKS from inputted grades (matches Transkrip/KHS)
  const totalSksGraded = grades.reduce((acc, grade) => acc + getGradeSks(grade), 0);
  const totalMutuGraded = grades.reduce((acc, grade) => acc + getGradeTotalPoint(grade), 0);
  const gpaNum = totalSksGraded > 0 ? (totalMutuGraded / totalSksGraded) : 0;
  const gpa = gpaNum.toFixed(2);

  // Sisa SKS calculation (144 total target for degree)
  const totalSksTaken = Math.max(courses.reduce((acc, course) => acc + (Number(course.sks) || 0), 0), totalSksGraded);
  const targetTotalSks = 144;
  const sisaSks = Math.max(0, targetTotalSks - totalSksGraded);
  const completionRate = Math.min(Math.round((totalSksGraded / targetTotalSks) * 100), 100);

  // Calculate latest semester IPS
  const profileSem = Number(profile?.semester) || 1;
  const semestersWithGrades = Array.from(new Set<number>(grades.map(g => getGradeSemester(g)))).sort((a: number, b: number) => b - a);
  const defaultLatestSem = semestersWithGrades.includes(profileSem) ? profileSem : (semestersWithGrades[0] || profileSem);
  const currentDonutSem = selectedDonutSem !== null ? selectedDonutSem : defaultLatestSem;

  const currentDonutSemGrades = grades.filter(g => getGradeSemester(g) === currentDonutSem);
  const currentDonutSemSks = currentDonutSemGrades.reduce((sum, g) => sum + getGradeSks(g), 0);
  const currentDonutSemMutu = currentDonutSemGrades.reduce((sum, g) => sum + getGradeTotalPoint(g), 0);
  const currentDonutIpsNum = currentDonutSemSks > 0 ? (currentDonutSemMutu / currentDonutSemSks) : 0;
  const currentDonutIps = currentDonutIpsNum.toFixed(2);

  // Chart data calculation per semester
  const maxSemToDisplay = Math.max(
    profileSem,
    ...grades.map(g => getGradeSemester(g)),
    4
  );
  
  const chartData = [1, 2, 3, 4, 5, 6, 7, 8]
    .filter(sem => sem <= Math.min(8, Math.max(maxSemToDisplay, 4)))
    .map(sem => {
      const semGrades = grades.filter(g => getGradeSemester(g) === sem);
      const semSks = semGrades.reduce((sum, g) => sum + getGradeSks(g), 0);
      const semMutu = semGrades.reduce((sum, g) => sum + getGradeTotalPoint(g), 0);
      const ips = semSks > 0 ? parseFloat((semMutu / semSks).toFixed(2)) : 0;

      const cumGrades = grades.filter(g => getGradeSemester(g) <= sem);
      const cumSks = cumGrades.reduce((sum, g) => sum + getGradeSks(g), 0);
      const cumMutu = cumGrades.reduce((sum, g) => sum + getGradeTotalPoint(g), 0);
      const ipk = cumSks > 0 ? parseFloat((cumMutu / cumSks).toFixed(2)) : 0;

      return {
        name: language === 'en' ? `Sem ${sem}` : `Smt ${sem}`,
        IPS: ips,
        IPK: ipk
      };
    });

  const tutonChartData = [1, 2, 3, 4, 5, 6, 7, 8]
    .filter(sem => sem <= Math.min(8, Math.max(maxSemToDisplay, 4)))
    .map(sem => {
      const semCourses = courses.filter(c => Number(c.semester) === sem);
      let avgTuton = 0;
      if (semCourses.length > 0) {
        const sumTuton = semCourses.reduce((sum, c) => {
          return sum + calculateCourseTutonTotal(evaluationsMap[c.id] || [], sem, c.category || '', c.name || '');
        }, 0);
        avgTuton = parseFloat((sumTuton / semCourses.length).toFixed(2));
      }
      return {
        name: language === 'en' ? `Sem ${sem}` : `Smt ${sem}`,
        Tuton: avgTuton
      };
    });

  // Calculate course count per grade
  const gradeCounts = ALL_GRADES.reduce((acc, g) => {
    acc[g] = grades.filter(item => item.letterGrade === g).length;
    return acc;
  }, {} as Record<string, number>);

  // Courses for the currently selected grade sorted primary by semester (1..8) and secondary by courseCode (alphabetical)
  const filteredCoursesForGrade = grades
    .filter(g => g.letterGrade === selectedGrade)
    .sort((a, b) => {
      const semA = getGradeSemester(a);
      const semB = getGradeSemester(b);
      if (semA !== semB) {
        return semA - semB;
      }
      const codeA = (a.courseCode || a.courseName || '').toUpperCase();
      const codeB = (b.courseCode || b.courseName || '').toUpperCase();
      return codeA.localeCompare(codeB);
    });

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (language === 'en') {
      if (hour >= 5 && hour < 12) return 'Good Morning';
      if (hour >= 12 && hour < 17) return 'Good Afternoon';
      return 'Good Evening';
    }
    if (hour >= 5 && hour < 11) return 'Selamat Pagi';
    if (hour >= 11 && hour < 15) return 'Selamat Siang';
    if (hour >= 15 && hour < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  };

  const getGradePointValue = (g: any) => {
    if (g.point !== undefined && g.point !== null && g.point !== '') return Number(g.point);
    return GRADE_POINT_MAP[g.letterGrade] ?? 0;
  };

  const handleDownloadGradeDistributionPDF = async (gradeScope: string = pdfGradeOption) => {
    const isAll = gradeScope === 'ALL';
    const targetItems = isAll
      ? [...grades].sort((a, b) => {
          const idxA = ALL_GRADES.indexOf(a.letterGrade);
          const idxB = ALL_GRADES.indexOf(b.letterGrade);
          const rankA = idxA === -1 ? 99 : idxA;
          const rankB = idxB === -1 ? 99 : idxB;
          if (rankA !== rankB) return rankA - rankB;
          const semA = getGradeSemester(a);
          const semB = getGradeSemester(b);
          if (semA !== semB) return semA - semB;
          return (a.courseCode || a.courseName || '').localeCompare(b.courseCode || b.courseName || '');
        })
      : grades
          .filter((g) => g.letterGrade === gradeScope)
          .sort((a, b) => {
            const semA = getGradeSemester(a);
            const semB = getGradeSemester(b);
            if (semA !== semB) return semA - semB;
            const codeA = (a.courseCode || a.courseName || '').toUpperCase();
            const codeB = (b.courseCode || b.courseName || '').toUpperCase();
            return codeA.localeCompare(codeB);
          });

    if (targetItems.length === 0) return;

    setDownloadingGradePdf(true);
    try {
      const doc = new jsPDF();
      const studentName = profile?.displayName || user?.displayName || '-';
      const { logoDataUrl, photoDataUrl } = await prepareUTPdfAssets(
        resolveProfilePhotoUrl(profile, user),
        studentName
      );

      drawUTHeader(doc, {
        universityTitle: isEn ? 'CYBER UNIVERSITY OF INDONESIA' : 'UNIVERSITAS TERBUKA',
        docTitle: isEn ? 'GRADE DISTRIBUTION REPORT' : 'LAPORAN AKUMULASI JUMLAH GRADE',
        subtitle: isAll
          ? isEn
            ? 'Distribution of Registered Course Grades (A to E)'
            : 'Rekapitulasi Distribusi Perolehan Nilai Matakuliah (Grade A–E)'
          : isEn
          ? `Course Breakdown for Grade ${gradeScope}`
          : `Daftar Matakuliah Perolehan Grade ${gradeScope}`,
        programSubtitle: isEn
          ? 'Non-Face-to-Face Semester Package Programme (SIPAS NON-TTM)'
          : 'Program Sistem Paket Semester Non Tatap Muka (SIPAS NON-TTM)',
        logoDataUrl,
      });

      const cardEndY = drawUTIdentityCard(
        doc,
        [
          { label: isEn ? 'Student ID' : 'NIM', value: profile?.nim || '-' },
          { label: isEn ? 'Name' : 'Nama', value: studentName },
          {
            label: isEn ? 'Study Prog.' : 'Program Studi',
            value: formatStudyProgramDisplay(profile?.programStudy, isEn),
          },
        ],
        [
          {
            label: isEn ? 'Faculty' : 'Fakultas',
            value: formatFacultyDisplay(profile?.faculty, isEn),
          },
          { label: isEn ? 'Regional Ctr.' : 'UT Daerah', value: 'UT Makassar' },
          {
            label: isEn ? 'Scope' : 'Cakupan',
            value: isAll
              ? isEn
                ? 'All Grades (A–E)'
                : 'Semua Grade (A–E)'
              : isEn
              ? `Grade ${gradeScope} Only`
              : `Khusus Grade ${gradeScope}`,
          },
        ],
        44,
        photoDataUrl
      );

      let cursorY = cardEndY + 6;

      if (isAll) {
        const totalRegistered = grades.length;
        const summaryRows: any[] = ALL_GRADES.map((gradeKey) => {
          const matched = grades.filter((item) => item.letterGrade === gradeKey);
          const count = matched.length;
          const sksSum = matched.reduce((sum, item) => sum + getGradeSks(item), 0);
          const mutuSum = matched.reduce((sum, item) => sum + getGradeTotalPoint(item), 0);
          const pct = totalRegistered > 0 ? ((count / totalRegistered) * 100).toFixed(1) : '0.0';

          return [
            gradeKey,
            isEn ? GRADE_DESC_MAP[gradeKey].en : GRADE_DESC_MAP[gradeKey].id,
            String(count),
            String(sksSum),
            mutuSum.toFixed(2),
            `${pct}%`,
          ];
        });

        const distSummaryRowIdx = summaryRows.length;
        summaryRows.push([
          isEn ? 'TOTAL' : 'TOTAL',
          isEn ? 'All Registered Grades (A–E)' : 'Seluruh Grade Terdaftar (A–E)',
          String(totalRegistered),
          String(totalSksGraded),
          totalMutuGraded.toFixed(2),
          totalRegistered > 0 ? '100.0%' : '0.0%',
        ]);

        runUTAutoTable(doc, {
          startY: cursorY,
          head: isEn
            ? [['Grade', 'Classification', 'Courses', 'Credits', 'Quality Pts', 'Share']]
            : [['Grade', 'Keterangan Nilai', 'Jumlah MK', 'Total SKS', 'Total Mutu', 'Persentase']],
          body: summaryRows,
          headStyles: { fontSize: 8 },
          bodyStyles: { fontSize: 7.9, cellPadding: { top: 2.2, bottom: 2.2, left: 2.2, right: 2.2 } },
          columnStyles: {
            0: { halign: 'center', cellWidth: 22, fontStyle: 'bold' },
            1: { halign: 'left', cellWidth: 62 },
            2: { halign: 'center', cellWidth: 24 },
            3: { halign: 'center', cellWidth: 24 },
            4: { halign: 'right', cellWidth: 26 },
            5: { halign: 'center', cellWidth: 24 },
          },
          didParseCell: (data) => {
            styleUTSummaryRowCell(data, distSummaryRowIdx);
            if (data.section === 'body' && data.row.index === distSummaryRowIdx && data.column.index === 1) {
              data.cell.styles.halign = 'left';
            }
          },
        });

        cursorY = ((doc as any).lastAutoTable?.finalY || cursorY + 45) + 7;
      }

      if (cursorY + 26 > 272) {
        doc.addPage();
        cursorY = 18;
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(...UT_COLORS.navy);
      doc.text(
        isAll
          ? isEn
            ? `Detailed Course Breakdown (${targetItems.length} Courses, Sorted by Grade A–E)`
            : `Rincian Matakuliah per Grade (${targetItems.length} Matkul, Urutan Grade A–E)`
          : isEn
          ? `Course List for Grade ${gradeScope} (${targetItems.length} Courses)`
          : `Daftar Matakuliah Grade ${gradeScope} (${targetItems.length} Matkul)`,
        14,
        cursorY
      );

      let targetSksTotal = 0;
      let targetMutuTotal = 0;

      const courseRows: any[] = targetItems.map((item, idx) => {
        const semVal = getGradeSemester(item);
        const sksVal = getGradeSks(item);
        const ptVal = getGradePointValue(item);
        const mutuVal = getGradeTotalPoint(item);
        targetSksTotal += sksVal;
        targetMutuTotal += mutuVal;

        const displayCourse =
          translateCourseName(item.courseName || '', language) || item.courseName || '-';

        return [
          String(idx + 1),
          isEn ? `Sem ${semVal}` : `Smt ${semVal}`,
          (item.courseCode || '-').toUpperCase(),
          displayCourse,
          String(sksVal),
          item.letterGrade || '-',
          ptVal.toFixed(2),
          mutuVal.toFixed(2),
        ];
      });

      const courseSummaryRowIdx = courseRows.length;
      courseRows.push([
        '',
        '',
        '',
        isAll
          ? isEn
            ? `Total Registered Courses (CGPA: ${gpa})`
            : `Total Seluruh Matakuliah (IPK: ${gpa})`
          : isEn
          ? `Total for Grade ${gradeScope} (${targetItems.length} Courses)`
          : `Total Grade ${gradeScope} (${targetItems.length} Matkul)`,
        String(targetSksTotal),
        isAll ? '' : gradeScope,
        '',
        targetMutuTotal.toFixed(2),
      ]);

      runUTAutoTable(doc, {
        startY: cursorY + 3.5,
        head: isEn
          ? [['No', 'Sem', 'Code', 'Course Title', 'Credits', 'Grade', 'Grade Pt', 'Quality Pts']]
          : [['No', 'Smt', 'Kode MK', 'Nama Mata Kuliah', 'SKS', 'Nilai', 'Bobot', 'Mutu']],
        body: courseRows,
        headStyles: { fontSize: 7.9 },
        bodyStyles: { fontSize: 7.8, cellPadding: { top: 2.3, bottom: 2.3, left: 2, right: 2 } },
        columnStyles: {
          0: { halign: 'center', cellWidth: 10 },
          1: { halign: 'center', cellWidth: 14 },
          2: { halign: 'center', cellWidth: 22 },
          3: { halign: 'left', cellWidth: 72 },
          4: { halign: 'center', cellWidth: 15 },
          5: { halign: 'center', cellWidth: 14, fontStyle: 'bold' },
          6: { halign: 'right', cellWidth: 17 },
          7: { halign: 'right', cellWidth: 18 },
        },
        didParseCell: (data) => {
          styleUTSummaryRowCell(data, courseSummaryRowIdx);
          if (data.section === 'body' && data.row.index === courseSummaryRowIdx && data.column.index === 3) {
            data.cell.styles.halign = 'left';
          }
        },
      });

      const tableEndY = (doc as any).lastAutoTable?.finalY || cursorY + 40;
      const sharePct =
        grades.length > 0 ? ((targetItems.length / grades.length) * 100).toFixed(1) : '0.0';

      const stripEndY = drawUTSummaryStrip(
        doc,
        tableEndY + 5,
        isAll
          ? [
              {
                label: isEn ? 'TOTAL COURSES' : 'TOTAL MATAKULIAH',
                value: `${targetItems.length} ${isEn ? 'Courses' : 'Matkul'}`,
              },
              {
                label: isEn ? 'TOTAL CREDITS' : 'TOTAL SKS',
                value: `${targetSksTotal} ${isEn ? 'Credits' : 'SKS'}`,
              },
              {
                label: isEn ? 'TOTAL QUALITY POINTS' : 'TOTAL MUTU',
                value: targetMutuTotal.toFixed(2),
              },
              {
                label: isEn ? 'CUMULATIVE GPA (CGPA)' : 'IP KUMULATIF (IPK)',
                value: gpa,
                highlight: true,
              },
            ]
          : [
              {
                label: isEn ? `GRADE ${gradeScope} COURSES` : `MATKUL GRADE ${gradeScope}`,
                value: `${targetItems.length} / ${grades.length} (${sharePct}%)`,
              },
              {
                label: isEn ? 'CREDITS EARNED' : 'TOTAL SKS GRADE',
                value: `${targetSksTotal} ${isEn ? 'Credits' : 'SKS'}`,
              },
              {
                label: isEn ? 'QUALITY POINTS' : 'TOTAL MUTU GRADE',
                value: targetMutuTotal.toFixed(2),
              },
              {
                label: isEn ? 'OVERALL CGPA' : 'IPK KESELURUHAN',
                value: gpa,
                highlight: true,
              },
            ]
      );

      drawUTSignature(doc, {
        city: 'Makassar',
        dateStr: formatUTSignatureDate(isEn),
        roleLabel: isEn ? 'Student,' : 'Mahasiswa,',
        name: studentName,
        nim: profile?.nim || '-',
        startY: stripEndY + 13,
      });

      finalizeUTPdfChrome(doc);

      const filePrefix = isEn ? 'Grade_Distribution' : 'Akumulasi_Grade';
      const scopeTag = isAll ? (isEn ? 'All' : 'Semua') : `Grade_${gradeScope}`;
      const idSlug = (profile?.nim || studentName || 'UT').replace(/\s+/g, '_');
      doc.save(`${filePrefix}_${scopeTag}_${idSlug}.pdf`);
    } catch (err) {
      console.error('Failed to generate Grade Distribution PDF:', err);
    } finally {
      setDownloadingGradePdf(false);
    }
  };

  return (
    <div className="space-y-12 pb-20 pt-6">
      <PageHeader title={language === 'en' ? "Dashboard" : "Beranda"} />

      {/* Greeting */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-studelle-gold rounded-full animate-pulse" />
          <span className="text-[11px] font-semibold tracking-widest text-studelle-gold">
            {isEn ? 'Automated MyUT Academic Portal' : 'Akses Terotomasi MyUT'}
          </span>
        </div>
        <h1 className="text-5xl text-white font-serif font-bold">
          {getGreeting()}, <span className="font-serif italic text-studelle-gold underline decoration-white/20">{profile?.displayName?.split(' ')[0]}</span>
        </h1>
        <p className="text-xs font-medium tracking-wide text-white/40">{profile?.username}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column (Span 2) */}
        <div className="lg:col-span-2 space-y-8">
          {/* Profile Card */}
          <div className="studelle-card p-10 flex flex-col md:flex-row items-center gap-12">
            <div className="relative">
              <div className="w-36 h-36 rounded-3xl bg-studelle-emerald-dark p-1 overflow-hidden shadow-2xl rotate-3">
                <ProfileAvatar
                  src={resolveProfilePhotoUrl(profile, user)}
                  alt="Profile"
                  className="rounded-2xl"
                />
              </div>
              <div className="absolute -bottom-2 -right-2 bg-studelle-emerald text-white p-2.5 rounded-xl shadow-lg">
                <Heart size={18} fill="white" />
              </div>
            </div>
            
            <div className="flex-1 space-y-5 text-center md:text-left">
              <div className="space-y-2">
                <h2 className="text-4xl font-serif font-bold text-studelle-emerald leading-none">{profile?.displayName}</h2>
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 pt-2">
                  <div className="w-12 h-1 bg-studelle-emerald-dark/10 rounded-full" />
                  <p className="text-sm font-bold tracking-wide text-studelle-emerald opacity-40">NIM #{profile?.nim}</p>
                </div>
              </div>
              
              <div className="flex flex-wrap gap-4 justify-center md:justify-start">
                <Badge label={isEn ? 'Faculty' : 'Fakultas'} value={formatFacultyDisplay(profile?.faculty, isEn)} />
                <Badge label={isEn ? 'Study Programme' : 'Program Studi'} value={formatStudyProgramDisplay(profile?.programStudy, isEn)} />
                <Badge label="Semester" value={`Semester ${profile?.semester || 1}`} />
                <Badge label={isEn ? 'Regional Centre' : 'UPBJJ-UT'} value={isEn ? 'UT Makassar' : 'MAKASSAR'} />
              </div>
            </div>
          </div>

          {/* Charts Container - IPK/IPS Chart & Tuton Line Chart Side-By-Side */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
            {/* Progress Chart IPK / IPS */}
            <div className="studelle-card p-8 min-h-[420px] flex flex-col">
              <div className="flex items-center justify-between gap-4 mb-8">
                <div className="flex items-center gap-4">
                  <div className="bg-[#0055A5]/10 p-3 rounded-2xl text-[#0055A5]">
                    <TrendingUp size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-serif font-bold text-studelle-emerald">
                      {isEn ? 'GPA Progression' : 'Perkembangan IPK/IPS'}
                    </h3>
                    <p className="text-[11px] font-medium tracking-wide text-studelle-emerald/40">
                      {isEn ? 'Semester GPA (Blue Bars) & Cumulative GPA (Gold Line)' : 'IPS (Batang Biru) & IPK (Garis Emas)'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex-1 w-full min-h-[280px]">
                {grades.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center space-y-4 opacity-50 py-12">
                    <div className="w-16 h-16 border-2 border-dashed border-studelle-emerald/20 rounded-3xl flex items-center justify-center text-studelle-emerald/30">
                      <Star size={32} />
                    </div>
                    <div className="text-center">
                      <p className="text-base font-serif font-medium text-studelle-emerald">
                        {isEn ? 'No academic grades registered yet' : 'Belum ada data nilai terdaftar'}
                      </p>
                      <p className="text-xs font-medium text-studelle-emerald/40 mt-1">
                        {isEn ? 'Enter grades in Grade Report (KHS) to display the progression chart' : 'Input nilai pada menu KHS untuk menampilkan grafik perkembangan'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <ResponsiveContainer key={`gpa-chart-${JSON.stringify(chartData)}`} width="100%" height={280}>
                    <ComposedChart data={chartData} margin={{ top: 20, right: 20, bottom: 20, left: -10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#0055A515" vertical={false} />
                      <XAxis 
                        dataKey="name" 
                        tick={{ fill: '#0055A5', fontSize: 11, fontWeight: 700 }}
                        axisLine={{ stroke: '#0055A520' }}
                        tickLine={false}
                      />
                      <YAxis 
                        domain={[0, 4.0]} 
                        ticks={[0, 1.0, 2.0, 3.0, 4.0]}
                        tick={{ fill: '#0055A5', fontSize: 11, fontWeight: 700 }}
                        axisLine={{ stroke: '#0055A520' }}
                        tickLine={false}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#0055A5', 
                          borderRadius: '16px', 
                          border: 'none', 
                          color: '#fff',
                          boxShadow: '0 10px 25px rgba(0,0,0,0.2)'
                        }}
                        itemStyle={{ color: '#FFD100', fontWeight: 'bold' }}
                        labelStyle={{ color: '#fff', fontWeight: 'bold', marginBottom: '4px' }}
                        formatter={(val: any) => [typeof val === 'number' ? val.toFixed(2) : '0.00', '']}
                      />
                      <Legend 
                        wrapperStyle={{ paddingTop: '15px', fontSize: '11px', fontWeight: 'bold' }}
                      />
                      <Bar 
                        dataKey="IPS" 
                        name={isEn ? 'Semester GPA (IPS)' : 'IPS (Semester)'} 
                        fill="#0055A5" 
                        radius={[8, 8, 0, 0]} 
                        maxBarSize={40}
                      />
                      <Line 
                        dataKey="IPK" 
                        name={isEn ? 'Cumulative GPA (CGPA)' : 'IPK (Kumulatif)'} 
                        type="monotone" 
                        stroke="#FFD100" 
                        strokeWidth={3} 
                        dot={{ fill: '#FFD100', r: 6, stroke: '#0055A5', strokeWidth: 2 }} 
                        activeDot={{ r: 8 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Evaluasi Tuton Average Line Chart */}
            <div className="studelle-card p-8 min-h-[420px] flex flex-col">
              <div className="flex items-center justify-between gap-4 mb-8">
                <div className="flex items-center gap-4">
                  <div className="bg-studelle-accent/10 p-3 rounded-2xl text-studelle-accent">
                    <BarChart2 size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-serif font-bold text-studelle-emerald">
                      {language === 'en' ? 'Tuton Evaluation Progression' : 'Progress Evaluasi Tuton'}
                    </h3>
                    <p className="text-[11px] font-medium tracking-wide text-studelle-emerald/40">
                      {language === 'en' ? 'Average Final Tuton Score per Semester' : 'Rata-Rata Nilai Akhir Tuton per Semester'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex-1 w-full min-h-[280px]">
                {Object.keys(evaluationsMap).length === 0 && courses.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center space-y-4 opacity-50 py-12">
                    <div className="w-16 h-16 border-2 border-dashed border-studelle-emerald/20 rounded-3xl flex items-center justify-center text-studelle-emerald/30">
                      <Star size={32} />
                    </div>
                    <div className="text-center">
                      <p className="text-base font-serif font-medium text-studelle-emerald">
                        {language === 'en' ? 'No tuton evaluation records found' : 'Belum ada data evaluasi tuton'}
                      </p>
                      <p className="text-xs font-medium text-studelle-emerald/40 mt-1">
                        {language === 'en' ? 'Enter session scores in TUTON EVALUATION' : 'Input data pada menu EVALUASI TUTON'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <ResponsiveContainer key={`tuton-chart-${JSON.stringify(tutonChartData)}`} width="100%" height={280}>
                    <LineChart data={tutonChartData} margin={{ top: 20, right: 20, bottom: 20, left: -10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#0055A515" vertical={false} />
                      <XAxis 
                        dataKey="name" 
                        tick={{ fill: '#0055A5', fontSize: 11, fontWeight: 700 }}
                        axisLine={{ stroke: '#0055A520' }}
                        tickLine={false}
                      />
                      <YAxis 
                        domain={[0, 100]} 
                        ticks={[0, 25, 50, 75, 100]}
                        tick={{ fill: '#0055A5', fontSize: 11, fontWeight: 700 }}
                        axisLine={{ stroke: '#0055A520' }}
                        tickLine={false}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#064e3b', 
                          borderRadius: '16px', 
                          border: 'none', 
                          color: '#fff',
                          boxShadow: '0 10px 25px rgba(0,0,0,0.2)'
                        }}
                        itemStyle={{ color: '#FFD100', fontWeight: 'bold' }}
                        labelStyle={{ color: '#fff', fontWeight: 'bold', marginBottom: '4px' }}
                        formatter={(val: any) => [typeof val === 'number' ? val.toFixed(2) : '0.00', language === 'en' ? 'Tuton Mean Score' : 'Nilai Rata-Rata Tuton']}
                      />
                      <Legend 
                        wrapperStyle={{ paddingTop: '15px', fontSize: '11px', fontWeight: 'bold' }}
                      />
                      <Line 
                        dataKey="Tuton" 
                        name={language === 'en' ? 'Tuton Average (0-100)' : 'Rata-Rata Tuton (0-100)'} 
                        type="monotone" 
                        stroke="#0055A5" 
                        strokeWidth={3} 
                        dot={{ fill: '#FFD100', r: 6, stroke: '#0055A5', strokeWidth: 2 }} 
                        activeDot={{ r: 8 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Akumulasi Jumlah Grade Card */}
          <div className="studelle-card p-5 space-y-4 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-studelle-emerald/10">
              <div className="flex items-center gap-3">
                <div className="bg-studelle-gold/15 p-2 rounded-xl text-studelle-gold">
                  <Award size={20} />
                </div>
                <div>
                  <h3 className="text-base font-serif font-bold text-studelle-emerald leading-tight">
                    {isEn ? 'Grade Distribution' : 'Akumulasi Jumlah Grade'}
                  </h3>
                  <p className="text-[10px] font-medium tracking-wide text-studelle-emerald/50">
                    {isEn 
                      ? 'Distribution of registered course grades from A to E' 
                      : 'Distribusi perolehan nilai matakuliah dari Grade A hingga E'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <div className="bg-studelle-emerald/5 px-2.5 py-1.5 rounded-xl border border-studelle-emerald/10 flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-studelle-emerald/60">
                    {isEn ? 'Total Registered:' : 'Total Terdaftar:'}
                  </span>
                  <span className="text-xs font-serif font-bold text-studelle-emerald">
                    {grades.length} {isEn ? 'Courses' : 'Matkul'}
                  </span>
                </div>
                <div className="relative">
                  <select
                    value={pdfGradeOption}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPdfGradeOption(val);
                      if (val !== 'ALL') setSelectedGrade(val);
                    }}
                    className="h-8 pl-2.5 pr-7 text-[11px] font-bold bg-white text-slate-900 border border-studelle-emerald/20 rounded-xl appearance-none cursor-pointer focus:outline-none focus:border-studelle-emerald focus:ring-2 focus:ring-studelle-emerald/15 shadow-sm"
                    aria-label={isEn ? 'Select grade to download' : 'Pilih grade untuk diunduh'}
                    title={isEn ? 'Select grade filter for PDF export' : 'Pilih opsi grade untuk unduhan PDF'}
                  >
                    {ALL_GRADES.map(g => (
                      <option key={g} value={g} className="bg-white text-slate-900 font-medium">
                        {`Grade ${g} (${gradeCounts[g] || 0})`}
                      </option>
                    ))}
                    <option value="ALL" className="bg-white text-slate-900 font-bold">
                      {isEn ? `All Grades (${grades.length})` : `Semua Grade (${grades.length})`}
                    </option>
                  </select>
                  <ChevronDown
                    size={13}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-studelle-emerald pointer-events-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadGradeDistributionPDF(pdfGradeOption)}
                  disabled={
                    downloadingGradePdf ||
                    (pdfGradeOption === 'ALL'
                      ? grades.length === 0
                      : (gradeCounts[pdfGradeOption] || 0) === 0)
                  }
                  className="bg-[#002347] hover:bg-[#001933] text-white font-bold h-8 px-3.5 rounded-xl text-[11px] flex items-center gap-1.5 transition-all cursor-pointer shadow-md disabled:opacity-40"
                  title={
                    pdfGradeOption === 'ALL'
                      ? isEn
                        ? 'Download Complete Grade Distribution PDF (A–E)'
                        : 'Unduh PDF Semua Grade (A–E)'
                      : isEn
                      ? `Download Grade ${pdfGradeOption} PDF`
                      : `Unduh PDF Khusus Grade ${pdfGradeOption}`
                  }
                >
                  {downloadingGradePdf ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Printer size={13} />
                  )}
                  <span>{isEn ? 'Download PDF' : 'Unduh PDF'}</span>
                </button>
              </div>
            </div>

            {/* Grade Buttons Selection */}
            <div className="space-y-1.5">
              <p className="text-[9px] font-bold tracking-wider text-studelle-emerald/50 uppercase">
                {isEn ? 'Select Grade:' : 'Pilih Grade Nilai:'}
              </p>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                {ALL_GRADES.map(g => {
                  const count = gradeCounts[g] || 0;
                  const isSelected = selectedGrade === g;
                  return (
                    <button
                      key={g}
                      onClick={() => {
                        setSelectedGrade(g);
                        setPdfGradeOption(g);
                      }}
                      className={cn(
                        "flex flex-col items-center justify-center p-1.5 rounded-xl transition-all duration-200 border text-center relative cursor-pointer",
                        isSelected
                          ? "bg-studelle-emerald text-white border-studelle-emerald shadow-sm scale-[1.02]"
                          : "bg-studelle-emerald/5 hover:bg-studelle-emerald/10 text-studelle-emerald border-studelle-emerald/10"
                      )}
                    >
                      <span className={cn("text-sm font-serif font-bold", isSelected ? "text-studelle-gold" : "text-studelle-emerald")}>
                        {g}
                      </span>
                      <span className={cn(
                        "text-[9px] font-bold px-1.5 py-0.2 rounded-full mt-0.5 min-w-[16px]",
                        isSelected
                          ? "bg-white/20 text-white"
                          : count > 0 
                            ? "bg-studelle-gold/20 text-amber-800" 
                            : "bg-studelle-emerald/10 text-studelle-emerald/40"
                      )}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filtered Courses List for Selected Grade */}
            <div className="pt-1">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                <h4 className="text-xs font-bold text-studelle-emerald flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-studelle-gold"></span>
                  {language === 'en' ? 'Course List for Grade' : 'Daftar Matakuliah Grade'} <span className="text-xs font-serif font-bold text-studelle-gold bg-studelle-emerald px-2 py-0.5 rounded-md ml-1">{selectedGrade}</span>
                </h4>
                <span className="text-[10px] font-medium text-studelle-emerald/60 bg-studelle-emerald/5 px-2 py-0.5 rounded-md border border-studelle-emerald/10">
                  {isEn ? 'Sorted by Semester (Asc) & Course Code (A–Z)' : 'Urutan: Semester (Asc) & Kode MK (Alfabetis)'}
                </span>
              </div>

              {filteredCoursesForGrade.length === 0 ? (
                <div className="py-6 p-3 text-center border-2 border-dashed border-studelle-emerald/10 rounded-xl bg-studelle-emerald/[0.02] space-y-1">
                  <BookOpen size={24} className="mx-auto text-studelle-emerald/20" />
                  <p className="text-xs font-serif font-medium text-studelle-emerald opacity-60">
                    {isEn 
                      ? `No courses have achieved Grade ${selectedGrade} yet` 
                      : `Belum ada matakuliah yang mendapatkan Grade ${selectedGrade}`}
                  </p>
                  <p className="text-[10px] text-studelle-emerald/40">
                    {isEn 
                      ? 'Enter course grades in Grade Report (KHS) to view them here' 
                      : 'Input nilai matakuliah pada menu KHS untuk melihat akumulasi di sini'}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
                  {filteredCoursesForGrade.map((item, idx) => {
                    const translatedName = translateCourseName(item.courseName || '', language);
                    const itemSem = getGradeSemester(item);
                    const itemSks = getGradeSks(item);
                    const itemPoint = getGradeTotalPoint(item);

                    return (
                      <div 
                        key={item.id || idx} 
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 px-3 bg-studelle-emerald/5 hover:bg-studelle-emerald/10 rounded-xl border border-studelle-emerald/10 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-studelle-emerald text-studelle-gold font-mono font-bold text-[10px] flex items-center justify-center shrink-0">
                            {item.courseCode ? item.courseCode.substring(0, 4) : 'MK'}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-mono font-bold text-studelle-gold bg-studelle-emerald/80 px-1.5 py-0.2 rounded">
                                {item.courseCode || 'KODE MK'}
                              </span>
                              <span className="text-[10px] font-bold text-studelle-emerald/50 truncate">
                                {isEn ? `Sem ${itemSem}` : `Smt ${itemSem}`} • {itemSks} {isEn ? 'Credits' : 'SKS'}
                              </span>
                            </div>
                            <h5 className="text-xs font-bold text-studelle-emerald mt-0.5 truncate max-w-[240px] sm:max-w-md">
                              {translatedName || item.courseName || (isEn ? 'Course Title' : 'Nama Matakuliah')}
                            </h5>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 self-end sm:self-auto shrink-0">
                          <div className="text-right">
                            <span className="text-[8px] font-bold tracking-wider text-studelle-emerald/40 uppercase block">
                              {isEn ? 'Quality Pts' : 'Mutu'}
                            </span>
                            <span className="text-xs font-mono font-bold text-studelle-emerald">{itemPoint}</span>
                          </div>
                          <div className="bg-studelle-gold text-studelle-emerald font-serif font-bold text-sm px-2.5 py-0.5 rounded-lg shadow-sm border border-studelle-gold/20 min-w-[32px] text-center">
                            {item.letterGrade}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-8">
          {/* Capaian Akademik Card with 2 Animated Donut Gauges */}
          <div className="studelle-card p-8 flex flex-col items-center justify-between text-center min-h-[500px]">
             <div className="space-y-2">
                <p className="text-xs font-bold tracking-[0.2em] text-studelle-emerald/40 uppercase">
                  {language === 'en' ? 'Academic Achievement & Progress' : 'Capaian & Progress Nilai'}
                </p>
                <div className="w-16 h-1.5 bg-studelle-gold/20 mx-auto rounded-full" />
             </div>

             {/* Two Donut Gauge Rings side by side */}
             <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 my-4 w-full">
                {/* Donut 1: IPK Kumulatif */}
                <div className="flex flex-col items-center">
                  <div className="relative w-40 h-40 flex items-center justify-center">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 160 160">
                      <defs>
                        <linearGradient id="ipkBlueGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#0055A5" />
                          <stop offset="100%" stopColor="#0284c7" />
                        </linearGradient>
                      </defs>
                      <circle cx="80" cy="80" r="66" stroke="#0055A515" strokeWidth="12" fill="transparent" />
                      <motion.circle
                        key={`donut-ipk-${gpa}-${totalSksGraded}`}
                        cx="80"
                        cy="80"
                        r="66"
                        stroke="url(#ipkBlueGradient)"
                        strokeWidth="12"
                        strokeDasharray={414.69}
                        initial={{ strokeDashoffset: 414.69 }}
                        animate={{ strokeDashoffset: 414.69 * (1 - Math.min(gpaNum / 4.0, 1)) }}
                        transition={{ duration: 1.2, ease: "easeOut" }}
                        strokeLinecap="round"
                        fill="transparent"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                       <p className="text-[8px] font-bold tracking-widest uppercase text-studelle-emerald/40 mb-0.5">
                         {isEn ? 'CGPA' : 'IPK'}
                       </p>
                       <span className="text-3xl font-serif font-bold text-studelle-emerald tracking-tighter">
                         {gpa}
                       </span>
                       <span className="text-[8px] font-bold text-[#0055A5] bg-[#0055A5]/10 px-2 py-0.5 rounded-full mt-0.5">
                         / 4.00
                       </span>
                    </div>
                  </div>
                  <p className="text-[10px] font-bold tracking-wider text-studelle-emerald/60 mt-2 uppercase">
                    {isEn ? 'Cumulative GPA' : 'IPK Kumulatif'}
                  </p>
                </div>

                {/* Donut 2: IPS Semester */}
                <div className="flex flex-col items-center">
                  <div className="relative w-40 h-40 flex items-center justify-center">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 160 160">
                      <defs>
                        <linearGradient id="ipsGoldGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#0284c7" />
                          <stop offset="100%" stopColor="#FFD100" />
                        </linearGradient>
                      </defs>
                      <circle cx="80" cy="80" r="66" stroke="#FFD10020" strokeWidth="12" fill="transparent" />
                      <motion.circle
                        key={`donut-ips-${currentDonutIps}-${currentDonutSem}-${currentDonutSemSks}`}
                        cx="80"
                        cy="80"
                        r="66"
                        stroke="url(#ipsGoldGradient)"
                        strokeWidth="12"
                        strokeDasharray={414.69}
                        initial={{ strokeDashoffset: 414.69 }}
                        animate={{ strokeDashoffset: 414.69 * (1 - Math.min(currentDonutIpsNum / 4.0, 1)) }}
                        transition={{ duration: 1.2, ease: "easeOut" }}
                        strokeLinecap="round"
                        fill="transparent"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                       <p className="text-[8px] font-bold tracking-widest uppercase text-studelle-emerald/40 mb-0.5">
                         {isEn ? `Sem ${currentDonutSem} GPA` : `IPS Smt ${currentDonutSem}`}
                       </p>
                       <span className="text-3xl font-serif font-bold text-studelle-emerald tracking-tighter">
                         {currentDonutIps}
                       </span>
                       <span className="text-[8px] font-bold text-amber-700 bg-amber-500/10 px-2 py-0.5 rounded-full mt-0.5">
                         / 4.00
                       </span>
                    </div>
                  </div>

                  {/* Interactive semester switcher for IPS */}
                  <div className="mt-2 flex items-center gap-1.5">
                    <span className="text-[10px] font-bold tracking-wider text-studelle-emerald/60 uppercase">
                      {isEn ? 'Semester:' : 'Smt:'}
                    </span>
                    <select
                      value={currentDonutSem}
                      onChange={(e) => setSelectedDonutSem(Number(e.target.value))}
                      className="text-[10px] font-bold bg-[#0055A5]/10 text-[#0055A5] px-2 py-0.5 rounded-md border border-[#0055A5]/20 outline-none cursor-pointer hover:bg-[#0055A5]/20 transition-colors"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                        <option key={s} value={s}>
                          {`Semester ${s}`} {s === defaultLatestSem ? (isEn ? '(Active)' : '(Aktif)') : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
             </div>

             {/* Stat Section: SKS Diambil, SKS Lulus, Sisa SKS Belum Ditempuh, Penyelesaian */}
             <div className="w-full space-y-3 bg-[#0055A5]/[0.03] rounded-3xl p-5 border border-[#0055A5]/10">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center divide-x divide-studelle-emerald/10">
                   <div className="space-y-1">
                      <p className="text-[8px] font-bold tracking-wider text-studelle-emerald/40 uppercase">
                        {language === 'en' ? 'Credits Enrolled' : 'SKS Diambil'}
                      </p>
                      <p className="text-2xl font-serif font-bold text-[#0055A5]">{totalSksTaken}</p>
                   </div>
                   <div className="space-y-1 pl-1">
                      <p className="text-[8px] font-bold tracking-wider text-studelle-emerald/40 uppercase">
                        {language === 'en' ? 'Credits Passed' : 'SKS Lulus'}
                      </p>
                      <p className="text-2xl font-serif font-bold text-studelle-emerald">{totalSksGraded}</p>
                   </div>
                   <div className="space-y-1 pl-1">
                      <p className="text-[8px] font-bold tracking-wider text-studelle-emerald/40 uppercase">
                        {language === 'en' ? 'Remaining' : 'Sisa SKS'}
                      </p>
                      <p className="text-2xl font-serif font-bold text-[#0055A5]">{sisaSks}</p>
                   </div>
                   <div className="space-y-1 pl-1">
                      <p className="text-[8px] font-bold tracking-wider text-studelle-emerald/40 uppercase">
                        {language === 'en' ? 'Completion' : 'Penyelesaian'}
                      </p>
                      <p className="text-2xl font-serif font-bold text-studelle-emerald">{completionRate}%</p>
                   </div>
                </div>

                {/* Progress bar for SKS completion */}
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[8px] font-bold text-studelle-emerald/50">
                    <span>{language === 'en' ? 'Target Total: 144 Credits' : 'Target Total: 144 SKS'}</span>
                    <span>{totalSksGraded} / 144 {language === 'en' ? 'Credits' : 'SKS'}</span>
                  </div>
                  <div className="w-full h-2 bg-black/5 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${completionRate}%` }}
                      transition={{ duration: 1.2, ease: "easeOut" }}
                      className="h-full bg-gradient-to-r from-[#0055A5] to-[#0284c7] rounded-full"
                    />
                  </div>
                </div>
             </div>
          </div>

          {/* Status Card */}
          <div className="studelle-card bg-[#0055A5] text-white p-10 relative group overflow-hidden border-none shadow-xl">
             <div className="absolute top-0 right-0 p-6 opacity-20 transform group-hover:rotate-12 transition-transform duration-700">
                <Star size={56} />
             </div>
             
             <div className="space-y-8 relative z-10">
                <div>
                   <h3 className="text-2xl font-serif font-bold leading-none">
                     {isEn ? 'Student Status' : 'Status Mahasiswa'}
                   </h3>
                   <p className="text-[10px] font-bold tracking-widest text-white/40 mt-3 uppercase">
                     {isEn ? 'MyUT Enrolment Status' : 'Status Akademik MyUT'}
                   </p>
                </div>

                <div className="flex items-center gap-4">
                   <div className="w-4 h-4 bg-emerald-400 rounded-full animate-pulse shadow-[0_0_15px_rgba(52,211,153,0.8)]" />
                   <h4 className="text-5xl font-serif font-bold tracking-tight text-white">
                     {translateStatus(profile?.status || 'Aktif', language)}
                   </h4>
                </div>
             </div>

             <div className="absolute bottom-6 right-6 w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center backdrop-blur-sm shadow-xl">
                <CircleCheck size={24} />
             </div>
          </div>
          
          <div className="p-8 bg-white/5 rounded-[2.5rem] border border-white/5 backdrop-blur-sm">
             <p className="text-sm font-serif font-medium text-white/60 leading-relaxed italic">
               {isEn 
                 ? '"Every credit earned is a steady step towards academic excellence at Cyber University of Indonesia."'
                 : '"Setiap SKS yang diraih adalah langkah menuju kesuksesan akademik Anda di Universitas Terbuka."'}
             </p>
          </div>
        </div>
      </div>

      <footer className="pt-12 border-t border-white/5 text-center">
        <p className="text-[11px] font-medium tracking-[0.1em] text-white/20">
          MyUT — {isEn ? 'Academic Information System (SIA)' : 'Sistem Informasi Akademik (SIA)'} © 2026
        </p>
      </footer>
    </div>
  );
};

const Badge = ({ label, value }: { label: string, value: string }) => (
  <div className="bg-studelle-emerald/5 px-4 py-2 rounded-xl border border-studelle-emerald/5 text-center">
    <p className="text-[9px] font-bold tracking-widest text-studelle-emerald opacity-30 uppercase">{label}</p>
    <p className="text-[10px] font-bold text-studelle-emerald mt-1">{value}</p>
  </div>
);

export default Dashboard;


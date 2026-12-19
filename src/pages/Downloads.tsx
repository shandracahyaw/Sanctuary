import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/src/components/ui/PageHeader';
import { Download, BookOpen, FileSpreadsheet, FileText, ClipboardCheck, Info, Loader2, Layers, ChevronDown, CalendarCheck } from 'lucide-react';
import { cn, resolveProfilePhotoUrl } from '@/src/lib/utils';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLanguage } from '@/src/contexts/LanguageContext';
import { IndonesiaFlagIcon, BritishFlagIcon } from '@/src/components/ui/LanguageToggle';
import { getCourses, getGrades, getEvaluationsOnce, subscribeSubjectMaps, getUasSchedules } from '@/src/services/firestoreService';
import { BIDANG_ILMU_LIST } from '@/src/pages/SubjectMap';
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
  formatUTSemesterDisplay,
  formatUTKhsDate,
  formatUTSignatureDate,
  prepareUTPdfAssets,
  runUTAutoTable,
  styleUTSummaryRowCell,
} from '@/src/lib/utPdfTemplate';

const Downloads = () => {
  const { profile, user, userId } = useAuth();
  const { language, translateCourseName, translateBidangIlmu, translateStatus, translatePredikat, t } = useLanguage();
  const [downloading, setDownloading] = useState<string | null>(null);
  const [selectedBidang, setSelectedBidang] = useState<string>('ALL');
  const [userSubjectMaps, setUserSubjectMaps] = useState<any[]>([]);

  // Track chosen download language per document card: 'id' or 'en'
  const [itemDocLang, setItemDocLang] = useState<Record<string, 'id' | 'en'>>({
    'ARSIP_01': language,
    'ARSIP_02': language,
    'ARSIP_03': language,
    'ARSIP_04': language,
    'ARSIP_05': language,
    'ARSIP_06': language,
  });

  // Sync default document language when global language changes
  useEffect(() => {
    setItemDocLang(prev => ({
      'ARSIP_01': prev['ARSIP_01'] || language,
      'ARSIP_02': prev['ARSIP_02'] || language,
      'ARSIP_03': prev['ARSIP_03'] || language,
      'ARSIP_04': prev['ARSIP_04'] || language,
      'ARSIP_05': prev['ARSIP_05'] || language,
      'ARSIP_06': prev['ARSIP_06'] || language,
    }));
  }, [language]);

  useEffect(() => {
    if (!userId) return;
    const unsubscribe = subscribeSubjectMaps(userId, (maps) => {
      setUserSubjectMaps(maps || []);
    });
    return () => unsubscribe();
  }, [userId]);

  const [selectedSemesters, setSelectedSemesters] = useState<{ [key: string]: number }>({
    'ARSIP_01': 1,
    'ARSIP_02': 1,
    'ARSIP_03': 4,
    'ARSIP_04': 1
  });

  const handleDownload = async (type: string, title: string, docLangOverride?: 'id' | 'en') => {
    if (!userId) return;
    setDownloading(type);

    const targetLang = docLangOverride || itemDocLang[type] || language;
    const isEn = targetLang === 'en';

    try {
      const doc = new jsPDF();
      const sem = selectedSemesters[type] || 1;
      const studentDisplayName = profile?.displayName || user?.displayName || '-';
      const { logoDataUrl, photoDataUrl } = await prepareUTPdfAssets(
        resolveProfilePhotoUrl(profile, user),
        studentDisplayName
      );

      const buildIdentityPairs = (rightThird: { label: string; value: string }) => ({
        leftRows: [
          { label: isEn ? 'Student ID' : 'NIM', value: profile?.nim || '-' },
          { label: isEn ? 'Name' : 'Nama', value: studentDisplayName },
          {
            label: isEn ? 'Study Prog.' : 'Program Studi',
            value: formatStudyProgramDisplay(profile?.programStudy, isEn),
          },
        ],
        rightRows: [
          {
            label: isEn ? 'Faculty' : 'Fakultas',
            value: formatFacultyDisplay(profile?.faculty, isEn),
          },
          { label: isEn ? 'Regional Ctr.' : 'UT Daerah', value: 'UT Makassar' },
          rightThird,
        ],
      });

      const renderDocBannerAndCard = (
        docTitle: string,
        subtitle: string,
        rightThird: { label: string; value: string }
      ) => {
        drawUTHeader(doc, {
          universityTitle: isEn ? 'CYBER UNIVERSITY OF INDONESIA' : 'UNIVERSITAS TERBUKA',
          docTitle,
          subtitle,
          programSubtitle: isEn
            ? 'Non-Face-to-Face Semester Package Programme (SIPAS NON-TTM)'
            : 'Program Sistem Paket Semester Non Tatap Muka (SIPAS NON-TTM)',
          logoDataUrl,
        });
        const { leftRows, rightRows } = buildIdentityPairs(rightThird);
        return drawUTIdentityCard(doc, leftRows, rightRows, 44, photoDataUrl);
      };

      const renderSignature = (startY: number) => {
        drawUTSignature(doc, {
          city: 'Makassar',
          dateStr: formatUTSignatureDate(isEn),
          roleLabel: isEn ? 'Student,' : 'Mahasiswa,',
          name: studentDisplayName,
          nim: profile?.nim || '-',
          startY,
        });
      };

      if (type === 'ARSIP_01') {
        // 1. Kurikulum
        const cardEndY = renderDocBannerAndCard(
          isEn ? 'STUDY PLAN CARD (KRS)' : 'KARTU RENCANA STUDI (KRS)',
          isEn
            ? `Registered Courses — Semester ${sem}`
            : `Daftar Mata Kuliah Terdaftar — Semester ${sem}`,
          { label: 'Semester', value: formatUTSemesterDisplay(sem) }
        );

        const courses = (await getCourses(userId)) as any[];
        const semCourses = (courses || [])
          .filter((c) => c.semester === sem)
          .sort((a, b) => (a.code || '').localeCompare(b.code || ''));

        const totalSks = semCourses.reduce((sum, c) => sum + (Number(c.sks) || 0), 0);

        const bodyRows: any[] = semCourses.map((c, idx) => [
          String(idx + 1),
          isEn ? `Sem ${c.semester || sem}` : `Smt ${c.semester || sem}`,
          (c.code || '-').toUpperCase(),
          translateCourseName(c.name || '-', targetLang),
          String(c.sks || 0),
          isEn ? (c.type === 'Pilihan' ? 'Elective' : 'Compulsory') : c.type || 'Wajib',
          c.lecturer || (isEn ? 'UT Faculty Tutor' : 'Dosen Pengampu UT'),
        ]);

        const summaryRowIdx = bodyRows.length;
        bodyRows.push([
          '',
          '',
          '',
          isEn
            ? `Total Study Load — Semester ${sem} (${semCourses.length} Courses)`
            : `Total Beban Studi Semester ${sem} (${semCourses.length} Matkul)`,
          String(totalSks),
          '',
          '',
        ]);

        runUTAutoTable(doc, {
          startY: cardEndY + 6,
          head: isEn
            ? [['No', 'Sem', 'Code', 'Course Title', 'Credits', 'Type', 'Lecturer / Tutor']]
            : [['No', 'Smt', 'Kode MK', 'Nama Mata Kuliah', 'SKS', 'Jenis', 'Dosen Pengampu']],
          body: bodyRows,
          columnStyles: {
            0: { halign: 'center', cellWidth: 10 },
            1: { halign: 'center', cellWidth: 14 },
            2: { halign: 'center', cellWidth: 24 },
            3: { halign: 'left', cellWidth: 62 },
            4: { halign: 'center', cellWidth: 16 },
            5: { halign: 'center', cellWidth: 18 },
            6: { halign: 'left', cellWidth: 38 },
          },
          didParseCell: (data) => {
            styleUTSummaryRowCell(data, summaryRowIdx);
            if (data.section === 'body' && data.row.index === summaryRowIdx && data.column.index === 3) {
              data.cell.styles.halign = 'left';
            }
          },
        });

        const tableEndY = (doc as any).lastAutoTable?.finalY || cardEndY + 40;
        renderSignature(tableEndY + 14);
      } else if (type === 'ARSIP_02') {
        // 2. Evaluasi Tuton
        const courses = ((await getCourses(userId)) as any[]) || [];
        const semCourses = (courses || [])
          .filter((c) => c.semester === sem)
          .sort((a, b) => (a.code || '').localeCompare(b.code || ''));

        if (semCourses.length === 0) {
          const cardEndY = renderDocBannerAndCard(
            isEn ? 'ONLINE TUTORIAL EVALUATION REPORT' : 'LAPORAN EVALUASI TUTON & TMK',
            isEn ? `Semester ${sem} Evaluation Summary` : `Rekapitulasi Evaluasi Semester ${sem}`,
            { label: 'Semester', value: formatUTSemesterDisplay(sem) }
          );
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(11);
          doc.setTextColor(...UT_COLORS.slateMuted);
          doc.text(
            isEn
              ? 'NO COURSE DATA FOUND FOR THIS SEMESTER'
              : 'TIDAK ADA DATA MATA KULIAH UNTUK SEMESTER INI',
            105,
            cardEndY + 24,
            { align: 'center' }
          );
        } else {
          for (let i = 0; i < semCourses.length; i++) {
            const course = semCourses[i];
            if (i > 0) doc.addPage();

            const courseTitleTranslated = translateCourseName(course.name, targetLang);
            const isBPro = course.category === 'BPro';

            const cardEndY = renderDocBannerAndCard(
              isEn ? 'ONLINE TUTORIAL EVALUATION REPORT' : 'LAPORAN EVALUASI TUTON & TMK',
              isEn
                ? `Semester ${sem} — ${courseTitleTranslated} (${course.code})`
                : `Semester ${sem} — ${courseTitleTranslated} (${course.code})`,
              {
                label: isEn ? 'Course' : 'Mata Kuliah',
                value: `${(course.code || '-').toUpperCase()} (${isBPro ? 'BPro' : 'Non-BPro'})`,
              }
            );

            const evaluations = (await getEvaluationsOnce(userId, course.id)) || [];
            const sessions = [1, 2, 3, 4, 5, 6, 7, 8];

            const getScoreFromList = (list: any[], sess: number, tType: string) => {
              const item = list.find((e) => e.session === sess && e.type === tType);
              return item ? item.score : 0;
            };

            const isTutonAvail = (s: number, sm: number, bpro: boolean, courseName: string) => {
              if (bpro) return false;
              const norm = (courseName || '').toLowerCase().trim();
              const isManajemenGeneral = norm.includes('manajemen') && !norm.includes('sistem informasi');
              if (norm.includes('kalkulus diferensial') || norm.includes('pengantar bisnis') || isManajemenGeneral) {
                return [1, 2, 3, 4, 5, 6, 7, 8].includes(s);
              }
              const isRevisi = norm.includes('revisi') || norm.includes('diulang') || norm.includes('(r)');
              const isRetake =
                (norm.includes('aljabar linear') || norm.includes('analisis dan perancangan')) &&
                (sm >= 4 || isRevisi);
              const isPancasila = norm.includes('pancasila');
              const isSIManajemen = norm.includes('sistem informasi') && norm.includes('manajemen');
              if (sm >= 4 || isRevisi || isRetake || isPancasila || isSIManajemen) {
                return [1, 2, 4, 6, 8].includes(s);
              }
              return [1, 2, 3, 4, 5, 6, 7, 8].includes(s);
            };

            const isKehAvail = (s: number, bpro: boolean) => !bpro && [1, 2, 3, 4, 5, 6, 7, 8].includes(s);
            const isTMKAvail = (s: number) => [3, 5, 7].includes(s);

            const calculateSessionAccumulation = (sessionNum: number) => {
              if (isBPro) {
                if (![3, 5, 7].includes(sessionNum)) return 0;
                const tmk = getScoreFromList(evaluations, sessionNum, 'TMK');
                return tmk / 3;
              } else {
                const keh = getScoreFromList(evaluations, sessionNum, 'Kehadiran');
                const tut = getScoreFromList(evaluations, sessionNum, 'Tuton');
                const tmk = getScoreFromList(evaluations, sessionNum, 'TMK');

                const isKeh = isKehAvail(sessionNum, isBPro);
                const isTut = isTutonAvail(sessionNum, sem, isBPro, course.name);
                const isTmk = isTMKAvail(sessionNum);

                const activeKehSessions = [1, 2, 3, 4, 5, 6, 7, 8].filter((s) => isKehAvail(s, isBPro));
                const activeTutSessions = [1, 2, 3, 4, 5, 6, 7, 8].filter((s) =>
                  isTutonAvail(s, sem, isBPro, course.name)
                );

                const numKeh = activeKehSessions.length || 8;
                const numTut = activeTutSessions.length || 8;
                const numTmk = 3;

                let contrib = 0;
                if (isKeh) contrib += (keh * 0.2) / numKeh;
                if (isTut) contrib += (tut * 0.3) / numTut;
                if (isTmk) contrib += (tmk * 0.5) / numTmk;

                return contrib;
              }
            };

            const calculateGrandTotal = () => {
              if (isBPro) {
                const tmkSessions = [3, 5, 7];
                const tmkSum = tmkSessions.reduce((sum, s) => sum + getScoreFromList(evaluations, s, 'TMK'), 0);
                return tmkSum / 3;
              } else {
                const kehSessions = [1, 2, 3, 4, 5, 6, 7, 8].filter((s) => isKehAvail(s, isBPro));
                const tutSessions = [1, 2, 3, 4, 5, 6, 7, 8].filter((s) =>
                  isTutonAvail(s, sem, isBPro, course.name)
                );
                const tmkSessions = [3, 5, 7];

                const kehSum = kehSessions.reduce((sum, s) => sum + getScoreFromList(evaluations, s, 'Kehadiran'), 0);
                const tutSum = tutSessions.reduce((sum, s) => sum + getScoreFromList(evaluations, s, 'Tuton'), 0);
                const tmkSum = tmkSessions.reduce((sum, s) => sum + getScoreFromList(evaluations, s, 'TMK'), 0);

                const kehAvg = kehSessions.length > 0 ? kehSum / kehSessions.length : 0;
                const tutAvg = tutSessions.length > 0 ? tutSum / tutSessions.length : 0;
                const tmkAvg = tmkSessions.length > 0 ? tmkSum / tmkSessions.length : 0;

                return kehAvg * 0.2 + tutAvg * 0.3 + tmkAvg * 0.5;
              }
            };

            const grandTotalValue = calculateGrandTotal();
            const headingY = cardEndY + 7;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9.5);
            doc.setTextColor(...UT_COLORS.navy);
            doc.text(
              isEn
                ? `Course: ${courseTitleTranslated} (${course.code}) — Semester ${sem}`
                : `Mata Kuliah: ${courseTitleTranslated} (${course.code}) — Semester ${sem}`,
              14,
              headingY
            );

            const bodyRows: any[] = sessions.map((num) => {
              const kehAvail = isKehAvail(num, isBPro);
              const tutAvail = isTutonAvail(num, sem, isBPro, course.name);
              const tmkAvail = isTMKAvail(num);
              const sessAccum = calculateSessionAccumulation(num);

              return [
                isEn ? `Session ${num}` : `Pertemuan ${num}`,
                kehAvail ? (getScoreFromList(evaluations, num, 'Kehadiran') || 0).toFixed(1) : '',
                tutAvail ? (getScoreFromList(evaluations, num, 'Tuton') || 0).toFixed(1) : '',
                tmkAvail ? (getScoreFromList(evaluations, num, 'TMK') || 0).toFixed(1) : '',
                sessAccum > 0 ? sessAccum.toFixed(1) : '',
              ];
            });

            const summaryRowIdx = bodyRows.length;
            bodyRows.push([
              {
                content: isEn
                  ? 'Final Accumulated Course Score'
                  : 'Akumulasi Nilai Akhir Mata Kuliah',
                colSpan: 4,
                styles: { halign: 'left' },
              },
              grandTotalValue.toFixed(1),
            ]);

            runUTAutoTable(doc, {
              startY: headingY + 3.5,
              head: isEn
                ? [['Session', 'Attendance (20%)', 'Tuton (30%)', isBPro ? 'TMK (100%)' : 'TMK (50%)', 'Weighted Score']]
                : [['Pertemuan', 'Kehadiran (20%)', 'Tuton (30%)', isBPro ? 'TMK (100%)' : 'TMK (50%)', 'Nilai Sesi']],
              body: bodyRows,
              columnStyles: {
                0: { halign: 'left', cellWidth: 42 },
                1: { halign: 'center', cellWidth: 35 },
                2: { halign: 'center', cellWidth: 35 },
                3: { halign: 'center', cellWidth: 35 },
                4: { halign: 'center', cellWidth: 35, fontStyle: 'bold' },
              },
              didParseCell: (data: any) => {
                if (data.section === 'body' && data.row.index < sessions.length) {
                  const colIndex = data.column.index;
                  const sessionNum = data.row.index + 1;

                  const kehAvail = isKehAvail(sessionNum, isBPro);
                  const tutAvail = isTutonAvail(sessionNum, sem, isBPro, course.name);
                  const tmkAvail = isTMKAvail(sessionNum);

                  let isNA = false;
                  if (colIndex === 1 && !kehAvail) isNA = true;
                  if (colIndex === 2 && !tutAvail) isNA = true;
                  if (colIndex === 3 && !tmkAvail) isNA = true;
                  if (colIndex === 4 && (isBPro ? !tmkAvail : false)) isNA = true;

                  if (isNA) {
                    data.cell.styles.fillColor = UT_COLORS.yellowNA;
                    data.cell.text = [''];
                  }
                }
                styleUTSummaryRowCell(data, summaryRowIdx);
              },
            });

            const tableEndY = (doc as any).lastAutoTable?.finalY || headingY + 75;
            renderSignature(tableEndY + 14);
          }
        }
      } else if (type === 'ARSIP_03') {
        // 3. Jadwal & Hasil UAS
        const cardEndY = renderDocBannerAndCard(
          isEn
            ? 'FINAL EXAMINATION TIMETABLE & RESULTS (UAS)'
            : 'JADWAL & HASIL UJIAN AKHIR SEMESTER (UAS)',
          isEn
            ? `Exam Schedule & Results — Semester ${sem}`
            : `Rekapitulasi Jadwal & Capaian Hasil Ujian Semester ${sem}`,
          { label: 'Semester', value: formatUTSemesterDisplay(sem) }
        );

        const allUas = ((await getUasSchedules(userId)) as any[]) || [];
        const semUas = allUas
          .filter((u) => Number(u.semester) === sem)
          .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

        let sumQuestions = 0;
        let sumPct = 0;

        const bodyRows: any[] = semUas.map((u, i) => {
          const tot = u.totalQuestions || 40;
          const corr = u.correctCount || 0;
          const pct = tot > 0 ? Math.round((corr / tot) * 100) : 0;
          sumQuestions += tot;
          sumPct += pct;
          return [
            String(i + 1),
            u.date || '-',
            isEn ? (u.session || '-').replace('Sesi', 'Ses.') : u.session || '-',
            u.time || '-',
            u.location || '-',
            (u.courseCode || '-').toUpperCase(),
            translateCourseName(u.courseName || '-', targetLang),
            String(tot),
            `${corr}/${tot} (${pct}%)`,
          ];
        });

        const avgPct = semUas.length > 0 ? Math.round(sumPct / semUas.length) : 0;
        const summaryRowIdx = bodyRows.length;
        bodyRows.push([
          {
            content: isEn ? `Total Examined Courses: ${semUas.length}` : `Total Mata Kuliah Ujian: ${semUas.length}`,
            colSpan: 7,
            styles: { halign: 'left' },
          },
          String(sumQuestions),
          `${isEn ? 'Avg' : 'Rata'}: ${avgPct}%`,
        ]);

        runUTAutoTable(doc, {
          startY: cardEndY + 6,
          head: isEn
            ? [['No', 'Date', 'Ses.', 'Time', 'Venue', 'Code', 'Course Title', 'Qs', 'Result']]
            : [['No', 'Tanggal', 'Sesi', 'Waktu', 'Lokasi', 'Kode MK', 'Nama Mata Kuliah', 'Soal', 'Hasil']],
          body: bodyRows,
          headStyles: { fontSize: 7.8 },
          bodyStyles: { fontSize: 7.5, cellPadding: { top: 2.3, bottom: 2.3, left: 1.6, right: 1.6 } },
          columnStyles: {
            0: { halign: 'center', cellWidth: 8 },
            1: { halign: 'center', cellWidth: 20 },
            2: { halign: 'center', cellWidth: 14 },
            3: { halign: 'center', cellWidth: 24 },
            4: { halign: 'left', cellWidth: 22 },
            5: { halign: 'center', cellWidth: 19 },
            6: { halign: 'left', cellWidth: 43 },
            7: { halign: 'center', cellWidth: 10 },
            8: { halign: 'center', cellWidth: 22 },
          },
          didParseCell: (data) => {
            styleUTSummaryRowCell(data, summaryRowIdx);
          },
        });

        const tableEndY = (doc as any).lastAutoTable?.finalY || cardEndY + 40;
        renderSignature(tableEndY + 14);
      } else if (type === 'ARSIP_04') {
        // 4. Kartu Hasil Studi (KHS)
        const cardEndY = renderDocBannerAndCard(
          isEn ? 'SEMESTER GRADE REPORT (KHS)' : 'KARTU HASIL STUDI (KHS)',
          isEn ? `Semester ${sem} Academic Performance Summary` : `Rekapitulasi Hasil Studi Semester ${sem}`,
          { label: 'Semester', value: formatUTSemesterDisplay(sem) }
        );

        const courses = ((await getCourses(userId)) as any[]) || [];
        const allGrades = ((await getGrades(userId)) as any[]) || [];

        const semCourses = (courses || [])
          .filter((c) => c.semester === sem)
          .sort((a, b) => (a.code || '').localeCompare(b.code || ''));

        const semGradesForPDF = semCourses.map((course) => {
          const grade = allGrades.find((g) => g.courseId === course.id);
          return {
            code: course.code,
            name: course.name,
            sks: course.sks,
            letterGrade: grade?.letterGrade || '-',
            point: grade?.point || 0,
            totalPoint: grade?.totalPoint || 0,
          };
        });

        const totalSksSem = semGradesForPDF.reduce((acc, g) => acc + (g.sks || 0), 0);
        const totalMutuSem = semGradesForPDF.reduce((acc, g) => acc + (g.totalPoint || 0), 0);
        const totalSksKum = allGrades.reduce((acc, g) => acc + (g.sks || 0), 0);
        const totalMutuKum = allGrades.reduce((acc, g) => acc + (g.totalPoint || 0), 0);

        const ipSem = totalSksSem > 0 ? totalMutuSem / totalSksSem : 0;
        const ipk = totalSksKum > 0 ? totalMutuKum / totalSksKum : 0;

        const bodyRows: any[] = semGradesForPDF.map((g, idx) => [
          String(idx + 1),
          (g.code || '-').toUpperCase(),
          translateCourseName(g.name || '-', targetLang),
          String(g.sks || 0),
          g.letterGrade || '-',
          (g.point || 0).toFixed(2),
          (g.totalPoint || 0).toFixed(2),
        ]);

        runUTAutoTable(doc, {
          startY: cardEndY + 6,
          head: isEn
            ? [['No', 'Code', 'Course Title', 'Credits', 'Grade', 'Grade Pt', 'Quality Pts']]
            : [['No', 'Kode MK', 'Nama Mata Kuliah', 'SKS', 'Nilai', 'Bobot', 'Mutu']],
          body: bodyRows,
          columnStyles: {
            0: { halign: 'center', cellWidth: 11 },
            1: { halign: 'center', cellWidth: 24 },
            2: { halign: 'left', cellWidth: 75 },
            3: { halign: 'center', cellWidth: 16 },
            4: { halign: 'center', cellWidth: 16, fontStyle: 'bold' },
            5: { halign: 'right', cellWidth: 20 },
            6: { halign: 'right', cellWidth: 20 },
          },
        });

        const tableEndY = (doc as any).lastAutoTable?.finalY || cardEndY + 40;
        const stripEndY = drawUTSummaryStrip(doc, tableEndY + 5, [
          {
            label: isEn ? 'TOTAL CREDITS (SEM / CUM)' : 'TOTAL SKS (SMT / KUM)',
            value: `${totalSksSem} / ${totalSksKum} ${isEn ? 'Credits' : 'SKS'}`,
            size: 'normal',
            weightRatio: 1.05,
          },
          {
            label: isEn ? 'QUALITY POINTS (SEM / CUM)' : 'TOTAL MUTU (SMT / KUM)',
            value: `${totalMutuSem.toFixed(2)} / ${totalMutuKum.toFixed(2)}`,
            size: 'normal',
            weightRatio: 1.15,
          },
          {
            label: isEn ? `SEMESTER ${sem} GPA (IPS)` : `IPS SEMESTER ${sem}`,
            value: ipSem.toFixed(2),
            size: 'medium',
            weightRatio: 0.9,
          },
          {
            label: isEn ? 'CUMULATIVE GPA (CGPA)' : 'IP KUMULATIF (IPK)',
            value: ipk.toFixed(2),
            size: 'large',
            highlight: true,
            weightRatio: 0.9,
          },
        ]);

        drawUTSignature(doc, {
          city: 'Makassar',
          dateStr: formatUTKhsDate(sem, isEn),
          startY: stripEndY + 13,
          minimal: true,
        });
      } else if (type === 'ARSIP_05') {
        // 5. Peta Bidang Ilmu
        const rawSubjectMaps = userSubjectMaps;
        const targetCategory = selectedBidang;
        const isAllBidang = targetCategory === 'ALL';
        const displayField = isAllBidang
          ? isEn
            ? 'All Subject Fields'
            : 'Semua Bidang Ilmu'
          : isEn
          ? translateBidangIlmu(targetCategory, 'en')
          : targetCategory;

        const cardEndY = renderDocBannerAndCard(
          isEn ? 'ACADEMIC SUBJECT MAP' : 'PETA BIDANG ILMU AKADEMIK',
          isAllBidang
            ? isEn
              ? 'Comprehensive Summary Across All Subject Fields'
              : 'Rekapitulasi Pengelompokan Semua Bidang Ilmu'
            : isEn
            ? `Subject Field: ${displayField}`
            : `Bidang Ilmu: ${displayField}`,
          { label: isEn ? 'Category' : 'Kategori', value: displayField }
        );

        const itemsToPrint = rawSubjectMaps
          .filter((item) => isAllBidang || item.bidangIlmu === targetCategory)
          .sort((a, b) => {
            const semA = Number(a.semester) || 0;
            const semB = Number(b.semester) || 0;
            if (semA !== semB) return semA - semB;
            return (a.courseCode || '').localeCompare(b.courseCode || '');
          });

        let pdfTotalSKS = 0;
        let pdfTotalMutu = 0;

        const bodyRows: any[] = itemsToPrint.map((item, index) => {
          const sksNum = Number(item.sks) || 0;
          const mutuNum = Number(item.mutu) || 0;
          pdfTotalSKS += sksNum;
          pdfTotalMutu += mutuNum;

          return [
            String(index + 1),
            isEn ? `Sem ${item.semester || 1}` : `Smt ${item.semester || 1}`,
            (item.courseCode || '-').toUpperCase(),
            translateCourseName(item.courseName || '-', targetLang),
            String(sksNum),
            item.letterGrade || '-',
            (item.bobot ?? 0).toFixed(2),
            mutuNum.toFixed(2),
            isEn
              ? item.ket === 'Tidak Lulus'
                ? 'FAIL'
                : 'PASS'
              : item.ket === 'Tidak Lulus'
              ? 'TL'
              : 'LL',
          ];
        });

        const pdfIP = pdfTotalSKS > 0 ? pdfTotalMutu / pdfTotalSKS : 0;

        let overallSKS = 0;
        let overallMutu = 0;
        rawSubjectMaps.forEach((m) => {
          overallSKS += Number(m.sks) || 0;
          overallMutu += Number(m.mutu) || 0;
        });
        const overallIP = overallSKS > 0 ? overallMutu / overallSKS : 0;

        const summaryRowIdx = bodyRows.length;
        bodyRows.push([
          '',
          '',
          '',
          isAllBidang
            ? isEn
              ? `Total Overall Map (GPA: ${pdfIP.toFixed(2)})`
              : `Total Semua Bidang (IP: ${pdfIP.toFixed(2)})`
            : isEn
            ? `Total Field Score (Field GPA: ${pdfIP.toFixed(2)})`
            : `Total Bidang Ilmu (IP Bidang: ${pdfIP.toFixed(2)})`,
          String(pdfTotalSKS),
          '',
          '',
          pdfTotalMutu.toFixed(2),
          `${itemsToPrint.length} ${isEn ? 'Courses' : 'MK'}`,
        ]);

        runUTAutoTable(doc, {
          startY: cardEndY + 6,
          head: isEn
            ? [['No', 'Sem', 'Code', 'Course Title', 'Credits', 'Grade', 'Grade Pt', 'Quality Pts', 'Status']]
            : [['No', 'Smt', 'Kode MK', 'Nama Mata Kuliah', 'SKS', 'Nilai', 'Bobot', 'Mutu', 'Ket']],
          body: bodyRows,
          headStyles: { fontSize: 7.8 },
          bodyStyles: { fontSize: 7.8, cellPadding: { top: 2.3, bottom: 2.3, left: 2, right: 2 } },
          columnStyles: {
            0: { halign: 'center', cellWidth: 9 },
            1: { halign: 'center', cellWidth: 13 },
            2: { halign: 'center', cellWidth: 21 },
            3: { halign: 'left', cellWidth: 64 },
            4: { halign: 'center', cellWidth: 14 },
            5: { halign: 'center', cellWidth: 13, fontStyle: 'bold' },
            6: { halign: 'right', cellWidth: 15 },
            7: { halign: 'right', cellWidth: 18 },
            8: { halign: 'center', cellWidth: 15 },
          },
          didParseCell: (data) => {
            styleUTSummaryRowCell(data, summaryRowIdx);
            if (data.section === 'body' && data.row.index === summaryRowIdx && data.column.index === 3) {
              data.cell.styles.halign = 'left';
            }
          },
        });

        const tableEndY = (doc as any).lastAutoTable?.finalY || cardEndY + 40;
        const stripEndY = drawUTSummaryStrip(doc, tableEndY + 5, [
          {
            label: isEn ? 'FIELD CREDITS' : 'TOTAL SKS BIDANG',
            value: `${pdfTotalSKS} ${isEn ? 'Credits' : 'SKS'} (${itemsToPrint.length} ${isEn ? 'Courses' : 'MK'})`,
          },
          {
            label: isEn ? 'FIELD QUALITY POINTS' : 'TOTAL MUTU BIDANG',
            value: pdfTotalMutu.toFixed(2),
          },
          {
            label: isAllBidang
              ? isEn
                ? 'OVERALL SUBJECT MAP GPA'
                : 'IP KUMULATIF PETA'
              : isEn
              ? 'SUBJECT FIELD GPA'
              : 'IP BIDANG ILMU',
            value: pdfIP.toFixed(2),
            highlight: true,
          },
          {
            label: isEn ? 'OVERALL CGPA' : 'IP KUMULATIF TOTAL',
            value: overallIP.toFixed(2),
            highlight: true,
          },
        ]);

        renderSignature(stripEndY + 13);
      } else if (type === 'ARSIP_06') {
        // 6. Transkrip Nilai (Kumulatif)
        const courses = ((await getCourses(userId)) as any[]) || [];
        const allGradesRaw = ((await getGrades(userId)) as any[]) || [];

        const allGrades = allGradesRaw
          .map((g) => {
            if (g.semester) return g;
            const course = courses.find((c) => c.id === g.courseId);
            return { ...g, semester: course?.semester };
          })
          .sort(
            (a, b) =>
              (a.semester || 0) - (b.semester || 0) ||
              (a.courseCode || a.courseName || '').localeCompare(b.courseCode || b.courseName || '')
          );

        const maxSem =
          profile?.semester ||
          (allGrades.length > 0 ? Math.max(...allGrades.map((g) => Number(g.semester) || 1)) : 1);

        const cardEndY = renderDocBannerAndCard(
          isEn ? 'ACADEMIC TRANSCRIPT' : 'TRANSKRIP NILAI AKADEMIK',
          isEn
            ? 'Cumulative Study Achievement Record'
            : 'Rekapitulasi Hasil Studi Kumulatif Seluruh Semester',
          {
            label: isEn ? 'Scope' : 'Cakupan',
            value: isEn
              ? `Up to ${formatUTSemesterDisplay(maxSem)}`
              : `s.d. ${formatUTSemesterDisplay(maxSem)}`,
          }
        );

        const totalSksKum = allGrades.reduce((acc, g) => acc + (g.sks || 0), 0);
        const totalMutuKum = allGrades.reduce((acc, g) => acc + (g.totalPoint || 0), 0);
        const ipk = totalSksKum > 0 ? totalMutuKum / totalSksKum : 0;

        const bodyRows: any[] = allGrades.map((g, idx) => [
          String(idx + 1),
          isEn ? `Sem ${g.semester || '-'}` : `Smt ${g.semester || '-'}`,
          (g.courseCode || g.code || '-').toUpperCase(),
          translateCourseName(g.courseName || g.name || '-', targetLang),
          String(g.sks || 0),
          g.letterGrade || '-',
          (g.point || 0).toFixed(2),
          (g.totalPoint || 0).toFixed(2),
          g.letterGrade === 'E' || g.point === 0 ? (isEn ? 'FAIL' : 'TL') : isEn ? 'PASS' : 'LL',
        ]);

        const summaryRowIdx = bodyRows.length;
        bodyRows.push([
          '',
          '',
          '',
          isEn
            ? `Cumulative Total (CGPA: ${ipk.toFixed(2)})`
            : `Total Kumulatif (IPK: ${ipk.toFixed(2)})`,
          String(totalSksKum),
          '',
          '',
          totalMutuKum.toFixed(2),
          `${allGrades.length} ${isEn ? 'Courses' : 'MK'}`,
        ]);

        runUTAutoTable(doc, {
          startY: cardEndY + 6,
          head: isEn
            ? [['No', 'Sem', 'Code', 'Course Title', 'Credits', 'Grade', 'Grade Pt', 'Quality Pts', 'Status']]
            : [['No', 'Smt', 'Kode MK', 'Nama Mata Kuliah', 'SKS', 'Nilai', 'Bobot', 'Mutu', 'Ket']],
          body: bodyRows,
          headStyles: { fontSize: 7.8 },
          bodyStyles: { fontSize: 7.8, cellPadding: { top: 2.3, bottom: 2.3, left: 2, right: 2 } },
          columnStyles: {
            0: { halign: 'center', cellWidth: 9 },
            1: { halign: 'center', cellWidth: 13 },
            2: { halign: 'center', cellWidth: 21 },
            3: { halign: 'left', cellWidth: 64 },
            4: { halign: 'center', cellWidth: 14 },
            5: { halign: 'center', cellWidth: 13, fontStyle: 'bold' },
            6: { halign: 'right', cellWidth: 15 },
            7: { halign: 'right', cellWidth: 18 },
            8: { halign: 'center', cellWidth: 15 },
          },
          didParseCell: (data) => {
            styleUTSummaryRowCell(data, summaryRowIdx);
            if (data.section === 'body' && data.row.index === summaryRowIdx && data.column.index === 3) {
              data.cell.styles.halign = 'left';
            }
          },
        });

        const tableEndY = (doc as any).lastAutoTable?.finalY || cardEndY + 40;
        const stripEndY = drawUTSummaryStrip(doc, tableEndY + 5, [
          {
            label: isEn ? 'CUMULATIVE CREDITS' : 'TOTAL SKS KUMULATIF',
            value: `${totalSksKum} ${isEn ? 'Credits' : 'SKS'}`,
            weightRatio: 0.9,
          },
          {
            label: isEn ? 'TOTAL QUALITY POINTS' : 'TOTAL MUTU KUMULATIF',
            value: totalMutuKum.toFixed(2),
            weightRatio: 0.95,
          },
          {
            label: isEn ? 'DEGREE CLASSIFICATION' : 'PREDIKAT KELULUSAN',
            value: translatePredikat(ipk, targetLang),
            weightRatio: 1.6,
          },
          {
            label: isEn ? 'CUMULATIVE GPA (CGPA)' : 'IP KUMULATIF (IPK)',
            value: ipk.toFixed(2),
            highlight: true,
            weightRatio: 1.05,
          },
        ]);

        renderSignature(stripEndY + 13);
      }

      finalizeUTPdfChrome(doc);

      const fileTitle = isEn
        ? type === 'ARSIP_01'
          ? 'Curriculum_Archive'
          : type === 'ARSIP_02'
          ? 'Tuton_Evaluation_Report'
          : type === 'ARSIP_03'
          ? 'Exam_UAS_Results'
          : type === 'ARSIP_04'
          ? 'Semester_Grade_Report'
          : type === 'ARSIP_05'
          ? 'Subject_Field_Map'
          : 'Academic_Transcript'
        : title.replace(/\s+/g, '_');

      const studentFileSlug = (profile?.nim || profile?.displayName || (isEn ? 'Student' : 'Mahasiswa')).replace(
        /\s+/g,
        '_'
      );
      doc.save(`MyUT_${fileTitle}_${studentFileSlug}_${isEn ? 'EN-UK' : 'ID'}.pdf`);
    } catch (err) {
      console.error('Download failed:', err);
    } finally {
      setDownloading(null);
    }
  };

  // Sorted items matching exact navbar order
  const archiveItems = [
    { 
      icon: BookOpen, 
      title: language === 'en' ? 'Academic Curriculum' : 'Daftar Kurikulum', 
      cat: 'ARSIP_01', 
      accent: 'text-studelle-emerald', 
      semesters: [1,2,3,4,5,6,7,8] 
    },
    { 
      icon: ClipboardCheck, 
      title: language === 'en' ? 'Tuton Evaluation' : 'Evaluasi Tuton', 
      cat: 'ARSIP_02', 
      accent: 'text-studelle-accent', 
      semesters: [1,2,3,4,5,6,7,8] 
    },
    { 
      icon: CalendarCheck, 
      title: language === 'en' ? 'Examination Timetable & Results' : 'Jadwal & Hasil UAS', 
      cat: 'ARSIP_03', 
      accent: 'text-amber-600', 
      semesters: [1,2,3,4,5,6,7,8] 
    },
    { 
      icon: FileSpreadsheet, 
      title: language === 'en' ? 'Semester Grade Report (KHS)' : 'Kartu Hasil Studi', 
      cat: 'ARSIP_04', 
      accent: 'text-studelle-gold', 
      semesters: [1,2,3,4,5,6,7,8] 
    },
    { 
      icon: Layers, 
      title: language === 'en' ? 'Academic Subject Map' : 'Peta Bidang Ilmu', 
      cat: 'ARSIP_05', 
      accent: 'text-studelle-emerald', 
      semesters: [] 
    },
    { 
      icon: FileText, 
      title: language === 'en' ? 'Academic Transcript' : 'Transkrip Nilai', 
      cat: 'ARSIP_06', 
      accent: 'text-studelle-gold', 
      semesters: [] 
    },
  ];

  return (
    <div className="space-y-6 pb-16 pt-4">
      <PageHeader title={language === 'en' ? "Download Centre" : "Pusat Unduhan"} showStatus />

      {/* Header Banner - Compact UI */}
      <div className="studelle-card p-6 md:p-8 text-center space-y-2 relative overflow-hidden bg-studelle-emerald text-white border-none shadow-xl">
         <div className="relative z-10 max-w-2xl mx-auto">
            <h2 className="text-2xl md:text-3xl font-serif font-bold tracking-tight leading-tight">
              {language === 'en' ? "Integrated Digital Archive" : "Arsip Digital Terpadu"}
            </h2>
            <p className="text-xs font-medium tracking-wider text-white/60 mt-1">
              {language === 'en' 
                ? "Official MyUT Document Generation System with Digital Verification" 
                : "Sistem Generasi Dokumen Resmi MyUT Website dengan Enkripsi Digital"}
            </p>
         </div>
      </div>

      {/* Grid Cards - Compact UI & Exact Navbar Menu Sorting */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
        {archiveItems.map((item) => {
          const currentDocLang = itemDocLang[item.cat] || language;

          return (
            <div key={item.cat} className="studelle-card p-5 flex flex-col justify-between space-y-4 shadow-xl border-studelle-emerald/10 transition-all duration-300 hover:-translate-y-1">
               <div className="space-y-3">
                  <div className="flex justify-between items-center border-b border-studelle-emerald/10 pb-2">
                     <span className="text-[10px] font-bold tracking-widest text-studelle-emerald/40 uppercase">{item.cat}</span>
                     <item.icon size={20} className={cn("opacity-70", item.accent)} />
                  </div>
                  <h4 className={cn("text-lg font-serif font-bold tracking-tight leading-snug", item.accent)}>{item.title}</h4>
                  
                  {item.cat === 'ARSIP_05' ? (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-studelle-emerald/60 tracking-wider uppercase">
                        {language === 'en' ? 'Select Subject Field' : 'Pilih Bidang Ilmu'}
                      </label>
                      <div className="relative">
                        <select 
                          value={selectedBidang}
                          onChange={(e) => setSelectedBidang(e.target.value)}
                          className="w-full h-10 pl-3 pr-8 text-xs font-bold bg-white text-slate-900 border border-studelle-emerald/20 rounded-xl appearance-none cursor-pointer focus:outline-none focus:border-studelle-emerald focus:ring-2 focus:ring-studelle-emerald/20 shadow-sm"
                        >
                          <option value="ALL" className="bg-white text-slate-900 font-bold">
                            {language === 'en' ? "All Subject Fields (Summary)" : "Semua Bidang Ilmu (Rekapitulasi)"}
                          </option>
                          {BIDANG_ILMU_LIST.map((b, i) => (
                            <option key={i} value={b} className="bg-white text-slate-900 font-medium">
                              {language === 'en' ? translateBidangIlmu(b, 'en') : b}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-studelle-emerald pointer-events-none" size={16} />
                      </div>
                    </div>
                  ) : item.cat === 'ARSIP_06' ? (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-studelle-emerald/60 tracking-wider uppercase">
                        {language === 'en' ? 'Document Scope' : 'Cakupan Dokumen'}
                      </label>
                      <div className="h-10 px-3 flex items-center bg-studelle-emerald/5 border border-studelle-emerald/10 rounded-xl text-xs font-bold text-studelle-emerald opacity-80">
                        {language === 'en' ? 'All Semesters (Cumulative)' : 'Semua Semester (Kumulatif)'}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-studelle-emerald/60 tracking-wider uppercase">
                        {language === 'en' ? 'Select Semester' : 'Pilih Periode'}
                      </label>
                      <div className="relative">
                        <select 
                          value={selectedSemesters[item.cat]}
                          onChange={(e) => setSelectedSemesters({...selectedSemesters, [item.cat]: parseInt(e.target.value)})}
                          className="w-full h-10 pl-3 pr-8 text-xs font-bold bg-white text-slate-900 border border-studelle-emerald/20 rounded-xl appearance-none cursor-pointer focus:outline-none focus:border-studelle-emerald focus:ring-2 focus:ring-studelle-emerald/20 shadow-sm"
                        >
                          {item.semesters.map(i => (
                            <option key={i} value={i} className="bg-white text-slate-900 font-medium">
                              {`Semester ${i}`}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-studelle-emerald pointer-events-none" size={16} />
                      </div>
                    </div>
                  )}

                  {/* Document Language Selector */}
                  <div className="space-y-1.5 pt-1">
                    <label className="text-[10px] font-bold text-studelle-emerald/60 tracking-wider uppercase">
                      {language === 'en' ? 'Document Language' : 'Bahasa Berkas'}
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-studelle-emerald/5 rounded-xl border border-studelle-emerald/10">
                      <button
                        type="button"
                        onClick={() => setItemDocLang(prev => ({ ...prev, [item.cat]: 'id' }))}
                        className={cn(
                          "py-1.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                          currentDocLang === 'id' 
                            ? "bg-studelle-emerald text-white shadow-sm" 
                            : "text-studelle-emerald/60 hover:text-studelle-emerald hover:bg-white/40"
                        )}
                        title="Unduh dalam Bahasa Indonesia"
                      >
                        <IndonesiaFlagIcon className="w-4 h-3" />
                        <span>ID (Indonesia)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setItemDocLang(prev => ({ ...prev, [item.cat]: 'en' }))}
                        className={cn(
                          "py-1.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                          currentDocLang === 'en' 
                            ? "bg-studelle-emerald text-white shadow-sm" 
                            : "text-studelle-emerald/60 hover:text-studelle-emerald hover:bg-white/40"
                        )}
                        title="Download in British English"
                      >
                        <BritishFlagIcon className="w-4 h-3" />
                        <span>EN (British)</span>
                      </button>
                    </div>
                  </div>
               </div>

               <div className="space-y-2 pt-2">
                 <button 
                   onClick={() => handleDownload(item.cat, item.title, currentDocLang)}
                   disabled={downloading === item.cat}
                   className="studelle-button w-full h-11 flex items-center justify-center gap-2 text-xs font-bold shadow-md transition-all active:scale-95 cursor-pointer"
                 >
                    {downloading === item.cat ? (
                      <>
                        <Loader2 className="animate-spin" size={18} />
                        <span>{currentDocLang === 'en' ? 'Generating PDF...' : 'Memproses...'}</span>
                      </>
                    ) : (
                      <>
                        <Download size={18} />
                        <span>
                          {currentDocLang === 'en' ? 'Download PDF (British English)' : 'Unduh Dokumen PDF (ID)'}
                        </span>
                      </>
                    )}
                 </button>
               </div>
            </div>
          );
        })}
      </div>

      {/* Info Banner */}
      <div className="studelle-card p-5 border-l-[8px] border-studelle-gold flex flex-col md:flex-row items-center gap-4 shadow-lg">
         <div className="w-12 h-12 bg-studelle-gold rounded-2xl flex items-center justify-center text-studelle-emerald shadow-md shrink-0">
            <Info size={24} />
         </div>
         <div className="space-y-1 text-center md:text-left">
            <h4 className="text-lg font-serif font-bold text-studelle-emerald leading-none">
              {language === 'en' ? "Digital Document Security" : "Keamanan Dokumen Digital"}
            </h4>
            <p className="text-xs font-serif text-studelle-emerald/60 max-w-3xl leading-relaxed">
              {language === 'en' 
                ? "All documents generated automatically by the MyUT system include verified digital authenticity markers to safeguard your official academic records."
                : "Seluruh berkas yang dihasilkan otomatis oleh sistem MyUT tersemat tanda tangan digital (e-Sign) terverifikasi untuk menjamin keaslian dokumen akademik anda."}
            </p>
         </div>
      </div>

      <footer className="pt-6 border-t border-white/5 text-center">
        <p className="text-[11px] font-medium tracking-[0.1em] text-white/20 uppercase">
          MyUT — {language === 'en' ? 'Academic Information System (SIA)' : 'Sistem Informasi Akademik (SIA)'} © 2026
        </p>
      </footer>
    </div>
  );
};

export default Downloads;

import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/src/components/ui/PageHeader';
import { Download, BookOpen, FileSpreadsheet, FileText, ClipboardCheck, Info, Loader2, Layers, ChevronDown, CalendarCheck } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLanguage } from '@/src/contexts/LanguageContext';
import { IndonesiaFlagIcon, BritishFlagIcon } from '@/src/components/ui/LanguageToggle';
import { getCourses, getGrades, getEvaluationsOnce, subscribeSubjectMaps, getUasSchedules } from '@/src/services/firestoreService';
import { BIDANG_ILMU_LIST } from '@/src/pages/SubjectMap';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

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
      const PRIMARY_COLOR = [0, 35, 71]; // #002347 Dark Navy
      const TEXT_DARK = [20, 20, 20];

      // Helper to get image as data URL
      const getImageData = (url: string): Promise<string> => {
        return new Promise((resolve) => {
          if (!url) return resolve('');
          const timer = setTimeout(() => resolve(''), 2000);
          const img = new Image();
          if (!url.startsWith('data:')) {
            img.crossOrigin = 'Anonymous';
          }
          img.onload = () => {
            clearTimeout(timer);
            try {
              const canvas = document.createElement('canvas');
              canvas.width = img.width || 100;
              canvas.height = img.height || 100;
              const ctx = canvas.getContext('2d');
              ctx?.drawImage(img, 0, 0);
              resolve(canvas.toDataURL('image/png'));
            } catch (e) {
              resolve('');
            }
          };
          img.onerror = () => {
            clearTimeout(timer);
            resolve('');
          };
          img.src = url;
        });
      };

      const photoData = await getImageData(profile?.photoURL || user?.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(profile?.displayName || 'U')}&background=0055a5&color=fff`);
      
      // Helper: Draw Header
      const drawHeader = (headerSubtitle?: string) => {
        doc.setFillColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
        doc.rect(0, 0, 210, 38, 'F'); 
        
        doc.setTextColor(255, 209, 0);
        doc.setFont("times", "bold");
        doc.setFontSize(isEn ? 18 : 20);
        doc.text(isEn ? "INDONESIA OPEN UNIVERSITY" : "UNIVERSITAS TERBUKA", 105, 18, { align: "center" });
        
        doc.setFont("times", "bold");
        doc.setFontSize(8);
        const sub = headerSubtitle || (isEn 
          ? "Personal Information System Academic (SIA) • Official Digital Archive • MyUT" 
          : "Personal Information System Academic (SIA) - Transferred from MyUT Website");
        doc.text(sub, 105, 28, { align: "center" });
      };

      // Helper: Draw Academic Identity
      const drawIdentity = (activeSemester?: number) => {
        const titleText = isEn ? "STUDENT ACADEMIC IDENTITY" : "IDENTITAS MAHASISWA";
        const titleY = 52; 

        const activeSemVal = activeSemester || profile?.semester || 1;
        const facultyVal = profile?.faculty
          ? (isEn ? profile.faculty.replace(/Fakultas Sains dan Teknologi/i, 'Faculty of Science and Technology').replace(/Fakultas Ekonomi/i, 'Faculty of Economics') : profile.faculty)
          : (isEn ? 'Faculty of Science and Technology' : 'Fakultas Sains dan Teknologi');
        
        const prodiVal = profile?.programStudy
          ? (isEn ? profile.programStudy.replace(/Sistem Informasi/i, 'Information Systems') : profile.programStudy)
          : (isEn ? 'Information Systems' : 'Sistem Informasi');

        const labels = isEn ? [
          { label: "FULL NAME", value: (profile?.displayName || '-').toUpperCase() },
          { label: "STUDENT ID (NIM)", value: profile?.nim || '-' },
          { label: "FACULTY", value: facultyVal },
          { label: "STUDY PROGRAMME", value: prodiVal },
          { label: "ACTIVE SEMESTER", value: `Semester ${activeSemVal} (Active)` },
          { label: "REGIONAL CENTRE", value: "UPBJJ-UT MAKASSAR" },
        ] : [
          { label: "NAMA LENGKAP", value: (profile?.displayName || '-').toUpperCase() },
          { label: "NIM / ID SISWA", value: profile?.nim || '-' },
          { label: "FAKULTAS", value: facultyVal },
          { label: "PROGRAM STUDI", value: prodiVal },
          { label: "SEMESTER AKTIF", value: String(activeSemVal) },
          { label: "UPBJJ-UT DAERAH", value: "MAKASSAR" },
        ];

        const boxStartY = titleY + 5;
        const boxHeight = 52;
        const rowHeight = 6.8;
        const verticalPadding = (boxHeight - ((labels.length - 1) * rowHeight)) / 2;
        const contentStartY = boxStartY + verticalPadding;

        const photoBoxWidth = 42;
        const photoBoxX = 7;
        const gap = 5;
        const identityBoxX = photoBoxX + photoBoxWidth + gap;
        const identityBoxWidth = 196 - photoBoxWidth - gap;

        doc.setDrawColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
        doc.setLineWidth(0.5);
        
        doc.rect(photoBoxX, boxStartY, photoBoxWidth, boxHeight, 'S');
        doc.rect(identityBoxX, boxStartY, identityBoxWidth, boxHeight, 'S');

        if (photoData) {
          try {
            const props = doc.getImageProperties(photoData);
            const ratio = props.width / props.height;
            let targetW = photoBoxWidth - 8;
            let targetH = targetW / ratio;
            
            if (targetH > boxHeight - 8) {
              targetH = boxHeight - 8;
              targetW = targetH * ratio;
            }
            
            const renderX = photoBoxX + (photoBoxWidth - targetW) / 2;
            const renderY = boxStartY + (boxHeight - targetH) / 2;
            doc.addImage(photoData, 'PNG', renderX, renderY, targetW, targetH, undefined, 'FAST');
          } catch (e) {
            doc.addImage(photoData, 'PNG', photoBoxX + 4, boxStartY + 4, photoBoxWidth - 8, boxHeight - 8, undefined, 'FAST');
          }
        }

        doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
        doc.setFont("times", "bold");
        doc.setFontSize(11);
        doc.text(titleText, identityBoxX + 4, titleY);
        const titleWidth = doc.getTextWidth(titleText);
        doc.line(identityBoxX + 4, titleY + 2, identityBoxX + 4 + titleWidth, titleY + 2);

        doc.setFontSize(9);
        doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);

        const labelColumnWidth = isEn ? 46 : 42;
        const colonWidth = 3;
        labels.forEach((item, index) => {
          doc.setFont("times", "bold");
          doc.text(item.label, identityBoxX + 4, contentStartY + (index * rowHeight));
          doc.text(":", identityBoxX + 4 + labelColumnWidth, contentStartY + (index * rowHeight));
          doc.setFont("times", "normal");
          
          const maxWidth = identityBoxWidth - labelColumnWidth - colonWidth - 8;
          doc.text(item.value, identityBoxX + 4 + labelColumnWidth + colonWidth, contentStartY + (index * rowHeight), { maxWidth });
        });
        
        return boxStartY + boxHeight;
      };

      // Helper: Draw Summary Box
      const drawSummaryBox = (y: number, stats: { label: string, value: string }[], gpaStats: { label: string, value: string }[]) => {
        const boxTop = y + 6;
        const boxX = 11;
        const boxW = 188;
        const boxH = 30;
        const dividerX = 110;

        doc.setFillColor(248, 248, 245);
        doc.rect(dividerX, boxTop, boxW - (dividerX - boxX), boxH, 'F');

        doc.setDrawColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
        doc.setLineWidth(0.8);
        doc.rect(boxX, boxTop, boxW, boxH, 'S');

        doc.setLineWidth(0.2);
        doc.setDrawColor(200, 200, 200);
        doc.line(dividerX, boxTop + 4, dividerX, boxTop + 26); 

        doc.setFontSize(8.5);
        const labelX = 16;
        const colonX = isEn ? 68 : 62;
        
        stats.forEach((s, i) => {
          doc.setFont("times", "bold");
          doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
          doc.text(s.label.toUpperCase(), labelX, boxTop + 10 + (i * 7.5));
          
          if (s.label.includes("PREDIKAT") || s.label.includes("CLASSIFICATION")) {
            doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
            if (s.value.length > 20) doc.setFontSize(7.5);
          }
          doc.text(`: ${s.value}`, colonX, boxTop + 10 + (i * 7.5));
          doc.setFontSize(8.5);
        });

        const centerXRight = dividerX + (boxW - (dividerX - boxX)) / 2;
        gpaStats.forEach((gs, i) => {
          doc.setFontSize(9.5);
          doc.setFont("times", "bold");
          doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
          
          if (gs.label.includes("(IPK)") || gs.label.includes("Cumulative GPA") || gs.label.includes("IP Kumulatif")) {
            doc.text(gs.label, centerXRight, boxTop + 12 + (i * 12), { align: "center" });
            doc.setFontSize(22);
            doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
            doc.text(gs.value, centerXRight, boxTop + 25 + (i * 12), { align: "center" });
          } else {
            doc.text(gs.label, dividerX + 6, boxTop + 12 + (i * 10));
            doc.text(`: ${gs.value}`, dividerX + 44, boxTop + 12 + (i * 10));
          }
        });

        return boxTop + boxH;
      };

      const addFooterAndFrame = (pdfDoc: jsPDF) => {
        const pageCount = (pdfDoc as any).internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
          pdfDoc.setPage(i);
          pdfDoc.setFontSize(8);
          pdfDoc.setTextColor(150, 150, 150);
          pdfDoc.setFont("times", "normal");
          const locale = isEn ? 'en-GB' : 'id-ID';
          const dateStr = new Date().toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
          const timeStr = new Date().toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
          const footerMsg = isEn
            ? `This document was officially generated via MyUT Website on: ${dateStr} at ${timeStr} (Page ${i} of ${pageCount})`
            : `Dokumen ini dicetak secara otomatis melalui MyUT Website pada: ${dateStr} pukul ${timeStr}`;
          pdfDoc.text(footerMsg, 105, 285, { align: "center" });
        }
      };

      if (type === 'ARSIP_01') {
        // 1. Kurikulum
        drawHeader(isEn ? "OFFICIAL CURRICULUM ARCHIVE & STRUCTURE" : "STUDENT DEVELOPMENT LEARNING EVALUATION ENVIRONMENT");
        const nextY = drawIdentity(sem);
        
        const courses = (await getCourses(userId)) as any[];
        const semCourses = (courses || [])
          .filter(c => c.semester === sem)
          .sort((a, b) => (a.code || '').localeCompare(b.code || ''));
        
        const tableTitleY = nextY + 16; 
        const tableHeading = isEn ? `SEMESTER ${sem} CURRICULUM COURSE STRUCTURE` : "INFORMASI DAFTAR KURIKULUM";

        doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
        doc.setFont("times", "bold");
        doc.setFontSize(12);
        doc.text(tableHeading, 11, tableTitleY);
        doc.line(11, tableTitleY + 2, 11 + doc.getTextWidth(tableHeading), tableTitleY + 2);

        autoTable(doc, {
          startY: tableTitleY + 8,
          head: isEn 
            ? [['SEM', 'COURSE CODE', 'COURSE TITLE', 'CREDITS', 'LECTURER / TUTOR']]
            : [['SMT', 'KODE MK', 'NAMA MATAKULIAH', 'SKS', 'DOSEN PENGAMPU']],
          body: semCourses.map((c) => [
            isEn ? `Sem ${c.semester || sem}` : `Smt ${c.semester || sem}`,
            (c.code || '-').toUpperCase(),
            translateCourseName(c.name || '-', targetLang),
            String(c.sks || 0),
            c.lecturer || (isEn ? 'Faculty Lecturer' : 'Dosen Pengampu UT')
          ]),
          headStyles: { 
            fillColor: PRIMARY_COLOR as any, 
            textColor: 255, 
            halign: 'center', 
            fontStyle: 'bold', 
            font: 'times', 
            fontSize: 8,
            cellPadding: 3.5
          },
          bodyStyles: { 
            textColor: TEXT_DARK as any, 
            font: 'times', 
            fontSize: 7.5, 
            cellPadding: 2.5, 
            lineWidth: 0.1, 
            lineColor: [100, 100, 100] 
          },
          columnStyles: {
            0: { halign: 'center', cellWidth: 15 },
            1: { halign: 'center', cellWidth: 22 },
            2: { halign: 'left', cellWidth: 82.5 },
            3: { halign: 'center', cellWidth: 15 },
            4: { halign: 'left', cellWidth: 55 },
          },
          margin: { left: 10, right: 10 }
        });

        const finalTableY = (doc as any).lastAutoTable?.finalY || tableTitleY + 20;
        doc.setDrawColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
        doc.setLineWidth(0.5);
        doc.rect(7, tableTitleY - 8, 196, (finalTableY + 5) - (tableTitleY - 8), 'S');
        
      } else if (type === 'ARSIP_02') {
        // 2. Evaluasi Tuton
        drawHeader(isEn ? "ONLINE TUTORIAL & ASSIGNMENT EVALUATION RECORD" : "LAPORAN CAPAIAN EVALUASI TUTON");
        const courses = (await getCourses(userId)) as any[] || [];
        const semCourses = (courses || [])
          .filter(c => c.semester === sem)
          .sort((a, b) => (a.code || '').localeCompare(b.code || ''));

        if (semCourses.length === 0) {
          drawIdentity(sem);
          doc.setFont("times", "bold");
          doc.setFontSize(13);
          doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
          doc.text(isEn ? "NO COURSE DATA FOUND FOR THIS SEMESTER" : "TIDAK ADA DATA MATAKULIAH UNTUK SEMESTER INI", 105, 120, { align: "center" });
        } else {
          for (let i = 0; i < semCourses.length; i++) {
            const course = semCourses[i];
            if (i > 0) doc.addPage();
            
            drawHeader(isEn ? "ONLINE TUTORIAL & ASSIGNMENT EVALUATION RECORD" : "LAPORAN CAPAIAN EVALUASI TUTON");
            const nextY = drawIdentity(sem);

            const evaluations = await getEvaluationsOnce(userId, course.id) || [];
            const sessions = [1, 2, 3, 4, 5, 6, 7, 8];
            const isBPro = course.category === 'BPro';

            const getScoreFromList = (list: any[], sess: number, tType: string) => {
              const item = list.find(e => e.session === sess && e.type === tType);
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
              const isRetake = (norm.includes('aljabar linear') || norm.includes('analisis dan perancangan')) && (sm >= 4 || isRevisi);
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

                const activeKehSessions = [1, 2, 3, 4, 5, 6, 7, 8].filter(s => isKehAvail(s, isBPro));
                const activeTutSessions = [1, 2, 3, 4, 5, 6, 7, 8].filter(s => isTutonAvail(s, sem, isBPro, course.name));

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
                const kehSessions = [1, 2, 3, 4, 5, 6, 7, 8].filter(s => isKehAvail(s, isBPro));
                const tutSessions = [1, 2, 3, 4, 5, 6, 7, 8].filter(s => isTutonAvail(s, sem, isBPro, course.name));
                const tmkSessions = [3, 5, 7];

                const kehSum = kehSessions.reduce((sum, s) => sum + getScoreFromList(evaluations, s, 'Kehadiran'), 0);
                const tutSum = tutSessions.reduce((sum, s) => sum + getScoreFromList(evaluations, s, 'Tuton'), 0);
                const tmkSum = tmkSessions.reduce((sum, s) => sum + getScoreFromList(evaluations, s, 'TMK'), 0);

                const kehAvg = kehSessions.length > 0 ? kehSum / kehSessions.length : 0;
                const tutAvg = tutSessions.length > 0 ? tutSum / tutSessions.length : 0;
                const tmkAvg = tmkSessions.length > 0 ? tmkSum / tmkSessions.length : 0;

                return (kehAvg * 0.2) + (tutAvg * 0.3) + (tmkAvg * 0.5);
              }
            };

            const grandTotalValue = calculateGrandTotal();
            const sectionTitleY = nextY + 16;
            const courseTitleTranslated = translateCourseName(course.name, targetLang);
            const courseHeading = isEn 
              ? `COURSE: ${courseTitleTranslated} (${course.code})` 
              : `MATAKULIAH: ${course.name} (${course.code})`;

            doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
            doc.setFont("times", "bold");
            doc.setFontSize(11);
            doc.text(courseHeading, 11, sectionTitleY);
            doc.line(11, sectionTitleY + 2, 11 + Math.min(188, doc.getTextWidth(courseHeading)), sectionTitleY + 2);

            autoTable(doc, {
              startY: sectionTitleY + 8,
              head: isEn 
                ? [['SESSION', 'ATTENDANCE (20%)', 'TUTON TASK (30%)', 'TMK ASSIGNMENT (50%)', 'SESSION MARK']]
                : [['PERTEMUAN', 'KEHADIRAN', 'TUTON', 'TMK', 'NILAI SESI']],
              body: sessions.map(num => {
                const kehAvail = isKehAvail(num, isBPro);
                const tutAvail = isTutonAvail(num, sem, isBPro, course.name);
                const tmkAvail = isTMKAvail(num);
                const sessAccum = calculateSessionAccumulation(num);

                return [
                  isEn ? `Session ${num}` : `Pertemuan ${num}`,
                  kehAvail ? (getScoreFromList(evaluations, num, 'Kehadiran') || 0).toFixed(1) : '',
                  tutAvail ? (getScoreFromList(evaluations, num, 'Tuton') || 0).toFixed(1) : '',
                  tmkAvail ? (getScoreFromList(evaluations, num, 'TMK') || 0).toFixed(1) : '',
                  (sessAccum > 0) ? sessAccum.toFixed(1) : ''
                ];
              }),
              headStyles: { 
                fillColor: PRIMARY_COLOR as any, 
                textColor: 255, 
                halign: 'center', 
                fontStyle: 'bold', 
                font: 'times', 
                fontSize: 8.5,
                cellPadding: 3.5
              },
              bodyStyles: { 
                textColor: TEXT_DARK as any, 
                font: 'times', 
                fontSize: 8.5, 
                halign: 'center', 
                cellPadding: 3, 
                lineWidth: 0.1, 
                lineColor: [200, 200, 200] 
              },
              didParseCell: (data: any) => {
                if (data.section === 'body') {
                  const colIndex = data.column.index;
                  const sessionNum = data.row.index + 1; // 1..8

                  const kehAvail = isKehAvail(sessionNum, isBPro);
                  const tutAvail = isTutonAvail(sessionNum, sem, isBPro, course.name);
                  const tmkAvail = isTMKAvail(sessionNum);

                  let isNA = false;
                  if (colIndex === 1 && !kehAvail) isNA = true;
                  if (colIndex === 2 && !tutAvail) isNA = true;
                  if (colIndex === 3 && !tmkAvail) isNA = true;
                  if (colIndex === 4 && (isBPro ? !tmkAvail : false)) isNA = true;

                  if (isNA) {
                    data.cell.styles.fillColor = [254, 240, 138]; // Yellow #FEF08A
                    data.cell.text = [''];
                  }
                }
              },
              alternateRowStyles: { fillColor: [255, 255, 255] },
              columnStyles: {
                0: { halign: 'left', cellWidth: 40 },
                1: { halign: 'center', cellWidth: 30 },
                2: { halign: 'center', cellWidth: 30 },
                3: { halign: 'center', cellWidth: 30 },
                4: { halign: 'center', cellWidth: 30 },
              },
              margin: { left: 20, right: 20 }
            });

            const finalTableY = (doc as any).lastAutoTable.finalY + 10;
            doc.setDrawColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
            doc.setLineWidth(0.7);
            doc.rect(13, finalTableY, 184, 16);
            
            doc.setFont("times", "bold");
            doc.setFontSize(11);
            doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
            const grandTotalLabel = isEn 
              ? `CUMULATIVE COURSE TUTON FINAL MARK: ${grandTotalValue.toFixed(1)}`
              : `AKUMULASI NILAI AKHIR MATAKULIAH: ${grandTotalValue.toFixed(1)}`;
            doc.text(grandTotalLabel, 105, finalTableY + 10, { align: "center" });

            const boxBottomY = finalTableY + 16 + 5;
            doc.setDrawColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
            doc.setLineWidth(0.5);
            doc.rect(7, sectionTitleY - 8, 196, boxBottomY - (sectionTitleY - 8), 'S');
          }
        }
      } else if (type === 'ARSIP_03') {
        // 3. Jadwal & Hasil UAS
        drawHeader(isEn ? "FINAL EXAMINATION (UAS) SCHEDULE & RESULTS" : "JADWAL & HASIL UJIAN AKHIR SEMESTER (UAS)");
        const nextY = drawIdentity(sem);
        
        const allUas = (await getUasSchedules(userId)) as any[] || [];
        const semUas = allUas
          .filter(u => Number(u.semester) === sem)
          .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

        const tableTitleY = nextY + 16; 
        const uasHeading = isEn ? `SEMESTER ${sem} FINAL EXAMINATION (UAS) RESULTS` : `JADWAL & HASIL UAS SEMESTER ${sem}`;

        doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
        doc.setFont("times", "bold");
        doc.setFontSize(12);
        doc.text(uasHeading, 11, tableTitleY);
        doc.line(11, tableTitleY + 2, 11 + doc.getTextWidth(uasHeading), tableTitleY + 2);

        autoTable(doc, {
          startY: tableTitleY + 8, 
          head: isEn
            ? [['NO', 'DATE', 'SES', 'TIME', 'VENUE / ROOM', 'CODE', 'COURSE TITLE', 'QUESTIONS', 'RESULT']]
            : [['NO', 'TANGGAL', 'SESI', 'WAKTU', 'LOKASI', 'KODE MK', 'MATAKULIAH', 'SOAL', 'HASIL']],
          body: semUas.map((u, i) => {
            const tot = u.totalQuestions || 40;
            const corr = u.correctCount || 0;
            const pct = tot > 0 ? Math.round((corr / tot) * 100) : 0;
            return [
              String(i + 1),
              u.date || '-',
              u.session || '-',
              u.time || '-',
              u.location || '-',
              (u.courseCode || '-').toUpperCase(),
              translateCourseName(u.courseName || '-', targetLang),
              String(tot),
              `${corr} / ${tot} (${pct}%)`
            ];
          }),
          headStyles: { 
            fillColor: PRIMARY_COLOR as any, 
            textColor: 255, 
            halign: 'center', 
            fontStyle: 'bold', 
            font: 'times',
            fontSize: 8,
            cellPadding: 3.5
          },
          bodyStyles: { 
            textColor: TEXT_DARK as any, 
            font: 'times', 
            fontSize: 7.5, 
            cellPadding: 2.5, 
            lineWidth: 0.1, 
            lineColor: [100, 100, 100] 
          },
          columnStyles: {
            0: { halign: 'center', cellWidth: 10 },
            1: { halign: 'center', cellWidth: 22 },
            2: { halign: 'center', cellWidth: 16 },
            3: { halign: 'center', cellWidth: 26 },
            4: { halign: 'left', cellWidth: 25 },
            5: { halign: 'center', cellWidth: 20 },
            6: { halign: 'left', cellWidth: 42 },
            7: { halign: 'center', cellWidth: 12 },
            8: { halign: 'center', cellWidth: 22 },
          },
          margin: { left: 7, right: 7 }
        });

        const finalTableY = (doc as any).lastAutoTable?.finalY || tableTitleY + 20;
        doc.setDrawColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
        doc.setLineWidth(0.5);
        doc.rect(7, tableTitleY - 8, 196, (finalTableY + 5) - (tableTitleY - 8), 'S');

      } else if (type === 'ARSIP_04') {
        // 4. Kartu Hasil Studi (KHS)
        drawHeader(isEn ? "SEMESTER GRADE REPORT (KHS)" : "KARTU HASIL STUDI (KHS) SEMESTER");
        const nextY = drawIdentity(sem);
        
        const courses = (await getCourses(userId)) as any[] || [];
        const allGrades = (await getGrades(userId)) as any[] || [];
        
        const semCourses = (courses || [])
          .filter(c => c.semester === sem)
          .sort((a, b) => (a.code || '').localeCompare(b.code || ''));

        const semGradesForPDF = semCourses.map(course => {
          const grade = allGrades.find(g => g.courseId === course.id);
          return {
            code: course.code,
            name: course.name,
            sks: course.sks,
            letterGrade: grade?.letterGrade || '-',
            point: grade?.point || 0,
            totalPoint: grade?.totalPoint || 0
          };
        });
        
        const totalSksSem = semGradesForPDF.reduce((acc, g) => acc + (g.sks || 0), 0);
        const totalMutuSem = semGradesForPDF.reduce((acc, g) => acc + (g.totalPoint || 0), 0);
        const totalSksKum = allGrades.reduce((acc, g) => acc + (g.sks || 0), 0);
        const totalMutuKum = allGrades.reduce((acc, g) => acc + (g.totalPoint || 0), 0);
        
        const ipSem = totalSksSem > 0 ? (totalMutuSem / totalSksSem) : 0;
        const ipk = totalSksKum > 0 ? (totalMutuKum / totalSksKum) : 0;

        const tableTitleY = nextY + 16; 
        const khsHeading = isEn ? `SEMESTER ${sem} GRADE REPORT (KHS)` : `INFORMASI NILAI KHS SEMESTER ${sem}`;

        doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
        doc.setFont("times", "bold");
        doc.setFontSize(12);
        doc.text(khsHeading, 11, tableTitleY);
        doc.line(11, tableTitleY + 2, 11 + doc.getTextWidth(khsHeading), tableTitleY + 2);

        autoTable(doc, {
          startY: tableTitleY + 8, 
          head: isEn
            ? [['COURSE CODE', 'COURSE TITLE', 'CREDITS', 'GRADE', 'GRADE POINT', 'QUALITY POINTS', 'STATUS']]
            : [['KODE MK', 'MATAKULIAH', 'SKS', 'NILAI', 'BOBOT', 'MUTU', 'KET']],
          body: semGradesForPDF.map(g => [
            (g.code || '-').toUpperCase(),
            translateCourseName(g.name || '-', targetLang),
            String(g.sks || 0),
            g.letterGrade || '-',
            (g.point || 0).toFixed(2),
            (g.totalPoint || 0).toFixed(2),
            (g.letterGrade === 'E' || g.letterGrade === '-' || g.point === 0) 
              ? (isEn ? 'FAIL' : 'TL') 
              : (isEn ? 'PASS' : 'LL')
          ]),
          headStyles: { 
            fillColor: PRIMARY_COLOR as any, 
            textColor: 255, 
            halign: 'center', 
            fontStyle: 'bold', 
            font: 'times', 
            fontSize: 8,
            cellPadding: 3.5
          },
          bodyStyles: { 
            textColor: TEXT_DARK as any, 
            font: 'times', 
            fontSize: 7.5, 
            cellPadding: 2.5, 
            lineWidth: 0.1, 
            lineColor: [100, 100, 100] 
          },
          columnStyles: {
            0: { halign: 'center', cellWidth: 22 },
            1: { halign: 'left', cellWidth: 85 },
            2: { halign: 'center', cellWidth: 15 },
            3: { halign: 'center', cellWidth: 18 },
            4: { halign: 'center', cellWidth: 18 },
            5: { halign: 'center', cellWidth: 18 },
            6: { halign: 'center', cellWidth: 15 },
          },
          margin: { left: 10, right: 9 }
        });

        const finalYTemp = (doc as any).lastAutoTable?.finalY || 105;
        if (finalYTemp > 230) doc.addPage();
        const finalY = finalYTemp > 230 ? 10 : finalYTemp;
        const currentPage = (doc as any).internal.getNumberOfPages();

        const finalBoxY = drawSummaryBox(finalY, isEn ? [
          { label: "TOTAL SEMESTER CREDITS", value: String(totalSksSem) },
          { label: "TOTAL SEMESTER QUALITY POINTS", value: totalMutuSem.toFixed(2) },
          { label: "TOTAL CUMULATIVE CREDITS", value: String(totalSksKum) }
        ] : [
          { label: "TOTAL SKS SEMESTER", value: String(totalSksSem) },
          { label: "TOTAL MUTU SEMESTER", value: totalMutuSem.toFixed(2) },
          { label: "TOTAL SKS KUMULATIF", value: String(totalSksKum) }
        ], isEn ? [
          { label: `Term GPA Sem ${sem}`, value: ipSem.toFixed(2) },
          { label: "Cumulative GPA (IPK)", value: ipk.toFixed(2) }
        ] : [
          { label: `IPS Semester ${sem}`, value: ipSem.toFixed(2) },
          { label: "IP Kumulatif", value: ipk.toFixed(2) }
        ]);

        doc.setDrawColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
        doc.setLineWidth(0.5);
        if (currentPage > 1) {
          doc.setPage(1);
          doc.rect(7, tableTitleY - 8, 196, 280 - (tableTitleY - 8), 'S');
          doc.setPage(currentPage);
          doc.rect(7, 10, 196, (finalBoxY + 5) - 10, 'S');
        } else {
          doc.rect(7, tableTitleY - 8, 196, (finalBoxY + 5) - (tableTitleY - 8), 'S');
        }

      } else if (type === 'ARSIP_05') {
        // 5. Peta Bidang Ilmu
        drawHeader(isEn ? "ACADEMIC SUBJECT FIELD MAP" : "PETA BIDANG ILMU AKADEMIK");
        const nextY = drawIdentity();

        const rawSubjectMaps = userSubjectMaps;
        const targetCategory = selectedBidang;
        const isAllBidang = targetCategory === 'ALL';

        const itemsToPrint = rawSubjectMaps
          .filter(item => isAllBidang || item.bidangIlmu === targetCategory)
          .sort((a, b) => {
            const semA = Number(a.semester) || 0;
            const semB = Number(b.semester) || 0;
            if (semA !== semB) return semA - semB;
            return (a.courseCode || '').localeCompare(b.courseCode || '');
          });

        const tableTitleY = nextY + 16;
        const translatedField = isAllBidang 
          ? (isEn ? "COMPREHENSIVE MAP OF ALL SUBJECT FIELDS" : "PETA REKAPITULASI SEMUA BIDANG ILMU")
          : (isEn ? `SUBJECT FIELD: ${translateBidangIlmu(targetCategory, 'en').toUpperCase()}` : `BIDANG ILMU: ${targetCategory.toUpperCase()}`);

        doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
        doc.setFont("times", "bold");
        doc.setFontSize(12);
        doc.text(translatedField, 11, tableTitleY);
        doc.line(11, tableTitleY + 2, 11 + Math.min(188, doc.getTextWidth(translatedField)), tableTitleY + 2);

        let pdfTotalSKS = 0;
        let pdfTotalMutu = 0;

        const tableBody = itemsToPrint.map((item, index) => {
          const sksNum = Number(item.sks) || 0;
          const mutuNum = Number(item.mutu) || 0;
          pdfTotalSKS += sksNum;
          pdfTotalMutu += mutuNum;

          return [
            (index + 1).toString(),
            isEn ? `Sem ${item.semester || 1}` : `Smt ${item.semester || 1}`,
            (item.courseCode || '-').toUpperCase(),
            translateCourseName(item.courseName || '-', targetLang),
            sksNum.toString(),
            item.letterGrade || '-',
            (item.bobot ?? 0).toFixed(2),
            mutuNum.toFixed(2),
            isEn 
              ? (item.ket === 'Tidak Lulus' ? 'FAIL' : 'PASS')
              : (item.ket || 'Lulus')
          ];
        });

        const pdfIP = pdfTotalSKS > 0 ? (pdfTotalMutu / pdfTotalSKS) : 0;
        
        let overallSKS = 0;
        let overallMutu = 0;
        rawSubjectMaps.forEach(m => {
          overallSKS += Number(m.sks) || 0;
          overallMutu += Number(m.mutu) || 0;
        });
        const overallIP = overallSKS > 0 ? (overallMutu / overallSKS) : 0;

        autoTable(doc, {
          startY: tableTitleY + 8,
          head: isEn
            ? [['NO', 'SEM', 'CODE', 'COURSE TITLE', 'CREDITS', 'GRADE', 'GRADE POINT', 'QUALITY POINTS', 'STATUS']]
            : [['NO', 'SMT', 'KODE MK', 'NAMA MATAKULIAH', 'SKS', 'NILAI', 'BOBOT', 'MUTU', 'KET']],
          body: tableBody,
          headStyles: {
            fillColor: PRIMARY_COLOR as any,
            textColor: 255,
            halign: 'center',
            fontStyle: 'bold',
            font: 'times',
            fontSize: 8,
            cellPadding: 3.5
          },
          bodyStyles: {
            textColor: TEXT_DARK as any,
            font: 'times',
            fontSize: 7.5,
            cellPadding: 2.5,
            lineWidth: 0.1,
            lineColor: [100, 100, 100]
          },
          columnStyles: {
            0: { halign: 'center', cellWidth: 10 },
            1: { halign: 'center', cellWidth: 15 },
            2: { halign: 'center', cellWidth: 20 },
            3: { halign: 'left', cellWidth: 70 },
            4: { halign: 'center', cellWidth: 12 },
            5: { halign: 'center', cellWidth: 15 },
            6: { halign: 'center', cellWidth: 15 },
            7: { halign: 'center', cellWidth: 15 },
            8: { halign: 'center', cellWidth: 16 }
          },
          margin: { left: 10, right: 10 }
        });

        const finalYTemp = ((doc as any).lastAutoTable?.finalY || 105) + 8;
        if (finalYTemp > 240) doc.addPage();
        const finalY = (finalYTemp > 240) ? 20 : finalYTemp;
        const currentPage = (doc as any).internal.getNumberOfPages();

        const finalBoxY = drawSummaryBox(finalY - 8, isEn ? [
          { label: "TOTAL FIELD CREDITS", value: String(pdfTotalSKS) },
          { label: "TOTAL FIELD QUALITY POINTS", value: pdfTotalMutu.toFixed(2) },
          { label: "TOTAL COURSES", value: `${itemsToPrint.length} Courses` }
        ] : [
          { label: "TOTAL SKS BIDANG ILMU", value: String(pdfTotalSKS) },
          { label: "TOTAL MUTU BIDANG ILMU", value: pdfTotalMutu.toFixed(2) },
          { label: "TOTAL MATAKULIAH", value: `${itemsToPrint.length} Matakuliah` }
        ], isEn ? [
          { label: isAllBidang ? "Cumulative Map GPA" : "Subject Field GPA", value: pdfIP.toFixed(2) },
          { label: "Overall CGPA", value: overallIP.toFixed(2) }
        ] : [
          { label: isAllBidang ? "IP Kumulatif Peta" : "IP Bidang Ilmu", value: pdfIP.toFixed(2) },
          { label: "IP Kumulatif Total", value: overallIP.toFixed(2) }
        ]);

        doc.setDrawColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
        doc.setLineWidth(0.5);
        if (currentPage > 1) {
          doc.setPage(1);
          doc.rect(7, tableTitleY - 8, 196, 280 - (tableTitleY - 8), 'S');
          doc.setPage(currentPage);
          doc.rect(7, 10, 196, (finalBoxY + 5) - 10, 'S');
        } else {
          doc.rect(7, tableTitleY - 8, 196, (finalBoxY + 5) - (tableTitleY - 8), 'S');
        }

      } else if (type === 'ARSIP_06') {
        // 6. Transkrip Nilai (Kumulatif)
        drawHeader(isEn ? "CUMULATIVE ACADEMIC TRANSCRIPT" : "TRANSKRIP NILAI AKADEMIK KUMULATIF");
        const nextY = drawIdentity();
        
        const courses = (await getCourses(userId)) as any[] || [];
        const allGradesRaw = (await getGrades(userId)) as any[] || [];
        
        const allGrades = allGradesRaw.map(g => {
          if (g.semester) return g;
          const course = courses.find(c => c.id === g.courseId);
          return { ...g, semester: course?.semester };
        }).sort((a, b) => 
          ((a.semester || 0) - (b.semester || 0)) || 
          (a.courseCode || a.courseName || '').localeCompare(b.courseCode || b.courseName || '')
        );

        const tableTitleY = nextY + 16; 
        const transcriptHeading = isEn ? "CUMULATIVE ACADEMIC TRANSCRIPT RECORD" : "INFORMASI NILAI TRANSKRIP";

        doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
        doc.setFont("times", "bold");
        doc.setFontSize(12);
        doc.text(transcriptHeading, 11, tableTitleY);
        doc.line(11, tableTitleY + 2, 11 + doc.getTextWidth(transcriptHeading), tableTitleY + 2);

        autoTable(doc, {
          startY: tableTitleY + 8, 
          head: isEn
            ? [['SEM', 'COURSE CODE', 'COURSE TITLE', 'CREDITS', 'GRADE', 'GRADE POINT', 'QUALITY POINTS', 'STATUS']]
            : [['SMT', 'KODE MK', 'NAMA MATAKULIAH', 'SKS', 'NILAI', 'BOBOT', 'MUTU', 'KET']],
          body: allGrades.map((g) => [
            isEn ? `Sem ${g.semester || '-'}` : `Smt ${g.semester || '-'}`,
            (g.courseCode || g.code || '-').toUpperCase(),
            translateCourseName(g.courseName || g.name || '-', targetLang),
            String(g.sks || 0),
            g.letterGrade || '-',
            (g.point || 0).toFixed(2),
            (g.totalPoint || 0).toFixed(2),
            (g.letterGrade === 'E' || g.point === 0) 
              ? (isEn ? 'FAIL' : 'TL') 
              : (isEn ? 'PASS' : 'LL')
          ]),
          headStyles: { 
            fillColor: PRIMARY_COLOR as any, 
            textColor: 255, 
            halign: 'center', 
            fontStyle: 'bold', 
            font: 'times', 
            fontSize: 7.5, 
            cellPadding: 3 
          },
          bodyStyles: { 
            textColor: TEXT_DARK as any, 
            font: 'times', 
            fontSize: 7, 
            cellPadding: 2, 
            lineWidth: 0.1, 
            lineColor: [100, 100, 100] 
          },
          columnStyles: {
            0: { halign: 'center', cellWidth: 15 },
            1: { halign: 'center', cellWidth: 18 },
            2: { halign: 'left', cellWidth: 70 },
            3: { halign: 'center', cellWidth: 15 },
            4: { halign: 'center', cellWidth: 18 },
            5: { halign: 'center', cellWidth: 18 },
            6: { halign: 'center', cellWidth: 18 },
            7: { halign: 'center', cellWidth: 15 },
          },
          margin: { left: 10, right: 10 }
        });

        const finalY = (doc as any).lastAutoTable?.finalY || 105;
        const totalSksKum = allGrades.reduce((acc, g) => acc + (g.sks || 0), 0);
        const totalMutuKum = allGrades.reduce((acc, g) => acc + (g.totalPoint || 0), 0);
        const ipk = totalSksKum > 0 ? (totalMutuKum / totalSksKum) : 0;

        if (finalY > 230) doc.addPage();
        const summaryY = finalY > 230 ? 20 : finalY + 8;
        const currentPage = (doc as any).internal.getNumberOfPages();

        const finalBoxY = drawSummaryBox(summaryY, isEn ? [
          { label: "TOTAL CUMULATIVE CREDITS", value: String(totalSksKum) },
          { label: "TOTAL CUMULATIVE QUALITY POINTS", value: totalMutuKum.toFixed(2) },
          { label: "DEGREE CLASSIFICATION", value: translatePredikat(ipk, 'en') }
        ] : [
          { label: "TOTAL SKS KUMULATIF", value: String(totalSksKum) },
          { label: "TOTAL MUTU KUMULATIF", value: totalMutuKum.toFixed(2) },
          { label: "PREDIKAT KELULUSAN", value: translatePredikat(ipk, 'id') }
        ], isEn ? [
          { label: "Cumulative GPA (IPK)", value: ipk.toFixed(2) }
        ] : [
          { label: "IP Kumulatif (IPK)", value: ipk.toFixed(2) }
        ]);

        doc.setDrawColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
        doc.setLineWidth(0.5);
        if (currentPage > 1) {
          doc.setPage(1);
          doc.rect(7, tableTitleY - 8, 196, 280 - (tableTitleY - 8), 'S');
          doc.setPage(currentPage);
          doc.rect(7, 10, 196, (finalBoxY + 5) - 10, 'S');
        } else {
          doc.rect(7, tableTitleY - 8, 196, (finalBoxY + 5) - (tableTitleY - 8), 'S');
        }
      }

      addFooterAndFrame(doc);
      
      const fileTitle = isEn ? (
        type === 'ARSIP_01' ? 'Curriculum_Archive' :
        type === 'ARSIP_02' ? 'Tuton_Evaluation_Report' :
        type === 'ARSIP_03' ? 'Exam_UAS_Results' :
        type === 'ARSIP_04' ? 'Semester_Grade_Report' :
        type === 'ARSIP_05' ? 'Subject_Field_Map' : 'Academic_Transcript'
      ) : title.replace(/\s+/g, '_');

      const studentName = (profile?.displayName || (isEn ? 'Student' : 'Mahasiswa')).replace(/\s+/g, '_');
      doc.save(`MyUT_${fileTitle}_${studentName}_${isEn ? 'EN-UK' : 'ID'}.pdf`);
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
      title: language === 'en' ? 'Curriculum Structure' : 'Daftar Kurikulum', 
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
      title: language === 'en' ? 'Exam Schedule & Results' : 'Jadwal & Hasil UAS', 
      cat: 'ARSIP_03', 
      accent: 'text-amber-600', 
      semesters: [1,2,3,4,5,6,7,8] 
    },
    { 
      icon: FileSpreadsheet, 
      title: language === 'en' ? 'Semester Grade Report' : 'Kartu Hasil Studi', 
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
                ? "Official MyUT Document Generation System with Authenticated Digital Watermark" 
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
                        {language === 'en' ? 'Select Term' : 'Pilih Periode'}
                      </label>
                      <div className="relative">
                        <select 
                          value={selectedSemesters[item.cat]}
                          onChange={(e) => setSelectedSemesters({...selectedSemesters, [item.cat]: parseInt(e.target.value)})}
                          className="w-full h-10 pl-3 pr-8 text-xs font-bold bg-white text-slate-900 border border-studelle-emerald/20 rounded-xl appearance-none cursor-pointer focus:outline-none focus:border-studelle-emerald focus:ring-2 focus:ring-studelle-emerald/20 shadow-sm"
                        >
                          {item.semesters.map(i => (
                            <option key={i} value={i} className="bg-white text-slate-900 font-medium">
                              {language === 'en' ? `Term ${i}` : `Semester ${i}`}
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
                          {currentDocLang === 'en' ? 'Download PDF (British EN)' : 'Unduh Dokumen PDF (ID)'}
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
                ? "All documents generated automatically by the MyUT system feature verified digital authenticity markers to guarantee official academic integrity."
                : "Seluruh berkas yang dihasilkan otomatis oleh sistem MyUT Website tersemat tanda tangan digital (e-Sign) terverifikasi untuk menjamin otentisitas dokumen akademik anda."}
            </p>
         </div>
      </div>

      <footer className="pt-6 border-t border-white/5 text-center">
        <p className="text-[11px] font-medium tracking-[0.1em] text-white/20 uppercase">
          MyUT Website — Personal Information Academic System (SIA) © 2026
        </p>
      </footer>
    </div>
  );
};

export default Downloads;

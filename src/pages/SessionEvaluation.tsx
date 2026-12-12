import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/src/components/ui/PageHeader';
import { 
  Plus, 
  Trash2, 
  Edit3,
  GraduationCap, 
  BarChart3,
  Star,
  Loader2,
  Check,
  X,
  FileText
} from 'lucide-react';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLanguage } from '@/src/contexts/LanguageContext';
import { getCourses, addEvaluation, getEvaluations, updateEvaluation, deleteEvaluation } from '@/src/services/firestoreService';
import { cn } from '@/src/lib/utils';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const semesters = [1, 2, 3, 4, 5, 6, 7, 8];

const SessionEvaluation = () => {
  const { userId, profile, user } = useAuth();
  const { language, translateCourseName, translateCourseType, translateCategory } = useLanguage();
  const isEn = language === 'en';
  const [activeSem, setActiveSem] = useState(1);
  const [courses, setCourses] = useState<any[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [semesterEvals, setSemesterEvals] = useState<Record<string, any[]>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  const [editingCell, setEditingCell] = useState<{ id: string | null, session: number, type: string } | null>(null);
  const [editValue, setEditValue] = useState<number | string>('');

  const [formData, setFormData] = useState<{ session: number; type: string; score: number | string }>({
    session: 1,
    type: 'Kehadiran',
    score: ''
  });

  useEffect(() => {
    if (userId) {
      setLoading(true);
      getCourses(userId).then(data => {
        setCourses(data || []);
        setLoading(false);
      });
    }
  }, [userId]);

  const activeCourses = courses.filter(c => c.semester === activeSem);
  const selectedCourse = activeCourses.find(c => c.id === selectedCourseId) || (activeCourses.length > 0 ? activeCourses[0] : null);

  useEffect(() => {
    if (userId && selectedCourse) {
      const unsubscribe = getEvaluations(userId, selectedCourse.id, (data) => {
        setEvaluations(data);
      });
      return () => unsubscribe();
    } else {
      setEvaluations([]);
    }
  }, [userId, selectedCourse]);

  // Listen to all courses in semester for semester average
  useEffect(() => {
    if (userId && activeCourses.length > 0) {
      const unsubs = activeCourses.map(course => 
        getEvaluations(userId, course.id, (data) => {
          setSemesterEvals(prev => ({ ...prev, [course.id]: data }));
        })
      );
      return () => unsubs.forEach(u => u());
    } else {
      setSemesterEvals({});
    }
  }, [userId, activeSem, activeCourses.length]);

  const courseCategory = selectedCourse?.category || 'Non BPro';
  const isBPro = courseCategory === 'BPro';

  useEffect(() => {
    if (isBPro && formData.type !== 'TMK') {
      setFormData(prev => ({ ...prev, type: 'TMK' }));
    }
  }, [isBPro, formData.type]);

  const isTutonAvailable = (session: number, sem: number = activeSem, currentIsBPro: boolean = isBPro, courseName: string = selectedCourse?.name || '') => {
    if (currentIsBPro) return false;
    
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

  const isTMKAvailable = (session: number) => {
    return [3, 5, 7].includes(session);
  };

  const isKehadiranAvailable = (session: number, _sem: number = activeSem, currentIsBPro: boolean = isBPro, _courseName: string = selectedCourse?.name || '') => {
    if (currentIsBPro) return false;
    return [1, 2, 3, 4, 5, 6, 7, 8].includes(session);
  };

  const getScoreFromList = (list: any[], session: number, type: string) => {
    const item = list.find(e => e.session === session && e.type === type);
    return item ? item.score : 0;
  };

  const calculateGrandTotal = (evalsList: any[], sem: number, category: string, courseName: string = '') => {
    const currentIsBPro = category === 'BPro';
    
    if (currentIsBPro) {
      const tmkSessions = [3, 5, 7];
      const tmkSum = tmkSessions.reduce((sum, s) => sum + getScoreFromList(evalsList, s, 'TMK'), 0);
      return tmkSum / 3;
    } else {
      const kehSessions = [1, 2, 3, 4, 5, 6, 7, 8].filter(s => isKehadiranAvailable(s, sem, currentIsBPro, courseName));
      const tutSessions = [1, 2, 3, 4, 5, 6, 7, 8].filter(s => isTutonAvailable(s, sem, currentIsBPro, courseName));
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

  const selectedCourseAvg = calculateGrandTotal(evaluations, activeSem, courseCategory, selectedCourse?.name || '');
  
  const semesterAverage = activeCourses.length > 0 
    ? activeCourses.reduce((sum, c) => sum + calculateGrandTotal(semesterEvals[c.id] || [], activeSem, c.category || '', c.name || ''), 0) / activeCourses.length
    : 0;

  const sessions = [1, 2, 3, 4, 5, 6, 7, 8];

  const calculateSessionAccumulation = (session: number) => {
    if (isBPro) {
      if (!isTMKAvailable(session)) return 0;
      const tmk = getScoreFromList(evaluations, session, 'TMK');
      return tmk / 3;
    } else {
      const keh = getScoreFromList(evaluations, session, 'Kehadiran');
      const tut = getScoreFromList(evaluations, session, 'Tuton');
      const tmk = getScoreFromList(evaluations, session, 'TMK');

      const isKeh = isKehadiranAvailable(session, activeSem, isBPro, selectedCourse?.name || '');
      const isTut = isTutonAvailable(session, activeSem, isBPro, selectedCourse?.name || '');
      const isTmk = isTMKAvailable(session);

      const kehSessions = [1, 2, 3, 4, 5, 6, 7, 8].filter(s => isKehadiranAvailable(s, activeSem, isBPro, selectedCourse?.name || ''));
      const tutSessions = [1, 2, 3, 4, 5, 6, 7, 8].filter(s => isTutonAvailable(s, activeSem, isBPro, selectedCourse?.name || ''));

      const numKeh = kehSessions.length || 8;
      const numTut = tutSessions.length || 8;
      const numTmk = 3;

      let contrib = 0;
      if (isKeh) contrib += (keh * 0.2) / numKeh;
      if (isTut) contrib += (tut * 0.3) / numTut;
      if (isTmk) contrib += (tmk * 0.5) / numTmk;

      return contrib;
    }
  };

  const grandTotal = calculateGrandTotal(evaluations, activeSem, courseCategory, selectedCourse?.name || '');

  const handleDownloadPDF = async () => {
    if (!selectedCourse || !userId) return;
    
    const doc = new jsPDF();
    const PRIMARY_COLOR = [0, 35, 71]; // #002347 Dark Navy
    const TEXT_DARK = [20, 20, 20];

    // Helper to get image as data URL
    const getImageData = (url: string): Promise<string> => {
      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = () => resolve(''); // Fallback to empty if error
        img.src = url;
      });
    };

    const isEn = language === 'en';
    const photoData = await getImageData(profile?.photoURL || user?.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(profile?.displayName || 'U')}&background=064e3b&color=fff`);

    // Header Background
    doc.setFillColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
    doc.rect(0, 0, 210, 36, 'F');

    // Header Text
    doc.setTextColor(255, 209, 0);
    doc.setFont("times", "bold");
    doc.setFontSize(20);
    doc.text("INDONESIA OPEN UNIVERSITY", 105, 18, { align: "center" });

    doc.setFont("times", "bold");
    doc.setFontSize(8);
    doc.text(isEn
      ? "Personal Information Academic System (SIA) - Tuton & Practical Assessment Progress"
      : "Personal Information System Academic (SIA) - Transferred from MyUT Website",
      105, 27, { align: "center" }
    );

    // Identity Section title
    const idTitle = isEn ? "STUDENT ACADEMIC PROFILE" : "IDENTITAS MAHASISWA";
    const titleY = 46; 

    // Identity Content
    const identityLabels = [
      { label: isEn ? "FULL NAME" : "NAMA LENGKAP", value: (profile?.displayName || '-').toUpperCase() },
      { label: isEn ? "STUDENT ID (NIM)" : "NIM / ID SISWA", value: (profile?.nim || '-') },
      { label: isEn ? "FACULTY" : "FAKULTAS", value: (profile?.faculty || (isEn ? 'Not Set' : 'Fakultas Belum Set')) },
      { label: isEn ? "STUDY PROGRAMME" : "PROGRAM STUDI", value: (profile?.programStudy || (isEn ? 'Not Set' : 'Prodi Belum Set')) },
      { label: isEn ? "ACTIVE SEMESTER" : "SEMESTER AKTIF", value: `Semester ${activeSem}` },
      { label: isEn ? "REGIONAL CENTRE" : "UPBJJ-UT DAERAH", value: "MAKASSAR" },
    ];

    const boxStartY = titleY + 4;
    const boxHeight = 48;
    const rowHeight = 6.5;
    const verticalPadding = (boxHeight - ((identityLabels.length - 1) * rowHeight)) / 2;
    const contentStartY = boxStartY + verticalPadding;

    // Dimensions
    const photoBoxWidth = 38;
    const photoBoxX = 10;
    const gap = 5;
    const identityBoxX = photoBoxX + photoBoxWidth + gap;
    const identityBoxWidth = 190 - photoBoxWidth - gap;

    // Draw Boxes
    doc.setDrawColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
    doc.setLineWidth(0.5);
    
    // Photo Box (Left)
    doc.rect(photoBoxX, boxStartY, photoBoxWidth, boxHeight, 'S');

    // Identity Box (Right of photo)
    doc.rect(identityBoxX, boxStartY, identityBoxWidth, boxHeight, 'S');

    // Add Photo to Photo Box with Original Aspect Ratio
    if (photoData) {
      try {
        const props = doc.getImageProperties(photoData);
        const ratio = props.width / props.height;
        let targetW = photoBoxWidth - 6;
        let targetH = targetW / ratio;
        
        if (targetH > boxHeight - 6) {
          targetH = boxHeight - 6;
          targetW = targetH * ratio;
        }
        
        const renderX = photoBoxX + (photoBoxWidth - targetW) / 2;
        const renderY = boxStartY + (boxHeight - targetH) / 2;
        doc.addImage(photoData, 'PNG', renderX, renderY, targetW, targetH, undefined, 'FAST');
      } catch (e) {
        doc.addImage(photoData, 'PNG', photoBoxX + 3, boxStartY + 3, photoBoxWidth - 6, boxHeight - 6, undefined, 'FAST');
      }
    }

    doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
    doc.setFont("times", "bold");
    doc.setFontSize(11);
    doc.text(idTitle, identityBoxX + 4, titleY);
    const idTitleWidth = doc.getTextWidth(idTitle);
    doc.line(identityBoxX + 4, titleY + 1.5, identityBoxX + 4 + idTitleWidth, titleY + 1.5);

    doc.setFontSize(9);
    doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);

    const labelColumnWidth = 40;
    const colonWidth = 3;
    identityLabels.forEach((item, i) => {
      doc.setFont("times", "bold");
      doc.text(item.label, identityBoxX + 4, contentStartY + (i * rowHeight));
      doc.text(":", identityBoxX + 4 + labelColumnWidth, contentStartY + (i * rowHeight));
      doc.setFont("times", "normal");
      
      const maxWidth = identityBoxWidth - labelColumnWidth - colonWidth - 6;
      doc.text(item.value, identityBoxX + 4 + labelColumnWidth + colonWidth, contentStartY + (i * rowHeight), { maxWidth });
    });

    // Content End Y for next section
    const contentEndY = boxStartY + boxHeight;

    // Course Section title
    const sectionTitleY = contentEndY + 12;
    
    doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
    doc.setFont("times", "bold");
    doc.setFontSize(11);
    const courseTitleDisplay = translateCourseName(selectedCourse.name || '', language) || selectedCourse.name;
    const courseHeaderLabel = isEn 
      ? `COURSE MODULE: ${courseTitleDisplay} (${selectedCourse.code})`
      : `MATAKULIAH: ${selectedCourse.name} (${selectedCourse.code})`;
    doc.text(courseHeaderLabel, 12, sectionTitleY);
    doc.line(12, sectionTitleY + 1.5, 12 + doc.getTextWidth(courseHeaderLabel), sectionTitleY + 1.5);

    // Table
    const tableHeaders = isEn
      ? [['SESSION', 'ATTENDANCE (20%)', 'TUTON (30%)', isBPro ? 'TMK (100%)' : 'TMK (50%)', 'SESSION TOTAL']]
      : [['PERTEMUAN', 'KEHADIRAN (20%)', 'TUTON (30%)', isBPro ? 'TMK (100%)' : 'TMK (50%)', 'NILAI SESI']];

    autoTable(doc, {
      startY: sectionTitleY + 6,
      head: tableHeaders,
      body: sessions.map(num => {
        const kehAvail = isKehadiranAvailable(num);
        const tutAvail = isTutonAvailable(num);
        const tmkAvail = isTMKAvailable(num);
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
        fontSize: 9, 
        cellPadding: 3
      },
      bodyStyles: { 
        textColor: TEXT_DARK as any, 
        font: 'times', 
        fontSize: 9, 
        halign: 'center',
        cellPadding: 3,
        lineWidth: 0.1,
        lineColor: [200, 200, 200]
      },
      didParseCell: (data: any) => {
        if (data.section === 'body') {
          const colIndex = data.column.index;
          const sessionNum = data.row.index + 1; // 1..8

          const kehAvail = isKehadiranAvailable(sessionNum);
          const tutAvail = isTutonAvailable(sessionNum);
          const tmkAvail = isTMKAvailable(sessionNum);

          let isNA = false;
          if (colIndex === 1 && !kehAvail) isNA = true;
          if (colIndex === 2 && !tutAvail) isNA = true;
          if (colIndex === 3 && !tmkAvail) isNA = true;
          if (colIndex === 4 && (isBPro ? !tmkAvail : false)) isNA = true;

          if (isNA) {
            data.cell.styles.fillColor = [254, 240, 138]; // Yellow #FEF08A
            data.cell.text = ['']; // Empty text, no 0.0 or dash (-)
          }
        }
      },
      alternateRowStyles: { fillColor: [255, 255, 255] },
      styles: { valign: 'middle' },
      columnStyles: {
        0: { halign: 'left', cellWidth: 42 },
        1: { halign: 'center', cellWidth: 36 },
        2: { halign: 'center', cellWidth: 36 },
        3: { halign: 'center', cellWidth: 36 },
        4: { halign: 'center', cellWidth: 36 },
      },
      margin: { left: 12, right: 12 }
    });

    // Accumulation Box
    const finalY = (doc as any).lastAutoTable.finalY;
    const accumY = finalY + 6;
    doc.setDrawColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
    doc.setLineWidth(0.6);
    doc.setFillColor(248, 250, 252);
    doc.rect(12, accumY, 186, 14, 'DF');
    
    doc.setFont("times", "bold");
    doc.setFontSize(11);
    doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
    const accumLabel = isEn 
      ? `FINAL ACCUMULATED MODULE MARK: ${grandTotal.toFixed(1)}`
      : `AKUMULASI NILAI AKHIR MATAKULIAH: ${grandTotal.toFixed(1)}`;
    doc.text(accumLabel, 105, accumY + 9, { align: "center" });

    // Dynamic Box for Table & Accumulation
    const outerBoxY = sectionTitleY - 6;
    const outerBoxBottom = accumY + 14 + 5;
    const outerBoxHeight = outerBoxBottom - outerBoxY;
    doc.setDrawColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
    doc.setLineWidth(0.5);
    doc.rect(7, outerBoxY, 196, outerBoxHeight, 'S');

    // Footer
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.setFont("times", "normal");
    const now = new Date();
    const dateStr = now.toLocaleDateString(isEn ? 'en-GB' : 'id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const timeStr = now.toLocaleTimeString(isEn ? 'en-GB' : 'id-ID', { hour: '2-digit', minute: '2-digit' });
    const footerMsg = isEn 
      ? `This document was generated automatically via MyUT Website on: ${dateStr} at ${timeStr}`
      : `Dokumen ini dicetak secara otomatis melalui MyUT Website pada: ${dateStr} pukul ${timeStr}`;
    doc.text(footerMsg, 105, 282, { align: "center" });

    const filePrefix = isEn ? 'Evaluation_Report' : 'Laporan_Evaluasi';
    doc.save(`${filePrefix}_${selectedCourse.code}_${profile?.displayName?.replace(/\s+/g, '_')}.pdf`);
  };

  const handleSubmit = async () => {
    if (!userId || !selectedCourse) return;
    
    setSubmitting(true);
    try {
      const numScore = formData.score === '' ? 0 : (Number(formData.score) || 0);
      const existing = evaluations.find(e => e.session === formData.session && e.type === formData.type);
      if (existing) {
        await updateEvaluation(userId, selectedCourse.id, existing.id, { score: numScore });
      } else {
        await addEvaluation(userId, selectedCourse.id, { ...formData, score: numScore });
      }
      setFormData({ ...formData, score: '' });
    } catch (e) {
      console.error(e);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditCell = async () => {
    if (!userId || !selectedCourse || !editingCell) return;
    setSubmitting(true);
    try {
      const numScore = editValue === '' ? 0 : (Number(editValue) || 0);
      if (editingCell.id) {
        await updateEvaluation(userId, selectedCourse.id, editingCell.id, { score: numScore });
      } else {
        await addEvaluation(userId, selectedCourse.id, {
          session: editingCell.session,
          type: editingCell.type,
          score: numScore
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setEditingCell(null);
      setSubmitting(false);
    }
  };

  const getScore = (session: number, type: string) => {
    const evalItem = evaluations.find(e => e.session === session && e.type === type);
    return evalItem ? { id: evalItem.id, score: evalItem.score } : { id: null, score: null };
  };

  return (
    <div className="space-y-12 pb-20 pt-6">
      <PageHeader title={language === 'en' ? "Tuton Evaluation" : "Evaluasi Tuton"} />

      {/* Main Tabs Navigation */}
      <div className="bg-studelle-emerald p-2 rounded-[2rem] border border-white/5 overflow-x-auto no-scrollbar shadow-2xl">
        <div className="flex gap-2 min-w-max p-1">
          {semesters.map((sem) => (
            <button
              key={sem}
              onClick={() => {
                setActiveSem(sem);
                setSelectedCourseId(null);
              }}
              className={cn(
                "px-10 py-4 rounded-2xl text-xs font-bold tracking-widest transition-all duration-300",
                activeSem === sem 
                  ? "bg-studelle-accent text-white shadow-xl scale-105" 
                  : "text-white/30 hover:text-white/60 hover:bg-white/5"
              )}
            >
              {isEn ? `Term ${sem}` : `Semester ${sem}`}
            </button>
          ))}
        </div>
      </div>

      {/* Course List Horizontal */}
      <div className="flex flex-wrap justify-center gap-4">
        {activeCourses.length > 0 ? activeCourses.map((course) => {
          const translatedName = translateCourseName(course.name || '', language);
          return (
            <button
              key={course.id}
              onClick={() => setSelectedCourseId(course.id)}
              className={cn(
                "px-8 py-4 rounded-[1.5rem] border text-xs font-bold tracking-widest transition-all duration-300",
                (selectedCourseId === course.id || (!selectedCourseId && selectedCourse?.id === course.id))
                  ? "bg-studelle-accent text-white border-studelle-accent shadow-xl scale-105"
                  : "bg-white text-studelle-emerald/40 border-studelle-emerald/10 hover:border-studelle-emerald/30 hover:shadow-lg"
              )}
            >
              {translatedName || course.name}
            </button>
          );
        }) : (
          <p className="text-sm font-medium tracking-widest text-white/20 py-4 italic">
            {language === 'en' ? 'No courses registered in this term' : 'Belum ada matakuliah terdaftar di semester ini'}
          </p>
        )}
      </div>

    {selectedCourse ? (
      <div className="grid grid-cols-1 gap-10">
         {/* Analysis Header */}
         <div className="studelle-card p-10 bg-studelle-emerald text-white relative overflow-hidden group border-none">
              <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-8 text-white">
                 <div className="space-y-4">
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 text-[10px] font-bold tracking-wider text-white/40 uppercase">
                          <span className="font-mono">{selectedCourse.code}</span>
                          <span className="opacity-20">|</span>
                          <span className="font-serif italic">{selectedCourse.sks} {language === 'en' ? 'Credits' : 'SKS'}</span>
                          <span className="opacity-20">|</span>
                          <span className="font-serif italic">{translateCourseType(selectedCourse.type)}</span>
                          <span className="opacity-20">|</span>
                          <span className="font-serif italic">{translateCategory(selectedCourse.category)}</span>
                        </div>
                        <h3 className="text-4xl font-serif font-bold tracking-tight leading-none not-italic">
                          {translateCourseName(selectedCourse.name || '', language) || selectedCourse.name}
                        </h3>
                    </div>
                    <button 
                      onClick={handleDownloadPDF}
                      className="bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold tracking-widest px-6 py-3 rounded-xl border border-white/10 transition-all uppercase flex items-center gap-2"
                    >
                      <FileText size={16} />
                      {language === 'en' ? 'Download PDF Report' : 'Unduh Laporan PDF'}
                    </button>
                 </div>
                 
                 <div className="flex items-center gap-10">
                    <div className="text-right">
                       <p className="text-xs font-bold tracking-[0.2em] text-white/30 mb-2 uppercase">
                         {language === 'en' ? 'Est. Final Score' : 'Nilai Akhir Est.'}
                       </p>
                       <p className="text-6xl font-serif font-bold text-studelle-gold tracking-tighter">{selectedCourseAvg.toFixed(1)}</p>
                    </div>
                    <div className="h-16 w-px bg-white/10 hidden md:block" />
                    <div className="text-right">
                       <p className="text-xs font-bold tracking-[0.2em] text-white/30 mb-2 uppercase">
                         {language === 'en' ? 'Term Average' : 'Sem. Avg'}
                       </p>
                       <p className="text-4xl font-serif font-bold text-white tracking-tighter">{semesterAverage.toFixed(1)}</p>
                    </div>
                 </div>
              </div>
              <BarChart3 size={180} className="absolute -bottom-12 -right-12 opacity-5" />
           </div>

           {/* Input Form */}
           <div className="studelle-card p-6 space-y-4 shadow-md">
              <div className="flex items-center gap-3">
                 <div className="w-8 h-8 bg-studelle-emerald text-white rounded-xl flex items-center justify-center shadow">
                    <Plus size={18} />
                 </div>
                 <h3 className="text-lg font-serif font-bold text-studelle-emerald">
                   {language === 'en' ? 'Assessment Score Entry' : 'Log Data Penilaian'}
                 </h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <FieldGroup label={language === 'en' ? (isBPro ? 'Meeting' : 'Session') : 'Sesi'}>
                   <select 
                     value={formData.session}
                     onChange={(e) => setFormData({...formData, session: parseInt(e.target.value)})}
                     className="studelle-input appearance-none bg-white border-studelle-emerald/10 text-xs h-10 py-2 px-3"
                   >
                     {sessions.map(i => (
                       <option key={i} value={i}>
                         {language === 'en' 
                           ? `${isBPro ? 'Meeting' : 'Session'} ${i}` 
                           : `${isBPro ? 'Pertemuan' : 'Sesi'} ${i}`}
                       </option>
                     ))}
                   </select>
                </FieldGroup>
                
                <FieldGroup label={language === 'en' ? 'Component Type' : 'Jenis'}>
                   <select 
                     value={formData.type}
                     onChange={(e) => setFormData({...formData, type: e.target.value})}
                     className="studelle-input appearance-none bg-white border-studelle-emerald/10 text-xs h-10 py-2 px-3"
                   >
                     {!isBPro && <option value="Kehadiran">{language === 'en' ? 'Attendance' : 'Kehadiran'}</option>}
                     {!isBPro && <option value="Tuton">{language === 'en' ? 'Tuton' : 'Tuton'}</option>}
                     <option value="TMK">{language === 'en' ? 'Assignment (TMK)' : 'TMK'}</option>
                   </select>
                </FieldGroup>

                <FieldGroup label={language === 'en' ? 'Mark (0-100)' : 'Nilai (0-100)'}>
                   <input 
                     type="number" 
                     value={formData.score}
                     placeholder="0"
                     onFocus={(e) => e.target.select()}
                     onChange={(e) => {
                       const val = e.target.value;
                       if (val === '') {
                         setFormData({...formData, score: ''});
                       } else {
                         const parsed = parseInt(val, 10);
                         setFormData({...formData, score: isNaN(parsed) ? '' : Math.min(100, Math.max(0, parsed))});
                       }
                     }}
                     className="studelle-input bg-white border-studelle-emerald/10 text-base sm:text-lg font-bold h-10 py-2 px-3 text-slate-900 shadow-sm"
                   />
                </FieldGroup>

                <button 
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="w-full bg-[#002347] text-white hover:bg-[#001933] font-bold text-xs h-10 flex items-center justify-center gap-2 rounded-xl transition-all cursor-pointer shadow-md disabled:opacity-50"
                >
                   {submitting ? <Loader2 size={16} className="animate-spin" /> : <Star size={16} />}
                   <span>{language === 'en' ? 'Save Assessment' : 'Simpan'}</span>
                </button>
              </div>
           </div>

           {/* Performance Board Table */}
           <div className="studelle-card overflow-hidden shadow-lg border border-studelle-emerald/10">
              <div className="p-5 border-b border-studelle-emerald/5 bg-studelle-cream-light/30">
                 <h3 className="text-lg font-serif font-bold text-studelle-emerald leading-none tracking-tight">Performance Board</h3>
                 <p className="text-xs font-medium tracking-wide text-studelle-emerald/50 mt-1">
                   {language === 'en' ? 'Detailed Academic Tutorial Session Breakdown' : 'Detail Evaluasi Sesi Akademik'}
                 </p>
              </div>

              <div className="overflow-x-auto">
                 <table className="w-full text-left border-collapse">
                    <thead>
                       <tr className="bg-studelle-emerald/5 text-studelle-emerald/60 text-[10px] font-bold tracking-wider uppercase border-b border-studelle-emerald/10">
                          <th className="px-4 py-3">{language === 'en' ? (isBPro ? 'MEETING' : 'SESSION') : (isBPro ? 'PERTEMUAN' : 'SESI')}</th>
                          {!isBPro && <th className="px-4 py-3 text-center border-l border-studelle-emerald/5">{language === 'en' ? 'ATTENDANCE (20%)' : 'KEHADIRAN (20%)'}</th>}
                          {!isBPro && <th className="px-4 py-3 text-center border-l border-studelle-emerald/5">{language === 'en' ? 'TUTON (30%)' : 'TUTON (30%)'}</th>}
                          <th className="px-4 py-3 text-center border-l border-studelle-emerald/5">
                            TMK {isBPro ? '(100%)' : '(50%)'}
                          </th>
                          <th className="px-4 py-3 text-center border-l border-studelle-emerald/5 bg-studelle-gold/5">{language === 'en' ? 'WEIGHTED TOTAL' : 'AKUMULASI'}</th>
                          <th className="px-4 py-3 text-right border-l border-studelle-emerald/5">{language === 'en' ? 'ACTIONS' : 'AKSI'}</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-studelle-emerald/5">
                       {sessions.map((num) => {
                          const sessAccum = calculateSessionAccumulation(num);
                          const keh = getScore(num, 'Kehadiran');
                          const tut = getScore(num, 'Tuton');
                          const tmk = getScore(num, 'TMK');

                          const availableKeh = isKehadiranAvailable(num);
                          const availableTut = isTutonAvailable(num);
                          const availableTMK = isTMKAvailable(num);

                          return (
                            <tr key={num} className="group hover:bg-studelle-emerald/[0.01] transition-colors">
                               <td className="px-4 py-3 font-serif font-bold text-xs text-studelle-emerald italic">S{num}</td>
                               
                               {!isBPro && (
                                 <ScoreCell 
                                   session={num}
                                   type="Kehadiran"
                                   scoreObj={keh}
                                   available={availableKeh}
                                   onEdit={() => { setEditingCell({ id: keh.id, session: num, type: 'Kehadiran' }); setEditValue(keh.score !== null && keh.score !== undefined && keh.score !== 0 ? keh.score : ''); }}
                                   isEditing={editingCell?.session === num && editingCell?.type === 'Kehadiran'}
                                   editValue={editValue}
                                   onEditValueChange={setEditValue}
                                   onSave={handleEditCell}
                                   onCancel={() => setEditingCell(null)}
                                 />
                               )}
                               
                               {!isBPro && (
                                 <ScoreCell 
                                   session={num}
                                   type="Tuton"
                                   scoreObj={tut}
                                   available={availableTut}
                                   onEdit={() => { setEditingCell({ id: tut.id, session: num, type: 'Tuton' }); setEditValue(tut.score !== null && tut.score !== undefined && tut.score !== 0 ? tut.score : ''); }}
                                   isEditing={editingCell?.session === num && editingCell?.type === 'Tuton'}
                                   editValue={editValue}
                                   onEditValueChange={setEditValue}
                                   onSave={handleEditCell}
                                   onCancel={() => setEditingCell(null)}
                                 />
                               )}

                               <ScoreCell 
                                 session={num}
                                 type="TMK"
                                 scoreObj={tmk}
                                 available={availableTMK}
                                 onEdit={() => { setEditingCell({ id: tmk.id, session: num, type: 'TMK' }); setEditValue(tmk.score !== null && tmk.score !== undefined && tmk.score !== 0 ? tmk.score : ''); }}
                                 isEditing={editingCell?.session === num && editingCell?.type === 'TMK'}
                                 editValue={editValue}
                                 onEditValueChange={setEditValue}
                                 onSave={handleEditCell}
                                 onCancel={() => setEditingCell(null)}
                               />

                               <td className={cn(
                                  "px-4 py-3 text-center border-l border-studelle-emerald/5",
                                  (isBPro && !availableTMK) ? "bg-yellow-200/90 dark:bg-yellow-300/80" : "bg-studelle-gold/5"
                               )}>
                                  <span className={cn(
                                    "text-base sm:text-lg font-serif font-bold tracking-tight",
                                    sessAccum > 0 ? "text-studelle-accent" : "text-studelle-emerald/20"
                                  )}>
                                    {(isBPro && !availableTMK) ? '' : (sessAccum > 0 ? sessAccum.toFixed(1) : '-')}
                                  </span>
                               </td>

                               <td className="px-4 py-3 text-right border-l border-studelle-emerald/5">
                                  <div className="flex justify-end gap-2 transition-opacity">
                                     <button 
                                       onClick={() => {
                                         const ids = [keh.id, tut.id, tmk.id].filter(id => id);
                                         if (ids.length === 0) return;
                                         if (window.confirm(isEn ? `Delete all records for session ${num}?` : `Hapus semua data untuk sesi ${num}?`)) {
                                           ids.forEach(async (id) => {
                                             if (id) await deleteEvaluation(userId!, selectedCourse.id, id);
                                           });
                                         }
                                       }}
                                       className="p-2 rounded-lg bg-red-50 text-red-500 hover:bg-red-500 hover:text-white transition-all shadow-sm"
                                     >
                                        <Trash2 size={12} />
                                     </button>
                                  </div>
                               </td>
                             </tr>
                          );
                       })}
                       
                       <tr className="bg-studelle-emerald text-white font-serif">
                          <td className="px-4 py-3 text-xs font-bold" colSpan={isBPro ? 2 : 4}>
                            {language === 'en' ? 'GRAND TOTAL FINAL MARK' : 'GRAND TOTAL NILAI AKHIR'}
                          </td>
                          <td className="px-4 py-3 text-center text-lg font-bold text-studelle-gold bg-black/10 border-l border-white/10 tracking-tighter">
                            {grandTotal.toFixed(1)}
                          </td>
                          <td className="px-4 py-3 text-right border-l border-white/10">
                             <Star size={16} className="opacity-30 ml-auto" />
                          </td>
                       </tr>
                    </tbody>
                 </table>
              </div>
           </div>
        </div>
      ) : activeCourses.length > 0 ? (
        <div className="py-20 text-center">
           <Loader2 className="animate-spin mx-auto text-studelle-emerald/20" size={48} />
        </div>
      ) : (
        <div className="py-40 studelle-card text-center space-y-8 shadow-2xl">
           <div className="w-24 h-24 bg-studelle-emerald/5 rounded-[3rem] mx-auto flex items-center justify-center text-studelle-emerald/10">
              <GraduationCap size={64} />
           </div>
           <p className="text-xl font-serif font-medium text-studelle-emerald/30 max-w-md mx-auto">
             {language === 'en'
               ? 'Please configure your courses in the Curriculum menu to begin tracking academic tutorial sessions.'
               : 'Tentukan matakuliah Anda di menu Kurikulum untuk memulai pemantauan sesi akademik.'}
           </p>
        </div>
      )}

      <footer className="pt-12 border-t border-white/5 text-center">
        <p className="text-[11px] font-medium tracking-[0.1em] text-white/20 uppercase">
          MyUT Website — Personal Information Academic System (SIA) © 2026
        </p>
      </footer>
    </div>
  );
};

const ScoreCell = ({ available, scoreObj, onEdit, isEditing, editValue, onEditValueChange, onSave, onCancel }: any) => {
  if (!available) {
    return <td className="px-4 py-3 text-center border-l border-studelle-emerald/5 bg-yellow-200/90 dark:bg-yellow-300/80"></td>;
  }
  if (isEditing) {
    return (
      <td className="px-4 py-3 text-center border-l border-studelle-emerald/5">
         <div className="flex items-center justify-center gap-2">
            <input 
              type="number" 
              value={editValue} 
              placeholder="0"
              onFocus={(e) => e.target.select()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSave();
                if (e.key === 'Escape') onCancel();
              }}
              onChange={(e) => {
                const val = e.target.value;
                if (val === '') {
                  onEditValueChange('');
                } else {
                  const parsed = parseInt(val, 10);
                  onEditValueChange(isNaN(parsed) ? '' : Math.min(100, Math.max(0, parsed)));
                }
              }} 
              className="w-20 h-9 studelle-input text-center p-1 text-base sm:text-lg font-serif font-bold text-slate-900 border-studelle-emerald/20 shadow-sm" 
              autoFocus 
            />
            <button onClick={onSave} className="text-green-500 hover:scale-110"><Check size={16} /></button>
            <button onClick={onCancel} className="text-red-500 hover:scale-110"><X size={16} /></button>
         </div>
      </td>
    );
  }
  return (
    <td className="px-4 py-3 text-center cursor-pointer group/cell border-l border-studelle-emerald/5" onClick={onEdit}>
       <div className="flex items-center justify-center gap-1.5">
          <span className={cn("text-base sm:text-lg font-serif font-bold tracking-tight", scoreObj.score !== null ? "text-studelle-emerald" : "text-studelle-emerald/20")}>{scoreObj.score !== null ? scoreObj.score : '0'}</span>
          <Edit3 size={12} className="text-studelle-accent opacity-0 group-hover/cell:opacity-100 transition-opacity" />
       </div>
    </td>
  );
};

const FieldGroup = ({ label, children }: { label: string, children: React.ReactNode }) => (
  <div className="space-y-2">
     <label className="text-[9px] font-black tracking-widest text-studelle-emerald/40 uppercase ml-2 italic">{label}</label>
     {children}
  </div>
);

export default SessionEvaluation;

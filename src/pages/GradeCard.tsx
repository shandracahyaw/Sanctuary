import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/src/components/ui/PageHeader';
import { 
  FileSpreadsheet, 
  Plus, 
  Star, 
  Award, 
  GraduationCap,
  Trash2,
  Edit2,
  Loader2,
  TrendingUp
} from 'lucide-react';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLanguage } from '@/src/contexts/LanguageContext';
import { subscribeCourses, addGrade, subscribeGrades, deleteGrade, updateGrade } from '@/src/services/firestoreService';
import { cn } from '@/src/lib/utils';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const semesters = [1, 2, 3, 4, 5, 6, 7, 8];

const gradeMapping: { [key: string]: number } = {
  'A': 4.00,
  'A-': 3.50,
  'B': 3.00,
  'B-': 2.50,
  'C': 2.00,
  'C-': 1.50,
  'D': 1.00,
  'E': 0.00
};

const GradeCard = () => {
  const { user, userId, profile } = useAuth();
  const { language, t, translateCourseName } = useLanguage();
  const isEn = language === 'en';
  const [activeSem, setActiveSem] = useState(1);
  const [courses, setCourses] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    courseId: '',
    letterGrade: 'A',
    point: 4.0,
    status: 'Lulus (LL)'
  });
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    if (userId) {
      setLoading(true);
      const unsubCourses = subscribeCourses(userId, (coursesData) => {
        setCourses(coursesData || []);
        setLoading(false);
      });
      const unsubGrades = subscribeGrades(userId, (gradesData) => {
        setGrades(gradesData || []);
        setLoading(false);
      });
      return () => {
        unsubCourses();
        unsubGrades();
      };
    }
  }, [userId]);

  const activeCourses = courses.filter(c => c.semester === activeSem);
  const selectedCourse = courses.find(c => c.id === formData.courseId);
  const activeGrades = grades.filter(g => {
    // Priority 1: Use the semester stored directly with the grade
    if (g.semester === activeSem) return true;
    
    // Priority 2: Fallback to the current course's semester if it exists and g.semester is missing
    if (!g.semester) {
      const course = courses.find(c => c.id === g.courseId);
      return course?.semester === activeSem;
    }
    
    return false;
  }).sort((a, b) => (a.courseCode || a.courseName || '').localeCompare(b.courseCode || b.courseName || ''));

  const handleSubmit = async () => {
    if (!userId || !formData.courseId) return;
    setSubmitting(true);
    try {
      const course = courses.find(c => c.id === formData.courseId);
      if (course) {
        const point = gradeMapping[formData.letterGrade] || 0;
        const gradeData = {
          ...formData,
          courseCode: course.code,
          courseName: course.name,
          sks: course.sks,
          semester: course.semester,
          type: course.type || 'Wajib',
          category: course.category || 'Non BPro',
          point: point,
          totalPoint: course.sks * point
        };
        
        if (editingId) {
          await updateGrade(userId, editingId, gradeData);
        } else {
          await addGrade(userId, gradeData);
        }
        
        resetForm();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      courseId: '',
      letterGrade: 'A',
      point: 4.0,
      status: 'Lulus (LL)'
    });
    setEditingId(null);
  };

  const handleEdit = (grade: any) => {
    setEditingId(grade.id);
    setFormData({
      courseId: grade.courseId,
      letterGrade: grade.letterGrade,
      point: grade.point || gradeMapping[grade.letterGrade] || 0,
      status: grade.status
    });
  };

  const handleDelete = async (gradeId: string) => {
    if (!userId) return;
    try {
      await deleteGrade(userId, gradeId);
    } catch (e) {
      console.error(e);
    }
  };

  const calculateIPS = (sem: number) => {
    const semGrades = grades.filter(g => {
      if (g.semester === sem) return true;
      if (!g.semester) {
        const course = courses.find(c => c.id === g.courseId);
        return course?.semester === sem;
      }
      return false;
    });
    if (semGrades.length === 0) return 0;
    const totalPoints = semGrades.reduce((sum, g) => sum + g.totalPoint, 0);
    const totalSKS = semGrades.reduce((sum, g) => sum + g.sks, 0);
    return totalSKS > 0 ? totalPoints / totalSKS : 0;
  };

  const totalPoints = grades.reduce((sum, g) => sum + g.totalPoint, 0);
  const totalSKS = grades.reduce((sum, g) => sum + g.sks, 0);
  const ipk = totalSKS > 0 ? totalPoints / totalSKS : 0;
  const ips = calculateIPS(activeSem);
  const totalSKSActive = activeGrades.reduce((sum, g) => sum + g.sks, 0);
  const totalMutuActive = activeGrades.reduce((sum, g) => sum + g.totalPoint, 0);

  const [downloadingPDF, setDownloadingPDF] = useState(false);

  const handleDownloadPDF = async () => {
    setDownloadingPDF(true);
    try {
      const doc = new jsPDF();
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

    // Header Background
    doc.setFillColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
    doc.rect(0, 0, 210, 40, 'F'); 

    // Header Text
    doc.setTextColor(255, 209, 0);
    doc.setFont("times", "bold");
    doc.setFontSize(22);
    doc.text("INDONESIA OPEN UNIVERSITY", 105, 20, { align: "center" });

    doc.setFont("times", "bold");
    doc.setFontSize(8);
    doc.text("Personal Information System Academic (SIA) - Transferred from MyUT Website", 105, 30, { align: "center" });

    // Identity Section title
    const idTitle = isEn ? "STUDENT IDENTITY" : "IDENTITAS MAHASISWA";
    const titleY = 58; 
    
    // Identity Content
    const labels = [
      { label: isEn ? "FULL NAME" : "NAMA LENGKAP", value: (profile?.displayName || '-').toUpperCase() },
      { label: isEn ? "STUDENT ID / NIM" : "NIM / ID SISWA", value: (profile?.nim || '-') },
      { label: isEn ? "FACULTY" : "FAKULTAS", value: (profile?.faculty || (isEn ? 'Faculty Not Set' : 'Fakultas Belum Set')) },
      { label: isEn ? "PROGRAMME OF STUDY" : "PROGRAM STUDI", value: (profile?.programStudy || (isEn ? 'Programme Not Set' : 'Prodi Belum Set')) },
      { label: isEn ? "ACTIVE TERM" : "SEMESTER AKTIF", value: String(activeSem) },
      { label: isEn ? "REGIONAL CENTRE" : "UPBJJ-UT DAERAH", value: "MAKASSAR" },
    ];

    const boxStartY = titleY + 5;
    const boxHeight = 55;
    const rowHeight = 7.0;
    const verticalPadding = (boxHeight - ((labels.length - 1) * rowHeight)) / 2;
    const contentStartY = boxStartY + verticalPadding;

    // Dimensions
    const photoBoxWidth = 45;
    const photoBoxX = 7;
    const gap = 5;
    const identityBoxX = photoBoxX + photoBoxWidth + gap;
    const identityBoxWidth = 196 - photoBoxWidth - gap;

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
        // Fallback if getImageProperties fails
        doc.addImage(photoData, 'PNG', photoBoxX + 4, boxStartY + 4, photoBoxWidth - 8, boxHeight - 8, undefined, 'FAST');
      }
    }

    doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
    doc.setFont("times", "bold");
    doc.setFontSize(12);
    doc.text(idTitle, identityBoxX + 4, titleY);
    const idTitleWidth = doc.getTextWidth(idTitle);
    doc.line(identityBoxX + 4, titleY + 2, identityBoxX + 4 + idTitleWidth, titleY + 2);

    doc.setFontSize(10);
    doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);

    const labelColumnWidth = isEn ? 50 : 45;
    const colonWidth = 3;
    labels.forEach((item, i) => {
      doc.setFont("times", "bold");
      doc.text(item.label, identityBoxX + 4, contentStartY + (i * rowHeight));
      doc.text(":", identityBoxX + 4 + labelColumnWidth, contentStartY + (i * rowHeight));
      doc.setFont("times", "normal");
      
      const maxWidth = identityBoxWidth - labelColumnWidth - colonWidth - 8;
      doc.text(item.value, identityBoxX + 4 + labelColumnWidth + colonWidth, contentStartY + (i * rowHeight), { maxWidth });
    });

    // Content End Y for next section
    const contentEndY = boxStartY + boxHeight;

    // Table Header Info
    const tableTitleY = contentEndY + 10; 
    const tableTitleText = isEn 
      ? `ACADEMIC GRADE CARD (KHS) TERM ${activeSem}`
      : `INFORMASI NILAI KHS SEMESTER ${activeSem}`;
    
    doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
    doc.setFont("times", "bold");
    doc.setFontSize(12);
    doc.text(tableTitleText, 11, tableTitleY);
    doc.line(11, tableTitleY + 2, 11 + doc.getTextWidth(tableTitleText), tableTitleY + 2); 
    
    // Prepare data: merge activeCourses with grades to show all courses in sem
    const semGradesForPDF = activeCourses.map(course => {
      const grade = activeGrades.find(g => g.courseId === course.id);
      return {
        code: course.code,
        name: isEn ? (translateCourseName(course.name || '', 'en') || course.name) : course.name,
        sks: course.sks,
        letterGrade: grade?.letterGrade || '-',
        point: grade?.point || 0,
        totalPoint: grade?.totalPoint || 0,
        status: grade?.status || '-'
      };
    }).sort((a, b) => (a.code || '').localeCompare(b.code || ''));

    const tableHeaders = isEn
      ? [['CODE', 'COURSE MODULE', 'CREDITS', 'GRADE', 'POINT', 'QUALITY', 'STATUS']]
      : [['KODE MK', 'MATAKULIAH', 'SKS', 'NILAI', 'BOBOT', 'MUTU', 'KET']];

    // Table
    autoTable(doc, {
      startY: tableTitleY + 10, // Gap ~9mm (1.5 lines)
      head: tableHeaders,
      body: semGradesForPDF.map(g => [
        (g.code || '-').toUpperCase(),
        (g.name || '-'),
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
        cellPadding: 4 // Slightly more padding for header
      },
      bodyStyles: { 
        textColor: TEXT_DARK as any, 
        font: 'times', 
        fontSize: 8,
        cellPadding: 2.5, // Tighter body padding
        lineColor: [100, 100, 100], // Darker borders for better definition
        lineWidth: 0.1
      },
      alternateRowStyles: { fillColor: [255, 255, 255] },
      styles: { 
        valign: 'middle', 
        overflow: 'linebreak',
        lineColor: [100, 100, 100],
        minCellHeight: 0.2
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 22 }, // KODE MK
        1: { halign: 'left', cellWidth: 85 },   // MATAKULIAH
        2: { halign: 'center', cellWidth: 15 }, // SKS
        3: { halign: 'center', cellWidth: 18 }, // NILAI
        4: { halign: 'center', cellWidth: 18 }, // BOBOT
        5: { halign: 'center', cellWidth: 18 }, // MUTU
        6: { halign: 'center', cellWidth: 15 }, // KET
      },
      margin: { left: 9, right: 9 }
    });

    const finalYTemp = ((doc as any).lastAutoTable?.finalY || 105) + 8;
    const tableStartPage = 1;
    if (finalYTemp > 240) doc.addPage();
    const finalY = (finalYTemp > 240) ? 20 : finalYTemp;
    const currentPage = (doc as any).internal.getNumberOfPages();

    // Summary Box
    const boxX = 11;
    const boxW = 188;
    const boxH = 30; // Slightly shorter
    const dividerX = 110;

    // Background for Right Section
    doc.setFillColor(248, 248, 245); // Light beige background
    doc.rect(dividerX, finalY, boxW - (dividerX - boxX), boxH, 'F');

    // Box Border
    doc.setDrawColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
    doc.setLineWidth(0.8);
    doc.rect(boxX, finalY, boxW, boxH, 'S');

    // Divider Line
    doc.setLineWidth(0.2);
    doc.setDrawColor(200, 200, 200);
    doc.line(dividerX, finalY + 5, dividerX, finalY + 25); 

    doc.setFontSize(9);
    doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
    doc.setFont("times", "bold");
    
    // Left stats (Vertical Centering: 3 lines, spacing 6.0 for perfect balance)
    const labelX = 18;
    const colonX = isEn ? 68 : 64;
    const summaryRowHeight = 6.0;
    const startOffset = 11.5; // Optimized starting offset
    
    doc.text(isEn ? "TERM CREDITS" : "TOTAL SKS SEMESTER", labelX, finalY + startOffset);
    doc.text(`: ${totalSKSActive}`, colonX, finalY + startOffset);
    
    doc.text(isEn ? "TERM QUALITY POINTS" : "TOTAL MUTU SEMESTER", labelX, finalY + startOffset + summaryRowHeight);
    doc.text(`: ${totalMutuActive.toFixed(2)}`, colonX, finalY + startOffset + summaryRowHeight);
    
    doc.text(isEn ? "CUMULATIVE CREDITS" : "TOTAL SKS KUMULATIF", labelX, finalY + startOffset + (2 * summaryRowHeight));
    doc.text(`: ${totalSKS}`, colonX, finalY + startOffset + (2 * summaryRowHeight));

    // Right stats (IP) (Vertical Centering: 2 lines, increased font size)
    doc.setFontSize(12);
    const rightRowHeight = 10.0;
    const rightStartOffset = 12.5;

    doc.text(isEn ? `Term ${activeSem} GPA` : `IPS Semester ${activeSem}`, dividerX + 8, finalY + rightStartOffset);
    doc.text(`: ${ips.toFixed(2)}`, dividerX + 48, finalY + rightStartOffset);

    doc.text(isEn ? "Cumulative GPA" : "IP Kumulatif", dividerX + 8, finalY + rightStartOffset + rightRowHeight);
    doc.text(`: ${ipk.toFixed(2)}`, dividerX + 48, finalY + rightStartOffset + rightRowHeight);

    // Dynamic Box for Table & Summary
    const boxBottomY = finalY + boxH + 5;
    doc.setDrawColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
    doc.setLineWidth(0.5);

    if (currentPage > tableStartPage) {
      // Box on first page
      doc.setPage(tableStartPage);
      doc.rect(7, tableTitleY - 8, 196, 280 - (tableTitleY - 8), 'S');
      // Box on current page
      doc.setPage(currentPage);
      doc.rect(7, 10, 196, boxBottomY - 10, 'S');
    } else {
      doc.rect(7, tableTitleY - 8, 196, boxBottomY - (tableTitleY - 8), 'S');
    }

    // Footer
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.setFont("times", "normal");
    const now = new Date();
    const dateStr = isEn
      ? now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      : now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const timeStr = isEn
      ? now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
      : now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const footerText = isEn
      ? `This document was automatically generated via MyUT Website on: ${dateStr} at ${timeStr}`
      : `Dokumen ini dicetak secara otomatis melalui MyUT Website pada: ${dateStr} pukul ${timeStr}`;
    doc.text(footerText, 105, 285, { align: "center" });

    doc.save(isEn 
      ? `GradeCard_Term_${activeSem}_${(profile?.displayName || 'Student').replace(/\s+/g, '_')}.pdf`
      : `KHS_Smt_${activeSem}_${(profile?.displayName || 'Mahasiswa').replace(/\s+/g, '_')}.pdf`);
    } catch (err) {
      console.error("Gagal mencetak KHS:", err);
    } finally {
      setDownloadingPDF(false);
    }
  };

  return (
    <div className="space-y-12 pb-20 pt-6">
      <PageHeader title={isEn ? "Academic Grade Card" : "Kartu Hasil Studi"} />

      {/* Tabs Container */}
      <div className="bg-studelle-emerald p-2 rounded-[2rem] border border-white/5 overflow-x-auto no-scrollbar shadow-2xl">
        <div className="flex gap-2 min-w-max p-1">
          {semesters.map((sem) => (
            <button
              key={sem}
              onClick={() => setActiveSem(sem)}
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="studelle-card p-10 flex flex-col justify-between min-h-[180px] relative overflow-hidden bg-studelle-emerald text-white group border-none shadow-2xl">
           <div className="relative z-10 space-y-2">
              <p className="text-[10px] font-bold tracking-[0.3em] opacity-50">
                {isEn ? 'Term Grade Point Average' : 'Indeks Prestasi Semester'}
              </p>
              <h4 className="text-7xl font-serif font-bold tracking-tighter">{ips.toFixed(2)}</h4>
           </div>
           <div className="absolute top-0 right-0 p-6 opacity-10 transform scale-150 group-hover:rotate-12 transition-transform duration-1000">
              <TrendingUp size={80} />
           </div>
           <div className="relative z-10 w-fit bg-white/10 px-5 py-2 rounded-xl text-[10px] font-bold tracking-widest backdrop-blur-md">
              Status: {ips >= 3.5 ? 'Excellent Performance' : 'Good Progress'}
           </div>
        </div>

        <div className="studelle-card p-10 flex flex-col justify-between min-h-[180px] relative overflow-hidden border-studelle-emerald/10 shadow-xl">
           <div className="space-y-2">
              <p className="text-[10px] font-bold tracking-[0.3em] text-studelle-emerald/50">
                {isEn ? 'Cumulative GPA' : 'IP Kumulatif'}
              </p>
              <h4 className="text-7xl font-serif font-bold text-studelle-emerald tracking-tighter">{ipk.toFixed(2)}</h4>
           </div>
           <div className="absolute top-0 right-0 p-6 opacity-5">
              <Star size={80} />
           </div>
           <div className="w-fit bg-studelle-gold/10 px-5 py-2 rounded-xl text-[10px] font-bold text-studelle-gold tracking-widest">
              {isEn ? 'Centralised Evaluation' : 'Evaluasi Terpusat'}
           </div>
        </div>

        <div className="studelle-card p-10 flex flex-col justify-between min-h-[180px] relative overflow-hidden bg-white/5 shadow-xl border-white/10">
           <div className="space-y-2">
              <p className="text-[10px] font-bold tracking-[0.3em] text-white/50">
                {isEn ? 'Completed Credits' : 'SKS Terselesaikan'}
              </p>
              <h4 className="text-7xl font-serif font-bold text-studelle-gold tracking-tighter">{totalSKS}</h4>
           </div>
           <div className="absolute top-0 right-0 p-6 opacity-10">
              <Award size={80} />
           </div>
           <div className="w-fit bg-white/10 text-white px-5 py-2 rounded-xl text-[10px] font-bold tracking-widest border border-white/10">
              {isEn ? 'Target 144 Credits' : 'Target 144 SKS'}
           </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form Card */}
        <div className="studelle-card p-6 space-y-4 h-fit shadow-md">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-studelle-emerald text-white rounded-xl flex items-center justify-center shadow">
                 <Plus size={18} />
              </div>
              <div>
                 <h3 className="text-lg font-serif font-bold text-studelle-emerald leading-none">
                   {isEn ? 'Record Grade' : 'Input Capaian'}
                 </h3>
                 <p className="text-xs font-medium tracking-wide text-studelle-emerald/50 mt-1">
                   {isEn ? 'Register New Academic Grade' : 'Registrasi Nilai Akademik Baru'}
                 </p>
              </div>
           </div>

           <div className="space-y-4">
              <div className="space-y-1.5">
                 <label className="text-[10px] font-bold uppercase tracking-wider text-studelle-emerald/60">
                   {isEn ? 'Course Module' : 'Matakuliah'}
                 </label>
                 <select 
                   value={formData.courseId}
                   onChange={(e) => setFormData({...formData, courseId: e.target.value})}
                   className="studelle-input appearance-none cursor-pointer bg-white border-studelle-emerald/10 text-xs h-10 py-2 px-3"
                 >
                    <option value="">{isEn ? 'Click to select...' : 'Klik untuk memilih...'}</option>
                    {activeCourses.map(c => (
                      <option key={c.id} value={c.id}>
                        [{c.code}] {isEn ? (translateCourseName(c.name || '', 'en') || c.name) : c.name}
                      </option>
                    ))}
                 </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                 <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-studelle-emerald/60">Grade</label>
                    <select 
                      value={formData.letterGrade}
                      onChange={(e) => setFormData({...formData, letterGrade: e.target.value})}
                      className="studelle-input appearance-none cursor-pointer bg-white border-studelle-emerald/10 text-xs h-10 py-2 px-3"
                    >
                       {Object.keys(gradeMapping).map(g => (
                         <option key={g} value={g}>{g}</option>
                       ))}
                    </select>
                 </div>
                 <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-studelle-emerald/60">
                      {isEn ? 'Grade Point' : 'Nilai Mutu'}
                    </label>
                    <div className="studelle-input bg-studelle-emerald/5 border-none h-10 flex items-center justify-center font-bold text-xs text-studelle-emerald/60">
                       {gradeMapping[formData.letterGrade]?.toFixed(2)}
                    </div>
                 </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                 <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-studelle-emerald/60">
                      {isEn ? 'Credits' : 'Bobot SKS'}
                    </label>
                    <div className="studelle-input bg-studelle-emerald/5 border-none h-10 flex items-center justify-center font-bold text-xs text-studelle-emerald/60">
                       {selectedCourse?.sks || 0}
                    </div>
                 </div>
                 <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-studelle-emerald/60">
                      {isEn ? 'Quality Points' : 'Total Mutu'}
                    </label>
                    <div className="studelle-input bg-studelle-emerald/10 border-none h-10 flex items-center justify-center font-bold text-xs text-studelle-accent">
                       {((selectedCourse?.sks || 0) * (gradeMapping[formData.letterGrade] || 0)).toFixed(2)}
                    </div>
                 </div>
              </div>

              <div className="space-y-1.5">
                 <label className="text-[10px] font-bold uppercase tracking-wider text-studelle-emerald/60">
                   {isEn ? 'Passing Status' : 'Status Kelulusan'}
                 </label>
                 <select 
                   value={formData.status}
                   onChange={(e) => setFormData({...formData, status: e.target.value})}
                   className="studelle-input appearance-none cursor-pointer bg-white border-studelle-emerald/10 text-xs h-10 py-2 px-3"
                 >
                    <option value="Lulus (LL)">{isEn ? 'Passed (LL)' : 'Lulus (LL)'}</option>
                    <option value="Tidak Lulus (TL)">{isEn ? 'Failed (TL)' : 'Tidak Lulus (TL)'}</option>
                 </select>
              </div>

              <button 
                onClick={handleSubmit}
                disabled={submitting || !formData.courseId}
                className="w-full bg-[#002347] text-white hover:bg-[#001933] font-bold text-xs h-10 flex items-center justify-center gap-2 rounded-xl transition-all cursor-pointer shadow-md disabled:opacity-50"
              >
                 {submitting ? (
                   <Loader2 size={16} className="animate-spin" />
                 ) : (
                   editingId ? (isEn ? "Update Grade" : "Perbarui Capaian") : (isEn ? "Save Grade" : "Simpan Capaian")
                 )}
              </button>
              {editingId && (
                <button 
                  onClick={resetForm}
                  className="w-full text-[10px] font-bold tracking-widest text-studelle-emerald/50 uppercase hover:text-studelle-emerald transition-colors"
                >
                  {isEn ? 'Cancel Edit' : 'Batal Edit'}
                </button>
              )}
           </div>
        </div>

        {/* Table Card */}
        <div className="lg:col-span-2 space-y-4">
           <div className="studelle-card shadow-md border-studelle-emerald/10 overflow-hidden">
              <div className="p-5 bg-studelle-emerald/[0.01] border-b border-studelle-emerald/5 flex justify-between items-center">
                 <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-studelle-emerald/5 rounded-xl flex items-center justify-center text-studelle-emerald shadow-inner">
                       <FileSpreadsheet size={20} />
                    </div>
                    <div>
                       <h3 className="text-lg font-serif font-bold text-studelle-emerald leading-none">
                         {isEn ? `Term ${activeSem}` : `Semester ${activeSem}`}
                       </h3>
                       <p className="text-xs font-medium tracking-wide text-studelle-emerald/50 mt-1">
                         {isEn ? 'Integrated Academic System Verification' : 'Verifikasi Sistem Akademik Terintegrasi'}
                       </p>
                    </div>
                 </div>
                 <div className="bg-studelle-emerald text-white px-4 py-2 rounded-xl text-[10px] font-bold tracking-wider shadow-sm flex items-center gap-3">
                    <span>{totalSKSActive} {isEn ? 'Credits Processed' : 'SKS Terproses'}</span>
                    <div className="w-px h-3 bg-white/20" />
                    <button 
                      onClick={handleDownloadPDF} 
                      disabled={downloadingPDF} 
                      className="hover:text-studelle-gold transition-colors uppercase disabled:opacity-50 flex items-center gap-1 cursor-pointer"
                    >
                      {downloadingPDF ? <Loader2 size={12} className="animate-spin" /> : null}
                      {downloadingPDF ? (isEn ? 'Processing...' : 'Memproses...') : (isEn ? 'Print' : 'Cetak')}
                    </button>
                 </div>
              </div>

              <div className="overflow-x-auto scrollbar-thin scrollbar-thumb-studelle-emerald/10">
                 <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="border-b border-studelle-emerald/10 text-studelle-emerald/60 text-[10px] font-bold tracking-wider uppercase bg-studelle-emerald/5">
                           <th className="px-4 py-3">{isEn ? 'CODE' : 'KODE'}</th>
                           <th className="px-4 py-3">{isEn ? 'COURSE MODULE' : 'MATAKULIAH'}</th>
                           <th className="px-4 py-3 text-center">{isEn ? 'CREDITS' : 'SKS'}</th>
                           <th className="px-4 py-3 text-center">{isEn ? 'GRADE' : 'NILAI'}</th>
                           <th className="px-4 py-3 text-center">{isEn ? 'POINT' : 'BOBOT'}</th>
                           <th className="px-4 py-3 text-center">{isEn ? 'QUALITY' : 'MUTU'}</th>
                           <th className="px-4 py-3 text-center">{isEn ? 'STATUS' : 'KET'}</th>
                           <th className="px-4 py-3 text-right">{isEn ? 'ACTIONS' : 'AKSI'}</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-studelle-emerald/5">
                       {activeGrades.length > 0 ? (
                         activeGrades.map((grade) => (
                           <tr key={grade.id} className="group hover:bg-studelle-emerald/[0.01] transition-colors">
                              <td className="px-4 py-3">
                                 <p className="text-xs font-bold text-studelle-emerald/70 uppercase">{grade.courseCode || '-'}</p>
                              </td>
                              <td className="px-4 py-3">
                                 <div className="flex items-center gap-1.5 flex-wrap">
                                   <p className="text-xs font-serif font-bold text-studelle-emerald">
                                     {isEn ? (translateCourseName(grade.courseName || '', 'en') || grade.courseName) : grade.courseName}
                                   </p>
                                   {(grade.courseName?.toLowerCase().includes('revisi') || grade.isRevisi) && (
                                     <span className="text-[9px] font-sans font-extrabold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 uppercase tracking-tight">
                                       {isEn ? 'Revised Version' : 'Versi Revisi'}
                                     </span>
                                   )}
                                 </div>
                              </td>
                              <td className="px-4 py-3 text-center text-xs font-bold text-studelle-emerald/60">{grade.sks}</td>
                              <td className="px-4 py-3 text-center">
                                 <span className="text-sm font-serif font-bold text-studelle-accent">{grade.letterGrade}</span>
                              </td>
                              <td className="px-4 py-3 text-center">
                                 <p className="text-xs font-semibold text-studelle-emerald/70">{grade.point?.toFixed(2)}</p>
                              </td>
                              <td className="px-4 py-3 text-center">
                                 <p className="text-xs font-semibold text-studelle-gold">{grade.totalPoint?.toFixed(2)}</p>
                              </td>
                              <td className="px-4 py-3 text-center">
                                 <span className={cn(
                                   "text-[9px] font-bold px-2 py-0.5 rounded-full tracking-wider uppercase border",
                                   grade.status?.includes('TL') 
                                     ? "bg-red-50 text-red-500 border-red-100" 
                                     : "bg-studelle-emerald text-white border-studelle-emerald"
                                 )}>
                                   {grade.status?.includes('TL') ? (isEn ? 'FAIL' : 'TL') : (isEn ? 'PASS' : 'LL')}
                                 </span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                 <div className="flex justify-end gap-1.5 transition-all">
                                    <button 
                                      onClick={() => handleEdit(grade)}
                                      title={isEn ? "Edit Grade" : "Edit Nilai"}
                                      className="w-7 h-7 rounded-lg bg-studelle-emerald/5 flex items-center justify-center text-studelle-emerald/60 hover:text-studelle-gold hover:bg-white transition-all shadow-sm border border-transparent hover:border-studelle-gold/20 cursor-pointer"
                                    >
                                       <Edit2 size={14} />
                                    </button>
                                    <button 
                                      onClick={() => {
                                        if(window.confirm(isEn ? 'Delete this grade record?' : 'Hapus rincian nilai ini?')) {
                                          handleDelete(grade.id);
                                        }
                                      }}
                                      title={isEn ? "Delete Grade" : "Hapus Nilai"}
                                      className="w-7 h-7 rounded-lg bg-studelle-emerald/5 flex items-center justify-center text-studelle-emerald/60 hover:text-red-500 hover:bg-white transition-all shadow-sm border border-transparent hover:border-red-100 cursor-pointer"
                                    >
                                       <Trash2 size={14} />
                                    </button>
                                 </div>
                              </td>
                           </tr>
                         ))
                       ) : (
                         <tr>
                            <td colSpan={8} className="px-12 py-40 text-center space-y-8">
                               <div className="w-24 h-24 bg-studelle-emerald/5 rounded-[3rem] mx-auto flex items-center justify-center text-studelle-emerald/10 shadow-inner">
                                  <GraduationCap size={48} />
                               </div>
                               <p className="text-xl font-serif font-medium text-studelle-emerald/40">
                                 {isEn ? `No grade details recorded for Term ${activeSem}.` : `Belum ada rincian nilai di Semester ${activeSem}.`}
                               </p>
                            </td>
                         </tr>
                       )}
                    </tbody>
                 </table>
              </div>
           </div>
        </div>
      </div>

      <footer className="pt-12 border-t border-white/5 text-center">
        <p className="text-[11px] font-medium tracking-[0.1em] text-white/20">
          MyUT Website — Personal Information Academic System (SIA) © 2026
        </p>
      </footer>
    </div>
  );
};

export default GradeCard;

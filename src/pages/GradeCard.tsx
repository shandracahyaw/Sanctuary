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
import { cn, resolveProfilePhotoUrl } from '@/src/lib/utils';
import jsPDF from 'jspdf';
import {
  drawUTHeader,
  drawUTIdentityCard,
  drawUTSummaryStrip,
  drawUTSignature,
  finalizeUTPdfChrome,
  formatFacultyDisplay,
  formatStudyProgramDisplay,
  formatUTSemesterDisplay,
  formatUTSignatureDate,
  prepareUTPdfAssets,
  runUTAutoTable,
} from '@/src/lib/utPdfTemplate';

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
      const studentName = profile?.displayName || user?.displayName || '-';
      const { logoDataUrl, photoDataUrl } = await prepareUTPdfAssets(
        resolveProfilePhotoUrl(profile, user),
        studentName
      );

      drawUTHeader(doc, {
        universityTitle: isEn ? 'CYBER UNIVERSITY OF INDONESIA' : 'UNIVERSITAS TERBUKA',
        docTitle: isEn ? 'SEMESTER GRADE REPORT (KHS)' : 'KARTU HASIL STUDI (KHS)',
        subtitle: isEn
          ? `Semester ${activeSem} Academic Performance Summary`
          : `Rekapitulasi Hasil Studi Semester ${activeSem}`,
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
          { label: 'Semester', value: formatUTSemesterDisplay(activeSem) },
        ],
        44,
        photoDataUrl
      );

      const semGradesForPDF = activeCourses
        .map((course) => {
          const grade = activeGrades.find((g) => g.courseId === course.id);
          return {
            code: course.code,
            name: isEn ? translateCourseName(course.name || '', 'en') || course.name : course.name,
            sks: course.sks,
            letterGrade: grade?.letterGrade || '-',
            point: grade?.point || 0,
            totalPoint: grade?.totalPoint || 0,
          };
        })
        .sort((a, b) => (a.code || '').localeCompare(b.code || ''));

      const tableHeaders = isEn
        ? [['No', 'Code', 'Course Title', 'Credits', 'Grade', 'Grade Pt', 'Quality Pts']]
        : [['No', 'Kode MK', 'Nama Mata Kuliah', 'SKS', 'Nilai', 'Bobot', 'Mutu']];

      const bodyRows = semGradesForPDF.map((g, idx) => [
        String(idx + 1),
        (g.code || '-').toUpperCase(),
        g.name || '-',
        String(g.sks || 0),
        g.letterGrade || '-',
        (g.point || 0).toFixed(2),
        (g.totalPoint || 0).toFixed(2),
      ]);

      runUTAutoTable(doc, {
        startY: cardEndY + 6,
        head: tableHeaders,
        body: bodyRows,
        columnStyles: {
          0: { halign: 'center', cellWidth: 11 },
          1: { halign: 'center', cellWidth: 24 },
          2: { halign: 'left', cellWidth: 77 },
          3: { halign: 'center', cellWidth: 15 },
          4: { halign: 'center', cellWidth: 15, fontStyle: 'bold' },
          5: { halign: 'right', cellWidth: 19 },
          6: { halign: 'right', cellWidth: 21 },
        },
      });

      const tableEndY = (doc as any).lastAutoTable?.finalY || cardEndY + 40;
      const stripEndY = drawUTSummaryStrip(doc, tableEndY + 5, [
        {
          label: isEn ? 'TOTAL CREDITS (SEM / CUM)' : 'TOTAL SKS (SMT / KUM)',
          value: isEn ? `${totalSKSActive} / ${totalSKS} Credits` : `${totalSKSActive} / ${totalSKS} SKS`,
          size: 'normal',
          weightRatio: 1.05,
        },
        {
          label: isEn ? 'QUALITY POINTS (SEM / CUM)' : 'TOTAL MUTU (SMT / KUM)',
          value: `${totalMutuActive.toFixed(2)} / ${totalPoints.toFixed(2)}`,
          size: 'normal',
          weightRatio: 1.15,
        },
        {
          label: isEn ? `SEMESTER ${activeSem} GPA (IPS)` : `IPS SEMESTER ${activeSem}`,
          value: ips.toFixed(2),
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
        dateStr: formatUTSignatureDate(isEn),
        roleLabel: isEn ? 'Student,' : 'Mahasiswa,',
        name: studentName,
        nim: profile?.nim || '-',
        startY: stripEndY + 13,
      });

      finalizeUTPdfChrome(doc);

      doc.save(
        isEn
          ? `Grade_Report_Semester_${activeSem}_${(profile?.nim || studentName || 'Student').replace(/\s+/g, '_')}.pdf`
          : `KHS_Semester_${activeSem}_${(profile?.nim || studentName || 'Mahasiswa').replace(/\s+/g, '_')}.pdf`
      );
    } catch (err) {
      console.error('Gagal mencetak KHS:', err);
    } finally {
      setDownloadingPDF(false);
    }
  };

  return (
    <div className="space-y-12 pb-20 pt-6">
      <PageHeader title={isEn ? "Semester Grade Report (KHS)" : "Kartu Hasil Studi"} />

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
              {`Semester ${sem}`}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="studelle-card p-10 flex flex-col justify-between min-h-[180px] relative overflow-hidden bg-studelle-emerald text-white group border-none shadow-2xl">
           <div className="relative z-10 space-y-2">
              <p className="text-[10px] font-bold tracking-[0.3em] opacity-50">
                {isEn ? 'Semester GPA (IPS)' : 'Indeks Prestasi Semester'}
              </p>
              <h4 className="text-7xl font-serif font-bold tracking-tighter">{ips.toFixed(2)}</h4>
           </div>
           <div className="absolute top-0 right-0 p-6 opacity-10 transform scale-150 group-hover:rotate-12 transition-transform duration-1000">
              <TrendingUp size={80} />
           </div>
           <div className="relative z-10 w-fit bg-white/10 px-5 py-2 rounded-xl text-[10px] font-bold tracking-widest backdrop-blur-md">
              Status: {isEn ? (ips >= 3.5 ? 'Excellent Performance' : 'Good Progress') : (ips >= 3.5 ? 'Prestasi Sangat Baik' : 'Kemajuan Baik')}
           </div>
        </div>

        <div className="studelle-card p-10 flex flex-col justify-between min-h-[180px] relative overflow-hidden border-studelle-emerald/10 shadow-xl">
           <div className="space-y-2">
              <p className="text-[10px] font-bold tracking-[0.3em] text-studelle-emerald/50">
                {isEn ? 'Cumulative GPA (CGPA)' : 'IP Kumulatif'}
              </p>
              <h4 className="text-7xl font-serif font-bold text-studelle-emerald tracking-tighter">{ipk.toFixed(2)}</h4>
           </div>
           <div className="absolute top-0 right-0 p-6 opacity-5">
              <Star size={80} />
           </div>
           <div className="w-fit bg-studelle-gold/10 px-5 py-2 rounded-xl text-[10px] font-bold text-studelle-gold tracking-widest">
              {isEn ? 'Centralised Assessment' : 'Evaluasi Terpusat'}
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
                   {isEn ? 'Register Academic Grade' : 'Registrasi Nilai Akademik Baru'}
                 </p>
              </div>
           </div>

           <div className="space-y-4">
              <div className="space-y-1.5">
                 <label className="text-[10px] font-bold uppercase tracking-wider text-studelle-emerald/60">
                   {isEn ? 'Course' : 'Matakuliah'}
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
                   {isEn ? 'Pass Status' : 'Status Kelulusan'}
                 </label>
                 <select 
                   value={formData.status}
                   onChange={(e) => setFormData({...formData, status: e.target.value})}
                   className="studelle-input appearance-none cursor-pointer bg-white border-studelle-emerald/10 text-xs h-10 py-2 px-3"
                 >
                    <option value="Lulus (LL)">{isEn ? 'Pass (LL)' : 'Lulus (LL)'}</option>
                    <option value="Tidak Lulus (TL)">{isEn ? 'Fail (TL)' : 'Tidak Lulus (TL)'}</option>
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
                         {`Semester ${activeSem}`}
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
                           <th className="px-4 py-3">{isEn ? 'COURSE TITLE' : 'MATAKULIAH'}</th>
                           <th className="px-4 py-3 text-center">{isEn ? 'CREDITS' : 'SKS'}</th>
                           <th className="px-4 py-3 text-center">{isEn ? 'GRADE' : 'NILAI'}</th>
                           <th className="px-4 py-3 text-center">{isEn ? 'GRADE PT' : 'BOBOT'}</th>
                           <th className="px-4 py-3 text-center">{isEn ? 'QUALITY PTS' : 'MUTU'}</th>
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
                                 {isEn ? `No grade records for Semester ${activeSem}.` : `Belum ada rincian nilai di Semester ${activeSem}.`}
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
          MyUT — {isEn ? 'Academic Information System (SIA)' : 'Sistem Informasi Akademik (SIA)'} © 2026
        </p>
      </footer>
    </div>
  );
};

export default GradeCard;

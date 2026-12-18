import React, { useEffect, useState } from 'react';
import { Award, GraduationCap, FileText, Star, Loader2, Search, Filter, Edit3, Trash2, X, Check } from 'lucide-react';
import { PageHeader } from '@/src/components/ui/PageHeader';
import { cn, resolveProfilePhotoUrl } from '@/src/lib/utils';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLanguage } from '@/src/contexts/LanguageContext';
import { subscribeGrades, deleteGrade, updateGrade, subscribeCourses } from '@/src/services/firestoreService';
import jsPDF from 'jspdf';
import {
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

const semesters = [1, 2, 3, 4, 5, 6, 7, 8];

const Transcript = () => {
  const { profile, user, userId } = useAuth();
  const { language, t, translateCourseName } = useLanguage();
  const [grades, setGrades] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSemester, setSelectedSemester] = useState<number | 'all'>('all');

  useEffect(() => {
    if (userId) {
      setLoading(true);
      const unsubCourses = subscribeCourses(userId, (coursesData) => {
        setCourses(coursesData || []);
      });
      const unsubGrades = subscribeGrades(userId, (data) => {
        setGrades((data || []));
        setLoading(false);
      });
      return () => {
        unsubCourses();
        unsubGrades();
      };
    }
  }, [userId]);

  const getFullGrades = () => {
    return grades.map(g => {
      if (g.semester) return g;
      const course = courses.find(c => c.id === g.courseId || c.code === g.courseCode);
      return { ...g, semester: course?.semester };
    }).sort((a: any, b: any) => 
      ((a.semester || 0) - (b.semester || 0)) || 
      (a.courseCode || a.courseName || '').localeCompare(b.courseCode || b.courseName || '')
    );
  };

  const allFullGrades = getFullGrades();

  const handleDelete = async (id: string) => {
    if (!userId || !window.confirm(language === 'en' ? 'Delete this grade record?' : 'Hapus rincian nilai ini?')) return;
    try {
      await deleteGrade(userId, id);
    } catch (e) {
      console.error(e);
    }
  };

  const startEdit = (grade: any) => {
    setEditingId(grade.id);
    setEditFormData({ ...grade });
  };

  const handleUpdate = async () => {
    if (!userId || !editingId || !editFormData) return;
    setSubmitting(true);
    
    try {
      // Recalculate based on grade
      const point = gradeMapping[editFormData.letterGrade] || 0;
      const updatedData = {
        ...editFormData,
        point: point,
        totalPoint: (editFormData.sks || 0) * point
      };

      await updateGrade(userId, editingId, updatedData);
      setEditingId(null);
      setEditFormData(null);
    } catch (e) {
      console.error(e);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredGrades = allFullGrades.filter(g => {
    const matchSearch = (g.courseName || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
                      (g.courseCode || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchSem = selectedSemester === 'all' || g.semester === selectedSemester;
    return matchSearch && matchSem;
  });

  const totalPoints = filteredGrades.reduce((sum, g) => sum + g.totalPoint, 0);
  const totalSKS = filteredGrades.reduce((sum, g) => sum + g.sks, 0);
  const ipk = totalSKS > 0 ? (totalPoints / totalSKS).toFixed(2) : "0.00";
  const semestersCount = new Set(grades.map(g => g.semester)).size || profile?.semester || 1;

  const getPredikat = (ipk: number) => {
    if (language === 'en') {
      if (ipk >= 3.51) return "FIRST CLASS HONOURS (DISTINCTION)";
      if (ipk >= 3.01) return "UPPER SECOND CLASS HONOURS (2:1)";
      if (ipk >= 2.76) return "LOWER SECOND CLASS HONOURS (2:2)";
      if (ipk >= 2.00) return "THIRD CLASS / PASS";
      return "FAIL";
    }
    if (ipk >= 3.51) return "DENGAN PUJIAN (CUMLAUDE)";
    if (ipk >= 3.01) return "SANGAT MEMUASKAN";
    if (ipk >= 2.76) return "MEMUASKAN";
    if (ipk >= 2.00) return "CUKUP";
    return "KURANG";
  };

  const [downloadingPDF, setDownloadingPDF] = useState(false);

  const handleDownloadPDF = async () => {
    setDownloadingPDF(true);
    try {
      const isEn = language === 'en';
      const doc = new jsPDF();
      const studentName = profile?.displayName || user?.displayName || '-';
      const { logoDataUrl, photoDataUrl } = await prepareUTPdfAssets(
        resolveProfilePhotoUrl(profile, user),
        studentName
      );
      const fullGradesForPDF = getFullGrades();
      const activeSem =
        profile?.semester ||
        (fullGradesForPDF.length > 0 ? Math.max(...fullGradesForPDF.map((g) => Number(g.semester) || 1)) : 1);

      drawUTHeader(doc, {
        universityTitle: isEn ? 'INDONESIA OPEN UNIVERSITY' : 'UNIVERSITAS TERBUKA',
        docTitle: isEn ? 'ACADEMIC TRANSCRIPT' : 'TRANSKRIP NILAI AKADEMIK',
        subtitle: isEn
          ? 'Cumulative Study Achievement Record'
          : 'Rekapitulasi Hasil Studi Kumulatif Seluruh Semester',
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
          { label: isEn ? 'Regional Off.' : 'UT Daerah', value: 'UT Makassar' },
          {
            label: isEn ? 'Scope' : 'Cakupan',
            value: isEn ? `All Terms (Up to Term ${activeSem})` : `Semua Semester (s.d. Smt ${activeSem})`,
          },
        ],
        44,
        photoDataUrl
      );

      const tPoints = fullGradesForPDF.reduce((sum, g) => {
        const sksVal = Number(g.sks) || 0;
        const pointVal = Number(g.point) || 0;
        const tp = Number(g.totalPoint) || sksVal * pointVal;
        return sum + tp;
      }, 0);
      const tSks = fullGradesForPDF.reduce((sum, g) => sum + (Number(g.sks) || 0), 0);
      const tIpk = tSks > 0 ? tPoints / tSks : 0;

      const tableHeaders = isEn
        ? [['No', 'Term', 'Code', 'Course Title', 'SKS', 'Grade', 'Point', 'Quality', 'Status']]
        : [['No', 'Smt', 'Kode MK', 'Nama Mata Kuliah', 'SKS', 'Nilai', 'Bobot', 'Mutu', 'Ket']];

      const bodyRows = fullGradesForPDF.map((g, idx) => {
        const sksVal = Number(g.sks) || 0;
        const pointVal = Number(g.point) || 0;
        const totalPointVal = Number(g.totalPoint) || sksVal * pointVal;
        const rawName = g.courseName || g.name || '-';
        const displayName = translateCourseName(rawName, language) || rawName;
        const isFail = g.letterGrade === 'E' || pointVal === 0;
        const statusText = isEn ? (isFail ? 'FAIL' : 'PASS') : isFail ? 'TL' : 'LL';

        return [
          String(idx + 1),
          isEn ? `T-${g.semester || '-'}` : `Smt ${g.semester || '-'}`,
          (g.courseCode || g.code || '-').toUpperCase(),
          displayName,
          String(sksVal),
          g.letterGrade || '-',
          pointVal.toFixed(2),
          totalPointVal.toFixed(2),
          statusText,
        ];
      });

      const summaryRowIdx = bodyRows.length;
      bodyRows.push([
        '',
        '',
        '',
        isEn
          ? `Cumulative Total  (CGPA: ${tIpk.toFixed(2)})`
          : `Total Kumulatif  (IPK: ${tIpk.toFixed(2)})`,
        String(tSks),
        '',
        '',
        tPoints.toFixed(2),
        `${fullGradesForPDF.length} ${isEn ? 'Mod.' : 'MK'}`,
      ]);

      runUTAutoTable(doc, {
        startY: cardEndY + 6,
        head: tableHeaders,
        body: bodyRows,
        headStyles: { fontSize: 8 },
        bodyStyles: { fontSize: 7.8, cellPadding: { top: 2.3, bottom: 2.3, left: 2, right: 2 } },
        columnStyles: {
          0: { halign: 'center', cellWidth: 9 },
          1: { halign: 'center', cellWidth: 14 },
          2: { halign: 'center', cellWidth: 22 },
          3: { halign: 'left', cellWidth: 68 },
          4: { halign: 'center', cellWidth: 12 },
          5: { halign: 'center', cellWidth: 13, fontStyle: 'bold' },
          6: { halign: 'right', cellWidth: 14 },
          7: { halign: 'right', cellWidth: 15 },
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
      const predikat = getPredikat(tIpk);
      const stripEndY = drawUTSummaryStrip(doc, tableEndY + 5, [
        {
          label: isEn ? 'CUMULATIVE CREDITS' : 'TOTAL SKS KUMULATIF',
          value: `${tSks} SKS`,
        },
        {
          label: isEn ? 'TOTAL QUALITY POINTS' : 'TOTAL MUTU KUMULATIF',
          value: tPoints.toFixed(2),
        },
        {
          label: isEn ? 'DEGREE CLASSIFICATION' : 'PREDIKAT KELULUSAN',
          value: predikat,
        },
        {
          label: isEn ? 'CUMULATIVE GPA (IPK)' : 'IP KUMULATIF (IPK)',
          value: tIpk.toFixed(2),
          highlight: true,
        },
      ]);

      drawUTSignature(doc, {
        city: 'Makassar',
        dateStr: formatUTSignatureDate(isEn),
        roleLabel: isEn ? 'Undergraduate Student,' : 'Mahasiswa,',
        name: studentName,
        nim: profile?.nim || '-',
        startY: stripEndY + 13,
      });

      finalizeUTPdfChrome(doc);

      const filePrefix = isEn ? 'Transcript' : 'Transkrip_Nilai';
      doc.save(`${filePrefix}_${(profile?.nim || studentName || 'Student').replace(/\s+/g, '_')}.pdf`);
    } catch (err) {
      console.error('Gagal mencetak transkrip:', err);
    } finally {
      setDownloadingPDF(false);
    }
  };

  return (
    <div className="space-y-12 pb-20 pt-6">
      <PageHeader title="Transkrip Akademik" />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="studelle-card p-10 flex flex-col justify-between min-h-[180px] relative overflow-hidden bg-studelle-emerald text-white group shadow-2xl border-none">
           <div className="relative z-10 space-y-2">
              <p className="text-[10px] font-bold tracking-[0.3em] opacity-50 uppercase">
                {language === 'en' ? 'Cumulative GPA' : 'Indeks Prestasi Kumulatif'}
              </p>
              <h4 className="text-7xl font-serif font-bold tracking-tighter">{ipk}</h4>
           </div>
           <div className="absolute top-0 right-0 p-6 opacity-10 transform scale-150 group-hover:rotate-12 transition-transform duration-1000">
              <Award size={80} />
           </div>
        </div>

        <div className="studelle-card p-10 flex flex-col justify-between min-h-[180px] relative overflow-hidden border-studelle-emerald/10 shadow-xl">
           <div className="space-y-2">
              <p className="text-[10px] font-bold tracking-[0.3em] text-studelle-emerald/50 uppercase">
                {language === 'en' ? 'Total Credits Earned' : 'Total SKS Lulus'}
              </p>
              <h4 className="text-7xl font-serif font-bold text-studelle-emerald tracking-tighter">{totalSKS}</h4>
           </div>
           <div className="absolute top-0 right-0 p-6 opacity-5">
              <Star size={80} />
           </div>
        </div>

        <div className="studelle-card p-10 flex flex-col justify-between min-h-[180px] relative overflow-hidden bg-white/5 border-white/10 shadow-xl">
           <div className="space-y-2">
              <p className="text-[10px] font-bold tracking-[0.3em] text-white/50 uppercase">
                {language === 'en' ? 'Semesters Completed' : 'Semester Ditempuh'}
              </p>
              <h4 className="text-7xl font-serif font-bold text-studelle-gold tracking-tighter">{semestersCount}</h4>
           </div>
           <div className="absolute top-0 right-0 p-6 opacity-10">
              <GraduationCap size={80} />
           </div>
        </div>
      </div>

      {/* Control Bar */}
      <div className="flex flex-col md:flex-row gap-8">
        <div className="flex-1 studelle-card p-5 flex items-center gap-5 shadow-xl">
           <Search size={22} className="text-studelle-emerald/30 ml-2" />
           <input 
             type="text" 
             placeholder={language === 'en' ? 'Search course modules...' : 'Cari Matakuliah...'} 
             value={searchTerm}
             onChange={(e) => setSearchTerm(e.target.value)}
             className="bg-transparent border-none focus:ring-0 text-base font-medium text-studelle-emerald placeholder:text-studelle-emerald/30 w-full"
           />
        </div>
        <div className="md:w-72">
           <select 
             value={selectedSemester}
             onChange={(e) => setSelectedSemester(e.target.value === 'all' ? 'all' : parseInt(e.target.value))}
             className="studelle-input appearance-none bg-studelle-cream border-studelle-emerald/10 shadow-xl"
           >
              <option value="all">{language === 'en' ? 'All Semesters' : 'Semua Semester'}</option>
              {semesters.map(s => <option key={s} value={s}>Semester {s}</option>)}
           </select>
        </div>
      </div>

      <div className="studelle-card shadow-md border-studelle-emerald/10 overflow-hidden">
         <div className="p-5 border-b border-studelle-emerald/5 flex justify-between items-center bg-studelle-cream-light/30">
            <div className="flex items-center gap-3">
               <div className="w-10 h-10 bg-studelle-emerald/5 rounded-xl flex items-center justify-center text-studelle-emerald shadow-inner">
                  <FileText size={20} />
               </div>
               <div>
                  <h3 className="text-lg font-serif font-bold text-studelle-emerald leading-none">
                    {language === 'en' ? 'Academic Transcript' : 'Lembar Transkrip'}
                  </h3>
                  <p className="text-xs font-medium tracking-wide text-studelle-emerald/50 mt-1">
                    {language === 'en' ? 'Official System-Verified Document' : 'Dokumen Resmi Terverifikasi Sistem'}
                  </p>
               </div>
            </div>
            <button 
              onClick={handleDownloadPDF} 
              disabled={downloadingPDF} 
              className="bg-[#002347] text-white hover:bg-[#001933] font-bold text-xs h-10 px-5 flex items-center gap-2 rounded-xl transition-all disabled:opacity-50 cursor-pointer shadow-md"
            >
              {downloadingPDF ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  {language === 'en' ? 'Generating...' : 'Memproses...'}
                </>
              ) : (
                language === 'en' ? 'Print Transcript' : 'Cetak Transkrip'
              )}
            </button>
         </div>

         <div className="overflow-x-auto scrollbar-thin scrollbar-thumb-studelle-emerald/10">
            <table className="w-full text-left border-collapse">
                <thead>
                    <tr className="border-b border-studelle-emerald/10 text-studelle-emerald/60 text-[10px] font-bold tracking-wider uppercase bg-studelle-emerald/5">
                       <th className="px-4 py-3">{language === 'en' ? 'CODE' : 'KODE'}</th>
                       <th className="px-4 py-3">{language === 'en' ? 'COURSE MODULE' : 'MATAKULIAH'}</th>
                       <th className="px-4 py-3 text-center">{language === 'en' ? 'CREDITS' : 'SKS'}</th>
                       <th className="px-4 py-3 text-center">{language === 'en' ? 'GRADE' : 'NILAI'}</th>
                       <th className="px-4 py-3 text-center">{language === 'en' ? 'POINT' : 'BOBOT'}</th>
                       <th className="px-4 py-3 text-center">{language === 'en' ? 'QUALITY' : 'MUTU'}</th>
                       <th className="px-4 py-3 text-center">{language === 'en' ? 'STATUS' : 'KET'}</th>
                       <th className="px-4 py-3 text-right">{language === 'en' ? 'ACTIONS' : 'AKSI'}</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-studelle-emerald/5">
                   {loading ? (
                     <tr>
                        <td colSpan={8} className="px-4 py-20 text-center">
                           <Loader2 size={32} className="animate-spin text-studelle-emerald/20 mx-auto" />
                        </td>
                     </tr>
                   ) : filteredGrades.length > 0 ? (
                     filteredGrades.map((grade, index) => {
                       const isEditing = editingId === grade.id;

                       return (
                        <tr key={grade.id} className="hover:bg-studelle-emerald/[0.01] transition-colors group">
                           <td className="px-4 py-3">
                              <p className="text-xs font-bold text-studelle-emerald/70 uppercase">{grade.courseCode || '-'}</p>
                           </td>
                           <td className="px-4 py-3">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="text-xs font-serif font-bold text-studelle-emerald">
                                  {translateCourseName(grade.courseName || '', language) || grade.courseName}
                                </p>
                                {(grade.courseName?.toLowerCase().includes('revisi') || grade.isRevisi) && (
                                  <span className="text-[9px] font-sans font-extrabold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 uppercase tracking-tight">
                                    {language === 'en' ? 'Revised' : 'Versi Revisi'}
                                  </span>
                                )}
                              </div>
                              {isEditing ? (
                                <div className="flex items-center gap-2 mt-1">
                                  <span className="text-[10px] font-bold text-studelle-emerald/50 uppercase">Sem:</span>
                                  <select 
                                    value={editFormData.semester || 1}
                                    onChange={(e) => setEditFormData({ ...editFormData, semester: parseInt(e.target.value) })}
                                    className="studelle-input h-7 py-0 px-2 text-[10px] w-16"
                                  >
                                    {semesters.map(s => <option key={s} value={s}>{s}</option>)}
                                  </select>
                                </div>
                              ) : (
                                <p className="text-[9px] font-bold text-studelle-emerald/40 uppercase tracking-wider">Semester {grade.semester || '-'}</p>
                              )}
                           </td>
                           <td className="px-4 py-3 text-center">
                              {isEditing ? (
                                <input 
                                  type="number"
                                  value={editFormData.sks}
                                  onChange={(e) => setEditFormData({ ...editFormData, sks: parseInt(e.target.value) || 0 })}
                                  className="w-12 studelle-input text-center h-7 p-0 text-xs"
                                />
                              ) : (
                                <p className="text-xs font-bold text-studelle-emerald/60">{grade.sks}</p>
                              )}
                           </td>
                           <td className="px-4 py-3 text-center">
                              {isEditing ? (
                                <select 
                                  value={editFormData.letterGrade}
                                  onChange={(e) => setEditFormData({ ...editFormData, letterGrade: e.target.value })}
                                  className="w-14 studelle-input text-center h-7 p-0 appearance-none bg-white font-bold text-xs"
                                >
                                  {Object.keys(gradeMapping).map(g => <option key={g} value={g}>{g}</option>)}
                                </select>
                              ) : (
                                <span className="text-sm font-serif font-bold text-studelle-accent">{grade.letterGrade}</span>
                              )}
                           </td>
                           <td className="px-4 py-3 text-center text-xs font-semibold text-studelle-emerald/70">
                              <p className="text-xs font-semibold text-studelle-emerald/70">{grade.point?.toFixed(2)}</p>
                           </td>
                           <td className="px-4 py-3 text-center">
                              <p className="text-xs font-semibold text-studelle-gold">{grade.totalPoint?.toFixed(2)}</p>
                           </td>
                           <td className="px-4 py-3 text-center">
                              <span className={cn(
                                "text-[9px] font-bold px-2 py-0.5 rounded-full tracking-wider uppercase border",
                                (grade.letterGrade === 'E' || grade.point === 0) 
                                  ? "bg-red-50 text-red-500 border-red-100" 
                                  : "bg-studelle-emerald text-white border-studelle-emerald"
                              )}>
                                {(grade.letterGrade === 'E' || grade.point === 0) 
                                  ? (language === 'en' ? 'FAIL' : 'TL') 
                                  : (language === 'en' ? 'PASS' : 'LL')}
                              </span>
                           </td>
                           <td className="px-4 py-3 text-right">
                             <div className="flex justify-end gap-1.5 transition-all">
                                {isEditing ? (
                                  <>
                                    <button 
                                      onClick={handleUpdate}
                                      disabled={submitting}
                                      className="w-7 h-7 rounded-lg bg-green-500 text-white flex items-center justify-center hover:bg-green-600 transition-all shadow-sm"
                                    >
                                       {submitting ? <Loader2 size={12} className="animate-spin" /> : <Check size={14} />}
                                    </button>
                                    <button 
                                      onClick={() => { setEditingId(null); setEditFormData(null); }}
                                      className="w-7 h-7 rounded-lg bg-gray-200 text-gray-600 flex items-center justify-center hover:bg-gray-300 transition-all shadow-sm"
                                    >
                                       <X size={14} />
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button 
                                      onClick={() => startEdit(grade)}
                                      title={language === 'en' ? "Edit Record" : "Ubah Data"}
                                      className="w-7 h-7 rounded-lg bg-studelle-emerald/5 flex items-center justify-center text-studelle-emerald/60 hover:text-studelle-gold hover:bg-white transition-all shadow-sm border border-transparent hover:border-studelle-gold/20"
                                    >
                                       <Edit3 size={14} />
                                    </button>
                                    <button 
                                      onClick={() => handleDelete(grade.id)}
                                      title={language === 'en' ? "Delete Record" : "Hapus Record"}
                                      className="w-7 h-7 rounded-lg bg-studelle-emerald/5 flex items-center justify-center text-studelle-emerald/60 hover:text-red-500 hover:bg-white transition-all shadow-sm border border-transparent hover:border-red-100"
                                    >
                                       <Trash2 size={14} />
                                    </button>
                                  </>
                                )}
                             </div>
                          </td>
                       </tr>
                      );
                    })
                  ) : (
                    <tr>
                       <td colSpan={8} className="px-12 py-40 text-center space-y-8">
                          <div className="w-24 h-24 bg-studelle-emerald/5 rounded-[3rem] mx-auto flex items-center justify-center text-studelle-emerald/10 shadow-inner">
                            <FileText size={48} />
                          </div>
                          <p className="text-xl font-serif font-medium text-studelle-emerald/40">
                            {language === 'en' ? 'No academic transcript records synchronised yet.' : 'Belum ada data transkrip yang tersinkronisasi.'}
                          </p>
                       </td>
                    </tr>
                  )}
               </tbody>
            </table>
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

export default Transcript;

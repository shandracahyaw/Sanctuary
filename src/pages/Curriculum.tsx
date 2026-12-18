import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/src/components/ui/PageHeader';
import { Plus, Trash2, Edit3, BookMarked, GraduationCap, Loader2 } from 'lucide-react';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLanguage } from '@/src/contexts/LanguageContext';
import { subscribeCourses, addCourse, updateCourse, deleteCourse } from '@/src/services/firestoreService';
import { cn, resolveProfilePhotoUrl } from '@/src/lib/utils';
import jsPDF from 'jspdf';
import {
  drawUTHeader,
  drawUTIdentityCard,
  drawUTSignature,
  finalizeUTPdfChrome,
  formatFacultyDisplay,
  formatStudyProgramDisplay,
  formatUTSemesterDisplay,
  formatUTSignatureDate,
  prepareUTPdfAssets,
  runUTAutoTable,
  styleUTSummaryRowCell,
} from '@/src/lib/utPdfTemplate';

const semesters = [1, 2, 3, 4, 5, 6, 7, 8];

const Curriculum = () => {
  const { user, userId, profile } = useAuth();
  const { language, translateCourseName, translateCategory } = useLanguage();
  const [activeSem, setActiveSem] = useState(1);
  const [allCourses, setAllCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    category: 'Non BPro',
    type: 'Wajib',
    code: '',
    name: '',
    sks: 0,
    lecturer: ''
  });

  useEffect(() => {
    if (userId) {
      setLoading(true);
      const unsubscribe = subscribeCourses(userId, (data) => {
        setAllCourses(data || []);
        setLoading(false);
      });
      return () => unsubscribe();
    }
  }, [userId]);

  const activeCourses = allCourses
    .filter(c => c.semester === activeSem)
    .sort((a, b) => (a.code || '').localeCompare(b.code || ''));
  const totalSks = activeCourses.reduce((acc, c) => acc + (c.sks || 0), 0);

  const handleDownloadPDF = async () => {
    const doc = new jsPDF();
    const isEn = language === 'en';
    const studentName = profile?.displayName || user?.displayName || '-';
    const { logoDataUrl, photoDataUrl } = await prepareUTPdfAssets(
      resolveProfilePhotoUrl(profile, user),
      studentName
    );

    drawUTHeader(doc, {
      universityTitle: isEn ? 'CYBER UNIVERSITY OF INDONESIA' : 'UNIVERSITAS TERBUKA',
      docTitle: isEn ? 'STUDY PLAN CARD (KRS)' : 'KARTU RENCANA STUDI (KRS)',
      subtitle: isEn
        ? `Registered Courses — Semester ${activeSem}`
        : `Daftar Mata Kuliah Terdaftar — Semester ${activeSem}`,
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

    const tableHeaders = isEn
      ? [['No', 'Sem', 'Code', 'Course Title', 'Credits', 'Type', 'Lecturer']]
      : [['No', 'Smt', 'Kode MK', 'Nama Mata Kuliah', 'SKS', 'Jenis', 'Dosen Pengampu']];

    const bodyRows = activeCourses.map((c, idx) => [
      String(idx + 1),
      isEn ? `Sem ${c.semester}` : `Smt ${c.semester}`,
      (c.code || '-').toUpperCase(),
      translateCourseName(c.name || '', language) || c.name || '-',
      String(c.sks || 0),
      isEn ? (c.type === 'Pilihan' ? 'Elective' : 'Compulsory') : c.type || 'Wajib',
      c.lecturer || '-',
    ]);

    const summaryRowIdx = bodyRows.length;
    bodyRows.push([
      '',
      '',
      '',
      isEn
        ? `Total Study Load — Semester ${activeSem} (${activeCourses.length} Courses)`
        : `Total Beban Studi Semester ${activeSem} (${activeCourses.length} Matkul)`,
      String(totalSks),
      '',
      '',
    ]);

    runUTAutoTable(doc, {
      startY: cardEndY + 6,
      head: tableHeaders,
      body: bodyRows,
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        1: { halign: 'center', cellWidth: 14 },
        2: { halign: 'center', cellWidth: 23 },
        3: { halign: 'left', cellWidth: 63 },
        4: { halign: 'center', cellWidth: 15 },
        5: { halign: 'center', cellWidth: 19 },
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
    drawUTSignature(doc, {
      city: 'Makassar',
      dateStr: formatUTSignatureDate(isEn),
      roleLabel: isEn ? 'Student,' : 'Mahasiswa,',
      name: studentName,
      nim: profile?.nim || '-',
      startY: tableEndY + 14,
    });

    finalizeUTPdfChrome(doc);

    const fileNamePrefix = isEn ? 'Study_Plan_KRS' : 'Kurikulum';
    doc.save(`${fileNamePrefix}_Smt_${activeSem}_${(profile?.nim || studentName || 'Student').replace(/\s+/g, '_')}.pdf`);
  };

  const handleSubmit = async () => {
    if (!userId || !formData.code || !formData.name) return;
    setSubmitting(true);
    
    const courseData = {
      ...formData,
      semester: activeSem
    };

    try {
      if (editingId) {
        await updateCourse(userId, editingId, courseData);
      } else {
        await addCourse(userId, courseData);
      }
      resetForm();
    } catch (e) {
      console.error(e);
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      category: 'Non BPro',
      type: 'Wajib',
      code: '',
      name: '',
      sks: 0,
      lecturer: ''
    });
    setEditingId(null);
  };

  const handleEdit = (course: any) => {
    setEditingId(course.id);
    setFormData({
      category: course.category,
      type: course.type || 'Wajib',
      code: course.code,
      name: course.name,
      sks: course.sks,
      lecturer: course.lecturer || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string) => {
    if (!userId) return;
    if (window.confirm(language === 'en' ? 'Remove this course from the curriculum?' : 'Hapus matakuliah ini dari kurikulum?')) {
      await deleteCourse(userId, id);
    }
  };

  return (
    <div className="space-y-6 pb-16 pt-4">
      <PageHeader title={language === 'en' ? "Academic Curriculum" : "Kurikulum Akademik"} />

      {/* Tabs Container */}
      <div className="bg-studelle-emerald p-1.5 rounded-2xl border border-white/10 shadow-xl">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5 w-full p-0.5">
          {semesters.map((sem) => (
            <button
              key={sem}
              onClick={() => setActiveSem(sem)}
              className={cn(
                "w-full py-2.5 px-2 rounded-xl text-xs font-bold tracking-wider text-center transition-all duration-200 cursor-pointer",
                activeSem === sem 
                  ? "bg-studelle-accent text-white shadow-md scale-[1.02]" 
                  : "text-white/40 hover:text-white/80 hover:bg-white/5"
              )}
            >
              Semester {sem}
            </button>
          ))}
        </div>
      </div>

      {/* Input Card */}
      <div className="studelle-card p-5 md:p-6 space-y-4 shadow-xl">
         <div className="flex items-center gap-3 border-b border-studelle-emerald/10 pb-3">
            <div className="w-10 h-10 bg-studelle-emerald text-white rounded-xl flex items-center justify-center shadow-md shrink-0">
               <Plus size={20} />
            </div>
            <div>
               <h3 className="text-xl font-serif font-bold text-studelle-emerald leading-none">
                 {editingId 
                   ? (language === 'en' ? 'Edit Course' : 'Edit Matakuliah') 
                   : (language === 'en' ? 'Add Course' : 'Tambah Matakuliah')}
               </h3>
               <p className="text-xs font-medium tracking-wide text-studelle-emerald/50 mt-1">
                 {editingId 
                   ? (language === 'en' ? 'Update Course Details' : 'Perbarui Rincian Struktur Akademik') 
                   : (language === 'en' ? 'Enter New Course Details' : 'Input Rincian Struktur Akademik Baru')}
               </p>
            </div>
         </div>

         <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
            <div className="space-y-1.5">
               <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
                 {language === 'en' ? 'Category' : 'Kategori'}
               </label>
               <select 
                 value={formData.category}
                 onChange={(e) => setFormData({...formData, category: e.target.value})}
                 className="studelle-input text-xs py-2 appearance-none cursor-pointer bg-studelle-cream border-studelle-emerald/10"
               >
                 <option value="Non BPro">{language === 'en' ? 'Non-BPro (Standard)' : 'Non BPro'}</option>
                 <option value="BPro">{language === 'en' ? 'BPro (Practical)' : 'BPro'}</option>
                 {activeSem === 7 && (
                   <option value="TAP (Tugas Akhir Program)">
                     {language === 'en' ? 'TAP (Final Programme Project)' : 'TAP (Tugas Akhir Program)'}
                   </option>
                 )}
               </select>
            </div>
            <div className="space-y-1.5">
               <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
                 {language === 'en' ? 'Course Code' : 'Kode Matakuliah'}
               </label>
               <input 
                 type="text" 
                 value={formData.code}
                 onChange={(e) => setFormData({...formData, code: e.target.value})}
                 placeholder={language === 'en' ? "e.g. MSIM4201" : "Contoh: MK001"} 
                 className="studelle-input text-xs py-2 bg-studelle-cream border-studelle-emerald/10"
               />
            </div>
            <div className="space-y-1.5">
               <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
                 {language === 'en' ? 'Course Title' : 'Nama Matakuliah'}
               </label>
               <input 
                 type="text" 
                 value={formData.name}
                 onChange={(e) => setFormData({...formData, name: e.target.value})}
                 placeholder={language === 'en' ? "e.g. Software Engineering" : "Contoh: Matematika Murni"} 
                 className="studelle-input text-xs py-2 bg-studelle-cream border-studelle-emerald/10 font-serif font-bold not-italic"
               />
            </div>
            <div className="space-y-1.5">
               <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
                 {language === 'en' ? 'Credits (SKS)' : 'Bobot SKS'}
               </label>
               <input 
                 type="number" 
                 value={formData.sks || ''}
                 onChange={(e) => {
                   const val = e.target.value;
                   const parsed = parseInt(val, 10);
                   setFormData({...formData, sks: isNaN(parsed) ? 0 : parsed});
                 }}
                 className="studelle-input text-xs py-2 bg-studelle-cream border-studelle-emerald/10"
               />
            </div>
            <div className="space-y-1.5">
               <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
                 {language === 'en' ? 'Course Type' : 'Jenis Matakuliah'}
               </label>
               <select 
                 value={formData.type}
                 onChange={(e) => setFormData({...formData, type: e.target.value})}
                 className="studelle-input text-xs py-2 appearance-none cursor-pointer bg-studelle-cream border-studelle-emerald/10"
               >
                 <option value="Wajib">{language === 'en' ? 'Compulsory' : 'Wajib'}</option>
                 <option value="Pilihan">{language === 'en' ? 'Elective' : 'Pilihan'}</option>
               </select>
            </div>
            <div className="space-y-1.5">
               <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
                 {language === 'en' ? 'Lecturer' : 'Dosen Pengampu'}
               </label>
               <input 
                 type="text" 
                 value={formData.lecturer}
                 onChange={(e) => setFormData({...formData, lecturer: e.target.value})}
                 placeholder={language === 'en' ? "Lecturer's full name" : "Nama lengkap dosen"} 
                 className="studelle-input text-xs py-2 bg-studelle-cream border-studelle-emerald/10"
               />
            </div>
            <div className="md:col-span-3 flex items-center justify-end gap-3 pt-2">
               {editingId && (
                  <button 
                    onClick={resetForm}
                    className="text-xs font-bold text-studelle-emerald/60 hover:text-studelle-emerald uppercase tracking-wider px-3 py-2 cursor-pointer"
                  >
                    {language === 'en' ? 'Cancel Edit' : 'Batal Edit'}
                  </button>
               )}
               <button 
                 onClick={handleSubmit}
                 disabled={submitting}
                 className="studelle-button h-10 px-6 text-xs font-bold w-full md:w-auto"
               >
                  {submitting ? <Loader2 size={18} className="animate-spin" /> : (
                    editingId 
                      ? (language === 'en' ? 'Update Course' : 'Perbarui Matakuliah') 
                      : (language === 'en' ? 'Save Course' : 'Simpan Matakuliah')
                  )}
               </button>
            </div>
         </div>
      </div>

      {/* List Card */}
      <div className="studelle-card shadow-xl overflow-hidden">
         <div className="p-4 md:p-5 bg-studelle-emerald/[0.02] border-b border-studelle-emerald/10 flex flex-col md:flex-row justify-between md:items-center gap-4">
            <div className="flex items-center gap-3">
               <div className="w-10 h-10 bg-studelle-emerald/5 rounded-xl flex items-center justify-center text-studelle-emerald shadow-inner shrink-0">
                  <BookMarked size={20} />
               </div>
               <div>
                  <h3 className="text-xl font-serif font-bold text-studelle-emerald leading-none">Semester {activeSem}</h3>
                  <p className="text-xs font-medium tracking-wide text-studelle-emerald/50 mt-1">
                    {language === 'en' ? 'Official Academic Structure' : 'Daftar Struktur Akademik Resmi'}
                  </p>
               </div>
            </div>
            <div className="bg-studelle-emerald text-white px-4 py-2 rounded-xl text-xs font-bold tracking-wider shadow-md flex items-center gap-3 shrink-0">
               <span>
                 {activeCourses.length} {language === 'en' ? 'Registered Courses' : 'Matakuliah Terdaftar'}
               </span>
               <div className="w-px h-3.5 bg-white/20" />
               <button onClick={handleDownloadPDF} className="hover:text-studelle-gold transition-colors uppercase text-[10px] tracking-widest font-bold cursor-pointer">
                 {language === 'en' ? 'Print' : 'Cetak'}
               </button>
            </div>
         </div>

         <div className="overflow-x-auto scrollbar-thin scrollbar-thumb-studelle-emerald/10">
            <table className="w-full min-w-[700px] md:min-w-0 text-left">
               <thead>
                  <tr className="border-b border-studelle-emerald/10 text-studelle-emerald/50 text-[10px] font-bold tracking-wider uppercase bg-studelle-emerald/[0.02]">
                     <th className="px-4 py-3">{language === 'en' ? 'CODE' : 'KODE'}</th>
                     <th className="px-4 py-3">{language === 'en' ? 'COURSE TITLE' : 'NAMA MATKUL'}</th>
                     <th className="px-4 py-3 text-center">{language === 'en' ? 'CREDITS' : 'SKS'}</th>
                     <th className="px-4 py-3 text-center">{language === 'en' ? 'TYPE' : 'JENIS'}</th>
                     <th className="px-4 py-3">{language === 'en' ? 'LECTURER' : 'DOSEN'}</th>
                     <th className="px-4 py-3 text-right">{language === 'en' ? 'ACTIONS' : 'AKSI'}</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-studelle-emerald/10">
                  {loading ? (
                    <tr>
                       <td colSpan={6} className="px-4 py-16 text-center">
                          <Loader2 size={32} className="animate-spin text-studelle-emerald/30 mx-auto" />
                       </td>
                    </tr>
                  ) : activeCourses.length > 0 ? (
                    activeCourses.map((course) => (
                      <tr key={course.id} className="hover:bg-studelle-emerald/[0.03] transition-colors group">
                         <td className="px-4 py-3">
                            <p className="text-xs font-mono font-bold text-studelle-accent tracking-tight">{course.code}</p>
                            <p className="text-[9px] font-medium text-studelle-emerald/50 mt-0.5">{translateCategory(course.category)}</p>
                         </td>
                         <td className="px-4 py-3">
                            <p className="text-sm font-serif font-bold text-studelle-emerald tracking-tight not-italic">
                              {translateCourseName(course.name || '', language) || course.name}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-center">
                             <div className="inline-flex items-center gap-1">
                                <p className="text-base font-serif font-bold text-studelle-emerald leading-none">{course.sks}</p>
                                <span className="text-[9px] font-bold text-studelle-emerald/40">{language === 'en' ? 'Credits' : 'SKS'}</span>
                             </div>
                          </td>
                         <td className="px-4 py-3 text-center">
                            <span className={cn(
                               "text-[9px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider",
                               course.type === 'Wajib' ? "bg-studelle-emerald/5 text-studelle-emerald/70 border border-studelle-emerald/10" : "bg-studelle-gold/10 text-studelle-gold border border-studelle-gold/20"
                            )}>
                               {language === 'en' 
                                 ? (course.type === 'Pilihan' ? 'Elective' : 'Compulsory') 
                                 : (course.type || 'Wajib')}
                            </span>
                         </td>
                         <td className="px-4 py-3">
                            <p className="text-xs font-serif font-medium text-studelle-emerald/70">{course.lecturer || '-'}</p>
                         </td>
                         <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-1.5 transition-all duration-300">
                               <button 
                                 onClick={() => handleEdit(course)}
                                 title={language === 'en' ? "Edit Course" : "Edit Matakuliah"}
                                 className="w-8 h-8 rounded-lg bg-studelle-emerald/5 flex items-center justify-center text-studelle-emerald/60 hover:text-studelle-gold hover:bg-white transition-all shadow-xs border border-transparent hover:border-studelle-gold/20 cursor-pointer"
                               >
                                  <Edit3 size={14} />
                               </button>
                               <button 
                                 onClick={() => {
                                   handleDelete(course.id);
                                 }}
                                 title={language === 'en' ? "Delete Course" : "Hapus Matakuliah"}
                                 className="w-8 h-8 rounded-lg bg-studelle-emerald/5 flex items-center justify-center text-studelle-emerald/60 hover:text-red-500 hover:bg-white transition-all shadow-xs border border-transparent hover:border-red-100 cursor-pointer"
                               >
                                  <Trash2 size={14} />
                               </button>
                            </div>
                         </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                       <td colSpan={6} className="px-4 py-16 text-center space-y-3">
                          <div className="w-16 h-16 bg-studelle-emerald/5 rounded-2xl mx-auto flex items-center justify-center text-studelle-emerald/30 shadow-inner">
                             <GraduationCap size={32} />
                          </div>
                          <p className="text-sm font-serif font-medium text-studelle-emerald/60">
                            {language === 'en' 
                              ? 'No courses registered in this semester.' 
                              : 'Belum ada matakuliah yang terdaftar di semester ini.'}
                          </p>
                       </td>
                    </tr>
                  )}
               </tbody>
            </table>
         </div>

         {activeCourses.length > 0 && (
            <div className="p-3 bg-studelle-emerald/[0.03] border-t border-studelle-emerald/10 flex justify-center">
               <div className="flex items-center gap-3 bg-white/80 backdrop-blur-md px-6 py-2 rounded-xl border border-studelle-emerald/10 shadow-sm">
                  <p className="text-[10px] font-bold tracking-wider uppercase text-studelle-emerald/50">
                    {language === 'en' ? 'Accumulated Study Load' : 'Akumulasi Bobot'}
                  </p>
                  <div className="w-px h-4 bg-studelle-emerald/10" />
                  <p className="text-xl font-serif font-bold text-studelle-emerald">
                    {totalSks}<span className="text-xs ml-1 opacity-50 font-normal">{language === 'en' ? 'Credits' : 'SKS'}</span>
                  </p>
               </div>
            </div>
         )}
      </div>

      <footer className="pt-8 border-t border-white/5 text-center">
        <p className="text-[11px] font-medium tracking-[0.1em] text-white/20 uppercase">
          MyUT — {language === 'en' ? 'Academic Information System (SIA)' : 'Sistem Informasi Akademik (SIA)'} © 2026
        </p>
      </footer>
    </div>
  );
};

export default Curriculum;

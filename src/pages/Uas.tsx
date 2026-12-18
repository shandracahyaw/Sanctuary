import React, { useState, useEffect, useMemo } from 'react';
import { PageHeader } from '@/src/components/ui/PageHeader';
import { Plus, Printer, Calendar, Clock, MapPin, BookOpen, Edit3, Trash2, Loader2, FileSpreadsheet, CheckCircle2, ChevronDown } from 'lucide-react';
import { cn, resolveProfilePhotoUrl } from '@/src/lib/utils';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLanguage, translateCourseName } from '@/src/contexts/LanguageContext';
import { addUasSchedule, subscribeUasSchedules, updateUasSchedule, deleteUasSchedule, subscribeCourses } from '@/src/services/firestoreService';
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

const Uas = () => {
  const { profile, user, userId } = useAuth();
  const { language } = useLanguage();
  const isEn = language === 'en';
  const [activeSem, setActiveSem] = useState<number>(1);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [userCourses, setUserCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedCourseOption, setSelectedCourseOption] = useState<string>('');

  const semesters = [1, 2, 3, 4, 5, 6, 7, 8];

  const sessionTimeMap: Record<string, string> = {
    'Sesi 1': '08.00 - 09.30 WITA',
    'Sesi 2': '09.45 - 11.15 WITA',
    'Sesi 3': '11.30 - 13.00 WITA',
    'Sesi 4': '13.45 - 15.15 WITA',
    'Sesi 5': '15.30 - 17.00 WITA',
  };

  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    session: 'Sesi 1',
    time: sessionTimeMap['Sesi 1'],
    location: '',
    courseCode: '',
    courseName: '',
    totalQuestions: 40,
    correctCount: 0,
  });

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    const unsubUas = subscribeUasSchedules(userId, (data) => {
      setSchedules(data || []);
      setLoading(false);
    });
    const unsubCourses = subscribeCourses(userId, (data) => {
      setUserCourses(data || []);
    });
    return () => {
      unsubUas();
      unsubCourses();
    };
  }, [userId]);

  const availableSemesterCourses = useMemo(() => {
    const userSem = userCourses.filter((c) => Number(c.semester) === activeSem);

    const courseMap = new Map<string, { code: string; name: string }>();

    userSem.forEach((c) => {
      if (c.code && c.name) {
        courseMap.set(c.code.toUpperCase(), { code: c.code.toUpperCase(), name: c.name });
      }
    });

    return Array.from(courseMap.values()).sort((a, b) => a.code.localeCompare(b.code));
  }, [userCourses, activeSem]);

  const handleSessionChange = (selectedSession: string) => {
    setFormData((prev) => ({
      ...prev,
      session: selectedSession,
      time: sessionTimeMap[selectedSession] || '08.00 - 09.30 WITA',
    }));
  };

  const handleCourseSelect = (selectedCode: string) => {
    setSelectedCourseOption(selectedCode);
    if (selectedCode === 'MANUAL') {
      setFormData((prev) => ({ ...prev, courseCode: '', courseName: '' }));
    } else if (selectedCode) {
      const found = availableSemesterCourses.find((c) => c.code.toUpperCase() === selectedCode.toUpperCase());
      if (found) {
        setFormData((prev) => ({
          ...prev,
          courseCode: found.code,
          courseName: found.name,
        }));
      }
    } else {
      setFormData((prev) => ({ ...prev, courseCode: '', courseName: '' }));
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setSelectedCourseOption('');
    setFormData({
      date: new Date().toISOString().split('T')[0],
      session: 'Sesi 1',
      time: sessionTimeMap['Sesi 1'],
      location: '',
      courseCode: '',
      courseName: '',
      totalQuestions: 40,
      correctCount: 0,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    if (!formData.courseName || !formData.courseCode) {
      alert(isEn ? 'Please select or enter the course code and title.' : 'Mohon pilih/isi kode dan nama matakuliah.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        semester: activeSem,
        date: formData.date,
        session: formData.session,
        time: formData.time,
        location: formData.location || '-',
        courseCode: formData.courseCode.toUpperCase(),
        courseName: formData.courseName,
        totalQuestions: Number(formData.totalQuestions),
        correctCount: Number(formData.correctCount),
      };

      if (editingId) {
        await updateUasSchedule(userId, editingId, payload);
      } else {
        await addUasSchedule(userId, payload);
      }
      resetForm();
    } catch (err) {
      console.error('Error saving UAS schedule:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (item: any) => {
    setEditingId(item.id);
    const code = (item.courseCode || '').toUpperCase();
    const exists = availableSemesterCourses.some((c) => c.code.toUpperCase() === code);
    setSelectedCourseOption(exists ? code : 'MANUAL');
    setFormData({
      date: item.date || new Date().toISOString().split('T')[0],
      session: item.session || 'Sesi 1',
      time: item.time || sessionTimeMap['Sesi 1'],
      location: item.location || '',
      courseCode: item.courseCode || '',
      courseName: item.courseName || '',
      totalQuestions: item.totalQuestions || 40,
      correctCount: item.correctCount || 0,
    });
  };

  const handleDelete = async (id: string) => {
    if (!userId) return;
    if (confirm(isEn ? 'Are you sure you want to delete this examination schedule & result?' : 'Apakah anda yakin ingin menghapus jadwal & hasil UAS ini?')) {
      try {
        await deleteUasSchedule(userId, id);
      } catch (err) {
        console.error('Error deleting UAS schedule:', err);
      }
    }
  };

  const currentSchedules = schedules.filter((s) => Number(s.semester) === activeSem);

  const handleDownloadPDF = async () => {
    try {
      const doc = new jsPDF();
      const studentName = profile?.displayName || user?.displayName || '-';
      const { logoDataUrl, photoDataUrl } = await prepareUTPdfAssets(
        resolveProfilePhotoUrl(profile, user),
        studentName
      );

      drawUTHeader(doc, {
        universityTitle: isEn ? 'CYBER UNIVERSITY OF INDONESIA' : 'UNIVERSITAS TERBUKA',
        docTitle: isEn
          ? 'FINAL EXAMINATION TIMETABLE & RESULTS (UAS)'
          : 'JADWAL & HASIL UJIAN AKHIR SEMESTER (UAS)',
        subtitle: isEn
          ? `Examination Timetable & Score Summary — Semester ${activeSem}`
          : `Rekapitulasi Jadwal & Capaian Hasil Ujian Semester ${activeSem}`,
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

      let sumQuestions = 0;
      let sumPct = 0;

      const bodyRows: any[] = currentSchedules.map((item, index) => {
        const total = item.totalQuestions || 40;
        const correct = item.correctCount || 0;
        const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;
        sumQuestions += total;
        sumPct += percentage;

        const sessionLabel = isEn
          ? (item.session || '-').replace('Sesi', 'Ses.')
          : item.session || '-';
        const translatedName = isEn
          ? translateCourseName(item.courseName || '', 'en') || item.courseName
          : item.courseName || '-';

        return [
          String(index + 1),
          item.date || '-',
          sessionLabel,
          item.time || '-',
          item.location || '-',
          (item.courseCode || '-').toUpperCase(),
          translatedName,
          String(total),
          `${correct}/${total} (${percentage}%)`,
        ];
      });

      const avgPct = currentSchedules.length > 0 ? Math.round(sumPct / currentSchedules.length) : 0;
      const summaryRowIdx = bodyRows.length;
      bodyRows.push([
        {
          content: isEn
            ? `Total Examined Courses: ${currentSchedules.length}`
            : `Total Mata Kuliah Ujian: ${currentSchedules.length}`,
          colSpan: 7,
          styles: { halign: 'left' },
        },
        String(sumQuestions),
        `${isEn ? 'Avg' : 'Rata'}: ${avgPct}%`,
      ]);

      const tableHeaders = isEn
        ? [['No', 'Date', 'Ses.', 'Time', 'Venue', 'Code', 'Course Title', 'Qs', 'Result']]
        : [['No', 'Tanggal', 'Sesi', 'Waktu', 'Lokasi', 'Kode MK', 'Nama Mata Kuliah', 'Soal', 'Hasil']];

      runUTAutoTable(doc, {
        startY: cardEndY + 6,
        head: tableHeaders,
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
      drawUTSignature(doc, {
        city: 'Makassar',
        dateStr: formatUTSignatureDate(isEn),
        roleLabel: isEn ? 'Student,' : 'Mahasiswa,',
        name: studentName,
        nim: profile?.nim || '-',
        startY: tableEndY + 14,
      });

      finalizeUTPdfChrome(doc);

      doc.save(`UAS_Semester_${activeSem}_${(profile?.nim || studentName || 'Student').replace(/\s+/g, '_')}.pdf`);
    } catch (err) {
      console.error('PDF generation error:', err);
    }
  };

  return (
    <div className="space-y-6 pb-16 pt-4">
      <PageHeader title="Jadwal & Hasil UAS" showStatus />

      {/* Semester Selection Tabs (1-8) */}
      <div className="bg-studelle-emerald p-1.5 rounded-2xl border border-white/10 shadow-xl">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5 w-full p-0.5">
          {semesters.map((sem) => (
            <button
              key={sem}
              onClick={() => {
                setActiveSem(sem);
                resetForm();
              }}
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

      {/* Input Form Card */}
      <div className="studelle-card p-5 md:p-6 space-y-4 shadow-xl">
        <div className="flex items-center gap-3 border-b border-studelle-emerald/10 pb-3">
          <div className="w-10 h-10 bg-studelle-emerald text-white rounded-xl flex items-center justify-center shadow-md shrink-0">
            <Plus size={20} />
          </div>
          <div>
            <h3 className="text-xl font-serif font-bold text-studelle-emerald leading-none">
              {editingId 
                ? (isEn ? 'Edit Examination Schedule & Results' : 'Edit Jadwal & Hasil UAS') 
                : (isEn ? 'Add Examination Schedule & Results' : 'Tambah Jadwal & Hasil UAS')}
            </h3>
            <p className="text-xs font-medium tracking-wide text-studelle-emerald/50 mt-1">
              {isEn 
                ? `Semester ${activeSem} — Enter examination details and correct answers`
                : `Khusus Semester ${activeSem} — Input detail ujian dan perolehan jawaban benar`}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {/* Tanggal */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
              {isEn ? 'Exam Date' : 'Tanggal Ujian'}
            </label>
            <input
              type="date"
              min="2024-01-01"
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              className="studelle-input text-xs py-2 bg-studelle-cream border-studelle-emerald/10 w-full"
            />
          </div>

          {/* Sesi */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
              {isEn ? 'Exam Session' : 'Sesi Ujian'}
            </label>
            <select
              value={formData.session}
              onChange={(e) => handleSessionChange(e.target.value)}
              className="studelle-input text-xs py-2 appearance-none cursor-pointer bg-studelle-cream border-studelle-emerald/10 w-full"
            >
              <option value="Sesi 1">{isEn ? 'Session 1' : 'Sesi 1'}</option>
              <option value="Sesi 2">{isEn ? 'Session 2' : 'Sesi 2'}</option>
              <option value="Sesi 3">{isEn ? 'Session 3' : 'Sesi 3'}</option>
              <option value="Sesi 4">{isEn ? 'Session 4' : 'Sesi 4'}</option>
              <option value="Sesi 5">{isEn ? 'Session 5' : 'Sesi 5'}</option>
            </select>
          </div>

          {/* Waktu (Auto filled) */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
              {isEn ? 'Time (Automatic)' : 'Waktu (Otomatis)'}
            </label>
            <input
              type="text"
              value={formData.time}
              readOnly
              className="studelle-input text-xs py-2 bg-studelle-emerald/5 border-studelle-emerald/10 text-studelle-emerald font-semibold w-full cursor-not-allowed"
            />
          </div>

          {/* Lokasi */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
              {isEn ? 'Exam Venue' : 'Lokasi Ujian'}
            </label>
            <input
              type="text"
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              placeholder={isEn ? "e.g. Examination Hall 2 / Room 201" : "Contoh: SMPN 1 Makassar / Ruang 201"}
              className="studelle-input text-xs py-2 bg-studelle-cream border-studelle-emerald/10 w-full"
            />
          </div>

          {/* Pilih Matakuliah dari System Courses */}
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
            <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
              {isEn ? `Select Course (Semester ${activeSem})` : `Pilih Matakuliah (Sistem Smt ${activeSem})`}
            </label>
            <div className="relative">
              <select
                value={selectedCourseOption}
                onChange={(e) => handleCourseSelect(e.target.value)}
                className="studelle-input text-xs py-2 pr-8 appearance-none cursor-pointer bg-white text-slate-900 border-studelle-emerald/20 w-full font-bold shadow-sm"
              >
                <option value="" className="bg-white text-slate-900 font-medium">
                  {availableSemesterCourses.length > 0
                    ? (isEn ? `-- Select Registered Course (Semester ${activeSem}) --` : `-- Pilih Matakuliah Terdaftar (Smt ${activeSem}) --`)
                    : (isEn ? `-- No Registered Courses in Semester ${activeSem} --` : `-- Belum Ada Matakuliah Terinput di Smt ${activeSem} --`)}
                </option>
                {availableSemesterCourses.map((c) => (
                  <option key={c.code} value={c.code} className="bg-white text-slate-900 font-medium">
                    [{c.code}] {isEn ? (translateCourseName(c.name || '', 'en') || c.name) : c.name}
                  </option>
                ))}
                <option value="MANUAL" className="bg-white text-slate-900 font-bold text-studelle-accent">
                  {isEn ? '+ Enter Course Code & Title Manually' : '+ Input Manual Kode & Nama Matakuliah'}
                </option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-studelle-emerald pointer-events-none" size={16} />
            </div>
          </div>

          {/* Kode Matkul */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
              {isEn ? 'Course Code' : 'Kode Matakuliah'}
            </label>
            <input
              type="text"
              value={formData.courseCode}
              onChange={(e) => setFormData({ ...formData, courseCode: e.target.value })}
              placeholder={isEn ? "e.g. EKMA4116" : "Contoh: EKMA4116"}
              readOnly={selectedCourseOption !== '' && selectedCourseOption !== 'MANUAL'}
              className={cn(
                "studelle-input text-xs py-2 w-full font-mono uppercase",
                selectedCourseOption !== '' && selectedCourseOption !== 'MANUAL'
                  ? "bg-studelle-emerald/5 border-studelle-emerald/20 text-studelle-emerald font-bold cursor-not-allowed"
                  : "bg-studelle-cream border-studelle-emerald/10"
              )}
            />
          </div>

          {/* Matkul */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
              {isEn ? 'Course Title' : 'Nama Matakuliah'}
            </label>
            <input
              type="text"
              value={formData.courseName}
              onChange={(e) => setFormData({ ...formData, courseName: e.target.value })}
              placeholder={isEn ? "e.g. Financial Management" : "Contoh: Manajemen Keuangan"}
              readOnly={selectedCourseOption !== '' && selectedCourseOption !== 'MANUAL'}
              className={cn(
                "studelle-input text-xs py-2 w-full font-serif font-bold not-italic",
                selectedCourseOption !== '' && selectedCourseOption !== 'MANUAL'
                  ? "bg-studelle-emerald/5 border-studelle-emerald/20 text-studelle-emerald cursor-not-allowed"
                  : "bg-studelle-cream border-studelle-emerald/10"
              )}
            />
          </div>

          {/* Jumlah Soal */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
              {isEn ? 'Questions' : 'Jumlah Soal'}
            </label>
            <select
              value={formData.totalQuestions}
              onChange={(e) => setFormData({ ...formData, totalQuestions: parseInt(e.target.value, 10) })}
              className="studelle-input text-xs py-2 appearance-none cursor-pointer bg-studelle-cream border-studelle-emerald/10 w-full"
            >
              {[30, 35, 40, 45, 50].map((q) => (
                <option key={q} value={q}>
                  {q} {isEn ? 'Questions' : 'Soal'}
                </option>
              ))}
            </select>
          </div>

          {/* Hasil (Manual Correct Answers) */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
              {isEn ? 'Result (Correct Answers)' : 'Hasil (Jawaban Benar)'}
            </label>
            <input
              type="number"
              min={0}
              max={formData.totalQuestions}
              value={formData.correctCount}
              onChange={(e) => setFormData({ ...formData, correctCount: Math.min(formData.totalQuestions, Math.max(0, parseInt(e.target.value || '0', 10))) })}
              placeholder={isEn ? `Max ${formData.totalQuestions}` : `Maks ${formData.totalQuestions}`}
              className="studelle-input text-xs py-2 bg-studelle-cream border-studelle-emerald/10 w-full font-bold text-studelle-emerald"
            />
          </div>

          <div className="lg:col-span-4 flex items-center justify-end gap-3 pt-1">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-bold text-studelle-emerald/60 hover:text-studelle-emerald uppercase tracking-wider px-3 py-2 cursor-pointer"
              >
                {isEn ? 'Cancel Edit' : 'Batal Edit'}
              </button>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="studelle-button h-10 px-6 text-xs font-bold w-full sm:w-auto cursor-pointer"
            >
              {submitting ? (
                <Loader2 size={18} className="animate-spin" />
              ) : editingId ? (
                isEn ? 'Update Exam Schedule' : 'Perbarui Jadwal UAS'
              ) : (
                isEn ? 'Save Exam Schedule' : 'Simpan Jadwal UAS'
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Table Card */}
      <div className="studelle-card shadow-xl overflow-hidden">
        <div className="p-4 md:p-5 bg-studelle-emerald/[0.02] border-b border-studelle-emerald/10 flex flex-col md:flex-row justify-between md:items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-studelle-emerald/5 rounded-xl flex items-center justify-center text-studelle-emerald shadow-inner shrink-0">
              <Calendar size={20} />
            </div>
            <div>
              <h3 className="text-xl font-serif font-bold text-studelle-emerald leading-none">
                {isEn ? `Examination Timetable — Semester ${activeSem}` : `Jadwal UAS Semester ${activeSem}`}
              </h3>
              <p className="text-xs font-medium tracking-wide text-studelle-emerald/50 mt-1">
                {isEn ? 'Examined Courses & Score Summary' : 'Daftar Matakuliah & Perolehan Nilai Hasil Ujian'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={handleDownloadPDF}
              disabled={currentSchedules.length === 0}
              className="bg-[#002347] hover:bg-[#001933] text-white font-bold py-2 px-3.5 rounded-xl text-xs flex items-center gap-2 transition-all cursor-pointer shadow-md disabled:opacity-40"
              title={isEn ? "Print Examination Timetable PDF" : "Cetak PDF UAS Semester Ini"}
            >
              <Printer size={14} />
              <span>{isEn ? 'Print PDF' : 'Cetak PDF'}</span>
            </button>

            <div className="bg-studelle-emerald text-white px-3 py-2 rounded-xl text-xs font-bold tracking-wider">
              {currentSchedules.length} {isEn ? 'Exams' : 'Matkul Ujian'}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left">
            <thead>
              <tr className="border-b border-studelle-emerald/10 text-studelle-emerald/50 text-[10px] font-bold tracking-wider uppercase bg-studelle-emerald/[0.02]">
                <th className="px-4 py-3">{isEn ? 'DATE' : 'TANGGAL'}</th>
                <th className="px-4 py-3 text-center">{isEn ? 'SESSION' : 'SESI'}</th>
                <th className="px-4 py-3 text-center">{isEn ? 'TIME' : 'WAKTU'}</th>
                <th className="px-4 py-3">{isEn ? 'VENUE' : 'LOKASI'}</th>
                <th className="px-4 py-3">{isEn ? 'CODE' : 'KODE MK'}</th>
                <th className="px-4 py-3">{isEn ? 'COURSE TITLE' : 'MATAKULIAH'}</th>
                <th className="px-4 py-3 text-center">{isEn ? 'QUESTIONS' : 'JUMLAH SOAL'}</th>
                <th className="px-4 py-3 text-center">{isEn ? 'RESULT' : 'HASIL'}</th>
                <th className="px-4 py-3 text-right">{isEn ? 'ACTIONS' : 'AKSI'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-studelle-emerald/10">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-16 text-center">
                    <Loader2 size={32} className="animate-spin text-studelle-emerald/30 mx-auto" />
                  </td>
                </tr>
              ) : currentSchedules.length > 0 ? (
                currentSchedules.map((item) => {
                  const total = item.totalQuestions || 40;
                  const correct = item.correctCount || 0;
                  const pct = total > 0 ? Math.round((correct / total) * 100) : 0;

                  return (
                    <tr key={item.id} className="hover:bg-studelle-emerald/[0.03] transition-colors">
                      <td className="px-4 py-3">
                        <p className="text-xs font-bold text-studelle-emerald">{item.date || '-'}</p>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-studelle-emerald/10 text-studelle-emerald">
                          {isEn ? (item.session || '-').replace('Sesi', 'Session') : (item.session || '-')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <p className="text-[11px] font-mono text-studelle-emerald/80">{item.time || '-'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-medium text-studelle-emerald/80">{item.location || '-'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs font-mono font-bold text-studelle-accent">{item.courseCode || '-'}</span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-serif font-bold text-studelle-emerald">
                          {isEn ? (translateCourseName(item.courseName || '', 'en') || item.courseName) : (item.courseName || '-')}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-xs font-mono font-bold text-studelle-emerald/70">
                          {total} {isEn ? 'Qs' : 'Soal'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                          <span className="text-xs font-bold font-mono">
                            {correct} / {total}
                          </span>
                          <span className="text-[10px] font-extrabold text-amber-700 bg-amber-200/60 px-1.5 py-0.2 rounded">
                            {pct}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => handleEdit(item)}
                            title={isEn ? "Edit Exam Schedule" : "Edit Jadwal UAS"}
                            className="w-8 h-8 rounded-lg bg-studelle-emerald/5 flex items-center justify-center text-studelle-emerald/60 hover:text-studelle-gold hover:bg-white transition-all border border-transparent hover:border-studelle-gold/20 cursor-pointer"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => handleDelete(item.id)}
                            title={isEn ? "Delete Exam Schedule" : "Hapus Jadwal UAS"}
                            className="w-8 h-8 rounded-lg bg-studelle-emerald/5 flex items-center justify-center text-studelle-emerald/60 hover:text-red-500 hover:bg-white transition-all border border-transparent hover:border-red-100 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="px-4 py-16 text-center space-y-2">
                    <div className="w-12 h-12 bg-studelle-emerald/5 rounded-2xl mx-auto flex items-center justify-center text-studelle-emerald/30 shadow-inner">
                      <Calendar size={24} />
                    </div>
                    <p className="text-xs font-serif font-medium text-studelle-emerald/60">
                      {isEn 
                        ? `No examination schedules or results recorded for Semester ${activeSem}.`
                        : `Belum ada jadwal & hasil UAS terdaftar di Semester ${activeSem}.`}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <footer className="pt-6 border-t border-white/5 text-center">
        <p className="text-[11px] font-medium tracking-[0.1em] text-white/20 uppercase">
          MyUT — {isEn ? 'Academic Information System (SIA)' : 'Sistem Informasi Akademik (SIA)'} © 2026
        </p>
      </footer>
    </div>
  );
};

export default Uas;

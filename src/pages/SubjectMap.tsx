import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/src/components/ui/PageHeader';
import { 
  Compass, 
  Plus, 
  Award, 
  Trash2, 
  Edit2, 
  Printer, 
  BookOpen, 
  Layers, 
  CheckCircle2, 
  XCircle,
  Sparkles,
  Search
} from 'lucide-react';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLanguage } from '@/src/contexts/LanguageContext';
import { 
  subscribeSubjectMaps, 
  addSubjectMap, 
  updateSubjectMap, 
  deleteSubjectMap,
  subscribeCourses,
  subscribeGrades
} from '@/src/services/firestoreService';
import { cn } from '@/src/lib/utils';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export const BIDANG_ILMU_LIST = [
  'Matakuliah Wajib Umum dan Kebangsaan',
  'Matakuliah Bahasa Inggris',
  'Matakuliah Matematika & Statistika',
  'Matakuliah Pemrograman dan Komputasi',
  'Matakuliah Data Science & Analytics',
  'Matakuliah Pengembangan Sistem Informasi',
  'Matakuliah Infrastruktur Jaringan & Keamanan TI',
  'Matakuliah Bisnis, Manajemen & IT Governance'
];

export const DEFAULT_UT_COURSES = [
  // Semester 1
  { id: 'ut-mkwu4108', code: 'MKWU4108', name: 'Bahasa Indonesia', sks: 3, semester: 1, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Wajib Umum dan Kebangsaan' },
  { id: 'ut-mkwu4101', code: 'MKWU4101', name: 'Pendidikan Pancasila', sks: 3, semester: 1, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Wajib Umum dan Kebangsaan' },
  { id: 'ut-mkwi4201', code: 'MKWI4201', name: 'Pendidikan Agama Islam', sks: 3, semester: 1, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Wajib Umum dan Kebangsaan' },
  { id: 'ut-mkwu4102', code: 'MKWU4102', name: 'Pendidikan Kewarganegaraan', sks: 3, semester: 1, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Wajib Umum dan Kebangsaan' },
  { id: 'ut-msim4101', code: 'MSIM4101', name: 'Pemrograman Berbasis Desktop', sks: 3, semester: 1, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Pemrograman dan Komputasi' },
  { id: 'ut-mkwi4101', code: 'MKWI4101', name: 'Bahasa Inggris Akademik', sks: 3, semester: 1, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Bahasa Inggris' },
  
  // Semester 2
  { id: 'ut-msim4201', code: 'MSIM4201', name: 'Struktur Data dan Algoritma', sks: 3, semester: 2, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Pemrograman dan Komputasi' },
  { id: 'ut-msim4202', code: 'MSIM4202', name: 'Basis Data', sks: 3, semester: 2, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Pengembangan Sistem Informasi' },
  { id: 'ut-mata4101', code: 'MATA4101', name: 'Pengantar Matematika', sks: 3, semester: 2, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Matematika & Statistika' },
  { id: 'ut-msim4203', code: 'MSIM4203', name: 'Sistem Operasi', sks: 3, semester: 2, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Infrastruktur Jaringan & Keamanan TI' },
  { id: 'ut-sata4121', code: 'SATA4121', name: 'Metode Statistik', sks: 3, semester: 2, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Matematika & Statistika' },
  { id: 'ut-sata4122', code: 'SATA4122', name: 'Aljabar Linear Elementer', sks: 3, semester: 2, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Matematika & Statistika' },

  // Semester 3
  { id: 'ut-msim4302', code: 'MSIM4302', name: 'Jaringan Komputer', sks: 3, semester: 3, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Infrastruktur Jaringan & Keamanan TI' },
  { id: 'ut-msim4303', code: 'MSIM4303', name: 'Pemrograman Web', sks: 3, semester: 3, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Pemrograman dan Komputasi' },
  { id: 'ut-msim4304', code: 'MSIM4304', name: 'Interaksi Manusia dan Komputer', sks: 3, semester: 3, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Pengembangan Sistem Informasi' },

  // Semester 4
  { id: 'ut-msim4301', code: 'MSIM4301', name: 'Analisis dan Perancangan Sistem', sks: 3, semester: 4, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Pengembangan Sistem Informasi' },
  { id: 'ut-msim4401', code: 'MSIM4401', name: 'Rekayasa Perangkat Lunak', sks: 3, semester: 4, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Pengembangan Sistem Informasi' },
  { id: 'ut-msim4402', code: 'MSIM4402', name: 'Keamanan Sistem Informasi', sks: 3, semester: 4, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Infrastruktur Jaringan & Keamanan TI' },
  { id: 'ut-msim4403', code: 'MSIM4403', name: 'Kecerdasan Buatan', sks: 3, semester: 4, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Data Science & Analytics' },
  { id: 'ut-msim4404', code: 'MSIM4404', name: 'Tata Kelola Teknologi Informasi', sks: 3, semester: 4, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Bisnis, Manajemen & IT Governance' },
  { id: 'ut-mata4110', code: 'MATA4110', name: 'Kalkulus Diferensial', sks: 3, semester: 4, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Matematika & Statistika' },
  { id: 'ut-ekma4111', code: 'EKMA4111', name: 'Pengantar Bisnis dan Manajemen', sks: 3, semester: 4, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Bisnis, Manajemen & IT Governance' },

  // Semester 5 & 6
  { id: 'ut-msim4405', code: 'MSIM4405', name: 'Data Science dan Analitika Terapan', sks: 3, semester: 5, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Data Science & Analytics' },
  { id: 'ut-msim4406', code: 'MSIM4406', name: 'Manajemen Proyek Sistem Informasi', sks: 3, semester: 5, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Bisnis, Manajemen & IT Governance' },
  { id: 'ut-sata4122-rev', code: 'SATA4122-R', name: 'Aljabar Linear Elementer (Revisi)', sks: 3, semester: 5, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Matematika & Statistika', isRevisi: true },
  { id: 'ut-msim4301-rev', code: 'MSIM4301-R', name: 'Analisis dan Perancangan Sistem (Revisi)', sks: 3, semester: 5, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Pengembangan Sistem Informasi', isRevisi: true },
  { id: 'ut-msim4407', code: 'MSIM4407', name: 'Sistem Pendukung Keputusan', sks: 3, semester: 6, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Data Science & Analytics' },
  { id: 'ut-msim4408', code: 'MSIM4408', name: 'Enterprise Resource Planning (ERP)', sks: 3, semester: 6, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Bisnis, Manajemen & IT Governance' },

  // Semester 7 & 8
  { id: 'ut-msim4409', code: 'MSIM4409', name: 'Metodologi Penelitian TI', sks: 3, semester: 7, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Pengembangan Sistem Informasi' },
  { id: 'ut-msim4410', code: 'MSIM4410', name: 'Tugas Akhir Program (TAP)', sks: 6, semester: 8, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Pengembangan Sistem Informasi' },
  { id: 'ut-msim4411', code: 'MSIM4411', name: 'Karya Ilmiah Sistem Informasi', sks: 0, semester: 8, category: 'Non BPro', type: 'Wajib', bidangIlmu: 'Matakuliah Pengembangan Sistem Informasi' }
];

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

const SubjectMap = () => {
  const { user, userId, profile } = useAuth();
  const { language, translateCourseName, translateBidangIlmu, translateCourseType, translateCategory, translateStatus } = useLanguage();
  const isEn = language === 'en';
  const [selectedCategory, setSelectedCategory] = useState<string>(BIDANG_ILMU_LIST[0]);
  const [subjectMaps, setSubjectMaps] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    bidangIlmu: BIDANG_ILMU_LIST[0],
    semester: 1,
    courseCode: '',
    courseName: '',
    sks: 3,
    letterGrade: 'A',
    categoryBPro: 'Non BPro', // 'BPro' | 'Non BPro'
    courseType: 'Wajib' // 'Wajib' | 'Pilihan'
  });

  const [selectedCourseId, setSelectedCourseId] = useState<string>('');

  // Combine user custom courses from Firestore with DEFAULT_UT_COURSES
  const baseCourses = courses && courses.length > 0 ? courses : DEFAULT_UT_COURSES;
  const allAvailableCourses = [...baseCourses].sort((a, b) => {
    const semA = Number(a.semester) || 0;
    const semB = Number(b.semester) || 0;
    if (semA !== semB) return semA - semB;
    return (a.code || a.courseCode || '').localeCompare(b.code || b.courseCode || '');
  });

  useEffect(() => {
    if (userId) {
      setLoading(true);
      const unsubMaps = subscribeSubjectMaps(userId, (data) => {
        setSubjectMaps(data || []);
        setLoading(false);
      });
      const unsubCourses = subscribeCourses(userId, (data) => {
        setCourses(data || []);
      });
      const unsubGrades = subscribeGrades(userId, (data) => {
        setGrades(data || []);
      });
      return () => {
        unsubMaps();
        unsubCourses();
        unsubGrades();
      };
    }
  }, [userId]);

  // Keep formData.bidangIlmu in sync when user switches category tab unless editing
  useEffect(() => {
    if (!editingId) {
      setFormData(prev => ({ ...prev, bidangIlmu: selectedCategory }));
    }
  }, [selectedCategory, editingId]);

  // Helper when selecting a course template to quick-fill
  const handleCourseTemplateSelect = (courseId: string) => {
    setSelectedCourseId(courseId);
    if (!courseId) return;
    const course = allAvailableCourses.find(c => c.id === courseId);
    if (course) {
      // Find grade if existing
      const existingGrade = grades.find(g => 
        (g.courseCode && course.code && g.courseCode.toLowerCase() === course.code.toLowerCase()) || 
        g.courseId === course.id
      );

      const targetBidang = (course as any).bidangIlmu || formData.bidangIlmu;

      setFormData({
        bidangIlmu: targetBidang,
        semester: Number(course.semester) || 1,
        courseCode: course.code || '',
        courseName: course.name || '',
        sks: Number(course.sks) || 3,
        letterGrade: existingGrade?.letterGrade || 'A',
        categoryBPro: course.category || 'Non BPro',
        courseType: course.type || 'Wajib'
      });

      if ((course as any).bidangIlmu && BIDANG_ILMU_LIST.includes((course as any).bidangIlmu)) {
        setSelectedCategory((course as any).bidangIlmu);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !formData.courseCode || !formData.courseName) return;

    setSubmitting(true);
    try {
      const bobot = gradeMapping[formData.letterGrade] ?? 0;
      const mutu = (Number(formData.sks) || 0) * bobot;
      const ket = formData.letterGrade === 'E' ? 'Tidak Lulus' : 'Lulus';

      const payload = {
        bidangIlmu: formData.bidangIlmu,
        semester: Number(formData.semester) || 1,
        courseCode: formData.courseCode.trim().toUpperCase(),
        courseName: formData.courseName.trim(),
        sks: Number(formData.sks) || 0,
        letterGrade: formData.letterGrade,
        categoryBPro: formData.categoryBPro,
        courseType: formData.courseType,
        bobot: bobot,
        mutu: mutu,
        ket: ket
      };

      if (editingId) {
        await updateSubjectMap(userId, editingId, payload);
        setEditingId(null);
      } else {
        await addSubjectMap(userId, payload);
      }

      // Reset form
      setFormData({
        bidangIlmu: selectedCategory,
        semester: 1,
        courseCode: '',
        courseName: '',
        sks: 3,
        letterGrade: 'A',
        categoryBPro: 'Non BPro',
        courseType: 'Wajib'
      });
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (item: any) => {
    setEditingId(item.id);
    setSelectedCategory(item.bidangIlmu || BIDANG_ILMU_LIST[0]);
    setFormData({
      bidangIlmu: item.bidangIlmu || BIDANG_ILMU_LIST[0],
      semester: item.semester || 1,
      courseCode: item.courseCode || '',
      courseName: item.courseName || '',
      sks: item.sks || 3,
      letterGrade: item.letterGrade || 'A',
      categoryBPro: item.categoryBPro || 'Non BPro',
      courseType: item.courseType || 'Wajib'
    });
  };

  const handleDelete = async (id: string) => {
    if (!userId || !window.confirm(isEn ? 'Remove this course from the Subject Map?' : 'Hapus matakuliah dari Peta Bidang Ilmu ini?')) return;
    try {
      await deleteSubjectMap(userId, id);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormData({
      bidangIlmu: selectedCategory,
      semester: 1,
      courseCode: '',
      courseName: '',
      sks: 3,
      letterGrade: 'A',
      categoryBPro: 'Non BPro',
      courseType: 'Wajib'
    });
  };

  // Filter and sort items per selected category
  const activeItems = subjectMaps
    .filter(item => item.bidangIlmu === selectedCategory)
    .filter(item => {
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.courseCode?.toLowerCase().includes(q) ||
        item.courseName?.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const semA = Number(a.semester) || 0;
      const semB = Number(b.semester) || 0;
      if (semA !== semB) return semA - semB;
      return (a.courseCode || '').localeCompare(b.courseCode || '');
    });

  // Calculate statistics for active category
  const activeTotalSKS = activeItems.reduce((sum, item) => sum + (Number(item.sks) || 0), 0);
  const activeTotalMutu = activeItems.reduce((sum, item) => sum + (Number(item.mutu) || 0), 0);
  const activeIP = activeTotalSKS > 0 ? (activeTotalMutu / activeTotalSKS) : 0;

  // Overall Statistics across all Bidang Ilmu
  const overallTotalSKS = subjectMaps.reduce((sum, item) => sum + (Number(item.sks) || 0), 0);
  const overallTotalMutu = subjectMaps.reduce((sum, item) => sum + (Number(item.mutu) || 0), 0);
  const overallIP = overallTotalSKS > 0 ? (overallTotalMutu / overallTotalSKS) : 0;

  // Download / Print PDF Report
  const handleDownloadPDF = async (targetCategory?: string) => {
    try {
      const doc = new jsPDF();
      const PRIMARY_COLOR = [0, 35, 71]; // #002347 Dark Navy Blue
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

      const photoData = await getImageData(
        profile?.photoURL ||
        user?.photoURL ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(profile?.displayName || 'U')}&background=0055a5&color=fff`
      );

      // Header Background (Navy Blue)
      doc.setFillColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
      doc.rect(0, 0, 210, 40, 'F');

      // Header Text (UT Gold)
      doc.setTextColor(255, 209, 0);
      doc.setFont("times", "bold");
      doc.setFontSize(22);
      doc.text("INDONESIA OPEN UNIVERSITY", 105, 20, { align: "center" });

      doc.setFont("times", "bold");
      doc.setFontSize(8);
      doc.text(
        isEn
          ? "Personal Information Academic System (SIA) - Official Subject Field Map"
          : "Personal Information System Academic (SIA) - Transferred from MyUT Website",
        105,
        30,
        { align: "center" }
      );

      // Identity Section title
      const idTitle = isEn ? "STUDENT ACADEMIC PROFILE" : "IDENTITAS MAHASISWA";
      const titleY = 58;

      const labels = [
        { label: isEn ? "FULL NAME" : "NAMA LENGKAP", value: (profile?.displayName || '-').toUpperCase() },
        { label: isEn ? "STUDENT ID (NIM)" : "NIM / ID SISWA", value: profile?.nim || '-' },
        { label: isEn ? "FACULTY" : "FAKULTAS", value: profile?.faculty || (isEn ? 'Not Set' : 'Fakultas Belum Set') },
        { label: isEn ? "STUDY PROGRAMME" : "PROGRAM STUDI", value: profile?.programStudy || (isEn ? 'Not Set' : 'Prodi Belum Set') },
        { label: isEn ? "ACTIVE TERM" : "SEMESTER AKTIF", value: isEn ? `Term ${profile?.semester || 1}` : String(profile?.semester || 1) },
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

      const labelColumnWidth = 45;
      const colonWidth = 3;
      labels.forEach((item, i) => {
        doc.setFont("times", "bold");
        doc.text(item.label, identityBoxX + 4, contentStartY + (i * rowHeight));
        doc.text(":", identityBoxX + 4 + labelColumnWidth, contentStartY + (i * rowHeight));
        doc.setFont("times", "normal");

        const maxWidth = identityBoxWidth - labelColumnWidth - colonWidth - 8;
        doc.text(item.value, identityBoxX + 4 + labelColumnWidth + colonWidth, contentStartY + (i * rowHeight), { maxWidth });
      });

      const contentEndY = boxStartY + boxHeight;
      const tableTitleY = contentEndY + 12;

      const categoryTitle = targetCategory || selectedCategory;
      const isAll = categoryTitle === 'ALL';

      const itemsToPrint = subjectMaps
        .filter(item => isAll ? true : item.bidangIlmu === categoryTitle)
        .sort((a, b) => {
          const semA = Number(a.semester) || 0;
          const semB = Number(b.semester) || 0;
          if (semA !== semB) return semA - semB;
          return (a.courseCode || '').localeCompare(b.courseCode || '');
        });

      doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
      doc.setFont("times", "bold");
      doc.setFontSize(12);
      const displayCategoryTitle = isAll ? '' : translateBidangIlmu(categoryTitle, language);
      const printHeading = isAll 
        ? (isEn ? "ALL ACADEMIC SUBJECT FIELDS SUMMARY" : "INFORMASI PETA REKAPITULASI SEMUA BIDANG ILMU") 
        : (isEn ? `SUBJECT FIELD MAP: ${displayCategoryTitle.toUpperCase()}` : `INFORMASI PETA BIDANG ILMU: ${categoryTitle.toUpperCase()}`);
      doc.text(printHeading, 11, tableTitleY);
      doc.line(11, tableTitleY + 2, 11 + Math.min(188, doc.getTextWidth(printHeading)), tableTitleY + 2);

      let pdfTotalSKS = 0;
      let pdfTotalMutu = 0;

      const tableBody = itemsToPrint.map((item, index) => {
        const sksNum = Number(item.sks) || 0;
        const mutuNum = Number(item.mutu) || 0;
        pdfTotalSKS += sksNum;
        pdfTotalMutu += mutuNum;
        const courseTitle = translateCourseName(item.courseName || '', language) || item.courseName || '-';
        const statusText = (item.letterGrade === 'E' || item.ket === 'Tidak Lulus')
          ? (isEn ? 'Fail' : 'Tidak Lulus')
          : (isEn ? 'Pass' : 'Lulus');

        return [
          (index + 1).toString(),
          isEn ? `Term ${item.semester || 1}` : `Smt ${item.semester || 1}`,
          (item.courseCode || '-').toUpperCase(),
          courseTitle,
          sksNum.toString(),
          item.letterGrade || '-',
          (item.bobot ?? 0).toFixed(2),
          mutuNum.toFixed(2),
          statusText
        ];
      });

      const tableHeaders = isEn
        ? [['NO', 'TERM', 'CODE', 'COURSE MODULE', 'CREDITS', 'GRADE', 'POINT', 'QUALITY', 'STATUS']]
        : [['NO', 'SMT', 'KODE MK', 'NAMA MATAKULIAH', 'SKS', 'NILAI', 'BOBOT', 'MUTU', 'KET']];

      autoTable(doc, {
        startY: tableTitleY + 10,
        head: tableHeaders,
        body: tableBody,
        headStyles: { 
          fillColor: PRIMARY_COLOR as any, 
          textColor: 255, 
          halign: 'center', 
          fontStyle: 'bold', 
          font: 'times', 
          fontSize: 8,
          cellPadding: 4
        },
        bodyStyles: { 
          textColor: TEXT_DARK as any, 
          font: 'times', 
          fontSize: 8, 
          cellPadding: 2.5, 
          lineWidth: 0.1, 
          lineColor: [100, 100, 100] 
        },
        alternateRowStyles: { fillColor: [255, 255, 255] },
        styles: { 
          valign: 'middle', 
          overflow: 'linebreak',
          lineColor: [100, 100, 100],
          minCellHeight: 0.2
        },
        columnStyles: {
          0: { halign: 'center', cellWidth: 10 },
          1: { halign: 'center', cellWidth: 14 },
          2: { halign: 'center', cellWidth: 25 },
          3: { halign: 'left', cellWidth: 78 },
          4: { halign: 'center', cellWidth: 12 },
          5: { halign: 'center', cellWidth: 14 },
          6: { halign: 'center', cellWidth: 14 },
          7: { halign: 'center', cellWidth: 14 },
          8: { halign: 'center', cellWidth: 15 },
        },
        margin: { left: 9, right: 9 }
      });

      const finalYTemp = ((doc as any).lastAutoTable?.finalY || 105) + 8;
      const tableStartPage = 1;
      if (finalYTemp > 240) doc.addPage();
      const finalY = (finalYTemp > 240) ? 20 : finalYTemp;
      const currentPage = (doc as any).internal.getNumberOfPages();

      const pdfIP = pdfTotalSKS > 0 ? (pdfTotalMutu / pdfTotalSKS) : 0;

      // Summary Box
      const boxX = 11;
      const boxW = 188;
      const boxH = 30;
      const dividerX = 110;

      // Background for Right Section
      doc.setFillColor(248, 248, 245);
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

      const labelX = 18;
      const colonX = isEn ? 72 : 64;
      const summaryRowHeight = 6.0;
      const startOffset = 11.5;

      doc.text(isEn ? "TOTAL FIELD CREDITS" : "TOTAL SKS BIDANG ILMU", labelX, finalY + startOffset);
      doc.text(`: ${pdfTotalSKS}`, colonX, finalY + startOffset);

      doc.text(isEn ? "TOTAL FIELD QUALITY POINTS" : "TOTAL MUTU BIDANG ILMU", labelX, finalY + startOffset + summaryRowHeight);
      doc.text(`: ${pdfTotalMutu.toFixed(2)}`, colonX, finalY + startOffset + summaryRowHeight);

      doc.text(isEn ? "TOTAL COURSE MODULES" : "TOTAL MATAKULIAH", labelX, finalY + startOffset + (2 * summaryRowHeight));
      doc.text(`: ${itemsToPrint.length} ${isEn ? 'Courses' : 'Matakuliah'}`, colonX, finalY + startOffset + (2 * summaryRowHeight));

      // Right stats (IP)
      doc.setFontSize(11);
      const rightRowHeight = 10.0;
      const rightStartOffset = 12.5;

      const ipLabel = isAll
        ? (isEn ? "Overall Map GPA" : "IP Kumulatif Peta")
        : (isEn ? "Subject Field GPA" : "IP Bidang Ilmu");
      doc.text(ipLabel, dividerX + 8, finalY + rightStartOffset);
      doc.text(`: ${pdfIP.toFixed(2)}`, dividerX + 48, finalY + rightStartOffset);

      doc.text(isEn ? "Cumulative GPA" : "IP Kumulatif Total", dividerX + 8, finalY + rightStartOffset + rightRowHeight);
      doc.text(`: ${overallIP.toFixed(2)}`, dividerX + 48, finalY + rightStartOffset + rightRowHeight);

      // Outer Box
      const boxBottomY = finalY + boxH + 5;
      doc.setDrawColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
      doc.setLineWidth(0.5);

      if (currentPage > tableStartPage) {
        doc.setPage(1);
        doc.rect(7, tableTitleY - 8, 196, 280 - (tableTitleY - 8), 'S');
        doc.setPage(currentPage);
        doc.rect(7, 10, 196, (boxBottomY) - 10, 'S');
      } else {
        doc.rect(7, tableTitleY - 8, 196, (boxBottomY) - (tableTitleY - 8), 'S');
      }

      // Footer
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 120);
      doc.setFont("times", "normal");
      const dateStr = new Date().toLocaleDateString(isEn ? 'en-GB' : 'id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      const timeStr = new Date().toLocaleTimeString(isEn ? 'en-GB' : 'id-ID', { hour: '2-digit', minute: '2-digit' });
      doc.text(
        isEn
          ? `This document was generated automatically via MyUT Website on: ${dateStr} at ${timeStr}`
          : `Dokumen ini dicetak secara otomatis melalui MyUT Website pada: ${dateStr} pukul ${timeStr}`,
        105,
        285,
        { align: "center" }
      );

      const cleanFilenameName = isAll
        ? (isEn ? 'All_Subject_Fields' : 'Semua_Bidang_Ilmu')
        : (isEn ? translateBidangIlmu(categoryTitle, 'en') : categoryTitle).replace(/[^a-zA-Z0-9]/g, '_');
      doc.save(`${isEn ? 'Subject_Map' : 'Peta_Bidang_Ilmu'}_${cleanFilenameName}_${(profile?.displayName || 'UT').replace(/\s+/g, '_')}.pdf`);
    } catch (err) {
      console.error('PDF export failed:', err);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      <PageHeader 
        title={isEn ? "Academic Subject Map" : "Peta Bidang Ilmu"}
      />

      {/* Top Banner Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="studelle-card p-6 flex items-center justify-between bg-gradient-to-br from-studelle-emerald to-studelle-emerald-dark text-white shadow-xl">
          <div>
            <p className="text-[10px] font-bold tracking-widest text-studelle-gold/80 uppercase">
              {isEn ? 'Active Subject Field GPA' : 'IP Bidang Ilmu Aktif'}
            </p>
            <h3 className="text-3xl font-serif font-bold text-studelle-gold mt-1">
              {activeIP.toFixed(2)}
            </h3>
            <p className="text-[11px] text-white/60 mt-1 truncate max-w-[200px]">
              {translateBidangIlmu(selectedCategory, language)}
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center text-studelle-gold shrink-0 border border-white/10">
            <Award size={28} />
          </div>
        </div>

        <div className="studelle-card p-6 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold tracking-widest text-studelle-emerald/50 uppercase">
              {isEn ? 'Active Field Statistics' : 'Statistik Bidang Aktif'}
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-serif font-bold text-studelle-emerald">{activeTotalSKS}</span>
              <span className="text-xs font-bold text-studelle-emerald/60">{isEn ? 'Credits' : 'SKS'}</span>
              <span className="text-xs text-studelle-emerald/30">•</span>
              <span className="text-lg font-mono font-bold text-studelle-gold">{activeTotalMutu.toFixed(1)}</span>
              <span className="text-[10px] text-studelle-emerald/60">{isEn ? 'Quality' : 'Mutu'}</span>
            </div>
            <p className="text-[11px] text-studelle-emerald/50 mt-1">
              {activeItems.length} {isEn ? 'Registered Courses' : 'Matakuliah Terdaftar'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-studelle-emerald/5 flex items-center justify-center text-studelle-emerald shrink-0">
            <Layers size={24} />
          </div>
        </div>

        <div className="studelle-card p-6 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold tracking-widest text-studelle-emerald/50 uppercase">
              {isEn ? 'Overall Map CGPA' : 'IPK Keseluruhan Bidang Ilmu'}
            </p>
            <h3 className="text-2xl font-serif font-bold text-studelle-emerald mt-1">
              {overallIP.toFixed(2)}
            </h3>
            <p className="text-[11px] text-studelle-emerald/50 mt-1">
              Total {subjectMaps.length} {isEn ? 'Courses' : 'MK'} ({overallTotalSKS} {isEn ? 'Credits' : 'SKS'}, {overallTotalMutu.toFixed(1)} {isEn ? 'Quality' : 'Mutu'})
            </p>
          </div>
          <div className="flex flex-col gap-2 shrink-0">
            <button
              onClick={() => handleDownloadPDF(selectedCategory)}
              disabled={activeItems.length === 0}
              className="studelle-btn-primary py-2 px-3 text-xs flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              title={isEn ? "Print Active Field PDF" : "Cetak PDF Bidang Ilmu Aktif"}
            >
              <Printer size={14} />
              <span>{isEn ? 'Print Field' : 'Cetak Bidang'}</span>
            </button>
            <button
              onClick={() => handleDownloadPDF('ALL')}
              disabled={subjectMaps.length === 0}
              className="bg-studelle-emerald/10 hover:bg-studelle-emerald/15 text-studelle-emerald font-bold py-1.5 px-3 rounded-xl border border-studelle-emerald/20 text-[11px] flex items-center gap-1.5 transition-all disabled:opacity-40 cursor-pointer"
              title={isEn ? "Print All Fields PDF" : "Cetak PDF Semua Bidang Ilmu"}
            >
              <Printer size={13} />
              <span>{isEn ? 'Print All' : 'Cetak Semua'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bidang Ilmu Category Selector Tabs */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-bold tracking-widest text-studelle-emerald/50 uppercase">
            {isEn ? 'Select Subject Field Category:' : 'Pilih Kelompok Bidang Ilmu:'}
          </p>
          <span className="text-xs text-studelle-emerald/60 font-medium">
            {isEn ? '8 Core Categories' : '8 Kategori Utama'}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {BIDANG_ILMU_LIST.map((cat) => {
            const isSelected = selectedCategory === cat;
            const count = subjectMaps.filter(m => m.bidangIlmu === cat).length;
            const catSKS = subjectMaps.filter(m => m.bidangIlmu === cat).reduce((s, m) => s + (Number(m.sks) || 0), 0);
            const catMutu = subjectMaps.filter(m => m.bidangIlmu === cat).reduce((s, m) => s + (Number(m.mutu) || 0), 0);
            const catIP = catSKS > 0 ? (catMutu / catSKS).toFixed(2) : '0.00';

            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  "p-3.5 rounded-2xl text-left border transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[90px]",
                  isSelected
                    ? "bg-studelle-emerald text-white border-studelle-emerald shadow-lg scale-[1.01]"
                    : "bg-studelle-emerald/5 hover:bg-studelle-emerald/10 text-studelle-emerald border-studelle-emerald/10"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className={cn("text-xs font-bold leading-snug line-clamp-2", isSelected ? "text-studelle-gold" : "text-studelle-emerald")}>
                    {translateBidangIlmu(cat, language)}
                  </h4>
                  <span className={cn(
                    "text-[10px] font-mono font-bold px-2 py-0.5 rounded-full shrink-0",
                    isSelected ? "bg-white/20 text-white" : "bg-studelle-emerald/10 text-studelle-emerald"
                  )}>
                    {count} {isEn ? 'Mod' : 'MK'}
                  </span>
                </div>

                <div className="flex items-center justify-between mt-3 pt-2 border-t border-current/10 text-[10px]">
                  <span className="opacity-70 font-medium">{catSKS} {isEn ? 'Credits' : 'SKS'}</span>
                  <span className={cn("font-bold font-mono", isSelected ? "text-studelle-gold" : "text-studelle-emerald")}>
                    {isEn ? 'GPA' : 'IP'}: {catIP}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Form and Table Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Input Form Column */}
        <div className="lg:col-span-4 studelle-card p-6 space-y-5 sticky top-24">
          <div className="flex items-center justify-between pb-4 border-b border-studelle-emerald/10">
            <div className="flex items-center gap-2 text-studelle-emerald">
              <Plus size={20} className="text-studelle-gold" />
              <h3 className="font-serif font-bold text-lg">
                {editingId 
                  ? (isEn ? 'Edit Mapped Course' : 'Edit Matakuliah Bidang Ilmu') 
                  : (isEn ? 'Add Course to Field' : 'Tambah Matakuliah')}
              </h3>
            </div>
            {editingId && (
              <button 
                onClick={handleCancelEdit}
                className="text-[11px] text-red-500 font-bold hover:underline cursor-pointer"
              >
                {isEn ? 'Cancel' : 'Batal'}
              </button>
            )}
          </div>

          {/* Integrated Course Selector from Kurikulum UT */}
          <div className="space-y-1.5 bg-studelle-emerald/5 p-3.5 rounded-2xl border border-studelle-emerald/10">
            <label className="text-[10px] font-bold uppercase tracking-wider text-studelle-emerald/70 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Sparkles size={13} className="text-studelle-gold" />
                <span>{isEn ? 'Select Course (UT Curriculum)' : 'Pilih Matakuliah (Kurikulum UT)'}</span>
              </span>
              <span className="text-[9px] text-studelle-emerald/50 lowercase">
                {isEn ? 'auto-fill' : 'Isi otomatis'}
              </span>
            </label>
            <select
              value={selectedCourseId}
              onChange={(e) => handleCourseTemplateSelect(e.target.value)}
              className="studelle-input bg-white text-slate-900 text-xs font-semibold cursor-pointer border border-studelle-emerald/20"
            >
              <option value="" className="bg-white text-slate-900 font-medium">
                {isEn ? '-- Click to Select Course --' : '-- Klik untuk Pilih Matakuliah --'}
              </option>
              {allAvailableCourses.map(c => (
                <option key={c.id} value={c.id} className="bg-white text-slate-900 font-medium">
                  [{isEn ? `Term ${c.semester || 1}` : `Smt ${c.semester || 1}`}] {c.code} - {translateCourseName(c.name || '', language)} ({c.sks} {isEn ? 'Cr' : 'SKS'})
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Target Bidang Ilmu */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-studelle-emerald/60">
                {isEn ? 'Subject Field Category' : 'Kelompok Bidang Ilmu'}
              </label>
              <select
                value={formData.bidangIlmu}
                onChange={(e) => setFormData({ ...formData, bidangIlmu: e.target.value })}
                className="studelle-input bg-white text-slate-900 text-xs font-medium cursor-pointer"
                required
              >
                {BIDANG_ILMU_LIST.map(cat => (
                  <option key={cat} value={cat} className="bg-white text-slate-900 font-medium">
                    {translateBidangIlmu(cat, language)}
                  </option>
                ))}
              </select>
            </div>

            {/* Semester & Kode MK */}
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-1 space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-studelle-emerald/60">
                  {isEn ? 'Term' : 'Semester'}
                </label>
                <select
                  value={formData.semester}
                  onChange={(e) => setFormData({ ...formData, semester: Number(e.target.value) })}
                  className="studelle-input bg-white text-slate-900 text-xs font-medium cursor-pointer"
                >
                  {[1,2,3,4,5,6,7,8].map(s => (
                    <option key={s} value={s} className="bg-white text-slate-900 font-medium">
                      {isEn ? `Term ${s}` : `Smt ${s}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-2 space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-studelle-emerald/60">
                  {isEn ? 'Course Code' : 'Kode Matakuliah'}
                </label>
                <input
                  type="text"
                  placeholder={isEn ? "e.g. MSIM4101" : "Contoh: MSIM4101"}
                  value={formData.courseCode}
                  onChange={(e) => setFormData({ ...formData, courseCode: e.target.value })}
                  className="studelle-input bg-white text-slate-900 font-mono uppercase text-xs"
                  required
                />
              </div>
            </div>

            {/* Nama Matakuliah */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-studelle-emerald/60">
                {isEn ? 'Course Title' : 'Nama Matakuliah'}
              </label>
              <input
                type="text"
                placeholder={isEn ? "Full course module title" : "Nama lengkap matakuliah"}
                value={formData.courseName}
                onChange={(e) => setFormData({ ...formData, courseName: e.target.value })}
                className="studelle-input bg-white text-slate-900 text-xs"
                required
              />
            </div>

            {/* SKS & Grade */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-studelle-emerald/60">
                  {isEn ? 'Credits' : 'SKS'}
                </label>
                <select
                  value={formData.sks}
                  onChange={(e) => setFormData({ ...formData, sks: Number(e.target.value) })}
                  className="studelle-input bg-white text-slate-900 text-xs font-medium cursor-pointer"
                >
                  {[1, 2, 3, 4, 6].map(n => (
                    <option key={n} value={n} className="bg-white text-slate-900 font-medium">
                      {n} {isEn ? 'Credits' : 'SKS'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-studelle-emerald/60">
                  {isEn ? 'Grade Mark' : 'Grade / Nilai'}
                </label>
                <select
                  value={formData.letterGrade}
                  onChange={(e) => setFormData({ ...formData, letterGrade: e.target.value })}
                  className="studelle-input bg-white text-slate-900 text-xs font-bold cursor-pointer"
                >
                  {Object.keys(gradeMapping).map(g => (
                    <option key={g} value={g} className="bg-white text-slate-900 font-medium">{g}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category Options: BPro/Non BPro & Wajib/Pilihan */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-studelle-emerald/60">
                  {isEn ? 'Programme Category' : 'Kategori Program'}
                </label>
                <select
                  value={formData.categoryBPro}
                  onChange={(e) => setFormData({ ...formData, categoryBPro: e.target.value })}
                  className="studelle-input bg-white text-slate-900 text-xs font-medium cursor-pointer"
                >
                  <option value="Non BPro" className="bg-white text-slate-900 font-medium">
                    {isEn ? 'Non-BPro (Standard)' : 'Non BPro'}
                  </option>
                  <option value="BPro" className="bg-white text-slate-900 font-medium">
                    {isEn ? 'BPro (Practical)' : 'BPro'}
                  </option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-studelle-emerald/60">
                  {isEn ? 'Curriculum Type' : 'Sifat Kurikulum'}
                </label>
                <select
                  value={formData.courseType}
                  onChange={(e) => setFormData({ ...formData, courseType: e.target.value })}
                  className="studelle-input bg-white text-slate-900 text-xs font-medium cursor-pointer"
                >
                  <option value="Wajib" className="bg-white text-slate-900 font-medium">
                    {isEn ? 'Compulsory' : 'Wajib'}
                  </option>
                  <option value="Pilihan" className="bg-white text-slate-900 font-medium">
                    {isEn ? 'Elective' : 'Pilihan'}
                  </option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !formData.courseCode || !formData.courseName}
              className="w-full bg-[#002347] text-[#F4B41A] hover:bg-[#001933] font-bold text-xs py-3.5 mt-2 flex items-center justify-center gap-2 rounded-xl transition-all cursor-pointer shadow-md disabled:opacity-50"
            >
              <Plus size={16} />
              <span>
                {editingId 
                  ? (isEn ? 'Save Changes' : 'Simpan Perubahan') 
                  : (isEn ? 'Add to Subject Map' : 'Tambah ke Peta Bidang Ilmu')}
              </span>
            </button>
          </form>
        </div>

        {/* Table & Content Column */}
        <div className="lg:col-span-8 space-y-6">
          <div className="studelle-card p-6 space-y-6">
            {/* Table Header Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-studelle-emerald/10">
              <div>
                <h3 className="font-serif font-bold text-xl text-studelle-emerald flex items-center gap-2">
                  <span>{translateBidangIlmu(selectedCategory, language)}</span>
                </h3>
                <p className="text-[11px] text-studelle-emerald/50 mt-0.5">
                  {isEn ? 'Sorted Chronologically by Term & Course Code' : 'Diurutkan Alfabetis Berdasarkan Kode Matakuliah'}
                </p>
              </div>

              {/* Actions & Search Box */}
              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <button
                  onClick={() => handleDownloadPDF(selectedCategory)}
                  disabled={activeItems.length === 0}
                  className="bg-[#002347] hover:bg-[#001933] text-white font-bold py-2 px-3.5 rounded-xl text-xs flex items-center gap-2 transition-all cursor-pointer shadow-md shrink-0 disabled:opacity-40"
                  title={isEn ? `Print PDF ${translateBidangIlmu(selectedCategory, 'en')}` : `Cetak PDF ${selectedCategory}`}
                >
                  <Printer size={14} />
                  <span>{isEn ? 'Print PDF' : 'Cetak PDF'}</span>
                </button>

                <div className="relative flex-1 sm:w-60">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-studelle-emerald/40" />
                  <input
                    type="text"
                    placeholder={isEn ? "Search code / course title..." : "Cari Kode / Nama MK..."}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="studelle-input text-xs pl-8 py-2 bg-studelle-emerald/5 border-studelle-emerald/10 w-full"
                  />
                </div>
              </div>
            </div>

            {/* Table View */}
            {loading ? (
              <div className="py-16 text-center text-studelle-emerald/40 space-y-3">
                <div className="w-8 h-8 border-2 border-studelle-emerald/20 border-t-studelle-emerald rounded-full animate-spin mx-auto" />
                <p className="text-xs font-bold">
                  {isEn ? 'Loading Academic Subject Map...' : 'Memuat data Peta Bidang Ilmu...'}
                </p>
              </div>
            ) : activeItems.length === 0 ? (
              <div className="py-16 text-center border-2 border-dashed border-studelle-emerald/10 rounded-2xl bg-studelle-emerald/[0.01] space-y-3">
                <BookOpen size={36} className="mx-auto text-studelle-emerald/20" />
                <h4 className="font-serif font-bold text-studelle-emerald opacity-70">
                  {isEn ? 'No Courses in This Subject Field Yet' : 'Belum Ada Matakuliah di Bidang Ini'}
                </h4>
                <p className="text-xs text-studelle-emerald/40 max-w-md mx-auto">
                  {isEn ? (
                    <>Use the form on the left to add courses to <span className="font-bold text-studelle-emerald">{translateBidangIlmu(selectedCategory, 'en')}</span>.</>
                  ) : (
                    <>Gunakan formulir di sebelah kiri untuk menambahkan matakuliah ke kelompok <span className="font-bold text-studelle-emerald">{selectedCategory}</span>.</>
                  )}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto -mx-6 px-6">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b-2 border-studelle-emerald/10 text-[10px] font-bold tracking-wider text-studelle-emerald/50 uppercase bg-studelle-emerald/5">
                      <th className="py-3 px-3 text-center rounded-l-xl">{isEn ? 'Term' : 'Smt'}</th>
                      <th className="py-3 px-3">{isEn ? 'Course Code' : 'Kode Matkul'}</th>
                      <th className="py-3 px-3">{isEn ? 'Course Title' : 'Nama Matkul'}</th>
                      <th className="py-3 px-2 text-center">{isEn ? 'Credits' : 'SKS'}</th>
                      <th className="py-3 px-2 text-center">{isEn ? 'Grade' : 'Grade'}</th>
                      <th className="py-3 px-2 text-center">{isEn ? 'Point' : 'Bobot'}</th>
                      <th className="py-3 px-2 text-center">{isEn ? 'Quality' : 'Mutu'}</th>
                      <th className="py-3 px-2 text-center">{isEn ? 'Status' : 'Ket'}</th>
                      <th className="py-3 px-3 text-center rounded-r-xl">{isEn ? 'Actions' : 'Aksi'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-studelle-emerald/5">
                    {activeItems.map((item) => (
                      <tr 
                        key={item.id} 
                        className="hover:bg-studelle-emerald/5 transition-colors group"
                      >
                        {/* Semester */}
                        <td className="py-3.5 px-3 text-center font-mono font-bold text-studelle-emerald/60">
                          {isEn ? `Term ${item.semester || 1}` : `Smt ${item.semester || 1}`}
                        </td>

                        {/* Kode Matkul + Category Bubbles */}
                        <td className="py-3.5 px-3">
                          <div className="space-y-1">
                            <span className="font-mono font-bold text-studelle-emerald text-xs block">
                              {item.courseCode}
                            </span>
                            {/* Badges under Kode Matkul as requested */}
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className={cn(
                                "text-[9px] font-bold px-2 py-0.5 rounded-full border",
                                item.categoryBPro === 'BPro'
                                  ? "bg-amber-500/10 text-amber-700 border-amber-500/20"
                                  : "bg-studelle-emerald/10 text-studelle-emerald border-studelle-emerald/20"
                              )}>
                                {translateCategory(item.categoryBPro || 'Non BPro')}
                              </span>
                              <span className={cn(
                                "text-[9px] font-bold px-2 py-0.5 rounded-full border",
                                item.courseType === 'Pilihan'
                                  ? "bg-purple-500/10 text-purple-700 border-purple-500/20"
                                  : "bg-blue-500/10 text-blue-700 border-blue-500/20"
                              )}>
                                {translateCourseType(item.courseType || 'Wajib')}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Nama Matkul */}
                        <td className="py-3.5 px-3 font-medium text-studelle-emerald leading-snug">
                          {translateCourseName(item.courseName || '', language)}
                        </td>

                        {/* SKS */}
                        <td className="py-3.5 px-2 text-center font-bold text-studelle-emerald">
                          {item.sks}
                        </td>

                        {/* Grade */}
                        <td className="py-3.5 px-2 text-center">
                          <span className="bg-studelle-gold/20 text-amber-900 font-serif font-bold text-sm px-2.5 py-0.5 rounded-lg inline-block border border-studelle-gold/30">
                            {item.letterGrade}
                          </span>
                        </td>

                        {/* Bobot */}
                        <td className="py-3.5 px-2 text-center font-mono font-medium text-studelle-emerald/70">
                          {(item.bobot ?? 0).toFixed(2)}
                        </td>

                        {/* Mutu */}
                        <td className="py-3.5 px-2 text-center font-mono font-bold text-studelle-emerald">
                          {(item.mutu ?? 0).toFixed(2)}
                        </td>

                        {/* Ket */}
                        <td className="py-3.5 px-2 text-center">
                          {item.letterGrade === 'E' || item.ket === 'Tidak Lulus' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full border border-red-200">
                              <XCircle size={11} />
                              <span>{isEn ? 'Fail' : 'TL'}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                              <CheckCircle2 size={11} />
                              <span>{translateStatus('Lulus')}</span>
                            </span>
                          )}
                        </td>

                        {/* Aksi */}
                        <td className="py-3.5 px-3 text-center">
                          <div className="flex items-center justify-center gap-1 opacity-80 group-hover:opacity-100">
                            <button
                              onClick={() => handleEdit(item)}
                              className="p-1.5 hover:bg-studelle-emerald/10 text-studelle-emerald rounded-lg transition-colors cursor-pointer"
                              title={isEn ? "Edit" : "Edit"}
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              onClick={() => handleDelete(item.id)}
                              className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg transition-colors cursor-pointer"
                              title={isEn ? "Delete" : "Hapus"}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Table Footer Summary Box */}
            {activeItems.length > 0 && (
              <div className="pt-4 border-t border-studelle-emerald/10 flex flex-col sm:flex-row items-center justify-between gap-4 bg-studelle-emerald/5 p-4 rounded-2xl">
                <div className="flex items-center gap-4 text-xs font-bold text-studelle-emerald">
                  <span>{isEn ? 'Total Courses:' : 'Total Matakuliah:'} <strong className="font-mono text-studelle-gold">{activeItems.length}</strong></span>
                  <span>•</span>
                  <span>{isEn ? 'Total Credits:' : 'Total SKS:'} <strong className="font-mono text-studelle-gold">{activeTotalSKS}</strong></span>
                  <span>•</span>
                  <span>{isEn ? 'Total Quality:' : 'Total Mutu:'} <strong className="font-mono text-studelle-gold">{activeTotalMutu.toFixed(2)}</strong></span>
                </div>
                <div className="bg-studelle-emerald text-white px-4 py-1.5 rounded-xl font-bold text-xs flex items-center gap-2">
                  <span className="text-studelle-gold">{isEn ? 'Field GPA:' : 'IP Bidang Ilmu:'}</span>
                  <span className="font-mono text-sm text-studelle-gold font-serif">{activeIP.toFixed(2)}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SubjectMap;

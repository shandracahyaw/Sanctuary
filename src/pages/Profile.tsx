import React, { useState, useRef } from 'react';
import { Save, User as UserIcon, ShieldCheck, Loader2, LogOut, Camera, Heart, Trash2 } from 'lucide-react';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLanguage } from '@/src/contexts/LanguageContext';
import { saveUserProfile } from '@/src/services/firestoreService';
import { cn, resolveProfilePhotoUrl } from '@/src/lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { PageHeader } from '@/src/components/ui/PageHeader';

const Profile = () => {
  const { user, username, userId, profile, refreshProfile, logout, setProfileState } = useAuth();
  const { language } = useLanguage();
  const isEn = language === 'en';
  const [submitting, setSubmitting] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tempPhoto, setTempPhoto] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [formData, setFormData] = useState({
    displayName: profile?.displayName || '',
    nim: profile?.nim || '',
    faculty: profile?.faculty || '',
    programStudy: profile?.programStudy || '',
    username: profile?.username || '',
    semester: profile?.semester || 1,
    status: profile?.status || 'Aktif',
  });

  React.useEffect(() => {
    if (profile) {
      setFormData({
        displayName: profile.displayName || '',
        nim: profile.nim || '',
        faculty: profile.faculty || '',
        programStudy: profile.programStudy || '',
        username: profile.username || '',
        semester: profile.semester || 1,
        status: profile.status || 'Aktif',
      });
    }
  }, [profile]);

  const handleSave = async (customProfile?: any) => {
    if (!userId) return;
    
    // Check if customProfile is an event object (common when called via onClick)
    const isEvent = customProfile && (customProfile.nativeEvent || customProfile.currentTarget);
    const profileData = isEvent ? null : customProfile;
    
    setSubmitting(true);
    setSaveFeedback(null);
    
    // Immediate state update for "instant" feel, keeping fallback reference in case save fails
    const previousProfile = profile;
    const rawToSave = profileData || {
      ...profile,
      ...formData,
      semester: Number(formData.semester) || 1,
    };
    setProfileState(rawToSave);
    
    try {
      await saveUserProfile(userId, rawToSave);
      await refreshProfile();
      setTempPhoto(null);
      if (!profileData) {
        setSaveFeedback({
          type: 'success',
          text: isEn ? 'Profile changes saved.' : 'Perubahan profil berhasil disimpan.',
        });
      }
    } catch (err) {
      console.error('Failed to save profile:', err);
      if (previousProfile) setProfileState(previousProfile);
      setSaveFeedback({
        type: 'error',
        text: isEn
          ? 'Failed to save changes. Please check your input lengths and try again.'
          : 'Gagal menyimpan perubahan. Periksa isian Anda lalu coba lagi.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setPhotoError(null);
    if (file) {
      // Check file size (Firestore limit is 1MB for whole doc, keep image small)
      if (file.size > 800000) {
        setPhotoError(
          isEn
            ? 'Photo is too large. Please select an image under 800KB.'
            : 'Ukuran foto terlalu besar. Pilih gambar di bawah 800KB.'
        );
        e.target.value = '';
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setTempPhoto(base64String);
        
        // Auto-save the image update
        const updatedProfile = { 
          ...profile, 
          ...formData,
          photoURL: base64String 
        };
        handleSave(updatedProfile);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const handleDeletePhoto = async () => {
    if (!userId || submitting) return;
    setPhotoError(null);
    setTempPhoto(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    const updatedProfile = {
      ...profile,
      ...formData,
      photoURL: '',
    };
    await handleSave(updatedProfile);
  };

  const resolvedPhoto = tempPhoto !== null ? tempPhoto : resolveProfilePhotoUrl(profile, user);
  const hasPhoto = Boolean(resolvedPhoto);
  const displayAvatarSrc =
    resolvedPhoto ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(profile?.displayName || 'User')}&background=064e3b&color=fff`;

  return (
    <div className="space-y-8 pb-16 pt-4">
      <PageHeader title={isEn ? "User Profile" : "Profil Pengguna"} showStatus />

      {/* Main Profile Info Card */}
      <div className="studelle-card p-6 md:p-8 flex flex-col md:flex-row items-center gap-6 md:gap-8 relative overflow-hidden ring-1 ring-white/10 shadow-xl">
        <div className="flex flex-col items-center gap-3 shrink-0">
          <div className="relative group">
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              accept="image/*" 
              className="hidden" 
            />
            <div 
              onClick={handleImageClick}
              className="w-28 h-28 md:w-32 md:h-32 rounded-3xl bg-studelle-emerald-dark p-1 overflow-hidden shadow-xl rotate-1 transition-transform group-hover:rotate-0 duration-500 cursor-pointer"
            >
              <img 
                src={displayAvatarSrc} 
                alt="Profile" 
                className="w-full h-full object-cover rounded-2xl"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-studelle-emerald/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[2px]">
                {submitting ? <Loader2 size={24} className="text-white animate-spin" /> : <Camera size={24} className="text-white" />}
              </div>
            </div>
            <button
              type="button"
              onClick={handleImageClick}
              disabled={submitting}
              title={isEn ? 'Change photo' : 'Ganti foto'}
              className="absolute -bottom-1 -right-1 bg-studelle-accent text-white p-2 rounded-xl shadow-lg z-10 cursor-pointer hover:scale-110 transition-transform active:scale-95 disabled:opacity-60"
            >
               <Camera size={16} />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleImageClick}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-studelle-emerald/10 text-studelle-emerald hover:bg-studelle-emerald hover:text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <Camera size={13} />
              <span>{hasPhoto ? (isEn ? 'Change' : 'Ganti') : (isEn ? 'Upload' : 'Unggah')}</span>
            </button>
            {hasPhoto && (
              <button
                type="button"
                onClick={handleDeletePhoto}
                disabled={submitting}
                title={isEn ? 'Delete profile photo' : 'Hapus foto profil'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 border border-red-200 text-red-600 hover:bg-red-600 hover:text-white hover:border-red-600 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 size={13} />
                <span>{isEn ? 'Delete' : 'Hapus'}</span>
              </button>
            )}
          </div>
          {photoError && (
            <p className="text-[11px] text-red-600 font-semibold text-center max-w-[180px]">
              {photoError}
            </p>
          )}
        </div>

        <div className="flex-1 space-y-4 text-center md:text-left w-full">
           <div className="space-y-2">
              <div className="flex flex-wrap justify-center md:justify-start items-center gap-2">
                 <span className="bg-studelle-emerald text-white px-3 py-1 rounded-lg text-[10px] font-bold tracking-wider">
                   {isEn ? 'Student' : 'Mahasiswa'}
                 </span>
                 <span className="border border-studelle-emerald/20 px-3 py-1 rounded-lg text-[10px] font-bold tracking-wider text-studelle-emerald opacity-70">
                   NIM #{profile?.nim}
                 </span>
                 <span className="bg-amber-100 text-amber-900 border border-amber-300 px-3 py-1 rounded-lg text-[10px] font-bold tracking-wider">
                   UPBJJ-UT MAKASSAR
                 </span>
              </div>
              <h1 className="text-3xl md:text-5xl font-serif font-bold text-studelle-emerald tracking-tight">
                {profile?.displayName}
              </h1>
              {username && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-amber-50 border border-amber-200 rounded-full text-[9px] text-amber-600 font-bold uppercase tracking-wider mt-1">
                  <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></span>
                  {isEn ? 'Sign-in Method: Local Username' : 'Metode Login: Username Lokal'}
                </div>
              )}
           </div>
           
           <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <MiniStat 
                label={isEn ? "Status" : "Status"} 
                value={isEn ? (profile?.status === 'Aktif' ? 'Active' : profile?.status === 'Cuti' ? 'On Leave' : 'Inactive') : (profile?.status || 'Aktif')} 
              />
              <MiniStat 
                label={isEn ? "Term" : "Semester"} 
                value={isEn ? `Term ${profile?.semester || 1}` : `Semester ${profile?.semester || 1}`} 
              />
              <MiniStat 
                label={isEn ? "Faculty" : "Fakultas"} 
                value={profile?.faculty || '-'} 
              />
              <MiniStat 
                label={isEn ? "Programme of Study" : "Program Studi"} 
                value={profile?.programStudy || '-'} 
              />
           </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Update Form */}
        <div className="lg:col-span-2 studelle-card p-6 md:p-8 space-y-6 shadow-xl">
           <div className="flex items-center gap-4 border-b border-studelle-emerald/10 pb-4">
              <div className="w-10 h-10 bg-studelle-emerald text-white rounded-xl flex items-center justify-center shadow-md shrink-0">
                 <UserIcon size={20} />
              </div>
              <div>
                 <h3 className="text-xl font-serif font-bold text-studelle-emerald leading-none">
                   {isEn ? 'Identity Synchronisation' : 'Sinkronisasi Identitas'}
                 </h3>
                 <p className="text-xs font-medium tracking-wide text-studelle-emerald/50 mt-1">
                   {isEn ? 'Update Profile Details in Real-time' : 'Perbarui Informasi Profil Secara Real-time'}
                 </p>
              </div>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InputGroup label={isEn ? "Full Name" : "Nama Lengkap"} value={formData.displayName} onChange={(v) => setFormData({...formData, displayName: v})} />
              <InputGroup label="Username" value={formData.username} onChange={(v) => setFormData({...formData, username: v})} />
              <InputGroup label={isEn ? "Student ID (NIM)" : "Nomor Induk Mahasiswa (NIM)"} value={formData.nim} onChange={(v) => setFormData({...formData, nim: v})} />
              <InputGroup label={isEn ? "Faculty" : "Fakultas"} value={formData.faculty} onChange={(v) => setFormData({...formData, faculty: v})} />
              <InputGroup label={isEn ? "Programme of Study" : "Program Studi"} value={formData.programStudy} onChange={(v) => setFormData({...formData, programStudy: v})} />
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                   <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
                     {isEn ? 'Term' : 'Semester'}
                   </label>
                   <select 
                     value={formData.semester}
                     onChange={(e) => setFormData({...formData, semester: parseInt(e.target.value)})}
                     className="studelle-input text-xs py-2 bg-studelle-cream border-studelle-emerald/10"
                   >
                     {[1,2,3,4,5,6,7,8].map(s => (
                       <option key={s} value={s}>
                         {isEn ? `Term ${s}` : `Semester ${s}`}
                       </option>
                     ))}
                   </select>
                </div>
                <div className="space-y-1.5">
                   <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">
                     {isEn ? 'Academic Status' : 'Status Akademik'}
                   </label>
                   <select 
                     value={formData.status}
                     onChange={(e) => setFormData({...formData, status: e.target.value})}
                     className="studelle-input text-xs py-2 bg-studelle-cream border-studelle-emerald/10"
                   >
                     <option value="Aktif">{isEn ? 'Active' : 'Aktif'}</option>
                     <option value="Cuti">{isEn ? 'On Leave' : 'Cuti'}</option>
                     <option value="Non-Aktif">{isEn ? 'Inactive' : 'Non-Aktif'}</option>
                   </select>
                </div>
              </div>
           </div>

           <div className="pt-4 border-t border-studelle-emerald/10 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="min-h-[20px]">
                {saveFeedback && (
                  <p
                    className={cn(
                      'text-xs font-bold',
                      saveFeedback.type === 'success' ? 'text-emerald-700' : 'text-red-600'
                    )}
                  >
                    {saveFeedback.text}
                  </p>
                )}
              </div>
              <button 
                onClick={handleSave}
                disabled={submitting}
                className="studelle-button w-full md:w-auto h-11 px-8 text-xs font-bold cursor-pointer"
              >
                 {submitting ? <Loader2 size={18} className="animate-spin" /> : (isEn ? "Save Changes" : "Simpan Perubahan")}
              </button>
           </div>
        </div>

        {/* Account Settings */}
        <div className="flex flex-col gap-6">
           <div className="studelle-card p-6 space-y-4 bg-studelle-emerald text-white group cursor-pointer hover:bg-studelle-accent transition-all duration-500 overflow-hidden relative border-none shadow-xl">
              <ShieldCheck size={90} className="absolute -bottom-6 -right-6 opacity-10 group-hover:scale-110 transition-transform duration-700" />
              <div className="relative z-10 space-y-3">
                 <h4 className="text-xl font-serif font-bold leading-tight">
                   {isEn ? 'Account Security' : 'Keamanan Akun'}
                 </h4>
                 <p className="text-xs font-medium text-white/60 leading-relaxed">
                   {isEn 
                     ? 'Manage credentials and authentication to protect your academic records securely.'
                     : 'Kelola kredensial dan otentikasi untuk melindungi data akademik anda secara aman.'}
                 </p>
                 <button className="text-[10px] font-bold tracking-widest border-b border-white/30 pb-0.5 mt-2 group-hover:border-white transition-all uppercase cursor-pointer">
                   {isEn ? 'Manage Security' : 'Kelola Keamanan'}
                 </button>
              </div>
           </div>

           <div className="studelle-card p-6 space-y-4 border-studelle-emerald/10 flex flex-col justify-between shadow-lg">
              <div className="space-y-2">
                 <h4 className="text-xl font-serif font-bold text-studelle-emerald">
                   {isEn ? 'Sign Out' : 'Logout'}
                 </h4>
                 <p className="text-xs font-medium text-studelle-emerald/50 leading-relaxed">
                   {isEn 
                     ? 'End the current academic session and secure your portal.'
                     : 'Selesaikan sesi akademik saat ini dan amankan portal anda.'}
                 </p>
              </div>
              <button 
                onClick={() => setShowLogoutConfirm(true)}
                className="w-full flex items-center justify-center gap-3 h-11 rounded-xl border-2 border-studelle-emerald text-studelle-emerald text-xs font-bold tracking-wider hover:bg-studelle-emerald hover:text-white transition-all duration-300 cursor-pointer"
              >
                 <LogOut size={16} />
                 <span>{isEn ? 'Sign Out from System' : 'Keluar dari Sistem'}</span>
              </button>
           </div>
        </div>
      </div>

      {/* Logout Confirmation Modal */}
      <AnimatePresence>
        {showLogoutConfirm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-8">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLogoutConfirm(false)}
              className="absolute inset-0 bg-studelle-emerald-dark/95 backdrop-blur-2xl"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="studelle-card p-8 max-w-md w-full bg-studelle-cream border-studelle-emerald/10 relative z-10 space-y-6 text-center shadow-2xl"
            >
               <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center text-red-500 mx-auto shadow-inner">
                  <LogOut size={32} />
               </div>
               <div className="space-y-2">
                  <h3 className="text-2xl font-serif font-bold text-studelle-emerald">
                    {isEn ? 'End This Session?' : 'Selesaikan Sesi Ini?'}
                  </h3>
                  <p className="text-xs font-medium text-studelle-emerald/60 leading-relaxed tracking-wider px-4">
                    {isEn 
                      ? 'Your academic portal will be locked automatically once you sign out.'
                      : 'Portal akademik anda akan terkunci secara otomatis setelah anda keluar.'}
                  </p>
               </div>
               <div className="flex flex-col sm:flex-row gap-3">
                  <button 
                    onClick={() => setShowLogoutConfirm(false)}
                    className="flex-1 h-11 rounded-xl border-2 border-studelle-emerald/10 text-studelle-emerald text-[10px] font-bold tracking-widest uppercase hover:bg-studelle-emerald/5 transition-all cursor-pointer"
                  >
                    {isEn ? 'Cancel' : 'Batal'}
                  </button>
                  <button 
                    onClick={logout}
                    className="flex-1 h-11 rounded-xl bg-studelle-emerald text-white text-[10px] font-bold tracking-widest uppercase hover:bg-studelle-accent shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{isEn ? 'Yes, Sign Out' : 'Ya, Saya Ingin Keluar'}</span>
                  </button>
               </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <footer className="pt-8 border-t border-white/5 text-center">
        <p className="text-[11px] font-medium tracking-[0.1em] text-white/20">
          MyUT Website — Personal Information Academic System (SIA) © 2026
        </p>
      </footer>
    </div>
  );
};

const MiniStat = ({ label, value }: { label: string, value: string | number }) => (
  <div className="bg-studelle-emerald/5 p-2.5 rounded-xl border border-studelle-emerald/10">
     <p className="text-[8px] font-bold text-studelle-emerald opacity-50 uppercase tracking-wider">{label}</p>
     <p className="text-xs font-serif font-bold text-studelle-emerald mt-0.5 truncate">{value}</p>
  </div>
);

const InputGroup = ({ label, value, onChange }: { label: string, value: string, onChange: (v: string) => void }) => (
  <div className="space-y-1.5">
     <label className="text-[10px] font-bold tracking-wider text-studelle-emerald/70 uppercase ml-1">{label}</label>
     <input 
       type="text" 
       value={value}
       onChange={(e) => onChange(e.target.value)}
       className="studelle-input text-xs py-2"
     />
  </div>
);

export default Profile;

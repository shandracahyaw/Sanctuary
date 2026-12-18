import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  type User 
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { saveUserProfile, getUserProfile } from '../services/firestoreService';

interface AuthContextType {
  user: User | null;
  username: string | null;
  userId: string | null;
  profile: any | null;
  loading: boolean;
  error: string | null;
  loginWithGoogle: () => Promise<void>;
  loginWithUsername: (username: string, pass: string) => Promise<void>;
  registerWithUsername: (username: string, pass: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setProfileState: (data: any) => void;
}

const safeGetStorage = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeSetStorage = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore restricted storage errors
  }
};

const safeRemoveStorage = (key: string): void => {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore restricted storage errors
  }
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [username, setUsername] = useState<string | null>(() => safeGetStorage('studelle_session_user'));
  const [profile, setProfile] = useState<any | null>(() => {
    try {
      const cached = safeGetStorage('studelle_cached_profile');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const ALLOWED_EMAIL = 'shandracahya27@gmail.com';
  const ALLOWED_USERNAMES = ['escewescw', 'shandra'];

  const fetchProfile = async (uid: string) => {
    try {
      const data = await getUserProfile(uid);
      setProfile(data);
      if (data) safeSetStorage('studelle_cached_profile', JSON.stringify(data));
      return data;
    } catch (err) {
      console.error('Error fetching profile:', err);
      return profile; // Fallback to current state
    }
  };

  useEffect(() => {
    let settled = false;
    const safetyTimer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        setLoading(false);
      }
    }, 8000);

    const unsubscribe = onAuthStateChanged(
      auth,
      async (currentUser) => {
        try {
          if (currentUser) {
            if (currentUser.email !== ALLOWED_EMAIL) {
              console.error('Access denied for email:', currentUser.email);
              await signOut(auth);
              setError(`Akses ditolak. Aplikasi ini bersifat privat.`);
              return;
            }

            setUser(currentUser);
            setUsername(null);
            safeRemoveStorage('studelle_session_user');

            let localProfile = await fetchProfile(currentUser.uid);
            if (!localProfile) {
              const initialProfile = {
                displayName: currentUser.displayName || 'Mahasiswa Terhormat',
                nim: '000000000',
                faculty: 'Fakultas Belum Set',
                programStudy: 'Prodi Belum Set',
                username: `@${currentUser.email?.split('@')[0].toUpperCase()}`,
                semester: 1,
                status: 'Aktif' as const,
                photoURL: currentUser.photoURL || '',
              };
              try {
                await saveUserProfile(currentUser.uid, initialProfile);
                await fetchProfile(currentUser.uid);
              } catch (saveErr) {
                console.error('Error saving initial profile:', saveErr);
                setProfile(initialProfile);
              }
            }
          } else {
            setUser(null);
            const storedUsername = safeGetStorage('studelle_session_user');
            if (storedUsername) {
              if (!ALLOWED_USERNAMES.includes(storedUsername.toLowerCase())) {
                safeRemoveStorage('studelle_session_user');
                setUsername(null);
                setProfile(null);
              } else {
                setUsername(storedUsername);
                await fetchProfile(storedUsername);
              }
            } else {
              setProfile(null);
            }
          }
        } catch (err) {
          console.error('Auth state initialization error:', err);
        } finally {
          settled = true;
          window.clearTimeout(safetyTimer);
          setLoading(false);
        }
      },
      (authErr) => {
        console.error('Firebase auth listener error:', authErr);
        settled = true;
        window.clearTimeout(safetyTimer);
        setLoading(false);
      }
    );

    return () => {
      window.clearTimeout(safetyTimer);
      unsubscribe();
    };
  }, []);

  const loginWithGoogle = async () => {
    setError(null);
    setLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      // Add custom parameters to force identity selection if needed
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      
      if (result.user.email !== ALLOWED_EMAIL) {
        throw new Error('Email tidak diizinkan mengakses aplikasi ini.');
      }
    } catch (err: any) {
      console.error('Google Sign-In Error:', err);
      handleAuthError(err);
    } finally {
      setLoading(false);
    }
  };

  const loginWithUsername = async (identifier: string, pass: string) => {
    setError(null);
    setLoading(true);
    try {
      const cleanId = identifier.toLowerCase().trim().replace('@', '');
      
      if (!ALLOWED_USERNAMES.includes(cleanId)) {
        throw new Error('Akses ditolak. Username tidak diizinkan.');
      }

      const userData = await getUserProfile(cleanId);
      
      if (!userData) {
        throw new Error('Username tidak ditemukan.');
      }

      if (userData.password !== pass) {
        throw new Error('Password salah.');
      }

      // Success
      safeSetStorage('studelle_session_user', cleanId);
      setUsername(cleanId);
      setProfile(userData);
      setUser(null);
    } catch (err: any) {
      setError(err.message || 'Login gagal.');
    } finally {
      setLoading(false);
    }
  };

  const registerWithUsername = async (identifier: string, pass: string, name: string) => {
    setError(null);
    setLoading(true);
    try {
      const cleanId = identifier.toLowerCase().trim().replace('@', '');

      if (!ALLOWED_USERNAMES.includes(cleanId)) {
        throw new Error('Registrasi ditolak. Aplikasi ini bersifat privat.');
      }

      const existing = await getUserProfile(cleanId);
      if (existing) {
        throw new Error('Username sudah digunakan.');
      }
      
      const initialProfile = {
        displayName: name,
        nim: '000000000',
        faculty: 'Fakultas Belum Set',
        programStudy: 'Prodi Belum Set',
        username: `@${cleanId.toUpperCase()}`,
        password: pass, // Manual store
        semester: 1,
        status: 'Aktif' as const,
        photoURL: '',
      };
      
      await saveUserProfile(cleanId, initialProfile);
      
      safeSetStorage('studelle_session_user', cleanId);
      setUsername(cleanId);
      setProfile(initialProfile);
      setUser(null);
    } catch (err: any) {
      setError(err.message || 'Registrasi gagal.');
    } finally {
      setLoading(false);
    }
  };

  const handleAuthError = (err: any) => {
    if (err.code === 'auth/popup-closed-by-user') {
      setError('Jendela login ditutup.');
    } else {
      setError(err.message || 'Terjadi kesalahan.');
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      safeRemoveStorage('studelle_session_user');
      safeRemoveStorage('studelle_cached_profile');
      setUsername(null);
      setUser(null);
      setProfile(null);
    } catch (err) {
      console.error('Logout failed:', err);
    }
  };

  const refreshProfile = async () => {
    const uid = user?.uid || username;
    if (uid) await fetchProfile(uid);
  };

  const setProfileState = (data: any) => {
    setProfile(data);
    if (data) safeSetStorage('studelle_cached_profile', JSON.stringify(data));
  };

  const userId = user?.uid || username;

  return (
    <AuthContext.Provider value={{ user, username, userId, profile, loading, error, loginWithGoogle, loginWithUsername, registerWithUsername, logout, refreshProfile, setProfileState }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};


import { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import api from '../lib/api';

export interface Student extends ProfileDetails {
  is_admin: boolean;
  full_name: string;
  usn: string;
  email: string;
  created_at: string;
  profile_updated_at: string | null;
}

export interface ProfileDetails {
  display_name: string | null;
  headline: string | null;
  bio: string | null;
  looking_for: string | null;
  skills: string[];
  phone: string | null;
  branch: string | null;
  semester: number | null;
  section: string | null;
}

interface AuthContextType {
  student: Student | null;
  loading: boolean;
  refreshStudent: () => Promise<Student | null>;
  updateProfile: (changes: Partial<ProfileDetails>) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [student, setStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(true);
  const studentToken = useRef<string | null>(null);

  const updateProfile = async (changes: Partial<ProfileDetails>) => {
    const token = localStorage.getItem('campus_token');
    if (!token || !student || token !== studentToken.current) throw new Error('Session ended');
    const { data } = await api.patch<Student>('/me', changes, {
      headers: { Authorization: 'Bearer ' + token },
    });
    if (localStorage.getItem('campus_token') !== token) throw new Error('Session changed');
    setStudent(data);
  };

  const signOut = () => {
    studentToken.current = null;
    localStorage.removeItem('campus_token');
    localStorage.removeItem('campus_student');
    setStudent(null);
  };

  const refreshStudent = async () => {
    const token = localStorage.getItem('campus_token');

    if (!token) {
      setStudent(null);
      return null;
    }

    try {
      const response = await api.get<Student>('/me', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (localStorage.getItem('campus_token') !== token) return null;
      studentToken.current = token;
      setStudent(response.data);
      return response.data;
    } catch {
      if (localStorage.getItem('campus_token') === token) signOut();
      return null;
    }
  };

  useEffect(() => {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('campus.profile.')) localStorage.removeItem(key);
    }
    localStorage.removeItem('campus_student');
    refreshStudent().finally(() => setLoading(false));
    const syncSession = (event: StorageEvent) => {
      if (event.key === 'campus_token' || event.key === null) void refreshStudent();
    };
    window.addEventListener('storage', syncSession);
    return () => window.removeEventListener('storage', syncSession);
  }, []);

  return (
    <AuthContext.Provider value={{ student, loading, refreshStudent, updateProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }

  return context;
}

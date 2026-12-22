
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import api from '../lib/api';

export interface Student {
  is_admin: boolean;
  full_name: string;
  usn: string;
  email: string;
  phone: string | null;
  branch: string | null;
  semester: number | null;
  section: string | null;
}

interface AuthContextType {
  student: Student | null;
  loading: boolean;
  refreshStudent: () => Promise<Student | null>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [student, setStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(true);

  const signOut = () => {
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
      setStudent(response.data);
      return response.data;
    } catch {
      if (localStorage.getItem('campus_token') === token) signOut();
      return null;
    }
  };

  useEffect(() => {
    localStorage.removeItem('campus_student');
    refreshStudent().finally(() => setLoading(false));
    const syncSession = (event: StorageEvent) => {
      if (event.key === 'campus_token' || event.key === null) void refreshStudent();
    };
    window.addEventListener('storage', syncSession);
    return () => window.removeEventListener('storage', syncSession);
  }, []);

  return (
    <AuthContext.Provider value={{ student, loading, refreshStudent, signOut }}>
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

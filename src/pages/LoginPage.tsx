import { AccountLayout } from '../components/common/AccountLayout';

import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import api, { explain } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshStudent } = useAuth();

  const [usn, setUsn] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const successMessage = location.state?.message;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await api.post('/login', {
        usn: usn.trim().toUpperCase(),
        password,
      });

      localStorage.setItem(
        'campus_token',
        response.data.access_token
      );

      if (!(await refreshStudent())) {
        setError('Could not load your account. Please sign in again.');
        return;
      }

      navigate('/', { replace: true });

    } catch (err) {
      setError(explain(err, 'Could not sign in. Check that the server is running.',
        'Check your USN and password and try again.'));
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full px-4 py-2.5 rounded-xl border border-[#D8D3C4] bg-white text-black outline-none focus:border-campus-green transition';

  return (
    <AccountLayout title="Welcome back" subtitle="Sign in with your university seat number.">
        <form onSubmit={handleSubmit}>

          {successMessage && (
            <div className="mb-5 p-3 rounded-xl bg-[#EDF0E3] text-[#59633B] text-sm">
              {successMessage}
            </div>
          )}

          <div className="mb-5">

            <label htmlFor="login-text" className="block text-sm font-semibold mb-2">
              University Seat Number (USN)
            </label>

            <input
              required
              id="login-text" autoComplete="username" type="text"
              value={usn}
              onChange={(e) => setUsn(e.target.value)}
              placeholder="Enter your USN"
              className={inputClass}
            />

          </div>

          <div className="mb-5">

            <label htmlFor="login-password" className="block text-sm font-semibold mb-2">
              Password
            </label>

            <input
              required
              id="login-password" autoComplete="current-password" type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className={inputClass}
            />

          </div>

          {error && (
            <div role="alert" className="mb-5 p-3 rounded-xl bg-red-50 text-red-700 text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-campus-green text-white font-bold flex items-center justify-center gap-2 hover:bg-campus-green-hover transition disabled:opacity-50"
          >
            {loading ? 'Signing in…' : 'Sign in'}
            {!loading && <ArrowRight size={18} />}
          </button>

          <p className="text-center text-sm text-campus-navy/75 mt-6">
            New to Campus?{' '}
            <Link
              to="/register"
              className="font-bold text-campus-green-dark hover:underline"
            >
              Create an account
            </Link>
          </p>

        </form>
    </AccountLayout>
  );
};

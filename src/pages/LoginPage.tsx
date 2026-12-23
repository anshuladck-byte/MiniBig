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

  return (
    <AccountLayout title="Welcome back" subtitle="Sign in with your university seat number.">
        <form onSubmit={handleSubmit}>

          {successMessage && (
            <div className="mb-5 rounded-lg bg-campus-green-subtle p-3 text-sm text-campus-green-dark">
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
              className="w-full"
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
              className="w-full"
            />

          </div>

          {error && (
            <div role="alert" className="form-error text-sm mb-5">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="campus-button min-h-[48px] w-full gap-2 bg-campus-green text-white hover:bg-campus-green-hover active:bg-campus-green-dark"
          >
            {loading ? 'Signing in…' : 'Sign in'}
            {!loading && <ArrowRight size={18} />}
          </button>

          <p className="account-switch">
            New to Campus?{' '}
            <Link
              to="/register"
              className="text-action"
            >
              Create an account
            </Link>
          </p>

        </form>
    </AccountLayout>
  );
};

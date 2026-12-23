import { AccountLayout } from '../components/common/AccountLayout';

import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { isAxiosError } from 'axios';
import api from '../lib/api';
import { ArrowRight } from 'lucide-react';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    usn: '',
    full_name: '',
    email: '',
    password: '',
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [verificationId, setVerificationId] = useState('');
  const [code, setCode] = useState('');
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now);
  const resendSeconds = Math.max(0, Math.ceil((resendAt - now) / 1000));

  useEffect(() => {
    if (!resendAt || resendAt <= Date.now()) return;
    const timer = window.setInterval(() => {
      const currentTime = Date.now();
      setNow(currentTime);
      if (currentTime >= resendAt) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendAt]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (e.target.name === 'email') {
      setVerificationId('');
      setCode('');
      setResendAt(0);
      setError('');
    }
  };

  const showError = (err: unknown, fallback: string) => {
    const detail = isAxiosError<{ detail?: string | { msg: string }[] }>(err)
      ? err.response?.data?.detail
      : undefined;
    setError((typeof detail === 'string' ? detail : detail?.[0]?.msg) || fallback);
  };

  const sendCode = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post<{ verification_id: string; resend_after: number }>(
        '/register/email-code',
        { email: form.email.trim().toLowerCase() },
      );
      const sentAt = Date.now();
      setVerificationId(data.verification_id);
      setCode('');
      setNow(sentAt);
      setResendAt(sentAt + data.resend_after * 1000);
    } catch (err) {
      showError(err, 'Could not send the verification code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationId) {
      await sendCode();
      return;
    }
    setError('');

    setLoading(true);

    try {
      await api.post('/register', {
        usn: form.usn.trim().toUpperCase(),
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        verification_id: verificationId,
        email_code: code,
      });

      navigate('/login', {
        state: { message: 'Registration successful. Please log in.' },
      });

    } catch (err) {
      showError(err, 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AccountLayout title={verificationId ? 'Verify your email' : 'Create your account'} subtitle={verificationId ? 'Enter the code sent to your student email.' : 'Use your student email to join Campus.'}>
        <form onSubmit={handleSubmit}>

          <fieldset disabled={loading} className="space-y-4">
            <div>
              <label htmlFor="register-usn" className="block text-sm font-semibold mb-2">
                University Seat Number (USN)
              </label>
              <input
                required
                id="register-usn"
                name="usn"
                autoComplete="username"
                minLength={5}
                maxLength={30}
                value={form.usn}
                onChange={handleChange}
                placeholder="Enter your USN"
                className="w-full"
              />
            </div>

            <div>
              <label htmlFor="register-name" className="block text-sm font-semibold mb-2">
                Full Name
              </label>
              <input
                required
                id="register-name"
                name="full_name"
                autoComplete="name"
                minLength={2}
                maxLength={100}
                value={form.full_name}
                onChange={handleChange}
                placeholder="Enter your full name"
                className="w-full"
              />
            </div>

            <div>
              <label htmlFor="register-email" className="block text-sm font-semibold mb-2">
                Student Email
              </label>
              <input
                required
                id="register-email"
                type="email"
                name="email"
                autoComplete="email"
                maxLength={254}
                value={form.email}
                onChange={handleChange}
                placeholder="Enter your student email"
                className="w-full"
              />
            </div>

            <div>
              <label htmlFor="register-password" className="block text-sm font-semibold mb-2">
                Password
              </label>
              <input
                required
                id="register-password"
                type="password"
                name="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                value={form.password}
                onChange={handleChange}
                aria-describedby="register-password-help"
                className="w-full"
              />
              <p id="register-password-help" className="metadata mt-1.5">Minimum 8 characters</p>
            </div>

            {verificationId && (
              <div>
                <label htmlFor="register-code" className="block text-sm font-semibold mb-2">
                  Email Verification Code
                </label>
                <p id="register-code-help" role="status" className="metadata mb-2 [overflow-wrap:anywhere]">
                  We sent a six-digit code to {form.email.trim().toLowerCase()}. It expires in 10 minutes.
                </p>
                <input
                  required
                  id="register-code"
                  name="email_code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  aria-describedby="register-code-help"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/[^0-9]/g, ''))}
                  className="w-full"
                />
                <button
                  type="button"
                  disabled={resendSeconds > 0}
                  onClick={sendCode}
                  className="text-action mt-1"
                >
                  {resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : 'Resend code'}
                </button>
              </div>
            )}
          </fieldset>

          {error && (
            <div role="alert" className="form-error text-sm mt-5">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="campus-button min-h-[48px] w-full gap-2 bg-campus-green text-white hover:bg-campus-green-hover active:bg-campus-green-dark mt-5"
          >
            {loading ? 'Please wait…' : verificationId ? 'Verify and create account' : 'Send verification code'}
            {!loading && <ArrowRight size={18} />}
          </button>

          <p className="account-switch">
            Already registered?{' '}
            <Link
              to="/login"
              className="text-action"
            >
              Sign in
            </Link>
          </p>

        </form>
    </AccountLayout>
  );
};

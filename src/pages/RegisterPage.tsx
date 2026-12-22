
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { isAxiosError } from 'axios';
import api from '../lib/api';
import { ArrowRight, GraduationCap } from 'lucide-react';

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

  const inputClass =
    'w-full px-4 py-3 rounded-xl border border-[#D8D3C4] bg-white text-black outline-none focus:border-[#80875B] transition';

  return (
    <div className="min-h-screen bg-[#FFFDF2] flex items-center justify-center p-5">

      <div className="w-full max-w-md">

        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#80875B] text-white mb-4">
            <GraduationCap size={30} />
          </div>

          <h1 className="text-3xl font-extrabold text-black">
            Join Campus
          </h1>

          <p className="text-[#777568] mt-2">
            Create your student account
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#E8E3D5] rounded-3xl p-6 sm:p-9 shadow-sm"
        >

          <h2 className="text-xl font-bold text-black mb-6">
            Student Registration
          </h2>

          <fieldset disabled={loading} className="space-y-5">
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
                className={inputClass}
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
                className={inputClass}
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
                className={inputClass}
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
                placeholder="Minimum 8 characters"
                className={inputClass}
              />
            </div>

            {verificationId && (
              <div>
                <label htmlFor="register-code" className="block text-sm font-semibold mb-2">
                  Email Verification Code
                </label>
                <p id="register-code-help" role="status" className="mb-2 break-words text-sm text-[#777568]">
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
                  className={inputClass}
                />
                <button
                  type="button"
                  disabled={resendSeconds > 0}
                  onClick={sendCode}
                  className="mt-3 text-sm font-bold text-[#737C4C] hover:underline disabled:text-[#777568] disabled:no-underline"
                >
                  {resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : 'Resend code'}
                </button>
              </div>
            )}
          </fieldset>

          {error && (
            <div role="alert" className="mt-5 p-3 rounded-xl bg-red-50 text-red-700 text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-7 py-4 rounded-xl bg-black text-white font-bold flex items-center justify-center gap-2 hover:bg-[#80875B] transition disabled:opacity-50"
          >
            {verificationId ? 'Verify Email and Create Account' : 'Send Verification Code'}
            {!loading && <ArrowRight size={18} />}
          </button>

          <p className="text-center text-sm text-[#777568] mt-6">
            Already registered?{' '}
            <Link
              to="/login"
              className="font-bold text-[#737C4C] hover:underline"
            >
              Login here
            </Link>
          </p>

        </form>

        <p className="text-center text-xs text-[#999384] mt-6">
          Campus · Your college, connected.
        </p>

      </div>
    </div>
  );
};

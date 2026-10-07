import React, { useState } from 'react';
import { ShieldCheck, Mail, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import AnimatedModal from './AnimatedModal';

export default function ChangePasswordModal({ currentUser, onClose, onMinimize, theme }) {
  const isLight = theme === 'light';

  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const userEmail = currentUser?.email || `${currentUser?.name.toLowerCase().replace(/\s+/g, '')}@company.com`;

  // Step 1: Send Security OTP via Email
  const handleSendOtp = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError('');
      setSuccessMessage('');

      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: currentUser.name })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send Security OTP.');

      setOtpSent(true);
      setSuccessMessage(data.message || `Security OTP sent to registered email (${userEmail}).`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP & Change Password
  const handleVerifyOtpAndChange = async (e) => {
    e.preventDefault();
    if (!otpCode.trim()) {
      setError('Please enter the 6-digit Security OTP code.');
      return;
    }

    if (!newPassword) {
      setError('Please enter your new password.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    if (newPassword.length < 4) {
      setError('New password must be at least 4 characters long.');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: currentUser.name,
          otp: otpCode.trim(),
          newPassword
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid or expired OTP code.');

      setSuccessMessage('Password changed & verified successfully!');
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatedModal onClose={onClose} onMinimize={onMinimize} maxWidth="max-w-md" theme={theme}>
      {({ handleClose }) => (
        <>
          <div class="flex items-center space-x-3.5 mb-5">
            <div class="h-11 w-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <ShieldCheck class="w-6 h-6" />
            </div>
            <div>
              <h3 class={`font-extrabold text-xl ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                Email OTP Password Verification
              </h3>
              <p class={`text-xs font-medium ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
                Account: <span class="font-bold">{currentUser?.name}</span> ({currentUser?.specialization || currentUser?.role})
              </p>
            </div>
          </div>

          {error && (
            <div class="mb-4 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 text-xs text-rose-600 dark:text-rose-400 font-bold flex items-center space-x-2">
              <AlertCircle class="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div class="mb-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3 text-xs text-emerald-600 dark:text-emerald-400 font-bold flex items-center space-x-2">
              <CheckCircle2 class="w-4 h-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {!otpSent ? (
            /* STEP 1: REQUEST EMAIL OTP */
            <form onSubmit={handleSendOtp} class="space-y-4">
              <div class={`p-3.5 rounded-2xl border space-y-1 ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}>
                <span class={`text-[11px] font-bold uppercase tracking-wider block ${
                  isLight ? 'text-slate-500' : 'text-[#8b949e]'
                }`}>
                  Registered Verification Email
                </span>
                <div class="flex items-center justify-between">
                  <span class={`text-xs font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                    {userEmail}
                  </span>
                  <Mail class="w-4 h-4 text-amber-500" />
                </div>
              </div>

              <p class={`text-xs leading-relaxed font-medium ${isLight ? 'text-slate-600' : 'text-[#8b949e]'}`}>
                Click the button below to send a 6-digit Security OTP verification code directly to your registered email address.
              </p>

              <div class={`flex items-center justify-end flex-wrap gap-2.5 sm:gap-3 pt-4 border-t ${
                isLight ? 'border-slate-200' : 'border-[#30363d]'
              }`}>
                <button
                  type="button"
                  onClick={handleClose}
                  class={`px-4 py-2.5 text-xs font-bold rounded-xl transition ${
                    isLight
                      ? 'text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200'
                      : 'text-[#c9d1d9] hover:text-white bg-[#21262d] hover:bg-[#30363d]'
                  }`}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={loading}
                  class="px-5 py-2.5 text-xs font-bold text-white btn-premium-primary rounded-xl shadow-md flex items-center space-x-2 transition active:scale-95 disabled:opacity-50"
                >
                  <Send class="w-4 h-4" />
                  <span>{loading ? 'Sending OTP Email...' : 'Send Security OTP'}</span>
                </button>
              </div>
            </form>
          ) : (
            /* STEP 2: ENTER OTP & NEW PASSWORD */
            <form onSubmit={handleVerifyOtpAndChange} class="space-y-4">
              <div>
                <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                  6-Digit Security OTP Code <span class="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="Enter 6-digit OTP from email"
                  class={`w-full border rounded-xl px-4 py-3 font-mono font-extrabold text-base tracking-widest text-center focus:outline-none transition ${
                    isLight
                      ? 'bg-slate-50 border-amber-500 text-slate-900 focus:border-amber-600'
                      : 'bg-[#21262d] border-amber-500 text-[#e6edf3] focus:border-amber-400'
                  }`}
                />
              </div>

              <div>
                <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                  New Password <span class="text-amber-600 dark:text-amber-400">*</span>
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 4 characters"
                  class={`w-full border rounded-xl px-4 py-3 text-xs font-semibold focus:outline-none transition ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500'
                      : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
                  }`}
                />
              </div>

              <div>
                <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                  Confirm New Password <span class="text-amber-600 dark:text-amber-400">*</span>
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  class={`w-full border rounded-xl px-4 py-3 text-xs font-semibold focus:outline-none transition ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500'
                      : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
                  }`}
                />
              </div>

              <div class={`flex flex-wrap items-center justify-between gap-3 pt-4 border-t ${
                isLight ? 'border-slate-200' : 'border-[#30363d]'
              }`}>
                <button
                  type="button"
                  onClick={() => { setOtpSent(false); setError(''); setSuccessMessage(''); }}
                  class="text-xs font-bold text-amber-500 hover:underline"
                >
                  Re-send Email OTP
                </button>

                <div class="flex items-center space-x-2.5 sm:space-x-3 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={handleClose}
                    class={`px-4 py-2.5 text-xs font-bold rounded-xl transition ${
                      isLight
                        ? 'text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200'
                        : 'text-[#c9d1d9] hover:text-white bg-[#21262d] hover:bg-[#30363d]'
                    }`}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={loading}
                    class="px-5 py-2.5 text-xs font-bold text-white btn-premium-primary rounded-xl shadow-md flex items-center space-x-2 transition active:scale-95 disabled:opacity-50"
                  >
                    <CheckCircle2 class="w-4 h-4" />
                    <span>{loading ? 'Verifying...' : 'Verify OTP & Change'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}

        </>
      )}
    </AnimatedModal>
  );
}

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CrosshairIcon } from '@/components/icons/CrosshairIcon';

import {
  INVITATION_CODE_LENGTH,
  PASSWORD_MIN_LENGTH,
  type RegisterMemberRejectReason,
} from '@uav/shared';
import { login, registerMember, useAuthStore } from '@/contexts/auth';

const REJECT_REASON_FIELD: Record<
  RegisterMemberRejectReason['code'],
  'email' | 'code'
> = {
  EMAIL_ALREADY_REGISTERED: 'email',
  INVITATION_ALREADY_USED: 'code',
  INVITATION_IS_EXPIRED: 'code',
  INVITATION_NOT_FOUND: 'code',
};

export default function RegisterPage() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<'email' | 'code' | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const enterStation = async () => {
    try {
      const data = await login({ email, password });
      setAuth(data.accessToken, data.refreshToken, data.user);
      router.push('/');
    } catch {
      router.replace('/login');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    setErrorField(null);

    try {
      const result = await registerMember({ code, email, password });
      if (result.status === 'rejected') {
        setErrorField(REJECT_REASON_FIELD[result.reason.code]);
        setError(result.reason.message);
        setIsLoading(false);
        return;
      }
      await enterStation();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Register failed');
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-grid flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm flex flex-col gap-6">
        {/* Brand mark */}

        <div className="flex flex-col items-center gap-2 text-center">
          <CrosshairIcon size={32} />

          <div className="flex flex-col gap-1">
            <span className="font-mono text-sm font-semibold tracking-[0.25em] text-primary">
              UAV FLEET
            </span>
            <span className="label tracking-[0.15em]">Join your unit</span>
          </div>
        </div>

        {/* Form card */}
        <form
          onSubmit={handleSubmit}
          style={{ borderLeft: '3px solid var(--accent-warn)' }}
          className="flex flex-col gap-4 bg-surface border border-subtle rounded-lg px-6 py-6"
        >
          <div className="flex flex-col gap-1">
            <label htmlFor="code" className="label">
              Invitation code
            </label>
            <input
              id="code"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
              minLength={INVITATION_CODE_LENGTH}
              maxLength={INVITATION_CODE_LENGTH}
              className="input-tactical tracking-[0.2em] uppercase"
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '16px',
                borderColor:
                  errorField === 'code' ? 'var(--accent-critical)' : undefined,
              }}
            />
            <p className="text-secondary text-[12px]">
              The code from your invitation.
            </p>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="email" className="label">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="input-tactical"
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '13px',
                borderColor:
                  errorField === 'email' ? 'var(--accent-critical)' : undefined,
              }}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="password" className="label">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={PASSWORD_MIN_LENGTH}
              className="input-tactical"
            />
            <p className="text-secondary text-[12px]">
              {`At least ${PASSWORD_MIN_LENGTH} characters.`}
            </p>
          </div>

          {error && <p className="error-message">{error}</p>}

          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary w-full"
          >
            {isLoading ? 'REGISTERING...' : 'REGISTER'}
          </button>
        </form>

        <p className="text-center text-secondary text-[13px]">
          Already registered?{' '}
          <Link href="/login" className="text-info">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

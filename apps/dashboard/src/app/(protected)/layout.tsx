'use client';

import { Toaster } from '@/contexts/notifications';
import { Header } from './Header';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/contexts/auth';
import { useRealtimeChannel } from '@/infrastructure/realtime';

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  useRealtimeChannel();

  useEffect(() => {
    if (isHydrated && !accessToken) {
      router.replace('/login');
    }
  }, [isHydrated, accessToken, router]);

  if (!isHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-400">
        Loading...
      </div>
    );
  }

  if (!accessToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-400">
        Redirecting...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-deep">
      <Header />
      <div className="flex-1 min-h-0">{children}</div>
      <Toaster />
    </div>
  );
}

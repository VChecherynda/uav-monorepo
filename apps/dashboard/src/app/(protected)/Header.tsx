import { useConnectionStore } from '@/infrastructure/realtime';
import { ConnectionBadge } from '@/contexts/drones';
import { LogoutButton, useRole } from '@/contexts/auth';
import { CrosshairIcon } from '@/components';
import Link from 'next/link';

export function Header() {
  const status = useConnectionStore((s) => s.status);
  const { isCommander } = useRole();

  return (
    <header className="h-14 flex items-center justify-between px-4 border-b border-subtle bg-surface">
      <div className="flex items-center gap-3">
        <CrosshairIcon />
        <div className="flex flex-col">
          <span
            className="text-xs font-semibold tracking-[0.2em]"
            style={{
              fontFamily: 'var(--font-mono)',
              color: 'var(--text-primary)',
            }}
          >
            UAV FLEET
          </span>
        </div>
      </div>

      {/* Center block */}
      <ConnectionBadge status={status} />

      {/* Right block */}

      <div className="flex items-center gap-3">
        {isCommander ? <Link href="/unit">UNIT</Link> : null}
        <LogoutButton />
      </div>
    </header>
  );
}

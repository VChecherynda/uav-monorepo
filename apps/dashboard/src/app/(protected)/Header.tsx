import { useConnectionStore } from '@/infrastructure/realtime';
import { ConnectionBadge } from '@/contexts/drones';
import { LogoutButton, useRole } from '@/contexts/auth';
import { CrosshairIcon } from '@/components';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function Header() {
  const status = useConnectionStore((s) => s.status);
  const path = usePathname();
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
        <nav className="flex gap-1">
          <Link
            className={`btn-tab px-3 py-1 rounded border ${path === '/plan' ? 'active' : ''}`}
            aria-current={path === '/plan' ? 'page' : undefined}
            href="/plan"
          >
            PLAN
          </Link>
          <Link
            className={`btn-tab px-3 py-1 rounded border ${path === '/' ? 'active' : ''}`}
            aria-current={path === '/' ? 'page' : undefined}
            href="/"
          >
            STATION
          </Link>
        </nav>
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

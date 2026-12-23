'use client';

import { RequireCommander } from '@/contexts/auth';

export default function Unit() {
  return (
    <RequireCommander>
      <h1>Unit</h1>
    </RequireCommander>
  );
}

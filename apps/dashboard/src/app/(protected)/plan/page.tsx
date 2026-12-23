'use client';

import { MapCanvas } from '@/infrastructure/map';
import { GeofenceLayer } from '@/contexts/geofences';

export default function Plan() {
  return (
    <div className="grid grid-cols-12 grid-rows-1 h-full bg-deep">
      <main className="relative col-span-8 overflow-hidden">
        <MapCanvas>
          <GeofenceLayer />
        </MapCanvas>
      </main>

      <aside className="col-span-4 overflow-auto p-3 border border-subtle">
        <h1 className="label">Drafts</h1>
      </aside>
    </div>
  );
}

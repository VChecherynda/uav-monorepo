'use client';

import { MapCanvas } from '@/infrastructure/map';
import { GeofenceLayer } from '@/contexts/geofences';
import {
  MissionRouteLayer,
  MissionViolationLayer,
  DraftMissionPanel,
} from '@/contexts/missions';
import { PlanningModeBadge, RouteDraftLayer } from '@/contexts/routes';

export default function Plan() {
  return (
    <div className="grid grid-cols-12 grid-rows-1 h-full bg-deep">
      <main className="relative col-span-8 overflow-hidden">
        <PlanningModeBadge />

        <MapCanvas>
          <MissionRouteLayer />
          <RouteDraftLayer />
          <GeofenceLayer />
          <MissionViolationLayer />
        </MapCanvas>
      </main>

      <aside className="col-span-4 overflow-auto p-3 border border-subtle">
        <DraftMissionPanel />
      </aside>
    </div>
  );
}

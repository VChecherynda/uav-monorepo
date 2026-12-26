'use client';

import { useGeofences } from '@/contexts/geofences';
import { useDronesStore } from '@/contexts/drones';

import { resolveStartRejection } from '@uav/shared';
import { useMissions } from '../hooks/useMissions';
import { useMissionsStore } from '../stores/useMissionsStore';

import { MissionCard } from './MissionCard';

export const MissionPanel = () => {
  const { isLoading, error } = useMissions();
  const missions = useMissionsStore((s) => s.missions);
  const serverDrones = useDronesStore((s) => s.serverDrones);
  const zones = useGeofences();

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return <div>{error.message}</div>;
  }

  return (
    <div className="flex flex-col gap-4">
      {missions
        .filter((m) => {
          const assignedDrones = serverDrones.filter(
            (d) => d.missionId === m.id,
          );
          const canStartMission =
            zones.length > 0 &&
            resolveStartRejection(m, assignedDrones, zones) === undefined;

          return m.status !== 'draft' || canStartMission;
        })
        .map((m) => (
          <MissionCard key={m.id} mission={m} />
        ))}
    </div>
  );
};

'use client';

import { useMissions } from '../hooks/useMissions';
import { useMissionsStore } from '../stores/useMissionsStore';

import { DraftMissionCard } from './DraftMissionCard';

export const DraftMissionPanel = () => {
  const { isLoading, error } = useMissions();
  const missions = useMissionsStore((s) => s.missions);

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return <div>{error.message}</div>;
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="label">Drafts</h1>
      {missions
        .filter((m) => m.status === 'draft')
        .map((m) => (
          <DraftMissionCard key={m.id} mission={m} />
        ))}
    </div>
  );
};

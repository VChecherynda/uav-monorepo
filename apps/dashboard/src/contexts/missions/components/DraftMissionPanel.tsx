'use client';

import { useState } from 'react';
import { useMissions } from '../hooks/useMissions';
import { useMissionsStore } from '../stores/useMissionsStore';

import { DraftMissionCard } from './DraftMissionCard';
import { NewMissionForm } from './NewMissionForm';

export const DraftMissionPanel = () => {
  const { isLoading, error } = useMissions();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const missions = useMissionsStore((s) => s.missions);

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return <div>{error.message}</div>;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-between items-center">
        <h1 className="label">Drafts</h1>

        {!isFormOpen && (
          <button
            className="btn-rth min-h-11 tracking-[0.08em] px-4 py-1 text-xs rounded border"
            onClick={() => setIsFormOpen(true)}
          >
            NEW MISSION
          </button>
        )}
      </div>

      {isFormOpen && <NewMissionForm onClose={() => setIsFormOpen(false)} />}

      {missions
        .filter((m) => m.status === 'draft')
        .map((m) => (
          <DraftMissionCard key={m.id} mission={m} />
        ))}
    </div>
  );
};

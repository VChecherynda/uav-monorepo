import { MISSION_NAME_MAX_LENGTH } from '@uav/shared';
import { useState } from 'react';
import { useCreateMission } from '../hooks/useCreateMission';

export const NewMissionForm = ({ onClose }: { onClose: () => void }) => {
  const [name, setName] = useState('');
  const { mutate, isPending, error } = useCreateMission();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutate(name.trim(), { onSuccess: onClose });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={'card flex flex-col gap-3 rounded border px-4 py-3 selected'}
    >
      <div className="flex flex-col gap-1">
        <label htmlFor="name" className="label">
          MISSION NAME
        </label>
        <input
          id="name"
          type="text"
          value={name}
          autoFocus
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={MISSION_NAME_MAX_LENGTH}
          className="input-tactical"
          style={{
            borderColor: error?.message ? 'var(--accent-critical)' : undefined,
          }}
        />
        <p className="text-secondary text-[12px]">
          {`Up to ${MISSION_NAME_MAX_LENGTH} characters. Route and drone come next.`}
        </p>
      </div>

      {error?.message && <p className="error-message">{error.message}</p>}

      <div className="flex gap-2 min-w-0">
        <button
          type="submit"
          disabled={isPending || name.trim().length === 0}
          className="btn-primary min-h-11"
        >
          CREATE
        </button>

        <button
          type="button"
          className="btn-rth min-h-11 tracking-[0.08em] px-3.5 py-1 text-xs rounded border"
          onClick={onClose}
        >
          CANCEL
        </button>
      </div>
    </form>
  );
};

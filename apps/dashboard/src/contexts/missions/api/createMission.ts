import { fetchOutcome } from '@/lib/apiFetch';
import { CreateMissionResultSchema } from '@uav/shared';

export async function createMission(name: string) {
  return fetchOutcome('/missions', CreateMissionResultSchema, {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

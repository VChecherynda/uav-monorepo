import { publicApiFetch } from '@/lib/apiFetch';

export async function logoutUser(refreshToken: string): Promise<void> {
  await publicApiFetch<unknown>('/auth/logout', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  });
}

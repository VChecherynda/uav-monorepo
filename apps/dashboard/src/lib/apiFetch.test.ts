import { describe, it, vi, expect } from 'vitest';
import { authorizedFetch, publicApiFetch } from './apiFetch';
import { useAuthStore } from '@/contexts/auth';

describe('apiFetch', () => {
  it('sends 1 refresh request for 2 concurrent 401', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (url, options) => {
        const authorization = new Headers(options?.headers).get(
          'Authorization',
        );

        if (String(url).endsWith('/drones') && authorization === 'Bearer A1') {
          return new Response(null, { status: 401 });
        }

        if (String(url).endsWith('/auth/refresh')) {
          return new Response(
            JSON.stringify({
              accessToken: 'A2',
              refreshToken: 'R2',
            }),
            { status: 200 },
          );
        }

        if (String(url).endsWith('/drones') && authorization === 'Bearer A2') {
          return new Response(null, { status: 200 });
        }

        return new Response(null, { status: 404 });
      });

    useAuthStore.setState({
      accessToken: 'A1',
      refreshToken: 'R1',
    });

    await Promise.all([authorizedFetch('/drones'), authorizedFetch('/drones')]);

    expect(
      fetchSpy.mock.calls.filter((c) => String(c[0]).endsWith('/auth/refresh'))
        .length,
    ).toBe(1);
    expect(
      fetchSpy.mock.calls.filter(
        (c) => new Headers(c[1]?.headers).get('Authorization') === 'Bearer A2',
      ).length,
    ).toBe(2);
  });
});

describe('publicApiFetch', () => {
  it('returns undefined on 204 response', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () => new Response(null, { status: 204 }),
    );

    const result = await publicApiFetch('/auth/logout');

    expect(result).toBe(undefined);
  });
});

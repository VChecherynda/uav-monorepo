import { z } from 'zod';
import { useAuthStore } from '@/contexts/auth';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class ResponseError extends ApiError {
  reason: unknown;

  constructor(message: string, reason: unknown) {
    super(message);
    this.reason = reason;
  }
}

export class TransportError extends ApiError {}
export class MalformedResponseError extends ApiError {}

const TokenPairSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
});

let pendingRefresh: Promise<void> | null = null;

async function refreshTokenPair() {
  const refreshToken = useAuthStore.getState().refreshToken;

  const response = await fetch(`${API_URL}/auth/refresh`, {
    headers: {
      'Content-Type': 'application/json',
    },
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  }).catch((cause) => {
    throw new TransportError('Could not reach the server', { cause });
  });

  if (response.status === 401) {
    useAuthStore.getState().logout();
  }

  if (response.status === 200) {
    let result = null;

    try {
      const data = await response.json();
      result = TokenPairSchema.parse(data);
    } catch (cause) {
      throw new MalformedResponseError('Server sent a malformed response', {
        cause,
      });
    }

    const { accessToken: newAccessToken, refreshToken: newRefreshToken } =
      result;

    useAuthStore.getState().setTokenPair(newAccessToken, newRefreshToken);
  }
}

export async function refreshTokenPairOnce() {
  if (pendingRefresh === null) {
    pendingRefresh = refreshTokenPair();
  }
  try {
    await pendingRefresh;
  } finally {
    pendingRefresh = null;
  }
}

async function fetchOnce(
  path: string,
  accessToken: string | null,
  options?: RequestInit,
) {
  return await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options?.body ? { 'Content-Type': 'application/json' } : {}),
      ...options?.headers,
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
    },
  }).catch((cause) => {
    throw new TransportError('Could not reach the server', { cause });
  });
}

export async function authorizedFetch(path: string, options?: RequestInit) {
  const accessToken = useAuthStore.getState().accessToken;

  const response = await fetchOnce(path, accessToken, options);

  if (response.status === 401) {
    await refreshTokenPairOnce();

    const newAccessToken = useAuthStore.getState().accessToken;
    if (newAccessToken) {
      const retryResponse = await fetchOnce(path, newAccessToken, options);
      if (retryResponse.status === 401) {
        useAuthStore.getState().logout();
      }

      return retryResponse;
    }
  }

  return response;
}

async function parseResponseWithSchema<T>(
  response: Response,
  scheme: z.ZodType<T>,
) {
  let result = null;

  try {
    result = await response.json();
    const { success, data } = scheme.safeParse(result);

    if (success) {
      return data;
    }
  } catch (cause) {
    throw new MalformedResponseError('Server sent a malformed response', {
      cause,
    });
  }

  if (!response.ok) {
    throw new ResponseError(
      result.message ??
        result.reason?.message ??
        result.error ??
        `HTTP status: ${response.status}`,
      result,
    );
  }

  throw new MalformedResponseError('Server sent a malformed response');
}

export async function fetchOutcome<T>(
  path: string,
  scheme: z.ZodType<T>,
  options?: RequestInit,
) {
  const response = await authorizedFetch(path, options);
  return await parseResponseWithSchema(response, scheme);
}

export async function publicFetchOutcome<T>(
  path: string,
  scheme: z.ZodType<T>,
  options?: RequestInit,
) {
  const response = await fetchOnce(path, null, options);
  return await parseResponseWithSchema(response, scheme);
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ error: 'Request failed' }));
    throw new ResponseError(
      error.message ??
        error.reason?.message ??
        error.error ??
        `HTTP status: ${response.status}`,
      error,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json().catch((cause) => {
    throw new MalformedResponseError('Server sent a malformed response', {
      cause,
    });
  });
}

export async function apiFetch<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const response = await authorizedFetch(path, options);
  return await parseResponse(response);
}

export async function publicApiFetch<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetchOnce(path, null, options);
  return await parseResponse(response);
}

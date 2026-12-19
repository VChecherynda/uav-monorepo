import { publicFetchOutcome } from '@/lib/apiFetch';
import { RegisterMemberResultSchema } from '@uav/shared';

export async function registerMember({
  code,
  email,
  password,
}: {
  code: string;
  email: string;
  password: string;
}) {
  return publicFetchOutcome('/auth/register', RegisterMemberResultSchema, {
    method: 'POST',
    body: JSON.stringify({ code, email, password }),
  });
}

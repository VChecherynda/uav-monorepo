import { INVITATION_CODE_LENGTH } from '@uav/shared';
import { randomInt } from 'node:crypto';

export const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function generateInvitationCode() {
  let code = '';

  for (let i = 0; i < INVITATION_CODE_LENGTH; i++) {
    const int = randomInt(ALPHABET.length);
    code += ALPHABET[int];
  }

  return code;
}

import { z } from 'zod';
import { UserSchema } from './auth.js';
import {
  InvitationConflictReasonSchema,
  InvitationNotFoundReasonSchema,
} from './invitation.js';

export const EmailAlreadyRegisteredReasonSchema = z.object({
  code: z.literal('EMAIL_ALREADY_REGISTERED'),
  message: z.string(),
});

export const RegisterMemberRejectReasonSchema = z.discriminatedUnion('code', [
  EmailAlreadyRegisteredReasonSchema,
  InvitationConflictReasonSchema,
  InvitationNotFoundReasonSchema,
]);

export type RegisterMemberRejectReason = z.infer<
  typeof RegisterMemberRejectReasonSchema
>;

export const RegisterMemberRejectedResultSchema = z.object({
  status: z.literal('rejected'),
  reason: RegisterMemberRejectReasonSchema,
});

export const RegisterMemberResultSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('success'),
    user: UserSchema,
  }),
  RegisterMemberRejectedResultSchema,
]);

export type RegisterMemberResult = z.infer<typeof RegisterMemberResultSchema>;

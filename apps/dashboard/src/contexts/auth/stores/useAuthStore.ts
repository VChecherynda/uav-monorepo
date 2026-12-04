import { z } from 'zod';
import { User, UserSchema } from '@uav/shared';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const AuthStateV0Schema = z.object({
  token: z.string().nullable(),
  refreshToken: z.string().nullable(),
  user: UserSchema.nullable(),
  isHydrated: z.boolean(),
});

type AuthState = {
  accessToken: string | null;
  refreshToken: string | null;
  user: User | null;
  isHydrated: boolean;
  setAuth: (accessToken: string, refreshToken: string, user: User) => void;
  setTokenPair: (accessToken: string, refreshToken: string) => void;
  logout: () => void;
  setHydrated: () => void;
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      isHydrated: false,
      setAuth: (accessToken, refreshToken, user) =>
        set({ accessToken, refreshToken, user }),
      setTokenPair: (accessToken, refreshToken) =>
        set({ accessToken, refreshToken }),
      logout: () => set({ accessToken: null, refreshToken: null, user: null }),
      setHydrated: () => set({ isHydrated: true }),
    }),
    {
      name: 'uav-auth',
      version: 1,
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
      migrate: (state) => {
        const result = AuthStateV0Schema.safeParse(state);
        if (!result.success) {
          return {
            accessToken: null,
            refreshToken: null,
            user: null,
          };
        }

        const { token, ...rest } = result.data;
        return {
          ...rest,
          accessToken: token,
        };
      },
    },
  ),
);

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === 'uav-auth') {
      useAuthStore.persist.rehydrate();
    }
  });
}

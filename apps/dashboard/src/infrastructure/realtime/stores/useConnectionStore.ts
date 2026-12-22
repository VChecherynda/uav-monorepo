import { create } from 'zustand';
import { WSConnectionStatus } from '@uav/shared';

type ConnectionStore = {
  status: WSConnectionStatus;
  retryTrigger: number;
  setStatus: (status: WSConnectionStatus) => void;
  reconnect: () => void;
};

export const useConnectionStore = create<ConnectionStore>((set) => ({
  status: 'connecting',
  retryTrigger: 0,

  reconnect: () => {
    set((state) => ({
      retryTrigger: state.retryTrigger + 1,
    }));
  },

  setStatus: (status) => {
    set({ status: status });
  },
}));

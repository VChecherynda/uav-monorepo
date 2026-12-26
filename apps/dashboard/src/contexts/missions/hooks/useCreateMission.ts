import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createMission } from '../api/createMission';

export const useCreateMission = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => createMission(name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['missions'] }),
  });
};

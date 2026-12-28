import { z } from 'zod';

export const TelemetrySchema = z.object({
  id: z.string(),
  droneId: z.string(),
  battery: z.number(),
  altitude: z.number(),
  lng: z.number(),
  lat: z.number(),
  recordedAt: z.coerce.date(),
});

export type Telemetry = z.infer<typeof TelemetrySchema>;

export const DroneTelemetryMessageSchema = z.object({
  type: z.literal('drone:telemetry'),
  lng: z.number().min(-180).max(180),
  lat: z.number().min(-90).max(90),
  altitude: z.number().int(),
  battery: z.number().int().min(0).max(100),
});

export type DroneTelemetryMessage = z.infer<typeof DroneTelemetryMessageSchema>;

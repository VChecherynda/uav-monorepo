import { z } from 'zod';
import {
  CoordinateSchema,
  isPointInPolygon,
  segmentIntersectsPolygon,
  type Coordinate,
} from './geometry.js';
import type { Drone } from './drone.js';
import type { Geofence } from './geofence.js';

export const MISSION_NAME_MAX_LENGTH = 120;

export const MissionStatusSchema = z.enum([
  'draft',
  'in-progress',
  'completed',
  'aborted',
  'terminated',
]);

export type MissionStatus = z.infer<typeof MissionStatusSchema>;

export const MissionSchema = z.object({
  id: z.string(),
  name: z.string(),
  waypoints: z.array(CoordinateSchema),
  unitId: z.string(),
  authorId: z.string(),
  status: MissionStatusSchema,
  reason: z.string().nullable(),
});

export type Mission = z.infer<typeof MissionSchema>;

export const ZoneViolationSchema = z.object({
  kind: z.enum(['waypoint', 'segment']),
  index: z.number(),
  zoneId: z.string(),
});

export type ZoneViolation = z.infer<typeof ZoneViolationSchema>;

export const RouteViolatesZoneSchema = z.object({
  code: z.literal('ROUTE_VIOLATES_ZONE'),
  message: z.string(),
  violations: z.array(ZoneViolationSchema),
});

const buildReason = <C extends string>(code: C) => {
  return z.object({
    code: z.literal(code),
    message: z.string(),
  });
};

export const MissionConflictReasonSchema = z.discriminatedUnion('code', [
  buildReason('DRONE_IS_NOT_READY'),
  buildReason('DRONE_IS_NOT_ON_MISSION'),
  buildReason('MISSION_IS_NOT_DRAFT'),
  buildReason('MISSION_HAS_NO_WAYPOINTS'),
  buildReason('MISSION_HAS_NO_DRONE'),
  buildReason('MISSION_CANNOT_BE_ABORTED'),
  buildReason('MISSION_CANNOT_BE_TERMINATED'),
  buildReason('MISSION_IS_NOT_IN_PROGRESS'),
  buildReason('MISSION_CANNOT_BE_RESTORED'),
  buildReason('WAYPOINTS_CANNOT_BE_REPLACED'),
  RouteViolatesZoneSchema,
]);

export type MissionConflictReason = z.infer<typeof MissionConflictReasonSchema>;

export function collectZoneViolations(
  waypoints: Coordinate[],
  zones: Geofence[],
  drone: Drone | undefined,
) {
  const violations: ZoneViolation[] = [];

  const route = [
    drone ? { lng: drone.lng, lat: drone.lat } : undefined,
    ...waypoints,
  ];

  for (let i = 0; i < zones.length; i++) {
    const zone = zones[i];
    if (!zone) {
      continue;
    }

    for (let j = 0; j < waypoints.length; j++) {
      const w = waypoints[j];
      if (!w) {
        continue;
      }

      const result = isPointInPolygon(w, zone.area);
      if (result) {
        violations.push({ kind: 'waypoint', index: j, zoneId: zone.id });
      }
    }

    for (let j = 0; j < route.length - 1; j++) {
      const s = route[j];
      const g = route[j + 1];

      if (!s || !g) {
        continue;
      }

      const result = segmentIntersectsPolygon(s, g, zone.area);
      if (result) {
        violations.push({ kind: 'segment', index: j, zoneId: zone.id });
      }
    }
  }

  return violations;
}

export function resolveStartRejection(
  mission: Mission,
  drones: Drone[],
  zones: Geofence[],
): MissionConflictReason | undefined {
  if (mission.status !== 'draft') {
    return {
      code: 'MISSION_IS_NOT_DRAFT',
      message: 'Only draft missions can start',
    };
  }

  if (!mission.waypoints.length) {
    return {
      code: 'MISSION_HAS_NO_WAYPOINTS',
      message: 'Mission should have waypoints',
    };
  }

  const drone = drones[0];

  if (!drone) {
    return {
      code: 'MISSION_HAS_NO_DRONE',
      message: 'Mission has no assigned drone',
    };
  }

  const violations = collectZoneViolations(mission.waypoints, zones, drone);

  if (violations.length) {
    return {
      code: 'ROUTE_VIOLATES_ZONE',
      message: violations
        .map((v) => {
          const zoneName =
            zones.find((z) => z.id === v.zoneId)?.name ?? v.zoneId;

          if (v.kind === 'waypoint') {
            return `Waypoint ${v.index + 1} is inside zone ${zoneName}`;
          }

          return `Segment ${v.index + 1} crosses zone ${zoneName}`;
        })
        .join('; '),
      violations,
    };
  }
}

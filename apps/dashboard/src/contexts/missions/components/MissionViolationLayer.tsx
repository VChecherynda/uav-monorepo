'use client';

import { violationsToGeoJSON, useMapLayer } from '@/infrastructure/map';
import { useMissionsStore } from '../stores/useMissionsStore';
import { useGeofences } from '@/contexts/geofences';
import { useDronesStore } from '@/contexts/drones';
import { collectZoneViolations, type Coordinate } from '@uav/shared';

const EMPTY_COORDINATES: Coordinate[] = [];
const SOURCE_ID = 'mission-violation';
const LINE_LAYER_ID = 'mission-violation-line';
const POINT_LAYER_ID = 'mission-violation-point';
const POLYGON_LAYER_ID = 'mission-violation-polygon';
const OUTLINE_LAYER_ID = 'mission-violation-outline';

export function MissionViolationLayer() {
  const selectedMissionId = useMissionsStore((s) => s.selectedMissionId);
  const mission = useMissionsStore((s) =>
    s.missions.find((m) => m.id === selectedMissionId),
  );
  const drone = useDronesStore((s) =>
    s.serverDrones.find((d) => d.missionId === mission?.id),
  );

  const waypoints = mission?.waypoints ?? EMPTY_COORDINATES;
  const zones = useGeofences();
  const waitingDrone = mission?.status === 'draft' ? drone : undefined;

  const violations = collectZoneViolations(waypoints, zones, waitingDrone);

  const data = violationsToGeoJSON({
    violations,
    waypoints,
    zones,
    drone: waitingDrone,
  });

  useMapLayer({
    data,
    sourceId: SOURCE_ID,
    layers: [
      {
        id: POLYGON_LAYER_ID,
        type: 'fill',
        paint: {
          'fill-color': '#e5534b',
          'fill-opacity': 0.4,
        },
      },
      {
        id: LINE_LAYER_ID,
        type: 'line',
        filter: ['==', ['geometry-type'], 'LineString'],
        paint: {
          'line-color': '#e5534b',
          'line-width': 2,
        },
      },
      {
        id: POINT_LAYER_ID,
        type: 'circle',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: {
          'circle-color': '#e5534b',
          'circle-radius': 4,
        },
      },
      {
        id: OUTLINE_LAYER_ID,
        type: 'line',
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: {
          'line-color': '#e5534b',
        },
      },
    ],
  });

  return null;
}

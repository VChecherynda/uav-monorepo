'use client';

import { useState } from 'react';
import { useDronesStore } from '@/contexts/drones';
import { useGeofences } from '@/contexts/geofences';
import { PlanRouteButton, useRouteDraftStore } from '@/contexts/routes';
import { useMissionsStore } from '../stores/useMissionsStore';

import { useAssignMission } from '../hooks/useAssignMission';
import { useReplaceWaypoints } from '../hooks/useReplaceWaypoints';

import {
  collectZoneViolations,
  resolveStartRejection,
  type Coordinate,
  type Drone,
  type Geofence,
  type Mission,
} from '@uav/shared';

function getZonesLabel(
  waypoints: Coordinate[],
  zones: Geofence[],
  drone: Drone | undefined,
  isPlanning: boolean,
) {
  if (isPlanning || waypoints.length === 0) {
    return {
      label: 'save route first',
      color: 'var(--text-secondary)',
    };
  }

  if (zones.length === 0) {
    return {
      label: 'checking...',
      color: 'var(--text-secondary)',
    };
  }

  const violations = collectZoneViolations(waypoints, zones, drone);

  if (violations.length > 0) {
    const zoneName = zones.find((z) => z.id === violations[0]?.zoneId)?.name;

    return {
      label: `enters ${zoneName}`,
      color: 'var(--accent-critical)',
    };
  }

  return {
    label: 'clear',
    color: 'var(--accent-ok)',
  };
}

export const DraftMissionCard = ({ mission }: { mission: Mission }) => {
  const assign = useAssignMission();
  const replace = useReplaceWaypoints();
  const zones = useGeofences();

  const serverDrones = useDronesStore((s) => s.serverDrones);

  const isSelected = useMissionsStore(
    (s) => s.selectedMissionId === mission.id,
  );
  const selectMission = useMissionsStore((s) => s.selectMission);

  const isPlanning = useRouteDraftStore(
    (s) => s.planningMissionId === mission.id,
  );
  const draftWaypoints = useRouteDraftStore((s) => s.waypoints);

  const assignedDrones = serverDrones.filter((d) => d.missionId === mission.id);

  const { label: zoneLabel, color: zoneColor } = getZonesLabel(
    mission.waypoints,
    zones,
    assignedDrones[0],
    isPlanning,
  );

  const canStartMission =
    zones.length > 0 &&
    resolveStartRejection(mission, assignedDrones, zones) === undefined;

  const idleDrones = serverDrones.filter(
    (d) => d.missionId === null && d.disposition === 'ACTIVE',
  );
  const [selectedDroneId, setSelectedDroneId] = useState<string>('');

  const isOpen = isSelected || isPlanning;

  const mutation = isPlanning ? replace : assign;
  const rejectionMessage =
    mutation.data?.status === 'rejected'
      ? mutation.data.reason.message
      : mutation.error?.message;

  const rejectionLabel = isPlanning ? 'save' : 'assign';
  const rejection = rejectionMessage
    ? `${rejectionLabel}: ${rejectionMessage}`
    : null;

  return (
    <div
      className={`card flex flex-col gap-3 rounded border px-4 py-3 cursor-pointer ${isOpen ? 'selected' : ''}`}
      onClick={() => {
        selectMission(mission.id);
      }}
      style={{
        borderLeft: isOpen
          ? '3px solid var(--accent-info)'
          : '3px solid transparent',
      }}
    >
      <div className="flex flex-col gap-1">
        <div className="flex justify-between gap-2 items-center">
          <p className="text-sm font-semibold truncate text-primary">
            {mission.name}
          </p>
          <span
            className="status-badge self-start shrink-0"
            style={{
              color: canStartMission
                ? 'var(--accent-info)'
                : 'var(--text-secondary)',
            }}
          >
            {canStartMission ? 'READY' : 'NOT READY'}
          </span>
        </div>

        {isOpen ? (
          <div>
            <div className="flex justify-between border-t border-strong py-1.5">
              <span className="label">Route</span>
              <span className="text-data">
                {isPlanning
                  ? `${draftWaypoints.length} waypoints · not saved`
                  : mission.waypoints.length > 0
                    ? `${mission.waypoints.length} waypoints`
                    : 'none'}
              </span>
            </div>
            <div className="flex justify-between border-t border-strong py-1.5">
              <span className="label">Drone</span>
              <span className="text-data">
                {assignedDrones.length > 0
                  ? assignedDrones.map((d) => d.name).join(', ')
                  : 'not assigned'}
              </span>
            </div>

            <div className="flex justify-between border-t border-strong py-1.5">
              <span className="label">Zones</span>
              <span className="text-data" style={{ color: zoneColor }}>
                {zoneLabel}
              </span>
            </div>

            {isPlanning ? (
              <div className="flex flex-col gap-2">
                <p className="text-data">Click the map to add a waypoint.</p>
                <div className="flex gap-2 min-w-0">
                  <button
                    className="btn-primary min-h-11"
                    disabled={replace.isPending || draftWaypoints.length === 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      replace.mutate(mission.id);
                    }}
                  >
                    SAVE
                  </button>
                  <PlanRouteButton missionId={mission.id} />
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <select
                  className="input-tactical"
                  value={selectedDroneId}
                  onClick={(e) => {
                    e.stopPropagation();
                  }}
                  onChange={(e) => {
                    setSelectedDroneId(e.target.value);
                  }}
                >
                  <option value="">Please select drone</option>
                  {idleDrones.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>

                <div className="flex flex-wrap gap-2">
                  <button
                    className="btn-rth px-3 py-1 text-xs rounded border"
                    disabled={!selectedDroneId || assign.isPending}
                    onClick={(e) => {
                      e.stopPropagation();
                      assign.mutate({
                        id: mission.id,
                        droneId: selectedDroneId,
                      });
                    }}
                  >
                    ASSIGN
                  </button>
                  <PlanRouteButton missionId={mission.id} />
                </div>
              </div>
            )}

            {rejection ? (
              <div className="error-message truncate" title={rejection}>
                {rejection}
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-data truncate">
            {mission.waypoints.length > 0
              ? `route ${mission.waypoints.length} wp`
              : 'no route'}
            {' · '}
            {assignedDrones.length > 0
              ? assignedDrones.map((d) => d.name).join(', ')
              : 'no drone'}
          </p>
        )}
      </div>
    </div>
  );
};

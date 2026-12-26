import { describe, expect, it } from 'vitest';
import { collectZoneViolations } from './mission.js';

const defaultWaypoints = [
  { lng: 12, lat: 22 },
  { lng: 45, lat: 22 },
  { lng: 50, lat: 30 },
];

const noFlyZone = {
  id: 'id_2',
  name: 'Bravo',
  area: [
    { lng: 30, lat: 15 },
    { lng: 40, lat: 15 },
    { lng: 40, lat: 25 },
    { lng: 30, lat: 25 },
  ],
};

describe('collectZoneViolations', () => {
  it('collects violation between waypoints without drone', () => {
    expect(
      collectZoneViolations(defaultWaypoints, [noFlyZone], undefined),
    ).toEqual([{ kind: 'segment', index: 1, zoneId: 'id_2' }]);
  });
});

import { describe, it, expect, vi } from 'vitest';
import { nextTelemetry } from './telemetry.js';

const HOME_COORDINATE = { lng: 133.88, lat: -23.7 };

describe('nextTelemetry', () => {
  it('resets to home telemetry when battery is below 5%', () => {
    expect(
      nextTelemetry(
        {
          type: 'drone:telemetry',
          battery: 4,
          altitude: 120,
          lng: 133.9,
          lat: -23.71,
        },
        HOME_COORDINATE,
      ),
    ).toEqual({
      type: 'drone:telemetry',
      battery: 100,
      altitude: 0,
      ...HOME_COORDINATE,
    });
  });

  it('moves drone and drains battery', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);

    expect(
      nextTelemetry(
        {
          type: 'drone:telemetry',
          battery: 5,
          altitude: 120,
          lng: HOME_COORDINATE.lng,
          lat: HOME_COORDINATE.lat,
        },
        HOME_COORDINATE,
      ),
    ).toEqual({
      type: 'drone:telemetry',
      battery: 4,
      altitude: 120,
      lng: expect.closeTo(133.8785, 5),
      lat: expect.closeTo(-23.7015, 5),
    });
  });

  it('moves drone toward home', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    expect(
      nextTelemetry(
        {
          type: 'drone:telemetry',
          battery: 5,
          altitude: 120,
          lng: 133.9,
          lat: -23.71,
        },
        HOME_COORDINATE,
      ),
    ).toEqual({
      type: 'drone:telemetry',
      battery: 5,
      altitude: 120,
      lng: expect.closeTo(133.8998, 5),
      lat: expect.closeTo(-23.7099, 5),
    });
  });
});

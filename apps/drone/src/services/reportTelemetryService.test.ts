import { vi, beforeEach, describe, it, expect } from 'vitest';
import { reportTelemetryService } from './reportTelemetryService.js';
import { hasConnection, sendToServer } from '../lib/socket.js';
import { readTelemetry, writeTelemetry } from '../lib/telemetry.js';

vi.mock('../lib/socket.js');

vi.mock('../lib/config.js', () => ({
  config: {
    home: { lng: 10, lat: 10 },
  },
}));

beforeEach(() => {
  vi.spyOn(Math, 'random').mockReturnValue(0);
  writeTelemetry({
    type: 'drone:telemetry',
    lng: 122,
    lat: -22,
    altitude: 120,
    battery: 63,
  });
});

describe('reportTelemetryService', () => {
  it('sends new telemetry', () => {
    vi.mocked(hasConnection).mockReturnValue(true);

    reportTelemetryService();

    expect(sendToServer).toHaveBeenCalledWith(
      expect.objectContaining({ battery: 62 }),
    );
  });

  it('skips sending without connection', () => {
    vi.mocked(hasConnection).mockReturnValue(false);

    reportTelemetryService();

    expect(sendToServer).not.toHaveBeenCalled();
  });

  it('keeps flying without connection', () => {
    vi.mocked(hasConnection).mockReturnValue(false);

    reportTelemetryService();

    expect(readTelemetry().battery).toBe(62);
  });
});

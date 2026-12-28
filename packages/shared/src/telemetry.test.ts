import { describe, it, expect } from 'vitest';
import {
  DroneTelemetryMessageSchema,
  type DroneTelemetryMessage,
} from './telemetry.js';

const buildMessage = (fields?: object) => {
  const defaultMessage: DroneTelemetryMessage = {
    type: 'drone:telemetry',
    lng: 133.88,
    lat: -23.7,
    altitude: 120,
    battery: 60,
  };

  return {
    ...defaultMessage,
    ...fields,
  };
};

describe('validate drone telemetry message', () => {
  it('accepts valid message', () => {
    const result = DroneTelemetryMessageSchema.safeParse(buildMessage());
    expect(result.success).toEqual(true);
  });

  it.each([
    ['longitude out of range', { lng: 181 }],
    ['latitude out of range', { lat: 91 }],
    ['fractional altitude', { altitude: 120.7 }],
    ['battery above 100', { battery: 101 }],
    ['unknown type', { type: 'drone:position' }],
  ])('rejects %s', (label, fields) => {
    const result = DroneTelemetryMessageSchema.safeParse(buildMessage(fields));
    expect(result.success).toEqual(false);
  });
});

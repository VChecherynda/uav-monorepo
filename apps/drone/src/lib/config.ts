function requireEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw Error(`${name} is not set`);
  }

  return value;
}

export const config = {
  wsUrl: requireEnv('WS_URL'),
  droneKey: requireEnv('DRONE_KEY'),
  home: {
    lng: Number(requireEnv('HOME_LNG')),
    lat: Number(requireEnv('HOME_LAT')),
  },
};

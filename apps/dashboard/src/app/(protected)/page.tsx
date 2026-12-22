'use client';
import { DroneMarkersLayer, DronePanel } from '@/contexts/drones';
import { BatteryChart } from '@/contexts/telemetry';
import { MissionPanel, MissionRouteLayer } from '@/contexts/missions';
import { SignalLostIcon } from '@/components';
import { useState } from 'react';
import { MapCanvas } from '@/infrastructure/map';
import { PlanningModeBadge, RouteDraftLayer } from '@/contexts/routes';
import { GeofenceLayer } from '@/contexts/geofences';
import { MissionViolationLayer } from '@/contexts/missions';
import { useConnectionStore } from '@/infrastructure/realtime';

type Tab = 'drones' | 'missions';

export default function Home() {
  const status = useConnectionStore((s) => s.status);
  const reconnect = useConnectionStore.getState().reconnect;
  const [activeTab, setActiveTab] = useState<Tab>('drones');

  return (
    <div className="grid grid-cols-12 grid-rows-[1fr_200px] h-full bg-deep">
      {status === 'lost' ? (
        <main className="col-span-12 row-span-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div
              className="flex items-center gap-2"
              style={{
                color: 'var(--accent-critical)',
                fontFamily: 'var(--font-mono)',
              }}
            >
              <SignalLostIcon />
              <span className="text-sm tracking-wider">SIGNAL LOST</span>
            </div>

            <p
              className="text-xs text-center"
              style={{
                color: 'var(--text-muted)',
                fontFamily: 'var(--font-mono)',
              }}
            >
              Unable to reach ground station
            </p>

            <button
              onClick={reconnect}
              className="btn-rth px-4 py-2 text-xs rounded border"
            >
              RECONNECT
            </button>
          </div>
        </main>
      ) : (
        <>
          <main className="relative col-span-8 row-span-1 overflow-hidden">
            <div
              className="absolute top-3 left-3 z-10 tactical-badge font-mono pointer-events-none"
              style={{
                borderColor: 'var(--accent-warn)',
              }}
            >
              <span
                className="text-xs tracking-widest"
                style={{ color: 'var(--accent-warn)' }}
              >
                SIMULATED DATA · DEMO ENVIRONMENT
              </span>
            </div>

            <PlanningModeBadge />

            <MapCanvas>
              <DroneMarkersLayer />
              <MissionRouteLayer />
              <RouteDraftLayer />
              <GeofenceLayer />
              <MissionViolationLayer />
            </MapCanvas>
          </main>

          <aside className="col-span-4 row-span-1 flex flex-col gap-3 overflow-auto p-3 border border-subtle">
            <div className="flex gap-2">
              <button
                onClick={() => setActiveTab('drones')}
                className={`btn-tab px-3 py-1 rounded border ${activeTab === 'drones' ? 'active' : ''}`}
              >
                Drones
              </button>
              <button
                onClick={() => setActiveTab('missions')}
                className={`btn-tab px-3 py-1 rounded border ${activeTab === 'missions' ? 'active' : ''}`}
              >
                Missions
              </button>
            </div>

            {activeTab === 'drones' && <DronePanel />}
            {activeTab === 'missions' && <MissionPanel />}
          </aside>
        </>
      )}

      <section className="col-span-12 border-t border-subtle bg-surface flex flex-col justify-center px-4">
        <BatteryChart />
      </section>
    </div>
  );
}

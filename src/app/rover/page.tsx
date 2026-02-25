"use client";

import EventFeed from "@/components/EventFeed";
import LiveMap from "@/components/LiveMap";
import OverrideControls from "@/components/OverrideControls";
import ProjectHero from "@/components/ProjectHero";
import SectionCard from "@/components/SectionCard";
import { useLatestLocation } from "@/lib/useLatestLocation";

const DEVICE_ID = "rover-esp32-1";

export default function RoverPage() {
  const center = { lat: 25.1972, lng: 55.2744 };
  const pos = useLatestLocation({
    project: "rover",
    deviceId: DEVICE_ID,
    fallback: center,
  });

  return (
    <div className="space-y-6">
      <ProjectHero
        title="Mars Rover"
        subtitle="Autonomous by default. Sends events when colors detected: blue=water, red/green=minerals. Web can override driving."
        badge={
          <div>
            <div className="text-zinc-400">Device</div>
            <div className="mt-1 font-medium text-white">{DEVICE_ID}</div>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard title="Rover Map" subtitle="Last known rover position">
            <LiveMap center={center} marker={pos} label="Rover" />
          </SectionCard>
        </div>

        <div className="space-y-6">
          <SectionCard title="Override Drive" subtitle="Manual override commands">
            <OverrideControls deviceId={DEVICE_ID} mode="drive" />
          </SectionCard>

          <SectionCard title="Event Feed" subtitle="Telemetry events">
            <EventFeed project="rover" deviceId={DEVICE_ID} />
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

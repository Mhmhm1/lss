"use client";

import EventFeed from "@/components/EventFeed";
import LiveMap from "@/components/LiveMap";
import OverrideControls from "@/components/OverrideControls";
import ProjectHero from "@/components/ProjectHero";
import SectionCard from "@/components/SectionCard";
import { useLatestLocation } from "@/lib/useLatestLocation";

const DEVICE_ID = "drone-esp32-1";

export default function DronePage() {
  const center = { lat: -3.3869, lng: 36.68299 };
  const pos = useLatestLocation({
    project: "drone",
    deviceId: DEVICE_ID,
    fallback: center,
  });

  return (
    <div className="space-y-6">
      <ProjectHero
        title="Autonomous Search Drone"
        subtitle="Detects humans via thermal/IR/PIR and reports coordinates. Optional payload servo can be controlled from the web."
        badge={
          <div>
            <div className="text-zinc-400">Device</div>
            <div className="mt-1 font-medium text-white">{DEVICE_ID}</div>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard title="Search Area" subtitle="Last known drone position">
            <LiveMap center={center} marker={pos} label="Drone" />
          </SectionCard>
        </div>

        <div className="space-y-6">
          <SectionCard title="Payload" subtitle="Arm / drop / disarm">
            <OverrideControls deviceId={DEVICE_ID} mode="drone" />
          </SectionCard>

          <SectionCard title="Event Feed" subtitle="Telemetry events">
            <EventFeed project="drone" deviceId={DEVICE_ID} />
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

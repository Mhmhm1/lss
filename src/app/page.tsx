import ProjectCard from "@/components/ProjectCard";

export default function Home() {
  return (
    <div className="space-y-8">
      <div className="overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-indigo-500/20 via-fuchsia-500/10 to-transparent p-8">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
            Realtime Robotics Console
          </h1>
          <p className="mt-3 text-sm leading-6 text-zinc-200/90">
            Three modules, one interface: live maps, event telemetry, and simple override controls.
          </p>
          <div className="mt-6 flex flex-wrap gap-2 text-xs text-zinc-300">
            <div className="rounded-2xl border border-white/10 bg-black/30 px-3 py-2">
              ESP32 → HTTP telemetry
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 px-3 py-2">
              Web → Socket.IO override
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 px-3 py-2">
              Maps → OpenStreetMap
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <ProjectCard
          href="/watoto"
          title="Watoto Secure"
          subtitle="Live GPS tracking with distress alert for child safety."
          meta="GPS + SOS"
        />
        <ProjectCard
          href="/rover"
          title="Mars Rover"
          subtitle="Autonomous navigation + color-based water/mineral detection with web override."
          meta="Water/Minerals"
        />
        <ProjectCard
          href="/drone"
          title="Search Drone"
          subtitle="Thermal/IR/PIR human detection + location reporting and optional payload control."
          meta="Rescue"
        />
      </div>
    </div>
  );
}

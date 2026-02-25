import type { ReactNode } from "react";

export default function ProjectHero({
  title,
  subtitle,
  badge,
}: {
  title: string;
  subtitle: string;
  badge?: ReactNode;
}) {
  return (
    <div className="mb-8 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/10 via-white/5 to-transparent p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-zinc-400">Project</div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white md:text-3xl">{title}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-300">{subtitle}</p>
        </div>
        {badge ? (
          <div className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-xs text-zinc-200">
            {badge}
          </div>
        ) : null}
      </div>
    </div>
  );
}

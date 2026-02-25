import Link from "next/link";

export default function ProjectCard({
  href,
  title,
  subtitle,
  meta,
}: {
  href: string;
  title: string;
  subtitle: string;
  meta?: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-3xl border border-white/10 bg-white/5 p-6 transition hover:bg-white/10"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-white">{title}</h3>
          <p className="mt-2 text-sm leading-6 text-zinc-300">{subtitle}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/30 px-3 py-1 text-xs text-zinc-300">
          {meta || "Open"}
        </div>
      </div>
      <div className="mt-4 text-xs font-medium text-zinc-400 group-hover:text-zinc-200">
        Open module →
      </div>
    </Link>
  );
}

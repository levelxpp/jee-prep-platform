import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="JEEGPT · OnlyAdvanced">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-ink text-sm font-black">J</span>
      <span className="leading-none">
        <span className="block text-lg font-black tracking-tight">
          JEE<span className="text-accent">GPT</span>
        </span>
        <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">OnlyAdvanced</span>
      </span>
    </Link>
  );
}

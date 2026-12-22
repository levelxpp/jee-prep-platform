import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-black tracking-tight text-lg">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-ink text-sm">E</span>
      <span>
        Edu<span className="text-accent">Next</span>
      </span>
    </Link>
  );
}

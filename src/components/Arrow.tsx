import { ArrowUp, ArrowUpRight } from "lucide-react";

/* Text-sized arrow icons. Don't type ↗ in copy: iOS draws it as an emoji. */
const className = "inline-block h-[1.05em] w-[1.05em] shrink-0 align-[-0.15em]";

export function ArrowNE() {
  return <ArrowUpRight className={className} strokeWidth={2.25} aria-hidden="true" />;
}

export function ArrowN() {
  return <ArrowUp className={className} strokeWidth={2.25} aria-hidden="true" />;
}

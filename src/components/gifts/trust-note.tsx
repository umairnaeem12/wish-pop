import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function TrustNote({ className = "" }: { className?: string }) {
  return (
    <p className={`flex gap-2 rounded-2xl border-2 border-ink bg-cloud px-3 py-2.5 text-xs font-semibold leading-relaxed ${className}`}>
      <ShieldCheck size={18} strokeWidth={2.5} className="mt-px shrink-0" aria-hidden="true" />
      <span>
        Wishpop does not hold or check gifts. Only send money through the wisher&apos;s methods shown here. If someone
        sends you other payment details by message or email, do not use them.{" "}
        <Link href="/how-it-works#get-paid" className="font-bold underline underline-offset-2">
          How gifts work
        </Link>
      </span>
    </p>
  );
}

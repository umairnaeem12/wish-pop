import { Poppy } from "@/components/poppy";

export default function Loading() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4" role="status" aria-live="polite">
      <Poppy size={110} />
      <p className="font-display text-xl font-bold">Opening your dashboard...</p>
    </div>
  );
}

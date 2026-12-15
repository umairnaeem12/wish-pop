import { categoryOf } from "@/lib/config";

// Illustrated header for wishes without a photo: category colour, big emoji, confetti dots.
export function WishArt({ category, className = "" }: { category: string; className?: string }) {
  const cat = categoryOf(category);
  return (
    <div className={`relative h-full w-full overflow-hidden ${className}`} style={{ backgroundColor: cat.color }}>
      <svg className="absolute inset-0 h-full w-full opacity-40" aria-hidden="true">
        <defs>
          <pattern id={`dots-${cat.id}`} width="26" height="26" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="4" r="3" fill="white" />
            <circle cx="17" cy="15" r="2" fill="var(--color-ink)" opacity="0.25" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#dots-${cat.id})`} />
      </svg>
      <div className="absolute -bottom-8 -right-6 size-36 rounded-full border-3 border-ink bg-paper/60" />
      <div className="absolute -left-6 -top-10 size-28 rounded-full border-3 border-ink bg-paper/40" />
      <span className="absolute inset-0 grid place-items-center text-6xl drop-shadow-[3px_3px_0_var(--color-ink)]" aria-hidden="true">
        {cat.emoji}
      </span>
    </div>
  );
}

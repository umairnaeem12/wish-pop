import Image from "next/image";

const COLORS = ["var(--color-bubblegum)", "var(--color-sky)", "var(--color-mint)", "var(--color-sunny)", "var(--color-grape)", "var(--color-tangerine)"];

// Must match images.remotePatterns in next.config.ts, or next/image throws.
function isAllowedHost(url: string) {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" && (hostname.endsWith(".supabase.co") || hostname === "lh3.googleusercontent.com");
  } catch {
    return false;
  }
}

export function Avatar({ name, url, size = 40 }: { name: string | null; url: string | null; size?: number }) {
  const label = name ?? "Anonymous";
  const color = COLORS[[...label].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % COLORS.length];

  return (
    <span
      className="relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full border-2 border-ink font-display font-bold"
      style={{ width: size, height: size, backgroundColor: name ? color : "var(--color-cloud)", fontSize: size * 0.42 }}
      aria-hidden="true"
    >
      {url && isAllowedHost(url) ? <Image src={url} alt="" fill sizes={`${size}px`} className="object-cover" /> : name ? label.charAt(0).toUpperCase() : "🎁"}
    </span>
  );
}

import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";
import { isSupabaseReady, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/env";
import { createClient } from "@supabase/supabase-js";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const pages: MetadataRoute.Sitemap = ["", "/explore", "/how-it-works", "/credits", "/terms", "/privacy"].map((path) => ({
    url: `${base}${path}`,
    changeFrequency: path === "/explore" ? "hourly" : "weekly",
    priority: path === "" ? 1 : 0.7,
  }));

  if (!isSupabaseReady) return pages;

  // Cookie-free client so the sitemap can be cached; RLS limits it to public wishes.
  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const { data } = await supabase
    .from("wishes")
    .select("id, created_at")
    .in("status", ["live", "granted"])
    .order("created_at", { ascending: false })
    .limit(5000);

  return [
    ...pages,
    ...(data ?? []).map((w) => ({
      url: `${base}/wish/${w.id}`,
      lastModified: new Date(w.created_at as string),
      changeFrequency: "daily" as const,
      priority: 0.6,
    })),
  ];
}

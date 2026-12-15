import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/dashboard", "/payouts", "/settings", "/wishes/new", "/auth/"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}

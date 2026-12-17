import { render } from "@react-email/render";
import { findEmailPreview } from "@/emails";

export async function GET(request: Request, { params }: { params: Promise<{ name: string }> }) {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });

  const { name } = await params;
  const preview = findEmailPreview(name);
  if (!preview) return new Response("Not found", { status: 404 });

  // The request origin keeps the logo loading even when NEXT_PUBLIC_SITE_URL points elsewhere.
  const html = await render(preview.element(new URL(request.url).origin));
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

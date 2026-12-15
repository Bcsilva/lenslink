import { renderFeed } from "@/lib/calendar";

export async function GET(req: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const body = renderFeed(token);
  if (!body) return new Response("Calendar not found", { status: 404 });
  const download = new URL(req.url).searchParams.get("download") === "1";
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="lenslink.ics"`,
      "Cache-Control": "no-cache",
    },
  });
}

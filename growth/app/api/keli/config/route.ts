export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(
    { vapid: process.env.VAPID_PUBLIC_KEY || "" },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}

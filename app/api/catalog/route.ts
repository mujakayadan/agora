import { catalog } from "@/lib/catalog";
import { org, read } from "@/lib/ledger";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  if (request.headers.get("host") !== "127.0.0.1:4311") return new Response(null, { status: 403 });
  return Response.json(
    { organization: org(), listings: catalog(await read()) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

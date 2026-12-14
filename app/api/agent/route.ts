import { agentAction } from "@/lib/agent";
import { edit } from "@/lib/ledger";
export async function POST(req: Request) {
  const h = req.headers;
  if (
    h.get("host") !== "127.0.0.1:4311" ||
    h.has("origin") ||
    !h.get("content-type")?.startsWith("application/x-www-form-urlencoded") ||
    !(Number(h.get("content-length") ?? Infinity) < 64000)
  )
    return new Response(null, { status: 403 });
  try {
    const form = await req.formData();
    const result = await edit((s) => agentAction(s, form));
    return Response.json(result, {
      status: "error" in result ? 403 : 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json(
      { error: "Check identity, approval, command fields and work status." },
      { status: 403 },
    );
  }
}

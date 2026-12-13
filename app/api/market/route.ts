import { edit, local } from "@/lib/ledger";
import { change } from "@/lib/market";
export async function POST(request: Request) {
  if (!local(request, 4311)) return new Response(null, { status: 403 });
  try {
    const f = await request.formData();
    await edit((s) => change(s, f));
    return Response.redirect("http://127.0.0.1:4311/", 303);
  } catch {
    return Response.redirect("http://127.0.0.1:4311/?error=1", 303);
  }
}

import { type NextRequest, NextResponse } from "next/server";
import { cookieName, director, login } from "@/lib/director";
import { edit, field, local } from "@/lib/ledger";
import { change } from "@/lib/market";

const home = "http://127.0.0.1:4311/";
export async function POST(request: NextRequest) {
  if (!local(request, 4311)) return new Response(null, { status: 403 });
  try {
    const f = await request.formData(),
      op = field(f, "op");
    const res = NextResponse.redirect(
      op === "login" && f.get("tab") === "talent" ? `${home}?tab=talent` : home,
      303,
    );
    if (op === "login" || op === "logout") {
      res.cookies.set(cookieName, op === "login" ? login(field(f, "key")) : "", {
        httpOnly: true,
        sameSite: "strict",
        path: "/",
        maxAge: op === "login" ? 3600 : 0,
      });
    } else {
      if (!director(request.cookies.get(cookieName)?.value))
        return new Response(null, { status: 403 });
      await edit((s) => change(s, f));
    }
    return res;
  } catch {
    return NextResponse.redirect(`${home}?error=1`, 303);
  }
}

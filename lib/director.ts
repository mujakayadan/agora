import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { org } from "./ledger.ts";
export const cookieName = "agora_director";
function equal(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
function mac(body: string) {
  const verifier = process.env.AGORA_VERIFIER;
  if (!verifier || !/^[a-f0-9]{64}$/.test(verifier)) throw Error("Start Agora with pnpm start");
  return createHmac("sha256", verifier).update(`${org()}.${body}`).digest("hex");
}
export function login(key: string) {
  if (
    !equal(
      createHash("sha256").update(`agora-director:${key}`).digest("hex"),
      process.env.AGORA_VERIFIER ?? "",
    )
  )
    throw Error("Access denied");
  const body = [Date.now() + 3600000, randomUUID()].join(".");
  return `${body}.${mac(body)}`;
}
export function director(token?: string) {
  if (!token || !process.env.AGORA_VERIFIER) return false;
  const [until, id, signature, extra] = token.split(".");
  return !!(
    until &&
    id &&
    signature &&
    !extra &&
    Number(until) > Date.now() &&
    equal(mac(`${until}.${id}`), signature)
  );
}

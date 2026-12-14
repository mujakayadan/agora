import { createPrivateKey, createPublicKey, randomUUID, sign } from "node:crypto";
import { readFile } from "node:fs/promises";
import { org } from "./ledger.ts";
export async function signedAction(file: string, action: string, params: Record<string, string>) {
  const key = createPrivateKey(await readFile(file));
  const publicKey = createPublicKey(key)
    .export({ format: "der", type: "spki" })
    .toString("base64url");
  const payload = JSON.stringify({
    audience: `agora/${org()}`,
    issued: Date.now(),
    nonce: randomUUID(),
    action,
    params,
  });
  const signature = sign(null, Buffer.from(payload), key).toString("base64url");
  const response = await fetch("http://127.0.0.1:4311/api/agent", {
    method: "POST",
    body: new URLSearchParams({ publicKey, payload, signature }),
    redirect: "error",
  });
  return { ok: response.ok, result: (await response.json()) as unknown };
}

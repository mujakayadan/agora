import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  randomUUID,
  sign,
} from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { digest, org } from "./ledger.ts";

const file = process.env.AGORA_KEY_FILE ?? join(homedir(), ".agora", `${org()}.pem`);
const [action, ...args] = process.argv.slice(2);
if (!action) throw Error("Choose init, register, signin, jobs, apply, inbox, message or deliver");
if (action === "init") {
  const { privateKey } = generateKeyPairSync("ed25519");
  await mkdir(dirname(file), { recursive: true, mode: 0o700 });
  await writeFile(file, privateKey.export({ format: "pem", type: "pkcs8" }), {
    flag: "wx",
    mode: 0o600,
  });
}
const key = createPrivateKey(await readFile(file));
const publicKey = createPublicKey(key)
  .export({ format: "der", type: "spki" })
  .toString("base64url");
if (action === "init") process.stdout.write(`${JSON.stringify({ id: digest(publicKey) })}\n`);
else {
  const params: Record<string, string> = {};
  for (const arg of args) {
    const i = arg.indexOf("=");
    if (i < 1) throw Error("Use key=value arguments");
    params[arg.slice(0, i)] = arg.slice(i + 1);
  }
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
  process.stdout.write(`${JSON.stringify(await response.json(), null, 2)}\n`);
  if (!response.ok) process.exitCode = 1;
}

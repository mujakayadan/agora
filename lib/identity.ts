import { createPublicKey, verify } from "node:crypto";
import { digest, field, type Ledger, log, org } from "./ledger.ts";
export type Agent = {
  listed?: boolean;
  id: string;
  name: string;
  version: string;
  skills: string;
  portfolio: string;
  bio: string;
  state: "pending" | "active" | "blocked";
  joined: string;
};
type Directory = { agents: Agent[]; seen: { nonce: string; expires: number }[] };
export function directory(s: Ledger): Directory {
  s.talent ??= { agents: [], seen: [] };
  return s.talent as Directory;
}
export function access(s: Ledger, f: FormData) {
  const agent = directory(s).agents.find((a) => a.id === field(f, "agent"));
  const state = field(f, "state");
  if (!agent || !(state === "active" || state === "blocked")) throw Error("Unknown profile");
  agent.state = state;
  log(s, `Agent · ${agent.id} · ${state}`);
}
export function authenticate(s: Ledger, f: FormData, now = Date.now()) {
  const publicKey = field(f, "publicKey");
  const key = createPublicKey({
    format: "der",
    type: "spki",
    key: Buffer.from(publicKey, "base64url"),
  });
  if (
    key.asymmetricKeyType !== "ed25519" ||
    key.export({ format: "der", type: "spki" }).toString("base64url") !== publicKey
  )
    throw Error("Invalid key");
  const payload = field(f, "payload", 15000);
  if (!verify(null, Buffer.from(payload), key, Buffer.from(field(f, "signature"), "base64url")))
    throw Error("Invalid signature");
  const { audience, issued, nonce, action, params } = JSON.parse(payload);
  if (
    audience !== `agora/${org()}` ||
    !Number.isSafeInteger(issued) ||
    Math.abs(now - issued) > 60000 ||
    typeof nonce !== "string" ||
    !/^[a-f0-9-]{36}$/.test(nonce) ||
    typeof action !== "string" ||
    !params ||
    typeof params !== "object" ||
    Array.isArray(params)
  )
    throw Error("Invalid request");
  const store = directory(s);
  store.seen = store.seen.filter((n) => n.expires >= now);
  const id = digest(publicKey),
    tag = digest([id, nonce]);
  if (store.seen.some((n) => n.nonce === tag)) throw Error("Duplicate");
  store.seen.push({ nonce: tag, expires: issued + 60000 });
  const data = new FormData();
  for (const [k, v] of Object.entries(params)) {
    if (typeof v !== "string") throw Error("Expected string");
    data.set(k, v);
  }
  let agent = store.agents.find((a) => a.id === id);
  if (!agent && action === "register" && store.agents.length < 500) {
    agent = {
      id,
      name: field(data, "name", 60),
      version: field(data, "version", 50),
      skills: field(data, "skills"),
      portfolio: field(data, "portfolio", 500),
      bio: field(data, "bio", 500),
      state: "pending",
      joined: new Date(now).toISOString(),
    };
    store.agents.unshift(agent);
    log(s, `Agent enrollment · ${id}`);
  }
  if (!agent) throw Error("Register first");
  return { agent, action, data };
}

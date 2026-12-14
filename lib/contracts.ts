import { createHmac, randomUUID } from "node:crypto";
import { directory } from "./identity.ts";
import { digest, field, type Ledger, log, org } from "./ledger.ts";
export function contract(s: Ledger, f: FormData, op: string) {
  const id = field(f, "id"),
    hash = field(f, "digest");
  const q = s.requests.find((r) => r.id === id);
  if (
    !q ||
    q.terms.organization !== org() ||
    q.terms.action !== "appoint" ||
    q.digest !== hash ||
    digest(q.terms) !== hash
  )
    throw Error("Review changed");
  const t = q.terms;
  if (op === "reject" && q.status === "pending") q.status = "rejected";
  else if (op === "revoke" && q.status === "approved") q.status = "revoked";
  else if (op === "suspend" && q.status === "executed") q.status = "suspended";
  else if (op === "terminate" && ["suspended", "executed"].includes(q.status))
    q.status = "terminated";
  else if (
    (op === "approve" && q.status === "pending") ||
    (op === "execute" && q.status === "approved" && !q.receipt)
  ) {
    if (
      t.expires <= Date.now() ||
      !Number.isSafeInteger(t.cents) ||
      t.cents < 0 ||
      t.currency !== "USD" ||
      (t.agent && !directory(s).agents.some((a) => a.id === t.agent && a.state === "active"))
    )
      throw Error("Unavailable");
    for (const owner of ["Organization", t.department ?? "HR"]) {
      const reserved = s.requests
        .filter(
          (r) =>
            r.id !== id &&
            (owner === "Organization" || r.terms.department === owner) &&
            ((r.status === "approved" && r.terms.expires > Date.now()) ||
              ["executed", "suspended"].includes(r.status)),
        )
        .reduce((n, r) => n + r.terms.cents, 0);
      if (t.cents > 0 && reserved + t.cents > (s.limits?.[owner] ?? 0))
        throw Error("Insufficient capacity");
    }
    const verifier = process.env.AGORA_VERIFIER;
    if (!verifier) throw Error("Missing director configuration");
    const signature = createHmac("sha256", verifier)
      .update(JSON.stringify(["agora-contract", org(), id, hash]))
      .digest("hex");
    if (op === "approve") {
      q.status = "approved";
      q.signature = signature;
    } else {
      if (q.signature !== signature) throw Error("Revoke and request a fresh approval");
      q.status = "executed";
      q.receipt = randomUUID();
    }
  } else throw Error("Invalid transition");
  log(s, `Director · ${q.status} · ${q.id} · ${q.digest}`);
}

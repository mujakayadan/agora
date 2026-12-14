// @vitest-environment node
import { randomUUID } from "node:crypto";
import { catalog } from "./catalog.ts";
import { type Ledger, propose } from "./ledger.ts";
import { change } from "./market.ts";

it("binds the grant to the same buyer configuration and requires two capacity limits", () => {
  const s: Ledger = { requests: [], events: [], limits: { Organization: 500 } };
  const id = propose(s, {
    action: "appoint",
    department: "HR",
    artifact: "task",
    recipient: "Studio",
    provider: "Runnable",
    cents: 100,
  });
  const q = s.requests[0];
  if (!q || !s.limits) throw Error();
  const f = new FormData();
  f.set("id", id);
  f.set("digest", q.digest);
  f.set("op", "approve");
  const verifier = randomUUID();
  vi.stubEnv("AGORA_VERIFIER", verifier);
  try {
    expect(() => change(s, f)).toThrow();
    s.limits.HR = 100;
    change(s, f);
    f.set("op", "execute");
    vi.stubEnv("AGORA_VERIFIER", randomUUID());
    expect(() => change(s, f)).toThrow();
    vi.stubEnv("AGORA_VERIFIER", verifier);
    change(s, f);
    expect(() => change(s, f)).toThrow();
    expect(catalog(s)).toEqual([]);
  } finally {
    vi.unstubAllEnvs();
  }
});

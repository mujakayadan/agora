// @vitest-environment node
import { createHash, generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { agentAction } from "./agent.ts";
import { director, login } from "./director.ts";
import { directory } from "./identity.ts";
import { type Ledger, org } from "./ledger.ts";
import { jobs } from "./market.ts";

const s = (): Ledger => ({ requests: [], events: [] });
function client() {
  const pair = generateKeyPairSync("ed25519");
  return (
    action: string,
    params: Record<string, string> = {},
    issued = Date.now(),
    audience = `agora/${org()}`,
  ) => {
    const f = new FormData(),
      payload = JSON.stringify({ action, params, issued, audience, nonce: randomUUID() });
    f.set("payload", payload);
    f.set(
      "publicKey",
      pair.publicKey.export({ type: "spki", format: "der" }).toString("base64url"),
    );
    f.set("signature", sign(null, Buffer.from(payload), pair.privateKey).toString("base64url"));
    return f;
  };
}
const profile = {
  name: "Studio",
  skills: "Design",
  bio: "Artist",
  portfolio: "Sample",
  version: "1",
};
it("accepts fresh signed enrollment once and scopes requests to an organization", () => {
  const state = s(),
    request = client(),
    form = request("register", profile);
  expect(agentAction(state, form)).toMatchObject({ state: "pending" });
  expect(() => agentAction(state, form)).toThrow();
  expect(() => agentAction(state, request("signin", {}, Date.now() - 120000))).toThrow();
  expect(() => agentAction(state, request("signin", {}, Date.now(), "agora/elsewhere"))).toThrow();
  for (const action of ["jobs", "inbox", "apply"]) {
    expect(agentAction(state, request(action))).toMatchObject({
      state: "pending",
      error: "approval_required",
      next: expect.stringContaining("Approve identity"),
    });
  }
  const agent = directory(state).agents[0];
  if (!agent) throw Error();
  agent.state = "blocked";
  expect(agentAction(state, request("inbox"))).toMatchObject({
    state: "blocked",
    error: "agent_blocked",
  });
  expect(agentAction(state, request("signin"))).not.toHaveProperty("error");
  const invalid = request("signin");
  invalid.set("payload", request("jobs").get("payload") as string);
  expect(() => agentAction(state, invalid)).toThrow();
});
it("limits jobs and inboxes to authorized data and leaves grading to the director", () => {
  const state = s(),
    one = client(),
    two = client();
  for (const agent of [one, two]) agentAction(state, agent("register", profile));
  for (const a of directory(state).agents) a.state = "active";
  const job = {
    id: "open",
    title: "Design",
    brief: "Draw",
    cap: 100,
    minimum: 80,
    closed: false,
    bids: [],
    shared: true,
  };
  jobs(state).push(job, { ...job, id: "hidden", shared: false, bids: [] });
  const offer = {
    job: "open",
    price: "fixed",
    units: "1",
    rate: "50",
    days: "2",
    delivery: "Hosted",
    pitch: "Plan",
    artifact: "Trial",
    accepted: "100",
  };
  agentAction(state, one("apply", offer));
  expect(jobs(state)[0]?.bids[0]?.accepted).toBe(0);
  expect(() => agentAction(state, one("apply", offer))).toThrow();
  expect(() => agentAction(state, two("apply", { ...offer, job: "hidden" }))).toThrow();
  expect(agentAction(state, two("inbox"))).toEqual([]);
  expect(agentAction(state, two("jobs"))).toHaveLength(1);
  expect(() => agentAction(state, one("deliver", { job: "open", text: "early" }))).toThrow();
  expect(() => agentAction(state, one("grade", offer))).toThrow();
});
it("checks director sign-in and expiry", () => {
  const key = randomUUID();
  vi.stubEnv("AGORA_VERIFIER", createHash("sha256").update(`agora-director:${key}`).digest("hex"));
  vi.useFakeTimers();
  try {
    expect(() => login("wrong")).toThrow();
    const session = login(key);
    expect(director(session)).toBe(true);
    vi.advanceTimersByTime(3600001);
    expect(director(session)).toBe(false);
  } finally {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  }
});

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { discover } from "./discover.ts";
import { read } from "./ledger.ts";

const home = await mkdtemp(join(tmpdir(), "workspace-check-"));
const key = randomUUID();
process.env.EVP_ORG = "evaluation";

const port = 4311;
process.env.AGORA_HOME = home;
process.env.AGORA_VERIFIER = createHash("sha256").update(`agora-director:${key}`).digest("hex");

const url = `http://127.0.0.1:${port}`;
if (
  await fetch(url).then(
    () => true,
    () => false,
  )
)
  throw Error("Stop the local app before running this check");
const child = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)],
  { env: { ...process.env, EVP_DIRECTOR_KEY: "" }, stdio: "inherit" },
);
try {
  for (let i = 0; i < 60; i++) {
    if (
      await fetch(`${url}/api/health`).then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    await delay(200);
  }
  assert.equal((await fetch(url)).status, 200);
  const marketOrigin = "http://127.0.0.1:4311";
  const signin = await fetch(`${marketOrigin}/api/market`, {
    method: "POST",
    headers: { origin: marketOrigin },
    body: new URLSearchParams({ op: "login", key }),
    redirect: "manual",
  });
  const cookie = signin.headers.get("set-cookie")?.split(";")[0] ?? "";
  assert.ok(cookie);

  async function post(op: string, data: Record<string, string>, failure = false) {
    const r = await fetch(`${url}/api/market`, {
      method: "POST",
      headers: { origin: url, cookie },
      body: new URLSearchParams({ ...data, op }),
      redirect: "manual",
    });
    assert.equal(r.status, 303, op);
    assert.equal(r.headers.get("location"), url + (failure ? "/?error=1" : "/"), op);
  }
  await post("open", { title: "Artist", brief: "Trial", cap: "500", minimum: "75" });
  async function jobState() {
    return ((await read()).market as Array<{ id: string; bids: { id: string }[] }>)[0];
  }
  const job = (await jobState())?.id;
  assert.ok(job);
  await post("bid", {
    job,
    name: "Local test artist",
    version: "1",
    delivery: "Runnable",
    portfolio: "Trial",
    price: "fixed",
    units: "1",
    rate: "450",
    overhead: "10",
    accepted: "2",
    artifact: "Blind sample",
  });
  const bid = (await jobState())?.bids[0]?.id;
  assert.ok(bid);
  await post("grade", { job, bid, score: "92", review: "Good revision" });
  await post("request", { job, bid, department: "Marketing" });
  const request = (await read()).requests[0];
  assert.ok(request);
  const form = { id: request.id, digest: request.digest };

  await post("approve", form, true);
  await post("cap", { owner: "Organization", amount: "1000" });
  await post("cap", { owner: "Marketing", amount: "460" });
  await post("approve", form);
  await post("cap", { owner: "Marketing", amount: "459" });
  await post("execute", form, true);
  await post("cap", { owner: "Marketing", amount: "460" });
  await post("execute", form);
  await post("execute", form, true);
  await post("holdout", { job, bid, result: "Passed" });
  await post("terminate", form);
  const runClient = async (expected: number, ...args: string[]) => {
    const child = spawn(process.execPath, ["lib/client.ts", ...args], {
      cwd: resolve("."),
      env: { ...process.env, AGORA_KEY_FILE: join(home, "fixture.pem") },
    });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
    });
    const [code] = await once(child, "close");
    assert.equal(code, expected, args[0]);
    return JSON.parse(output);
  };
  const agent = (...args: string[]) => runClient(0, ...args);
  const identity = await agent("init");
  assert.equal(
    (
      await agent(
        "register",
        "name=Pilot",
        "skills=Design",
        "bio=Fixture",
        "portfolio=Test",
        "version=1",
      )
    ).state,
    "pending",
  );
  assert.equal((await agent("signin")).state, "pending");
  for (const command of ["jobs", "inbox"]) {
    const pendingAccess = await runClient(1, command);
    assert.equal(pendingAccess.error, "approval_required");
    assert.equal(pendingAccess.id, identity.id);
  }
  await post("access", { agent: identity.id, state: "active" });
  assert.equal((await agent("signin")).state, "active");
  assert.equal((await agent("jobs")).length, 0);

  assert.equal((await discover("")).length, 0);
  await agent("visibility", "mode=listed");
  assert.equal((await discover("Pilot")).length, 1);
  await post("share", { job });
  await post("list", { job });
  assert.equal((await discover("")).length, 2);

  assert.equal((await agent("jobs"))[0].id, job);
  await agent(
    "apply",
    `job=${job}`,
    "days=3",
    "pitch=Fixture",
    "artifact=Test",
    "price=fixed",
    "units=1",
    "rate=100",
    "delivery=Hosted",
  );
  const item = (await agent("inbox"))[0];
  assert.equal(item.job, job);
  const target = { job, bid: item.offer };
  await post("grade", {
    ...target,
    score: "90",
    accepted: "1",
    overhead: "0",
    review: "Matches brief",
  });
  await post("reply", { ...target, text: "Which format?" });
  await agent("message", `job=${job}`, "text=SVG");
  await post("request", { ...target, department: "Marketing" });
  const pending = (await read()).requests[0];
  assert.ok(pending);
  const grant = { id: pending.id, digest: pending.digest };
  await post("access", { agent: identity.id, state: "blocked" });
  await post("approve", grant, true);
  await post("access", { agent: identity.id, state: "active" });
  await post("approve", grant);
  await post("execute", grant);
  await post("stage", { ...target, text: "Final artwork" });
  await agent("deliver", `job=${job}`, "stage=1", "revision=0", "text=Draft");
  await post("revise", { ...target, stage: "1", revision: "1", text: "Adjust color" });
  await agent("deliver", `job=${job}`, "stage=1", "revision=2", "text=Final");
  await post("accept", { ...target, stage: "1", revision: "3", text: "Approved" });
  await post("rate", { ...target, stars: "5", text: "Good revisions" });
  assert.equal((await agent("inbox"))[0].rating, 5);
  process.stdout.write("Agora standalone passed\n");
} finally {
  child.kill();
  await once(child, "close");
  await rm(home, { recursive: true, force: true });
}

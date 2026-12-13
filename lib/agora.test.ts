// @vitest-environment node
import type { Ledger } from "./ledger.ts";
import { change, jobs, perAccepted, rank } from "./market.ts";

function run(s: Ledger, fields: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  change(s, f);
}
function setup() {
  const s: Ledger = { events: [], requests: [] };
  run(s, { op: "open", title: "Artist", brief: "Art and revision", minimum: "70", cap: "1500" });
  const j = jobs(s)[0];
  if (!j) throw Error();
  const trial = {
    job: j.id,
    op: "bid",
    name: "Team",
    price: "fixed",
    version: "v1",
    portfolio: "rights confirmed",
    delivery: "Hosted",
    artifact: "sample",
    rate: "1000",
    units: "1",
    overhead: "5",
    accepted: "2",
  };
  run(s, trial);
  const b = j.bids[0];
  if (!b) throw Error();
  return {
    s,
    j,
    b,
    trial,
    grade: { job: j.id, bid: b.id, op: "grade", score: "81", review: "Good revision" },
  };
}
it("locks the grade, requires all scores and compares accepted work", () => {
  const { s, j, b, trial, grade } = setup();
  run(s, { ...trial, rate: "500", accepted: "0" });
  run(s, grade);
  expect(() => run(s, grade)).toThrow();
  expect(() => run(s, { ...grade, op: "request", department: "Marketing" })).toThrow();
  const second = j.bids[1];
  if (!second) throw Error();
  run(s, { ...grade, bid: second.id });
  expect(perAccepted(second)).toBe(Infinity);
  expect(perAccepted(b)).toBe(502.5);
  expect(rank(j)).toEqual([b]);
  run(s, { ...grade, op: "request", department: "Marketing" });
  expect(s.requests[0]).toMatchObject({
    status: "pending",
    terms: { action: "appoint", department: "Marketing", cents: 1005 },
  });
  expect(() => run(s, { ...grade, op: "request", department: "Marketing" })).toThrow();
});
it("rules out unqualified, over-budget and invalid offers", () => {
  const { s, j, b, trial, grade } = setup();
  expect(() => run(s, { ...trial, rate: "-1" })).toThrow();
  run(s, { ...grade, score: "60" });
  expect(rank(j)).toHaveLength(0);
  b.score = 90;
  j.cap = 999;
  expect(rank(j)).toHaveLength(0);
  expect(() => run(s, { ...grade, op: "request", department: "Marketing" })).toThrow();
});

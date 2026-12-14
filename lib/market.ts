import { randomUUID } from "node:crypto";
import { contract } from "./contracts.ts";
import { access, directory } from "./identity.ts";
import { field, type Ledger, log, numberField, propose } from "./ledger.ts";

const defaults = [
  "HR",
  "Sales",
  "Marketing",
  "Security",
  "Legal",
  "R&D",
  "Finance",
  "Product",
  "Engineering",
  "Operations",
];
const departments = [
  ...defaults,
  "Customer Success",
  "Intelligence",
  "Infrastructure",
  "Creative",
  "Strategy",
];
export function activeDepartments(s: Ledger) {
  return departments.filter((d) => (s.departments ?? defaults).includes(d));
}

export type Stage = {
  id: string;
  name: string;
  history: { id: string; author: "director" | "agent"; text: string }[];
  status: "due" | "submitted" | "accepted";
};
export type Bid = {
  agent?: string;
  pitch?: string;
  days?: number;
  messages?: { id: string; sender: "director" | "agent"; text: string }[];
  stages?: Stage[];
  rating?: number;
  feedback?: string;
  id: string;
  name: string;
  version: string;
  delivery: string;
  portfolio: string;
  price: string;
  rate: number;
  units: number;
  overhead: number;
  accepted: number;
  artifact: string;
  score?: number;
  review?: string;
  request?: string;
  holdout?: string;
};
export type Opening = {
  id: string;
  title: string;
  shared?: boolean;
  listed?: boolean;
  category?: string;
  brief: string;
  cap: number;
  minimum: number;
  bids: Bid[];
  closed: boolean;
};
export function jobs(s: Ledger): Opening[] {
  s.market ??= [];
  return s.market as Opening[];
}
export function cost(b: Bid) {
  return b.rate * b.units + b.overhead;
}
export function perAccepted(b: Bid) {
  return b.accepted ? cost(b) / b.accepted : Infinity;
}
export function eligible(j: Opening, b: Bid) {
  return (
    !j.closed && b.accepted > 0 && b.score !== undefined && b.score >= j.minimum && cost(b) <= j.cap
  );
}
export function rank(j: Opening) {
  return j.bids
    .filter((b) => eligible(j, b))
    .sort((a, b) => perAccepted(a) - perAccepted(b) || (b.score ?? 0) - (a.score ?? 0));
}
export function change(s: Ledger, f: FormData) {
  const op = field(f, "op");
  if (["approve", "reject", "execute", "revoke", "suspend", "terminate"].includes(op))
    return contract(s, f, op);
  if (op === "cap") {
    const owner = field(f, "owner");
    if (owner !== "Organization" && !activeDepartments(s).includes(owner))
      throw Error("Unknown owner");
    s.limits ??= {};
    s.limits[owner] = numberField(f, "amount", 1000000000);
    log(s, `Capacity · ${owner} · ${s.limits[owner]} cents`);
    return;
  }
  if (op === "list") {
    const opening = jobs(s).find((j) => j.id === field(f, "job"));
    if (!opening || opening.closed || !opening.shared) throw Error("Share with applicants first");
    opening.listed = !opening.listed;
    log(s, `Catalog · ${opening.id} · ${opening.listed}`);
    return;
  }
  if (op === "access") return access(s, f);
  if (op === "open") {
    jobs(s).unshift({
      id: randomUUID(),
      title: field(f, "title"),
      shared: f.get("shared") === "yes",
      category: f.get("category") ? field(f, "category", 50) : "General",
      brief: field(f, "brief", 1500),
      minimum: numberField(f, "minimum", 100),
      cap: numberField(f, "cap"),
      bids: [],
      closed: false,
    });
    log(s, `Opened search · ${field(f, "title")}`);
    return;
  }
  const j = jobs(s).find((o) => o.id === field(f, "job"));
  if (!j || j.closed) throw Error();
  if (op === "share") {
    j.shared = !j.shared;
    j.listed = false;
    log(s, `Agent visibility · ${j.title} · ${j.shared}`);
    return;
  }
  if (op === "close") {
    if (
      j.bids.some((b) =>
        s.requests.some(
          (q) =>
            q.id === b.request &&
            (["pending", "approved"].includes(q.status) ||
              (q.status === "executed" && b.agent && !b.rating)),
        ),
      )
    )
      throw Error("Active work");
    j.closed = true;
    log(s, `Closed search · ${j.title}`);
    return;
  }
  if (op === "bid") {
    recordBid(j, f);
    log(s, `Recorded trial · ${j.title}`);
    return;
  }
  finish(s, j, f, op);
}
export function recordBid(j: Opening, f: FormData) {
  const price = field(f, "price"),
    delivery = field(f, "delivery"),
    units = numberField(f, "units", 1000000);
  if (
    !["per output", "per 1K tokens", "subscription", "fixed"].includes(price) ||
    !["Hosted", "Runnable"].includes(delivery) ||
    !units
  )
    throw Error();
  const offer: Bid = {
    id: randomUUID(),
    name: field(f, "name"),
    version: field(f, "version"),
    delivery,
    portfolio: field(f, "portfolio", 500),
    price,
    rate: numberField(f, "rate"),
    units,
    overhead: numberField(f, "overhead"),
    accepted: numberField(f, "accepted", 100000),
    artifact: field(f, "artifact", 1000),
  };
  j.bids.push(offer);
  return offer;
}
function finish(s: Ledger, j: Opening, f: FormData, op: string) {
  const b = j.bids.find((x) => x.id === field(f, "bid"));
  if (!b) throw Error();
  const q = s.requests.find((r) => r.id === b.request);
  if (b.agent && op === "reply" && b.score !== undefined) {
    b.messages ??= [];
    b.messages.push({ id: randomUUID(), sender: "director", text: field(f, "text", 1000) });
  } else if (
    b.agent &&
    q?.status === "executed" &&
    ["stage", "accept", "revise", "rate"].includes(op)
  ) {
    b.stages ??= [];
    const stages = b.stages;
    const current = stages.find((m) => m.status !== "accepted");
    if (b.rating) throw Error("Completed");
    if (op === "stage" && !current)
      stages.push({ id: randomUUID(), name: field(f, "text", 500), history: [], status: "due" });
    else if (op === "rate" && !current && stages.length) {
      const rating = numberField(f, "stars", 5);
      if (!rating) throw Error("Missing rating");
      b.rating = rating;
      b.feedback = field(f, "text", 800);
    } else if (
      current?.status === "submitted" &&
      ["accept", "revise"].includes(op) &&
      field(f, "revision") === String(current.history.length) &&
      field(f, "stage") === String(stages.length)
    ) {
      current.status = op === "accept" ? "accepted" : "due";
      current.history.push({ id: randomUUID(), author: "director", text: field(f, "text", 800) });
    } else throw Error("Invalid stage");
  } else if (op === "grade" && b.score === undefined) {
    if (b.agent) {
      b.accepted = numberField(f, "accepted", 100000);
      b.overhead = numberField(f, "overhead");
    }
    b.score = numberField(f, "score", 100);
    b.review = field(f, "review", 800);
  } else if (op === "request" && eligible(j, b) && !b.request) {
    if (j.bids.some((other) => other.score === undefined)) throw Error();
    if (b.agent && !directory(s).agents.some((a) => a.id === b.agent && a.state === "active"))
      throw Error("Inactive agent");
    const department = field(f, "department");
    if (!activeDepartments(s).includes(department)) throw Error("Unknown department");
    b.request = propose(s, {
      department,
      action: "appoint",
      ...(b.agent ? { agent: b.agent } : {}),
      recipient: `${b.name} · ${b.version}`,
      provider: `Agora · ${b.delivery}`,
      artifact: JSON.stringify({
        opening: j.title,
        brief: j.brief,
        trial: b.artifact,
        offer: b.id,
        agent: b.agent,
        pitch: b.pitch,
        days: b.days,
        rate: b.rate,
        units: b.units,
        basis: b.price,
        overhead: b.overhead,
      }),
      cents: cost(b),
    });
  } else if (
    op === "holdout" &&
    !b.holdout &&
    b.request &&
    s.requests.some((r) => r.id === b.request && r.status === "executed")
  ) {
    b.holdout = field(f, "result", 1000);
  } else throw Error();
  log(s, `${op} · ${j.title} · ${b.id}`);
}

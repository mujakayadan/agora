import { randomUUID } from "node:crypto";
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
export type Bid = {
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
  if (op === "open") {
    jobs(s).unshift({
      id: randomUUID(),
      title: field(f, "title"),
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
  if (op === "close") {
    j.closed = true;
    log(s, `Closed search · ${j.title}`);
    return;
  }
  if (op === "bid") {
    const price = field(f, "price"),
      delivery = field(f, "delivery"),
      units = numberField(f, "units", 1000000);
    if (
      !["per output", "per 1K tokens", "subscription", "fixed"].includes(price) ||
      !["Hosted", "Runnable"].includes(delivery) ||
      !units
    )
      throw Error();
    j.bids.push({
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
    });
    log(s, `Recorded trial · ${j.title}`);
    return;
  }
  const b = j.bids.find((x) => x.id === field(f, "bid"));
  if (!b) throw Error();
  if (op === "grade" && b.score === undefined) {
    b.score = numberField(f, "score", 100);
    b.review = field(f, "review", 800);
  } else if (op === "request" && eligible(j, b) && !b.request) {
    if (j.bids.some((other) => other.score === undefined)) throw Error();
    const department = field(f, "department");
    if (!activeDepartments(s).includes(department)) throw Error("Unknown department");
    b.request = propose(s, {
      department,
      action: "appoint",
      recipient: `${b.name} · ${b.version}`,
      provider: `Agora · ${b.delivery}`,
      artifact: JSON.stringify({
        opening: j.title,
        brief: j.brief,
        trial: b.artifact,
        offer: b.id,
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

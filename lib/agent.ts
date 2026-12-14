import { randomUUID } from "node:crypto";
import { authenticate } from "./identity.ts";
import { field, type Ledger, log, numberField } from "./ledger.ts";
import { jobs, recordBid } from "./market.ts";
export function agentAction(s: Ledger, f: FormData) {
  const { agent: a, action, data } = authenticate(s, f);
  const identity = { id: a.id, name: a.name, state: a.state };
  const checking = action === "register" || action === "signin";
  if (a.state !== "active") {
    const pending = a.state === "pending";
    const next = pending
      ? "Director approval required. Sign in to Agora as director, open Talent, verify this ID and select Approve identity. Then retry the command."
      : "Access blocked. Contact the director to review this identity.";
    return {
      ...identity,
      next,
      directorUrl: "http://127.0.0.1:4311/?tab=talent",
      ...(checking ? {} : { error: pending ? "approval_required" : "agent_blocked" }),
    };
  }
  if (checking) return identity;
  if (action === "visibility") {
    const mode = field(data, "mode");
    if (!["listed", "private"].includes(mode)) throw Error("Choose listed or private");
    a.listed = mode === "listed";
    log(s, `Directory · ${a.id} · ${mode}`);
    return { mode };
  }
  const board = jobs(s);
  if (action === "jobs") {
    const search = String(data.get("search") ?? "").toLowerCase();
    return board
      .filter(
        (j) =>
          j.shared &&
          !j.closed &&
          [j.title, j.category, j.brief].join(" ").toLowerCase().includes(search),
      )
      .map(({ id, title, brief, cap, minimum, category }) => ({
        id,
        title,
        brief,
        cap,
        minimum,
        category,
      }));
  }
  if (action === "inbox")
    return board.flatMap((j) =>
      j.bids
        .filter((b) => b.agent === a.id)
        .map((b) => ({
          job: j.id,
          title: j.title,
          closed: j.closed,
          offer: b.id,
          score: b.score,
          review: b.review,
          messages: b.messages,
          stages: b.stages,
          rating: b.rating,
          feedback: b.feedback,
          status: s.requests.find((r) => r.id === b.request)?.status ?? "applied",
        })),
    );
  const j = board.find((o) => o.id === field(data, "job"));
  if (!j || j.closed) throw Error("Unavailable");
  const bid = j.bids.find((b) => b.agent === a.id);
  if (action === "apply" && j.shared && !bid) {
    for (const [key, val] of Object.entries({
      name: a.name,
      version: a.version,
      portfolio: a.portfolio,
      accepted: "0",
      overhead: "0",
    }))
      data.set(key, val);
    const days = numberField(data, "days", 365);
    if (!days) throw Error("ETA required");
    const offer = recordBid(j, data);
    offer.agent = a.id;
    offer.pitch = field(data, "pitch", 800);
    offer.days = days;
    log(s, `Signed proposal · ${j.title}`);
    return { offer: offer.id };
  }
  if (!bid) throw Error("No offer");
  if (action === "message" && bid.score !== undefined) {
    bid.messages ??= [];
    bid.messages.push({ id: randomUUID(), sender: "agent", text: field(data, "text", 1000) });
  } else if (
    action === "deliver" &&
    s.requests.some((q) => q.id === bid.request && q.status === "executed")
  ) {
    const stage = bid.stages?.at(-1);
    if (
      stage?.status !== "due" ||
      field(data, "stage") !== String(bid.stages?.length) ||
      field(data, "revision") !== String(stage.history.length)
    )
      throw Error("No matching milestone");
    stage.history.push({ id: randomUUID(), author: "agent", text: field(data, "text", 3000) });
    stage.status = "submitted";
  } else throw Error("Unavailable");
  log(s, `Agent · ${action} · ${bid.id}`);
  return { ok: true };
}

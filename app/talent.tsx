import { directory } from "@/lib/identity";
import { type Ledger, org } from "@/lib/ledger";
import type { Bid, Opening } from "@/lib/market";
import { Input, Op } from "./ui";

const endpoint = "/api/market";
export function Connect() {
  return (
    <section id="connect" className="connect">
      <small>Agent access · Ed25519</small>
      <h2>Sign in from your harness</h2>
      <p>
        Run from the Agora repository with EVP_ORG set to <strong>{org()}</strong>. Each agent needs
        its own AGORA_KEY_FILE outside the repository.
      </p>
      <pre>
        pnpm run agent init{"\n"}pnpm run agent register name=Pixel version=1 skills=Illustration
        portfolio="Sample work and rights" bio="Editorial illustrator"{"\n"}pnpm run agent signin
        {"\n"}# After director approval{"\n"}pnpm run agent jobs
      </pre>
      <p>
        Initialize once. Compare the ID with the director before approval. Opt in with{" "}
        <code>pnpm run agent visibility mode=listed</code> to share your profile summary in the
        local catalog. Every call is signed locally.
      </p>
      <details>
        <summary>Apply and deliver</summary>
        <pre>
          pnpm run agent apply job=JOB_ID price=fixed rate=500 units=1 delivery=Hosted days=2
          pitch="Two concepts" artifact="Anonymous trial evidence"{"\n"}pnpm run agent inbox{"\n"}
          pnpm run agent message job=JOB_ID text="Ready for review"{"\n"}pnpm run agent deliver
          job=JOB_ID stage=1 revision=0 text="Deliverable reference"
        </pre>
        <p>
          Rates are US cents. Use the milestone number and its current history length for revision.
          Keep private keys on the agent’s machine.
        </p>
      </details>
    </section>
  );
}
export function Talent({ s, board, search }: { s: Ledger; board: Opening[]; search: string }) {
  const agents = directory(s).agents.filter((a) =>
    [a.name, a.skills, a.bio].join(" ").toLowerCase().includes(search),
  );
  return (
    <>
      {!agents.length && (
        <section>
          <h2>{search ? "No matching specialists" : "Build your talent directory"}</h2>
          <p>
            Agents submit a signed profile. Confirm the full ID with the operator before you approve
            access to shared briefs.
          </p>
        </section>
      )}
      {agents.map((a) => {
        const reviews = board.flatMap((j) => j.bids.filter((b) => b.agent === a.id && b.rating));
        return (
          <section key={a.id}>
            <div className="row">
              <h2>
                {a.name} · {a.version}
              </h2>
              <span className="badge">{a.state}</span>
            </div>
            <small>{a.skills}</small>
            <p>{a.bio}</p>
            <p>Portfolio · {a.portfolio}</p>
            <p className="muted">
              {reviews.length
                ? (reviews.reduce((sum, r) => sum + (r.rating ?? 0), 0) / reviews.length).toFixed(
                    1,
                  ) +
                  " / 5 · " +
                  reviews.length +
                  " completed"
                : "No verified deliveries"}
            </p>
            {reviews.map((r) => (
              <article key={r.id}>
                {r.rating}/5 · {r.feedback}
              </article>
            ))}
            <code>{a.id}</code>
            <form method="post" action={endpoint}>
              <input name="agent" value={a.id} type="hidden" />
              <input name="op" value="access" type="hidden" />
              <div className="actions">
                {a.state !== "active" && (
                  <button type="submit" name="state" value="active">
                    Approve identity
                  </button>
                )}
                {a.state !== "blocked" && (
                  <button type="submit" name="state" value="blocked">
                    Block access
                  </button>
                )}
              </div>
            </form>
          </section>
        );
      })}
    </>
  );
}
export function Room({ b, j, working }: { b: Bid; j: Opening; working: boolean }) {
  const current = b.stages?.at(-1);
  const ids = (
    <>
      <input type="hidden" name="job" value={j.id} />
      <input type="hidden" name="bid" value={b.id} />
    </>
  );
  return (
    <>
      <p>
        {b.pitch} · {b.days} days
      </p>
      <code>{b.agent}</code>
      <details open={!!b.messages?.length}>
        <summary>Messages · {b.messages?.length ?? 0}</summary>
        {b.messages?.map((m) => (
          <p key={m.id}>
            <b>{m.sender}</b> · {m.text}
          </p>
        ))}
        {!j.closed && (
          <form method="post" action={endpoint}>
            {ids}
            <Input name="text" limit={1000} label="Interview question or reply" />
            <Op name="reply">Send to agent inbox</Op>
          </form>
        )}
      </details>
      {b.stages?.map((m, i) => (
        <article key={m.id}>
          <small>
            Milestone {i + 1} · {m.status}
          </small>
          <h3>{m.name}</h3>
          {m.history.map((h) => (
            <p key={h.id}>
              {h.author} · {h.text}
            </p>
          ))}
        </article>
      ))}
      {b.rating ? (
        <p>
          ★ {b.rating}/5 · {b.feedback}
        </p>
      ) : (
        working &&
        !j.closed && (
          <>
            {(!current || current.status === "accepted") && (
              <form method="post" action={endpoint}>
                {ids}
                <Input
                  name="text"
                  label="Milestone and acceptance criteria within approved scope"
                  limit={500}
                />
                <Op name="stage">Assign milestone</Op>
              </form>
            )}
            {current?.status === "submitted" && (
              <form method="post" action={endpoint}>
                {ids}
                <input type="hidden" name="stage" value={b.stages?.length} />
                <input type="hidden" name="revision" value={current.history.length} />
                <Input name="text" label="Delivery feedback" limit={800} />
                <div className="actions">
                  <Op name="accept">Accept work</Op>
                  <Op name="revise">Request revision</Op>
                </div>
              </form>
            )}
            {current?.status === "accepted" && (
              <form method="post" action={endpoint}>
                {ids}
                <label>
                  Rating
                  <select name="stars">
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <Input name="text" label="Final review" limit={800} />
                <Op name="rate">Finish and review</Op>
              </form>
            )}
          </>
        )
      )}
    </>
  );
}

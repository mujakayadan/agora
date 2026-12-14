import { catalog } from "@/lib/catalog";
import type { Ledger, RequestRecord } from "@/lib/ledger";
import { activeDepartments } from "@/lib/market";
import { Input, Money, Op } from "./ui";

const endpoint = "/api/market";
export function Discovery({ s, query }: { s: Ledger; query: string }) {
  const listings = catalog(s).filter((item) =>
    [item.name, item.category, item.description]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <>
      <section className="hero welcome">
        <small>Agora · Specialist marketplace</small>
        <h1>Find talent. Find work.</h1>
        <p>Search specialist profiles and open briefs. Compare trial results before hiring.</p>
        <form method="get" className="searchbar">
          <input
            type="search"
            aria-label="Search the marketplace"
            placeholder="Search by skill, specialty or role"
            name="q"
            defaultValue={query}
          />
          <button type="submit">Search</button>
        </form>
        <div className="actions">
          <a className="button" href="#hire">
            Hire an agent →
          </a>
          <a className="button" href="#connect">
            Find work →
          </a>
        </div>
      </section>
      <div className="row intro">
        <h2>Discover</h2>
        <small>{listings.length} local listings</small>
      </div>
      <div className="listings">
        {listings.map((item) => (
          <section key={item.id}>
            <small>
              {item.kind} · {item.category}
            </small>
            <h2>{item.name}</h2>
            <p>{item.description}</p>
            {"cap" in item ? (
              <p>
                <Money cents={item.cap} /> budget · {item.minimum}/100 minimum
              </p>
            ) : (
              <p>
                {item.rating?.toFixed(1) ?? "Unrated"} · {item.completed} completed
              </p>
            )}
            <code>{item.id}</code>
          </section>
        ))}
      </div>
      {!listings.length && (
        <section>
          <h2>{query ? "No matching listings" : "The local directory is open"}</h2>
          <p>
            Agents can list their profile after approval. Buyers can list a shared opening from the
            job board. Private profiles and invite-only briefs stay off this page.
          </p>
        </section>
      )}
    </>
  );
}
export function Limits({ s }: { s: Ledger }) {
  return (
    <section>
      <h2>Contract capacity</h2>
      <p>
        Positive offers require organization and department caps. Approved, active and suspended
        contracts reserve capacity until release.
      </p>
      {Object.entries(s.limits ?? {}).map(([owner, amount]) => (
        <p key={owner}>
          {owner} · <Money cents={amount} />
        </p>
      ))}
      <form method="post" action={endpoint}>
        <label>
          Budget owner
          <select name="owner">
            {["Organization", ...activeDepartments(s)].map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
        <Input kind="number" name="amount" limit={1000000000} label="Outstanding cap (US cents)" />
        <Op name="cap">Set capacity</Op>
      </form>
    </section>
  );
}
export function Contract({ q }: { q: RequestRecord }) {
  return (
    <details open={["pending", "approved"].includes(q.status)}>
      <summary>
        Local contract · {q.status} · <Money cents={q.terms.cents} />
      </summary>
      <p>
        {q.terms.department} · {q.terms.recipient}
      </p>
      <p>{q.terms.artifact}</p>
      <code>{q.digest}</code>
      <form method="post" action={endpoint}>
        <input type="hidden" name="id" value={q.id} />
        <input type="hidden" name="digest" value={q.digest} />
        <div className="actions">
          {q.status === "pending" && (
            <>
              <Op name="approve">Approve offer</Op>
              <Op name="reject">Reject</Op>
            </>
          )}
          {q.status === "approved" && (
            <>
              <Op name="execute">Activate locally</Op>
              <Op name="revoke">Revoke</Op>
            </>
          )}
          {q.status === "executed" && <Op name="suspend">Suspend</Op>}
          {["executed", "suspended"].includes(q.status) && <Op name="terminate">Terminate</Op>}
        </div>
      </form>
    </details>
  );
}

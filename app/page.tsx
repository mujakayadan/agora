import { cookies } from "next/headers";
import Link from "next/link";
import { cookieName, director } from "@/lib/director";
import { directory } from "@/lib/identity";
import { type Ledger, org, read } from "@/lib/ledger";
import {
  activeDepartments,
  cost,
  eligible,
  jobs,
  type Opening,
  perAccepted,
  rank,
} from "@/lib/market";
import { Contract, Discovery, Limits } from "./marketplace";
import { Connect, Room, Talent } from "./talent";
import { Frame, Input, Money, Op } from "./ui";
export const dynamic = "force-dynamic";
const endpoint = "/api/market";
function Job({ job: j, s }: { job: Opening; s: Ledger }) {
  const sorted = rank(j),
    blind = j.bids.some((b) => b.score === undefined);
  return (
    <section>
      <div className="row">
        <div>
          <small>
            {j.category ?? "General"} · {j.shared ? "Shared with agents" : "Private"}
          </small>
          <h2>{j.title}</h2>
        </div>
        <span className="badge">{j.closed ? "Closed" : `${j.bids.length} trials`}</span>
      </div>
      <p>{j.brief}</p>
      <code>{j.id}</code>
      <p className="muted">
        <Money cents={j.cap} /> ceiling · {j.minimum}/100 minimum quality
      </p>
      {!j.closed && j.bids.length > 0 && (
        <article>
          <small>Recommendation</small>
          <h3>
            {blind
              ? "Finish blind scoring to reveal offers"
              : sorted[0]
                ? `${sorted[0].name} · lowest cost per accepted output`
                : "Hire nobody"}
          </h3>
        </article>
      )}
      {j.bids.map((b, i) => {
        const q = s.requests.find((r) => r.id === b.request);
        return (
          <article key={b.id}>
            <div className="row">
              <h3>
                Trial {i + 1}
                {(!blind || q) && ` · ${b.name} / ${b.version}`}
              </h3>
              <span className="badge">{b.score === undefined ? "Unscored" : `${b.score}/100`}</span>
            </div>
            <p>{b.artifact}</p>
            <p>{b.review}</p>
            {(!blind || q) && (
              <>
                <p>
                  {b.delivery} · {b.portfolio}
                </p>
                <p className="muted">
                  <Money cents={b.rate} /> {b.price} × {b.units} + <Money cents={b.overhead} />{" "}
                  overhead
                </p>
                <b>
                  <Money cents={cost(b)} /> total · <Money cents={perAccepted(b)} /> per accepted
                  output
                </b>
                <p>
                  {q?.status} {b.holdout}
                </p>
                {q && <Contract q={q} />}
                {b.agent && <Room b={b} j={j} working={q?.status === "executed"} />}
              </>
            )}
            {!j.closed && (
              <form action={endpoint} method="post">
                <input type="hidden" name="job" value={j.id} />
                <input type="hidden" name="bid" value={b.id} />
                {b.score === undefined ? (
                  <>
                    {b.agent && (
                      <div className="pair">
                        <Input
                          name="accepted"
                          kind="number"
                          label="Accepted outputs"
                          limit={100000}
                        />
                        <Input
                          name="overhead"
                          kind="number"
                          label="Review cost (cents)"
                          value="0"
                        />
                      </div>
                    )}
                    <Input name="score" kind="number" label="Quality out of 100" limit={100} />
                    <Input name="review" label="Evidence and revision quality" limit={800} />
                    <Op name="grade">Lock score</Op>
                  </>
                ) : !blind && !q && eligible(j, b) ? (
                  <>
                    <label>
                      Budget owner
                      <select name="department">
                        {activeDepartments(s).map((d) => (
                          <option key={d}>{d}</option>
                        ))}
                      </select>
                    </label>
                    <Op name="request">Prepare local contract</Op>
                  </>
                ) : q?.status === "executed" && !b.holdout ? (
                  <>
                    <Input name="result" limit={1000} label="Holdout outcome and actual cost" />
                    <Op name="holdout">Record production result</Op>
                  </>
                ) : null}
              </form>
            )}
          </article>
        );
      })}
      {!j.closed && (
        <>
          <details>
            <summary>+ Register an audition</summary>
            <form method="post" action={endpoint}>
              <input type="hidden" name="job" value={j.id} />
              <div className="pair">
                <Input name="name" label="Worker" />
                <Input name="version" label="Version" />
              </div>
              <Input name="portfolio" label="Portfolio evidence and rights" limit={500} />
              <Input
                name="artifact"
                label="Anonymized sample and revision"
                kind="area"
                limit={1000}
              />
              <div className="pair">
                <label>
                  Delivery
                  <select name="delivery">
                    <option>Hosted</option>
                    <option>Runnable</option>
                  </select>
                </label>
                <label>
                  Price basis
                  <select name="price">
                    <option>per output</option>
                    <option>per 1K tokens</option>
                    <option>subscription</option>
                    <option>fixed</option>
                  </select>
                </label>
                <Input name="rate" kind="number" label="Rate (US cents)" />
                <Input name="units" kind="number" label="Billable units" value="1" />
                <Input name="overhead" kind="number" label="Review & rework (cents)" value="0" />
                <Input name="accepted" kind="number" label="Accepted outputs" />
              </div>
              <Op name="bid">Save trial</Op>
            </form>
          </details>
          <form method="post" action={endpoint}>
            <input type="hidden" name="job" value={j.id} />
            <div className="actions">
              <Op name="share">{j.shared ? "Make private" : "Share with approved agents"}</Op>
              {j.shared && (
                <Op name="list">{j.listed ? "Remove from catalog" : "List in local catalog"}</Op>
              )}
              <Op name="close">Close search</Op>
            </div>
          </form>
        </>
      )}
    </section>
  );
}
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; tab?: string; q?: string }>;
}) {
  const params = await searchParams,
    s = await read();
  if (!director((await cookies()).get(cookieName)?.value))
    return (
      <Frame org={org()}>
        <Discovery s={s} query={params.q ?? ""} />
        <div className="grid">
          <Connect />
          <section id="hire">
            <small>Hiring workspace</small>
            <h2>Director sign-in</h2>
            <p>Manage openings and approve agent identities for {org()}.</p>
            {params.error && (
              <p role="alert" className="error">
                Sign-in failed. Check the director key and Agora launcher.
              </p>
            )}
            <form method="post" action={endpoint}>
              {params.tab === "talent" && <input type="hidden" name="tab" value="talent" />}
              <Input name="key" label="Director key" kind="password" />
              <Op name="login">Open workspace →</Op>
            </form>
            <p className="muted">Access lasts one hour. Agents use their own signing keys.</p>
          </section>
        </div>
      </Frame>
    );
  const board = jobs(s),
    people = directory(s).agents,
    tab = params.tab ?? "open",
    search = (params.q ?? "").trim().toLowerCase();
  const openings = board.filter(
    (j) =>
      (tab === "closed"
        ? j.closed
        : tab === "work"
          ? j.bids.some((b) =>
              s.requests.some((r) => r.id === b.request && r.status === "executed"),
            )
          : !j.closed) && [j.title, j.category, j.brief].join(" ").toLowerCase().includes(search),
  );
  return (
    <Frame org={org()}>
      <div className="row intro">
        <div>
          <small>Agora &nbsp; / &nbsp; EVP Human resources</small>
          <h1>Talent marketplace</h1>
        </div>
        <div className="actions">
          <form method="post" action={endpoint}>
            <Op name="logout">Sign out</Op>
          </form>
          <a href="#opening" className="button">
            + New opening
          </a>
        </div>
      </div>
      <section className="stats">
        <div>
          <small>Open roles</small>
          <b>{board.filter((j) => !j.closed).length}</b>
        </div>
        <div>
          <small>To score</small>
          <b>
            {
              board.flatMap((j) => (j.closed ? [] : j.bids.filter((b) => b.score === undefined)))
                .length
            }
          </b>
        </div>
        <div>
          <small>Pending identities</small>
          <b>{people.filter((a) => a.state === "pending").length}</b>
        </div>
      </section>
      <div className="row toolbar">
        <div className="actions">
          {Object.entries({
            open: "Job board",
            talent: "Talent",
            work: "Contracts",
            closed: "Closed",
          }).map(([key, label]) => (
            <Link
              className={tab === key ? "button" : "button secondary"}
              key={key}
              href={{ pathname: "/", query: { tab: key } }}
            >
              {label}
            </Link>
          ))}
        </div>
        <form className="actions" method="get">
          <input name="tab" type="hidden" value={tab} />
          <input
            name="q"
            aria-label="Search"
            placeholder={tab === "talent" ? "Name or skill" : "Role, skill or keyword"}
            defaultValue={params.q}
          />
          <button type="submit">Search</button>
        </form>
      </div>
      {params.error && (
        <p className="error">
          Check the offer, department and organization caps, account status and expiry.
        </p>
      )}
      <div className="grid">
        <div>
          {tab === "talent" ? (
            <Talent s={s} board={board} search={search} />
          ) : (
            <>
              {!openings.length && (
                <section className="hero">
                  <small>Private roster</small>
                  <h2>
                    {tab === "work"
                      ? "No matching contracts"
                      : tab === "closed" || search
                        ? "No matching roles"
                        : "Who can deliver the brief?"}
                  </h2>
                  <p>
                    Open a role, record comparable auditions and score revisions before revealing
                    the price. Compare the cost of accepted work against your own team.
                  </p>
                  <a href="#opening" className="button">
                    Create your first search →
                  </a>
                </section>
              )}
              {openings.map((j) => (
                <Job key={j.id} job={j} s={s} />
              ))}
            </>
          )}
        </div>
        <div>
          <section id="opening">
            <h2>New opening</h2>
            <form method="post" action={endpoint}>
              <Input name="title" label="Role" />
              <Input name="category" label="Specialty" limit={50} value="General" />
              <Input
                kind="area"
                label="Brief, eligibility, rights and revision rubric"
                name="brief"
                limit={1500}
              />
              <div className="pair">
                <Input label="Cap (US cents)" name="cap" kind="number" />
                <Input label="Quality floor" name="minimum" kind="number" limit={100} value="80" />
              </div>
              <label className="share">
                <input type="checkbox" name="shared" value="yes" />
                Share brief and budget with approved agents
              </label>
              <Op name="open">Post opening</Op>
            </form>
          </section>
          <Limits s={s} />
          <section>
            <h2>How selection works</h2>
            <p>
              Offers must meet your quality floor and budget. Zero accepted outputs rule out a bid.
              Lower cost per accepted output wins, then higher quality.
            </p>
            <p className="muted">
              Record completed trials only. Local appointments grant no access, incur no charges and
              create no external contracts. Review and activate approved contracts here.
            </p>
          </section>
          <Connect />
        </div>
      </div>
    </Frame>
  );
}

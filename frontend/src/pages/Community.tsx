import type { CommunityTicket as Ticket } from '../api/types'
import { useCommunityTickets, usePublicFeatures } from '../api/hooks'
import { PageSpinner } from '../components/AppLayout'
import { PageHeader } from '../components/PageHeader'
import { OutcomeBadge } from '../components/saved/Outcome'
import { COPY } from '../config/copy'
import { market } from '../config/markets'

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

export default function Community() {
  const c = COPY.community
  const flags = usePublicFeatures()
  const tickets = useCommunityTickets(flags.data?.community_tickets === true)

  if (flags.isPending) return <PageSpinner />
  if (flags.isError) {
    return (
      <>
        <PageHeader eyebrow={c.eyebrow} title={c.title} />
        <div className="alert alert-danger" role="alert">
          {c.loadError} {flags.error.message}
        </div>
      </>
    )
  }
  if (!flags.data.community_tickets) {
    return (
      <>
        <PageHeader eyebrow={c.eyebrow} title={c.title} />
        <div className="alert alert-info" role="status">{c.disabled}</div>
      </>
    )
  }
  if (tickets.isPending) return <PageSpinner />
  if (tickets.isError && !tickets.data) {
    return (
      <>
        <PageHeader eyebrow={c.eyebrow} title={c.title} />
        <div className="alert alert-danger" role="alert">
          {c.loadError} {tickets.error.message}
        </div>
      </>
    )
  }

  const pages = tickets.data?.pages ?? []
  const results = {
    tickets: pages.flatMap((page) => page.tickets),
    totalShared: pages.at(-1)?.total_shared ?? 0,
    won: pages.reduce((n, page) => n + page.won, 0),
    lost: pages.reduce((n, page) => n + page.lost, 0),
    pending: pages.reduce((n, page) => n + page.pending, 0),
  }
  return (
    <>
      <PageHeader eyebrow={c.eyebrow} title={c.title}>
        {c.lead}
      </PageHeader>

      <section aria-label="Community ticket totals">
        <p className="small text-body-secondary">{c.sample(results.tickets.length, results.totalShared)}</p>
        <div className="row g-2">
          <div className="col-4">
            <CountCard label={c.wins} count={results.won} />
          </div>
          <div className="col-4">
            <CountCard label={c.losses} count={results.lost} />
          </div>
          <div className="col-4">
            <CountCard label={c.pending} count={results.pending} />
          </div>
        </div>
      </section>

      {results.tickets.length === 0 ? (
        <div className="td-surface p-3 mt-4">
          <p className="mb-0">{c.empty}</p>
        </div>
      ) : (
        <ul className="list-unstyled d-grid gap-3 mt-4">
          {results.tickets.map((ticket, index) => (
            <li key={`${ticket.created_at}-${index}`}>
              <CommunityTicket ticket={ticket} />
            </li>
          ))}
        </ul>
      )}
      {tickets.hasNextPage && (
        <div className="text-center mt-4">
          <button type="button" className="btn btn-outline-primary" onClick={() => void tickets.fetchNextPage()} disabled={tickets.isFetchingNextPage}>
            {tickets.isFetchingNextPage ? c.loadingMore : c.more}
          </button>
        </div>
      )}
      {tickets.isFetchNextPageError && (
        <p className="alert alert-danger mt-3" role="alert">
          {c.moreError} {tickets.error.message}
        </p>
      )}
      <p className="small text-body-secondary mt-4">{COPY.disclaimer}</p>
    </>
  )
}

function CountCard({ label, count }: { label: string; count: number }) {
  return (
    <div className="td-surface p-2 p-sm-3 h-100" aria-label={`${label}: ${count}`}>
      <div className="small text-body-secondary">{label}</div>
      <div className="h4 td-num mb-0">{count}</div>
    </div>
  )
}

function CommunityTicket({ ticket }: { ticket: Ticket }) {
  const c = COPY.community
  const outcome = ticket.summary.outcome
  const title = `${c.anonymous} · ${date(ticket.created_at)}`
  return (
    <article className="td-surface p-3" aria-label={title}>
      <header className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <div>
          <h2 className="h6 mb-1">{c.anonymous}</h2>
          <p className="small text-body-secondary mb-0">
            {date(ticket.created_at)} · {c.legs(ticket.summary.legs)} · {c.progress(ticket.summary.settled, ticket.summary.legs)}
          </p>
        </div>
        <OutcomeBadge outcome={outcome} label={COPY.saved.ticketOutcome[outcome]} />
      </header>
      <ul className="list-unstyled mb-0 d-grid gap-2">
        {ticket.legs.map((leg) => (
          <li key={leg.fixture.id} className="d-flex flex-wrap justify-content-between align-items-center gap-2 border-top pt-2">
            <div>
              <div className="fw-semibold">
                {leg.fixture.home.name} v {leg.fixture.away.name}
              </div>
              <div className="small text-body-secondary">{market(leg.market).short}</div>
            </div>
            <div className="d-flex align-items-center gap-2">
              {leg.score && <span className="td-num fw-semibold">{leg.score.home}–{leg.score.away}</span>}
              <OutcomeBadge outcome={leg.outcome} label={COPY.saved.outcome[leg.outcome]} />
            </div>
          </li>
        ))}
      </ul>
    </article>
  )
}

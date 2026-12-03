import { useId, useMemo, useState } from 'react'
import Modal from 'react-bootstrap/Modal'
import type { Fixture, League } from '../../api/types'
import { COPY } from '../../config/copy'

const QUICK_LEAGUES = ['bundesliga', 'epl', 'ucl']

interface Props {
  leagues: League[]
  fixtures?: Fixture[]
  value: string | null
  onChange: (id: string | null) => void
}

export function LeaguePicker({ leagues, fixtures, value, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const titleId = useId()
  const quickLeagues = QUICK_LEAGUES.map((id) => leagues.find((league) => league.id === id)).filter(
    (league): league is League => league !== undefined,
  )
  const selectedLeague = leagues.find((league) => league.id === value)
  const visibleQuickLeagues = selectedLeague && !quickLeagues.some((league) => league.id === selectedLeague.id)
    ? [...quickLeagues, selectedLeague]
    : quickLeagues
  const counts = useMemo(() => {
    if (!fixtures) return null
    const result = new Map<string, number>()
    for (const fixture of fixtures) result.set(fixture.league_id, (result.get(fixture.league_id) ?? 0) + 1)
    return result
  }, [fixtures])
  const filteredLeagues = useMemo(() => {
    const query = search.trim().toLocaleLowerCase()
    return query
      ? leagues.filter((league) => `${league.name} ${league.country}`.toLocaleLowerCase().includes(query))
      : leagues
  }, [leagues, search])
  const searchTerm = search.trim().toLocaleLowerCase()
  const showAllLeagues = !searchTerm || COPY.builder.allLeagues.toLocaleLowerCase().includes(searchTerm)

  function choose(id: string | null) {
    onChange(id)
    setOpen(false)
    setSearch('')
  }

  return (
    <>
      <div className="td-league-filter">
        <div className="td-pills" role="group" aria-label="League">
          <button type="button" className="td-pill" aria-pressed={value === null} onClick={() => onChange(null)}>
            {COPY.builder.allLeagues}
          </button>
          {visibleQuickLeagues.map((l) => (
            <button key={l.id} type="button" className="td-pill" aria-pressed={l.id === value} onClick={() => onChange(l.id)}>
              {l.name}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="td-pill td-pill--more"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          {COPY.builder.moreLeagues(leagues.length - visibleQuickLeagues.length)}
        </button>
      </div>

      <Modal show={open} onHide={() => setOpen(false)} centered aria-labelledby={titleId} className="td-league-modal">
        <Modal.Header closeButton>
          <Modal.Title as="h2" className="h5" id={titleId}>
            {COPY.builder.chooseLeague}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <label className="visually-hidden" htmlFor={`${titleId}-search`}>
            {COPY.builder.searchLeagues}
          </label>
          <input
            id={`${titleId}-search`}
            className="form-control td-league-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={COPY.builder.searchLeagues}
            autoFocus
          />
          <div className="td-league-options" role="group" aria-label={COPY.builder.chooseLeague}>
            {showAllLeagues && (
              <button
                type="button"
                className="td-league-option"
                aria-pressed={value === null}
                onClick={() => choose(null)}
              >
                <span>{COPY.builder.allLeagues}</span>
                {counts && <span className="td-league-option__count">{COPY.builder.matchCount(fixtures?.length ?? 0)}</span>}
              </button>
            )}
            {filteredLeagues.length === 0 && !showAllLeagues ? (
              <p className="text-body-secondary small mb-0 py-2">{COPY.builder.noLeaguesFound}</p>
            ) : (
              filteredLeagues.map((league) => (
                <button
                  key={league.id}
                  type="button"
                  className="td-league-option"
                  aria-pressed={league.id === value}
                  onClick={() => choose(league.id)}
                >
                  <span>{league.name}</span>
                  {counts && <span className="td-league-option__count">{COPY.builder.matchCount(counts.get(league.id) ?? 0)}</span>}
                </button>
              ))
            )}
          </div>
        </Modal.Body>
      </Modal>
    </>
  )
}

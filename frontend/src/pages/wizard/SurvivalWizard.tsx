import { useState } from 'react'
import { Link } from 'react-router'
import type { WizardFocus } from '../../api/types'
import { PageHeader } from '../../components/PageHeader'
import { COPY } from '../../config/copy'
import { WizardResult } from './WizardResult'

type Step = 'disclaimer' | 'picks' | 'games' | 'threshold' | 'when' | 'result'

const PICKS: WizardFocus[] = ['wins', 'goals', 'mix']

export default function SurvivalWizard() {
  const w = COPY.wizard
  const [step, setStep] = useState<Step>('disclaimer')
  const [picks, setPicks] = useState<WizardFocus>('mix')
  const [legs, setLegs] = useState(10)
  const [threshold, setThreshold] = useState(5)
  const [when, setWhen] = useState<'today' | 'weekend' | 'soonest'>('soonest')
  const [seed, setSeed] = useState(0)

  if (step === 'disclaimer') {
    return (
      <>
        <PageHeader eyebrow="Ticket wizard" title="Survival Mode">
          High-risk ticket for 5 to 15 games.
        </PageHeader>
        <section className="td-surface p-3 p-md-4" aria-labelledby="survival-disclaimer">
          <h1 id="survival-disclaimer" className="h3">How Survival Mode works</h1>
          <ul className="td-points">
            <li>This is a high-risk mode. Stake only what you can afford to lose.</li>
            <li>Choose 5 to 15 games and a provider cashout threshold.</li>
            <li>The threshold stops/settles the real bet only if the betting provider confirms it.</li>
            <li>Ticket Doctor does not hold stakes, calculate provider cashout values or execute bets.</li>
          </ul>
          <button type="button" className="btn btn-primary w-100" onClick={() => setStep('picks')}>
            I understand
          </button>
          <Link to="/wizard" className="btn btn-link w-100 mt-2">Back</Link>
        </section>
      </>
    )
  }

  if (step === 'picks') {
    return (
      <ChoiceCards
        title="What kind of picks?"
        back={() => setStep('disclaimer')}
        choices={PICKS.map((pick) => ({
          key: pick,
          title: w.focus.options[pick].label,
          body: w.focus.options[pick].body,
          selected: picks === pick,
          onClick: () => {
            setPicks(pick)
            setStep('games')
          },
        }))}
      />
    )
  }

  if (step === 'games') {
    return (
      <ChoicePage title="How many games?" back={() => setStep('picks')} next={() => setStep('threshold')}>
        <label className="form-label" htmlFor="survival-legs">Number of games</label>
        <select
          id="survival-legs"
          className="form-select"
          value={legs}
          onChange={(event) => {
            const next = Number(event.target.value)
            setLegs(next)
            setThreshold((current) => Math.min(current, next))
          }}
        >
          {Array.from({ length: 11 }, (_, index) => index + 5).map((value) => (
            <option key={value} value={value}>{value} games</option>
          ))}
        </select>
      </ChoicePage>
    )
  }

  if (step === 'threshold') {
    return (
      <ChoicePage title="When should Survival stop tracking?" back={() => setStep('games')} next={() => setStep('when')}>
        <label className="form-label" htmlFor="survival-threshold">Provider cashout threshold</label>
        <select
          id="survival-threshold"
          className="form-select"
          value={threshold}
          onChange={(event) => setThreshold(Number(event.target.value))}
        >
          {Array.from({ length: legs - 4 }, (_, index) => index + 5).map((value) => (
            <option key={value} value={value}>{value}{value === legs ? ' games — completion' : ' games'}</option>
          ))}
        </select>
        <p className="small text-body-secondary mt-2 mb-0">Defaults to 5 games. The threshold requires provider confirmation.</p>
      </ChoicePage>
    )
  }

  if (step === 'when') {
    return (
      <ChoiceCards
        title="When are the matches?"
        back={() => setStep('threshold')}
        choices={(['today', 'weekend', 'soonest'] as const).map((value) => ({
          key: value,
          title: value === 'soonest' ? w.when.soonestLabel : w.when.options[value].label,
          selected: when === value,
          onClick: () => {
            setWhen(value)
            setStep('result')
          },
        }))}
      />
    )
  }

  return (
    <WizardResult
      request={{ path: 'guided', risk: 'bold', focus: picks, legs, when, seed }}
      survival={{ threshold }}
      onRegenerate={() => setSeed((current) => current + 1)}
      onChangeAnswers={() => setStep('picks')}
    />
  )
}

function ChoiceCards({
  title,
  back,
  choices,
}: {
  title: string
  back: () => void
  choices: { key: string; title: string; body?: string; selected: boolean; onClick: () => void }[]
}) {
  return (
    <section className="td-surface p-3 p-md-4">
      <div className="d-flex justify-content-between mb-3">
        <button type="button" className="btn btn-sm btn-link px-0" onClick={back}>← Back</button>
      </div>
      <h1 className="h3 mb-3">{title}</h1>
      <div className="d-grid gap-2">
        {choices.map((choice) => (
          <button
            key={choice.key}
            type="button"
            className={`td-surface td-path-card text-start w-100 ${choice.selected ? 'border border-primary' : ''}`}
            onClick={choice.onClick}
          >
            <strong>{choice.title}</strong>
            {choice.body && <p className="small text-body-secondary mb-0">{choice.body}</p>}
          </button>
        ))}
      </div>
    </section>
  )
}

function ChoicePage({ title, back, next, children }: { title: string; back: () => void; next: () => void; children: React.ReactNode }) {
  return (
    <section className="td-surface p-3 p-md-4">
      <div className="d-flex justify-content-between mb-3">
        <button type="button" className="btn btn-sm btn-link px-0" onClick={back}>← Back</button>
      </div>
      <h1 className="h3 mb-3">{title}</h1>
      <div className="d-grid gap-2 mb-3">{children}</div>
      <button type="button" className="btn btn-primary w-100" onClick={next}>Continue</button>
    </section>
  )
}

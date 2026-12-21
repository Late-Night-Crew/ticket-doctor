import { Link } from 'react-router'
import { usePublicFeatures } from '../../api/hooks'
import { IconAlert, IconTicket, IconWand } from '../../components/Icons'
import { PageHeader } from '../../components/PageHeader'
import { COPY } from '../../config/copy'

/** Two paths into the wizard (FR-8.1). */
export default function WizardEntry() {
  const w = COPY.wizard
  const features = usePublicFeatures()
  return (
    <>
      <PageHeader eyebrow={w.eyebrow} title={w.entryTitle}>
        {w.entryLead}
      </PageHeader>
      <div className="row g-3">
        <div className="col-12 col-md-6">
          <Link to="beginner" className="td-surface td-path-card h-100">
            <IconTicket width={28} height={28} className="mb-2" style={{ color: 'var(--td-brand)' }} />
            <h2>{w.paths.beginner.title}</h2>
            <p className="mb-0 text-body-secondary small">{w.paths.beginner.body}</p>
          </Link>
        </div>
        <div className="col-12 col-md-6">
          <Link to="guided" className="td-surface td-path-card h-100">
            <IconWand width={28} height={28} className="mb-2" style={{ color: 'var(--td-brand)' }} />
            <h2>{w.paths.guided.title}</h2>
            <p className="mb-0 text-body-secondary small">{w.paths.guided.body}</p>
          </Link>
        </div>
        {features.data?.survival_mode && (
          <div className="col-12">
            <Link to="survival" className="td-surface td-path-card h-100 border border-danger">
              <div className="d-flex align-items-center gap-2 mb-2">
                <IconAlert width={28} height={28} style={{ color: 'var(--bs-danger)' }} />
                <span className="badge text-bg-danger">NEW</span>
              </div>
              <h2>Survival Mode</h2>
              <p className="mb-0 text-body-secondary small">
                High risk, high reward. Create a 10-game ticket and choose a provider cashout threshold.
              </p>
            </Link>
          </div>
        )}
      </div>
    </>
  )
}

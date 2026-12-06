import { useFeatureFlags, useSetFeatureFlag } from '../../api/admin'
import { PageSpinner } from '../../components/AppLayout'
import { PageHeader } from '../../components/PageHeader'

export default function FeatureFlags() {
  const flags = useFeatureFlags()
  const update = useSetFeatureFlag()

  if (flags.isPending) return <PageSpinner />
  if (flags.isError) {
    return (
      <div className="alert alert-danger" role="alert">
        Couldn't load feature flags: {flags.error.message}
      </div>
    )
  }

  return (
    <>
      <PageHeader eyebrow="Admin" title="Feature flags">
        Turn optional site features on or off without a code release. Changes take effect immediately.
      </PageHeader>

      {update.isError && (
        <div className="alert alert-danger" role="alert">
          Couldn't update the feature flag: {update.error.message}
        </div>
      )}
      {update.isSuccess && <p className="alert alert-success" role="status">Feature flag updated.</p>}

      <div className="d-grid gap-3">
        {flags.data.map((flag) => (
          <section className="td-surface p-3" key={flag.key} aria-labelledby={`feature-${flag.key}`}>
            <div className="d-flex justify-content-between align-items-start gap-3">
              <div>
                <h2 className="h6 mb-1" id={`feature-${flag.key}`}>
                  {flag.label}
                </h2>
                <p className="small text-body-secondary mb-2">{flag.description}</p>
                <code className="small">{flag.key}</code>
              </div>
              <div className="form-check form-switch">
                <input
                  className="form-check-input"
                  type="checkbox"
                  role="switch"
                  id={`toggle-${flag.key}`}
                  aria-label={`Enable ${flag.label}`}
                  checked={flag.enabled}
                  disabled={update.isPending}
                  onChange={(event) => update.mutate({ key: flag.key, enabled: event.target.checked })}
                />
              </div>
            </div>
            {flag.key === 'community_tickets' && (
              <p className="small mb-0 mt-2">
                Turning this off hides the community feed and prevents new opt-ins. Tickets already shared remain stored
                and reappear if the feature is turned back on; no names or account details are published.
              </p>
            )}
          </section>
        ))}
      </div>
    </>
  )
}

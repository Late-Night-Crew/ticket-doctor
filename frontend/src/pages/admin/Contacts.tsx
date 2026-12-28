import { useContactMessages } from '../../api/admin'

export default function Contacts() {
  const messages = useContactMessages()
  if (messages.isPending) return <p>Loading contact messages…</p>
  if (messages.isError) return <div className="alert alert-danger" role="alert">{messages.error.message}</div>

  return (
    <section>
      <h1 className="h3 mb-4">Contact messages</h1>
      {messages.data.length === 0 ? (
        <p className="text-body-secondary">No contact messages yet.</p>
      ) : (
        <div className="d-grid gap-3">
          {messages.data.map((message) => (
            <article key={message.id} className="td-surface p-3">
              <div className="d-flex justify-content-between gap-3">
                <h2 className="h5 mb-1">{message.name}</h2>
                <time className="small text-body-secondary text-nowrap" dateTime={message.created_at}>
                  {new Date(message.created_at).toLocaleString()}
                </time>
              </div>
              <p className="small text-body-secondary mb-2">{message.country}</p>
              {(message.email || message.phone) && (
                <p className="small mb-2">
                  {message.email && <><strong>Email:</strong> <a href={`mailto:${message.email}`}>{message.email}</a></>}
                  {message.email && message.phone && ' · '}
                  {message.phone && <><strong>Phone:</strong> <a href={`tel:${message.phone}`}>{message.phone}</a></>}
                </p>
              )}
              <p className="mb-0" style={{ whiteSpace: 'pre-wrap' }}>{message.message}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { post } from '../api/client'
import { IconCheck } from '../components/Icons'

declare global {
  interface Window {
    turnstile?: {
      render: (element: HTMLElement, options: { sitekey: string; callback: (token: string) => void; 'expired-callback'?: () => void }) => string
      remove?: (widget: string) => void
      reset?: (widget?: string) => void
    }
  }
}

export default function Contact() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState('')
  const turnstileElement = useRef<HTMLDivElement>(null)
  const turnstileWidget = useRef<string | undefined>(undefined)
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY

  useEffect(() => {
    if (!siteKey) return
    const renderWidget = () => {
      if (!turnstileElement.current || !window.turnstile || turnstileWidget.current) return
      turnstileWidget.current = window.turnstile.render(turnstileElement.current, {
        sitekey: siteKey,
        callback: setTurnstileToken,
        'expired-callback': () => setTurnstileToken(''),
      })
    }
    const existing = document.querySelector<HTMLScriptElement>('script[data-turnstile]')
    if (existing) {
      if (window.turnstile) renderWidget()
      else existing.addEventListener('load', renderWidget, { once: true })
      return
    }
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js'
    script.async = true
    script.defer = true
    script.dataset.turnstile = 'true'
    script.addEventListener('load', renderWidget, { once: true })
    document.head.appendChild(script)
  }, [siteKey])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const form = event.currentTarget
    const data = new FormData(form)
    const body = {
      name: String(data.get('name') || '').trim(),
      country: String(data.get('country') || '').trim(),
      email: String(data.get('email') || '').trim(),
      phone: String(data.get('phone') || '').trim(),
      message: String(data.get('message') || '').trim(),
      turnstile_token: turnstileToken,
      website: String(data.get('website') || ''),
    }
    if (!body.name || !body.country || !body.message) {
      setError('Name, country and message are required.')
      return
    }
    if (!body.email && !body.phone) {
      setError('Provide an email address or phone number.')
      return
    }
    if (!turnstileToken) {
      setError('Please complete the verification.')
      return
    }
    setPending(true)
    try {
      await post('/contact', body)
      setSent(true)
      form.reset()
      setTurnstileToken('')
      if (turnstileWidget.current) window.turnstile?.reset?.(turnstileWidget.current)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not send your message.')
    } finally {
      setPending(false)
    }
  }

  if (sent) {
    return (
      <section className="td-contact td-contact--success">
        <div className="td-contact-success td-surface text-center">
          <div className="td-contact-success__icon" aria-hidden="true">
            <IconCheck width={30} height={30} />
          </div>
          <p className="td-eyebrow mb-2">Submitted</p>
          <h1>Message sent</h1>
          <p className="text-body-secondary mb-4">
            Thank you. Our team will get back to you using the contact details you provided.
          </p>
          <div className="d-flex flex-column flex-sm-row justify-content-center gap-2">
            <a className="btn btn-primary" href="/ticket">Check a ticket</a>
            <button type="button" className="btn btn-outline-secondary" onClick={() => setSent(false)}>Send another message</button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="td-contact">
      <header className="td-contact__header">
        <p className="td-eyebrow mb-2">Support</p>
        <h1>Contact us</h1>
        <p>Questions, feedback or a problem with Ticket Doctor? Send us a message.</p>
      </header>
      <div className="td-contact__grid">
        <aside className="td-contact__aside">
          <h2>What can we help with?</h2>
          <p>Tell us what happened and include as much detail as you can. We’ll use the contact details you provide to reply.</p>
          <div className="td-contact__aside-note">
            Please provide at least an email address or phone number.
          </div>
        </aside>
        <form className="td-contact__form td-surface" onSubmit={submit}>
          {error && <div className="alert alert-danger" role="alert">{error}</div>}
          {!siteKey && (
            <div className="alert alert-warning" role="alert">Contact submissions are temporarily unavailable.</div>
          )}
          <div className="visually-hidden" aria-hidden="true">
            <label htmlFor="contact-website">Leave this field empty</label>
            <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" />
          </div>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label" htmlFor="contact-name">Name</label>
              <input id="contact-name" name="name" className="form-control" required />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="contact-country">Country</label>
              <input id="contact-country" name="country" className="form-control" required />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="contact-email">Email</label>
              <input id="contact-email" name="email" type="email" className="form-control" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="contact-phone">Phone number</label>
              <input id="contact-phone" name="phone" type="tel" className="form-control" />
            </div>
            <div className="col-12">
              <label className="form-label" htmlFor="contact-message">Message</label>
              <textarea id="contact-message" name="message" className="form-control" rows={6} required />
            </div>
          </div>
          {siteKey && <div ref={turnstileElement} className="td-contact__captcha" />}
          <div className="d-flex justify-content-end">
            <button type="submit" className="btn btn-primary" disabled={pending || !siteKey}>
              {pending ? 'Sending…' : 'Send message'}
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}

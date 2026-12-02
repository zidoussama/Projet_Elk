import { BarChart3, Folder, LayoutDashboard, Search } from 'lucide-react'
import './404Page.css'

function NotFoundPage() {
  return (
    <main className="not-found-page">
      <a className="not-found-brand" href="#dashboard" aria-label="LogSight dashboard">
        <span className="not-found-brand-mark">
          <BarChart3 size={18} strokeWidth={2.6} />
        </span>
        <span>LogSight</span>
      </a>

      <section className="not-found-content" aria-labelledby="not-found-title">
        <div className="not-found-illustration" aria-hidden="true">
          <span className="not-found-code">404</span>
          <div className="not-found-event-card">
            <span className="not-found-event-label">LOG.EVENT</span>
            <span className="not-found-event-status">status: NOT_FOUND</span>
            <i />
          </div>
          <span className="not-found-index-label">INDEX LOOKUP FAILED</span>
        </div>

        <h1 id="not-found-title">This page is outside the index</h1>
        <p>
          We couldn’t find the page you requested. It may have moved or the
          address may be incorrect.
        </p>

        <div className="not-found-actions">
          <a className="not-found-primary-action" href="#dashboard">
            <LayoutDashboard size={15} />
            Return to dashboard
          </a>
          <a className="not-found-secondary-action" href="#files">
            <Search size={15} />
            Browse files
            <Folder className="not-found-files-icon" size={14} />
          </a>
        </div>

        <span className="not-found-reference">
          Error reference: LS-404 · No application data was affected
        </span>
      </section>
    </main>
  )
}

export default NotFoundPage
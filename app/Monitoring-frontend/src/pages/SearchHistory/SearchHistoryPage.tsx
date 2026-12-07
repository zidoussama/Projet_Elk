import { ArrowLeft, Clock3 } from 'lucide-react'
import AppBar from '../components/appbar'
import Footer from '../components/footer'
import './SearchHistoryPage.css'

function SearchHistoryPage() {
  return (
    <div className="search-history-page">
      <AppBar activeItem="History" />
      <main className="search-history-main">
        <section className="search-history-placeholder">
          <span className="search-history-icon"><Clock3 size={22} /></span>
          <h1>Search history</h1>
          <p>
            Full search history is not available yet. Your five most recent
            searches are still available on the Search Logs page.
          </p>
          <a href="#search">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to search logs
          </a>
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default SearchHistoryPage

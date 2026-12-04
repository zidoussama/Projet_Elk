import { useEffect, useState } from 'react'
import Dashboard from './pages/dashboard/dashboard'
import NotFoundPage from './pages/404Page'
import FileUploadPage from './pages/fileupload/fileuploadpage'
import FilesPage from './pages/files/filespage'
import SearchLog from './pages/SearchLogs/SearchLog'
import './App.css'
import KibanaDashboard from './pages/Kibana/KibanaDashboard'

function getCurrentRoute(): string {
  const knownPaths = ['/', '/index.html']
  if (!knownPaths.includes(window.location.pathname)) return 'not-found'

  const hash = window.location.hash
  if (hash === '' || hash === '#' || hash === '#dashboard') return '#dashboard'
  if (hash === '#upload' || hash === '#files' || hash === '#search' || hash === '#kibana') return hash
  return 'not-found'
}

function App() {
  const [activePage, setActivePage] = useState(getCurrentRoute)

  useEffect(() => {
    const handleLocationChange = () => setActivePage(getCurrentRoute())
    window.addEventListener('hashchange', handleLocationChange)
    window.addEventListener('popstate', handleLocationChange)
    return () => {
      window.removeEventListener('hashchange', handleLocationChange)
      window.removeEventListener('popstate', handleLocationChange)
    }
  }, [])

  if (activePage === '#upload') return <FileUploadPage />
  if (activePage === '#files') return <FilesPage />
  if (activePage === '#search') return <SearchLog />
  if (activePage === '#dashboard') return <Dashboard />
  if (activePage === '#kibana') return <KibanaDashboard />
  return <NotFoundPage />
}

export default App

import { useEffect, useState } from 'react'
import Dashboard from './pages/dashboard/dashboard'
import NotFoundPage from './pages/404Page'
import FileUploadPage from './pages/fileupload/fileuploadpage'
import FilesPage from './pages/files/filespage'
import SearchLog from './pages/SearchLogs/SearchLog'
import SearchHistoryPage from './pages/SearchHistory/SearchHistoryPage'
import './App.css'
import KibanaDashboard from './pages/Kibana/KibanaDashboard'

import Cookies from 'js-cookie';
import LoginPage from './pages/auth/LoginPage'
import AccountSettingsPage from './pages/Settings/PersonalInfo/PIpage'
import PasswordSecurityPage from './pages/Settings/Password-security/PasPage'
import SessionPage from './pages/Settings/sessions/SessionPage'
import NotificationSettingsPage from './pages/Settings/Notifications/NotificationSettingsPage'

function getCurrentRoute(): string {
  const isAuthenticated = Cookies.get('sessionActive') === 'true'
  
  const knownPaths = ['/', '/index.html']
  if (!knownPaths.includes(window.location.pathname)) return 'not-found'

  const hash = window.location.hash
  if (!isAuthenticated) {
    return '#login';
  }
  if (hash === '' || hash === '#' || hash === '#dashboard') return '#dashboard'
  if (hash === '#settings' || hash === '#password-security' || hash === '#sessions' || hash === '#notification-settings') return hash
  if (hash === '#upload' || hash === '#files' || hash === '#search' || hash === '#history' || hash === '#kibana') return hash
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
  if (activePage === '#login') return <LoginPage />
  if (activePage === '#upload') return <FileUploadPage />
  if (activePage === '#files') return <FilesPage />
  if (activePage === '#search') return <SearchLog />
  if (activePage === '#history') return <SearchHistoryPage />
  if (activePage === '#dashboard') return <Dashboard />
  if (activePage === '#kibana') return <KibanaDashboard />
  if (activePage === '#settings') return <AccountSettingsPage />
  if (activePage === '#password-security') return <PasswordSecurityPage />
  if (activePage === '#sessions') return <SessionPage />
  if (activePage === '#notification-settings') return <NotificationSettingsPage />
  return <NotFoundPage />
}

export default App

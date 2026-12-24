import { useEffect, useState } from 'react'
import axios from 'axios'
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
import TemporaryPasswordChangePage from './pages/auth/TemporaryPasswordChangePage'
import AccountProvisioningPage from './pages/admin/AccountProvisioningPage'
import MetricsPage from './pages/metreics/MetricsPage'
import api from './api/axios'

function getCurrentRoute(): string {
  const isAuthenticated = Cookies.get('sessionActive') === 'true'
  
  const knownPaths = ['/', '/index.html']
  if (!knownPaths.includes(window.location.pathname)) return 'not-found'

  const hash = window.location.hash
  if (!isAuthenticated) {
    return '#login';
  }
  if (hash === '#change-password') return hash
  if (hash === '' || hash === '#' || hash === '#dashboard') return '#dashboard'
  if (hash === '#admin-users') return hash
  if (hash === '#settings' || hash === '#password-security' || hash === '#sessions' || hash === '#notification-settings') return hash
  if (hash === '#upload' || hash === '#files' || hash === '#search' || hash === '#history' || hash === '#metrics' || hash === '#kibana' ) return hash
  return 'not-found'
  
}

function App() {
  const [activePage, setActivePage] = useState(() =>
    Cookies.get('sessionActive') === 'true' ? 'auth-checking' : getCurrentRoute(),
  )

  useEffect(() => {
    let activeRequest = 0

    async function resolveCurrentRoute() {
      const requestId = ++activeRequest
      const route = getCurrentRoute()
      if (route === 'not-found' || Cookies.get('sessionActive') !== 'true') {
        setActivePage(route)
        return
      }

      setActivePage('auth-checking')
      try {
        const { data } = await api.get<{ user?: { mustChangePassword?: boolean } } | null>('/auth/get-session')
        if (requestId !== activeRequest) return
        if (!data?.user) {
          Cookies.remove('sessionActive')
          setActivePage('#login')
          return
        }

        if (data.user.mustChangePassword) {
          if (window.location.hash !== '#change-password') {
            window.location.hash = '#change-password'
          }
          setActivePage('#change-password')
          return
        }

        if (window.location.hash === '#change-password') {
          window.location.hash = '#dashboard'
          setActivePage('#dashboard')
          return
        }

        setActivePage(route)
      } catch (error) {
        if (requestId !== activeRequest) return
        if (axios.isAxiosError(error) && error.response?.status === 401) {
          Cookies.remove('sessionActive')
          setActivePage('#login')
          return
        }
        setActivePage('session-error')
      }
    }

    function handleLocationChange() {
      void resolveCurrentRoute()
    }

    void resolveCurrentRoute()
    window.addEventListener('hashchange', handleLocationChange)
    window.addEventListener('popstate', handleLocationChange)
    return () => {
      activeRequest += 1
      window.removeEventListener('hashchange', handleLocationChange)
      window.removeEventListener('popstate', handleLocationChange)
    }
  }, [])
  if (activePage === 'auth-checking') {
    return <main className="session-checking" role="status">Verifying your session…</main>
  }
  if (activePage === 'session-error') {
    return (
      <main className="session-checking">
        <p role="alert">Unable to verify your session. Check your connection and try again.</p>
        <button type="button" onClick={() => window.location.reload()}>Retry</button>
      </main>
    )
  }
  if (activePage === '#login') return <LoginPage />
  if (activePage === '#change-password') return <TemporaryPasswordChangePage />
  if (activePage === '#admin-users') return <AccountProvisioningPage />
  if (activePage === '#upload') return <FileUploadPage />
  if (activePage === '#files') return <FilesPage />
  if (activePage === '#search') return <SearchLog />
  if (activePage === '#history') return <SearchHistoryPage />
  if (activePage === '#dashboard') return <Dashboard />
  if (activePage === '#kibana') return <KibanaDashboard />
  if (activePage === '#metrics') return <MetricsPage />
  if (activePage === '#settings') return <AccountSettingsPage />
  if (activePage === '#password-security') return <PasswordSecurityPage />
  if (activePage === '#sessions') return <SessionPage />
  if (activePage === '#notification-settings') return <NotificationSettingsPage />
  return <NotFoundPage />
}

export default App

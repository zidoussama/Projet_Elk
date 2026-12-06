import { useId, useState } from 'react'
import { Bell, ChevronRight, History, ShieldCheck, UserRound } from 'lucide-react'
import './SidBare.css'

const sections = [
  {
    id: 'personal-information',
    label: 'Personal information',
    description: 'Name, email and role',
    icon: UserRound,
  },
  {
    id: 'password-security',
    label: 'Password & security',
    description: 'Password and two-factor auth',
    icon: ShieldCheck,
  },
  {
    id: 'notifications',
    label: 'Notifications',
    description: 'Alerts and email preferences',
    icon: Bell,
  },
  {
    id: 'active-sessions',
    label: 'Active sessions',
    description: 'Devices signed into your account',
    icon: History,
  },
] as const

export type SettingsSection = (typeof sections)[number]['id']

type SettingsSidebarProps = {
  userName?: string
  userRole?: string
  userImage?: string | null
  activeSection?: SettingsSection
  disabledSections?: readonly SettingsSection[]
  onSectionChange?: (section: SettingsSection) => void
}

export default function SettingsSidebar({
  userName = 'Alex Morgan',
  userRole = 'DevOps Engineer',
  userImage,
  activeSection,
  disabledSections,
  onSectionChange,
}: SettingsSidebarProps) {
  const [selectedSection, setSelectedSection] = useState<SettingsSection>('personal-information')
  const currentSection = activeSection ?? selectedSection
  const sidebarId = useId()
  const initials = userName.trim().split(/\s+/).slice(0, 2)
    .map((word) => Array.from(word)[0]).join('').toUpperCase()

  function selectSection(section: SettingsSection) {
    if (activeSection === undefined) {
      setSelectedSection(section)
    }
    onSectionChange?.(section)
  }

  return (
    <aside className="settings-sidebar">
      <div className="settings-sidebar-profile">
        <span className="settings-sidebar-avatar" aria-hidden="true">
          {userImage ? <img src={userImage} alt="" /> : initials}
        </span>
        <div className="settings-sidebar-copy">
          <p className="settings-sidebar-name">{userName}</p>
          {userRole && <p className="settings-sidebar-role">{userRole}</p>}
        </div>
      </div>

      <nav aria-label="Settings">
        <ul className="settings-sidebar-list">
          {sections.map(({ id, label, description, icon: Icon }) => {
            const labelId = `${sidebarId}-${id}-label`
            const descriptionId = `${sidebarId}-${id}-description`

            return (
              <li key={id}>
                <button
                  type="button"
                  className="settings-sidebar-button"
                  disabled={disabledSections?.includes(id)}
                  aria-current={id === currentSection ? 'true' : undefined}
                  aria-labelledby={labelId}
                  aria-describedby={descriptionId}
                  onClick={() => selectSection(id)}
                >
                  <Icon className="settings-sidebar-icon" size={21} strokeWidth={1.9} aria-hidden="true" />
                  <span className="settings-sidebar-copy">
                    <span className="settings-sidebar-label" id={labelId}>{label}</span>
                    <span className="settings-sidebar-description" id={descriptionId}>{description}</span>
                  </span>
                  <ChevronRight className="settings-sidebar-icon" size={16} strokeWidth={1.8} aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </aside>
  )
}

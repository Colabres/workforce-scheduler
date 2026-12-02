
import { useState } from 'react'
import { Navigate, Outlet, Link } from 'react-router-dom'
import { CalendarDays, LogOut, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { LanguageSelector } from '@/components/LanguageSelector'

export default function DashboardLayout() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const [logoutError, setLogoutError] = useState(false)

  if (!user) {
    return <Navigate to="/login" replace />
  }

  async function handleLogout() {
    try {
      setLogoutError(false)
      await logout()
    } catch {
      setLogoutError(true)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="flex h-16 items-center justify-between border-b bg-card px-6">
        <Link to="/schedule" className="flex items-center gap-3">
          <CalendarDays className="size-6 text-primary" />
          <span className="font-semibold">
            {t('app.name')}
          </span>
        </Link>

        <div className="flex items-center gap-4">
          <LanguageSelector />

          <div className="flex items-center gap-2 text-sm">
            <UserRound className="size-4" />
            {user.username}
          </div>

          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="size-4" />
            {t('common.logout')}
          </Button>
        </div>
      </header>

      {logoutError && (
        <p role="alert" className="p-3 text-center text-sm text-destructive">
          {t('auth.connectionError')}
        </p>
      )}

      <main className="p-6">
        <Outlet />
      </main>
    </div>
  )
}

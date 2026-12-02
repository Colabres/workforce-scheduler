
import { Outlet } from 'react-router-dom'
import { CalendarDays } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { LanguageSelector } from '@/components/LanguageSelector'

export default function PublicLayout() {
  const { t } = useTranslation()

  return (
    <div className="flex min-h-screen flex-col 	bg-background">
      <header className="flex h-16 items-center justify-between border-b bg-card px-8">
        <div className="flex items-center gap-3">
          <CalendarDays className="size-6 text-primary" />
          <span className="font-semibold">
            {t('app.name')}
          </span>
        </div>

        <LanguageSelector />
      </header>

      <main className="flex flex-1 items-center justify-center p-6">
        <Outlet />
      </main>
    </div>
  )
}

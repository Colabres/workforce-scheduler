import {
  createBrowserRouter,
  RouterProvider,
  Navigate,
  Outlet,
} from 'react-router-dom'

import { useTranslation } from 'react-i18next'
import { LoaderCircle } from 'lucide-react'

import '@/lib/i18n'

import { AuthProvider, useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'

import PublicLayout from '@/layouts/PublicLayout'
import DashboardLayout from '@/layouts/DashboardLayout'

import LoginPage from '@/pages/LoginPage'
import WeeklySchedulePage from '@/pages/WeeklySchedulePage'
import DailySchedulePage from '@/pages/DailySchedulePage'

function SessionGuard() {
  const { loading, error, refreshSession } = useAuth()
  const { t } = useTranslation()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-3">
        <LoaderCircle className="size-5 animate-spin" />
        {t('common.loading')}
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <p>{t('auth.connectionError')}</p>

        <Button onClick={() => void refreshSession()}>
          {t('common.retry')}
        </Button>
      </div>
    )
  }

  return <Outlet />
}

function RootLayout() {
  return (
    <AuthProvider>
      <SessionGuard />
    </AuthProvider>
  )
}

const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          {
            path: '/login',
            element: <LoginPage />,
          },
        ],
      },
      {
        element: <DashboardLayout />,
        children: [
          {
            path: '/schedule',
            element: <WeeklySchedulePage />,
          },
          {
            path: '/schedule/:day',
            element: <DailySchedulePage />,
          },
        ],
      },
      {
        path: '*',
        element: <Navigate to="/schedule" replace />,
      },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}

import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CalendarDays, LoaderCircle } from 'lucide-react'

import { useAuth } from '@/context/AuthContext'
import { ApiError } from '@/lib/api'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export default function LoginPage() {
  const { t } = useTranslation()
  const { user, login } = useAuth()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (user) {
    return <Navigate to="/schedule" replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      await login({ username, password })
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 401
          ? 'auth.invalidCredentials'
          : 'auth.connectionError',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card className="w-full max-w-md shadow-sm">
      <CardHeader className="space-y-3">
        <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10">
          <CalendarDays className="size-6 text-primary" />
        </div>

        <CardTitle className="text-2xl">
          {t('auth.title')}
        </CardTitle>

        <CardDescription>
          {t('auth.description')}
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="username">
              {t('auth.username')}
            </Label>

            <Input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">
              {t('auth.password')}
            </Label>

            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              disabled={submitting}
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {t(error)}
            </p>
          )}

          <Button
            type="submit"
            className="w-full"
            disabled={submitting}
          >
            {submitting && (
              <LoaderCircle className="size-4 animate-spin" />
            )}

            {t(submitting ? 'auth.loggingIn' : 'auth.login')}
          </Button>
        </form>

        <div className="mt-6 space-y-1 rounded-lg border bg-background p-4 text-sm">
          <p className="font-medium">
            {t('auth.demoCredentials')}
          </p>

          <p className="text-muted-foreground">
            {t('auth.username')}: manager
          </p>

          <p className="text-muted-foreground">
            {t('auth.password')}: demo123
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

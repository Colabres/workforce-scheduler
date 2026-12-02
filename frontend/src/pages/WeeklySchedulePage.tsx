
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  UsersRound,
  AlertCircle,
  CheckCircle2,
  Clock,
} from 'lucide-react'

import { api } from '@/lib/api'
import type {
  DaySummary,
  WeekSummary,
} from '@/types/schedule'

import { Button } from '@/components/ui/button'

function parseDate(value: string) {
  return new Date(`${value}T00:00:00`)
}

function DayCard({ day }: { day: DaySummary }) {
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()

  const locale = i18n.language === 'fi'
    ? 'fi-FI'
    : 'en-GB'

  const date = parseDate(day.date)



  const hasOrders = day.total_orders > 0
  const needsAttention = day.unassigned_orders > 0

  const capacity = day.available_hours > 0
    ? day.requested_hours / day.available_hours * 100
    : day.requested_hours > 0 ? 100 : 0

  return (
    <button
        type="button"
        onClick={() => navigate(`/schedule/${day.date}`)}
        className="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card text-left shadow-sm transition hover:border-primary hover:shadow-md"
    >
    <div className="w-full bg-secondary px-4 py-3 text-secondary-foreground">
        <div className="flex items-center justify-between gap-1">
          <span className="font-semibold capitalize">
            {date.toLocaleDateString(locale, {
              weekday: 'long',
            })}
          </span>

        </div>

        <div className="mt-1 text-sm opacity-80">
          {date.toLocaleDateString(locale, {
            day: 'numeric',
            month: 'numeric',
          })}
        </div>
      </div>

      <div className="w-full flex-1 space-y-4 p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            {t('schedule.orders')}
          </span>

          <span className="text-3xl font-semibold">
            {day.total_orders}
          </span>
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between gap-2 text-success">
            <span>{t('schedule.assigned')}</span>
            <span className="font-semibold">
              {day.assigned_orders}
            </span>
          </div>

          <div className={`flex items-center justify-between gap-2 ${
                  needsAttention ? 'text-destructive' : 'text-success'
                }`}>
            <span>{t('schedule.unassigned')}</span>
            <span className="font-semibold">
              {day.unassigned_orders}
            </span>
          </div>
        </div>

        <div className="space-y-3 border-t pt-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <UsersRound className="size-4 shrink-0" />
              {t('schedule.workers')}
            </div>

            <span className="font-semibold">
              {day.available_workers}
            </span>
          </div>

          <div
            className="space-y-2"
            title={t('schedule.capacity')}
          >
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="size-3.5" />

              {day.requested_hours} / {day.available_hours} h
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-secondary">
              <div
                className={`h-full rounded-full ${
                  capacity > 100
                    ? 'bg-destructive'
                    : 'bg-primary'
                }`}
                style={{
                  width: `${Math.min(capacity, 100)}%`,
                }}
              />
            </div>
          </div>
        </div>

        <div
          className={`flex min-h-9 items-center justify-center gap-2 rounded-md p-2 text-xs font-medium ${
            needsAttention
              ? 'bg-destructive/10 text-destructive'
              : hasOrders
                ? 'bg-success/10 text-success'
                : 'bg-muted text-muted-foreground'
          }`}
        >
          {needsAttention ? (
            <>
              <AlertCircle className="size-4 shrink-0" />
              {t('schedule.needsAttention')}
            </>
          ) : hasOrders ? (
            <>
              <CheckCircle2 className="size-4 shrink-0" />
              {t('schedule.fullyAssigned')}
            </>
          ) : (
            t('schedule.noOrders')
          )}
        </div>
      </div>
    </button>
  )
}

export default function WeeklySchedulePage() {
  const { t, i18n } = useTranslation()

  const [week, setWeek] = useState<WeekSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  async function loadWeek() {
    setLoading(true)
    setError(false)

    try {
      const data = await api<WeekSummary>('/schedule/week')
      setWeek(data)
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadWeek()
  }, [])

  const locale = i18n.language === 'fi'
    ? 'fi-FI'
    : 'en-GB'

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <CalendarDays className="size-7 text-primary" />

            <h1 className="text-2xl font-semibold">
              {t('navigation.weeklyOverview')}
            </h1>
          </div>

          {week && (
            <p className="mt-2 text-sm text-muted-foreground">
              {parseDate(week.week_start).toLocaleDateString(locale)}
              {' – '}
              {parseDate(week.week_end).toLocaleDateString(locale)}
            </p>
          )}
        </div>

        <div
          className="flex items-center gap-2"
          title={t('schedule.demoWeekOnly')}
        >
          <Button variant="outline" size="icon" disabled>
            <ChevronLeft className="size-4" />
          </Button>

          <span className="px-2 text-sm font-medium">
            {t('schedule.demoWeek')}
          </span>

          <Button variant="outline" size="icon" disabled>
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center gap-3 py-20">
          <LoaderCircle className="size-5 animate-spin" />
          {t('common.loading')}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-4 py-20">
          <p className="text-destructive">
            {t('schedule.loadError')}
          </p>

          <Button onClick={() => void loadWeek()}>
            {t('common.retry')}
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto pb-4">
          <div className="grid min-w-[1120px] grid-cols-7 gap-3">
            {week?.days.map((day) => (
              <DayCard key={day.date} day={day} />
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

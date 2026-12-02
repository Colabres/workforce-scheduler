
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import ScheduleTimetable from '@/components/ScheduleTimetable'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'
import DemoControlPanel, { type DemoEventType } from '@/components/DemoControlPanel'

import {
  ArrowLeft,
  CalendarDays,
  LoaderCircle,
} from 'lucide-react'

import { api } from '@/lib/api'
import { cities } from '@/lib/areas'
import type { DailySchedule } from '@/types/schedule'
import { Button } from '@/components/ui/button'

function StatCard({
  label,
  value,
  color = 'text-foreground',
}: {
  label: string
  value: number
  color?: string
}) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <p className="text-sm text-muted-foreground">
        {label}
      </p>

      <p className={`mt-2 text-3xl font-semibold ${color}`}>
        {value}
      </p>
    </div>
  )
}

export default function DailySchedulePage() {
  const { day } = useParams()
  const { t, i18n } = useTranslation()

  const [schedule, setSchedule] =
    useState<DailySchedule | null>(null)

  const [originalSchedule, setOriginalSchedule] =
    useState<DailySchedule | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [saving, setSaving] = useState(false)
  const [demoBusy, setDemoBusy] = useState(false)
  const [demoError, setDemoError] = useState<string | null>(null)
  const [demoRevision, setDemoRevision] = useState(0)
  const [saveError, setSaveError] = useState(false)

  const [selectedCity, setSelectedCity] = useState('Espoo')
  const [selectedArea, setSelectedArea] = useState('02100')

  useEffect(() => {
    let cancelled = false

    async function loadDay() {
      setLoading(true)
      setError(false)
      setDemoError(null)
      setSaveError(false)

      try {
        const data = await api<DailySchedule>(
          `/schedule/day/${day}`,
        )

        if (cancelled) return

        setOriginalSchedule(data)
        setSchedule(data)

        const firstArea =
          data.orders[0]?.postal_code ?? '02100'

        const city = cities.find((item) =>
          item.postalCodes.includes(firstArea),
        )

        setSelectedCity(city?.name ?? 'Espoo')
        setSelectedArea(firstArea)
      } catch {
        if (!cancelled) setError(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void loadDay()

    return () => {
      cancelled = true
    }
  }, [day])

  const hasChanges = schedule !== null &&
    originalSchedule !== null &&
    (schedule.pending_event?.id !== originalSchedule.pending_event?.id ||
    schedule.orders.some(
      (order) =>
        order.employee_id !== originalSchedule.orders.find(
          (original) => original.id === order.id,
        )?.employee_id,
    ))

  const blocker = useUnsavedChanges(hasChanges || saving || demoBusy)

  if (loading) {
    return (
      <div className="flex justify-center gap-3 py-20">
        <LoaderCircle className="size-5 animate-spin" />
        {t('common.loading')}
      </div>
    )
  }

  if (error || !schedule) {
    return (
      <div className="space-y-4 py-10">
        <p className="text-destructive">
          {t('daily.loadError')}
        </p>

        <Link to="/schedule">
          {t('daily.back')}
        </Link>
      </div>
    )
  }

  const locale =
    i18n.language === 'fi' ? 'fi-FI' : 'en-GB'

  const formattedDate = new Date(
    `${schedule.date}T00:00:00`,
  ).toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  const assigned = schedule.orders.filter(
    (order) => order.employee_id !== null,
  ).length

  const unassigned = schedule.orders.length - assigned

  const sickEmployeeId = schedule.pending_event?.type === 'sick_leave'
    ? schedule.pending_event.employee_id : null

  const availableWorkers = schedule.workers.filter(
    (worker) => !worker.is_absent && worker.id !== sickEmployeeId,
  )

  const city = cities.find(
    (item) => item.name === selectedCity,
  )



  function assignOrder(
    orderId: number,
    employeeId: number | null,
  ) {
    if (saving || demoBusy) return

    setSaveError(false)

    setSchedule((current) => {
      if (!current) return current
      if (employeeId !== null && current.pending_event && ['cancellation', 'rescheduling'].includes(current.pending_event.type) && current.pending_event.order_id === orderId) return current
      if (employeeId !== null && (current.workers.some(w => w.id === employeeId && w.is_absent) || (current.pending_event?.type === 'sick_leave' && current.pending_event.employee_id === employeeId))) return current

      return {
        ...current,
        orders: current.orders.map((order) =>
          order.id === orderId
            ? { ...order, employee_id: employeeId }
            : order,
        ),
      }
    })
  }

  function resolveDayOff(action: 'approve' | 'decline') {
    if (saving || demoBusy) return
    setSaveError(false)
    setSchedule((current) => {
      const event = current?.pending_event
      if (!current || !event || !['day_off', 'sick_leave'].includes(event.type)) return current
      if (event.type === 'sick_leave' && action !== 'approve') return current
      if (action === 'approve' && current.orders.some(
        (order) => order.employee_id === event.employee_id,
      )) return current

      return {
        ...current,
        pending_event: null,
        workers: current.workers.map((worker) =>
          action === 'approve' && worker.id === event.employee_id
            ? { ...worker, is_absent: true }
            : worker,
        ),
      }
    })
  }

  function confirmCancellation() {
    if (saving || demoBusy) return
    setSaveError(false)
    setSchedule(current => {
      const event = current?.pending_event
      if (!current || event?.type !== 'cancellation') return current
      return { ...current, pending_event: null,
        orders: current.orders.filter(order => order.id !== event.order_id) }
    })
  }

  function confirmRescheduling() {
    if (saving || demoBusy) return
    setSaveError(false)
    setSchedule(current => {
      const event = current?.pending_event
      if (!current || event?.type !== 'rescheduling') return current
      const oldOrder = current.orders.find(o => o.id === event.order_id)
      const newOrder = current.orders.find(o => o.id === event.replacement_order_id)
      if (!oldOrder || oldOrder.employee_id !== null || !newOrder || newOrder.employee_id === null) return current
      return { ...current, pending_event: null,
        orders: current.orders.filter(o => o.id !== event.order_id) }
    })
  }

  function discardChanges() {
    if (saving || demoBusy) return

    setSchedule(originalSchedule)
    setSaveError(false)
  }

  async function saveSchedule() {
    if (!schedule || !originalSchedule || saving || demoBusy) return

    const changes = schedule.orders
      .filter(
        (order) =>
          order.employee_id !== originalSchedule.orders.find(
            (original) => original.id === order.id,
          )?.employee_id,
      )
      .map((order) => ({
        order_id: order.id,
        employee_id: order.employee_id,
      }))

    const event = originalSchedule.pending_event
    if (event && ['cancellation', 'rescheduling'].includes(event.type) && !schedule.pending_event && event.order_id !== null) {
      changes.push({ order_id: event.order_id, employee_id: null })
    }
    const eventResolution = event && ['day_off', 'sick_leave', 'cancellation', 'rescheduling'].includes(event.type) && !schedule.pending_event
      ? {
          event_id: event.id,
          action: ['cancellation', 'rescheduling'].includes(event.type) || schedule.workers.find((worker) => worker.id === event.employee_id)?.is_absent
            ? 'approve' : 'decline',
        }
      : null

    if (changes.length === 0 && !eventResolution) return

    setSaving(true)
    setSaveError(false)

    try {
      const updatedSchedule = await api<DailySchedule>(
        `/schedule/day/${schedule.date}`,
        {
          method: 'PUT',
          body: JSON.stringify({ changes, event_resolution: eventResolution }),
        },
      )

      setOriginalSchedule(updatedSchedule)
      setSchedule(updatedSchedule)
    } catch (error) {
      console.error('Schedule saving failed:', error)
      setSaveError(true)
    } finally {
      setSaving(false)
    }
  }

  async function runDemoAction(action: DemoEventType | 'reset') {
    if (!schedule || saving || demoBusy) return
    if (action !== 'reset' && (hasChanges || originalSchedule?.pending_event)) return

    setDemoBusy(true)
    setDemoError(null)

    try {
      await api(`/events/${action}`, {
        method: 'POST',
        ...(action !== 'reset' ? {
          body: JSON.stringify({
            date: schedule.date,
            postal_code: selectedArea,
          }),
        } : {}),
      })

      const updatedSchedule = await api<DailySchedule>(
        `/schedule/day/${schedule.date}`,
      )
      setOriginalSchedule(updatedSchedule)
      setSchedule(updatedSchedule)
      setSaveError(false)
      setDemoRevision((value) => value + 1)
    } catch (error) {
      console.error('Demo operation failed:', error)
      setDemoError(i18n.language.startsWith('fi')
        ? 'Toiminto epäonnistui. Päivitä sivu tarvittaessa.'
        : 'Operation failed. Refresh the page if necessary.')
    } finally {
      setDemoBusy(false)
    }
  }

  function selectCity(name: string) {
    const nextCity = cities.find(
      (item) => item.name === name,
    )

    if (!nextCity) return

    const activeArea = nextCity.postalCodes.find(
      (postalCode) =>
        schedule?.orders.some(
          (order) => order.postal_code === postalCode,
        ),
    )

    setSelectedCity(name)
    setSelectedArea(
      activeArea ?? nextCity.postalCodes[0],
    )
  }

  return (
    <section className="space-y-5">
      {blocker.state === 'blocked' && (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    onKeyDown={(event) => {
      if (event.key === 'Escape') blocker.reset()
    }}
  >
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="unsaved-title"
      aria-describedby="unsaved-description"
      className="w-full max-w-md space-y-4 rounded-xl border bg-card p-6 shadow-xl"
    >
      <h2
        id="unsaved-title"
        className="text-lg font-semibold"
      >
        {t('daily.unsavedTitle')}
      </h2>

      <p
        id="unsaved-description"
        className="text-sm text-muted-foreground"
      >
        {saving || demoBusy
          ? t('daily.saveInProgress')
          : t('daily.unsavedWarning')}
      </p>

      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          disabled={saving || demoBusy}
          onClick={() => blocker.proceed()}
        >
          {t('daily.discardAndLeave')}
        </Button>

        <Button
          autoFocus
          onClick={() => blocker.reset()}
        >
          {t('daily.continueEditing')}
        </Button>
      </div>
    </div>
  </div>
)}
      <Link
        to="/schedule"
        className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
      >
        <ArrowLeft className="size-4" />
        {t('daily.back')}
      </Link>

      <div className="flex items-center gap-3">
        <CalendarDays className="size-7 text-primary" />

        <h1 className="text-2xl font-semibold capitalize">
          {formattedDate}
        </h1>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={t('schedule.orders')}
          value={schedule.orders.length}
        />

        <StatCard
          label={t('schedule.assigned')}
          value={assigned}
          color="text-success"
        />

      <StatCard
        label={t('schedule.unassigned')}
        value={unassigned}
        color={unassigned > 0 ? 'text-destructive' : 'text-success'}
      />

        <StatCard
          label={t('schedule.workers')}
          value={availableWorkers.length}
          color="text-primary"
        />
      </div>
      <div className="grid items-end gap-4 xl:grid-cols-[2fr_3fr]">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap gap-2">
            {cities.map((item) => (
              <Button
                key={item.name}
                variant={
                  selectedCity === item.name
                    ? 'default'
                    : 'outline'
                }
                onClick={() => selectCity(item.name)}
                disabled={saving || demoBusy}
              >
                {item.name}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {city?.postalCodes.map((postalCode) => {
              const orders = schedule.orders.filter(
                (order) => order.postal_code === postalCode,
              )

              const pending = orders.filter(
                (order) => order.employee_id === null,
              ).length

              const selected = selectedArea === postalCode

              return (
                <button
                  key={postalCode}
                  type="button"
                  disabled={saving || demoBusy}
                  onClick={() => setSelectedArea(postalCode)}
                  className={`min-w-28 rounded-lg border px-3 py-2 text-left transition ${
                    selected
                      ? 'border-primary bg-secondary ring-1 ring-primary'
                      : orders.length === 0
                        ? 'bg-muted'
                        : 'bg-card hover:border-primary'
                  }`}
                >
                  <p className="text-sm font-semibold">
                    {postalCode}
                  </p>

                  <p className={`mt-1 text-xs ${
                    pending > 0
                      ? 'text-destructive'
                      : orders.length > 0
                        ? 'text-success'
                        : 'text-muted-foreground'
                  }`}>
                    {orders.length === 0
                      ? t('daily.noAreaOrders')
                      : pending > 0
                        ? `${pending} ${t('schedule.unassigned').toLowerCase()}`
                        : t('schedule.fullyAssigned')}
                  </p>
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex min-w-0 justify-end">
          <DemoControlPanel
            pendingEvent={originalSchedule?.pending_event ?? null}
            hasChanges={hasChanges}
            busy={demoBusy || saving}
            error={demoError}
            onGenerate={(event) => void runDemoAction(event)}
            onReset={() => void runDemoAction('reset')}
          />
        </div>
      </div>

      <fieldset
        disabled={saving || demoBusy}
        className="min-w-0 disabled:opacity-70"
      >
        <ScheduleTimetable
          key={`${schedule.date}-${selectedArea}-${demoRevision}`}
          schedule={schedule}
          selectedArea={selectedArea}
          onAssign={assignOrder}
          onResolveDayOff={resolveDayOff}
          onConfirmCancellation={confirmCancellation}
          onConfirmRescheduling={confirmRescheduling}
        />
      </fieldset>

      <div className="flex items-center justify-between">
        <div>
          {hasChanges && (
            <p className="text-sm text-warning">
              {t('daily.unsavedChanges')}
            </p>
          )}

          {saveError && (
            <p className="text-sm text-destructive">
              {t('daily.saveError')}
            </p>
          )}
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={!hasChanges || saving || demoBusy}
            onClick={discardChanges}
          >
            {t('daily.discard')}
          </Button>

          <Button
            disabled={!hasChanges || saving || demoBusy}
            onClick={saveSchedule}
          >
            {saving && (
              <LoaderCircle className="size-4 animate-spin" />
            )}

            {saving
              ? t('daily.saving')
              : t('daily.saveSchedule')}
          </Button>
        </div>
      </div>
    </section>
  )
}

import { useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import {
  rankWorkers,
  workerDistance,
} from '@/lib/recommendations'

import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  Plus,
  Minus,
  CalendarOff,
  Thermometer,
  Ban,
  CalendarClock,
  Check,
  X,
} from 'lucide-react'

import type {
  DailyOrder,  
  DailySchedule,
} from '@/types/schedule'

import {
  HOUR_HEIGHT,
  DEFAULT_START,
  DEFAULT_END,
  toMinutes,
  formatTime,
  timePosition,
  timeHeight,
  allocateOrderLanes,
} from '@/lib/timetable'

interface Props {
  schedule: DailySchedule
  selectedArea: string
  onAssign: (
    orderId: number,
    employeeId: number | null,
  ) => void
  onConfirmCancellation: () => void
  onConfirmRescheduling: () => void
  onResolveDayOff: (action: 'approve' | 'decline') => void
}
const ORDER_COLUMNS = 3
const WORKER_COLUMNS = 4


function Pagination({
  page,
  pageCount,
  onChange,
}: {
  page: number
  pageCount: number
  onChange: (page: number) => void
}) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <button
        type="button"
        aria-label="Previous page"
        disabled={page === 0}
        onClick={() => onChange(page - 1)}
        className="rounded p-1 hover:bg-white/20 disabled:opacity-30"
      >
        <ChevronLeft className="size-4" />
      </button>

      <span>{page + 1} / {pageCount}</span>

      <button
        type="button"
        aria-label="Next page"
        disabled={page >= pageCount - 1}
        onClick={() => onChange(page + 1)}
        className="rounded p-1 hover:bg-white/20 disabled:opacity-30"
      >
        <ChevronRight className="size-4" />
      </button>
    </div>
  )
}

export default function ScheduleTimetable({
  schedule,
  selectedArea,
  onAssign,
  onResolveDayOff,
  onConfirmCancellation,
  onConfirmRescheduling,
}: Props) {
  const { t, i18n } = useTranslation()
  const reduceMotion = useReducedMotion()
  const [autoSort, setAutoSort] = useState(true)
  const [frozenWorkerIds, setFrozenWorkerIds] = useState<number[]>([])
  const layoutTransition = { duration: reduceMotion ? 0 : 0.35, ease: [0.2, 0.8, 0.2, 1] as [number, number, number, number] }

  const [selectedOrderId, setSelectedOrderId] =
    useState<number | null>(null)

  const [orderPage, setOrderPage] = useState(0)
  const [workerPage, setWorkerPage] = useState(0)

  const fi = i18n.language.startsWith('fi')
  const dayOffLabel = t('demo.dayOff', { defaultValue: fi ? 'Vapaapäiväpyyntö' : 'Day-off request' })
  const approveLabel = t('demo.approve', { defaultValue: fi ? 'Hyväksy' : 'Approve' })
  const declineLabel = t('demo.decline', { defaultValue: fi ? 'Hylkää' : 'Decline' })
  const blockedLabel = t('demo.approveBlocked', { defaultValue: fi ? 'Siirrä ensin kaikki työtehtävät' : 'Reassign all appointments first' })

  const sickLabel = t('demo.sickLeave', { defaultValue: fi ? 'Sairauspoissaolo' : 'Sick leave' })
  const resolveLabel = t('demo.resolve', { defaultValue: fi ? 'Ratkaise' : 'Resolve' })
  const sickEmployeeId = schedule.pending_event?.type === 'sick_leave' ? schedule.pending_event.employee_id : null
  function isSick(id: number | null) { return sickEmployeeId !== null && id === sickEmployeeId }
  const effectiveSchedule = { ...schedule, workers: schedule.workers.map(w => isSick(w.id) ? { ...w, is_absent: true } : w) }

  const dayOffEmployeeId = schedule.pending_event?.type === 'day_off'
    ? schedule.pending_event.employee_id
    : null

  function hasDayOffRequest(employeeId: number | null) {
    return dayOffEmployeeId !== null && employeeId === dayOffEmployeeId
  }

  const cancellationLabel = t('demo.cancellation', { defaultValue: fi ? 'Peruutus' : 'Cancellation' })
  const confirmLabel = fi ? 'Vahvista peruutus' : 'Confirm cancellation'
  function isCancelled(id: number) {
    return schedule.pending_event?.type === 'cancellation' && schedule.pending_event.order_id === id
  }

  const rescheduling = schedule.pending_event?.type === 'rescheduling' ? schedule.pending_event : null
  function isOldOrder(id: number) { return rescheduling?.order_id === id }
  function isReplacement(id: number) { return rescheduling?.replacement_order_id === id }
  function rescheduleLabel(id: number) {
    return isOldOrder(id) ? (fi ? 'Vanha aika' : 'Original time') : (fi ? 'Uusi aika' : 'New time')
  }
  const oldOrder = schedule.orders.find(o => o.id === rescheduling?.order_id)
  const replacementOrder = schedule.orders.find(o => o.id === rescheduling?.replacement_order_id)
  const canConfirmRescheduling = !!oldOrder && oldOrder.employee_id === null && !!replacementOrder && replacementOrder.employee_id !== null
  const rescheduleConfirmLabel = fi ? 'Vahvista siirto' : 'Confirm move'
  const rescheduleBlockedLabel = fi ? 'Poista vanha varaus ja osoita uusi työntekijälle' : 'Unassign the original and assign the replacement first'

  const areaOrders = schedule.orders.filter(
    (order) => order.postal_code === selectedArea,
  )

  const selectedOrder = areaOrders.find(
    (order) => order.id === selectedOrderId,
  )

  const positionedOrders = allocateOrderLanes(areaOrders)

  const laneCount = Math.max(
    1,
    ...positionedOrders.map((item) => item.lane + 1),
  )

  const orderPageCount = Math.max(
    1,
    Math.ceil(laneCount / ORDER_COLUMNS),
  )

  const recommendations = selectedOrder
    ? rankWorkers(selectedOrder, effectiveSchedule).sort(
        (a, b) =>
          Number(b.worker.id === selectedOrder.employee_id) -
          Number(a.worker.id === selectedOrder.employee_id),
      )
    : []

  const rankedWorkers = selectedOrder
    ? recommendations.map((item) => item.worker)
    : [...schedule.workers].sort(
        (a, b) =>
            Number(a.is_absent) - Number(b.is_absent) ||
            Number(isSick(b.id) && b.postal_code === selectedArea) - Number(isSick(a.id) && a.postal_code === selectedArea) ||
            workerDistance(a, selectedArea, schedule) -
            workerDistance(b, selectedArea, schedule) ||
            a.name.localeCompare(b.name),
        )

  const workers = autoSort ? rankedWorkers : [...rankedWorkers].sort((a, b) => {
    const ai = frozenWorkerIds.indexOf(a.id)
    const bi = frozenWorkerIds.indexOf(b.id)
    return (ai < 0 ? Infinity : ai) - (bi < 0 ? Infinity : bi)
  })

  function toggleAutoSort() {
    if (autoSort) setFrozenWorkerIds(workers.map(worker => worker.id))
    else setWorkerPage(0)
    setAutoSort(!autoSort)
  }

  const sortLabel = i18n.language.startsWith('fi') ? 'Automaattinen järjestys' : 'Auto-sort'

  const workerPageCount = Math.max(
    1,
    Math.ceil(workers.length / WORKER_COLUMNS),
  )

  const visibleWorkers = workers.slice(
    workerPage * WORKER_COLUMNS,
    (workerPage + 1) * WORKER_COLUMNS,
  )

  const allStartTimes = [
    DEFAULT_START,
    ...schedule.orders.map(
      (order) => toMinutes(order.start_time),
    ),
    ...schedule.workers.map(
      (worker) => toMinutes(worker.start_time),
    ),
  ]

  const allEndTimes = [
    DEFAULT_END,
    ...schedule.orders.map(
      (order) => toMinutes(order.end_time),
    ),
    ...schedule.workers.map(
      (worker) => toMinutes(worker.end_time),
    ),
  ]

  const timelineStart =
    Math.floor(Math.min(...allStartTimes) / 60) * 60

  const timelineEnd =
    Math.ceil(Math.max(...allEndTimes) / 60) * 60

  const hourCount =
    (timelineEnd - timelineStart) / 60

  const timelineHeight = hourCount * HOUR_HEIGHT

  const hours = Array.from(
    { length: hourCount + 1 },
    (_, index) => timelineStart + index * 60,
  )

  function employeeName(id: number | null): string {
    if (id === null) {
      return t('schedule.unassigned')
    }

    return (
      schedule.workers.find((worker) => worker.id === id)
        ?.name ?? `#${id}`
    )
  }

  function orderStyle(order: DailyOrder) {
    return {
      top: timePosition(
        order.start_time,
        timelineStart,
      ) + 5,

      height: Math.max(
        12,
        timeHeight(
          order.start_time,
          order.end_time,
        ) - 10,
      ),
    }
  }

  function renderHourLines() {
    return hours.map((hour, index) => (
      <div
        key={hour}
        className="pointer-events-none absolute inset-x-0 border-t border-slate-200/50"
        style={{ top: index * HOUR_HEIGHT }}
      />
    ))
  }

  function renderSelection() {
    if (!selectedOrder) return null

    return (
      <div
        className="pointer-events-none absolute inset-x-0 border-y border-primary/20 bg-primary/5"
        style={{
          top: timePosition(
            selectedOrder.start_time,
            timelineStart,
          ),
          height: timeHeight(
            selectedOrder.start_time,
            selectedOrder.end_time,
          ),
        }}
      />
    )
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <div className="min-w-[1000px]">

          {/* Section headers */}

          <div className="grid grid-cols-[64px_3fr_16px_5fr]">
            <div className="flex items-center justify-center rounded-tl-xl bg-primary text-primary-foreground">
              <Clock className="size-4" />
            </div>

            <div className="flex items-center justify-between rounded-tr-xl bg-primary px-4 py-3 text-primary-foreground">
              <span className="text-sm font-semibold">
                {t('daily.customerOrders')}
              </span>
              <button type="button" className="group relative ml-2 mr-auto rounded p-1 focus-visible:outline focus-visible:outline-white" aria-label={t('daily.legend', { defaultValue: 'Status colours' })}>
                <Info className="size-4" />
                <span className="pointer-events-none absolute left-0 top-full z-30 hidden w-48 rounded-lg border bg-card p-3 text-left text-xs text-foreground shadow-lg group-hover:block group-focus:block">
                  <span className="mb-2 flex items-center gap-2"><span className="size-3 rounded bg-[#E3F2E9]" />{t('schedule.assigned')}</span>
                  <span className="flex items-center gap-2"><span className="size-3 rounded bg-[#FFF2D8]" />{t('schedule.unassigned')}</span>
                  <span className="mt-2 flex items-center gap-2"><CalendarOff className="size-3 text-[#92600E]" />{dayOffLabel}</span>
                  <span className="mt-2 flex items-center gap-2"><Thermometer className="size-3 text-[#74528E]" />{sickLabel}</span>
                </span>
              </button>

              <Pagination
                page={orderPage}
                pageCount={orderPageCount}
                onChange={setOrderPage}
              />
            </div>

            <div aria-hidden="true" />
            <div className="flex items-center justify-between rounded-t-xl bg-primary px-4 py-3 text-primary-foreground">
              <span className="text-sm font-semibold">
                {t('daily.workerSchedule')}
              </span>

              <button
                type="button"
                role="switch"
                aria-checked={autoSort}
                aria-label={sortLabel}
                onClick={toggleAutoSort}
                className="ml-auto mr-3 flex items-center gap-2 rounded-md px-2 py-1 text-xs hover:bg-white/10 focus-visible:outline focus-visible:outline-white"
              >
                <span>{sortLabel}</span>
                <span className={`relative h-4 w-8 rounded-full ${autoSort ? 'bg-[#42966B]' : 'bg-slate-500'}`}>
                  <span className={`absolute top-0.5 size-3 rounded-full bg-white transition-transform motion-reduce:transition-none ${autoSort ? 'translate-x-[18px]' : 'translate-x-0.5'} left-0`} />
                </span>
              </button>
              <Pagination
                page={workerPage}
                pageCount={workerPageCount}
                onChange={setWorkerPage}
              />
            </div>
          </div>

          {/* Column headers */}

          <div className="grid grid-cols-[64px_3fr_16px_5fr]">
            <div className="border-l border-b bg-secondary" />

            <div className="grid grid-cols-3 border-r border-slate-200/60 bg-card">
              {Array.from(
                { length: ORDER_COLUMNS },
                (_, index) => (
                  <div
                    key={index}
                    className="flex h-14 items-center justify-center border-b bg-secondary border-r border-slate-200/50 text-xs text-muted-foreground last:border-r-0"
                  >
                    {t('schedule.orders')}{' '}
                    {orderPage * ORDER_COLUMNS + index + 1}
                  </div>
                ),
              )}
            </div>

            <div aria-hidden="true" />
            <div className="grid grid-cols-4 border-x border-slate-200/60 bg-card">
              {Array.from(
                { length: WORKER_COLUMNS },
                (_, index) => {
                  const worker = visibleWorkers[index]

                  if (!worker) {
                    return (
                      <div
                        key={`empty-${index}`}
                        className="h-14 border-b bg-secondary border-r border-slate-200/50 last:border-r-0"
                      />
                    )
                  }

                  const distance = workerDistance(
                    worker,
                    selectedArea,
                    schedule,
                  )

                  const dayOff = hasDayOffRequest(worker.id)
                  const sick = isSick(worker.id)
                  const absenceEvent = dayOff || sick
                  const canApprove = !schedule.orders.some(
                    (order) => order.employee_id === worker.id,
                  )

                  const color = sick ? 'text-[#74528E]' : dayOff ? 'text-[#92600E]' : worker.is_absent
                    ? 'text-unavailable'
                    : distance === 0
                      ? 'text-success'
                      : distance === 1
                        ? 'text-warning'
                        : 'text-muted-foreground'

                  const label = dayOff ? 'demo.dayOff' : worker.is_absent
                    ? 'daily.absent'
                    : distance === 0
                      ? 'daily.local'
                      : distance === 1
                        ? 'daily.nearby'
                        : 'daily.distant'

                  return (
                    <motion.div
                      key={worker.id}
                      layout="position"
                      initial={reduceMotion ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={layoutTransition}
                      className={`flex h-14 flex-col items-center justify-center border-b border-r border-slate-200/50 px-2 last:border-r-0 ${sick ? 'bg-[#F1E9F8]' : dayOff ? 'bg-[#FFF2D8]' : 'bg-secondary'}`}
                    >
                      <div className="relative flex h-6 w-full min-w-0 items-center justify-center">
                        {absenceEvent && (
                          <span className="absolute left-0 flex" title={canApprove ? (sick ? resolveLabel : approveLabel) : blockedLabel}>
                            <button
                              type="button"
                              disabled={!canApprove}
                              aria-label={canApprove ? (sick ? resolveLabel : approveLabel) : blockedLabel}
                              onClick={() => onResolveDayOff('approve')}
                              className="flex size-6 items-center justify-center rounded bg-primary text-primary-foreground hover:opacity-80 disabled:opacity-30"
                            >
                              <Check className="size-4" />
                            </button>
                          </span>
                        )}
                        <span className={`truncate text-sm font-semibold ${absenceEvent ? 'mx-7' : ''}`}>
                          {worker.name}
                        </span>
                        {dayOff && (
                          <button
                            type="button"
                            title={declineLabel}
                            aria-label={declineLabel}
                            onClick={() => onResolveDayOff('decline')}
                            className="absolute right-0 flex size-6 items-center justify-center rounded border border-[#D5A13D] text-[#92600E] hover:bg-[#f9e6bd]"
                          >
                            <X className="size-4" />
                          </button>
                        )}
                      </div>

                      <span className={`flex max-w-full items-center gap-1 truncate text-xs ${color}`}>
                        {dayOff && <CalendarOff className="size-3 shrink-0" />}
                        {sick && <Thermometer className="size-3 shrink-0" />}
                        {sick ? sickLabel : dayOff ? dayOffLabel : t(label)} · {worker.postal_code}
                      </span>
                    </motion.div>
                  )
                },
              )}
            </div>
          </div>

          {/* Shared timeline */}

          <div className="grid grid-cols-[64px_3fr_16px_5fr]">

            {/* Time axis */}

            <div
              className="relative border-l border-r border-slate-200/60 bg-card"
              style={{ height: timelineHeight }}
            >
              {hours.map((hour, index) => (
                <div
                  key={hour}
                  className="absolute inset-x-0 border-t border-slate-200/50 pt-1 text-center text-xs text-muted-foreground"
                  style={{
                    top: index * HOUR_HEIGHT,
                  }}
                >
                  {index < hourCount
                    ? formatTime(hour)
                    : null}
                </div>
              ))}
            </div>

            {/* Customer appointment lanes */}

            <div className="grid grid-cols-3 border-r border-slate-200/60 bg-card">
              {Array.from(
                { length: ORDER_COLUMNS },
                (_, index) => {
                  const lane =
                    orderPage * ORDER_COLUMNS + index

                  const orders = positionedOrders
                    .filter((item) => item.lane === lane)
                    .map((item) => item.order)

                  return (
                    <div
                      key={lane}
                      className="relative border-r border-slate-200/40 last:border-r-0"
                      style={{ height: timelineHeight }}
                    >
                      {renderSelection()}
                      {renderHourLines()}

                      {orders.map((order) => {
                        const selected =
                          order.id === selectedOrderId

                        const assigned =
                          order.employee_id !== null
                        const dayOff = hasDayOffRequest(order.employee_id)
                        const sick = isSick(order.employee_id)
                        const cancelled = isCancelled(order.id)
                        const moved = isOldOrder(order.id) || isReplacement(order.id)

                        return (
                          <div
                            key={order.id}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setSelectedOrderId(selected ? null : order.id); if (autoSort) setWorkerPage(0) } }}
                            onClick={() => {
                                setSelectedOrderId(
                                    selected ? null : order.id,
                                )
                                if (autoSort) setWorkerPage(0)
                                }}
                            title={`${order.customer_name} — ${order.address}`}
                            style={orderStyle(order)}
                            className={`absolute inset-x-1.5 overflow-hidden rounded-lg border p-2 text-left transition ${
                              selected
                                ? 'z-10 border-primary bg-primary text-primary-foreground shadow-md'
                                : sick ? 'border-[#dfcdea] bg-[#F1E9F8] text-[#74528E]'
                                : cancelled || moved
                                  ? 'border-[#D5A13D] bg-[#F6D477] text-[#79500B] hover:bg-[#EDC45D]'
                                : assigned && !dayOff
                                  ? 'border-[#c9e5d4] bg-[#E3F2E9] text-[#246447] hover:bg-[#d5ebdf]'
                                  : 'border-[#ead5a6] bg-[#FFF2D8] text-[#92600E] hover:bg-[#f9e6bd]'
                            }`}
                          >
                            <p className="truncate text-sm font-semibold">
                              #{order.id} · {order.customer_name}
                            </p>

                            <p className="truncate text-xs opacity-80">
                              {order.start_time.slice(0, 5)}
                              {' – '}
                              {order.end_time.slice(0, 5)}
                            </p>

                            <p className="mt-1 truncate text-xs font-medium">
                              {moved && <span className="mr-1"><CalendarClock className="mr-1 inline size-3" />{rescheduleLabel(order.id)} · </span>}
                              {cancelled && <Ban className="mr-1 inline size-3" aria-label={cancellationLabel} />}
                              {sick && <Thermometer className="mr-1 inline size-3" aria-label={sickLabel} />}
                              {dayOff && <CalendarOff className="mr-1 inline size-3" aria-label={dayOffLabel} />}
                              {employeeName(order.employee_id)}
                            </p>
                            {moved && selected && (
                              <button type="button" disabled={!canConfirmRescheduling}
                                title={canConfirmRescheduling ? rescheduleConfirmLabel : rescheduleBlockedLabel}
                                aria-label={canConfirmRescheduling ? rescheduleConfirmLabel : rescheduleBlockedLabel}
                                className="absolute bottom-1 right-1 flex items-center gap-1 rounded border border-white/40 bg-primary px-2 py-1 text-xs text-primary-foreground disabled:opacity-40"
                                onClick={(e) => { e.stopPropagation(); onConfirmRescheduling(); setSelectedOrderId(null); setOrderPage(0); setWorkerPage(0) }}>
                                <Check className="size-3" />{rescheduleConfirmLabel}
                              </button>
                            )}
                            {cancelled && selected && (
                              <button type="button" title={confirmLabel} aria-label={confirmLabel}
                                className="absolute bottom-1 right-1 flex items-center gap-1 rounded border border-white/40 bg-primary px-2 py-1 text-xs text-primary-foreground"
                                onClick={(e) => { e.stopPropagation(); onConfirmCancellation(); setSelectedOrderId(null); setOrderPage(0); setWorkerPage(0) }}>
                                <Check className="size-3" />{confirmLabel}
                              </button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )
                },
              )}
            </div>

            {/* Employee appointment columns */}

            <div aria-hidden="true" />
            <div className="grid grid-cols-4 border-x border-slate-200/60 bg-card">
              {Array.from(
                { length: WORKER_COLUMNS },
                (_, index) => {
                  const worker = visibleWorkers[index]

                  const recommendation = recommendations.find(
                    (item) => item.worker.id === worker?.id,
                    )

                  const orders = worker
                    ? schedule.orders.filter(
                        (order) =>
                          order.employee_id === worker.id,
                      )
                    : []

                  return (
                    <motion.div
                      key={worker?.id ?? `empty-${index}`}
                      layout="position"
                      initial={reduceMotion ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={layoutTransition}
                      className={`relative border-r border-slate-200/40 last:border-r-0 ${
                        !worker || worker.is_absent || isSick(worker.id)
                          ? 'bg-muted/50'
                          : ''
                      }`}
                      style={{ height: timelineHeight }}
                    >
                      {renderSelection()}
                      {renderHourLines()}

                      {worker && (
                        <>
                          <div
                            className="pointer-events-none absolute inset-x-0 bg-unavailable/15"
                            style={{
                              top: 0,
                              height: Math.max(
                                0,
                                timePosition(
                                  worker.start_time,
                                  timelineStart,
                                ),
                              ),
                            }}
                          />

                          <div
                            className="pointer-events-none absolute inset-x-0 bottom-0 bg-unavailable/15"
                            style={{
                              top: timePosition(
                                worker.end_time,
                                timelineStart,
                              ),
                            }}
                          />
                        </>
                      )}

                      {orders.map((order) => {
                        const selected = order.id === selectedOrderId
                        const dayOff = hasDayOffRequest(order.employee_id)
                        const sick = isSick(order.employee_id)
                        const cancelled = isCancelled(order.id)
                        const moved = isOldOrder(order.id) || isReplacement(order.id)

                        return (
                          <div
                            key={order.id}
                            style={orderStyle(order)}
                            title={`${order.customer_name} — ${order.address}`}
                            className={`absolute inset-x-1.5 overflow-hidden rounded-lg border p-2 ${
                              selected
                                ? 'z-10 border-primary bg-primary text-primary-foreground shadow-md'
                                : sick ? 'border-[#dfcdea] bg-[#F1E9F8] text-[#74528E]'
                                : cancelled || moved
                                  ? 'border-[#D5A13D] bg-[#F6D477] text-[#79500B]'
                                : dayOff
                                  ? 'border-[#ead5a6] bg-[#FFF2D8] text-[#92600E]'
                                  : 'border-[#c9e5d4] bg-[#E3F2E9] text-[#246447]'
                            }`}
                          >
                            <p className="truncate text-sm font-semibold">
                              #{order.id} · {order.customer_name}
                            </p>

                            <p className="truncate text-xs">
                              {order.start_time.slice(0, 5)}
                              {' – '}
                              {order.end_time.slice(0, 5)}
                            </p>

                            {selected ? (
                              <button
                                type="button"
                                title={t('daily.unassign')}
                                aria-label={t('daily.unassign')}
                                onClick={() => {
                                  onAssign(order.id, null)
                                  setSelectedOrderId(null)
                                  setOrderPage(0)
                                  if (autoSort) setWorkerPage(0)
                                }}
                                className="absolute bottom-1 right-1 flex items-center gap-1 rounded border border-white/40 bg-primary px-2 py-1 text-xs font-medium text-primary-foreground hover:bg-white/20"
                              >
                                <Minus className="size-3" />
                                {t('daily.unassign')}
                              </button>
                            ) : (
                              <p className="mt-1 text-xs">
                                {moved && <span className="mr-1"><CalendarClock className="mr-1 inline size-3" />{rescheduleLabel(order.id)} · </span>}
                              {cancelled && <Ban className="mr-1 inline size-3" aria-label={cancellationLabel} />}
                              {sick && <Thermometer className="mr-1 inline size-3" aria-label={sickLabel} />}
                              {dayOff && <CalendarOff className="mr-1 inline size-3" aria-label={dayOffLabel} />}
                                {order.postal_code}
                              </p>
                            )}
                          </div>
                        )
                      })}

                        {selectedOrder &&
                        recommendation?.available &&
                        !isCancelled(selectedOrder.id) &&
                        !isOldOrder(selectedOrder.id) &&
                        selectedOrder.employee_id !== worker?.id && (
                            <button
                            type="button"
                            style={orderStyle(selectedOrder)}
                            onClick={() => {
                            onAssign(
                                selectedOrder.id,
                                recommendation.worker.id,
                            )

                            setSelectedOrderId(null)
                            setOrderPage(0)
                            if (autoSort) setWorkerPage(0)
                            }}
                            className={`absolute inset-x-1.5 z-10 flex flex-col items-center justify-center gap-1 overflow-hidden rounded-md border border-dashed transition ${
                                recommendation.distance === 0
                                ? 'border-2 border-[#42966B] bg-[#A8DDB9] text-[#185B35] hover:bg-[#8ACDA0]'
                                : recommendation.distance === 1
                                    ? 'border-[#D5A13D] bg-[#FFF2D8] text-[#92600E] hover:bg-[#f9e6bd]'
                                    : 'border-slate-400 bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                            >
                            <Plus className="size-5" />

                            <span className="text-sm font-semibold">
                                {t('daily.assign')}
                            </span>

                            <span className="text-xs">
                                {t('daily.visits')}: {recommendation.completedVisits}
                            </span>
                            </button>
                        )}

                    </motion.div>
                  )
                },
              )}
            </div>
          </div>

          {/* Bottom timeline boundary */}

          <div className="grid grid-cols-[64px_3fr_16px_5fr] text-xs text-muted-foreground">
            <div className="rounded-bl-xl border-b border-l bg-card px-2 py-1">{formatTime(timelineEnd)}</div>
            <div className="rounded-br-xl border-b border-r bg-card" />
            <div aria-hidden="true" />
            <div className="rounded-b-xl border-x border-b bg-card" />
          </div>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        {selectedOrder
          ? `#${selectedOrder.id} — ${selectedOrder.customer_name} · ${selectedOrder.address}`
          : t('daily.selectOrder')}
      </p>
    </div>
  )
}

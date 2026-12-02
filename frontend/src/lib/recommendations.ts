
import type {
  DailyOrder,
  DailyWorker,
  DailySchedule,
} from '@/types/schedule'

import { overlaps, toMinutes } from '@/lib/timetable'

export interface WorkerRecommendation {
  worker: DailyWorker
  available: boolean
  distance: number
  completedVisits: number
  reason: 'available' | 'absent' | 'outside_shift' | 'busy'
}

export function workerDistance(
  worker: DailyWorker,
  postalCode: string,
  schedule: DailySchedule,
): number {
  if (worker.postal_code === postalCode) {
    return 0
  }

  const nearby = schedule.area_neighbours.some(
    (area) =>
      (
        area.postal_code_a === worker.postal_code &&
        area.postal_code_b === postalCode
      ) ||
      (
        area.postal_code_b === worker.postal_code &&
        area.postal_code_a === postalCode
      ),
  )

  return nearby ? 1 : 2
}

export function evaluateWorker(
  worker: DailyWorker,
  order: DailyOrder,
  schedule: DailySchedule,
): WorkerRecommendation {
  const distance = workerDistance(
    worker,
    order.postal_code,
    schedule,
  )

  const completedVisits =
    schedule.customer_history.find(
      (history) =>
        history.customer_id === order.customer_id &&
        history.employee_id === worker.id,
    )?.completed_visits ?? 0

  let reason: WorkerRecommendation['reason'] = 'available'

  if (worker.is_absent) {
    reason = 'absent'
  } else if (
    toMinutes(order.start_time) <
      toMinutes(worker.start_time) ||
    toMinutes(order.end_time) >
      toMinutes(worker.end_time)
  ) {
    reason = 'outside_shift'
  } else {
    const conflictingOrder = schedule.orders.some(
      (other) =>
        other.id !== order.id &&
        other.employee_id === worker.id &&
        overlaps(
          order.start_time,
          order.end_time,
          other.start_time,
          other.end_time,
        ),
    )

    if (conflictingOrder) {
      reason = 'busy'
    }
  }

  return {
    worker,
    available: reason === 'available',
    distance,
    completedVisits,
    reason,
  }
}

export function rankWorkers(
  order: DailyOrder,
  schedule: DailySchedule,
): WorkerRecommendation[] {
  return schedule.workers
    .map((worker) =>
      evaluateWorker(worker, order, schedule),
    )
    .sort(
      (a, b) =>
        Number(b.available) - Number(a.available) ||
        a.distance - b.distance ||
        b.completedVisits - a.completedVisits ||
        a.worker.name.localeCompare(b.worker.name),
    )
}


import type { DailyOrder } from '@/types/schedule'

export const HOUR_HEIGHT = 64
export const DEFAULT_START = 8 * 60
export const DEFAULT_END = 16 * 60

export function toMinutes(value: string): number {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

export function formatTime(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60

  return `${String(hours).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
}

export function timePosition(
  time: string,
  timelineStart: number,
): number {
  return (
    (toMinutes(time) - timelineStart) / 60
  ) * HOUR_HEIGHT
}

export function timeHeight(
  start: string,
  end: string,
): number {
  return (
    (toMinutes(end) - toMinutes(start)) / 60
  ) * HOUR_HEIGHT
}

export function overlaps(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  return (
    toMinutes(startA) < toMinutes(endB) &&
    toMinutes(endA) > toMinutes(startB)
  )
}

export interface PositionedOrder {
  order: DailyOrder
  lane: number
}

export function allocateOrderLanes(
  orders: DailyOrder[],
): PositionedOrder[] {
  const sorted = [...orders].sort((a, b) => {
    const priorityA = a.employee_id === null ? 0 : 1
    const priorityB = b.employee_id === null ? 0 : 1

    return (
      priorityA - priorityB ||
      toMinutes(a.start_time) - toMinutes(b.start_time) ||
      a.id - b.id
    )
  })

  const lanes: DailyOrder[][] = []
  const result: PositionedOrder[] = []

  for (const order of sorted) {
    let lane = lanes.findIndex((existing) =>
      existing.every(
        (other) =>
          !overlaps(
            order.start_time,
            order.end_time,
            other.start_time,
            other.end_time,
          ),
      ),
    )

    if (lane === -1) {
      lane = lanes.length
      lanes.push([])
    }

    lanes[lane].push(order)
    result.push({ order, lane })
  }

  return result
}

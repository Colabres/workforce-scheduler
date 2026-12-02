
export interface DaySummary {
  date: string
  total_orders: number
  assigned_orders: number
  unassigned_orders: number
  available_workers: number
  available_hours: number
  requested_hours: number
}

export interface WeekSummary {
  week_start: string
  week_end: string
  days: DaySummary[]
}


export interface DailyOrder {
  id: number
  customer_id: number
  customer_name: string
  address: string
  postal_code: string
  employee_id: number | null
  start_time: string
  end_time: string
  version: number
}

export interface DailyWorker {
  id: number
  name: string
  postal_code: string
  start_time: string
  end_time: string
  is_absent: boolean
}

export interface CustomerHistory {
  customer_id: number
  employee_id: number
  completed_visits: number
}

export interface AreaRelationship {
  postal_code_a: string
  postal_code_b: string
}

export interface OperationalRequest {
  id: number
  type: 'day_off' | 'sick_leave' | 'cancellation' | 'rescheduling'
  date: string
  employee_id: number | null
  order_id: number | null
  replacement_order_id: number | null
}

export interface DailySchedule {
  date: string
  orders: DailyOrder[]
  workers: DailyWorker[]
  customer_history: CustomerHistory[]
  area_neighbours: AreaRelationship[]
  pending_event: OperationalRequest | null
}

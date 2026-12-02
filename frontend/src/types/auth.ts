
export interface User {
  id: number
  username: string
  role: 'manager' | 'employee'
  employee_id: number | null
}

export interface LoginCredentials {
  username: string
  password: string
}

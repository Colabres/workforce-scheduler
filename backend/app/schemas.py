
from datetime import date, time
from pydantic import BaseModel
from typing import Literal


class DailyOrder(BaseModel):
    id: int
    customer_id: int
    customer_name: str
    address: str
    postal_code: str
    employee_id: int | None
    start_time: time
    end_time: time
    version: int


class DailyWorker(BaseModel):
    id: int
    name: str
    postal_code: str
    start_time: time
    end_time: time
    is_absent: bool


class CustomerHistory(BaseModel):
    customer_id: int
    employee_id: int
    completed_visits: int


class AreaRelationship(BaseModel):
    postal_code_a: str
    postal_code_b: str

class OperationalRequestResponse(BaseModel):
    id: int
    type: str
    date: date
    employee_id: int | None
    order_id: int | None
    replacement_order_id: int | None

class DailySchedule(BaseModel):
    date: date
    orders: list[DailyOrder]
    workers: list[DailyWorker]
    customer_history: list[CustomerHistory]
    area_neighbours: list[AreaRelationship]
    pending_event: OperationalRequestResponse | None = None

class AssignmentChange(BaseModel):
    order_id: int
    employee_id: int | None


class EventResolution(BaseModel):
    event_id: int
    action: Literal["approve", "decline"]


class SaveScheduleRequest(BaseModel):
    changes: list[AssignmentChange]
    event_resolution: EventResolution | None = None
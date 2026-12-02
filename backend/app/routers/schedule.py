
from datetime import date, time, timedelta

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..config import settings
from ..models import OperationalRequest
from ..schemas import OperationalRequestResponse
from ..services.operational_requests import resolve_event

from ..auth import require_manager
from ..schemas import SaveScheduleRequest
from ..services.scheduling import apply_assignments
from ..database import get_db
from ..models import (
    Order,
    Workday,
    Employee,
    Customer,
    CustomerEmployeeHistory,
    AreaNeighbour,
)

from ..schemas import (
    DailyOrder,
    DailyWorker,
    CustomerHistory,
    AreaRelationship,
    DailySchedule,
)


router = APIRouter(
    prefix="/api/schedule",
    tags=["schedule"],
    dependencies=[Depends(require_manager)],
)


class DaySummary(BaseModel):
    date: date
    total_orders: int
    assigned_orders: int
    unassigned_orders: int
    available_workers: int
    available_hours: float
    requested_hours: float


class WeekSummary(BaseModel):
    week_start: date
    week_end: date
    days: list[DaySummary]


def duration_hours(start: time, end: time) -> float:
    start_minutes = start.hour * 60 + start.minute
    end_minutes = end.hour * 60 + end.minute

    return (end_minutes - start_minutes) / 60


@router.get("/week", response_model=WeekSummary)
def get_week(
    week_start: date | None = None,
    db: Session = Depends(get_db),
):
    reference_date = week_start or settings.demo_week_start

    monday = reference_date - timedelta(
        days=reference_date.weekday()
    )

    sunday = monday + timedelta(days=6)

    orders = db.scalars(
        select(Order).where(
            Order.date >= monday,
            Order.date <= sunday,
        )
    ).all()

    workdays = db.scalars(
        select(Workday).where(
            Workday.date >= monday,
            Workday.date <= sunday,
            Workday.is_absent.is_(False),
        )
    ).all()

    days = []

    for offset in range(7):
        current_date = monday + timedelta(days=offset)

        daily_orders = [
            order for order in orders
            if order.date == current_date
        ]

        daily_workers = [
            worker for worker in workdays
            if worker.date == current_date
        ]

        assigned = sum(
            order.employee_id is not None
            for order in daily_orders
        )

        available_hours = sum(
            duration_hours(
                worker.start_time,
                worker.end_time,
            )
            for worker in daily_workers
        )

        requested_hours = sum(
            duration_hours(
                order.start_time,
                order.end_time,
            )
            for order in daily_orders
        )

        days.append(
            DaySummary(
                date=current_date,
                total_orders=len(daily_orders),
                assigned_orders=assigned,
                unassigned_orders=len(daily_orders) - assigned,
                available_workers=len(daily_workers),
                available_hours=round(available_hours, 2),
                requested_hours=round(requested_hours, 2),
            )
        )

    return WeekSummary(
        week_start=monday,
        week_end=sunday,
        days=days,
    )


@router.get("/day/{day}", response_model=DailySchedule)
def get_day(
    day: date,
    db: Session = Depends(get_db),
):
    order_rows = db.execute(
        select(Order, Customer)
        .join(Customer, Order.customer_id == Customer.id)
        .where(Order.date == day)
        .order_by(Order.start_time, Order.id)
    ).all()

    worker_rows = db.execute(
        select(Workday, Employee)
        .join(Employee, Workday.employee_id == Employee.id)
        .where(Workday.date == day)
        .order_by(Employee.name)
    ).all()

    customer_ids = {
        order.customer_id
        for order, customer in order_rows
    }

    employee_ids = {
        employee.id
        for workday, employee in worker_rows
    }

    history_rows = db.scalars(
        select(CustomerEmployeeHistory).where(
            CustomerEmployeeHistory.customer_id.in_(customer_ids),
            CustomerEmployeeHistory.employee_id.in_(employee_ids),
        )
    ).all()

    neighbour_rows = db.scalars(
        select(AreaNeighbour)
    ).all()

    pending_event = db.scalar(
        select(OperationalRequest)
        .where(OperationalRequest.date == day)
    )

    return DailySchedule(
        date=day,

        orders=[
            DailyOrder(
                id=order.id,
                customer_id=customer.id,
                customer_name=customer.name,
                address=customer.address,
                postal_code=customer.postal_code,
                employee_id=order.employee_id,
                start_time=order.start_time,
                end_time=order.end_time,
                version=order.version,
            )
            for order, customer in order_rows
        ],

        workers=[
            DailyWorker(
                id=employee.id,
                name=employee.name,
                postal_code=workday.postal_code,
                start_time=workday.start_time,
                end_time=workday.end_time,
                is_absent=workday.is_absent,
            )
            for workday, employee in worker_rows
        ],

        customer_history=[
            CustomerHistory(
                customer_id=history.customer_id,
                employee_id=history.employee_id,
                completed_visits=history.completed_visits,
            )
            for history in history_rows
        ],

        area_neighbours=[
            AreaRelationship(
                postal_code_a=area.postal_code_a,
                postal_code_b=area.postal_code_b,
            )
            for area in neighbour_rows
        ],

        pending_event=(
            OperationalRequestResponse(
                id=pending_event.id,
                type=pending_event.type,
                date=pending_event.date,
                employee_id=pending_event.employee_id,
                order_id=pending_event.order_id,
                replacement_order_id=pending_event.replacement_order_id,
            )
            if pending_event is not None
            else None
        ),
    )

@router.put("/day/{day}", response_model=DailySchedule)
def save_day(
    day: date,
    request: SaveScheduleRequest,
    db: Session = Depends(get_db),
):
    try:
        apply_assignments(
            db=db,
            day=day,
            changes=request.changes,
        )

        db.flush()

        if request.event_resolution is not None:
            resolve_event(
                db=db,
                day=day,
                resolution=request.event_resolution,
            )

        db.commit()

    except Exception:
        db.rollback()
        raise

    return get_day(day=day, db=db)

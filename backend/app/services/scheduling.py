from datetime import date

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Order, Workday, OperationalRequest
from ..schemas import AssignmentChange


def apply_assignments(
    db: Session,
    day: date,
    changes: list[AssignmentChange],
) -> None:

    orders = db.scalars(
        select(Order).where(Order.date == day)
    ).all()

    workdays = db.scalars(
        select(Workday).where(Workday.date == day)
    ).all()

    pending_event = db.scalar(
        select(OperationalRequest)
        .where(OperationalRequest.date == day)
    )

    sick_employee_id = (
        pending_event.employee_id
        if pending_event
        and pending_event.type == "sick_leave"
        else None
    )

    blocked_order_id = (
        pending_event.order_id
        if pending_event
        and pending_event.type in (
            "cancellation",
            "rescheduling",
        )
        else None
    )

    orders_by_id = {
        order.id: order for order in orders
    }

    workdays_by_employee = {
        workday.employee_id: workday
        for workday in workdays
    }

    proposed_assignments = {
        order.id: order.employee_id
        for order in orders
    }

    changed_ids = set()

    for change in changes:

        if change.order_id in changed_ids:
            raise HTTPException(
                status_code=400,
                detail="DUPLICATE_ORDER",
            )

        changed_ids.add(change.order_id)

        if change.order_id not in orders_by_id:
            raise HTTPException(
                status_code=404,
                detail="ORDER_NOT_FOUND",
            )

        proposed_assignments[change.order_id] = (
            change.employee_id
        )

    for change in changes:

        order = orders_by_id[change.order_id]
        employee_id = change.employee_id

        if employee_id is None:
            continue

        if order.id == blocked_order_id:
            raise HTTPException(
                status_code=422,
                detail=(
                    "ORDER_PENDING_CANCELLATION"
                    if pending_event.type == "cancellation"
                    else "ORDER_PENDING_RESCHEDULING"
                ),
            )

        if employee_id == sick_employee_id:
            raise HTTPException(
                status_code=422,
                detail="WORKER_SICK",
            )

        workday = workdays_by_employee.get(employee_id)

        if workday is None:
            raise HTTPException(
                status_code=422,
                detail="WORKER_NOT_SCHEDULED",
            )

        if workday.is_absent:
            raise HTTPException(
                status_code=422,
                detail="WORKER_ABSENT",
            )

        if (
            order.start_time < workday.start_time
            or order.end_time > workday.end_time
        ):
            raise HTTPException(
                status_code=422,
                detail="OUTSIDE_WORKING_HOURS",
            )

        for other in orders:

            if other.id == order.id:
                continue

            if proposed_assignments[other.id] != employee_id:
                continue

            if (
                order.start_time < other.end_time
                and order.end_time > other.start_time
            ):
                raise HTTPException(
                    status_code=422,
                    detail="OVERLAPPING_ASSIGNMENTS",
                )

    for change in changes:
        orders_by_id[change.order_id].employee_id = (
            change.employee_id
        )
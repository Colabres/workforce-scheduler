from datetime import date, time
from random import choice
from typing import Literal

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..schemas import EventResolution
from ..models import OperationalRequest, Workday, Order, Customer


def create_event(
    db: Session,
    day: date,
    postal_code: str,
    event_type: Literal[
        "day_off",
        "sick_leave",
        "cancellation",
        "rescheduling",
    ],
) -> OperationalRequest:

    existing = db.scalar(
        select(OperationalRequest)
        .where(OperationalRequest.date == day)
    )

    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="PENDING_EVENT_EXISTS",
        )

    event = OperationalRequest(
        type=event_type,
        date=day,
    )

    if event_type in ("day_off", "sick_leave"):
        candidates = db.scalars(
            select(Workday.employee_id)
            .where(
                Workday.date == day,
                Workday.postal_code == postal_code,
                Workday.is_absent.is_(False),
                Workday.employee_id.in_(
                    select(Order.employee_id)
                    .where(
                        Order.date == day,
                        Order.employee_id.is_not(None),
                    )
                ),
            )
        ).all()

        if not candidates:
            raise HTTPException(
                status_code=422,
                detail="NO_ELIGIBLE_EMPLOYEE",
            )

        event.employee_id = choice(candidates)

    else:
        candidates = db.scalars(
            select(Order)
            .join(Customer, Order.customer_id == Customer.id)
            .where(
                Order.date == day,
                Customer.postal_code == postal_code,
                Order.employee_id.is_not(None),
            )
        ).all()

        if not candidates:
            raise HTTPException(
                status_code=422,
                detail="NO_ELIGIBLE_ORDER",
            )

        if event_type == "cancellation":
            event.order_id = choice(candidates).id

        else:
            workers = db.scalars(
                select(Workday).where(
                    Workday.date == day,
                    Workday.is_absent.is_(False),
                )
            ).all()

            daily_orders = db.scalars(
                select(Order).where(Order.date == day)
            ).all()

            def minutes(value):
                return value.hour * 60 + value.minute

            options = []

            for order in candidates:
                duration = (
                    minutes(order.end_time)
                    - minutes(order.start_time)
                )

                for start in range(480, 960 - duration + 1, 60):
                    end = start + duration

                    if start == minutes(order.start_time):
                        continue

                    for worker in workers:
                        if (
                            start < minutes(worker.start_time)
                            or end > minutes(worker.end_time)
                        ):
                            continue

                        busy = any(
                            other.id != order.id
                            and other.employee_id == worker.employee_id
                            and start < minutes(other.end_time)
                            and end > minutes(other.start_time)
                            for other in daily_orders
                        )

                        if not busy:
                            options.append((order, start, end))
                            break

            if not options:
                raise HTTPException(
                    status_code=422,
                    detail="NO_RESCHEDULING_SLOT",
                )

            original, start, end = choice(options)

            replacement = Order(
                customer_id=original.customer_id,
                employee_id=None,
                date=day,
                start_time=time(start // 60, start % 60),
                end_time=time(end // 60, end % 60),
            )

            db.add(replacement)
            db.flush()

            event.order_id = original.id
            event.replacement_order_id = replacement.id

    db.add(event)
    db.flush()

    return event

def resolve_event(
    db: Session,
    day: date,
    resolution: EventResolution,
) -> None:

    event = db.get(
        OperationalRequest,
        resolution.event_id,
    )

    if event is None or event.date != day:
        raise HTTPException(
            status_code=404,
            detail="EVENT_NOT_FOUND",
        )

    if event.type in ("cancellation", "rescheduling"):

        if resolution.action != "approve":
            raise HTTPException(
                status_code=422,
                detail="INVALID_EVENT_ACTION",
            )

        order = db.get(Order, event.order_id)

        if order is None or order.date != day:
            raise HTTPException(
                status_code=404,
                detail="ORDER_NOT_FOUND",
            )

        if event.type == "rescheduling":

            replacement = db.get(
                Order,
                event.replacement_order_id,
            )

            if (
                replacement is None
                or replacement.date != day
                or replacement.customer_id != order.customer_id
            ):
                raise HTTPException(
                    status_code=422,
                    detail="INVALID_REPLACEMENT_ORDER",
                )

            if order.employee_id is not None:
                raise HTTPException(
                    status_code=422,
                    detail="ORIGINAL_ORDER_STILL_ASSIGNED",
                )

            if replacement.employee_id is None:
                raise HTTPException(
                    status_code=422,
                    detail="REPLACEMENT_ORDER_UNASSIGNED",
                )

        db.delete(event)
        db.flush()

        db.delete(order)
        return

    if event.type not in ("day_off", "sick_leave"):
        raise HTTPException(
            status_code=422,
            detail="UNSUPPORTED_EVENT_TYPE",
        )

    if (
        event.type == "sick_leave"
        and resolution.action != "approve"
    ):
        raise HTTPException(
            status_code=422,
            detail="SICK_LEAVE_CANNOT_BE_DECLINED",
        )

    if resolution.action == "approve":

        workday = db.get(
            Workday,
            (event.employee_id, day),
        )

        if workday is None:
            raise HTTPException(
                status_code=422,
                detail="WORKER_NOT_SCHEDULED",
            )

        remaining_order = db.scalar(
            select(Order.id)
            .where(
                Order.date == day,
                Order.employee_id == event.employee_id,
            )
            .limit(1)
        )

        if remaining_order is not None:
            raise HTTPException(
                status_code=422,
                detail="EMPLOYEE_HAS_ASSIGNMENTS",
            )

        workday.is_absent = True

    db.delete(event)
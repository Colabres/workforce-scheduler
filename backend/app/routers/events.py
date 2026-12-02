from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..auth import require_manager
from ..database import get_db
from ..services.operational_requests import create_event
from ..seed import seed


router = APIRouter(
    prefix="/api/events",
    tags=["events"],
    dependencies=[Depends(require_manager)],
)


class CreateEventRequest(BaseModel):
    date: date
    postal_code: str = Field(pattern=r"^\d{5}$")


class EventResponse(BaseModel):
    id: int
    type: str
    date: date
    employee_id: int | None
    order_id: int | None
    replacement_order_id: int | None

    model_config = ConfigDict(from_attributes=True)


@router.post("/reset")
def reset_demo():
    seed(reset=True)
    return {"message": "Demo reset successfully"}


@router.post(
    "/{event_type}",
    response_model=EventResponse,
    status_code=201,
)
def generate_event(
    event_type: Literal[
        "day-off",
        "sick-leave",
        "cancellation",
        "rescheduling",
    ],
    request: CreateEventRequest,
    db: Session = Depends(get_db),
):
    try:
        event = create_event(
            db=db,
            day=request.date,
            postal_code=request.postal_code,
            event_type=event_type.replace("-", "_"),
        )

        db.commit()

        return event

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="EVENT_CONFLICT",
        )

    except Exception:
        db.rollback()
        raise
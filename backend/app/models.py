
from datetime import date, time

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    ForeignKey,
    Index,
    Integer,
    String,
    Time,
)
from sqlalchemy.orm import Mapped, mapped_column

from .database import Base


class Employee(Base):
    __tablename__ = "employees"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(
        String(100), unique=True
    )
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(20))

    employee_id: Mapped[int | None] = mapped_column(
        ForeignKey("employees.id"),
        unique=True,
        nullable=True,
    )

    __table_args__ = (
        CheckConstraint(
            "role IN ('manager', 'employee')",
            name="valid_user_role",
        ),
        CheckConstraint(
            "role != 'employee' OR employee_id IS NOT NULL",
            name="employee_account_requires_employee",
        ),
    )


class Workday(Base):
    __tablename__ = "workdays"

    employee_id: Mapped[int] = mapped_column(
        ForeignKey("employees.id"),
        primary_key=True,
    )
    date: Mapped[date] = mapped_column(
        Date, primary_key=True
    )
    start_time: Mapped[time] = mapped_column(Time)
    end_time: Mapped[time] = mapped_column(Time)
    postal_code: Mapped[str] = mapped_column(String(5))

    is_absent: Mapped[bool] = mapped_column(
        Boolean, default=False
    )

    __table_args__ = (
        CheckConstraint(
            "start_time < end_time",
            name="valid_workday_hours",
        ),
        Index("ix_workdays_date", "date"),
    )


class Customer(Base):
    __tablename__ = "customers"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    address: Mapped[str] = mapped_column(String(200))
    postal_code: Mapped[str] = mapped_column(String(5))


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)

    customer_id: Mapped[int] = mapped_column(
        ForeignKey("customers.id")
    )
    employee_id: Mapped[int | None] = mapped_column(
        ForeignKey("employees.id"),
        nullable=True,
    )

    date: Mapped[date] = mapped_column(Date)
    start_time: Mapped[time] = mapped_column(Time)
    end_time: Mapped[time] = mapped_column(Time)

    version: Mapped[int] = mapped_column(
        Integer, default=1
    )

    __mapper_args__ = {
        "version_id_col": version,
    }

    __table_args__ = (
        CheckConstraint(
            "start_time < end_time",
            name="valid_order_hours",
        ),
        Index("ix_orders_date", "date"),
        Index(
            "ix_orders_employee_date",
            "employee_id",
            "date",
        ),
    )


class CustomerEmployeeHistory(Base):
    __tablename__ = "customer_employee_history"

    customer_id: Mapped[int] = mapped_column(
        ForeignKey("customers.id"),
        primary_key=True,
    )
    employee_id: Mapped[int] = mapped_column(
        ForeignKey("employees.id"),
        primary_key=True,
    )
    completed_visits: Mapped[int] = mapped_column(
        Integer, default=0
    )

    __table_args__ = (
        CheckConstraint(
            "completed_visits >= 0",
            name="valid_visit_count",
        ),
    )


class AreaNeighbour(Base):
    __tablename__ = "area_neighbours"

    postal_code_a: Mapped[str] = mapped_column(
        String(5), primary_key=True
    )
    postal_code_b: Mapped[str] = mapped_column(
        String(5), primary_key=True
    )

    __table_args__ = (
        CheckConstraint(
            "postal_code_a < postal_code_b",
            name="ordered_neighbour_pair",
        ),
    )

class OperationalRequest(Base):
    __tablename__ = "operational_requests"

    id: Mapped[int] = mapped_column(primary_key=True)
    type: Mapped[str] = mapped_column(String(30))
    date: Mapped[date] = mapped_column(Date, unique=True)

    employee_id: Mapped[int | None] = mapped_column(
        ForeignKey("employees.id"), nullable=True
    )

    order_id: Mapped[int | None] = mapped_column(
        ForeignKey("orders.id"), nullable=True
    )

    replacement_order_id: Mapped[int | None] = mapped_column(
        ForeignKey("orders.id"), nullable=True
    )

    __table_args__ = (
        CheckConstraint(
            """
            (
                type IN ('day_off', 'sick_leave')
                AND employee_id IS NOT NULL
                AND order_id IS NULL
                AND replacement_order_id IS NULL
            )
            OR
            (
                type = 'cancellation'
                AND employee_id IS NULL
                AND order_id IS NOT NULL
                AND replacement_order_id IS NULL
            )
            OR
            (
                type = 'rescheduling'
                AND employee_id IS NULL
                AND order_id IS NOT NULL
                AND replacement_order_id IS NOT NULL
                AND order_id != replacement_order_id
            )
            """,
            name="ck_operational_request_structure",
        ),
    )
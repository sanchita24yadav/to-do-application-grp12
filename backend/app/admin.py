from datetime import date, datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, func, case
from sqlalchemy.orm import Session
from app.schemas import TaskResponse

from app.database import get_db
from app.models import User, Task, TaskStatus, ActivityLog
from app.dependencies import require_admin

router = APIRouter(
    prefix="/api/admin",
    tags=["Admin"]
)

@router.get("/users")
def get_all_users(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    query = (
        select(
            User.id,
            User.name,
            User.email,
            User.role,
            func.count(Task.id).label("total"),
            func.count(
                case((Task.status == TaskStatus.Pending, 1))
            ).label("pending"),
            func.count(
                case((Task.status == TaskStatus.InProgress, 1))
            ).label("in_progress"),
            func.count(
                case((Task.status == TaskStatus.Completed, 1))
            ).label("completed"),
        )
        .outerjoin(Task, Task.user_id == User.id)
        .group_by(User.id, User.name, User.email, User.role)
        .order_by(User.id)
    )

    results = db.execute(query).all()


    return [
        {
            "id": row.id,
            "name": row.name,
            "email": row.email,
            "role": row.role.value.lower(),
            "pending": row.pending,
            "in_progress": row.in_progress,
            "completed": row.completed,
            "total": row.total
        }
        for row in results
    ]


@router.get("/users/{user_id}")
def get_user_by_id(
    user_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    query = (
        select(
            User.id,
            User.name,
            User.email,
            User.role,
            func.count(Task.id).label("total"),
            func.count(
                case((Task.status == TaskStatus.Pending, 1))
            ).label("pending"),
            func.count(
                case((Task.status == TaskStatus.InProgress, 1))
            ).label("in_progress"),
            func.count(
                case((Task.status == TaskStatus.Completed, 1))
            ).label("completed"),
        )
        .outerjoin(Task, Task.user_id == User.id)
        .where(User.id == user_id)
        .group_by(User.id, User.name, User.email, User.role)
    )

    row = db.execute(query).first()

    if row is None:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )


    return {
        "id": row.id,
        "name": row.name,
        "email": row.email,
        "role": row.role.value.lower(),
        "pending": row.pending,
        "in_progress": row.in_progress,
        "completed": row.completed,
        "total": row.total
    }

@router.get("/users/{user_id}/tasks", response_model=list[TaskResponse])
def get_user_tasks(
    user_id: int,
    status: TaskStatus = None,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    query = db.query(Task).filter(Task.user_id == user_id)

    if status is not None:
        query = query.filter(Task.status == status)

    return query.all()


@router.get("/activity-history")
def get_activity_history(
    user_id: Optional[int] = None,
    action: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    filters = []
    if user_id is not None:
        filters.append(ActivityLog.user_id == user_id)
    if action:
        filters.append(ActivityLog.action == action.strip().upper())
    if start_date:
        filters.append(ActivityLog.created_at >= datetime.combine(start_date, datetime.min.time()))
    if end_date:
        # include the whole end day
        filters.append(
            ActivityLog.created_at
            < datetime.combine(end_date + timedelta(days=1), datetime.min.time())
        )

    total = db.execute(
        select(func.count(ActivityLog.id)).where(*filters)
    ).scalar_one()

    rows = db.execute(
        select(ActivityLog, User.name, Task.title)
        .join(User, ActivityLog.user_id == User.id)
        .outerjoin(Task, ActivityLog.task_id == Task.id)  # task may be deleted
        .where(*filters)
        .order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc())
        .limit(limit)
        .offset(offset)
    ).all()

    return {
        "activities": [
            {
                "id": log.id,
                "user_id": log.user_id,
                "username": username,
                "task_id": log.task_id,
                "task_title": task_title,
                "action": log.action,
                "details": log.details,
                "timestamp": log.created_at.isoformat() + "Z",
            }
            for log, username, task_title in rows
        ],
        "total": total,
    }
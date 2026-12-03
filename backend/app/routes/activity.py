from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ActivityLog, Task, User
from app.dependencies import get_current_user
from app.schemas import ActivityLogResponse

router = APIRouter(prefix="/api/activity", tags=["Activity"])


# GET CURRENT USER'S ACTIVITY HISTORY
@router.get("", response_model=list[ActivityLogResponse])
@router.get("/", response_model=list[ActivityLogResponse])
def get_my_activity(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    action: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = (
        db.query(ActivityLog, Task.title.label("task_title"))
        .outerjoin(Task, ActivityLog.task_id == Task.id)
        .filter(ActivityLog.user_id == current_user.id)
    )

    if action:
        query = query.filter(ActivityLog.action == action)

    rows = (
        query.order_by(ActivityLog.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    return [
        ActivityLogResponse(
            id=log.id,
            user_id=log.user_id,
            task_id=log.task_id,
            task_title=task_title,
            action=log.action,
            details=log.details,
            created_at=log.created_at,
        )
        for log, task_title in rows
    ]
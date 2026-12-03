
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ActivityLog, Task, User
from app.dependencies import get_current_user
from app.schemas import ActivityListResponse, ActivityLogResponse

router = APIRouter(prefix="/api/activity", tags=["Activity"])


# GET CURRENT USER'S ACTIVITY HISTORY
@router.get("", response_model=ActivityListResponse)
@router.get("/", response_model=ActivityListResponse)
def get_my_activity(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    action: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    filters = [ActivityLog.user_id == current_user.id]
    if action:
        filters.append(ActivityLog.action == action.strip().upper())

    total = db.execute(
        select(func.count(ActivityLog.id)).where(*filters)
    ).scalar_one()

    rows = db.execute(
        select(ActivityLog, Task.title)
        .outerjoin(Task, ActivityLog.task_id == Task.id)  # deleted tasks still show
        .where(*filters)
        .order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc())
        .offset(offset)
        .limit(limit)
    ).all()

    return ActivityListResponse(
        activities=[
            ActivityLogResponse(
                id=log.id,
                user_id=log.user_id,
                username=current_user.name,
                task_id=log.task_id,
                task_title=task_title,
                action=log.action,
                details=log.details,
                timestamp=log.created_at,
            )
            for log, task_title in rows
        ],
        total=total,
    )
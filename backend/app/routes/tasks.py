from typing import Optional, Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Task, Category, User, ActivityLog
from app.dependencies import get_current_user
from app.schemas import TaskCreate, TaskUpdate, TaskResponse

router = APIRouter(prefix="/api/tasks", tags=["Tasks"])


def log_activity(db: Session, user_id: int, action: str, task: Task, details: str) -> None:
    """Add an audit record in the same transaction as the task change."""
    db.add(ActivityLog(
        user_id=user_id,
        task_id=task.id,
        action=action,
        details=details,
    ))


# CREATE TASK
@router.post("", response_model=TaskResponse)
@router.post("/", response_model=TaskResponse)
def create_task(
    task: TaskCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if task.category_id is not None:
        category = db.query(Category).filter(
            Category.id == task.category_id,
            Category.user_id == current_user.id
        ).first()

        if not category:
            raise HTTPException(status_code=404, detail="Category not found")

    new_task = Task(**task.model_dump(), user_id=current_user.id)
    db.add(new_task)
    db.flush()
    log_activity(db, current_user.id, "TASK_CREATED", new_task, f'Task created: "{new_task.title}"')
    db.commit()
    db.refresh(new_task)

    return new_task


# GET ALL TASKS WITH FILTERS
@router.get("", response_model=list[TaskResponse])
@router.get("/", response_model=list[TaskResponse])
def get_tasks(
    status: Optional[Literal["Pending", "InProgress", "Completed"]] = None,
    q: Optional[str] = None,
    sort: Literal["asc", "desc"] = "desc",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query = db.query(Task).filter(Task.user_id == current_user.id)

    if status:
        query = query.filter(Task.status == status)

    if q:
        query = query.filter(Task.title.ilike(f"%{q}%"))

    if sort == "asc":
        query = query.order_by(Task.created_at.asc())
    else:
        query = query.order_by(Task.created_at.desc())

    return query.all()


# GET ONE TASK
@router.get("/{task_id}", response_model=TaskResponse)
def get_task(
    task_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    task = db.query(Task).filter(
        Task.id == task_id,
        Task.user_id == current_user.id
    ).first()

    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    return task


# UPDATE TASK
@router.put("/{task_id}", response_model=TaskResponse)
def update_task(
    task_id: int,
    task_data: TaskUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    task = db.query(Task).filter(
        Task.id == task_id,
        Task.user_id == current_user.id
    ).first()

    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    updates = task_data.model_dump(exclude_unset=True)
    previous_status = task.status
    changed_fields = [key for key, value in updates.items() if getattr(task, key) != value]

    if updates.get("category_id") is not None:
        category = db.query(Category).filter(
            Category.id == updates["category_id"],
            Category.user_id == current_user.id
        ).first()

        if not category:
            raise HTTPException(status_code=404, detail="Category not found")

    for key, value in updates.items():
        setattr(task, key, value)

    if "status" in updates and task.status != previous_status:
        current_status = getattr(task.status, "value", task.status)
        old_status = getattr(previous_status, "value", previous_status)
        action = "TASK_COMPLETED" if current_status == "Completed" else "TASK_STATUS_CHANGED"
        details = f'Status changed from {old_status} to {current_status}: "{task.title}"'
        log_activity(db, current_user.id, action, task, details)
    elif changed_fields:
        log_activity(db, current_user.id, "TASK_UPDATED", task,
                     f'Task updated ({", ".join(changed_fields)}): "{task.title}"')

    db.commit()
    db.refresh(task)

    return task


# DELETE TASK
@router.delete("/{task_id}")
def delete_task(
    task_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    task = db.query(Task).filter(
        Task.id == task_id,
        Task.user_id == current_user.id
    ).first()

    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    title = task.title
    db.add(ActivityLog(
        user_id=current_user.id,
        task_id=task.id,
        action="TASK_DELETED",
        details=f'Task deleted: "{title}"',
    ))
    db.delete(task)
    db.commit()

    return {"message": "Task deleted successfully"}

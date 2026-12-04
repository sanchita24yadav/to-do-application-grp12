from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = 'b4a6c275fb6e'
down_revision: Union[str, Sequence[str], None] = 'e5a316e5a1ff'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

def upgrade() -> None:
    op.create_table('activity_logs',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('task_id', sa.Integer(), nullable=True),
    sa.Column('action', sa.String(length=64), nullable=False),
    sa.Column('details', sa.Text(), nullable=True),
    sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
    sa.ForeignKeyConstraint(['task_id'], ['tasks.id'], name='fk_activity_logs_task', ondelete='SET NULL'),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], name='fk_activity_logs_user', ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('idx_activity_logs_created_at', 'activity_logs', ['created_at'], unique=False)
    op.create_index('idx_activity_logs_task_time', 'activity_logs', ['task_id', 'created_at'], unique=False)
    op.create_index('idx_activity_logs_user_time', 'activity_logs', ['user_id', 'created_at'], unique=False)

def downgrade() -> None:
    op.drop_index('idx_activity_logs_user_time', table_name='activity_logs')
    op.drop_index('idx_activity_logs_task_time', table_name='activity_logs')
    op.drop_index('idx_activity_logs_created_at', table_name='activity_logs')
    op.drop_table('activity_logs')

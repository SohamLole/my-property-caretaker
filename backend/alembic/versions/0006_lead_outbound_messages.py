"""Record admin messages sent to consultation leads."""

from alembic import op
import sqlalchemy as sa


revision = "0006_lead_outbound_messages"
down_revision = "0005_schema_reconcile"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "lead_outbound_messages",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("lead_id", sa.String(length=36), sa.ForeignKey("leads.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sender_user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("recipient_email", sa.String(length=255), nullable=False),
        sa.Column("subject", sa.String(length=200), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("delivery_status", sa.String(length=16), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_lead_outbound_messages_lead_id", "lead_outbound_messages", ["lead_id"])
    op.create_index("ix_lead_outbound_messages_created_at", "lead_outbound_messages", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_lead_outbound_messages_created_at", table_name="lead_outbound_messages")
    op.drop_index("ix_lead_outbound_messages_lead_id", table_name="lead_outbound_messages")
    op.drop_table("lead_outbound_messages")

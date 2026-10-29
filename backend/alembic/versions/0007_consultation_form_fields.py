"""Store consultation choices separately from the client's free-text message."""

from alembic import op
import sqlalchemy as sa


revision = "0007_consultation_form_fields"
down_revision = "0006_lead_outbound_messages"
branch_labels = None
depends_on = None


def _legacy_choices(message: str) -> dict:
    fields = dict(line.split(": ", 1) for line in message.splitlines() if ": " in line)
    if "Services requested" not in fields:
        return {}
    def choices(name: str) -> list[str]:
        value = fields.get(name, "")
        return [] if value == "Not specified" else [item.strip() for item in value.split(", ") if item.strip()]
    def optional(name: str) -> str | None:
        value = fields.get(name, "").strip()
        return value if value and value != "Not specified" else None
    return {
        "services_requested": choices("Services requested"),
        "current_stage": optional("Current stage"),
        "preferred_timing": optional("Preferred timing"),
        "priorities": choices("Priorities"),
        "preferred_contact": optional("Preferred contact"),
    }


def upgrade() -> None:
    with op.batch_alter_table("leads") as batch:
        batch.add_column(sa.Column("services_requested", sa.JSON(), nullable=False, server_default="[]"))
        batch.add_column(sa.Column("current_stage", sa.String(length=120), nullable=True))
        batch.add_column(sa.Column("preferred_timing", sa.String(length=120), nullable=True))
        batch.add_column(sa.Column("priorities", sa.JSON(), nullable=False, server_default="[]"))
        batch.add_column(sa.Column("preferred_contact", sa.String(length=32), nullable=True))

    leads = sa.table(
        "leads",
        sa.column("id", sa.String()),
        sa.column("services_requested", sa.JSON()),
        sa.column("current_stage", sa.String()),
        sa.column("preferred_timing", sa.String()),
        sa.column("priorities", sa.JSON()),
        sa.column("preferred_contact", sa.String()),
    )
    connection = op.get_bind()
    for lead_id, message in connection.execute(sa.text("SELECT id, message FROM leads WHERE message IS NOT NULL")):
        values = _legacy_choices(message)
        if values:
            connection.execute(leads.update().where(leads.c.id == lead_id).values(**values))


def downgrade() -> None:
    with op.batch_alter_table("leads") as batch:
        batch.drop_column("preferred_contact")
        batch.drop_column("priorities")
        batch.drop_column("preferred_timing")
        batch.drop_column("current_stage")
        batch.drop_column("services_requested")

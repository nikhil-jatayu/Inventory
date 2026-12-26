"""Store manual purchase references separately from database IDs."""
from alembic import op
import sqlalchemy as sa

revision = "d8c201af3147"
down_revision = "c4f7a91d2e60"


def upgrade():
    op.add_column("purchases", sa.Column("serial_number", sa.String(80), nullable=True))
    op.execute("UPDATE purchases SET serial_number = 'PURCHASE-' || CAST(id AS VARCHAR)")
    op.create_index("ix_purchases_serial_number", "purchases", ["serial_number"], unique=True)


def downgrade():
    op.drop_index("ix_purchases_serial_number", table_name="purchases")
    op.drop_column("purchases", "serial_number")

"""Store writers, main cast, and studios on film_metadata.

film_metadata is a typed row, not a JSON document. genres and keywords are
already JSONB lists, so writers, cast, and studios follow that shape.

NULL means the column has never been fetched. An empty list means it was
fetched (or edited) and must be left alone. Existing rows stay NULL so the
backfill can find them. Ratings and the match are not part of this migration.

Revision ID: 0011
Revises: 0010
Create Date: 2026-12-06
"""

from typing import Sequence, Union

from alembic import op

revision: str = "0011"
down_revision: Union[str, None] = "0010"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TABLE film_metadata ADD COLUMN writers JSONB")
    # CAST is reserved in PostgreSQL, so the column name has to be quoted.
    op.execute('ALTER TABLE film_metadata ADD COLUMN "cast" JSONB')
    op.execute("ALTER TABLE film_metadata ADD COLUMN studios JSONB")


def downgrade() -> None:
    op.execute("ALTER TABLE film_metadata DROP COLUMN studios")
    op.execute('ALTER TABLE film_metadata DROP COLUMN "cast"')
    op.execute("ALTER TABLE film_metadata DROP COLUMN writers")

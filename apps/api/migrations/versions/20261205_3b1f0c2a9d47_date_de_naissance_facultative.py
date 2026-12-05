"""Date de naissance facultative (joueurs inscrits sans date dans les communiqués).

La licence d'un joueur sans date reste bloquée tant que la date n'est pas saisie : l'âge
minimum ne peut pas être vérifié. Côté public, l'âge n'est simplement pas affiché.

Revision ID: 3b1f0c2a9d47
Revises: 6e782287b94d
Create Date: 2026-12-05 09:00:00

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "3b1f0c2a9d47"
down_revision: str | Sequence[str] | None = "6e782287b94d"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.alter_column("persons", "birth_date", existing_type=sa.Date(), nullable=True)


def downgrade() -> None:
    # Échoue tant qu'une personne n'a pas de date : la compléter d'abord.
    op.alter_column("persons", "birth_date", existing_type=sa.Date(), nullable=False)

"""Journal d'audit infalsifiable : empreintes chaînées et vidage interdit.

Chaque ligne reçoit un numéro d'ordre (seq) et l'empreinte SHA-256 de son contenu et de
l'empreinte de la ligne précédente. Modifier, insérer ou effacer une ligne après coup, même
avec le compte propriétaire, casse la chaîne : la vérification le signale. Les empreintes
sont calculées par la base elle-même, l'application ne peut pas les choisir. TRUNCATE est
refusé comme UPDATE et DELETE.

Revision ID: a7c3e91d5b20
Revises: 3b1f0c2a9d47
Create Date: 2026-12-05 14:00:00

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "a7c3e91d5b20"
down_revision: str | Sequence[str] | None = "3b1f0c2a9d47"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("audit_logs", sa.Column("seq", sa.BigInteger(), nullable=True))
    op.add_column("audit_logs", sa.Column("prev_hash", sa.String(64), nullable=True))
    op.add_column("audit_logs", sa.Column("row_hash", sa.String(64), nullable=True))

    # Empreinte d'une ligne : contenu sérialisé sans ambiguïté (tableau JSON), date en UTC
    op.execute(
        """
        CREATE FUNCTION audit_logs_hash(prev text, r audit_logs) RETURNS text AS $$
            SELECT encode(sha256(convert_to(jsonb_build_array(
                prev,
                r.seq,
                to_char(r.at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US'),
                r.actor_user_id,
                r.actor_label,
                r.action,
                r.entity_type,
                r.entity_id,
                r.changes,
                r.ip_address,
                r.request_id
            )::text, 'UTF8')), 'hex')
        $$ LANGUAGE sql STABLE;
        """
    )
    # Chaînage à l'ajout : un verrou sérialise les ajouts, la ligne précédente est la
    # dernière enregistrée. Les valeurs éventuellement fournies par le client sont ignorées.
    op.execute(
        """
        CREATE FUNCTION audit_logs_chain() RETURNS trigger AS $$
        DECLARE
            last_seq bigint;
            last_hash text;
        BEGIN
            PERFORM pg_advisory_xact_lock(hashtext('audit_logs_chain'));
            SELECT seq, row_hash INTO last_seq, last_hash
              FROM audit_logs ORDER BY seq DESC LIMIT 1;
            NEW.seq := coalesce(last_seq, 0) + 1;
            NEW.prev_hash := coalesce(last_hash, repeat('0', 64));
            NEW.at := coalesce(NEW.at, now());
            NEW.row_hash := audit_logs_hash(NEW.prev_hash, NEW);
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        """
    )

    # Lignes déjà présentes : chaînées dans l'ordre d'enregistrement
    op.execute("ALTER TABLE audit_logs DISABLE TRIGGER audit_logs_no_update_delete")
    op.execute(
        """
        DO $$
        DECLARE
            r audit_logs;
            n bigint := 0;
            h text := repeat('0', 64);
        BEGIN
            FOR r IN SELECT * FROM audit_logs ORDER BY id LOOP
                n := n + 1;
                r.seq := n;
                UPDATE audit_logs
                   SET seq = n, prev_hash = h, row_hash = audit_logs_hash(h, r)
                 WHERE id = r.id;
                h := audit_logs_hash(h, r);
            END LOOP;
        END $$;
        """
    )
    op.execute("ALTER TABLE audit_logs ENABLE TRIGGER audit_logs_no_update_delete")

    for col in ("seq", "prev_hash", "row_hash"):
        op.alter_column("audit_logs", col, nullable=False)
    op.create_index("ix_audit_logs_seq", "audit_logs", ["seq"], unique=True)
    op.execute(
        "CREATE TRIGGER audit_logs_chain BEFORE INSERT ON audit_logs "
        "FOR EACH ROW EXECUTE FUNCTION audit_logs_chain();"
    )
    op.execute(
        "CREATE TRIGGER audit_logs_no_truncate BEFORE TRUNCATE ON audit_logs "
        "FOR EACH STATEMENT EXECUTE FUNCTION audit_logs_append_only();"
    )


def downgrade() -> None:
    op.execute("DROP TRIGGER IF EXISTS audit_logs_no_truncate ON audit_logs")
    op.execute("DROP TRIGGER IF EXISTS audit_logs_chain ON audit_logs")
    op.execute("DROP FUNCTION IF EXISTS audit_logs_chain()")
    op.execute("DROP FUNCTION IF EXISTS audit_logs_hash(text, audit_logs)")
    op.drop_index("ix_audit_logs_seq", table_name="audit_logs")
    for col in ("row_hash", "prev_hash", "seq"):
        op.drop_column("audit_logs", col)

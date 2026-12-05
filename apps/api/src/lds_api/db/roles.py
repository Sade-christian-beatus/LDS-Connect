"""Compte restreint de l'application dans PostgreSQL.

L'API ne se connecte pas avec le compte propriétaire des tables. Son compte peut lire et
écrire les données, mais pas modifier la structure, désactiver une protection, ni modifier ou
effacer une ligne du journal d'audit (lecture et ajout seulement). Il est créé, et ses droits
remis à jour, à la fin de chaque migration (`alembic upgrade head`) : une table ajoutée plus
tard reçoit donc les mêmes droits sans autre manipulation.
"""

import re

from psycopg import sql
from sqlalchemy.engine import Connection

# Tables que l'application ne fait que lire et compléter
APPEND_ONLY = ("audit_logs",)
# Tables propres aux migrations : aucun droit
NO_ACCESS = ("alembic_version",)

_NAME = re.compile(r"^[a-z_][a-z0-9_]{0,62}$")


def ensure_app_role(conn: Connection, user: str, password: str) -> None:
    """Crée le compte (ou met à jour son mot de passe) et redonne exactement ses droits."""
    if not _NAME.match(user):
        raise ValueError(f"Nom de compte invalide : {user!r}")
    if not password:
        raise ValueError("Mot de passe du compte restreint vide")
    owner = conn.exec_driver_sql("SELECT current_user").scalar_one()
    if owner == user:
        raise ValueError("Le compte restreint doit être différent du compte propriétaire")
    role = sql.Identifier(user)
    exists = conn.exec_driver_sql("SELECT 1 FROM pg_roles WHERE rolname = %s", (user,)).first()
    verb = "ALTER" if exists else "CREATE"
    statements = [
        sql.SQL(
            verb + " ROLE {} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION "
            "NOBYPASSRLS PASSWORD {}"
        ).format(role, sql.Literal(password)),
        sql.SQL("GRANT CONNECT ON DATABASE {} TO {}").format(
            sql.Identifier(conn.exec_driver_sql("SELECT current_database()").scalar_one()), role
        ),
        sql.SQL("GRANT USAGE ON SCHEMA public TO {}").format(role),
        sql.SQL("REVOKE CREATE ON SCHEMA public FROM {}").format(role),
        sql.SQL("REVOKE ALL ON ALL TABLES IN SCHEMA public FROM {}").format(role),
        sql.SQL("GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO {}").format(
            role
        ),
        sql.SQL("GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO {}").format(role),
    ]
    present = {
        r[0]
        for r in conn.exec_driver_sql("SELECT tablename FROM pg_tables WHERE schemaname = 'public'")
    }
    for table in (t for t in APPEND_ONLY if t in present):
        statements.append(
            sql.SQL("REVOKE UPDATE, DELETE, TRUNCATE ON {} FROM {}").format(
                sql.Identifier(table), role
            )
        )
    for table in (t for t in NO_ACCESS if t in present):
        statements.append(sql.SQL("REVOKE ALL ON {} FROM {}").format(sql.Identifier(table), role))
    raw = conn.connection.driver_connection
    with raw.cursor() as cur:
        for st in statements:
            cur.execute(st)

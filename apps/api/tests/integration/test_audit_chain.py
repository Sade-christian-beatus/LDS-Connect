"""Sécurité A : journal d'audit à empreintes chaînées et compte restreint de l'application."""
# ruff: noqa: S608 — requêtes de test construites avec des identifiants entiers

import os

import psycopg
import pytest
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from lds_api.core.config import get_settings
from lds_api.models import AuditLog
from lds_api.services import audit


def _add(db: Session, n: int = 3) -> list[AuditLog]:
    rows = [audit.record(db, None, "test", "chaine", i, {"n": i}) for i in range(n)]
    db.flush()
    for r in rows:
        db.refresh(r)
    return rows


def _tamper(db: Session, sql: str) -> None:
    """Altération « par l'administrateur de la base » : protection levée le temps de l'écriture."""
    db.execute(text("ALTER TABLE audit_logs DISABLE TRIGGER audit_logs_no_update_delete"))
    db.execute(text(sql))
    db.execute(text("ALTER TABLE audit_logs ENABLE TRIGGER audit_logs_no_update_delete"))


def test_entries_are_chained(db: Session):
    a, b, c = _add(db)
    assert (b.seq, c.seq) == (a.seq + 1, a.seq + 2)
    assert b.prev_hash == a.row_hash and c.prev_hash == b.row_hash
    assert len(c.row_hash) == 64
    report = audit.verify_chain(db)
    assert report.intact, report.problems
    assert report.last_seq == c.seq and report.last_hash == c.row_hash


def test_client_cannot_choose_hashes(db: Session):
    db.execute(
        text(
            "INSERT INTO audit_logs (actor_label, action, entity_type, seq, prev_hash, row_hash) "
            "VALUES ('x', 'test', 'chaine', 999999, :h, :h)"
        ),
        {"h": "f" * 64},
    )
    row = db.execute(text("SELECT seq, row_hash FROM audit_logs ORDER BY seq DESC LIMIT 1")).one()
    assert row.seq != 999999 and row.row_hash != "f" * 64
    assert audit.verify_chain(db).intact


def test_modified_entry_is_detected(db: Session):
    _, b, _ = _add(db)
    _tamper(db, f"UPDATE audit_logs SET actor_label = 'quelqu''un d''autre' WHERE id = {b.id}")
    report = audit.verify_chain(db)
    assert not report.intact
    assert f"Entrée {b.seq} : contenu modifié après enregistrement" in report.problems


def test_deleted_entry_is_detected(db: Session):
    _, b, _ = _add(db)
    _tamper(db, f"DELETE FROM audit_logs WHERE id = {b.id}")
    report = audit.verify_chain(db)
    assert f"Entrées {b.seq} à {b.seq} manquantes" in report.problems


def test_update_delete_truncate_refused(db: Session):
    (a,) = _add(db, 1)
    for sql in (
        f"UPDATE audit_logs SET action = 'x' WHERE id = {a.id}",
        f"DELETE FROM audit_logs WHERE id = {a.id}",
        "TRUNCATE audit_logs",
    ):
        with pytest.raises(Exception, match="ajout seul"), db.begin_nested():
            db.execute(text(sql))


def test_verification_endpoint(client, as_admin):
    r = client.get("/api/v1/admin/audit/verification", headers=as_admin)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["intact"] is True and body["problems"] == []
    assert body["entries"] >= 0


def test_verification_requires_audit_permission(client, as_delegate):
    r = client.get("/api/v1/admin/audit/verification", headers=as_delegate)
    assert r.status_code == 403


@pytest.fixture
def app_conn(engine):
    """Connexion avec le compte restreint, créé par la migration de la session de test."""
    s = get_settings()
    url = make_url(s.database_url).set(
        drivername="postgresql", username=s.app_db_user, password=os.environ["APP_DB_PASSWORD"]
    )
    conn = psycopg.connect(url.render_as_string(hide_password=False))
    yield conn
    conn.rollback()
    conn.close()


def _refused(conn: psycopg.Connection, sql: str) -> str:
    with conn.transaction(force_rollback=True), pytest.raises(psycopg.Error) as exc:
        conn.execute(sql)
    return str(exc.value)


def test_app_account_can_use_data(app_conn):
    with app_conn.transaction(force_rollback=True):
        assert app_conn.execute("SELECT count(*) FROM teams").fetchone()[0] > 0
        app_conn.execute("UPDATE teams SET name = name")
        app_conn.execute(
            "INSERT INTO audit_logs (actor_label, action, entity_type) VALUES ('a', 'b', 'c')"
        )


@pytest.mark.parametrize(
    "sql",
    [
        "UPDATE audit_logs SET action = 'x'",
        "DELETE FROM audit_logs",
        "TRUNCATE audit_logs",
        "ALTER TABLE audit_logs DISABLE TRIGGER audit_logs_no_update_delete",
        "DROP TABLE audit_logs",
        "CREATE TABLE intrus (id int)",
        "SELECT * FROM alembic_version",
    ],
)
def test_app_account_cannot_alter_structure_or_journal(app_conn, sql):
    msg = _refused(app_conn, sql)
    assert "permission" in msg or "owner" in msg or "propriétaire" in msg or "droit" in msg

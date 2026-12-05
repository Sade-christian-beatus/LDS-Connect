"""Écriture du journal d'audit, dans la même transaction que la modification auditée."""

from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from enum import Enum
from typing import Any
from uuid import UUID

from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

from lds_api.models import AuditLog

# Champs jamais recopiés en clair dans le journal
SENSITIVE_FIELDS = {"cnib_number", "phone", "password_hash", "token"}


def _jsonable(value: Any) -> Any:
    if isinstance(value, UUID | Decimal):
        return str(value)
    if isinstance(value, date | datetime):
        return value.isoformat()
    if isinstance(value, Enum):
        return value.value
    if isinstance(value, list | tuple):
        return [_jsonable(v) for v in value]
    if isinstance(value, dict):
        return {k: _jsonable(v) for k, v in value.items()}
    return value


def diff(obj: Any) -> dict[str, list[Any]]:
    """Différence {champ: [avant, après]} des attributs modifiés d'un objet (avant flush)."""
    changes: dict[str, list[Any]] = {}
    state = inspect(obj)
    for attr in state.mapper.column_attrs:
        hist = state.attrs[attr.key].history
        if not hist.has_changes():
            continue
        before = hist.deleted[0] if hist.deleted else None
        after = hist.added[0] if hist.added else None
        if attr.key in SENSITIVE_FIELDS:
            changes[attr.key] = ["***", "***"]
        else:
            changes[attr.key] = [_jsonable(before), _jsonable(after)]
    return changes


def snapshot(obj: Any) -> dict[str, Any]:
    """Valeurs de toutes les colonnes (pour une création ou une suppression)."""
    state = inspect(obj)
    return {
        a.key: "***" if a.key in SENSITIVE_FIELDS else _jsonable(getattr(obj, a.key))
        for a in state.mapper.column_attrs
    }


def record(
    db: Session,
    actor: Any,
    action: str,
    entity_type: str,
    entity_id: Any = None,
    changes: dict[str, Any] | None = None,
) -> AuditLog:
    """`actor` : un deps.Actor, ou None pour une action système."""
    entry = AuditLog(
        actor_user_id=getattr(actor, "id", None),
        actor_label=getattr(actor, "label", "système"),
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        changes=_jsonable(changes) if changes else None,
        ip_address=getattr(actor, "ip", None),
        request_id=getattr(actor, "request_id", None),
    )
    db.add(entry)
    return entry


GENESIS = "0" * 64


@dataclass
class ChainReport:
    """Résultat de la vérification du journal."""

    entries: int
    last_seq: int | None
    last_hash: str | None
    problems: list[str]

    @property
    def intact(self) -> bool:
        return not self.problems


def verify_chain(db: Session, max_problems: int = 20) -> ChainReport:
    """Recalcule toutes les empreintes et vérifie que chaque ligne suit la précédente.

    Une ligne modifiée a une empreinte qui ne correspond plus ; une ligne effacée laisse un
    trou dans la numérotation et casse le lien de la suivante. L'empreinte de la dernière
    ligne sert d'ancre : notée à part, elle permet aussi de détecter des lignes retirées à la
    fin du journal.
    """
    rows = db.execute(
        text(
            "SELECT seq, prev_hash, row_hash, audit_logs_hash(prev_hash, a) AS expected "
            "FROM audit_logs a ORDER BY seq"
        )
    )
    problems: list[str] = []
    n = 0
    prev_seq, prev_hash = 0, GENESIS
    for seq, prev, row_hash, expected in rows:
        n += 1
        if len(problems) >= max_problems:
            continue
        if seq != prev_seq + 1:
            problems.append(f"Entrées {prev_seq + 1} à {seq - 1} manquantes")
        elif prev != prev_hash:
            problems.append(f"Entrée {seq} : lien avec l'entrée précédente rompu")
        if row_hash != expected:
            problems.append(f"Entrée {seq} : contenu modifié après enregistrement")
        prev_seq, prev_hash = seq, row_hash
    return ChainReport(
        entries=n,
        last_seq=prev_seq or None,
        last_hash=prev_hash if n else None,
        problems=problems,
    )

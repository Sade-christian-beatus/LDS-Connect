"""Préparation d'une démonstration : refusée en production ; effectifs complétés."""

import pytest
from sqlalchemy import select

from lds_api.core.config import get_settings
from lds_api.core.errors import BusinessError
from lds_api.models import SquadMembership
from lds_api.models.enums import MembershipStatus
from lds_api.services import demo


def test_refusee_en_production(monkeypatch):
    monkeypatch.setattr(get_settings(), "environment", "production")
    with pytest.raises(BusinessError):
        demo._guard()


def test_effectifs_completes_numero_et_licence(db, seeded):
    m = db.scalar(
        select(SquadMembership).where(
            SquadMembership.kind == "player", SquadMembership.status == MembershipStatus.ACTIVE
        )
    )
    m.shirt_number = None
    db.flush()
    lines: list[str] = []
    demo.complete_squads(db, lines.append)
    db.refresh(m)
    assert m.shirt_number is not None
    assert m.licence is not None
    assert lines and lines[0].startswith("Effectifs")

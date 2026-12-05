import uuid
from datetime import date

import pytest

from lds_api.domain.eligibility import add_months, age_on, is_local

REGION = uuid.uuid4()
OTHER = uuid.uuid4()


@pytest.mark.parametrize(
    ("birth", "ref", "expected"),
    [
        (date(2010, 1, 1), date(2027, 1, 1), 17),
        (date(2010, 1, 2), date(2027, 1, 1), 16),
        (date(2008, 2, 29), date(2027, 2, 28), 18),
        (date(2008, 2, 29), date(2027, 3, 1), 19),
    ],
)
def test_age_on(birth, ref, expected):
    assert age_on(birth, ref) == expected


def test_add_months_end_of_month():
    assert add_months(date(2026, 8, 31), 6) == date(2027, 2, 28)
    assert add_months(date(2026, 7, 15), 6) == date(2027, 1, 15)


@pytest.mark.parametrize(
    ("since", "region", "expected"),
    [
        (date(2026, 7, 1), REGION, True),  # exactement 6 mois
        (date(2026, 7, 2), REGION, False),  # un jour de moins
        (date(2020, 1, 1), REGION, True),
        (date(2020, 1, 1), OTHER, False),  # autre région
        (None, REGION, False),
    ],
)
def test_is_local(since, region, expected):
    assert (
        is_local(
            residence_region_id=region,
            residence_since=since,
            residence_verified=True,
            team_region_id=REGION,
            on=date(2027, 1, 1),
            min_months=6,
        )
        is expected
    )


def test_unverified_residence_is_not_local():
    assert (
        is_local(
            residence_region_id=REGION,
            residence_since=date(2020, 1, 1),
            residence_verified=False,
            team_region_id=REGION,
            on=date(2027, 1, 1),
            min_months=6,
        )
        is False
    )


def test_unknown_birth_date():
    from lds_api.domain.eligibility import age_or_none, is_minor

    assert age_or_none(None, date(2027, 1, 1)) is None
    assert age_or_none(date(2000, 1, 1), date(2027, 1, 1)) == 27
    # Date inconnue : traité comme mineur, par prudence
    assert is_minor(None, date(2027, 1, 1)) is True
    assert is_minor(date(2000, 1, 1), date(2027, 1, 1)) is False


def test_squad_rules_ignore_unknown_ages_for_quotas():
    from lds_api.domain.squad_rules import SquadRules, check_squad

    rules = SquadRules(30, 10, min_age=16, youth_age_limit=21, min_youth_players=2)
    checks = {c.code: c for c in check_squad([18, None, None, 25], 3, rules)}
    assert checks["max_players"].detail == "4 joueur(s) inscrit(s)"
    assert checks["youth_quota"].ok is False  # une date inconnue ne prouve pas la jeunesse
    assert checks["min_age"].ok is True

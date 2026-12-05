"""Actualités rédigées : brouillon, publication, programmation, « À la une », droits, audit."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import select

from lds_api.models import AuditLog, Team

ADMIN = "/api/v1/admin/news"


def _create(client, headers, **kw):
    body = {"title": "Report de la 3e journée", "summary": "Les matchs sont décalés d'une semaine."}
    body.update(kw)
    r = client.post(ADMIN, json=body, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


def _public_slugs(client, **params):
    r = client.get("/api/v1/news", params=params)
    assert r.status_code == 200, r.text
    return [a["slug"] for a in r.json()]


def test_draft_is_private_until_published(client, as_admin):
    a = _create(client, as_admin, body="Premier paragraphe.\r\n\r\n\r\n\r\nSecond paragraphe.  ")
    assert a["status"] == "draft" and a["published_at"] is None
    assert a["slug"] == "report-de-la-3e-journee"
    assert a["body"] == "Premier paragraphe.\n\nSecond paragraphe."
    assert a["slug"] not in _public_slugs(client)
    assert client.get(f"/api/v1/news/{a['slug']}").status_code == 404

    r = client.patch(f"{ADMIN}/{a['id']}", json={"status": "published"}, headers=as_admin)
    assert r.status_code == 200, r.text
    assert r.json()["published_at"] is not None
    assert a["slug"] in _public_slugs(client)
    pub = client.get(f"/api/v1/news/{a['slug']}").json()
    assert pub["title"] == "Report de la 3e journée" and "status" not in pub


def test_scheduled_article_waits_for_its_date(client, as_admin):
    later = (datetime.now(UTC) + timedelta(days=2)).isoformat()
    a = _create(client, as_admin, status="published", published_at=later, title="Programmé")
    assert a["slug"] not in _public_slugs(client)


def test_pinned_first_then_most_recent(client, as_admin):
    old = (datetime.now(UTC) - timedelta(days=3)).isoformat()
    pinned = _create(
        client, as_admin, title="À la une", status="published", published_at=old, pinned=True
    )
    recent = _create(client, as_admin, title="Récent", status="published")
    slugs = _public_slugs(client)
    assert slugs.index(pinned["slug"]) < slugs.index(recent["slug"])


def test_slug_is_unique_and_stable_once_published(client, as_admin):
    a = _create(client, as_admin, title="Communiqué", status="published")
    b = _create(client, as_admin, title="Communiqué")
    assert b["slug"] == "communique-2"
    r = client.patch(f"{ADMIN}/{a['id']}", json={"title": "Communiqué corrigé"}, headers=as_admin)
    assert r.json()["slug"] == a["slug"]
    r = client.patch(f"{ADMIN}/{b['id']}", json={"title": "Autre titre"}, headers=as_admin)
    assert r.json()["slug"] == "autre-titre"


def test_team_filter_and_unknown_team(client, as_admin, db):
    team = db.scalars(select(Team).order_by(Team.name)).first()
    a = _create(client, as_admin, title="Vie du club", team_id=str(team.id), status="published")
    assert a["team"]["slug"] == team.slug
    assert _public_slugs(client, team=team.slug) == [a["slug"]]
    assert _public_slugs(client, team="inconnue") == []
    r = client.post(
        ADMIN,
        json={"title": "Erreur", "summary": "Équipe inconnue", "team_id": str(a["id"])},
        headers=as_admin,
    )
    assert r.status_code == 422


def test_only_news_managers(client, as_club, as_delegate):
    for h in (as_club, as_delegate):
        assert client.get(ADMIN, headers=h).status_code == 403
        r = client.post(ADMIN, json={"title": "Non", "summary": "Pas autorisé"}, headers=h)
        assert r.status_code == 403
    assert client.get(ADMIN).status_code == 401


def test_changes_are_audited_and_delete(client, as_admin, db):
    a = _create(client, as_admin)
    client.patch(f"{ADMIN}/{a['id']}", json={"status": "published"}, headers=as_admin)
    assert client.delete(f"{ADMIN}/{a['id']}", headers=as_admin).status_code == 204
    actions = list(
        db.scalars(
            select(AuditLog.action)
            .where(AuditLog.entity_type == "news", AuditLog.entity_id == a["id"])
            .order_by(AuditLog.seq)
        )
    )
    assert actions == ["create", "update", "delete"]
    assert client.get(f"{ADMIN}/{a['id']}", headers=as_admin).status_code == 404

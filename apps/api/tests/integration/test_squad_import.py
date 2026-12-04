"""Import des effectifs réels depuis un CSV (commande `import-players`).

Les données ci-dessous sont fictives : le vrai fichier des sélections régionales reste hors
du dépôt (numéros de CNIB, joueurs mineurs).
"""

from sqlalchemy import select

from lds_api.models import Person, SquadMembership, Team
from lds_api.models.enums import MembershipStatus
from lds_api.services import squad_import

COLUMNS = (
    "equipe;liste;ordre;poste_communique;poste;nom;prenoms;date_naissance;commune;cnib;"
    "cnib_delivree;remarque"
)
SKS = "Société Kâmdé Sports"
NANDO = "Nando Bõn-yẽesã"
USK = "Union Sportive des Koulsé"


def _row(team, liste, n, poste, nom, prenoms, born="", commune="", cnib="", note=""):
    cells = [team, liste, str(n), "poste", poste, nom, prenoms, born, commune, cnib, "", note]
    return ";".join(cells)


def _csv(*lines: str) -> bytes:
    return (COLUMNS + "\n" + "\n".join(lines) + "\n").encode()


def _active_players(db, team: Team) -> list[SquadMembership]:
    return list(
        db.scalars(
            select(SquadMembership).where(
                SquadMembership.team_id == team.id,
                SquadMembership.kind == "player",
                SquadMembership.status == MembershipStatus.ACTIVE,
            )
        )
    )


def _team(db, name: str) -> Team:
    return db.scalar(select(Team).where(Team.name == name))


def test_essai_a_blanc_ne_modifie_rien(db, seeded):
    sks = _team(db, SKS)
    before = len(_active_players(db, sks))
    lines, released = squad_import.import_players(
        db,
        None,
        _csv(_row(SKS, "selection", 1, "GK", "TESTÉ", "A Paul", "10/05/2004", "", "Z99000001")),
        dry_run=True,
        replace_fictitious=True,
    )
    assert [x.status for x in lines] == ["à importer"]
    assert released == {}
    assert len(_active_players(db, sks)) == before


def test_import_remplace_les_fictifs_sans_jamais_importer_la_cnib(db, seeded):
    data = _csv(
        _row(SKS, "selection", 1, "GK", "TESTÉ", "A Paul", "10/05/2004", "Ziniaré", "Z99000001"),
        _row(SKS, "selection", 2, "MF", "N'DIAYE", "Ali", "", "Ziniaré", "Z99000002", "Né en 2003"),
        _row(SKS, "attente", 1, "DF", "ATTENTE", "Bruno", "01/01/2001", "Ziniaré", "Z99000003"),
        _row(USK, "selection", 1, "FW", "SANSDATE", "Issa", "", "", "Z99000004"),
    )
    lines, released = squad_import.import_players(db, None, data, replace_fictitious=True)
    by_name = {x.name: x for x in lines}
    assert by_name["TESTÉ A Paul"].status == "importé"
    assert by_name["N'DIAYE Ali"].reason == "date de naissance absente ou incomplète"
    assert by_name["ATTENTE Bruno"].reason == "liste d'attente"

    # SKS reçoit un vrai joueur : ses 30 joueurs fictifs sont retirés de l'effectif
    assert released == {SKS: 30}
    sks = _active_players(db, _team(db, SKS))
    assert len(sks) == 1
    person = db.get(Person, sks[0].person_id)
    identity = (person.last_name, person.display_name, person.birth_place)
    assert identity == ("Testé", "A. Testé", "Ziniaré")
    # La CNIB du fichier est ignorée : elle se saisit à l'écran, au moment de la licence
    assert person.cnib_number is None and person.cnib_index is None

    # L'USK ne reçoit personne : son effectif de démonstration reste intact
    assert len(_active_players(db, _team(db, USK))) == 30


def test_relancer_l_import_ne_cree_pas_de_doublon(db, seeded):
    data = _csv(
        _row(NANDO, "selection", 1, "GK", "UN", "Abel", "01/01/2000", "Koudougou", "Z99000010"),
        _row(NANDO, "selection", 2, "GK", "DEUX", "Basile", "01/01/2001", "Koudougou", "Z99000010"),
    )
    first, _ = squad_import.import_players(db, None, data, replace_fictitious=True)
    assert [x.status for x in first] == ["importé", "importé"]  # même CNIB : sans effet
    again, _ = squad_import.import_players(db, None, data, replace_fictitious=True)
    assert [x.reason for x in again] == ["déjà dans l'effectif"] * 2
    assert len(_active_players(db, _team(db, NANDO))) == 2

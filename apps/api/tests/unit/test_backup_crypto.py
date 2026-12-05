"""Sécurité B : sauvegardes chiffrées pour la clé de la Ligue, illisibles sans elle."""

import io
import os

import pytest

from lds_api.cli import main
from lds_api.core.backup_crypto import (
    CHUNK,
    BackupCryptoError,
    decrypt_stream,
    encrypt_stream,
    generate_keypair,
    load_private_key,
    load_public_key,
)

PASS = "phrase secrète de test"


@pytest.fixture(scope="module")
def keys():
    public, pem = generate_keypair(PASS)
    return load_public_key(public), load_private_key(pem, PASS)


def _seal(data: bytes, pub) -> bytes:
    out = io.BytesIO()
    assert encrypt_stream(io.BytesIO(data), out, pub) == len(data)
    return out.getvalue()


def _open(blob: bytes, key) -> bytes:
    out = io.BytesIO()
    decrypt_stream(io.BytesIO(blob), out, key)
    return out.getvalue()


@pytest.mark.parametrize("size", [0, 1, CHUNK - 1, CHUNK, CHUNK + 1, 2 * CHUNK + 7])
def test_round_trip(keys, size):
    pub, key = keys
    data = os.urandom(size)
    blob = _seal(data, pub)
    if size >= 16:  # un octet isolé peut apparaître par hasard dans le chiffré
        assert data[:64] not in blob
    assert _open(blob, key) == data


def test_each_backup_is_different(keys):
    pub, _ = keys
    assert _seal(b"meme contenu", pub) != _seal(b"meme contenu", pub)


def test_wrong_key_refused(keys):
    pub, _ = keys
    _, other_pem = generate_keypair("une autre phrase secrète")
    with pytest.raises(BackupCryptoError, match="autre clé"):
        _open(_seal(b"donnees", pub), load_private_key(other_pem, "une autre phrase secrète"))


def test_wrong_passphrase_refused():
    _, pem = generate_keypair(PASS)
    with pytest.raises(BackupCryptoError, match="phrase secrète"):
        load_private_key(pem, "mauvaise phrase secrète")


def test_private_key_file_is_encrypted():
    _, pem = generate_keypair(PASS)
    assert b"ENCRYPTED PRIVATE KEY" in pem


def test_short_passphrase_refused():
    with pytest.raises(ValueError, match="12 caractères"):
        generate_keypair("court")


def test_modified_byte_detected(keys):
    pub, key = keys
    blob = bytearray(_seal(os.urandom(5000), pub))
    blob[-20] ^= 1
    with pytest.raises(BackupCryptoError, match="modifiée"):
        _open(bytes(blob), key)


def test_truncation_detected(keys):
    """Un bloc entier retiré à la fin : la sauvegarde paraît valide jusque-là, mais incomplète."""
    pub, key = keys
    blob = _seal(os.urandom(2 * CHUNK + 10), pub)
    last_block = 4 + 10 + 16
    with pytest.raises(BackupCryptoError, match="incomplète"):
        _open(blob[:-last_block], key)


def test_extra_data_detected(keys):
    pub, key = keys
    with pytest.raises(BackupCryptoError, match="en trop"):
        _open(_seal(b"abc", pub) + b"x", key)


def test_not_a_backup(keys):
    _, key = keys
    with pytest.raises(BackupCryptoError, match="pas une sauvegarde"):
        _open(b"PGDMP plain dump", key)


def test_invalid_public_key():
    with pytest.raises(BackupCryptoError, match="BACKUP_PUBLIC_KEY"):
        load_public_key("pas-une-cle")


def test_cli_keygen_encrypt_decrypt(tmp_path, monkeypatch, capsys):
    monkeypatch.setenv("BACKUP_KEY_PASSPHRASE", PASS)
    key_file = tmp_path / "lds.key"
    main(["backup-keygen", "--out", str(key_file)])
    out = capsys.readouterr().out.splitlines()
    line = next(x for x in out if x.startswith("BACKUP_PUBLIC_KEY="))
    assert oct(key_file.stat().st_mode & 0o777) == "0o600"
    blob = _seal(b"sauvegarde", load_public_key(line.split("=", 1)[1]))
    enc = tmp_path / "lds.dump.enc"
    enc.write_bytes(blob)
    main(["backup-decrypt", "--key", str(key_file), "--file", str(enc), "--check"])
    assert "intacte" in capsys.readouterr().err
    with pytest.raises(SystemExit, match="existe déjà"):
        main(["backup-keygen", "--out", str(key_file)])

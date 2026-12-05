"""Chiffrement des sauvegardes (sécurité B).

Les sauvegardes sont chiffrées pour un destinataire : le serveur n'a que la **clé publique**
(`BACKUP_PUBLIC_KEY`) et peut chiffrer, jamais déchiffrer. La clé privée, protégée par une
phrase secrète, reste chez la Ligue, hors du serveur (coffre, clé USB). Une sauvegarde volée
sur le serveur ou chez un hébergeur est donc illisible.

Format (version 1), lu et écrit par flux, sans jamais écrire de copie en clair sur le disque :

    en-tête  : « LDSBAK1\\n » || empreinte de la clé publique (8) || clé éphémère X25519 (32)
    blocs    : longueur (4, gros-boutiste) || AES-256-GCM(bloc ≤ 1 Mio)

La clé de chiffrement est dérivée (HKDF-SHA256) de l'échange X25519 entre la clé éphémère et
la clé du destinataire. Chaque bloc a un nonce = numéro de bloc (8) || drapeau « dernier
bloc » (1) || 0 (3), et l'en-tête comme données associées : un bloc modifié, retiré, déplacé
ou une sauvegarde tronquée est détecté au déchiffrement.
"""

import base64
import hashlib
import struct
from typing import BinaryIO

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric.x25519 import X25519PrivateKey, X25519PublicKey
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

MAGIC = b"LDSBAK1\n"
CHUNK = 1024 * 1024
_HEADER_LEN = len(MAGIC) + 8 + 32
_TAG = 16


class BackupCryptoError(Exception):
    """Sauvegarde illisible : mauvaise clé, fichier modifié ou incomplet."""


def generate_keypair(passphrase: str) -> tuple[str, bytes]:
    """Nouvelle paire : (clé publique en base64 pour le serveur, clé privée PEM chiffrée)."""
    if len(passphrase) < 12:
        raise ValueError("La phrase secrète doit compter au moins 12 caractères")
    key = X25519PrivateKey.generate()
    pem = key.private_bytes(
        serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8,
        serialization.BestAvailableEncryption(passphrase.encode()),
    )
    return public_key_text(key.public_key()), pem


def public_key_text(pub: X25519PublicKey) -> str:
    return base64.b64encode(pub.public_bytes_raw()).decode()


def load_public_key(text: str) -> X25519PublicKey:
    try:
        raw = base64.b64decode(text.strip(), validate=True)
        return X25519PublicKey.from_public_bytes(raw)
    except (ValueError, TypeError) as e:
        raise BackupCryptoError("BACKUP_PUBLIC_KEY invalide (32 octets en base64 attendus)") from e


def load_private_key(pem: bytes, passphrase: str) -> X25519PrivateKey:
    try:
        key = serialization.load_pem_private_key(pem, passphrase.encode())
    except (ValueError, TypeError) as e:
        raise BackupCryptoError("Clé privée illisible ou phrase secrète incorrecte") from e
    if not isinstance(key, X25519PrivateKey):
        raise BackupCryptoError("Ce fichier n'est pas une clé de sauvegarde LDS")
    return key


def fingerprint(pub: X25519PublicKey) -> bytes:
    return hashlib.sha256(pub.public_bytes_raw()).digest()[:8]


def _derive(shared: bytes, header: bytes) -> AESGCM:
    key = HKDF(hashes.SHA256(), 32, salt=header, info=b"lds-backup-v1").derive(shared)
    return AESGCM(key)


def _nonce(index: int, last: bool) -> bytes:
    return struct.pack(">QB", index, 1 if last else 0) + b"\x00\x00\x00"


def _read_full(src: BinaryIO, n: int) -> bytes:
    buf = b""
    while len(buf) < n:
        part = src.read(n - len(buf))
        if not part:
            break
        buf += part
    return buf


def encrypt_stream(src: BinaryIO, dst: BinaryIO, recipient: X25519PublicKey) -> int:
    """Chiffre `src` vers `dst`. Retourne le nombre d'octets en clair lus."""
    eph = X25519PrivateKey.generate()
    header = MAGIC + fingerprint(recipient) + eph.public_key().public_bytes_raw()
    aead = _derive(eph.exchange(recipient), header)
    dst.write(header)
    total, index = 0, 0
    current = _read_full(src, CHUNK)
    while True:
        following = _read_full(src, CHUNK) if len(current) == CHUNK else b""
        last = not following
        sealed = aead.encrypt(_nonce(index, last), current, header)
        dst.write(struct.pack(">I", len(sealed)) + sealed)
        total += len(current)
        if last:
            return total
        current, index = following, index + 1


def decrypt_stream(src: BinaryIO, dst: BinaryIO | None, key: X25519PrivateKey) -> int:
    """Déchiffre `src` vers `dst` (ou vérifie seulement si `dst` est None).

    Retourne le nombre d'octets en clair. Lève BackupCryptoError à la moindre altération.
    """
    header = _read_full(src, _HEADER_LEN)
    if len(header) < _HEADER_LEN or not header.startswith(MAGIC):
        raise BackupCryptoError("Ce fichier n'est pas une sauvegarde chiffrée LDS")
    if header[len(MAGIC) : len(MAGIC) + 8] != fingerprint(key.public_key()):
        raise BackupCryptoError("Sauvegarde chiffrée pour une autre clé que celle fournie")
    eph = X25519PublicKey.from_public_bytes(header[-32:])
    aead = _derive(key.exchange(eph), header)
    total, index = 0, 0
    while True:
        size = _read_full(src, 4)
        if len(size) < 4:
            raise BackupCryptoError("Sauvegarde incomplète (fin du fichier manquante)")
        (n,) = struct.unpack(">I", size)
        if n < _TAG or n > CHUNK + _TAG:
            raise BackupCryptoError(f"Bloc {index} invalide")
        sealed = _read_full(src, n)
        if len(sealed) < n:
            raise BackupCryptoError("Sauvegarde incomplète (bloc tronqué)")
        plain = None
        for last in (False, True):
            try:
                plain = aead.decrypt(_nonce(index, last), sealed, header)
                break
            except InvalidTag:
                continue
        if plain is None:
            raise BackupCryptoError(f"Sauvegarde modifiée ou mauvaise clé (bloc {index})")
        if dst is not None:
            dst.write(plain)
        total += len(plain)
        if last:
            if src.read(1):
                raise BackupCryptoError("Données en trop après la fin de la sauvegarde")
            return total
        index += 1

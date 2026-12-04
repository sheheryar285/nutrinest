"""Password hashing and JSON Web Tokens (JWT).

Passwords: we never store the password itself, only an Argon2 hash. Argon2 is
deliberately slow and memory-hard, so stolen hashes are expensive to crack.

Tokens: after login, the server signs a small JSON payload {"sub": user_id,
"exp": expiry} with a secret key. The browser sends it back in the
`Authorization: Bearer <token>` header. Anyone can *read* a JWT, but nobody can
*change* it without the secret, so the server can trust the user id inside it.
"""

from datetime import UTC, datetime, timedelta

import jwt
from pwdlib import PasswordHash

from app.core.config import settings

password_hasher = PasswordHash.recommended()  # Argon2id


def hash_password(plain_password: str) -> str:
    return password_hasher.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return password_hasher.verify(plain_password, hashed_password)


def create_access_token(user_id: int, role: str) -> str:
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "role": role,
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_expire_minutes),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict | None:
    """Return the token payload, or None if it is invalid or expired."""
    try:
        return jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    except jwt.PyJWTError:
        return None

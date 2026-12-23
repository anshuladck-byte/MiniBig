
import os
import secrets
from contextlib import closing

from database import get_connection
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from datetime import datetime, timedelta, timezone
from pwdlib import PasswordHash


# Password hashing using Argon2
password_hash = PasswordHash.recommended()

# JWT configuration
SECRET_KEY = os.getenv("SECRET_KEY") or secrets.token_urlsafe(48)

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60
security = HTTPBearer()


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(
    plain_password: str,
    hashed_password: str
) -> bool:
    return password_hash.verify(
        plain_password,
        hashed_password
    )


def create_access_token(student_id: int) -> str:
    expire = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    payload = {
        "sub": f"student:{student_id}",
        "exp": expire
    }

    return jwt.encode(
        payload,
        SECRET_KEY,
        algorithm=ALGORITHM
    )

def verify_access_token(token: str) -> str | None:
    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        subject = payload.get("sub", "")
        prefix, _, student_id = subject.partition(":")
        if prefix == "student" and student_id.isascii() and student_id.isdecimal():
            return student_id
        return None

    except jwt.InvalidTokenError:
        return None


def require_student_id(credentials: HTTPAuthorizationCredentials = Depends(security)) -> int:
    student_id = verify_access_token(credentials.credentials)
    if not student_id or len(student_id) > 19 or int(student_id) > 2**63 - 1:
        raise HTTPException(401, "Invalid or expired token")
    with closing(get_connection()) as db:
        if db.execute("SELECT 1 FROM students WHERE id = ?", (int(student_id),)).fetchone() is None:
            raise HTTPException(401, "Account no longer exists")
    return int(student_id)

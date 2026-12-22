
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints


class RegistrationEmail(BaseModel):
    email: Annotated[str, StringConstraints(strip_whitespace=True, max_length=254, pattern=r"^[A-Za-z0-9.!#$%&'*+/=?^`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$")]


class StudentRegister(RegistrationEmail):
    full_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]
    usn: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=30)]
    password: str = Field(min_length=8, max_length=128)
    verification_id: str = Field(pattern=r"^[A-Za-z0-9_-]{32}$")
    email_code: str = Field(pattern=r"^[0-9]{6}$")
    phone: str | None = Field(default=None, pattern=r"^[0-9]{10,15}$")
    branch: str | None = None
    semester: int | None = Field(default=None, ge=1, le=8)
    section: str | None = None


class StudentLogin(BaseModel):
    usn: str
    password: str

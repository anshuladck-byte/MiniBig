
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator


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


class ProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    display_name: str | None = Field(None, max_length=100)
    branch: str | None = Field(None, max_length=100)
    semester: int | None = Field(None, strict=True, ge=1, le=8)
    section: str | None = Field(None, max_length=12)
    phone: str | None = Field(None, pattern=r"^[0-9]{10,15}$")
    headline: str | None = Field(None, max_length=100)
    bio: str | None = Field(None, max_length=500)
    looking_for: str | None = Field(None, max_length=180)
    skills: list[Annotated[str, StringConstraints(min_length=1, max_length=32)]] = Field(
        default_factory=list, max_length=12
    )

    @field_validator("skills")
    @classmethod
    def unique_skills(cls, skills):
        if len({s.casefold() for s in skills}) != len(skills):
            raise ValueError("Each skill must be unique")
        return skills


class StudentLogin(BaseModel):
    usn: str
    password: str

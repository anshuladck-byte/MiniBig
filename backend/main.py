
import hmac
import json
import logging
import secrets
import sqlite3
from contextlib import closing
from time import time

from fastapi import FastAPI, HTTPException, Depends, Request
from fastapi.middleware.cors import CORSMiddleware

from database import get_connection, initialize_database
from schemas import ProfileUpdate, RegistrationEmail, StudentRegister, StudentLogin
from registration_email import (
    CODE_LIFETIME, MAX_ATTEMPTS, RESEND_DELAY,
    code_digest, send_registration_code, smtp_settings, verification_secret,
)
from auth import (
    hash_password,
    verify_password,
    create_access_token,
    require_student_id,
)
from tiffins import router as tiffin_router
from payments import router as payment_router
from writing import router as writing_router
from rides import router as rides_router
from tutoring import router as tutoring_router
from resale import router as resale_router
from admin import is_admin, router as admin_router


app = FastAPI(title="Campus Ecosystem API")
app.include_router(tiffin_router)
app.include_router(payment_router)
app.include_router(writing_router)
app.include_router(rides_router)
app.include_router(tutoring_router)
app.include_router(resale_router)
app.include_router(admin_router)
logger = logging.getLogger(__name__)

# Allow the React frontend to communicate with this backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    initialize_database()


@app.get("/")
def home():
    return {"message": "Campus API is running"}


@app.post("/register/email-code")
def request_email_code(address: RegistrationEmail, request: Request):
    try:
        settings = smtp_settings()
        secret = verification_secret()
    except ValueError:
        raise HTTPException(503, "Registration email is unavailable. Please try again later.")

    email = address.email.lower()
    client_host = request.client.host if request.client else "unknown"
    sender_digest = hmac.digest(secret, f"email-send\n{client_host}".encode(), "sha256").hex()
    verification_id = secrets.token_urlsafe(24)
    code = f"{secrets.randbelow(1_000_000):06d}"
    digest = code_digest(secret, email, verification_id, code)

    with closing(get_connection()) as connection, connection:
        connection.execute("BEGIN IMMEDIATE")
        now = int(time())
        connection.execute("DELETE FROM registration_codes WHERE expires_at <= ?", (now,))
        connection.execute("DELETE FROM registration_email_sends WHERE sent_at <= ?", (now - 3600,))
        previous = connection.execute(
            "SELECT expires_at FROM registration_codes WHERE email = ?", (email,)
        ).fetchone()
        if previous and now < previous["expires_at"] - CODE_LIFETIME + RESEND_DELAY:
            raise HTTPException(429, "Please wait a minute before requesting another code.")

        sends = connection.execute(
            "SELECT COUNT(*) FROM registration_email_sends WHERE sender_digest = ?", (sender_digest,)
        ).fetchone()[0]
        if sends >= 20:
            raise HTTPException(429, "Too many code requests. Please try again later.")

        connection.execute(
            """
            INSERT INTO registration_codes (email, verification_id, code_digest, expires_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(email) DO UPDATE SET
                verification_id = excluded.verification_id,
                code_digest = excluded.code_digest,
                expires_at = excluded.expires_at,
                failed_attempts = 0
            """,
            (email, verification_id, digest, now + CODE_LIFETIME),
        )
        connection.execute(
            "INSERT INTO registration_email_sends (sender_digest, sent_at) VALUES (?, ?)",
            (sender_digest, now),
        )

    try:
        send_registration_code(settings, email, code)
    except (OSError, ValueError) as error:
        logger.warning("Registration email delivery failed (%s)", type(error).__name__)
        raise HTTPException(503, "Could not send the code. Please try again in a minute.")

    return {"verification_id": verification_id, "resend_after": RESEND_DELAY}


@app.post("/register")
def register_student(student: StudentRegister):
    try:
        secret = verification_secret()
    except ValueError:
        raise HTTPException(503, "Registration email is unavailable. Please try again later.")

    email = student.email.lower()
    with closing(get_connection()) as connection, connection:
        connection.execute("BEGIN IMMEDIATE")
        verification = connection.execute(
            """
            SELECT code_digest, expires_at, failed_attempts
            FROM registration_codes WHERE email = ? AND verification_id = ?
            """,
            (email, student.verification_id),
        ).fetchone()
        if not verification or verification["expires_at"] <= int(time()):
            raise HTTPException(400, "This code expired or was replaced. Request a new code.")
        if verification["failed_attempts"] >= MAX_ATTEMPTS:
            raise HTTPException(429, "Too many incorrect attempts. Request a new code.")
        digest = code_digest(secret, email, student.verification_id, student.email_code)
        if not hmac.compare_digest(verification["code_digest"], digest):
            connection.execute(
                "UPDATE registration_codes SET failed_attempts = failed_attempts + 1 WHERE email = ?",
                (email,),
            )
            connection.commit()
            raise HTTPException(400, "Incorrect verification code.")

        try:
            connection.execute(
                """
                INSERT INTO students (
                    full_name, usn, email, phone, branch, semester, section, password_hash
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    student.full_name,
                    student.usn.upper(),
                    email,
                    # Existing databases require values for optional profile columns.
                    student.phone or "",
                    student.branch or "",
                    student.semester or 0,
                    (student.section or "").strip(),
                    hash_password(student.password),
                ),
            )
        except sqlite3.IntegrityError:
            raise HTTPException(409, "USN or email is already registered")
        connection.execute("DELETE FROM registration_codes WHERE email = ?", (email,))

    return {"message": "Registration successful", "usn": student.usn.upper()}


# STUDENT LOGIN
@app.post("/login")
def login_student(credentials: StudentLogin):

    connection = get_connection()

    try:
        student = connection.execute(
            """
            SELECT * FROM students
            WHERE usn = ? COLLATE NOCASE
            """,
            (credentials.usn.strip(),)
        ).fetchone()

    finally:
        connection.close()

    if not student or not verify_password(
        credentials.password,
        student["password_hash"]
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid USN or password"
        )

    token = create_access_token(student["id"])

    return {
        "message": "Login successful",
        "access_token": token,
        "token_type": "bearer",
        "student": {
            "full_name": student["full_name"],
            "usn": student["usn"],
            "email": student["email"],
            "branch": student["branch"] or None,
            "semester": student["semester"] or None,
            "section": student["section"] or None
        }
    }

# GET LOGGED-IN STUDENT DETAILS
@app.get("/me")
def get_current_student(student_id: int = Depends(require_student_id)):
    connection = get_connection()

    try:
        student = connection.execute(
            """
            SELECT full_name, usn, email, created_at, profile_updated_at,
                   display_name, headline, bio, looking_for, skills,
                   NULLIF(phone, '') AS phone,
                   NULLIF(branch, '') AS branch,
                   NULLIF(semester, 0) AS semester,
                   NULLIF(section, '') AS section
            FROM students
            WHERE id = ?
            """,
            (student_id,)
        ).fetchone()

    finally:
        connection.close()

    if not student:
        raise HTTPException(
            status_code=404,
            detail="Student not found"
        )

    return dict(student, skills=json.loads(student["skills"] or "[]"),
                is_admin=is_admin(student["email"]))


@app.patch("/me")
def update_profile(profile: ProfileUpdate, student_id: int = Depends(require_student_id)):
    # Only the declared profile fields can become column names. Omitted fields stay intact.
    changes = profile.model_dump(exclude_unset=True)
    if changes:
        if "skills" in changes:
            changes["skills"] = json.dumps(changes["skills"])
        for field in ("phone", "branch", "semester", "section"):
            if field in changes and changes[field] is None:
                changes[field] = 0 if field == "semester" else ""
        assignments = ", ".join(f"{field} = ?" for field in changes)
        with closing(get_connection()) as db, db:
            db.execute(
                f"UPDATE students SET {assignments}, profile_updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                (*changes.values(), student_id),
            )
    return get_current_student(student_id)

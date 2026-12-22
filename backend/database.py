
import sqlite3
from pathlib import Path

DATABASE_PATH = Path(__file__).parent / "campus.db"


def get_connection():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    connection = get_connection()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS students (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            full_name TEXT NOT NULL,
            usn TEXT NOT NULL UNIQUE,
            email TEXT NOT NULL UNIQUE,
            phone TEXT NOT NULL,
            branch TEXT NOT NULL,
            semester INTEGER NOT NULL,
            section TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    connection.execute("""
        CREATE TABLE IF NOT EXISTS registration_codes (
            email TEXT PRIMARY KEY,
            verification_id TEXT NOT NULL,
            code_digest TEXT NOT NULL,
            expires_at INTEGER NOT NULL,
            failed_attempts INTEGER NOT NULL DEFAULT 0
        )
    """)
    connection.execute("""
        CREATE TABLE IF NOT EXISTS registration_email_sends (
            sender_digest TEXT NOT NULL,
            sent_at INTEGER NOT NULL
        )
    """)
    connection.execute("""
        CREATE INDEX IF NOT EXISTS registration_email_sends_time
        ON registration_email_sends (sent_at)
    """)

    connection.commit()
    connection.close()

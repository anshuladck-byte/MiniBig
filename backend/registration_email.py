import hmac
import os
import smtplib
import ssl
from email.message import EmailMessage


CODE_LIFETIME = 600
RESEND_DELAY = 60
MAX_ATTEMPTS = 5


def verification_secret():
    secret = os.environ.get("EMAIL_OTP_SECRET", "").encode()
    if len(secret) < 32:
        raise ValueError("EMAIL_OTP_SECRET must be at least 32 bytes")
    return secret


def code_digest(secret, email, verification_id, code):
    return hmac.digest(secret, f"registration\n{email}\n{verification_id}\n{code}".encode(), "sha256").hex()


def smtp_settings():
    host = os.environ.get("SMTP_HOST")
    sender = os.environ.get("SMTP_FROM")
    username = os.environ.get("SMTP_USERNAME")
    password = os.environ.get("SMTP_PASSWORD")
    port = int(os.environ.get("SMTP_PORT", "587"))
    if not host or not sender or bool(username) != bool(password) or not 1 <= port <= 65535:
        raise ValueError("Invalid SMTP settings")
    return host, port, sender, username, password


def send_registration_code(settings, email, code):
    host, port, sender, username, password = settings
    message = EmailMessage()
    message["Subject"] = "Your Campus verification code"
    message["From"] = sender
    message["To"] = email
    message.set_content(
        f"Your Campus registration code is {code}. "
        f"It expires in {CODE_LIFETIME // 60} minutes.\n\n"
        "If you didn't request this code, you can ignore this email."
    )

    context = ssl.create_default_context()
    client = (
        smtplib.SMTP_SSL(host, port, timeout=10, context=context)
        if port == 465
        else smtplib.SMTP(host, port, timeout=10)
    )
    with client:
        if port != 465:
            client.starttls(context=context)
        if username:
            client.login(username, password)
        client.send_message(message)

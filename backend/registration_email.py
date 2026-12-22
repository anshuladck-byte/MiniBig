import hmac
import json
from urllib.request import Request, urlopen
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
    if os.getenv("BREVO_API_KEY"):
        sender_id = os.getenv("BREVO_SENDER_ID", "").strip()
        if sender_id:
            if not sender_id.isdecimal() or int(sender_id) <= 0:
                raise ValueError("Invalid Brevo sender ID")
            sender = {"id": int(sender_id)}
        elif os.getenv("BREVO_FROM", "").strip():
            sender = {"email": os.environ["BREVO_FROM"].strip()}
        else:
            raise ValueError("Missing Brevo sender")
        return {"sender": sender, "key": os.environ["BREVO_API_KEY"].strip()}
    host = os.environ.get("SMTP_HOST")
    sender = os.environ.get("SMTP_FROM")
    username = os.environ.get("SMTP_USERNAME")
    password = os.environ.get("SMTP_PASSWORD")
    port = int(os.environ.get("SMTP_PORT", "587"))
    if not host or not sender or bool(username) != bool(password) or not 1 <= port <= 65535:
        raise ValueError("Invalid SMTP settings")
    return host, port, sender, username, password


def send_registration_code(settings, email, code):
    subject = "Your Campus verification code"
    body = (
        f"Your Campus registration code is {code}. "
        f"It expires in {CODE_LIFETIME // 60} minutes.\n\n"
        "If you didn't request this code, you can ignore this email."
    )

    if isinstance(settings, dict):
        payload = {"sender": settings["sender"],
                   "to": [{"email": email}], "subject": subject, "textContent": body}
        request = Request("https://api.brevo.com/v3/smtp/email",
                          data=json.dumps(payload).encode(),
                          headers={"Content-Type": "application/json", "api-key": settings["key"]})
        with urlopen(request, timeout=10) as response:
            if response.status != 201:
                raise OSError("Email not accepted")
        return

    host, port, sender, username, password = settings
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = sender
    message["To"] = email
    message.set_content(body)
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

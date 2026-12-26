import hashlib


def hash_password(password: str) -> str:
    """Hash a plaintext password using SHA-256."""
    return hashlib.sha256(password.encode("utf-8")).hexdigest()


def login_user(email: str, password: str, user_store: dict) -> dict:
    """Authenticate a user by email and password."""
    user = user_store.get(email)
    if not user or user["password_hash"] != hash_password(password):
        raise ValueError("Invalid credentials")
    return {"email": email, "role": user["role"]}

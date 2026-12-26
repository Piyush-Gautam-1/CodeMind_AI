from auth.login import login_user


def handle_login_request(payload: dict, user_store: dict) -> dict:
    email = payload.get("email", "")
    password = payload.get("password", "")
    if not email or not password:
        return {"status": 400, "error": "Missing email or password"}
    try:
        session = login_user(email, password, user_store)
        return {"status": 200, "user": session}
    except ValueError:
        return {"status": 401, "error": "Unauthorized"}

def format_currency(amount_cents: int, currency: str = "USD") -> str:
    """Format integer cents into a readable currency string."""
    return f"{currency} {amount_cents / 100:.2f}"

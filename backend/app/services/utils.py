import math
import re
import secrets
import unicodedata
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal
from zoneinfo import ZoneInfo

TWO_PLACES = Decimal("0.01")


def money(value: Decimal | int | str) -> Decimal:
    """Round to 2 decimal places the way accountants expect (0.005 → 0.01)."""
    return Decimal(value).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def slugify(text: str) -> str:
    """'Mamra Almonds (Premium)' → 'mamra-almonds-premium'."""
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    text = re.sub(r"[^a-zA-Z0-9]+", "-", text).strip("-").lower()
    return text or "item"


def weight_label(grams: int) -> str:
    """250 → '250g', 1000 → '1kg', 1500 → '1.5kg'."""
    if grams >= 1000:
        kg = grams / 1000
        return f"{kg:g}kg"
    return f"{grams}g"


def generate_order_number() -> str:
    """e.g. NN-261203-7K3QX9: date for humans + random part so numbers are not guessable."""
    alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"  # no 0/O/1/I confusion
    suffix = "".join(secrets.choice(alphabet) for _ in range(6))
    return f"NN-{datetime.now(ZoneInfo('Asia/Karachi')):%y%m%d}-{suffix}"


def page_count(total: int, page_size: int) -> int:
    return max(1, math.ceil(total / page_size))

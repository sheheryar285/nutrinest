from fastapi import APIRouter, status

from app.api.deps import CurrentUser, DbSession
from app.schemas.cart import CartItemAdd, CartItemUpdate, CartMergeIn, CartOut
from app.services import cart_service
from app.services.cart_service import RawLine

router = APIRouter(prefix="/cart", tags=["Cart"])


@router.get("", response_model=CartOut)
def get_cart(db: DbSession, user: CurrentUser) -> CartOut:
    return cart_service.get_cart(db, user)


@router.post("/items", response_model=CartOut, status_code=status.HTTP_201_CREATED)
def add_item(data: CartItemAdd, db: DbSession, user: CurrentUser) -> CartOut:
    return cart_service.add_item(db, user, data.variant_id, data.quantity)


@router.put("/items/{item_id}", response_model=CartOut)
def update_item(item_id: int, data: CartItemUpdate, db: DbSession, user: CurrentUser) -> CartOut:
    return cart_service.update_item(db, user, item_id, data.quantity, data.variant_id)


@router.delete("/items/{item_id}", response_model=CartOut)
def remove_item(item_id: int, db: DbSession, user: CurrentUser) -> CartOut:
    return cart_service.remove_item(db, user, item_id)


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def clear_cart(db: DbSession, user: CurrentUser) -> None:
    cart_service.clear_cart(db, user)


@router.post("/merge", response_model=CartOut)
def merge_guest_cart(data: CartMergeIn, db: DbSession, user: CurrentUser) -> CartOut:
    """Called right after login with the items the visitor added as a guest."""
    return cart_service.merge_guest_cart(
        db, user, [(item.variant_id, item.quantity) for item in data.items]
    )


@router.post("/preview", response_model=CartOut)
def preview_guest_cart(data: CartMergeIn, db: DbSession) -> CartOut:
    """Price a guest cart (kept in the browser) using current database prices.
    No login needed, and nothing is saved."""
    return cart_service.build_cart(
        db, [RawLine(item.variant_id, item.quantity) for item in data.items]
    )

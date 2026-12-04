from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select

from app.api.deps import CurrentUser, DbSession
from app.core.config import settings
from app.core.errors import ConflictError, NotFoundError
from app.core.rate_limit import RateLimiter
from app.core.security import create_access_token, hash_password, verify_password
from app.models import Address, User, UserRole
from app.schemas.auth import (
    AddressIn,
    AddressOut,
    LoginIn,
    PasswordChange,
    ProfileUpdate,
    RegisterIn,
    TokenOut,
    UserOut,
)

router = APIRouter(prefix="/auth", tags=["Authentication & account"])

auth_limiter = RateLimiter(
    settings.login_rate_limit_attempts, settings.login_rate_limit_window_seconds
)

# Used to keep login timing similar whether or not the email exists.
_DUMMY_HASH = hash_password("timing-equaliser-not-a-real-password-1")


def _token_response(user: User) -> TokenOut:
    return TokenOut(
        access_token=create_access_token(user.id, user.role.value),
        user=UserOut.model_validate(user),
    )


@router.post(
    "/register",
    response_model=TokenOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(auth_limiter.dependency)],
)
def register(data: RegisterIn, db: DbSession) -> TokenOut:
    email = str(data.email).lower()
    if db.scalar(select(User.id).where(func.lower(User.email) == email)):
        raise ConflictError("An account with this email already exists. Try logging in.")
    user = User(
        full_name=data.full_name,
        email=email,
        phone=data.phone,
        hashed_password=hash_password(data.password),
        role=UserRole.CUSTOMER,  # public sign-up can never create an admin
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return _token_response(user)


@router.post("/login", response_model=TokenOut, dependencies=[Depends(auth_limiter.dependency)])
def login(data: LoginIn, db: DbSession) -> TokenOut:
    user = db.scalar(select(User).where(func.lower(User.email) == str(data.email).lower()))
    password_ok = verify_password(data.password, user.hashed_password if user else _DUMMY_HASH)
    if user is None or not password_ok:
        # Same message either way, so attackers cannot discover which emails are registered.
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password.")
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail="This account has been disabled.")
    return _token_response(user)


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser) -> User:
    return user


@router.put("/me", response_model=UserOut)
def update_me(data: ProfileUpdate, user: CurrentUser, db: DbSession) -> User:
    if data.full_name is not None:
        user.full_name = data.full_name
    if "phone" in data.model_fields_set:
        user.phone = data.phone
    db.commit()
    return user


@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(data: PasswordChange, user: CurrentUser, db: DbSession) -> None:
    if not verify_password(data.current_password, user.hashed_password):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect.")
    user.hashed_password = hash_password(data.new_password)
    db.commit()


# ---------------------------------------------------------------- saved addresses


@router.get("/me/addresses", response_model=list[AddressOut])
def list_addresses(user: CurrentUser) -> list[Address]:
    return user.addresses


def _set_default(user: User, address: Address) -> None:
    for other in user.addresses:
        other.is_default = other.id == address.id


@router.post("/me/addresses", response_model=AddressOut, status_code=status.HTTP_201_CREATED)
def add_address(data: AddressIn, user: CurrentUser, db: DbSession) -> Address:
    address = Address(user_id=user.id, **data.model_dump())
    db.add(address)
    db.flush()
    db.refresh(user)
    if data.is_default or len(user.addresses) == 1:
        _set_default(user, address)
    db.commit()
    return address


def _own_address(user: User, address_id: int) -> Address:
    for address in user.addresses:
        if address.id == address_id:
            return address
    raise NotFoundError("Address not found")


@router.put("/me/addresses/{address_id}", response_model=AddressOut)
def update_address(address_id: int, data: AddressIn, user: CurrentUser, db: DbSession) -> Address:
    address = _own_address(user, address_id)
    for key, value in data.model_dump().items():
        setattr(address, key, value)
    if data.is_default:
        _set_default(user, address)
    db.commit()
    return address


@router.delete("/me/addresses/{address_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_address(address_id: int, user: CurrentUser, db: DbSession) -> None:
    address = _own_address(user, address_id)
    db.delete(address)
    db.commit()

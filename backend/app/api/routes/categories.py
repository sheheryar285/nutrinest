from fastapi import APIRouter, status

from app.api.deps import AdminUser, DbSession
from app.core.errors import NotFoundError
from app.models import Category
from app.schemas.catalog import CategoryIn, CategoryOut
from app.services import catalog_service

router = APIRouter(prefix="/categories", tags=["Categories"])


@router.get("", response_model=list[CategoryOut])
def list_categories(db: DbSession) -> list[CategoryOut]:
    return catalog_service.list_categories(db)


@router.get("/{slug}", response_model=CategoryOut)
def get_category(slug: str, db: DbSession) -> CategoryOut:
    for category in catalog_service.list_categories(db):
        if category.slug == slug:
            return category
    raise NotFoundError("Category not found")


@router.post("", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def create_category(data: CategoryIn, db: DbSession, _: AdminUser) -> Category:
    return catalog_service.save_category(db, data)


@router.put("/{category_id}", response_model=CategoryOut)
def update_category(category_id: int, data: CategoryIn, db: DbSession, _: AdminUser) -> Category:
    category = db.get(Category, category_id)
    if category is None:
        raise NotFoundError("Category not found")
    return catalog_service.save_category(db, data, category)


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(category_id: int, db: DbSession, _: AdminUser) -> None:
    catalog_service.delete_category(db, category_id)

from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.core.database import get_db
from app.services.delete_record import delete_record
from app.models import Item, Role, User, StockTransaction
from app.schemas.common import Message, Page
from app.schemas.items import ActiveItem, ItemCreate, ItemFamilyList, ItemOut, ItemUpdate
from app.services import items as item_service

router = APIRouter(prefix="/items", tags=["items"])
Writer = Annotated[User, Depends(require_roles(Role.ADMIN, Role.STORE))]


@router.get("", response_model=Page[ItemOut])
def list_items(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    search: str | None = None,
    family: str | None = None,
    is_active: bool | None = None,
    sort: Annotated[str, Query(pattern="^(name|project|family|reorder_level|critical_level|created_at)$")] = "name",
    order: Annotated[str, Query(pattern="^(asc|desc)$")] = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=5, le=100)] = 20,
) -> Page[ItemOut]:
    return item_service.list_items(
        db,
        search=search,
        family=family,
        is_active=is_active,
        sort=sort,
        order=order,
        page=page,
        page_size=page_size,
    )


@router.get("/active", response_model=list[ActiveItem])
def list_active_items(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    include_stock: bool = False,
) -> list[ActiveItem]:
    query = select(Item.id, Item.name, Item.project, Item.family)
    if include_stock:
        stock = (select(StockTransaction.item_id, func.sum(StockTransaction.quantity).label("total"))
                 .group_by(StockTransaction.item_id).subquery())
        query = query.outerjoin(stock, stock.c.item_id == Item.id).add_columns(
            func.coalesce(stock.c.total, 0).label("current_inventory")
        )
    rows = db.execute(
        query
        .where(Item.is_active.is_(True))
        .order_by(Item.name, Item.project, Item.id)
    )
    return [ActiveItem.model_validate(row) for row in rows]


@router.get("/families", response_model=ItemFamilyList)
def list_families(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> ItemFamilyList:
    return ItemFamilyList(families=item_service.list_families(db))


@router.get("/projects", response_model=list[str])
def list_projects(_: Annotated[User, Depends(get_current_user)], db: Annotated[Session, Depends(get_db)]) -> list[str]:
    return list(db.scalars(select(Item.project).distinct().order_by(Item.project)).all())


@router.post("", response_model=ItemOut, status_code=status.HTTP_201_CREATED)
def create_item(
    payload: ItemCreate,
    _: Writer,
    db: Annotated[Session, Depends(get_db)],
) -> ItemOut:
    return item_service.get_item_out(db, item_service.create_item(db, payload))


@router.patch("/{item_id}", response_model=ItemOut)
def update_item(
    item_id: int,
    payload: ItemUpdate,
    _: Writer,
    db: Annotated[Session, Depends(get_db)],
) -> ItemOut:
    return item_service.get_item_out(db, item_service.update_item(db, item_id, payload))


@router.delete("/{item_id}", response_model=Message)
def delete_item(
    item_id: int,
    _: Writer,
    db: Annotated[Session, Depends(get_db)],
) -> Message:
    item = delete_record(db, Item, item_id, "Item")
    return Message(message=f"{item.name} deleted")

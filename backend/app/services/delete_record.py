from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.base import Base


def delete_record[Record: Base](db: Session, model: type[Record], record_id: int, label: str) -> Record:
    record = db.get(model, record_id, with_for_update=True)
    if record is None:
        raise AppError(404, f"{label} not found")

    # Check every incoming reference, including installations with historical data.
    target = model.__table__.c.id
    for table in Base.metadata.tables.values():
        for reference in table.foreign_keys:
            if reference.column is target:
                linked = db.scalar(select(reference.parent).where(reference.parent == record_id).limit(1))
                if linked is not None:
                    raise AppError(409, f"{label} is used in existing records and cannot be deleted")

    try:
        db.delete(record)
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AppError(409, f"{label} is used in existing records and cannot be deleted") from exc
    return record

from app.models.db import db
from app.auth.auth import get_password_hash
from app.schemas.user import UserRole
from app.utils import serialize_doc
from datetime import datetime
from fastapi import HTTPException

async def create_user_logic(user):
    try:
        user_dict = user.dict() if hasattr(user, "dict") else dict(user)
        existing = await db["users"].find_one({"email": user_dict["email"]})
        if existing:
            raise HTTPException(status_code=400, detail="Email already registered")

        user_dict["password"] = get_password_hash(user_dict["password"])
        user_dict["role"] = UserRole.CUSTOMER  # Force non-privileged role
        user_dict["created_at"] = datetime.utcnow()
        user_dict["is_verified"] = False  # Default to unverified
        user_dict["is_disabled"] = False  # Default to active
        res = await db["users"].insert_one(user_dict)
        new_user = await db["users"].find_one({"_id": res.inserted_id})
        user_data = serialize_doc(new_user)
        user_data.pop("password", None)
        return user_data
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to create user")

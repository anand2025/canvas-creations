from pydantic import BaseModel, Field
from typing import List, Optional

class CartItem(BaseModel):
    painting_id: str
    quantity: int = Field(..., gt=0, le=100)

class CartCreate(BaseModel):
    user_id: str
    items: List[CartItem]

class AddToCartItem(BaseModel):
    painting_id: str
    quantity: int = Field(default=1, gt=0, le=100)

class UpdateCartItem(BaseModel):
    painting_id: str
    quantity: int = Field(..., gt=0, le=100)

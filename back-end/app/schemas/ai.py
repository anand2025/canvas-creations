from pydantic import BaseModel, Field
from typing import List, Optional

class AIProductDescriptionRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    category: str = Field(..., min_length=1, max_length=100)
    tags: Optional[List[str]] = None

class AIProductDescriptionResponse(BaseModel):
    description: str

class ChatMessage(BaseModel):
    role: str = Field(..., pattern="^(user|model)$")
    content: str = Field(..., max_length=1000)

class AIChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    history: Optional[List[ChatMessage]] = Field(default=None, max_length=10)

class AIChatResponse(BaseModel):
    response: str

from fastapi import APIRouter, HTTPException, Depends, Request
from app.schemas.ai import AIProductDescriptionRequest, AIProductDescriptionResponse, AIChatRequest, AIChatResponse
from app.utilities.ai_service import generate_product_description, get_chat_response
from app.utilities.rate_limiter import limiter
from app.auth.auth import get_current_admin

router = APIRouter()

@router.post("/generate-description", response_model=AIProductDescriptionResponse, description="Generate an AI-powered product description. Admin only.")
async def generate_description(
    request: AIProductDescriptionRequest, 
    current_admin: dict = Depends(get_current_admin)
):
    """
    Endpoint to generate a creative description for a product.
    Requires admin authentication.
    """
    try:
        description = await generate_product_description(
            title=request.title,
            category=request.category,
            tags=request.tags
        )
        return AIProductDescriptionResponse(description=description)
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to generate description")

@router.post("/chat", response_model=AIChatResponse, description="Chat with Aria, the AI Art Assistant.")
@limiter.limit("10/minute")
async def ai_chat(
    request: Request,
    chat_request: AIChatRequest
):
    """
    Public endpoint for customers to chat with the AI assistant.
    """
    try:
        # Convert Pydantic objects to dicts for the service
        history_dicts = [m.dict() for m in chat_request.history] if chat_request.history else []
        response = await get_chat_response(chat_request.message, history_dicts)
        return AIChatResponse(response=response)
    except Exception:
        raise HTTPException(status_code=500, detail="Chat service unavailable")

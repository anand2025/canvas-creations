import razorpay
import os
import hmac
import hashlib
from fastapi import HTTPException, Request
from app.models.db import db
from bson import ObjectId
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID")
RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET")

client = razorpay.Client(auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET))

async def create_razorpay_order(order_id: str, user_id: str):
    """
    Create a Razorpay Order for an existing DB order belonging to the user.
    """
    try:
        if not ObjectId.is_valid(order_id):
            raise HTTPException(status_code=400, detail="Invalid order ID")

        # Fetch order from DB
        order = await db["orders"].find_one({"_id": ObjectId(order_id)})
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")

        if order.get("user_id") != user_id:
            raise HTTPException(status_code=403, detail="Unauthorized to pay for this order")

        if order.get("payment_status") == "paid":
            raise HTTPException(status_code=400, detail="Order is already paid")

        if order.get("status") == "cancelled":
            raise HTTPException(status_code=400, detail="Cannot pay for a cancelled order")
        
        # Amount in paise (e.g. 500.00 INR -> 50000 paise)
        amount = int(round(order["grand_total"] * 100))
        if amount <= 0:
            raise HTTPException(status_code=400, detail="Invalid order amount")
        
        data = {
            "amount": amount,
            "currency": "INR",
            "receipt": order_id,
            "notes": {
                "order_id": order_id,
                "user_id": user_id
            }
        }
        
        razorpay_order = client.order.create(data=data)
        
        # Store razorpay_order_id in our DB order for verification later
        await db["orders"].update_one(
            {"_id": ObjectId(order_id)},
            {"$set": {"razorpay_order_id": razorpay_order["id"], "updated_at": datetime.utcnow()}}
        )
        
        return razorpay_order
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Razorpay Order Error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to initialize payment order")

async def verify_razorpay_payment(payment_data: dict, user_id: str):
    """
    Verify the signature returned by Razorpay after successful payment.
    Ensures the order belongs to the caller and matches the stored razorpay_order_id.
    """
    try:
        # Expected signatures
        razorpay_order_id = payment_data.get("razorpay_order_id")
        razorpay_payment_id = payment_data.get("razorpay_payment_id")
        razorpay_signature = payment_data.get("razorpay_signature")
        order_id = payment_data.get("order_id")

        if not all([razorpay_order_id, razorpay_payment_id, razorpay_signature, order_id]):
            raise HTTPException(status_code=400, detail="Missing payment verification fields")

        if not ObjectId.is_valid(order_id):
            raise HTTPException(status_code=400, detail="Invalid order ID")

        order = await db["orders"].find_one({"_id": ObjectId(order_id)})
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")

        if order.get("user_id") != user_id:
            raise HTTPException(status_code=403, detail="Unauthorized to verify this order")

        if order.get("razorpay_order_id") != razorpay_order_id:
            raise HTTPException(status_code=400, detail="Razorpay order ID does not match this order")

        # Verify signature
        params_dict = {
            'razorpay_order_id': razorpay_order_id,
            'razorpay_payment_id': razorpay_payment_id,
            'razorpay_signature': razorpay_signature
        }
        
        try:
            client.utility.verify_payment_signature(params_dict)
        except Exception:
            raise HTTPException(status_code=400, detail="Payment verification failed. Invalid signature.")

        # Update order in DB using a status recognized across admin/seller panels
        await db["orders"].update_one(
            {"_id": ObjectId(order_id)},
            {
                "$set": {
                    "payment_status": "paid",
                    "status": "processing",
                    "razorpay_payment_id": razorpay_payment_id,
                    "updated_at": datetime.utcnow()
                }
            }
        )
        
        return {"status": "success", "message": "Payment verified and order confirmed!"}
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Verification Error: {str(e)}")
        raise HTTPException(status_code=500, detail="Payment verification failed")

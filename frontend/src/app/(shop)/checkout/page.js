"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/services/api';
import { toast } from 'react-hot-toast';
import Image from 'next/image';
import AddressSelector from '@/components/checkout/AddressSelector';
import AddressForm from '@/components/checkout/AddressForm';

export default function CheckoutPage() {
    const router = useRouter();
    const { user, loading: authLoading } = useAuth();
    const { cart, loading: cartLoading, itemCount, refreshCart } = useCart();
    
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [selectedAddress, setSelectedAddress] = useState(null);
    const [showNewAddressForm, setShowNewAddressForm] = useState(false);
    
    const [formData, setFormData] = useState({
        full_name: '',
        phone: '',
        address_line1: '',
        address_line2: '',
        city: '',
        state: '',
        postal_code: '',
        country: 'India',
        payment_method: 'cod'
    });
    
    const [errors, setErrors] = useState({});

    useEffect(() => {
        // Load Razorpay Script
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.async = true;
        document.body.appendChild(script);

        return () => {
            if (script.parentNode) {
                script.parentNode.removeChild(script);
            }
        }
    }, []);

    useEffect(() => {
        // Redirect if not logged in
        if (!authLoading && !user) {
            toast.error("Please login to checkout");
            router.push('/login');
        }
        
        // Redirect if cart is empty
        if (!cartLoading && itemCount === 0) {
            toast.error("Your cart is empty");
            router.push('/cart');
        }
    }, [user, authLoading, itemCount, cartLoading, router]);

    const validateForm = () => {
        const newErrors = {};
        
        if (!formData.full_name.trim()) {
            newErrors.full_name = "Full name is required";
        }
        
        const phoneDigits = formData.phone.replace(/\D/g, '');
        if (!phoneDigits || phoneDigits.length < 10) {
            newErrors.phone = "Valid phone number is required (min 10 digits)";
        }
        
        if (!formData.address_line1.trim()) {
            newErrors.address_line1 = "Address is required";
        }
        
        if (!formData.city.trim()) {
            newErrors.city = "City is required";
        }
        
        if (!formData.state.trim()) {
            newErrors.state = "State is required";
        }
        
        const postalDigits = formData.postal_code.replace(/\D/g, '');
        if (!postalDigits || postalDigits.length !== 6) {
            newErrors.postal_code = "Valid 6-digit postal code is required";
        }
        
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
        
        // Clear error for this field
        if (errors[name]) {
            setErrors(prev => ({
                ...prev,
                [name]: ''
            }));
        }
    };

    const handleAddressSelect = (address) => {
        if (address) {
            setSelectedAddress(address);
            setShowNewAddressForm(false);
        } else {
            setSelectedAddress(null);
            setShowNewAddressForm(true);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        let shippingAddress = null;

        if (selectedAddress) {
            shippingAddress = {
                full_name: selectedAddress.full_name,
                phone: selectedAddress.phone,
                address_line1: selectedAddress.address_line1,
                address_line2: selectedAddress.address_line2,
                city: selectedAddress.city,
                state: selectedAddress.state,
                postal_code: selectedAddress.postal_code,
                country: selectedAddress.country
            };
        } else {
            if (!validateForm()) {
                toast.error("Please fill in all required fields correctly");
                return;
            }
            shippingAddress = {
                full_name: formData.full_name,
                phone: formData.phone,
                address_line1: formData.address_line1,
                address_line2: formData.address_line2,
                city: formData.city,
                state: formData.state,
                postal_code: formData.postal_code,
                country: formData.country
            };
            
            // Optionally save the new address for future use
            try {
                await apiRequest('/addresses', {
                    method: 'POST',
                    body: JSON.stringify({
                        ...shippingAddress,
                        is_default: false
                    })
                });
            } catch (err) {
                console.warn("Failed to save new address to address book, but proceeding with checkout.", err);
            }
        }
        
        setIsSubmitting(true);
        
        try {
            const checkoutData = {
                shipping_address: shippingAddress,
                payment_method: formData.payment_method
            };
            
            const response = await apiRequest('/checkout', {
                method: 'POST',
                body: JSON.stringify(checkoutData)
            });
            
            const order_id = response.order_id;

            // Handle digital payments (Razorpay)
            if (formData.payment_method === 'card' || formData.payment_method === 'upi') {
                try {
                    toast.loading("Initializing secure payment...");
                    const rzpOrder = await apiRequest(`/payments/create-razorpay-order?order_id=${order_id}`, {
                        method: 'POST'
                    });
                    
                    const options = {
                        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || 'rzp_test_...', // Should be in env
                        amount: rzpOrder.amount,
                        currency: rzpOrder.currency,
                        name: "Canvas Creations",
                        description: "Painting Purchase",
                        order_id: rzpOrder.id,
                        handler: async function (response) {
                            try {
                                toast.loading("Verifying payment...");
                                const verifyRes = await apiRequest('/payments/verify-razorpay-payment', {
                                    method: 'POST',
                                    body: JSON.stringify({
                                        razorpay_order_id: response.razorpay_order_id,
                                        razorpay_payment_id: response.razorpay_payment_id,
                                        razorpay_signature: response.razorpay_signature,
                                        order_id: order_id
                                    })
                                });

                                if (verifyRes.status === 'success') {
                                    toast.success("Payment successful!");
                                    refreshCart();
                                    router.push(`/checkout/success?order_id=${order_id}`);
                                } else {
                                    throw new Error("Payment verification failed");
                                }
                            } catch (err) {
                                console.error("Verification error:", err);
                                toast.error("Payment verification failed. Please contact support.");
                            }
                        },
                        prefill: {
                            name: shippingAddress.full_name || user.name || '',
                            email: user.email,
                            contact: shippingAddress.phone || formData.phone || ''
                        },
                        theme: {
                            color: "#FF007F" // Vibrant Pink
                        },
                        modal: {
                            ondismiss: async function() {
                                try {
                                    // Release reserved stock if payment was cancelled before completion
                                    await apiRequest(`/orders/${order_id}/cancel`, { method: 'PUT' });
                                } catch (cancelErr) {
                                    console.warn("Could not auto-cancel unpaid order:", cancelErr);
                                }
                                refreshCart();
                                setIsSubmitting(false);
                                toast.dismiss();
                                toast.error("Payment cancelled. Order was not completed.");
                            }
                        }
                    };

                    const rzp1 = new window.Razorpay(options);
                    rzp1.open();
                    toast.dismiss();
                    return; // Wait for handler
                } catch (rzpErr) {
                    console.error("Razorpay error:", rzpErr);
                    toast.error("Payment initialization failed. Please try again or use COD.");
                    setIsSubmitting(false);
                    return;
                }
            }
            
            toast.success("Order placed successfully!");
            // Refresh cart state to empty it after checkout
            refreshCart();
            router.push(`/checkout/success?order_id=${order_id}`);
            
        } catch (error) {
            console.error("Checkout error:", error);
            toast.error(error.message || "Failed to place order. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (authLoading || cartLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <div className="relative">
                    <div className="w-20 h-20 border-4 border-vibrant-teal/20 border-t-vibrant-teal rounded-full animate-spin"></div>
                    <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-vibrant-pink font-black text-xs">CC</span>
                    </div>
                </div>
            </div>
        );
    }

    if (!user || itemCount === 0) {
        return null; // Will redirect via useEffect
    }

    const shippingCost = cart.total_price < 499 ? 50 : 0;
    const grandTotal = cart.total_price + shippingCost;

    return (
        <div className="min-h-screen bg-background py-10 sm:py-16 md:py-20 px-4 md:px-8">
            <div className="container mx-auto max-w-7xl">
                {/* Header */}
                <div className="mb-10 sm:mb-16">
                    <h1 className="text-4xl sm:text-5xl md:text-8xl font-black tracking-tighter uppercase leading-[0.85]">
                        SECURE <br />
                        <span className="text-vibrant-pink">CHECKOUT.</span>
                    </h1>
                    <p className="mt-3 sm:mt-4 text-base sm:text-xl text-foreground/50 font-medium">Complete your order in just a few steps.</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 sm:gap-12">
                    {/* Checkout Form */}
                    <div className="lg:col-span-2">
                        <form onSubmit={handleSubmit} className="space-y-6 sm:space-y-10">
                            {/* Shipping Information */}
                            <div className="bg-secondary-bg rounded-3xl sm:rounded-[40px] p-5 sm:p-8 md:p-12 border border-[var(--border-color)] shadow-inner">
                                <div className="flex items-center gap-3 sm:gap-4 mb-6 sm:mb-8">
                                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-vibrant-teal flex items-center justify-center text-white font-black text-lg sm:text-xl shrink-0">
                                        1
                                    </div>
                                    <h2 className="text-xl sm:text-3xl font-black uppercase tracking-tight">Shipping Information</h2>
                                </div>
                                
                                <div className="space-y-6 sm:space-y-8">
                                    <p className="text-xs sm:text-sm font-bold uppercase tracking-widest text-foreground/40 mb-2">Select a saved address or add a new one</p>
                                    
                                    <AddressSelector 
                                        onAddressSelect={handleAddressSelect} 
                                        selectedAddressId={selectedAddress ? selectedAddress.id : (showNewAddressForm ? null : '')} 
                                    />

                                    {showNewAddressForm && (
                                        <div className="pt-6 sm:pt-8 border-t border-zinc-200 dark:border-zinc-800 animate-in fade-in slide-in-from-top-4 duration-500">
                                            <h3 className="text-lg sm:text-xl font-black uppercase tracking-tight mb-5 sm:mb-6 flex items-center gap-3">
                                                <span className="w-1.5 h-6 bg-vibrant-pink rounded-full"></span>
                                                Enter New Address
                                            </h3>
                                            <AddressForm 
                                                formData={formData} 
                                                errors={errors} 
                                                onInputChange={handleInputChange} 
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Payment Method */}
                            <div className="bg-secondary-bg rounded-3xl sm:rounded-[40px] p-5 sm:p-8 md:p-12 border border-[var(--border-color)]">
                                <div className="flex items-center gap-3 sm:gap-4 mb-6 sm:mb-8">
                                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-vibrant-orange flex items-center justify-center text-white font-black text-lg sm:text-xl shrink-0">
                                        2
                                    </div>
                                    <h2 className="text-xl sm:text-3xl font-black uppercase tracking-tight">Payment Method</h2>
                                </div>
                                
                                <div className="space-y-3 sm:space-y-4">
                                    {[
                                        { value: 'cod', label: 'Cash on Delivery', desc: 'Pay when you receive your order' },
                                        { value: 'card', label: 'Credit/Debit Card', desc: 'Secure payment via card' },
                                        { value: 'upi', label: 'UPI Payment', desc: 'Pay using UPI apps' }
                                    ].map((method) => (
                                        <label
                                            key={method.value}
                                            className={`flex items-center gap-3 sm:gap-4 p-4 sm:p-6 rounded-2xl border-2 cursor-pointer transition-all ${
                                                formData.payment_method === method.value
                                                    ? 'border-vibrant-pink bg-vibrant-pink/5 shadow-[0_0_15px_rgba(255,0,127,0.1)]'
                                                    : 'border-foreground/10 hover:border-vibrant-pink/50'
                                            }`}
                                        >
                                            <input
                                                type="radio"
                                                name="payment_method"
                                                value={method.value}
                                                checked={formData.payment_method === method.value}
                                                onChange={handleInputChange}
                                                className="w-5 h-5 shrink-0 text-vibrant-pink focus:ring-vibrant-pink"
                                            />
                                            <div className="flex-grow min-w-0">
                                                <div className="font-black text-base sm:text-lg">{method.label}</div>
                                                <div className="text-xs sm:text-sm text-foreground/50 font-medium">{method.desc}</div>
                                            </div>
                                        </label>
                                    ))}
                                </div>
                            </div>
                        </form>
                    </div>

                    {/* Order Summary */}
                    <div className="lg:col-span-1">
                        <div className="lg:sticky lg:top-24 bg-foreground text-background dark:bg-white dark:text-black rounded-3xl sm:rounded-[50px] p-6 sm:p-8 md:p-10 overflow-hidden relative shadow-2xl">
                            {/* Decorative Blobs */}
                            <div className="absolute -top-10 -right-10 w-40 h-40 bg-vibrant-pink/20 blur-[80px] rounded-full"></div>
                            <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-vibrant-teal/20 blur-[80px] rounded-full"></div>

                            <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tighter mb-6 sm:mb-10 relative">Order Summary.</h2>
                            
                            {/* Cart Items */}
                            <div className="space-y-4 mb-6 sm:mb-8 max-h-64 overflow-y-auto relative">
                                {cart.items.map((item) => (
                                    <div key={item.painting_id} className="flex gap-3 sm:gap-4 items-center">
                                        <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-zinc-200 dark:bg-zinc-800 flex-shrink-0">
                                            {item.painting_details.image_url ? (
                                                <Image
                                                    src={item.painting_details.image_url}
                                                    alt={item.painting_details.title}
                                                    fill
                                                    className="object-cover"
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-vibrant-pink/20 font-black text-xs">CC</div>
                                            )}
                                        </div>
                                        <div className="flex-grow min-w-0">
                                            <div className="font-bold text-sm truncate">{item.painting_details.title}</div>
                                            <div className="text-xs opacity-60">Qty: {item.quantity}</div>
                                        </div>
                                        <div className="font-black text-sm whitespace-nowrap">₹{Math.round(item.item_total)}</div>
                                    </div>
                                ))}
                            </div>
                            
                            <div className="space-y-5 sm:space-y-6 mb-8 sm:mb-10 relative">
                                <div className="flex justify-between items-center text-base sm:text-lg gap-4">
                                    <span className="opacity-60 font-bold uppercase tracking-widest text-xs sm:text-sm">Subtotal</span>
                                    <span className="font-black whitespace-nowrap">₹{Math.round(cart.total_price)}</span>
                                </div>
                                <div className="flex justify-between items-start text-base sm:text-lg gap-4">
                                    <div className="flex flex-col">
                                        <span className="opacity-60 font-bold uppercase tracking-widest text-xs sm:text-sm">Shipping</span>
                                        <span className="text-[10px] font-bold text-vibrant-teal uppercase tracking-widest">Free above ₹499</span>
                                    </div>
                                    <span className="font-black pt-1 whitespace-nowrap">{shippingCost === 0 ? <span className="text-vibrant-teal text-xs">FREE</span> : `₹${shippingCost}`}</span>
                                </div>
                                <div className="h-px bg-current opacity-10"></div>
                                <div className="flex justify-between items-end pt-3 sm:pt-4 gap-4">
                                    <span className="font-black uppercase tracking-tighter text-xl sm:text-2xl leading-none">Total</span>
                                    <div className="text-right">
                                        <div className="text-vibrant-teal font-black text-3xl sm:text-5xl leading-none">₹{Math.round(grandTotal)}</div>
                                        <p className="text-[10px] uppercase font-bold tracking-widest opacity-40 mt-2">All taxes included</p>
                                    </div>
                                </div>
                            </div>

                            <button
                                onClick={handleSubmit}
                                disabled={isSubmitting}
                                className="block w-full py-4 sm:py-6 rounded-full bg-vibrant-pink hover:bg-vibrant-orange text-white text-center text-sm sm:text-base font-black uppercase tracking-[0.15em] sm:tracking-[0.3em] transition-all transform hover:scale-[1.02] active:scale-95 shadow-xl relative disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isSubmitting ? (
                                    <div className="flex items-center justify-center gap-3">
                                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                        Processing...
                                    </div>
                                ) : (
                                    'Place Order'
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

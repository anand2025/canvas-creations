"use client";
import React, { useState } from 'react';
import { api } from '@/services/api';
import { useRouter } from 'next/navigation';
import ProductForm from '@/components/products/ProductForm';

export default function SellerAddProduct() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (formData) => {
    setLoading(true);
    try {
      const parsedPrice = parseFloat(formData.price);
      const parsedStock = parseInt(formData.stock, 10);
      if (!formData.title || !formData.image_url || Number.isNaN(parsedPrice) || parsedPrice < 0 || Number.isNaN(parsedStock) || parsedStock < 0) {
        alert("Please fill in all required fields with valid non-negative price and stock values");
        setLoading(false);
        return;
      }

      await api.post('/seller/paintings', {
        ...formData,
        price: parsedPrice,
        stock: parsedStock,
      });
      
      router.push('/seller/products');
    } catch (error) {
      console.error("Failed to create product", error);
      alert("Failed to create product: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ProductForm 
      title="Add New Product"
      subtitle="Exhibit your masterpiece in the gallery."
      submitLabel="Create Product"
      onSubmit={handleSubmit}
      onCancel={() => router.push('/seller/products')}
      isLoading={loading}
    />
  );
}

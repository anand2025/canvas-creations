"use client";

import React, { useEffect, useState } from 'react';
import ProductCard from "@/components/products/ProductCard";
import { apiRequest, getCategories } from '@/services/api';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

const defaultCategories = ["All", "Paintings", "Handmade Crafts", "Gift Items", "Combos"];

function ShopContent() {
  const searchParams = useSearchParams();
  const searchUrlParam = searchParams.get('search') || "";

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(defaultCategories);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [sortBy, setSortBy] = useState("newest"); // Default sort
  const [skip, setSkip] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const LIMIT = 6;

  // Initial fetch and filter change
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        setLoading(true);
        setSkip(0);

        const params = new URLSearchParams();
        if (selectedCategory !== "All") params.append("category", selectedCategory);
        if (sortBy) params.append("sort_by", sortBy);
        if (searchUrlParam) params.append("search", searchUrlParam);
        params.append("skip", 0);
        params.append("limit", LIMIT);

        const [categoryData, productData] = await Promise.all([
          getCategories().catch(() => []),
          apiRequest(`/paintings?${params.toString()}`),
        ]);

        if (categoryData && categoryData.length > 0) {
          const newCats = categoryData.map((c) => c.name);
          setCategories(Array.from(new Set([...defaultCategories, ...newCats])));
        }

        setProducts(productData);
        setHasMore(productData.length === LIMIT);
      } catch (err) {
        console.error("Failed to fetch shop data:", err);
        setError("Could not load products. Please try again later.");
      } finally {
        setLoading(false);
      }
    };

    fetchInitialData();
  }, [selectedCategory, sortBy, searchUrlParam]);

  // Load More function
  const loadMore = async () => {
    try {
      setLoadingMore(true);
      const newSkip = skip + LIMIT;
      const params = new URLSearchParams();
      if (selectedCategory !== "All") params.append("category", selectedCategory);
      if (sortBy) params.append("sort_by", sortBy);
      if (searchUrlParam) params.append("search", searchUrlParam);
      params.append("skip", newSkip);
      params.append("limit", LIMIT);

      const productData = await apiRequest(`/paintings?${params.toString()}`);
      
      setProducts(prev => [...prev, ...productData]);
      setSkip(newSkip);
      setHasMore(productData.length === LIMIT);
    } catch (err) {
      console.error("Failed to load more products:", err);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="bg-background min-h-screen py-10 sm:py-16 md:py-20 px-4 sm:px-6">
      <div className="container mx-auto">
        <header className="mb-10 sm:mb-16">
          <h1 className="text-4xl sm:text-5xl md:text-7xl font-black mb-4 sm:mb-6 tracking-tighter">OUR <span className="text-vibrant-teal italic">COLLECTION.</span></h1>
          <p className="text-base sm:text-xl text-foreground/80 max-w-2xl">Browse our unique collection of hand-painted mini canvases and artistic creations, where every piece tells a story.</p>
        </header>

        {/* Filters and Sorting */}
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 sm:gap-8 mb-8 sm:mb-12 border-b border-[var(--border-color)] pb-6 sm:pb-8">
          <div className="flex flex-wrap gap-2 sm:gap-3">
            {categories.map((cat) => (
              <button 
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 sm:px-6 py-2 rounded-full font-bold text-xs sm:text-sm transition-all ${
                  selectedCategory === cat 
                    ? "bg-vibrant-pink text-white shadow-[0_10px_20px_rgba(255,0,127,0.3)]" 
                    : "bg-secondary-bg hover:bg-secondary-hover"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          
          <div className="flex items-center gap-3 sm:gap-4 w-full md:w-auto">
            <span className="text-xs sm:text-sm font-bold text-foreground/40 uppercase tracking-widest whitespace-nowrap">Sort By:</span>
            <select 
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="flex-1 md:flex-none min-w-0 px-4 py-2 bg-secondary-bg rounded-full font-bold text-xs sm:text-sm focus:outline-none focus:ring-2 ring-vibrant-teal"
            >
              <option value="newest">Newest First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-16 h-16 border-4 border-vibrant-teal/20 border-t-vibrant-teal rounded-full animate-spin mb-4"></div>
            <p className="text-vibrant-teal font-bold animate-pulse uppercase tracking-widest text-sm">Loading Masterpieces...</p>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="text-center py-20">
            <h2 className="text-2xl font-black text-vibrant-pink mb-4 uppercase tracking-tighter">Art Block!</h2>
            <p className="text-foreground/60">{error}</p>
          </div>
        )}

        {/* Product Grid */}
        {!loading && !error && (
          <>
            {products.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 lg:gap-10">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="text-center py-14 sm:py-20 px-4 bg-secondary-bg rounded-[28px] sm:rounded-[40px] border-2 border-dashed border-[var(--border-color)]">
                <div className="text-5xl sm:text-6xl mb-4 sm:mb-6 opacity-20">🎨</div>
                <h3 className="text-xl sm:text-2xl font-black mb-2 uppercase tracking-tighter">No products found</h3>
                <p className="text-sm sm:text-base text-foreground/60">We&apos;re currently preparing new canvases. Check back soon!</p>
              </div>
            )}
          </>
        )}
        
        {/* Load More */}
        {products.length > 0 && hasMore && !loading && (
          <div className="mt-12 sm:mt-20 text-center">
            <button 
              onClick={loadMore}
              disabled={loadingMore}
              className={`w-full sm:w-auto px-8 sm:px-12 py-3.5 sm:py-4 rounded-full border-2 border-foreground font-black transition-all ${
                loadingMore 
                  ? "bg-foreground/5 text-foreground/50 cursor-not-allowed" 
                  : "hover:bg-foreground hover:text-background"
              }`}
            >
              {loadingMore ? "Loading..." : "Load More Products"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ShopPage() {
    return (
        <Suspense fallback={
            <div className="flex flex-col items-center justify-center py-20 min-h-screen">
                <div className="w-16 h-16 border-4 border-vibrant-teal/20 border-t-vibrant-teal rounded-full animate-spin mb-4"></div>
                <p className="text-vibrant-teal font-bold animate-pulse uppercase tracking-widest text-sm">Initializing Shop...</p>
            </div>
        }>
            <ShopContent />
        </Suspense>
    );
}

"use client";
import React, { useState } from 'react';
import { api } from '@/services/api';
import OrderDetailsModal from '@/components/ui/OrderDetailsModal';
import OrderManagementTable from '@/components/common/OrderManagementTable';
import { useOrders } from '@/hooks/useOrders';

const fetchSellerOrders = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return api.get(`/seller/orders?${query}`);
};
const updateSellerOrderStatus = (id, status) => api.put(`/seller/orders/${id}/status?status=${status}`);

const SellerOrdersPage = () => {
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const {
    orders,
    loading,
    status,
    setStatus,
    timeRange,
    setTimeRange,
    page,
    setPage,
    pagination,
    updateOrderStatus
  } = useOrders(fetchSellerOrders);

  const handleStatusChange = (orderId, newStatus) => {
    updateOrderStatus(orderId, newStatus, updateSellerOrderStatus);
  };

  const handleViewDetails = (order) => {
    setSelectedOrder(order);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-foreground">My Orders</h1>
          <p className="text-foreground/50">Manage your sales and track your masterpieces</p>
        </div>
      </div>

      {/* Filters (Standardized with Admin) */}
      <div className="flex flex-wrap gap-3 sm:gap-4 items-center bg-card p-4 rounded-2xl border border-[var(--border-color)] shadow-sm">
        <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="text-xs sm:text-sm font-bold uppercase tracking-widest text-foreground/40 whitespace-nowrap">Status:</span>
            <select 
                value={status} 
                onChange={(e) => setStatus(e.target.value)}
                className="flex-1 sm:flex-none bg-secondary-bg border-[var(--border-color)] rounded-xl text-sm font-bold px-3 sm:px-4 py-2 focus:ring-vibrant-teal text-foreground"
            >
                <option value="">All Status</option>
                <option value="pending">Pending</option>
                <option value="processing">Processing</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
            </select>
        </div>

        <div className="flex items-center gap-2 text-foreground/40 w-full sm:w-auto">
            <span className="text-xs sm:text-sm font-bold uppercase tracking-widest whitespace-nowrap">Time:</span>
            <select 
                value={timeRange} 
                onChange={(e) => setTimeRange(e.target.value)}
                className="flex-1 sm:flex-none bg-secondary-bg border-[var(--border-color)] rounded-xl text-sm font-bold px-3 sm:px-4 py-2 focus:ring-vibrant-teal text-foreground"
            >
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="7days">Last 7 Days</option>
                <option value="30days">Last 30 Days</option>
            </select>
        </div>
        
        <div className="w-full sm:w-auto sm:ml-auto text-xs sm:text-sm font-bold text-foreground/40 uppercase tracking-widest">
            Total Results: <span className="text-foreground">{pagination.total_count}</span>
        </div>
      </div>

      <OrderManagementTable 
        orders={orders}
        loading={loading}
        onViewDetails={handleViewDetails}
        onStatusChange={handleStatusChange}
      />

      {/* Pagination Controls */}
      {pagination.total_pages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4 mt-8">
            <button 
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-4 sm:px-6 py-2 rounded-xl bg-card border border-[var(--border-color)] font-bold text-xs sm:text-sm uppercase tracking-widest disabled:opacity-30 hover:bg-secondary-bg transition-colors text-foreground"
            >
                Previous
            </button>
            <div className="flex flex-wrap items-center justify-center gap-2">
                {[...Array(pagination.total_pages)].map((_, i) => (
                    <button
                        key={i + 1}
                        onClick={() => setPage(i + 1)}
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg font-black text-xs sm:text-sm transition-all ${page === i + 1 ? 'bg-vibrant-teal text-white shadow-lg' : 'bg-card border border-[var(--border-color)] text-foreground/40 hover:text-foreground'}`}
                    >
                        {i + 1}
                    </button>
                ))}
            </div>
            <button 
                onClick={() => setPage(p => Math.min(pagination.total_pages, p + 1))}
                disabled={page === pagination.total_pages}
                className="px-4 sm:px-6 py-2 rounded-xl bg-card border border-[var(--border-color)] font-bold text-xs sm:text-sm uppercase tracking-widest disabled:opacity-30 hover:bg-secondary-bg transition-colors text-foreground"
            >
                Next
            </button>
        </div>
      )}

      {/* Order Details Modal */}
      <OrderDetailsModal 
        order={selectedOrder} 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
      />
    </div>
  );
};

export default SellerOrdersPage;

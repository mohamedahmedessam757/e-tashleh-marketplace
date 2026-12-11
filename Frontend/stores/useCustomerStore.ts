import { create } from 'zustand';
import { getAccessToken } from '../utils/auth';
import type { AdminPayoutMethods } from '../types/payout-account';

export interface Device {
  id: string;
  name: string;
  type: string;
  lastActive: string;
  ip: string;
}

export interface SecurityLog {
  id: string;
  action: string;
  createdAt: string;
  ipAddress: string;
  details: any;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'BLOCKED';
  joinedAt?: string; // Kept for legacy if needed
  createdAt: string;
  avatar?: string;
  balance?: number; // Legacy, kept for compatibility
  ltv?: number;
  successRate?: number;
  ordersCount?: number;
  adminNotes?: string;
  Session?: any[];
  securityLogs?: SecurityLog[];
  orders?: any[];
  disputes?: any[];
  payments?: any[]; // Enriched with order/offer in Phase 3.1
  invoices?: any[]; // New field from Phase 3.1
  withdrawalRequests?: any[];
  payoutMethods?: AdminPayoutMethods;
  returns?: any[];
  lastLoginIp?: string;

  // 2026 Enhanced Fields
  customerBalance?: number;
  totalSpent?: number;
  loyaltyTier?: 'BASIC' | 'SILVER' | 'GOLD' | 'VIP' | 'ELITE';
  loyaltyPoints?: number;
  referralCode?: string;
  referralCount?: number;
  violationScore?: number;
  country?: string;
  countryCode?: string;
  emailVerifiedAt?: string;
  suspendedUntil?: string;
  suspendReason?: string;
  _count?: {
    violations: number;
    disputes: number;
    orders: number;
    referredUsers: number;
  };

  // Advanced Restrictions (2026)
  withdrawalsFrozen?: boolean;
  withdrawalFreezeNote?: string;
  withdrawalFreezeSignature?: string;
  orderLimit?: number;
  dailyOrderCount?: number;
  restrictionAlertMessage?: string;
}

interface CustomerState {
  customers: Customer[];
  isLoading: boolean;
  error: string | null;
  fetchCustomers: (options?: { search?: string }) => Promise<void>;
  customersSearchQuery: string;
  fetchCustomerById: (id: string) => Promise<Customer | null>;
  toggleStatus: (
    id: string,
    reason?: string,
    currentStatus?: Customer['status'],
    options?: { banKind?: 'BLOCKED' | 'SUSPENDED'; durationDays?: number },
  ) => Promise<void>;
  updateNotes: (id: string, notes: string) => Promise<void>;
  updateCustomer: (id: string, data: Partial<Customer>) => Promise<void>;
  updateCustomerRestrictions: (id: string, data: any) => Promise<void>;
  clearCustomerRestrictions: (id: string, signatureData?: any) => Promise<void>;
  subscribeToCustomerChanges: (id: string, onUpdate: () => void) => { unsubscribe: () => void };
}

import { supabase } from '../services/supabase';

export const useCustomerStore = create<CustomerState>((set, get) => ({
  customers: [],
  isLoading: false,
  error: null,
  customersSearchQuery: '',

  fetchCustomers: async (options) => {
    const search = options?.search?.trim() ?? get().customersSearchQuery;
    set({ isLoading: true, error: null, customersSearchQuery: search });
    try {
      const token = getAccessToken();
      const API_URL = import.meta.env.VITE_API_URL || 'https://api.e-tashleh.net';
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      const query = params.toString();
      const response = await fetch(`${API_URL}/users/admin/customers${query ? `?${query}` : ''}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to fetch customers');
      const data = await response.json();
      set({ customers: data, isLoading: false });
    } catch (err: any) {
      set({ error: err.message, isLoading: false });
    }
  },

  fetchCustomerById: async (id: string) => {
    const token = getAccessToken();
    const API_URL = import.meta.env.VITE_API_URL || 'https://api.e-tashleh.net';
    const response = await fetch(`${API_URL}/users/admin/customers/${id}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (!response.ok) return null;
    const text = await response.text();
    if (!text.trim()) return null;
    try {
      return JSON.parse(text) as Customer;
    } catch {
      return null;
    }
  },

  toggleStatus: async (id: string, reason?: string, currentStatus?: Customer['status'], options?: { banKind?: 'BLOCKED' | 'SUSPENDED'; durationDays?: number }) => {
    let status = currentStatus ?? get().customers.find(c => c.id === id)?.status;

    if (!status) {
      const fetched = await get().fetchCustomerById(id);
      if (!fetched) throw new Error('Customer not found');
      status = fetched.status;
    }

    const isCurrentlyBanned = status === 'SUSPENDED' || status === 'BLOCKED';
    const newStatus: Customer['status'] = isCurrentlyBanned
      ? 'ACTIVE'
      : (options?.banKind || 'SUSPENDED');
    const previousCustomers = get().customers;
    const durationDays = options?.durationDays;
    const suspendedUntil =
      newStatus === 'SUSPENDED' && durationDays
        ? new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString()
        : undefined;

    if (previousCustomers.some(c => c.id === id)) {
      set((state) => ({
        customers: state.customers.map(c =>
          c.id === id
            ? {
                ...c,
                status: newStatus,
                suspendReason: newStatus === 'ACTIVE' ? undefined : reason,
                suspendedUntil: newStatus === 'SUSPENDED' ? suspendedUntil : undefined,
              }
            : c
        )
      }));
    }

    try {
      const token = getAccessToken();
      const API_URL = import.meta.env.VITE_API_URL || 'https://api.e-tashleh.net';
      const response = await fetch(`${API_URL}/users/admin/customers/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          status: newStatus,
          reason,
          durationDays: newStatus === 'SUSPENDED' ? durationDays : undefined,
          suspendedUntil: newStatus === 'SUSPENDED' ? suspendedUntil : undefined,
        })
      });
      if (!response.ok) throw new Error('Failed to toggle status');
    } catch (err) {
      console.error(err);
      if (previousCustomers.some(c => c.id === id)) {
        set({ customers: previousCustomers });
      }
      throw err;
    }
  },

  updateCustomer: async (id, data) => {
    const previousCustomers = get().customers;
    
    // Optimistic Update
    set((state) => ({
      customers: state.customers.map(c => String(c.id) === String(id) ? { ...c, ...data } : c)
    }));

    try {
      const token = getAccessToken();
      const API_URL = import.meta.env.VITE_API_URL || 'https://api.e-tashleh.net';
      const response = await fetch(`${API_URL}/users/admin/customers/${id}/update`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });
      if (!response.ok) throw new Error('Failed to update customer');
    } catch (err) {
      console.error(err);
      // Revert on failure
      set({ customers: previousCustomers });
    }
  },

  updateNotes: async (id: string, notes: string) => {
    const previousCustomers = get().customers;

    // Optimistic Update
    set((state) => ({
      customers: state.customers.map(c => String(c.id) === String(id) ? { ...c, adminNotes: notes } : c)
    }));

    try {
      const token = getAccessToken();
      const API_URL = import.meta.env.VITE_API_URL || 'https://api.e-tashleh.net';
      const response = await fetch(`${API_URL}/users/admin/customers/${id}/notes`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ notes })
      });
      if (!response.ok) throw new Error('Failed to update notes');
    } catch (err) {
      console.error(err);
      // Revert on failure
      set({ customers: previousCustomers });
    }
  },

  updateCustomerRestrictions: async (id, data) => {
    try {
      const token = getAccessToken();
      const API_URL = import.meta.env.VITE_API_URL || 'https://api.e-tashleh.net';
      const response = await fetch(`${API_URL}/users/admin/customers/${id}/restrictions`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });
      if (!response.ok) throw new Error('Failed to update restrictions');
      
      // Update local state
      set((state) => ({
        customers: state.customers.map(c => c.id === id ? { ...c, ...data } : c)
      }));
    } catch (err) {
      console.error(err);
      throw err;
    }
  },

  clearCustomerRestrictions: async (id, signatureData) => {
    try {
      const token = getAccessToken();
      const API_URL = import.meta.env.VITE_API_URL || 'https://api.e-tashleh.net';
      const response = await fetch(`${API_URL}/users/admin/customers/${id}/clear-restrictions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(signatureData || {})
      });
      if (!response.ok) throw new Error('Failed to clear restrictions');
    } catch (err) {
      console.error(err);
      throw err;
    }
  },

  subscribeToCustomerChanges: (id: string, onUpdate: () => void) => {
    // Phase 5: Luxury Real-time Sync (2026 Standard)
    // Subscribe to all relevant financial tables for this specific customer
    const channel = supabase
      .channel(`customer-finance-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payment_transactions', filter: `customer_id=eq.${id}` }, onUpdate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wallet_transactions', filter: `user_id=eq.${id}` }, onUpdate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'withdrawal_requests', filter: `user_id=eq.${id}` }, onUpdate)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'users', filter: `id=eq.${id}` }, onUpdate)
      .subscribe();

    return {
      unsubscribe: () => {
        supabase.removeChannel(channel);
      }
    };
  }
}));

// Helper for fetch PATCH
async function Patch(url: string, token: string | null) {
  return fetch(url, {
    method: 'PATCH',
    headers: { 'Authorization': `Bearer ${token}` }
  });
}

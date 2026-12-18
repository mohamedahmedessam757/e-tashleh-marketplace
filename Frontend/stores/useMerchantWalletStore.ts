import { create } from 'zustand';
import { supabase } from '../services/supabase';
import { getCurrentUserId } from '../utils/auth';

export interface Transaction {
  id: string;
  createdAt: string;
  type: string;
  transactionType: string;
  orderId?: string;
  amount: number;
  balanceAfter?: number;
  description?: string;
  status?: string;
  payment?: {
    orderId?: string;
    status?: string;
    order?: {
      id?: string;
      orderNumber?: string;
      status?: string;
    };
  };
}

import type { StripeConnectDisplay } from '../types/payout-account';

interface BankDetails {
  bankName: string | null;
  accountHolder: string | null;
  iban: string | null;
  maskedIban?: string | null;
  swift?: string | null;
  verified: boolean;
  isLinked?: boolean;
  verificationStatus?: 'NOT_LINKED' | 'PENDING_REVIEW' | 'VERIFIED';
  stripeOnboarded: boolean;
  stripeAccountId: string | null;
  stripeLedgerWithdrawal?: boolean;
}

interface MerchantWalletState {
  stats: {
    available: number;
    pending: number;
    frozen: number;
    totalSales: number;
    netEarnings: number;
    totalWalletBalance: number;
    ledgerNetProfit: number;
    merchantShareTotal: number;
    completedOrders: number;
    loyaltyTier: string;
    performanceScore: number;
    rating: number;
    storeName: string;
    referralCode?: string;
    referralCount: number;
    loyaltyPoints: number;
    pendingRewards: number;
    monthlyRewards: number;
    profitPercentage: number;
    referralWindowDays?: number;
    earnedReferralProfits: number;
    storeId?: string;
    tierBenefits: { ar: string; en: string }[];
    nextTierBenefits: { ar: string; en: string }[];
    stripeOnboarded: boolean;
    stripeAccountId?: string;
    stripePhase?: string | null;
    withdrawalCapPercent?: number;
    maxWithdrawableAmount?: number;
    hasOpenReturnOrDispute?: boolean;
    openCasesCount?: number;
    withdrawalRestrictionMessageAr?: string | null;
    withdrawalRestrictionMessageEn?: string | null;
    pendingLiabilities?: number;
    obligationsTotalDue?: number;
    disputeHoldEnabled?: boolean;
    disputeHoldPercent?: number;
    disputeHoldAmount?: number;
  };
  withdrawalRequests: any[];
  withdrawalLimits: { min: number; max: number; tier?: string; stripeConnectEnabled?: boolean; payoutMethods?: string[] };
  bankDetails: BankDetails | null;
  stripeConnectInfo: StripeConnectDisplay | null;
  transactions: Transaction[];
  notifications: any[];
  obligations: {
    totalDue: number;
    lines: Array<{
      id: string;
      kind: string;
      amount: number;
      signedAmount: number;
      status: 'OPEN' | 'SETTLED';
      createdAt: string;
      orderId?: string | null;
      offerId?: string | null;
      source: string;
      descriptionAr: string;
      descriptionEn: string;
      partName?: string | null;
    }>;
  };
  isLoading: boolean;
  walletLoadedFor: string | null;

  // Actions
  fetchWallet: (filters?: { startDate?: string; endDate?: string }) => Promise<void>;
  fetchObligations: () => Promise<void>;
  createObligationCheckout: (lineIds: string[]) => Promise<{ url: string; sessionId?: string; amount: number }>;
  payObligationsFromWallet: (
    lineIds: string[],
    expectedAmount: number,
  ) => Promise<{ charged: number; obligationsTotalDue: number }>;
  confirmObligationPayment: (params: {
    sessionId?: string;
    paymentIntentId?: string;
  }) => Promise<{ paid: boolean; status: string; obligationsTotalDue?: number }>;
  fetchWithdrawalData: () => Promise<void>;
  fetchBankDetails: () => Promise<void>;
  saveBankDetails: (details: { bankName: string; accountHolder: string; iban: string; swift?: string }) => Promise<{ success: boolean; message: string }>;
  requestWithdrawal: (amount: number, payoutMethod?: string) => Promise<{ success: boolean; message: string }>;
  cancelWithdrawal: (requestId: string) => Promise<{ success: boolean; message: string }>;
  getStripeOnboardingUrl: () => Promise<string>;
  refreshStripeStatus: () => Promise<{
    success: boolean;
    onboarded: boolean;
    stripeDisplay?: StripeConnectDisplay | null;
    storeStatus?: string;
    detailsSubmitted?: boolean;
    stripePhase?: string | null;
  }>;
}

export const useMerchantWalletStore = create<MerchantWalletState>((set, get) => ({
  stats: {
    available: 0,
    pending: 0,
    frozen: 0,
    totalSales: 0,
    netEarnings: 0,
    totalWalletBalance: 0,
    ledgerNetProfit: 0,
    merchantShareTotal: 0,
    completedOrders: 0,
    loyaltyTier: 'BASIC',
    performanceScore: 0,
    rating: 0,
    storeName: '',
    referralCount: 0,
    loyaltyPoints: 0,
    pendingRewards: 0,
    monthlyRewards: 0,
    profitPercentage: 1,
    referralWindowDays: 180,
    earnedReferralProfits: 0,
    storeId: '',
    tierBenefits: [],
    nextTierBenefits: [],
    stripeOnboarded: false,
    stripeAccountId: ''
  },
  withdrawalRequests: [],
  withdrawalLimits: { min: 50, max: 10000 },
  bankDetails: null,
  stripeConnectInfo: null,
  transactions: [],
  notifications: [],
  obligations: { totalDue: 0, lines: [] },
  isLoading: true,
  walletLoadedFor: null,

  fetchWallet: async (filters) => {
    const currentUserId = getCurrentUserId();
    if (get().walletLoadedFor !== currentUserId) set({ isLoading: true });
    try {
      const { client } = await import('../services/api/client');
      let url = '/payments/merchant/dashboard';
      const params = new URLSearchParams();
      if (filters?.startDate) params.append('startDate', filters.startDate);
      if (filters?.endDate) params.append('endDate', filters.endDate);
      if (params.toString()) url += `?${params.toString()}`;

      const response = await client.get(url);
      const { stats, transactions, notifications, withdrawalLimits } = response.data;

      set({
        stats: stats,
        transactions: transactions,
        notifications: notifications || [],
        ...(withdrawalLimits ? { withdrawalLimits } : {}),
        isLoading: false,
        walletLoadedFor: currentUserId,
      });
      void get().fetchObligations();
    } catch (error) {
      console.error('Failed to fetch merchant wallet dashboard', error);
      set({ isLoading: false });
    }
  },

  fetchObligations: async () => {
    try {
      const { client } = await import('../services/api/client');
      const response = await client.get('/payments/merchant/obligations');
      set({
        obligations: {
          totalDue: Number(response.data?.totalDue || 0),
          lines: Array.isArray(response.data?.lines) ? response.data.lines : [],
        },
      });
    } catch (error) {
      console.error('Failed to fetch merchant obligations', error);
    }
  },

  createObligationCheckout: async (lineIds) => {
    const { client } = await import('../services/api/client');
    const response = await client.post('/payments/merchant/obligations/checkout', {
      frontendUrl: window.location.origin,
      lineIds,
    });
    return {
      url: String(response.data?.url || ''),
      sessionId: response.data?.sessionId,
      amount: Number(response.data?.amount || 0),
    };
  },

  payObligationsFromWallet: async (lineIds, expectedAmount) => {
    const { client } = await import('../services/api/client');
    const response = await client.post('/payments/merchant/obligations/pay-from-wallet', {
      lineIds,
      expectedAmount,
    });
    await Promise.all([get().fetchObligations(), get().fetchWallet()]);
    return {
      charged: Number(response.data?.charged ?? 0),
      obligationsTotalDue: Number(response.data?.obligationsTotalDue ?? 0),
    };
  },

  confirmObligationPayment: async ({ sessionId, paymentIntentId }) => {
    const { client } = await import('../services/api/client');
    const response = await client.post('/payments/merchant/obligations/confirm', {
      sessionId,
      paymentIntentId,
    });
    await Promise.all([get().fetchObligations(), get().fetchWallet()]);
    return {
      paid: Boolean(response.data?.paid),
      status: String(response.data?.status || ''),
      obligationsTotalDue: Number(response.data?.obligationsTotalDue ?? 0),
    };
  },

  fetchWithdrawalData: async () => {
    try {
        const { client } = await import('../services/api/client');
        const [reqRes, limitsRes] = await Promise.all([
            client.get('/payments/withdrawals'),
            client.get('/payments/merchant/withdrawal-limits'),
        ]);
        set({ 
            withdrawalRequests: reqRes.data,
            withdrawalLimits: limitsRes.data 
        });
    } catch (error) {
        console.error('Failed to fetch withdrawal data', error);
    }
  },

  fetchBankDetails: async () => {
    try {
        const { client } = await import('../services/api/client');
        const [bankRes, stripeRes] = await Promise.all([
            client.get('/payments/merchant/bank-details'),
            client.get('/stripe/status').catch(() => ({ data: {} })),
        ]);
        const stripeOnboarded = Boolean(
          stripeRes.data?.stripeReady ?? stripeRes.data?.stripeOnboarded ?? bankRes.data?.stripeOnboarded,
        );
        const stripeAccountId =
          stripeRes.data?.stripeAccountId ?? bankRes.data?.stripeAccountId ?? null;
        set({
            bankDetails: {
              ...bankRes.data,
              stripeOnboarded: stripeOnboarded || Boolean(bankRes.data?.stripeOnboarded),
              stripeAccountId,
            },
            stripeConnectInfo: stripeRes.data?.stripeDisplay ?? get().stripeConnectInfo,
        });
        const currentStats = get().stats;
        if (currentStats) {
            set({
                stats: {
                    ...currentStats,
                    stripeOnboarded: stripeOnboarded || Boolean(currentStats.stripeOnboarded),
                    stripeAccountId: stripeAccountId ?? currentStats.stripeAccountId,
                    stripePhase: stripeRes.data?.stripePhase ?? (currentStats as any).stripePhase,
                },
            });
        }
    } catch (error) {
        console.error('Failed to fetch bank details', error);
    }
  },

  saveBankDetails: async (details) => {
    try {
        const { client } = await import('../services/api/client');
        const response = await client.post('/payments/merchant/bank-details', details);
        if (response.data?.bankDetails) {
            set({ bankDetails: response.data.bankDetails });
        } else {
            useMerchantWalletStore.getState().fetchBankDetails();
        }
        return { success: true, message: response.data.message || 'Bank details saved!' };
    } catch (error: any) {
        return { success: false, message: error.response?.data?.message || 'Failed to save bank details' };
    }
  },

  requestWithdrawal: async (amount, payoutMethod = 'BANK_TRANSFER') => {
    try {
        const { client } = await import('../services/api/client');
        await client.post('/payments/merchant/withdraw', { amount, payoutMethod });
        useMerchantWalletStore.getState().fetchWithdrawalData();
        useMerchantWalletStore.getState().fetchWallet();
        return { success: true, message: 'Request submitted successfully' };
    } catch (error: any) {
        return { success: false, message: error.response?.data?.message || 'Failed to submit request' };
    }
  },

  cancelWithdrawal: async (requestId) => {
    try {
        const { client } = await import('../services/api/client');
        await client.post(`/payments/merchant/withdrawals/${requestId}/cancel`);
        useMerchantWalletStore.getState().fetchWithdrawalData();
        useMerchantWalletStore.getState().fetchWallet();
        return { success: true, message: 'Request cancelled' };
    } catch (error: any) {
        return { success: false, message: error.response?.data?.message || 'Failed to cancel request' };
    }
  },

  getStripeOnboardingUrl: async () => {
    try {
        const { client } = await import('../services/api/client');
        const response = await client.post('/stripe/onboarding-link');
        return response.data.url;
    } catch (error: any) {
        console.error('Failed to get onboarding URL', error);
        throw error;
    }
  },

  refreshStripeStatus: async () => {
    try {
        const { client } = await import('../services/api/client');
        const response = await client.get('/stripe/status');
        const onboarded = Boolean(response.data.stripeReady ?? response.data.stripeOnboarded);
        const stripeDisplay = response.data.stripeDisplay ?? null;
        const storeStatus = response.data.storeStatus as string | undefined;
        const detailsSubmitted = Boolean(response.data.stripeDetailsSubmitted);
        const stripePhase = (response.data.stripePhase as string | undefined) || null;
        const stripeAccountId = response.data.stripeAccountId ?? null;

        const currentStats = get().stats;
        set({
          stats: {
            ...currentStats,
            stripeOnboarded: onboarded || Boolean(currentStats.stripeOnboarded),
            stripeAccountId: stripeAccountId ?? currentStats.stripeAccountId,
            stripePhase: stripePhase ?? (currentStats as any).stripePhase,
          },
          stripeConnectInfo: stripeDisplay,
        });

        const currentBank = get().bankDetails;
        if (currentBank) {
          set({
            bankDetails: {
              ...currentBank,
              stripeOnboarded: onboarded || Boolean(currentBank.stripeOnboarded),
              stripeAccountId: stripeAccountId ?? currentBank.stripeAccountId,
            },
          });
        }

        // Refresh wallet/bank without wiping Connect flags if dashboard lags.
        await Promise.all([
          get().fetchWallet(),
          get().fetchBankDetails(),
        ]).catch((err) => console.error('Background refetch failed', err));

        // Re-assert live Stripe flags after dashboard merge.
        const afterStats = get().stats;
        set({
          stats: {
            ...afterStats,
            stripeOnboarded: onboarded || Boolean(afterStats.stripeOnboarded),
            stripeAccountId: stripeAccountId ?? afterStats.stripeAccountId,
            stripePhase: stripePhase ?? (afterStats as any).stripePhase,
          },
          stripeConnectInfo: stripeDisplay ?? get().stripeConnectInfo,
        });

        try {
          const { useVendorStore } = await import('./useVendorStore');
          if (storeStatus) {
            useVendorStore.getState().setVendorStatus(storeStatus as any);
          }
          await useVendorStore.getState().fetchVendorProfile();
        } catch (profileErr) {
          console.warn('Failed to refresh vendor profile after Stripe status', profileErr);
        }
        
        return { success: true, onboarded, stripeDisplay, storeStatus, detailsSubmitted, stripePhase };
    } catch (error) {
        console.error('Failed to refresh stripe status', error);
        return { success: false, onboarded: false, stripeDisplay: null, detailsSubmitted: false, stripePhase: null };
    }
  },
}));


// Real-time subscription outside the store so we can call it where needed
let channel: ReturnType<typeof supabase.channel> | null = null;
let walletRefreshTimer: ReturnType<typeof setTimeout> | null = null;
let pendingWithdrawalsRefresh = false;

const scheduleWalletRefresh = (withWithdrawals = false) => {
    if (withWithdrawals) pendingWithdrawalsRefresh = true;
    if (walletRefreshTimer) clearTimeout(walletRefreshTimer);
    walletRefreshTimer = setTimeout(() => {
        walletRefreshTimer = null;
        const state = useMerchantWalletStore.getState();
        if (pendingWithdrawalsRefresh) {
            pendingWithdrawalsRefresh = false;
            void state.fetchWithdrawalData();
        }
        void state.fetchWallet();
    }, 600);
};

export const subscribeToMerchantWalletUpdates = (userId: string, storeId?: string) => {
    if (channel) {
        supabase.removeChannel(channel);
    }

    channel = supabase.channel(`merchant-wallet-${userId}`)
        .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'wallet_transactions', filter: `user_id=eq.${userId}` },
            payload => {

                scheduleWalletRefresh();
            }
        )
        .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'stores', filter: `owner_id=eq.${userId}` },
            payload => {

                scheduleWalletRefresh();
            }
        )
        .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'escrow_transactions' },
            () => {
                scheduleWalletRefresh();
            },
        );

    if (storeId) {
        channel.on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'orders', filter: `store_id=eq.${storeId}` },
            payload => {

                scheduleWalletRefresh();
            }
        )
        .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'withdrawal_requests', filter: `store_id=eq.${storeId}` },
            payload => {

                scheduleWalletRefresh(true);
            }
        );
    }

    channel.subscribe();

    return () => {
        if (walletRefreshTimer) {
            clearTimeout(walletRefreshTimer);
            walletRefreshTimer = null;
        }
        pendingWithdrawalsRefresh = false;
        if (channel) {
            supabase.removeChannel(channel);
            channel = null;
        }
    };
};

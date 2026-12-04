import axios from 'axios';
import axiosRetry from 'axios-retry';
import localforage from 'localforage';

// Production backend API URL
const PROD_API = 'https://irshad-backend-production.up.railway.app/api/v1';
const API_BASE = import.meta.env.DEV && import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL : PROD_API;
const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  },
});

// Configure automatic retries for network resilience
export const formatLogoUrl = (url) => {
  if (!url || typeof url !== 'string') return null;
  if (url.startsWith('http')) return url;
  // Fallback to prod or local URL
  const baseUrl = API_BASE.replace(/\/api\/v1$/, '');
  return `${baseUrl.replace(/\/api\/v1$/, '')}${url}`;
};

axiosRetry(api, {
  retries: 3,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (error) => {
    // Retry on network errors or 5xx status codes
    return axiosRetry.isNetworkOrIdempotentRequestError(error) || (error.response && error.response.status >= 500);
  }
});

// Attach token to requests if it exists
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Keep client quota/profile synchronized globally across web actions
api.interceptors.response.use(
  (response) => {
    const screenUsage = response?.data?.data?.screen_usage || response?.data?.screen_usage;
    const purificationUsage = response?.data?.data?.purification_usage || response?.data?.purification_usage;
    const usageSummary = response?.data?.data?.usage_summary || response?.data?.usage_summary;
    if (screenUsage || purificationUsage || usageSummary) {
      window.dispatchEvent(new CustomEvent('quota:updated', {
        detail: {
          ...(screenUsage && typeof screenUsage === 'object' ? { screenUsage } : {}),
          ...(purificationUsage && typeof purificationUsage === 'object' ? { purificationUsage } : {}),
          ...(usageSummary && typeof usageSummary === 'object' ? { usageSummary } : {}),
        },
      }));
    }
    return response;
  },
  (error) => {
    if (
      error.response?.status === 403 &&
      (error.response?.data?.upgrade_required || error.response?.data?.error === 'Upgrade Required')
    ) {
      window.dispatchEvent(new CustomEvent('quota:upgrade-required', { detail: error.response?.data }));
    }
    if (error.response && error.response.status === 401) {
      // Avoid redirecting if already on auth pages
      const isAuthPage = window.location.pathname === '/login' || window.location.pathname === '/register';
      if (!isAuthPage) {
        localStorage.removeItem('auth_token');
        window.dispatchEvent(new CustomEvent('auth:unauthorized'));
        
        // Fallback for non-React contexts or before React handles it
        setTimeout(() => {
          if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
            window.location.href = '/login';
          }
        }, 1000);
      }
    }
    return Promise.reject(error);
  }
);

export const loginUser = async (credentials) => {
  const response = await api.post('/login', credentials);
  return response.data;
};

export const googleLoginUser = async (credential) => {
  const response = await api.post('/auth/google', { credential });
  return response.data;
};

export const registerUser = async (data) => {
  const response = await api.post('/register', data);
  return response.data;
};

export const fetchProfile = async () => {
  const response = await api.get('/profile', { params: { _cb: Date.now() } });
  return response.data;
};

export const updateProfile = async (data) => {
  const response = await api.put('/profile', data);
  localforage.removeItem('irshad_portfolio_cache');
  return response.data;
};

export const deleteAccount = async () => {
  const response = await api.delete('/account');
  return response.data;
};

export const resendVerification = async () => {
  const response = await api.post('/email/verification-notification');
  return response.data;
};

const PORTFOLIO_CACHE_KEY = 'irshad_portfolio_cache';

export const clearPortfolioCache = async () => {
  await localforage.removeItem(PORTFOLIO_CACHE_KEY);
};

export const fetchPortfolio = async (options = {}) => {
  const forceRefresh = options?.forceRefresh === true;
  try {
    const response = await api.get('/portfolio');
    await localforage.setItem(PORTFOLIO_CACHE_KEY, response.data);
    return response.data;
  } catch (error) {
    // On failure, return cached data only if not explicitly bypassed after a mutation
    if (!forceRefresh) {
      const cached = await localforage.getItem(PORTFOLIO_CACHE_KEY);
      if (cached) return cached;
    }
    throw error;
  }
};

export const addHolding = async (data) => {
  const response = await api.post('/portfolio', data);
  await clearPortfolioCache();
  return response.data;
};

export const addBulkHoldings = async (holdings, mode = 'merge') => {
  const response = await api.post('/portfolio/bulk', { holdings, mode });
  await clearPortfolioCache();
  return response.data;
};

export const parseStatement = async (file, password = '') => {
  const formData = new FormData();
  formData.append('statement', file);
  if (password) {
    formData.append('password', password);
  }
  const response = await api.post('/portfolio/statement/parse', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
  });
  return response.data;
};

export const removeHolding = async (id) => {
  const response = await api.delete(`/portfolio/${id}`);
  await clearPortfolioCache();
  return response.data;
};

export const linkBroker = async (brokerName) => {
  const response = await api.post('/broker/link', { broker_name: brokerName });
  return response.data;
};

export const updateHolding = async (id, data) => {
  const response = await api.put(`/portfolio/${id}`, data);
  await clearPortfolioCache();
  return response.data;
};

export const fetchWatchlist = async () => {
  const response = await api.get('/watchlist');
  return response.data;
};

export const addToWatchlist = async (symbol, alert_whatsapp = false, alert_email = false) => {
  const response = await api.post('/watchlist', { symbol, alert_whatsapp, alert_email });
  localforage.removeItem('irshad_portfolio_cache'); // Invalidate portfolio cache to reflect new watchlist state
  return response.data;
};

export const addMultipleToWatchlist = async (symbols, alert_inapp = false, alert_push = false, alert_email = false) => {
  const response = await api.post('/watchlist/bulk', { symbols, alert_inapp, alert_push, alert_email });
  localforage.removeItem('irshad_portfolio_cache');
  return response.data;
};

/**
 * Single-request onboarding: bulk-adds all stocks to watchlist AND marks user onboarded.
 * Much faster than N separate addToWatchlist() + updateProfile() calls.
 */
export const onboardUser = async ({ symbols, alert_email, alert_inapp, alert_push, phone_number, risk_profile }) => {
  const response = await api.post('/onboard', { symbols, alert_email, alert_inapp, alert_push, phone_number, risk_profile });
  localforage.removeItem('irshad_portfolio_cache'); // Invalidate portfolio/watchlist cache on onboarding
  return response.data; // { message, user }
};

export const updateWatchlist = async (symbol, data) => {
  const response = await api.put(`/watchlist/${symbol}`, data);
  localforage.removeItem('irshad_portfolio_cache');
  return response.data;
};

export const removeFromWatchlist = async (symbol) => {
  const response = await api.delete(`/watchlist/${symbol}`);
  localforage.removeItem('irshad_portfolio_cache');
  return response.data;
};

export const fetchSectors = async () => {
  const res = await api.get('/sectors');
  return res.data;
};

export const fetchNgxStocks = async () => {
  // Add a cache-buster so Cloudflare CDN or the browser never returns a stale empty list
  const response = await api.get('/stocks/ngx', { params: { _cb: Date.now(), per_page: 1000 } });
  const res = response.data;
  
  if (res && res.data && Array.isArray(res.data.data)) {
    return { data: res.data.data };
  }
  
  return res;
};

export const fetchHalalDirectory = async (params = {}) => {
  try {
    const response = await api.get('/directory', { params: { _cb: Date.now(), ...params } });
    return response.data?.data || response.data;
  } catch (err) {
    console.error('Failed to fetch halal directory from API:', err);
    return null;
  }
};

export const searchStocks = async (query) => {
  const response = await api.get('/stocks/search', { params: { query } });
  return response.data;
};

export const fetchBaskets = async () => {
  const response = await api.get('/stocks/baskets', { params: { _cb: Date.now() } });
  return response.data;
};

export const fetchBasketDetails = async (id) => {
  const response = await api.get(`/stocks/baskets/${id}`, { params: { _cb: Date.now() } });
  return response.data;
};

export const createBasket = async (data) => {
  const response = await api.post('/stocks/baskets', data);
  localforage.removeItem('irshad_baskets_cache').catch(() => {});
  return response.data;
};

export const updateBasket = async (id, data) => {
  const response = await api.put(`/stocks/baskets/${id}`, data);
  localforage.removeItem('irshad_baskets_cache').catch(() => {});
  return response.data;
};

export const deleteBasket = async (id) => {
  const response = await api.delete(`/stocks/baskets/${id}`);
  localforage.removeItem('irshad_baskets_cache').catch(() => {});
  return response.data;
};

export const investInBasket = async (id, amount) => {
  const response = await api.post(`/stocks/baskets/${id}/invest`, { amount });
  localforage.removeItem('irshad_portfolio_cache').catch(() => {});
  return response.data;
};


export const fetchPlans = async () => {
  const response = await api.get('/plans');
  return response.data;
};

export const fetchStockDetails = async (symbol) => {
  const response = await api.get(`/stocks/${symbol}`, { params: { _cb: Date.now() } });
  return response.data;
};

export const fetchAiAnalysis = async (symbol) => {
  const response = await api.get(`/stocks/${symbol}/analysis`);
  return response.data;
};

export const chatAboutStock = async (symbol, question) => {
  const response = await api.post(`/stocks/${symbol}/chat`, { question });
  return response.data;
};

export const fetchComplianceChanges = async () => {
  const response = await api.get('/stocks/compliance-changes');
  return response.data;
};

export const fetchPortfolioMovers = async () => {
  const response = await api.get('/portfolio/movers');
  return response.data;
};

export const fetchAaoifiScreening = async (symbol) => {
  try {
    const response = await api.get(`/stocks/${symbol}/aaoifi-screening`, { params: { _cb: Date.now() } });
    return response.data;
  } catch (error) {
    console.error(`Error fetching AAOIFI screening for ${symbol}:`, error);
    throw error;
  }
};

export const fetchNews = async () => {
  const response = await api.get('/news');
  return response.data;
};

export const fetchPriceAlerts = async () => {
  const response = await api.get('/alerts');
  return response.data;
};

export const setPriceAlert = async (symbol, targetPrice) => {
  const response = await api.post(`/stocks/${symbol}/alerts`, { target_price: targetPrice });
  return response.data;
};

export const deletePriceAlert = async (id) => {
  const response = await api.delete(`/alerts/${id}`);
  return response.data;
};

export const fetchHistory = async () => {
  const response = await api.get('/history');
  return response.data;
};

export const fetchProducts = async () => {
  const response = await api.get('/products');
  return response.data;
};

// ==========================================
// ADMIN ENDPOINTS
// ==========================================

export const fetchAdminUsers = async (page = 1, search = '') => {
  const response = await api.get(`/admin/users?page=${page}&search=${encodeURIComponent(search)}`);
  return response.data;
};

export const createAdminUser = async (data) => {
  const response = await api.post('/admin/users', data);
  return response.data;
};

export const updateAdminUser = async (id, data) => {
  const response = await api.put(`/admin/users/${id}`, data);
  return response.data;
};

export const deleteAdminUser = async (id) => {
  const response = await api.delete(`/admin/users/${id}`);
  return response.data;
};

export const overrideAdminUserPlan = async (id, planSlug, expiresAt = null, note = '', billingCycle = 'yearly') => {
  const response = await api.post(`/admin/users/${id}/override-plan`, {
    plan_slug: planSlug,
    billing_cycle: billingCycle,
    expires_at: expiresAt,
    note,
  });
  return response.data;
};

export const fetchAdminUserAnalytics = async (id) => {
  const response = await api.get(`/admin/users/${id}/analytics`);
  return response.data;
};

export const fetchAdminFinances = async ({
  page = 1,
  perPage = 20,
  search = '',
  status = 'all',
  type = 'all',
  gateway = 'all',
  plan = 'all',
  billingCycle = 'all',
  dateFrom = '',
  dateTo = '',
} = {}) => {
  const params = new URLSearchParams({ page: String(page), per_page: String(perPage) });
  if (search) params.set('search', search);
  if (status && status !== 'all') params.set('status', status);
  if (type && type !== 'all') params.set('type', type);
  if (gateway && gateway !== 'all') params.set('gateway', gateway);
  if (plan && plan !== 'all') params.set('plan', plan);
  if (billingCycle && billingCycle !== 'all') params.set('billing_cycle', billingCycle);
  if (dateFrom) params.set('date_from', dateFrom);
  if (dateTo) params.set('date_to', dateTo);
  const response = await api.get(`/admin/finances?${params.toString()}`);
  return response.data;
};

export const exportAdminFinancesCsv = async ({
  search = '',
  status = 'all',
  type = 'all',
  gateway = 'all',
  plan = 'all',
  billingCycle = 'all',
  dateFrom = '',
  dateTo = '',
} = {}) => {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (status && status !== 'all') params.set('status', status);
  if (type && type !== 'all') params.set('type', type);
  if (gateway && gateway !== 'all') params.set('gateway', gateway);
  if (plan && plan !== 'all') params.set('plan', plan);
  if (billingCycle && billingCycle !== 'all') params.set('billing_cycle', billingCycle);
  if (dateFrom) params.set('date_from', dateFrom);
  if (dateTo) params.set('date_to', dateTo);
  const response = await api.get(`/admin/finances/export?${params.toString()}`, {
    responseType: 'blob',
  });
  return response.data;
};

export const verifyAdminFinanceTransaction = async (id) => {
  const response = await api.post(`/admin/finances/${id}/verify`);
  return response.data;
};

// Admin Ticker Management
export const updateTickerAbout = async (symbol, data) => {
  const response = await api.put(`/admin/stocks/${symbol}`, data);
  return response.data;
};

export const addTickerNews = async (symbol, data) => {
  const response = await api.post(`/admin/stocks/${symbol}/news`, data);
  return response.data;
};

export const deleteTickerNews = async (symbol, newsId) => {
  const response = await api.delete(`/admin/stocks/${symbol}/news/${newsId}`);
  return response.data;
};

export const uploadTickerVideo = async (symbol, formData, onProgress) => {
  const response = await api.post(`/admin/stocks/${symbol}/video`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        onProgress(pct, progressEvent.loaded, progressEvent.total);
      }
    },
  });
  return response.data;
};

export const deleteTickerVideo = async (symbol) => {
  const response = await api.delete(`/admin/stocks/${symbol}/video`);
  return response.data;
};

export const overrideStockStatus = async (symbol, data) => {
  const response = await api.put(`/stocks/${symbol}/status`, data);
  return response.data;
};

export const updateAaoifiData = async (symbol, data) => {
  const response = await api.put(`/stocks/${symbol}/aaoifi`, data);
  return response.data;
};

export const createResource = async (data) => {
  const response = await api.post('/resources', data);
  return response.data;
};

export const updateResource = async (id, data) => {
  const response = await api.put(`/resources/${id}`, data);
  return response.data;
};

export const deleteResource = async (id) => {
  const response = await api.delete(`/resources/${id}`);
  return response.data;
};

// Global Settings
export const getSettings = async () => {
  const response = await api.get('/settings');
  return response.data;
};

export const updateSettings = async (settings) => {
  const response = await api.put('/admin/settings', { settings });
  return response.data;
};

// ==========================================
// MOCK ENDPOINTS FOR PUBLIC OVERVIEW DASHBOARD
// ==========================================
export const fetchOverviewStats = async () => {
  return await api.get('/public/stats');
};

export const fetchRecentScreenings = async () => {
  return await api.get('/public/recent-screenings');
};

export const fetchLatestReports = async () => {
  return await api.get('/public/latest-reports');
};

export const fetchBusinessNewsOverview = async () => {
  return await api.get('/public/business-news');
};

export default api;

// ==========================================
// UPDATES — News & Insights
// ==========================================

export const fetchUpdatesNews = async () => {
  const response = await api.get('/updates/news');
  return response.data;
};

export const fetchDigestPreference = async () => {
  const response = await api.get('/updates/digest');
  return response.data;
};

export const updateDigestPreference = async (prefs) => {
  const response = await api.put('/updates/digest', prefs);
  return response.data;
};

// ==========================================
// INBOX — User Notifications
// ==========================================

export const fetchInboxNotifications = async (params = {}) => {
  const response = await api.get('/notifications/inbox', { params });
  return response.data;
};

export const fetchUnreadCount = async () => {
  const response = await api.get('/notifications/unread-count');
  return response.data;
};

export const markNotificationRead = async (id) => {
  const response = await api.put(`/notifications/${id}/read`);
  return response.data;
};

export const markAllNotificationsRead = async () => {
  const response = await api.put('/notifications/read-all');
  return response.data;
};

export const archiveNotification = async (id) => {
  const response = await api.put(`/notifications/${id}/archive`);
  return response.data;
};

export const deleteNotification = async (id) => {
  const response = await api.delete(`/notifications/${id}`);
  return response.data;
};

// ==========================================
// AI CHATBOARD — Assistant & Support
// ==========================================

export const fetchChatConversations = async () => {
  const response = await api.get('/chat/conversations');
  return response.data;
};

export const fetchChatConversation = async (id) => {
  const response = await api.get(`/chat/conversations/${id}`);
  return response.data;
};

export const sendChatMessage = async (message, conversationId = null) => {
  const payload = { message };
  if (conversationId) payload.conversation_id = conversationId;
  const response = await api.post('/chat/message', payload);
  return response.data;
};

export const sendPublicChatMessage = async (message, history = []) => {
  const response = await api.post('/chat/public', { message, history });
  return response.data;
};

export const submitChatFeedback = async (messageId, feedback) => {
  const response = await api.post(`/chat/messages/${messageId}/feedback`, { feedback });
  return response.data;
};

export const escalateChatConversation = async (conversationId, note = '') => {
  const response = await api.post(`/chat/conversations/${conversationId}/escalate`, { note });
  window.dispatchEvent(new Event('suggestions-updated'));
  return response.data;
};

export const resumeChatWithAi = async (conversationId) => {
  const response = await api.post(`/chat/conversations/${conversationId}/resume-ai`);
  return response.data;
};

export const fetchAdminChatConversations = async (filter = 'all') => {
  const response = await api.get('/admin/chat/conversations', { params: { filter } });
  return response.data;
};

export const fetchAdminChatConversation = async (conversationId) => {
  const response = await api.get(`/admin/chat/conversations/${conversationId}`);
  return response.data;
};

export const replyAdminChatConversation = async (conversationId, reply, notifyEmail = true) => {
  const response = await api.post(`/admin/chat/conversations/${conversationId}/reply`, {
    reply,
    notify_email: notifyEmail,
  });
  window.dispatchEvent(new Event('suggestions-updated'));
  return response.data;
};

export const updateAdminChatStatus = async (conversationId, status) => {
  const response = await api.post(`/admin/chat/conversations/${conversationId}/status`, { status });
  window.dispatchEvent(new Event('suggestions-updated'));
  return response.data;
};

// ==========================================
// INSTITUTIONAL PORTAL & DEMO PRESETS
// ==========================================

export const fetchInstitutionDemoPresets = async () => {
  const response = await api.get('/institution/demo-presets');
  return response.data;
};

export const fetchInstitutionWorkspace = async () => {
  const response = await api.get('/institution/workspace');
  return response.data;
};

export const screenInstitutionPortfolio = async (payload, isAuthenticated = true) => {
  const endpoint = isAuthenticated ? '/institution/screen-portfolio' : '/institution/demo-screen';
  if (payload instanceof FormData) {
    const response = await api.post(endpoint, payload, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }
  const response = await api.post(endpoint, payload);
  return response.data;
};

export const fetchInstitutionPortfolios = async () => {
  const response = await api.get('/institution/portfolios');
  return response.data;
};

export const saveInstitutionPortfolio = async (payload) => {
  const response = await api.post('/institution/portfolios', payload);
  return response.data;
};

export const deleteInstitutionPortfolio = async (id) => {
  const response = await api.delete(`/institution/portfolios/${id}`);
  return response.data;
};

export const fetchInstitutionApiKeys = async () => {
  const response = await api.get('/institution/api-keys');
  return response.data;
};

export const createInstitutionApiKey = async (payload) => {
  const response = await api.post('/institution/api-keys', payload);
  return response.data;
};

export const revokeInstitutionApiKey = async (id) => {
  const response = await api.delete(`/institution/api-keys/${id}`);
  return response.data;
};

export const runPreTradeGuardrailCheck = async (symbol, units = 1000) => {
  const response = await api.get(`/b2b/stocks/${encodeURIComponent(symbol)}/pre-trade-check`, {
    params: { units },
  });
  return response.data;
};

export const smartAutofillInstitutionFactsheet = async (payload) => {
  const response = await api.post('/institution/smart-autofill', payload);
  return response.data;
};

// ==========================================
// ADMIN EMAIL CAMPAIGNS & THEMATIC BASKETS
// ==========================================

export const fetchAdminCampaignAudiences = async () => {
  const response = await api.get('/admin/campaigns/audiences');
  return response.data;
};

export const sendAdminCampaign = async (payload) => {
  const response = await api.post('/admin/campaigns/send', payload, { timeout: 120000 });
  return response.data;
};

export const sendAdminCampaignTest = async (payload) => {
  const response = await api.post('/admin/campaigns/test', payload);
  return response.data;
};

export const fetchAdminThematicBaskets = async () => {
  const response = await api.get('/admin/baskets');
  return response.data;
};

export const createAdminThematicBasket = async (payload) => {
  const response = await api.post('/admin/baskets', payload);
  return response.data;
};

export const updateAdminThematicBasket = async (id, payload) => {
  const response = await api.put(`/admin/baskets/${id}`, payload);
  return response.data;
};

export const deleteAdminThematicBasket = async (id) => {
  const response = await api.delete(`/admin/baskets/${id}`);
  return response.data;
};

export const sendAdminBasketEmail = async (basketId, payload) => {
  const response = await api.post(`/admin/baskets/${basketId}/email`, payload, { timeout: 120000 });
  return response.data;
};

// ==========================================
// LANDING PAGE GALLERY
// ==========================================

export const fetchGalleryImages = async () => {
  const response = await api.get('/gallery');
  return response.data;
};

export const fetchAdminGalleryImages = async () => {
  const response = await api.get('/admin/gallery');
  return response.data;
};

export const uploadAdminGalleryImage = async (formData) => {
  const response = await api.post('/admin/gallery', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
  });
  return response.data;
};

export const updateAdminGalleryImage = async (id, formDataOrPayload) => {
  if (formDataOrPayload instanceof FormData) {
    if (!formDataOrPayload.has('_method')) {
      formDataOrPayload.append('_method', 'PUT');
    }
    const response = await api.post(`/admin/gallery/${id}`, formDataOrPayload, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    });
    return response.data;
  }
  const response = await api.put(`/admin/gallery/${id}`, formDataOrPayload);
  return response.data;
};

export const deleteAdminGalleryImage = async (id) => {
  const response = await api.delete(`/admin/gallery/${id}`);
  return response.data;
};




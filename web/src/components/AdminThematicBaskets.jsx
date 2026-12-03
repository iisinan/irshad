import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Layers, Plus, Edit2, Trash2, Mail, Send, X, Search, Check, Crown, ShieldCheck, Sparkles, Eye, EyeOff
} from 'lucide-react';
import api, {
  fetchAdminThematicBaskets,
  createAdminThematicBasket,
  updateAdminThematicBasket,
  deleteAdminThematicBasket,
  sendAdminBasketEmail,
  fetchAdminCampaignAudiences,
} from '../services/api';
import { toastSuccess, toastError } from '../utils/toast';
import { customConfirm } from '../utils/confirm';

const CATEGORIES = [
  'Flagship',
  'High Yield',
  'Consumer Staples',
  'Heavy Industry',
  'Halal Finance',
  'Agribusiness',
  'Energy & Power',
  'Thematic',
];

const RISK_LEVELS = ['Conservative', 'Moderate', 'Growth'];
const REBALANCE_OPTIONS = ['Monthly', 'Quarterly', 'Semi-Annual', 'Annual'];

const EMPTY_FORM = {
  name: '',
  tagline: '',
  description: '',
  category: 'Flagship',
  risk_level: 'Moderate',
  rebalance_frequency: 'Quarterly',
  min_tier: 'pro',
  is_active: true,
  symbols: [],
};

export default function AdminThematicBaskets() {
  const [baskets, setBaskets] = useState([]);
  const [stocks, setStocks] = useState([]);
  const [audiences, setAudiences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Create / Edit modal state
  const [showBasketModal, setShowBasketModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [stockSearch, setStockSearch] = useState('');
  const [halalOnly, setHalalOnly] = useState(true);
  const [savingBasket, setSavingBasket] = useState(false);

  // Email attachment modal state (opens post-create OR on card action)
  const [emailBasket, setEmailBasket] = useState(null);
  const [emailJustCreated, setEmailJustCreated] = useState(false);
  const [emailGroup, setEmailGroup] = useState('rawdha_noor');
  const [emailCustomList, setEmailCustomList] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [alsoNotifyInApp, setAlsoNotifyInApp] = useState(true);
  const [sendingEmail, setSendingEmail] = useState(false);

  const loadAll = async () => {
    try {
      setLoading(true);
      const [basketsRes, stocksRes, audRes] = await Promise.allSettled([
        fetchAdminThematicBaskets(),
        api.get('/stocks', { params: { per_page: 1000 } }),
        fetchAdminCampaignAudiences(),
      ]);

      if (basketsRes.status === 'fulfilled') {
        setBaskets(basketsRes.value?.data || []);
      }
      if (stocksRes.status === 'fulfilled') {
        let sData = stocksRes.value?.data?.data || [];
        if (sData && typeof sData === 'object' && Array.isArray(sData.data)) {
          sData = sData.data;
        }
        setStocks(Array.isArray(sData) ? sData : []);
      }
      if (audRes.status === 'fulfilled') {
        setAudiences(audRes.value?.data?.audiences || []);
      }
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to load thematic baskets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filteredBaskets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return baskets;
    return baskets.filter(b =>
      (b.name || '').toLowerCase().includes(q) ||
      (b.category || '').toLowerCase().includes(q) ||
      (b.tagline || '').toLowerCase().includes(q) ||
      (b.symbols || []).some(s => String(s).toLowerCase().includes(q))
    );
  }, [baskets, search]);

  const filteredPickerStocks = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    return stocks
      .filter(s => {
        const status = String(s.current_status || '').toLowerCase();
        if (halalOnly && status !== 'halal' && status !== 'compliant') return false;
        if (!q) return true;
        return (
          String(s.symbol || '').toLowerCase().includes(q) ||
          String(s.name || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 60);
  }, [stocks, stockSearch, halalOnly]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setStockSearch('');
    setShowBasketModal(true);
  };

  const openEditModal = (basket) => {
    setEditingId(basket.id);
    setForm({
      name: basket.name || '',
      tagline: basket.tagline || '',
      description: basket.description || '',
      category: basket.category || 'Flagship',
      risk_level: basket.risk_level || 'Moderate',
      rebalance_frequency: basket.rebalance_frequency || 'Quarterly',
      min_tier: basket.min_tier || 'pro',
      is_active: basket.is_active !== false && basket.is_active !== 0,
      symbols: Array.isArray(basket.symbols) ? basket.symbols : [],
    });
    setStockSearch('');
    setShowBasketModal(true);
  };

  const openEmailComposerForBasket = (basket, justCreated = false) => {
    const minTier = basket.min_tier || 'pro';
    const defaultGroup = minTier === 'max' ? 'noor' : 'rawdha_noor';
    const tierNote = minTier === 'max' ? 'Noor (Max)' : 'Rawdha (Pro) and Noor (Max)';
    const symsList = Array.isArray(basket.symbols) ? basket.symbols : [];

    setEmailBasket(basket);
    setEmailJustCreated(justCreated);
    setEmailGroup(defaultGroup);
    setEmailCustomList('');
    setEmailSubject(`New Irshad Thematic Basket: ${basket.name}`);
    setEmailBody(
      `We have published a new curated Irshad Thematic Basket: ${basket.name}.\n\n` +
      `${basket.description || 'Built from AAOIFI Shariah-compliant NGX equities curated by our research team.'}\n\n` +
      `Eligible Plans: ${tierNote}\n` +
      `Constituents: ${symsList.length} AAOIFI-Screened NGX Equities\n\n` +
      `Open Portfolio -> Investing Baskets in Irshad to view the constituent companies, inspect screening metrics, and invest in one click.`
    );
    setAlsoNotifyInApp(true);
  };

  const toggleSymbol = (symbol) => {
    const sym = String(symbol).toUpperCase();
    setForm(prev => {
      const exists = prev.symbols.includes(sym);
      return {
        ...prev,
        symbols: exists ? prev.symbols.filter(s => s !== sym) : [...prev.symbols, sym],
      };
    });
  };

  const handleSaveBasket = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toastError('Basket name is required.');
      return;
    }
    if (!form.symbols.length) {
      toastError('Please select at least one stock ticker.');
      return;
    }

    try {
      setSavingBasket(true);
      if (editingId) {
        await updateAdminThematicBasket(editingId, form);
        toastSuccess('Irshad Thematic Basket updated.');
        setShowBasketModal(false);
        await loadAll();
      } else {
        const res = await createAdminThematicBasket(form);
        const created = res?.data;
        toastSuccess('Irshad Thematic Basket created! Attach an announcement email or skip.');
        setShowBasketModal(false);
        await loadAll();
        if (created) {
          openEmailComposerForBasket(created, true);
        }
      }
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to save basket.');
    } finally {
      setSavingBasket(false);
    }
  };

  const handleToggleActive = async (basket) => {
    try {
      await updateAdminThematicBasket(basket.id, { is_active: !(basket.is_active !== false && basket.is_active !== 0) });
      toastSuccess(basket.is_active ? 'Basket hidden from users.' : 'Basket published live.');
      await loadAll();
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to toggle visibility.');
    }
  };

  const handleDeleteBasket = async (basket) => {
    if (!await customConfirm(`Delete thematic basket "${basket.name}"? Eligible users will no longer see it.`)) {
      return;
    }
    try {
      await deleteAdminThematicBasket(basket.id);
      toastSuccess('Thematic basket deleted.');
      await loadAll();
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to delete basket.');
    }
  };

  const handleSendAttachedEmail = async (e) => {
    e.preventDefault();
    if (!emailBasket) return;
    if (!emailSubject.trim() || !emailBody.trim()) {
      toastError('Subject and message are required.');
      return;
    }

    const customArr = emailCustomList
      .split(/[\s,;]+/)
      .map(s => s.trim())
      .filter(Boolean);

    if (emailGroup === 'custom' && customArr.length === 0) {
      toastError('Enter at least one email address.');
      return;
    }

    try {
      setSendingEmail(true);
      const res = await sendAdminBasketEmail(emailBasket.id, {
        subject: emailSubject.trim(),
        body: emailBody.trim(),
        recipient_group: emailGroup,
        custom_emails: emailGroup === 'custom' ? customArr : undefined,
        cta_label: 'Explore Thematic Baskets',
        cta_url: '/portfolio#baskets',
        also_notify_in_app: alsoNotifyInApp,
      });
      toastSuccess(res?.message || 'Announcement email sent!');
      setEmailBasket(null);
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to send basket email.');
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div style={{ maxWidth: '1320px', margin: '0 auto', padding: '24px 20px 64px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: '999px', background: 'var(--primary-50)', color: 'var(--primary)', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '8px' }}>
            <Sparkles size={12} /> Research Desk Curated
          </div>
          <h1 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 900, color: 'var(--text-dark)', letterSpacing: '-0.4px' }}>
            Irshad Thematic Baskets
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Create AAOIFI-screened thematic baskets visible to Rawdha &amp; Noor subscribers and attach announcement emails to users.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          style={{
            padding: '12px 20px',
            borderRadius: '12px',
            border: 'none',
            background: 'var(--primary)',
            color: '#fff',
            fontWeight: 800,
            fontSize: '0.86rem',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <Plus size={16} /> Create Thematic Basket
        </button>
      </div>

      {/* Search bar */}
      <div style={{ marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '12px', padding: '10px 14px', width: '100%', maxWidth: '380px' }}>
          <Search size={16} color="var(--text-muted)" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search thematic baskets or symbols..."
            style={{ border: 'none', background: 'transparent', outline: 'none', color: 'var(--text-dark)', fontSize: '0.86rem', width: '100%' }}
          />
          {search && (
            <button onClick={() => setSearch('')} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0 }}>
              <X size={14} />
            </button>
          )}
        </div>
        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>
          {baskets.length} curated basket{baskets.length === 1 ? '' : 's'}
        </div>
      </div>

      {/* Grid */}
      {loading && baskets.length === 0 ? (
        <div style={{ padding: '48px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading thematic baskets...</div>
      ) : filteredBaskets.length === 0 ? (
        <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '20px', padding: '56px 24px', textAlign: 'center' }}>
          <Layers size={36} color="var(--primary)" style={{ marginBottom: '12px', opacity: 0.7 }} />
          <h3 style={{ margin: '0 0 8px', fontSize: '1.15rem', fontWeight: 900, color: 'var(--text-dark)' }}>No Thematic Baskets Created Yet</h3>
          <p style={{ margin: '0 auto 20px', maxWidth: '420px', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Create your first Irshad Thematic Basket. Eligible Rawdha and Noor members will immediately see it live in their Baskets tab.
          </p>
          <button
            onClick={openCreateModal}
            style={{ padding: '12px 22px', borderRadius: '12px', border: 'none', background: 'var(--primary)', color: '#fff', fontWeight: 800, fontSize: '0.86rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
          >
            <Plus size={16} /> Create First Basket
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '20px' }}>
          {filteredBaskets.map(b => {
            const isMaxOnly = b.min_tier === 'max';
            const active = b.is_active !== false && b.is_active !== 0;
            const syms = Array.isArray(b.symbols) ? b.symbols : [];
            return (
              <div key={b.id} style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '20px', padding: '22px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: 'var(--shadow-sm)', opacity: active ? 1 : 0.72 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '3px 9px', borderRadius: '999px', background: 'var(--primary-50)', color: 'var(--primary)', textTransform: 'uppercase' }}>
                      {b.category || 'Thematic'}
                    </span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{
                        fontSize: '0.68rem', fontWeight: 800, padding: '3px 9px', borderRadius: '999px',
                        background: isMaxOnly ? 'rgba(217, 119, 6, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                        color: isMaxOnly ? '#d97706' : '#059669',
                        display: 'inline-flex', alignItems: 'center', gap: '4px',
                      }}>
                        <Crown size={11} /> {isMaxOnly ? 'Noor Only' : 'Rawdha & Noor'}
                      </span>

                      <span style={{
                        fontSize: '0.68rem', fontWeight: 800, padding: '3px 8px', borderRadius: '999px',
                        background: active ? 'rgba(34, 197, 94, 0.1)' : 'rgba(148, 163, 184, 0.18)',
                        color: active ? '#16a34a' : 'var(--text-muted)',
                      }}>
                        {active ? 'Live' : 'Hidden'}
                      </span>
                    </div>
                  </div>

                  <h3 style={{ margin: '0 0 4px', fontSize: '1.12rem', fontWeight: 900, color: 'var(--text-dark)' }}>
                    {b.name}
                  </h3>
                  {b.tagline && (
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary)', marginBottom: '8px' }}>
                      {b.tagline}
                    </div>
                  )}
                  <p style={{ margin: '0 0 14px', fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                    {b.description || 'No description provided.'}
                  </p>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px', fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                    {b.risk_level && <span>Risk: <strong style={{ color: 'var(--text-dark)' }}>{b.risk_level}</strong></span>}
                    {b.rebalance_frequency && <span>· Rebalance: <strong style={{ color: 'var(--text-dark)' }}>{b.rebalance_frequency}</strong></span>}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '16px' }}>
                    {syms.map(sym => (
                      <span key={sym} style={{ padding: '4px 9px', borderRadius: '8px', background: 'var(--bg-section)', border: '1px solid var(--border)', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dark)' }}>
                        {sym}
                      </span>
                    ))}
                  </div>
                </div>

                <div style={{ borderTop: '1px solid var(--border)', paddingTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => openEmailComposerForBasket(b, false)}
                    style={{ padding: '8px 12px', borderRadius: '10px', border: '1px solid var(--primary)', background: 'var(--primary-50)', color: 'var(--primary)', fontWeight: 800, fontSize: '0.76rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Mail size={13} /> Email Users
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(b)}
                      title={active ? 'Hide from users' : 'Publish live'}
                      style={{ padding: '7px 9px', borderRadius: '9px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                    >
                      {active ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(b)}
                      title="Edit thematic basket"
                      style={{ padding: '7px 9px', borderRadius: '9px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBasket(b)}
                      title="Delete thematic basket"
                      style={{ padding: '7px 9px', borderRadius: '9px', border: '1px solid rgba(239,68,68,0.25)', background: 'rgba(239,68,68,0.08)', color: 'var(--non-compliant)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {showBasketModal && createPortal(
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)', zIndex: 100000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <form onSubmit={handleSaveBasket} style={{ background: 'var(--bg)', borderRadius: '22px', width: '100%', maxWidth: '680px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 32px 80px rgba(0,0,0,0.25)', border: '1px solid var(--border)' }}>
            <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-section)' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 900, color: 'var(--text-dark)' }}>
                  {editingId ? 'Edit Irshad Thematic Basket' : 'Create Irshad Thematic Basket'}
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Visible immediately to users on eligible Rawdha &amp; Noor plans.
                </p>
              </div>
              <button type="button" onClick={() => setShowBasketModal(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '4px' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '22px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dark)', marginBottom: '5px' }}>Basket Name *</label>
                  <input
                    required
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g., Irshad Shariah Titans 10"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontSize: '0.86rem', fontWeight: 600, outline: 'none', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dark)', marginBottom: '5px' }}>Category</label>
                  <select
                    value={form.category}
                    onChange={e => setForm({ ...form, category: e.target.value })}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontSize: '0.86rem', fontWeight: 600, outline: 'none' }}
                  >
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dark)', marginBottom: '5px' }}>Tagline</label>
                <input
                  value={form.tagline}
                  onChange={e => setForm({ ...form, tagline: e.target.value })}
                  placeholder="e.g., Flagship Core NGX Allocation"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontSize: '0.85rem', outline: 'none', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dark)', marginBottom: '5px' }}>Thesis / Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe the investment strategy and AAOIFI compliance focus..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontSize: '0.84rem', outline: 'none', boxSizing: 'border-box', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dark)', marginBottom: '5px' }}>Risk Level</label>
                  <select
                    value={form.risk_level}
                    onChange={e => setForm({ ...form, risk_level: e.target.value })}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontSize: '0.84rem', outline: 'none' }}
                  >
                    {RISK_LEVELS.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dark)', marginBottom: '5px' }}>Rebalance</label>
                  <select
                    value={form.rebalance_frequency}
                    onChange={e => setForm({ ...form, rebalance_frequency: e.target.value })}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontSize: '0.84rem', outline: 'none' }}
                  >
                    {REBALANCE_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dark)', marginBottom: '5px' }}>Plan Access *</label>
                  <select
                    value={form.min_tier}
                    onChange={e => setForm({ ...form, min_tier: e.target.value })}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontSize: '0.84rem', fontWeight: 700, outline: 'none' }}
                  >
                    <option value="pro">Rawdha (Pro) &amp; Noor (Max)</option>
                    <option value="max">Noor (Max) Only</option>
                  </select>
                </div>
              </div>

              {/* Constituent Picker */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                  <label style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dark)' }}>
                    Select Constituent Stocks ({form.symbols.length} selected) *
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.74rem', fontWeight: 700, color: 'var(--primary)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={halalOnly} onChange={e => setHalalOnly(e.target.checked)} style={{ accentColor: 'var(--primary)' }} />
                    <ShieldCheck size={13} /> Shariah-Compliant Only
                  </label>
                </div>

                {form.symbols.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                    {form.symbols.map(sym => (
                      <button
                        type="button"
                        key={sym}
                        onClick={() => toggleSymbol(sym)}
                        style={{ padding: '4px 10px', borderRadius: '999px', border: '1px solid var(--primary)', background: 'var(--primary-50)', color: 'var(--primary)', fontWeight: 800, fontSize: '0.74rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                      >
                        {sym} <X size={12} />
                      </button>
                    ))}
                  </div>
                )}

                <input
                  type="text"
                  value={stockSearch}
                  onChange={e => setStockSearch(e.target.value)}
                  placeholder="Filter NGX tickers (e.g. MTNN, DANGCEM, PRESCO)..."
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontSize: '0.82rem', outline: 'none', marginBottom: '8px', boxSizing: 'border-box' }}
                />

                <div style={{ maxHeight: '190px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: '12px', background: 'var(--bg-section)' }}>
                  {filteredPickerStocks.map(st => {
                    const sym = String(st.symbol || '').toUpperCase();
                    const picked = form.symbols.includes(sym);
                    return (
                      <div
                        key={sym}
                        onClick={() => toggleSymbol(sym)}
                        style={{
                          padding: '9px 12px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          cursor: 'pointer',
                          borderBottom: '1px solid var(--border)',
                          background: picked ? 'var(--primary-50)' : 'transparent',
                        }}
                      >
                        <div>
                          <span style={{ fontWeight: 800, fontSize: '0.82rem', color: 'var(--text-dark)' }}>{sym}</span>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: '8px' }}>{st.name}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '0.68rem', fontWeight: 700, color: String(st.current_status || '').toLowerCase() === 'halal' ? '#16a34a' : 'var(--text-muted)' }}>
                            {st.current_status || 'unknown'}
                          </span>
                          {picked && <Check size={15} color="var(--primary)" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-dark)' }}>
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={e => setForm({ ...form, is_active: e.target.checked })}
                  style={{ width: '16px', height: '16px', accentColor: 'var(--primary)' }}
                />
                <span>Publish basket live immediately</span>
              </label>
            </div>

            <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: '10px', background: 'var(--bg-section)' }}>
              <button type="button" onClick={() => setShowBasketModal(false)} style={{ padding: '10px 18px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-dark)', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer' }}>
                Cancel
              </button>
              <button type="submit" disabled={savingBasket} style={{ padding: '10px 22px', borderRadius: '10px', border: 'none', background: 'var(--primary)', color: '#fff', fontWeight: 800, fontSize: '0.84rem', cursor: savingBasket ? 'not-allowed' : 'pointer' }}>
                {savingBasket ? 'Saving...' : (editingId ? 'Save Changes' : 'Create Basket')}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Attach & Send Email Announcement Modal */}
      {emailBasket && createPortal(
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)', zIndex: 100001, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <form onSubmit={handleSendAttachedEmail} style={{ background: 'var(--bg)', borderRadius: '22px', width: '100%', maxWidth: '620px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 32px 80px rgba(0,0,0,0.25)', border: '1px solid var(--border)' }}>
            <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-section)' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 900, color: 'var(--text-dark)' }}>
                  {emailJustCreated ? 'Basket Created! Attach Email Announcement' : `Email Users About "${emailBasket.name}"`}
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  The basket summary card will automatically appear inside the email (constituents remain hidden in the email).
                </p>
              </div>
              <button type="button" onClick={() => setEmailBasket(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '20px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dark)', marginBottom: '6px' }}>Recipient Group *</label>
                <select
                  value={emailGroup}
                  onChange={e => setEmailGroup(e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontSize: '0.84rem', fontWeight: 700, outline: 'none' }}
                >
                  {(audiences.length > 0 ? audiences : [
                    { key: 'rawdha_noor', label: 'Rawdha & Noor (Paid Plans)' },
                    { key: 'noor', label: 'Noor (Max Plan)' },
                    { key: 'rawdha', label: 'Rawdha (Pro Plan)' },
                    { key: 'miftah', label: 'Miftah (Free Plan)' },
                    { key: 'all', label: 'All Investors' },
                    { key: 'custom', label: 'Specific Email Addresses' },
                  ]).map(a => (
                    <option key={a.key} value={a.key}>
                      {a.label}{a.count !== null && a.count !== undefined ? ` (${a.count})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {emailGroup === 'custom' && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dark)', marginBottom: '5px' }}>Email Addresses</label>
                  <input
                    value={emailCustomList}
                    onChange={e => setEmailCustomList(e.target.value)}
                    placeholder="user1@gmail.com, user2@gmail.com"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontSize: '0.84rem', boxSizing: 'border-box' }}
                  />
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dark)', marginBottom: '5px' }}>Subject *</label>
                <input
                  required
                  value={emailSubject}
                  onChange={e => setEmailSubject(e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontSize: '0.86rem', fontWeight: 600, boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dark)', marginBottom: '5px' }}>Attached Message to Users *</label>
                <textarea
                  required
                  rows={6}
                  value={emailBody}
                  onChange={e => setEmailBody(e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontSize: '0.84rem', lineHeight: 1.55, boxSizing: 'border-box', resize: 'vertical' }}
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-dark)' }}>
                <input type="checkbox" checked={alsoNotifyInApp} onChange={e => setAlsoNotifyInApp(e.target.checked)} style={{ accentColor: 'var(--primary)' }} />
                <span>Also send an in-app notification</span>
              </label>
            </div>

            <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: '10px', background: 'var(--bg-section)' }}>
              <button type="button" onClick={() => setEmailBasket(null)} style={{ padding: '10px 16px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-dark)', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}>
                {emailJustCreated ? 'Skip for Now' : 'Cancel'}
              </button>
              <button type="submit" disabled={sendingEmail} style={{ padding: '10px 20px', borderRadius: '10px', border: 'none', background: 'var(--primary)', color: '#fff', fontWeight: 800, fontSize: '0.82rem', cursor: sendingEmail ? 'not-allowed' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                <Send size={14} /> {sendingEmail ? 'Sending...' : 'Send Basket Email'}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchAdminUsers, createAdminUser, updateAdminUser, deleteAdminUser, overrideAdminUserPlan } from '../services/api';
import { Users, Shield, Plus, X, Search, Edit2, Trash2, Crown, ChevronRight, Activity, CreditCard, CheckCircle2, Building2, Eye, EyeOff, Mail, User, GraduationCap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import AdminUserAnalyticsModal from './AdminUserAnalyticsModal';

const ROLE_OPTIONS = [
  { id: 'user',        label: 'Investor',    Icon: User },
  { id: 'institution', label: 'Institution', Icon: Building2 },
  { id: 'scholar',     label: 'Scholar',     Icon: GraduationCap },
  { id: 'admin',       label: 'Admin',       Icon: Shield },
];

const PLAN_OPTIONS = [
  { slug: 'free', label: 'Miftah', tier: 'Free', color: 'var(--text-muted)', border: 'var(--border)' },
  { slug: 'pro',  label: 'Rawdha', tier: 'Pro',  color: '#006B46',           border: '#006B46' },
  { slug: 'max',  label: 'Noor',   tier: 'Max',  color: '#B8860B',           border: '#D9A05B' },
];

const INSTITUTION_TYPES = [
  'Asset / Fund Manager',
  'Stockbroking Firm',
  'Non-Interest Bank',
  'Commercial Bank',
  'Custodian / Pension Fund',
];

function formatApiError(err, fallback) {
  const errors = err.response?.data?.errors;
  if (errors && typeof errors === 'object') {
    const first = Object.values(errors).flat()[0];
    if (first) return first;
  }
  return err.response?.data?.message || fallback;
}

// ─── Shared modal input ───────────────────────────────────
function FormField({ label, children, style }) {
  return (
    <div style={{ marginBottom: '16px', ...style }}>
      <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: '7px' }}>
        {label}
      </label>
      {children}
    </div>
  );
}

function ModalWrap({ children, onClose, maxWidth = '460px', flexColumn = false }) {
  return createPortal(
    <div
      onClick={e => { if (e.target === e.currentTarget && onClose) onClose(); }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100000, padding: '20px' }}
    >
      <div
        className="animate-fade-in"
        style={{
          background: 'var(--bg)', width: '100%', maxWidth, maxHeight: '90vh',
          borderRadius: '24px', boxShadow: '0 32px 64px rgba(0,0,0,0.25)', border: '1px solid var(--border)',
          ...(flexColumn ? { display: 'flex', flexDirection: 'column', overflow: 'hidden' } : { overflowY: 'auto' }),
        }}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}

function ModalHeader({ title, subtitle, onClose }) {
  return (
    <div style={{ padding: '20px 26px', borderBottom: '1px solid var(--border)', background: 'var(--bg-section)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
      <div>
        {subtitle && <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '4px' }}>{subtitle}</div>}
        <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-dark)' }}>{title}</h3>
      </div>
      <button type="button" onClick={onClose} style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'var(--bg)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)' }}>
        <X size={16} />
      </button>
    </div>
  );
}

const inputStyle = {
  width: '100%', boxSizing: 'border-box', padding: '11px 14px', borderRadius: '11px',
  border: '1px solid var(--border)', background: 'var(--bg-section)',
  color: 'var(--text-dark)', fontSize: '0.88rem', outline: 'none',
  fontFamily: 'inherit',
};

function UserFormFields({ formData, setFormData, formError, isEdit = false }) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <>
      {formError && (
        <div style={{ background: 'var(--non-compliant-bg)', color: 'var(--non-compliant)', padding: '11px 14px', borderRadius: '10px', fontSize: '0.82rem', marginBottom: '16px', fontWeight: 600 }}>
          {formError}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
        <FormField label="Full Name">
          <input
            required type="text"
            value={formData.name}
            onChange={e => setFormData({ ...formData, name: e.target.value })}
            style={inputStyle}
            placeholder={formData.role === 'institution' ? 'e.g. Amina Bello' : 'Jane Smith'}
          />
        </FormField>
        <FormField label="Email Address">
          <input
            required type="email"
            value={formData.email}
            onChange={e => setFormData({ ...formData, email: e.target.value })}
            style={inputStyle}
            placeholder={formData.role === 'institution' ? 'desk@institution.com' : 'jane@irshad.app'}
          />
        </FormField>
      </div>

      {!isEdit && (
        <FormField label="Password">
          <div style={{ position: 'relative' }}>
            <input
              required
              type={showPassword ? 'text' : 'password'}
              value={formData.password}
              onChange={e => setFormData({ ...formData, password: e.target.value })}
              minLength={8}
              style={{ ...inputStyle, paddingRight: '42px' }}
              placeholder="Min 8 characters"
            />
            <button
              type="button"
              onClick={() => setShowPassword(v => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              style={{
                position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)',
                background: 'none', border: 'none', padding: '4px', cursor: 'pointer',
                color: 'var(--text-muted)', display: 'flex', alignItems: 'center',
              }}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </FormField>
      )}

      <FormField label="Account Role">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(105px, 1fr))', gap: '8px' }}>
          {ROLE_OPTIONS.map(({ id, label, Icon }) => {
            const active = formData.role === id;
            const isInst = id === 'institution';
            return (
              <button
                key={id}
                type="button"
                onClick={() => setFormData({ ...formData, role: id })}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                  padding: '10px 8px', borderRadius: '11px', border: '1.5px solid',
                  borderColor: active ? (isInst ? '#D9A05B' : 'var(--primary)') : 'var(--border)',
                  background: active ? (isInst ? 'var(--gold-50)' : 'var(--primary-50)') : 'var(--bg-section)',
                  color: active ? (isInst ? '#92400e' : 'var(--primary)') : 'var(--text-muted)',
                  fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', transition: 'all 0.15s',
                  whiteSpace: 'nowrap',
                }}
              >
                <Icon size={14} />
                {label}
              </button>
            );
          })}
        </div>
      </FormField>

      {formData.role === 'institution' ? (
        <div style={{ background: 'var(--bg-section)', border: '1px solid var(--border)', borderRadius: '14px', padding: '16px', marginBottom: '4px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', fontSize: '0.76rem', fontWeight: 800, color: '#92400e', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
            <Building2 size={14} />
            Institutional Partner Details
          </div>
          <FormField label="Institution Name *">
            <input
              required type="text"
              value={formData.institution_name}
              onChange={e => setFormData({ ...formData, institution_name: e.target.value })}
              style={{ ...inputStyle, background: 'var(--bg)' }}
              placeholder="e.g. Norrenberger Asset Management Ltd"
            />
          </FormField>
          <FormField label="Institution Category" style={{ marginBottom: isEdit ? 0 : '12px' }}>
            <select
              value={formData.institution_type || INSTITUTION_TYPES[0]}
              onChange={e => setFormData({ ...formData, institution_type: e.target.value })}
              style={{ ...inputStyle, background: 'var(--bg)', cursor: 'pointer' }}
            >
              {INSTITUTION_TYPES.map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </FormField>
          {!isEdit && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.77rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
              <Mail size={14} style={{ flexShrink: 0, color: 'var(--primary)' }} />
              <span>Grants Institutional Portal access and sends a welcome email immediately.</span>
            </div>
          )}
        </div>
      ) : (
        <FormField label="Subscription Plan" style={{ marginBottom: 0 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
            {PLAN_OPTIONS.map(p => {
              const active = formData.plan === p.slug;
              return (
                <button
                  key={p.slug}
                  type="button"
                  onClick={() => setFormData({ ...formData, plan: p.slug })}
                  style={{
                    padding: '10px 8px', borderRadius: '11px',
                    border: `1.5px solid ${active ? p.border : 'var(--border)'}`,
                    background: active ? `${p.color}18` : 'var(--bg-section)',
                    color: active ? p.color : 'var(--text-muted)',
                    fontWeight: 800, fontSize: '0.8rem', cursor: 'pointer', transition: 'all 0.15s',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px',
                  }}
                >
                  <span>{p.label}</span>
                  <span style={{ fontSize: '0.67rem', fontWeight: 600, opacity: 0.78 }}>{p.tier}</span>
                </button>
              );
            })}
          </div>
        </FormField>
      )}
    </>
  );
}

const AdminUsers = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [users, setUsers] = useState(() => {
    try {
      const cached = localStorage.getItem('irshad_admin_users_cache_v1');
      if (cached) { const { data } = JSON.parse(cached); return data || []; }
    } catch {}
    return [];
  });
  const [meta, setMeta] = useState(() => {
    try {
      const cached = localStorage.getItem('irshad_admin_users_cache_v1');
      if (cached) { const { meta } = JSON.parse(cached); return meta || null; }
    } catch {}
    return null;
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(() => {
    try {
      const cached = localStorage.getItem('irshad_admin_users_cache_v1');
      return !cached;
    } catch {}
    return true;
  });
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [planOverrideLoading, setPlanOverrideLoading] = useState(false);
  const [planOverrideSuccess, setPlanOverrideSuccess] = useState('');
  const [planForm, setPlanForm] = useState({ plan_slug: 'pro', billing_cycle: 'quarterly', expires_at: '', note: '' });
  const [analyticsUserId, setAnalyticsUserId] = useState(null);

  const [formData, setFormData] = useState({ name: '', email: '', password: '', role: 'user', institution_name: '', institution_type: 'Asset / Fund Manager', plan: 'free' });
  const [selectedUser, setSelectedUser] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(timer);
  }, [search]);

  // Reset to page 1 when search changes
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  useEffect(() => {
    if (user?.role !== 'admin') { navigate('/portfolio'); return; }
    loadUsers(page, debouncedSearch);
  }, [user, page, debouncedSearch, navigate]);

  const loadUsers = async (currentPage, currentSearch) => {
    try {
      setLoading(true);
      const res = await fetchAdminUsers(currentPage, currentSearch);
      setUsers(res.data || []);
      setMeta(res);
      // Cache page 1 with no search for instant next visit
      if (currentPage === 1 && !currentSearch) {
        localStorage.setItem('irshad_admin_users_cache_v1', JSON.stringify({ data: res.data || [], meta: res }));
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setFormLoading(true); setFormError('');
    try {
      const res = await createAdminUser(formData);
      // Retail plans do not apply to institutional accounts
      if (formData.role !== 'institution' && formData.plan && formData.plan !== 'free') {
        const userId = res?.user?.id ?? res?.data?.id ?? res?.id;
        if (userId) await overrideAdminUserPlan(userId, formData.plan);
      }
      toast.success(
        res?.welcome_email_sent && formData.role === 'institution'
          ? 'Institution created & welcome email sent'
          : 'User created successfully'
      );
      setShowCreateModal(false);
      setFormData({ name: '', email: '', password: '', role: 'user', institution_name: '', institution_type: 'Asset / Fund Manager', plan: 'free' });
      loadUsers(page, debouncedSearch);
    } catch (err) {
      setFormError(formatApiError(err, 'Failed to create user'));
    } finally {
      setFormLoading(false);
    }
  };

  const openPlanModal = (u) => {
    setSelectedUser(u);
    setPlanOverrideSuccess('');
    const currentSlug = u._planOverride || u.active_plan_slug || u.tier?.slug || 'free';
    const currentCycle =
      u._billingCycleOverride ||
      u.active_subscription?.billing_cycle ||
      u.active_billing_cycle ||
      'yearly';
    setPlanForm({
      plan_slug: currentSlug === 'free' ? 'pro' : currentSlug,
      billing_cycle: currentCycle === 'quarterly' ? 'quarterly' : 'yearly',
      expires_at: '',
      note: '',
    });
    setShowPlanModal(true);
  };

  const submitPlanOverride = async () => {
    setPlanOverrideLoading(true);
    try {
      const res = await overrideAdminUserPlan(
        selectedUser.id,
        planForm.plan_slug,
        planForm.expires_at || null,
        planForm.note,
        planForm.billing_cycle
      );
      setPlanOverrideSuccess(res.message || 'Plan updated!');
      const nextCycle = planForm.plan_slug === 'free' ? null : (res.billing_cycle || planForm.billing_cycle);
      // Optimistically update the table row with new plan, cycle + expiry
      setUsers(prev => prev.map(u => u.id === selectedUser.id
        ? {
            ...u,
            _planOverride: planForm.plan_slug,
            _billingCycleOverride: nextCycle,
            active_plan_slug: planForm.plan_slug,
            active_billing_cycle: nextCycle,
            active_subscription: planForm.plan_slug === 'free'
              ? null
              : { ...(u.active_subscription || {}), billing_cycle: nextCycle, renews_at: res.expires ?? u.active_subscription?.renews_at },
            subscription_ends: res.expires ?? (planForm.plan_slug === 'free' ? null : planForm.expires_at),
          }
        : u
      ));
      loadUsers(page, debouncedSearch);
    } catch (e) {
      setPlanOverrideSuccess('Error: ' + (e.response?.data?.message || 'Failed to override plan'));
    }
    setPlanOverrideLoading(false);
  };

  const openEditModal = (u) => {
    setSelectedUser(u);
    // Use the real active plan slug from subscription system
    const realPlanSlug = u._planOverride || u.active_plan_slug || 'free';
    setFormData({ name: u.name || '', email: u.email || '', role: u.role || 'user', institution_name: u.institution_name || '', institution_type: u.institution_type || 'Asset / Fund Manager', plan: realPlanSlug });
    setFormError('');
    setShowEditModal(true);
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    setFormLoading(true); setFormError('');
    try {
      await updateAdminUser(selectedUser.id, {
        name: formData.name,
        email: formData.email,
        role: formData.role,
        institution_name: formData.role === 'institution' ? formData.institution_name : null,
        institution_type: formData.role === 'institution' ? formData.institution_type : null,
      });
      // Apply plan change via the subscription override system for non-institutional users
      const currentSlug = selectedUser._planOverride || selectedUser.active_plan_slug || 'free';
      if (formData.role !== 'institution' && formData.plan !== currentSlug) {
        await overrideAdminUserPlan(selectedUser.id, formData.plan);
        // Update table row immediately
        setUsers(prev => prev.map(u => u.id === selectedUser.id
          ? { ...u, _planOverride: formData.plan }
          : u
        ));
      }
      toast.success('User updated successfully');
      setShowEditModal(false);
      loadUsers(page, debouncedSearch);
    } catch (err) {
      setFormError(formatApiError(err, 'Failed to update user'));
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteUser = async () => {
    setFormLoading(true);
    try {
      await deleteAdminUser(selectedUser.id);
      toast.success('User deleted successfully');
      setShowDeleteModal(false);
      loadUsers(page, debouncedSearch);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete user');
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div style={{ padding: '32px 40px', maxWidth: '1200px', margin: '0 auto' }}>

      {/* ── Page Header ───────────────────────────── */}
      <div style={{ marginBottom: '32px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>Admin</span>
          <ChevronRight size={12} color="var(--text-light)" />
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '1px' }}>Users</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--text-dark)', margin: 0, letterSpacing: '-0.5px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'var(--primary-50)', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <Users size={20} />
              </span>
              User Management
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: '6px 0 0' }}>
              View all registered users and manage their plans or roles.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              onClick={() => { setFormData({ name: '', email: '', password: '', role: 'institution', institution_name: '', institution_type: 'Asset / Fund Manager', plan: 'free' }); setFormError(''); setShowCreateModal(true); }}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '11px 18px', borderRadius: '12px', background: 'var(--gold-50)', color: '#92400e', border: '1px solid var(--gold-border)', fontWeight: 800, cursor: 'pointer', fontSize: '0.84rem', transition: 'all 0.2s' }}
            >
              <Building2 size={16} /> New Institution
            </button>
            <button
              onClick={() => { setFormData({ name: '', email: '', password: '', role: 'user', institution_name: '', institution_type: 'Asset / Fund Manager', plan: 'free' }); setFormError(''); setShowCreateModal(true); }}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '11px 20px', borderRadius: '12px', background: 'var(--primary)', color: 'white', border: 'none', fontWeight: 800, cursor: 'pointer', fontSize: '0.85rem', transition: 'all 0.2s', boxShadow: '0 4px 16px rgba(209, 165, 98, 0.25)' }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <Plus size={16} /> New User
            </button>
          </div>
        </div>
      </div>

      {/* ── Stats row ─────────────────────────────── */}
      <div style={{ display: 'flex', gap: '16px', marginBottom: '28px', flexWrap: 'wrap' }}>
        <div style={{ flex: '0 0 auto', minWidth: '240px', background: 'var(--bg)', borderRadius: '16px', border: '1px solid var(--border)', padding: '18px 20px', display: 'flex', alignItems: 'center', gap: '14px', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'var(--primary-50)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Users size={18} />
          </div>
          <div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-dark)', lineHeight: 1 }}>{meta?.total || 0}</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '3px', fontWeight: 600 }}>Total Users</div>
          </div>
        </div>
      </div>

      {/* ── Table Card ───────────────────────────── */}
      <div style={{ background: 'var(--bg)', borderRadius: '20px', border: '1px solid var(--border)', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
        {/* Search bar */}
        <div style={{ padding: '18px 20px', borderBottom: '1px solid var(--border)', display: 'flex', gap: '12px', alignItems: 'center', background: 'var(--bg-section)' }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: '360px' }}>
            <Search size={15} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text" placeholder="Search users by name or email…"
              value={search} onChange={e => setSearch(e.target.value)}
              style={{ ...inputStyle, paddingLeft: '38px', padding: '10px 14px 10px 38px' }}
            />
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            {meta?.total || 0} result{(meta?.total || 0) !== 1 ? 's' : ''}
          </span>
        </div>

        <div style={{ overflowX: 'auto', maxWidth: '100%' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '700px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Name', 'Email', 'Plan / Expiry', 'Role', 'Joined', 'Actions'].map((h, i) => (
                  <th key={h} style={{ padding: '13px 20px', textAlign: i === 5 ? 'right' : 'left', fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.8px' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                    {[1,2,3,4,5,6].map(j => (
                      <td key={j} style={{ padding: '18px 20px' }}>
                        <div style={{ height: '13px', borderRadius: '6px', background: 'var(--bg-section)', animation: 'pulse 1.5s ease-in-out infinite', width: j === 6 ? '50px' : '75%' }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr><td colSpan="6" style={{ padding: '56px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>No users found.</td></tr>
              ) : users.map(u => (
                <tr key={u.id}
                  style={{ borderBottom: '1px solid var(--border)', transition: 'background 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-section)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <td style={{ padding: '15px 20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'var(--gold-grad)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 800, fontSize: '0.85rem', flexShrink: 0 }}>
                        {(u.name || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <span style={{ fontWeight: 700, color: 'var(--text-dark)', fontSize: '0.88rem', display: 'block' }}>{u.name}</span>
                        {u.institution_name && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '2px' }}>
                            <span style={{ fontSize: '0.73rem', fontWeight: 600, color: '#92400e' }}>{u.institution_name}</span>
                            {u.preferences?.institution_request_pending && u.role !== 'institution' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await updateAdminUser(u.id, { role: 'institution' });
                                    toast.success(`Approved institutional access for ${u.institution_name}`);
                                    loadUsers();
                                  } catch (err) {
                                    toast.error(formatApiError(err, 'Failed to approve institution'));
                                  }
                                }}
                                style={{
                                  padding: '2px 8px', borderRadius: '999px', fontSize: '0.66rem', fontWeight: 800,
                                  background: 'rgba(217, 119, 6, 0.14)', color: '#B45309',
                                  border: '1px solid rgba(217, 119, 6, 0.35)', cursor: 'pointer',
                                }}
                                title="Click to approve institutional role"
                              >
                                Approve Institution
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '15px 20px', color: 'var(--text-muted)', fontSize: '0.83rem' }}>{u.email}</td>
                  <td style={{ padding: '15px 20px' }}>
                    {u.role === 'institution' ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '4px 10px', borderRadius: '100px', fontSize: '0.72rem', fontWeight: 700, background: 'var(--gold-50)', color: '#92400e', border: '1px solid var(--gold-border)' }}>
                        <Building2 size={11} />
                        Institutional
                      </span>
                    ) : (() => {
                      const slug = u._planOverride || u.active_plan_slug || 'free';
                      const cycle = slug === 'free'
                        ? null
                        : (u._billingCycleOverride || u.active_subscription?.billing_cycle || u.active_billing_cycle || null);
                      const cycleLabel = cycle === 'yearly' ? 'Yearly' : cycle === 'quarterly' ? 'Quarterly' : null;
                      const label = slug === 'max' ? 'Noor' : slug === 'pro' ? 'Rawdha' : 'Miftah';
                      const bg = slug === 'max' ? 'rgba(217,160,91,0.12)' : slug === 'pro' ? 'rgba(0,107,70,0.1)' : 'var(--bg-section)';
                      const color = slug === 'max' ? '#B8860B' : slug === 'pro' ? '#006B46' : 'var(--text-muted)';
                      return (
                        <div>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '4px 10px', borderRadius: '100px', fontSize: '0.72rem', fontWeight: 700, background: bg, color }}>
                            {slug !== 'free' && <Crown size={11} />}
                            {label}{cycleLabel ? ` · ${cycleLabel}` : ''}
                          </span>
                          {u.subscription_ends && <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '3px', paddingLeft: '2px' }}>until {u.subscription_ends}</div>}
                        </div>
                      );
                    })()}
                  </td>
                  <td style={{ padding: '15px 20px' }}>
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', gap: '5px',
                      padding: '4px 10px', borderRadius: '100px', fontSize: '0.72rem', fontWeight: 700,
                      background: u.role === 'admin' ? 'var(--primary-50)' : u.role === 'institution' ? 'var(--gold-50)' : 'var(--bg-section)',
                      color: u.role === 'admin' ? 'var(--primary)' : u.role === 'institution' ? '#92400e' : 'var(--text-muted)',
                      border: u.role === 'institution' ? '1px solid var(--gold-border)' : 'none',
                      textTransform: 'capitalize',
                    }}>
                      {u.role === 'admin' && <Shield size={11} />}
                      {u.role === 'institution' && <Building2 size={11} />}
                      {u.role || 'user'}
                    </span>
                  </td>
                  <td style={{ padding: '15px 20px', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                    {new Date(u.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </td>
                  <td style={{ padding: '15px 20px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                      <button onClick={() => setAnalyticsUserId(u.id)} title="View Analytics"
                        style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}
                        onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.color = 'var(--primary)'; }}
                        onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-muted)'; }}
                      >
                        <Activity size={14} />
                      </button>
                      <button onClick={() => openPlanModal(u)} title="Override Plan"
                        style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}
                        onMouseEnter={e => { e.currentTarget.style.borderColor = '#006B46'; e.currentTarget.style.color = '#006B46'; }}
                        onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-muted)'; }}
                      >
                        <CreditCard size={14} />
                      </button>
                      <button onClick={() => openEditModal(u)} title="Edit User" 
                        style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}
                        onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.color = 'var(--primary)'; }}
                        onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-muted)'; }}
                      >
                        <Edit2 size={14} />
                      </button>
                      {user.id !== u.id && (
                        <button onClick={() => { setSelectedUser(u); setDeleteConfirmText(''); setShowDeleteModal(true); }} title="Delete User"
                          style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}
                          onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--non-compliant)'; e.currentTarget.style.color = 'var(--non-compliant)'; }}
                          onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-muted)'; }}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {meta && meta.last_page > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', padding: '24px 0' }}>
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: page === 1 ? 'var(--text-light)' : 'var(--text-dark)', cursor: page === 1 ? 'not-allowed' : 'pointer' }}
            >
              Previous
            </button>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Page {meta.current_page} of {meta.last_page}
            </span>
            <button
              onClick={() => setPage(p => Math.min(meta.last_page, p + 1))}
              disabled={page === meta.last_page}
              style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: page === meta.last_page ? 'var(--text-light)' : 'var(--text-dark)', cursor: page === meta.last_page ? 'not-allowed' : 'pointer' }}
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* ── Plan Override Modal ────────────────── */}
      {showPlanModal && selectedUser && (
        <ModalWrap onClose={() => { setShowPlanModal(false); setPlanOverrideSuccess(''); }}>
          <ModalHeader
            title="Override Subscription Plan"
            subtitle={selectedUser.name}
            onClose={() => { setShowPlanModal(false); setPlanOverrideSuccess(''); }}
          />
          <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {planOverrideSuccess ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '32px 0' }}>
                <CheckCircle2 size={48} color={planOverrideSuccess.startsWith('Error') ? '#EF4444' : '#10B981'} />
                <p style={{ textAlign: 'center', fontWeight: 700, color: planOverrideSuccess.startsWith('Error') ? 'var(--non-compliant)' : 'var(--primary)', fontSize: '0.95rem' }}>{planOverrideSuccess}</p>
                <button onClick={() => { setShowPlanModal(false); setPlanOverrideSuccess(''); }} style={{ background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '100px', padding: '10px 28px', fontWeight: 700, cursor: 'pointer' }}>Done</button>
              </div>
            ) : (
              <>
                <div style={{ background: 'var(--bg-section)', borderRadius: '12px', padding: '12px 16px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Current plan: <strong style={{ color: 'var(--text-dark)' }}>
                    {(() => {
                      const s = selectedUser._planOverride || selectedUser.active_plan_slug || selectedUser.tier?.slug || 'free';
                      const c = s === 'free'
                        ? null
                        : (selectedUser._billingCycleOverride || selectedUser.active_subscription?.billing_cycle || selectedUser.active_billing_cycle);
                      const planLabel = s === 'max' ? 'Noor (Max)' : s === 'pro' ? 'Rawdha (Pro)' : 'Miftah (Free)';
                      const cLabel = c === 'yearly' ? ' · Yearly' : c === 'quarterly' ? ' · Quarterly' : '';
                      return `${planLabel}${cLabel}`;
                    })()}
                  </strong>
                </div>

                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>NEW PLAN</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                    {[
                      { slug: 'free', label: 'Miftah', sub: 'Free', color: 'var(--text-muted)', border: 'var(--border)' },
                      { slug: 'pro', label: 'Rawdha', sub: 'Pro', color: '#006B46', border: '#006B46' },
                      { slug: 'max', label: 'Noor', sub: 'Max', color: '#B8860B', border: '#D9A05B' },
                    ].map(p => (
                      <button key={p.slug} onClick={() => setPlanForm(f => ({ ...f, plan_slug: p.slug }))} style={{
                        padding: '14px 8px', borderRadius: '12px', border: `2px solid ${planForm.plan_slug === p.slug ? p.border : 'var(--border)'}`,
                        background: planForm.plan_slug === p.slug ? `${p.color}12` : 'var(--bg)',
                        cursor: 'pointer', transition: 'all 0.2s', textAlign: 'center',
                      }}>
                        <div style={{ fontWeight: 800, fontSize: '0.9rem', color: planForm.plan_slug === p.slug ? p.color : 'var(--text-dark)' }}>{p.label}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>{p.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {planForm.plan_slug !== 'free' && (
                  <>
                    <div>
                      <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>BILLING CYCLE</label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                        {[
                          { id: 'quarterly', label: 'Quarterly (3 months)' },
                          { id: 'yearly', label: 'Yearly (12 months)' },
                        ].map(c => (
                          <button key={c.id} type="button" onClick={() => setPlanForm(f => ({ ...f, billing_cycle: c.id }))} style={{
                            padding: '10px 12px', borderRadius: '10px',
                            border: `1.5px solid ${planForm.billing_cycle === c.id ? 'var(--primary)' : 'var(--border)'}`,
                            background: planForm.billing_cycle === c.id ? 'var(--primary-50)' : 'var(--bg)',
                            color: planForm.billing_cycle === c.id ? 'var(--primary)' : 'var(--text-muted)',
                            fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', transition: 'all 0.2s',
                          }}>
                            {c.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>EXPIRY DATE <span style={{ fontWeight: 500 }}>(leave blank for {planForm.billing_cycle === 'quarterly' ? '3 months' : '1 year'})</span></label>
                      <input type="date" value={planForm.expires_at} onChange={e => setPlanForm(f => ({ ...f, expires_at: e.target.value }))}
                        min={new Date(Date.now() + 86400000).toISOString().split('T')[0]}
                        style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-dark)', fontSize: '0.88rem', boxSizing: 'border-box' }} />
                    </div>
                  </>
                )}

                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>NOTE (optional)</label>
                  <input type="text" placeholder="e.g. Scholarship, partner, beta tester..." value={planForm.note} onChange={e => setPlanForm(f => ({ ...f, note: e.target.value }))}
                    style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-dark)', fontSize: '0.88rem', boxSizing: 'border-box' }} />
                </div>

                <button onClick={submitPlanOverride} disabled={planOverrideLoading} style={{
                  width: '100%', padding: '14px', borderRadius: '100px',
                  background: planForm.plan_slug === 'max' ? '#D9A05B' : planForm.plan_slug === 'pro' ? '#006B46' : '#374151',
                  border: 'none', color: 'white', fontWeight: 800, fontSize: '1rem', cursor: planOverrideLoading ? 'not-allowed' : 'pointer',
                  opacity: planOverrideLoading ? 0.7 : 1, transition: 'all 0.2s'
                }}>
                  {planOverrideLoading ? 'Applying...' : `Move to ${planForm.plan_slug === 'max' ? 'Noor (Max)' : planForm.plan_slug === 'pro' ? 'Rawdha (Pro)' : 'Miftah (Free)'}`}
                </button>
              </>
            )}
          </div>
        </ModalWrap>
      )}

      {/* ── Create User Modal ──────────────────── */}
      {showCreateModal && (
        <ModalWrap onClose={() => setShowCreateModal(false)} maxWidth="540px" flexColumn>
          <ModalHeader
            title={formData.role === 'institution' ? 'Create Institution' : 'Create User'}
            subtitle={formData.role === 'institution' ? 'Institutional Partner' : 'New Account'}
            onClose={() => setShowCreateModal(false)}
          />
          <form onSubmit={handleCreateAdmin} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            <div style={{ padding: '22px 26px', overflowY: 'auto', flex: 1 }}>
              <UserFormFields formData={formData} setFormData={setFormData} formError={formError} />
            </div>
            <div style={{ padding: '16px 26px', borderTop: '1px solid var(--border)', background: 'var(--bg-section)', display: 'flex', gap: '12px', flexShrink: 0 }}>
              <button type="button" onClick={() => setShowCreateModal(false)} style={{ flex: 1, padding: '12px', borderRadius: '12px', background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text-muted)', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
              <button type="submit" disabled={formLoading} style={{ flex: 2, padding: '12px', borderRadius: '12px', background: 'var(--primary)', border: 'none', color: 'white', fontWeight: 700, cursor: formLoading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                {formLoading
                  ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'rgba(255,255,255,0.3)', borderTopColor: 'white' }} />
                  : <>{formData.role === 'institution' ? <Building2 size={15} /> : <Plus size={15} />} {formData.role === 'institution' ? 'Create Institution' : 'Create User'}</>}
              </button>
            </div>
          </form>
        </ModalWrap>
      )}

      {/* ── Edit User Modal ─────────────────────── */}
      {showEditModal && (
        <ModalWrap onClose={() => setShowEditModal(false)} maxWidth="540px" flexColumn>
          <ModalHeader title={selectedUser?.name} subtitle="Edit Account" onClose={() => setShowEditModal(false)} />
          <form onSubmit={handleUpdateUser} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            <div style={{ padding: '22px 26px', overflowY: 'auto', flex: 1 }}>
              <UserFormFields formData={formData} setFormData={setFormData} formError={formError} isEdit />
            </div>
            <div style={{ padding: '16px 26px', borderTop: '1px solid var(--border)', background: 'var(--bg-section)', display: 'flex', gap: '12px', flexShrink: 0 }}>
              <button type="button" onClick={() => setShowEditModal(false)} style={{ flex: 1, padding: '12px', borderRadius: '12px', background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text-muted)', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
              <button type="submit" disabled={formLoading} style={{ flex: 2, padding: '12px', borderRadius: '12px', background: 'var(--primary)', border: 'none', color: 'white', fontWeight: 700, cursor: formLoading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {formLoading ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'rgba(255,255,255,0.3)', borderTopColor: 'white' }} /> : 'Save Changes'}
              </button>
            </div>
          </form>
        </ModalWrap>
      )}

      {/* ── Delete Confirmation Modal ─────────── */}
      {showDeleteModal && (
        <ModalWrap onClose={() => setShowDeleteModal(false)}>
          <div style={{ padding: '36px 28px', textAlign: 'center' }}>
            <div style={{ width: '64px', height: '64px', background: 'var(--non-compliant-bg)', color: 'var(--non-compliant)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
              <Trash2 size={28} />
            </div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-dark)', margin: '0 0 10px' }}>Delete User?</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: '0 0 20px', lineHeight: 1.6 }}>
              Are you sure you want to delete <strong style={{ color: 'var(--text-dark)' }}>{selectedUser?.name}</strong>? This action cannot be undone.
            </p>
            <div style={{ marginBottom: '28px', textAlign: 'left' }}>
              <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: '8px' }}>
                Type "DELETE" to confirm
              </label>
              <input 
                type="text" 
                value={deleteConfirmText} 
                onChange={e => setDeleteConfirmText(e.target.value)} 
                placeholder="DELETE"
                style={{ width: '100%', padding: '12px 16px', borderRadius: '12px', border: '1px solid var(--non-compliant-border)', background: 'var(--bg-section)', color: 'var(--non-compliant)', fontSize: '0.88rem', outline: 'none', fontFamily: 'inherit', textAlign: 'center', fontWeight: 700 }}
              />
            </div>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button onClick={() => setShowDeleteModal(false)} style={{ flex: 1, padding: '13px', borderRadius: '12px', background: 'var(--bg-section)', border: 'none', color: 'var(--text-dark)', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
              <button onClick={handleDeleteUser} disabled={formLoading || deleteConfirmText !== 'DELETE'} style={{ flex: 1, padding: '13px', borderRadius: '12px', background: 'var(--non-compliant)', border: 'none', color: 'white', fontWeight: 700, cursor: formLoading || deleteConfirmText !== 'DELETE' ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: deleteConfirmText === 'DELETE' ? 1 : 0.5 }}>
                {formLoading ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'rgba(255,255,255,0.3)', borderTopColor: 'white' }} /> : 'Delete'}
              </button>
            </div>
          </div>
        </ModalWrap>
      )}

      {/* ── User Analytics Modal ───────────────── */}
      {analyticsUserId && (
        <AdminUserAnalyticsModal userId={analyticsUserId} onClose={() => setAnalyticsUserId(null)} />
      )}

    </div>
  );
};

export default AdminUsers;

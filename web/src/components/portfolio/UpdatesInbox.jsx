import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Bell, Search, Filter, Check, CheckCheck, Trash2, Archive,
  RefreshCw, Inbox, TrendingUp, Shield, BarChart2, Zap, Lock,
  Settings, ChevronRight, X
} from 'lucide-react';
import {
  fetchInboxNotifications, markNotificationRead, markAllNotificationsRead,
  archiveNotification, deleteNotification
} from '../../services/api';
import { toastSuccess, toastError } from '../../utils/toast';
import localforage from 'localforage';
import { Link } from 'react-router-dom';
import UpdatesDigest from "./UpdatesDigest";
import UpdatesDigestViewer from "./UpdatesDigestViewer";
import SuggestModal from "../SuggestModal";
import { Mail } from 'lucide-react';

/* ── Skeleton ── */
const NotifSkeleton = () => {
  const sh = {
    background: 'linear-gradient(90deg,var(--bg-section) 0%,rgba(255,255,255,0.7) 50%,var(--bg-section) 100%)',
    backgroundSize: '200% 100%',
    animation: 'shimmer 1.5s infinite linear',
    borderRadius: '8px',
  };
  return (
    <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '14px', padding: '16px', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
      <div style={{ ...sh, width: '36px', height: '36px', borderRadius: '10px', flexShrink: 0 }} />
      <div style={{ flex: 1 }}>
        <div style={{ ...sh, width: '50%', height: '12px', marginBottom: '8px' }} />
        <div style={{ ...sh, width: '85%', height: '14px', marginBottom: '6px' }} />
        <div style={{ ...sh, width: '40%', height: '10px' }} />
      </div>
    </div>
  );
};

/* ── Category config ── */
const CATEGORY_CONFIG = {
  portfolio:         { icon: TrendingUp, color: '#8b5cf6', bg: 'rgba(139,92,246,0.1)',   label: 'Portfolio' },
  screening:         { icon: Shield,     color: 'var(--primary)',   bg: 'var(--primary-50)',   label: 'Screening' },
  price_alerts:      { icon: Bell,       color: 'var(--gold)',      bg: 'var(--gold-50)',      label: 'Price Alerts' },
  system:            { icon: Settings,   color: 'var(--text-muted)', bg: 'var(--bg-section)', label: 'System' },
  digest:            { icon: Mail,       color: '#14b8a6', bg: 'rgba(20,184,166,0.1)', label: 'Digest' },
  security:          { icon: Lock,       color: 'var(--non-compliant)', bg: 'var(--non-compliant-bg)', label: 'Security' },
};

const ALL_CATEGORIES = ['all', 'price_alerts', 'screening', 'digest'];

const getCategoryConfig = (category) => CATEGORY_CONFIG[category] || CATEGORY_CONFIG['system'];

/* ── Single Notification Card ── */
const NotifCard = ({ notif, onRead, onArchive, onDelete, onCardClick }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const cfg = getCategoryConfig(notif.category);
  const Icon = cfg.icon;
  const isUnread = !notif.read_at;

  // Close menu on outside click
  useEffect(() => {
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    if (menuOpen) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [menuOpen]);

  return (
    <div className="animate-slide-up" style={{
      background: isUnread ? `color-mix(in srgb, ${cfg.color} 3%, var(--bg))` : 'var(--bg)',
      border: `1px solid ${isUnread ? `color-mix(in srgb, ${cfg.color} 20%, var(--border))` : 'var(--border)'}`,
      borderRadius: '14px',
      padding: '16px',
      display: 'flex',
      gap: '12px',
      alignItems: 'flex-start',
      transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
      position: 'relative',
      cursor: onCardClick ? 'pointer' : 'default',
    }}
      onMouseEnter={e => { e.currentTarget.style.boxShadow = 'var(--shadow-md)'; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.borderColor = isUnread ? `color-mix(in srgb, ${cfg.color} 40%, var(--border))` : 'var(--primary-100)'; }}
      onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none'; e.currentTarget.style.transform = 'none'; e.currentTarget.style.borderColor = isUnread ? `color-mix(in srgb, ${cfg.color} 20%, var(--border))` : 'var(--border)'; }}
      onClick={(e) => { if (onCardClick) onCardClick(notif); }}
    >
      {/* Unread dot */}
      {isUnread && (
        <div style={{ position: 'absolute', top: '16px', right: '16px', width: '8px', height: '8px', borderRadius: '50%', background: cfg.color, boxShadow: `0 0 8px ${cfg.color}`, animation: 'pulse 2s infinite' }} />
      )}

      {/* Icon */}
      <div style={{
        width: '38px', height: '38px', borderRadius: '11px',
        background: cfg.bg, display: 'flex', alignItems: 'center',
        justifyContent: 'center', flexShrink: 0,
        fontSize: '1.1rem', lineHeight: 1,
      }}>
        {notif.icon && notif.icon.length <= 2 && !/[a-zA-Z]/.test(notif.icon)
          ? <span>{notif.icon}</span>
          : <Icon size={16} color={cfg.color} />
        }
      </div>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px', marginBottom: '4px' }}>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: isUnread ? 900 : 800, color: 'var(--text-dark)' }}>{notif.title}</span>
            <span style={{ fontSize: '0.63rem', fontWeight: 800, padding: '2px 7px', borderRadius: '8px', background: cfg.bg, color: cfg.color, whiteSpace: 'nowrap' }}>
              {getCategoryConfig(notif.category).label}
            </span>
          </div>
        </div>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.6, margin: '0 0 10px', paddingRight: '20px' }}>{notif.message}</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.63rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            {new Date(notif.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
          </span>
          <div style={{ display: 'flex', gap: '8px', marginLeft: 'auto', flexWrap: 'wrap' }}>
            {notif.action_url && notif.action_url.startsWith('/') ? (
              <Link to={notif.action_url.replace(/^\/stocks?\//, '/market/')} style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.69rem', fontWeight: 800, color: 'var(--primary)', textDecoration: 'none' }}>
                {notif.action_label || 'View'} <ChevronRight size={11} />
              </Link>
            ) : notif.action_url ? (
              <a href={notif.action_url} target="_blank" rel="noopener noreferrer" style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.69rem', fontWeight: 800, color: 'var(--primary)', textDecoration: 'none' }}>
                {notif.action_label || 'View'} <ChevronRight size={11} />
              </a>
            ) : null}
            {isUnread && (
              <button onClick={() => onRead(notif.id)} title="Mark as read" style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.66rem', fontWeight: 800, color: 'var(--text-muted)', background: 'var(--bg-section)', border: '1px solid var(--border)', borderRadius: '8px', padding: '3px 8px', cursor: 'pointer' }}>
                <Check size={11} /> Read
              </button>
            )}
            <button onClick={() => onArchive(notif.id)} title="Archive" style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.66rem', fontWeight: 800, color: 'var(--text-muted)', background: 'var(--bg-section)', border: '1px solid var(--border)', borderRadius: '8px', padding: '3px 8px', cursor: 'pointer' }}>
              <Archive size={11} />
            </button>
            <button onClick={() => onDelete(notif.id)} title="Delete" style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.66rem', fontWeight: 800, color: 'var(--non-compliant)', background: 'var(--non-compliant-bg)', border: '1px solid var(--non-compliant-border)', borderRadius: '8px', padding: '3px 8px', cursor: 'pointer' }}>
              <Trash2 size={11} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ── Removed Mock Notifications ── */

/* ══════════════════════════════════════════════════════════════
   Main Component
   ══════════════════════════════════════════════════════════════ */
export default function UpdatesInbox({ onUnreadCountChanged, hideTitle = false }) {
  const [notifications, setNotifications]   = useState([]);
  const [unreadCount, setUnreadCount]       = useState(0);
  const [loading, setLoading]               = useState(true);
  const [loadingMore, setLoadingMore]       = useState(false);
  const [pagination, setPagination]         = useState(null);
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch]                 = useState('');
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);
  const [showDigestModal, setShowDigestModal] = useState(false);
  const [showSuggestModal, setShowSuggestModal] = useState(false);
  const [selectedDigest, setSelectedDigest] = useState(null);
  const pollRef = useRef(null);
  const onUnreadCountChangedRef = useRef(onUnreadCountChanged);
  useEffect(() => {
    onUnreadCountChangedRef.current = onUnreadCountChanged;
  }, [onUnreadCountChanged]);

  const load = useCallback(async (params = {}, append = false) => {
    try {
      if (!append) setLoading(true);
      else setLoadingMore(true);

      const res = await fetchInboxNotifications({
        category: activeCategory !== 'all' ? activeCategory : undefined,
        search:   search || undefined,
        unread:   showUnreadOnly || undefined,
        page:     params.page || 1,
      });

      const newItems = res.data || [];
      const nextUnread = res.unread_count || 0;
      setNotifications(prev => append ? [...prev, ...newItems] : newItems);
      setUnreadCount(nextUnread);
      onUnreadCountChangedRef.current?.(nextUnread);
      setPagination(res.pagination);

      if (!append && activeCategory === 'all' && !search && !showUnreadOnly && (!params.page || params.page === 1)) {
        localforage.setItem('irshad_updates_inbox_cache', {
          notifications: newItems,
          unread_count: res.unread_count || 0,
          pagination: res.pagination
        });
      }
    } catch {
      if (!append) {
        setNotifications([]);
        setUnreadCount(0);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [activeCategory, search, showUnreadOnly]);

  useEffect(() => {
    let isInitialMount = true;
    localforage.getItem('irshad_updates_inbox_cache').then(cached => {
      if (cached && activeCategory === 'all' && !search && !showUnreadOnly && isInitialMount) {
        setNotifications(prev => prev.length ? prev : cached.notifications);
        setUnreadCount(prev => prev > 0 ? prev : cached.unread_count);
        setPagination(prev => prev ? prev : cached.pagination);
        setLoading(false);
      }
    }).catch(() => {});
    load();
    return () => { isInitialMount = false; };
  }, [load]);

  // Poll for new notifications every 60 seconds
  useEffect(() => {
    pollRef.current = setInterval(() => load({}, false), 60_000);
    return () => clearInterval(pollRef.current);
  }, [load]);

  const handleRead = async (id) => {
    try {
      await markNotificationRead(id);
      const wasUnread = notifications.some(n => n.id === id && !n.read_at);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read_at: new Date().toISOString() } : n));
      if (wasUnread) {
        setUnreadCount(c => {
          const next = Math.max(0, c - 1);
          onUnreadCountChangedRef.current?.(next);
          return next;
        });
      }
    } catch { toastError('Failed to mark as read'); }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications(prev => prev.map(n => ({ ...n, read_at: n.read_at || new Date().toISOString() })));
      setUnreadCount(0);
      onUnreadCountChangedRef.current?.(0);
      toastSuccess('All notifications marked as read');
    } catch { toastError('Failed to mark all as read'); }
  };

  const handleArchive = async (id) => {
    try {
      await archiveNotification(id);
      setNotifications(prev => prev.filter(n => n.id !== id));
      toastSuccess('Notification archived');
    } catch { toastError('Failed to archive notification'); }
  };

  const handleDelete = async (id) => {
    try {
      await deleteNotification(id);
      setNotifications(prev => prev.filter(n => n.id !== id));
      toastSuccess('Notification deleted');
    } catch { toastError('Failed to delete notification'); }
  };

  const handleLoadMore = () => {
    if (pagination && pagination.current_page < pagination.last_page) {
      load({ page: pagination.current_page + 1 }, true);
    }
  };

  const displayedNotifications = notifications.filter(n => n.category !== 'market_news' && n.category !== 'business_activity');

  return (
    <div style={{ width: '100%', maxWidth: '100%' }}>
      {/* Header Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: hideTitle ? 'flex-end' : 'space-between', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
        {!hideTitle && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h2 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-dark)', margin: 0 }}>Inbox</h2>
            {unreadCount > 0 && (
              <span style={{ fontSize: '0.69rem', fontWeight: 900, padding: '3px 9px', borderRadius: '20px', background: 'var(--primary)', color: 'white' }}>
                {unreadCount} unread
              </span>
            )}
          </div>
        )}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button 
            onClick={() => setShowSuggestModal(true)} 
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '6px', 
              padding: '8px 14px', 
              borderRadius: '10px', 
              border: 'none', 
              background: 'var(--primary)', 
              color: '#ffffff', 
              fontWeight: 800, 
              fontSize: '0.72rem', 
              cursor: 'pointer', 
              transition: 'all 0.2s',
              boxShadow: '0 2px 8px rgba(69, 165, 138, 0.25)'
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(69, 165, 138, 0.35)'; }}
            onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(69, 165, 138, 0.25)'; }}
          >
            <Mail size={13} strokeWidth={2.5} /> Suggest for Irshad
          </button>
          <button onClick={() => setShowDigestModal(true)} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: '1px solid var(--primary-100)', background: 'var(--primary-50)', color: 'var(--primary)', fontWeight: 800, fontSize: '0.72rem', cursor: 'pointer', transition: 'all 0.2s' }}>
            <Mail size={13} /> Irshad Digest Settings
          </button>
          {unreadCount > 0 && (
            <button onClick={handleMarkAllRead} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-muted)', fontWeight: 800, fontSize: '0.72rem', cursor: 'pointer' }}>
              <CheckCheck size={13} /> Mark All Read
            </button>
          )}
          <button onClick={() => load()} disabled={loading} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-muted)', fontWeight: 800, fontSize: '0.72rem', cursor: 'pointer' }}>
            <RefreshCw size={13} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} /> Refresh
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
        {/* Search */}
        <div style={{ position: 'relative', flex: '1 1 200px', minWidth: '160px' }}>
          <Search size={14} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            placeholder="Search notifications..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{
              width: '100%', boxSizing: 'border-box',
              padding: '9px 12px 9px 34px',
              border: '1px solid var(--border)', borderRadius: '12px',
              background: 'var(--bg)', color: 'var(--text-dark)',
              fontSize: '0.75rem', fontWeight: 600, outline: 'none',
              fontFamily: 'var(--sans)',
            }}
          />
          {search && (
            <button onClick={() => setSearch('')} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', display: 'flex' }}>
              <X size={13} color="var(--text-muted)" />
            </button>
          )}
        </div>
        {/* Unread toggle */}
        <button
          onClick={() => setShowUnreadOnly(!showUnreadOnly)}
          style={{
            display: 'flex', alignItems: 'center', gap: '6px',
            padding: '8px 14px', borderRadius: '12px',
            border: `1px solid ${showUnreadOnly ? 'var(--primary)' : 'var(--border)'}`,
            background: showUnreadOnly ? 'var(--primary-50)' : 'var(--bg)',
            color: showUnreadOnly ? 'var(--primary)' : 'var(--text-muted)',
            fontWeight: 800, fontSize: '0.72rem', cursor: 'pointer', transition: 'all 0.2s',
          }}
        >
          <Filter size={12} /> Unread
        </button>
      </div>

      {/* Category Filter */}
      <div className="hide-scrollbar" style={{ display: 'flex', gap: '6px', marginBottom: '20px', overflowX: 'auto', padding: '2px', maxWidth: '100%' }}>
        {ALL_CATEGORIES.map(cat => {
          const cfg = cat === 'all' ? { color: 'var(--primary)', bg: 'var(--primary-50)', label: 'All' } : { ...getCategoryConfig(cat), label: getCategoryConfig(cat).label };
          const isActive = activeCategory === cat;
          return (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              style={{
                display: 'flex', alignItems: 'center', gap: '5px',
                padding: '6px 13px', borderRadius: '10px',
                border: `1px solid ${isActive ? cfg.color : 'var(--border)'}`,
                background: isActive ? `color-mix(in srgb, ${cfg.color} 10%, transparent)` : 'var(--bg)',
                color: isActive ? cfg.color : 'var(--text-muted)',
                fontWeight: 800, fontSize: '0.69rem', cursor: 'pointer',
                transition: 'all 0.2s', whiteSpace: 'nowrap', flexShrink: 0,
              }}
            >
              {cat !== 'all' && React.createElement(CATEGORY_CONFIG[cat].icon, { size: 11 })}
              {cfg.label}
            </button>
          );
        })}
      </div>

      {/* Content */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {[1, 2, 3, 4].map(i => <NotifSkeleton key={i} />)}
        </div>
      ) : displayedNotifications.length === 0 ? (
        <div className="animate-slide-up" style={{ textAlign: 'center', padding: '60px 24px', background: 'transparent', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ position: 'relative', width: '80px', height: '80px', margin: '0 auto 24px', animation: 'float 6s ease-in-out infinite' }}>
            <div style={{ position: 'absolute', inset: 0, background: 'var(--primary-50)', borderRadius: '24px', transform: 'rotate(-10deg)', transition: 'all 0.3s' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'var(--bg-section)', borderRadius: '24px', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: 'rotate(5deg)', transition: 'all 0.3s', boxShadow: '0 8px 24px rgba(0,0,0,0.04)' }}>
              <Inbox size={32} color="var(--primary)" style={{ opacity: 0.9 }} />
            </div>
          </div>
          <div style={{ fontSize: '1.2rem', fontWeight: 900, color: 'var(--text-dark)', marginBottom: '8px', letterSpacing: '-0.3px' }}>
            {search || showUnreadOnly || activeCategory !== 'all' ? 'No Matches Found' : 'You\'re All Caught Up!'}
          </div>
          <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: 1.6, maxWidth: '320px', margin: '0 auto', fontWeight: 600 }}>
            {search || showUnreadOnly || activeCategory !== 'all'
              ? 'Try adjusting your filters or search query to find what you are looking for.'
              : 'Irshad will notify you about compliance changes, portfolio updates, and market alerts right here.'
            }
          </div>
          {(search || showUnreadOnly || activeCategory !== 'all') && (
            <button
              onClick={() => { setSearch(''); setShowUnreadOnly(false); setActiveCategory('all'); }}
              style={{ marginTop: '24px', padding: '10px 20px', borderRadius: '12px', border: 'none', background: 'var(--primary)', color: 'white', fontWeight: 800, fontSize: '0.8rem', cursor: 'pointer', transition: 'transform 0.2s' }}
              onMouseDown={e => e.currentTarget.style.transform = 'scale(0.95)'}
              onMouseUp={e => e.currentTarget.style.transform = 'scale(1)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
            >
              Clear All Filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="animate-slide-up stagger-1" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {displayedNotifications.map(notif => (
              <NotifCard
                key={notif.id}
                notif={notif}
                onRead={handleRead}
                onArchive={handleArchive}
                onDelete={handleDelete}
                onCardClick={(n) => {
                  if (n.category === 'digest' || n.title === 'Irshad Digest is Ready') {
                    setSelectedDigest(n);
                    if (!n.read_at) handleRead(n.id);
                  }
                }}
              />
            ))}
          </div>

          {/* Load More */}
          {pagination && pagination.current_page < pagination.last_page && (
            <div style={{ textAlign: 'center', marginTop: '20px' }}>
              <button
                onClick={handleLoadMore}
                disabled={loadingMore}
                style={{ padding: '10px 24px', borderRadius: '12px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-muted)', fontWeight: 800, fontSize: '0.75rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
              >
                {loadingMore ? <><RefreshCw size={13} style={{ animation: 'spin 1s linear infinite' }} /> Loading...</> : `Load More (${pagination.total - displayedNotifications.length} remaining)`}
              </button>
            </div>
          )}
        </>
      )}

      {selectedDigest && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.3)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 9999, padding: '20px'
        }}>
          <div className="animate-slide-up" style={{
            background: 'var(--bg)', borderRadius: '24px', 
            width: '100%', maxWidth: '600px', position: 'relative',
            boxShadow: '0 24px 48px rgba(0,0,0,0.3)',
            display: 'flex', flexDirection: 'column',
            overflow: 'hidden', maxHeight: '90vh'
          }}>
            <button 
              onClick={() => setSelectedDigest(null)}
              style={{ 
                position: 'absolute', top: '16px', right: '16px', zIndex: 10,
                background: 'rgba(255,255,255,0.8)', backdropFilter: 'blur(4px)',
                border: '1px solid rgba(0,0,0,0.1)', borderRadius: '50%', padding: '6px',
                cursor: 'pointer', color: 'var(--text-dark)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
              }}
            >
              <X size={18} />
            </button>
            <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
              <UpdatesDigestViewer meta={selectedDigest.meta} />
            </div>
          </div>
        </div>
      )}

      {showDigestModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.3)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 9999, padding: '20px'
        }}>
          <div className="animate-slide-up" style={{
            background: 'var(--bg)', borderRadius: '24px', 
            width: '100%', maxWidth: '600px', position: 'relative',
            boxShadow: '0 24px 48px rgba(0,0,0,0.3)',
            display: 'flex', flexDirection: 'column',
            overflow: 'hidden', maxHeight: '90vh'
          }}>
            <button 
              onClick={() => setShowDigestModal(false)}
              style={{ 
                position: 'absolute', top: '16px', right: '16px', zIndex: 10,
                background: 'rgba(255,255,255,0.8)', backdropFilter: 'blur(4px)',
                border: '1px solid rgba(0,0,0,0.1)', borderRadius: '50%', padding: '6px',
                cursor: 'pointer', color: 'var(--text-dark)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
              }}
            >
              <X size={18} />
            </button>

            {/* Content Body */}
            <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
              <UpdatesDigest />
            </div>
          </div>
        </div>
      )}

      {showSuggestModal && (
        <SuggestModal onClose={() => setShowSuggestModal(false)} />
      )}
    </div>
  );
}

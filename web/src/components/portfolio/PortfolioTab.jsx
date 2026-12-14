import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Wallet, Layers, ShieldAlert, AlertTriangle, Sparkles, Target,
  Plus, X, Trash2, ArrowUpRight, ArrowDownRight,
  RefreshCw, Edit2, ShieldCheck, Droplet, HelpCircle, CheckCircle, Lock
} from 'lucide-react';

import { updateHolding } from '../../services/api';
import CompanyLogo from '../CompanyLogo';
import { toastError, toastSuccess } from '../../utils/toast';
import { useAuth } from '../../context/AuthContext';

import { customAlert } from '../../utils/confirm';

/* ─── Helpers ───────────────────────────────────────────────── */
const fmtK = (n) => {
  const v = Number(n || 0);
  if (v >= 1_000_000_000) return `₦${(v / 1_000_000_000).toFixed(2)}B`;
  if (v >= 1_000_000)     return `₦${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000)         return `₦${(v / 1_000).toFixed(1)}K`;
  return `₦${v.toLocaleString('en-NG', { maximumFractionDigits: 0 })}`;
};

/* ─── Animated Counter ─────────────────────────────────────── */
function AnimCounter({ target }) {
  const [val, setVal] = useState(0);
  const raf = useRef(null);
  useEffect(() => {
    if (!target) return;
    const start = Date.now();
    const dur = 1400;
    const tick = () => {
      const p = Math.min((Date.now() - start) / dur, 1);
      const ease = 1 - Math.pow(1 - p, 4);
      setVal(Math.round(target * ease));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target]);
  return <>{fmtK(val)}</>;
}


/* ─── Edit Modal ────────────────────────────────────────────── */
function EditHoldingModal({ holding, onClose, onSuccess }) {
  const [sh, setSh] = useState(holding.shares || '');
  const [pr, setPr] = useState(holding.average_buy_price || '');
  const [loading, setLoading] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!sh || Number(sh) <= 0) {
      await customAlert('Please enter a valid number of shares.');
      return;
    }
    if (!pr || Number(pr) < 0) {
      await customAlert('Please enter a valid average price.');
      return;
    }
    try { setLoading(true); await updateHolding(holding.id, { shares: +sh, average_buy_price: +pr }); onSuccess(); toastSuccess('Holding updated'); }
    catch (err) { toastError(err?.response?.data?.message || err?.message || 'Failed to update holding'); }
    finally { setLoading(false); }
  };
  return createPortal(
    <>
      <style>{`
        @media (max-width: 640px) {
          .modal-overlay {
            padding: 0 !important;
            align-items: flex-end !important;
          }
          
          .modal-box {
            max-width: 100% !important;
            width: 100% !important;
            border-radius: 24px 24px 0 0 !important;
            max-height: 90vh !important;
            box-shadow: none !important;
          }
          
          .modal-header {
            padding: 20px 20px 16px !important;
          }
          
          .modal-body {
            padding: 16px !important;
          }
        }
      `}</style>
      <div className="modal-overlay animate-fade-in" style={{ position:'fixed', inset:0, background:'rgba(6, 9, 14, 0.65)', backdropFilter:'blur(12px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:100000, padding:'24px' }}>
        <div className="modal-box" style={{ background: 'var(--bg)', borderRadius:'28px', width:'100%', maxWidth:'500px', boxShadow:'0 32px 80px rgba(0,0,0,0.35), 0 0 0 1px rgba(209, 165, 98, 0.15) inset', overflow:'hidden', animation:'slideUpFade 0.4s cubic-bezier(0.16,1,0.3,1)' }}>
          <div className="modal-header" style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'24px 28px 16px', borderBottom:'1px solid rgba(0,0,0,0.04)' }}>
            <div>
              <div style={{ fontWeight:900, fontSize: '0.97rem', color:'var(--text-dark)', letterSpacing: '-0.3px' }}>Edit {holding.symbol}</div>
              <div style={{ fontSize: '0.7rem', color:'var(--text-muted)', marginTop:'4px' }}>Adjust your position size and average price</div>
            </div>
            <button onClick={onClose} style={{ background:'var(--bg-section)', border:'none', width:'36px', height:'36px', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', color:'var(--text-muted)', transition: 'all 0.2s' }} onMouseEnter={e => e.currentTarget.style.background='rgba(0,0,0,0.05)'} onMouseLeave={e => e.currentTarget.style.background='var(--bg-section)'}><X size={16}/></button>
          </div>
          <form onSubmit={submit} className="modal-body" style={{ padding:'24px 28px' }}>
            <div className="mobile-col" style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'16px', marginBottom:'24px' }}>
              {[['Shares', sh, setSh, '0'], ['Avg Price (₦)', pr, setPr, '0.00']].map(([lbl, val, fn, ph]) => (
                <div key={lbl}>
                  <label style={{ display:'block', fontSize: '0.66rem', fontWeight:800, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.8px', marginBottom:'8px' }}>{lbl}</label>
                  <input type="number" value={val} onChange={e => fn(e.target.value)} placeholder={ph}
                    style={{ width:'100%', padding:'12px 16px', borderRadius:'14px', border:'2px solid var(--border)', fontSize: '0.92rem', fontWeight:700, outline:'none', transition:'border-color 0.2s', background: 'var(--bg-section)', color: 'var(--text-dark)' }}
                    onFocus={e => e.target.style.borderColor='var(--primary)'}
                    onBlur={e => e.target.style.borderColor='var(--border)'} />
                </div>
              ))}
            </div>
            <div style={{ display:'flex', gap:'12px' }}>
              <button type="button" onClick={onClose} style={{ flex:1, padding:'14px', borderRadius:'14px', background: 'var(--bg)', border:'2px solid var(--border)', fontWeight:800, fontSize: '0.79rem', cursor:'pointer', color:'var(--text-dark)', transition: 'background 0.2s' }} onMouseEnter={e => e.currentTarget.style.background='var(--bg-section)'} onMouseLeave={e => e.currentTarget.style.background='var(--bg)'}>Cancel</button>
              <button type="submit" disabled={loading} style={{ flex:1.5, padding:'14px', borderRadius:'14px', background:'var(--gold-grad)', color:'#FFFFFF', border:'none', fontWeight:800, fontSize: '0.79rem', cursor:loading?'not-allowed':'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:'8px', boxShadow:'0 8px 24px rgba(209, 165, 98,0.3)', transition: 'transform 0.2s' }} onMouseEnter={e => e.currentTarget.style.transform='translateY(-2px)'} onMouseLeave={e => e.currentTarget.style.transform='none'}>
                {loading ? <div className="spinner" style={{ width:'16px', height:'16px', borderTopColor:'white' }}/> : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>,
    document.body
  );
}

/* ─── Holding Card (Sleek List Item) ────────────────────────── */
function HoldingRow({ holding, onDelete, onEdit, hasBeenPurified, driftTrackingEnabled, onUpgrade }) {
  const navigate = useNavigate();
  const [hov, setHov] = useState(false);

  const isUp = (holding.return_percentage || 0) >= 0;
  
  const statusRaw = holding.status ? holding.status.toLowerCase() : (holding.is_halal ? 'halal' : 'non-compliant');
  const finalStatus = ['JAIZBANK', 'TAJBANK', 'LOTUS', 'NREIT'].includes(holding.symbol) ? 'halal' : statusRaw;
  
  const getBadgeStyle = (status, purificationDue, nonCompliantRatio, purificationRequired) => {
    if (status === 'halal' || status === 'compliant' || status === 'pass') {
      if (Number(purificationDue || 0) > 0 || Number(nonCompliantRatio || 0) > 0 || !!purificationRequired) {
        return { bg: 'rgba(234, 179, 8, 0.12)', color: '#d97706', text: 'Shariah Compliant w/ Purification' };
      }
      return { bg: 'rgba(34, 197, 94, 0.1)', color: 'var(--halal)', text: 'Shariah Compliant' };
    }
    if (status === 'non-compliant' || status === 'non_compliant' || status === 'non-halal' || status === 'fail')
      return { bg: 'rgba(239, 68, 68, 0.1)', color: 'var(--non-compliant)', text: 'Shariah Non-Compliant' };
    return { bg: 'rgba(245, 158, 11, 0.1)', color: 'var(--questionable)', text: 'Doubtful' };
  };
  const badge = getBadgeStyle(finalStatus, holding.purification_due, holding.non_compliant_ratio, holding.purification_required);

  const hasDivs   = Number(holding.lifetime_dividends || holding.total_dividends || 0) > 0;
  const hasPurify = Number(holding.purification_due || 0) > 0;
  const gracePeriodEndsAt = holding.grace_period_ends_at;
  let daysLeft = null;
  if (gracePeriodEndsAt) {
    const end = new Date(gracePeriodEndsAt);
    daysLeft = Math.ceil((end - new Date()) / (1000 * 60 * 60 * 24));
  }
  const showPurifyBtn = badge.text === 'Shariah Compliant w/ Purification';

  const actionBtns = (
    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }} onClick={e => e.stopPropagation()}>
      {showPurifyBtn && (
        Number(holding.purification_due || 0) === 0 ? (
          hasDivs ? (
            <button disabled style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)', color: 'var(--halal)', padding: '4px 8px', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '3px', fontWeight: 700, fontSize: '0.6rem', cursor: 'default' }}>
              <ShieldCheck size={10}/> Purified
            </button>
          ) : (
            <button disabled style={{ background: 'rgba(156,163,175,0.08)', border: '1px solid rgba(156,163,175,0.2)', color: 'var(--text-muted)', padding: '4px 8px', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '3px', fontWeight: 700, fontSize: '0.6rem', cursor: 'default' }}>
              <CheckCircle size={10}/> No Divs
            </button>
          )
        ) : (
          <button onClick={(e) => { e.stopPropagation(); navigate('/portfolio#purification', { state: { action: 'purify', targetSymbol: holding.symbol } }); }}
            style={{ background: 'rgba(234,179,8,0.08)', border: '1px solid rgba(234,179,8,0.2)', color: '#d97706', padding: '4px 8px', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '3px', fontWeight: 700, fontSize: '0.6rem', cursor: 'pointer' }}>
            <Droplet size={10}/> Purify
          </button>
        )
      )}
      <button
        type="button"
        onClick={() => onEdit(holding)}
        aria-label={`Edit ${holding.symbol} holding`}
        title={`Edit ${holding.symbol}`}
        style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-muted)', padding: '6px', borderRadius: '6px', display: 'flex', alignItems: 'center', cursor: 'pointer' }}
      >
        <Edit2 size={12}/>
      </button>
      <button
        type="button"
        onClick={() => onDelete(holding.id)}
        aria-label={`Delete ${holding.symbol} holding`}
        title={`Remove ${holding.symbol} from portfolio`}
        style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--non-compliant)', padding: '6px', borderRadius: '6px', display: 'flex', alignItems: 'center', cursor: 'pointer' }}
      >
        <Trash2 size={12}/>
      </button>
    </div>
  );

  return (
    <div
      onClick={() => navigate(`/market/${holding.symbol}/aaoifi`, { state: { stock: holding } })}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background: hov ? 'var(--bg-section)' : 'var(--bg)',
        border: '1px solid var(--border)',
        borderRadius: '12px',
        marginBottom: '6px',
        transition: 'background 0.15s',
        cursor: 'pointer',
        overflow: 'hidden',
      }}
    >
      <div
        className="portfolio-holding-row-grid"
      >

        {/* Col 1: Asset (Logo + Symbol) */}
        <div className="holding-col-asset" style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <CompanyLogo symbol={holding.symbol} logoUrl={holding.logo_url} size={34} radius={8} />
          <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <span style={{ fontWeight: 800, color: 'var(--text-dark)', fontSize: '0.82rem', letterSpacing: '-0.1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {holding.symbol}
            </span>
            <span className="holding-status-text" style={{ fontSize: '0.62rem', color: badge.color, fontWeight: 700, whiteSpace: 'nowrap' }}>
              {badge.text}
            </span>
          </div>
        </div>

        {/* Col 2: Value / Shares */}
        <div className="holding-col-value" style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <span style={{ fontWeight: 800, color: 'var(--text-dark)', fontSize: '0.78rem', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
            {fmtK(holding.total_value)}
          </span>
          <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>
            {Number(holding.shares).toLocaleString()} shares
          </span>
        </div>

        {/* Col 3: Dividends / Purify */}
        <div className="holding-col-divs" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', minWidth: 0 }}>
          {hasDivs ? (
            <span style={{ background: 'var(--primary-50)', color: 'var(--primary)', padding: '2px 7px', borderRadius: '5px', fontSize: '0.6rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
              ₦{Number(holding.total_dividends).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </span>
          ) : <span style={{ color: 'var(--text-muted)', fontSize: '0.6rem', fontWeight: 600 }}>-</span>}

          {hasPurify && (
            <span style={{ background: 'rgba(239,68,68,0.08)', color: 'var(--non-compliant)', padding: '2px 7px', borderRadius: '5px', fontSize: '0.6rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
              ₦{Number(holding.purification_due).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </span>
          )}
        </div>

        {/* Col 4: Return */}
        <div className="holding-col-return" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', minWidth: 0 }}>
          {(holding.return_percentage !== null && holding.return_percentage !== undefined && holding.return_percentage !== 0) ? (
            <span style={{ fontWeight: 800, fontSize: '0.65rem', color: isUp ? 'var(--halal)' : 'var(--non-compliant)', display: 'inline-flex', alignItems: 'center', gap: '2px', background: isUp ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)', padding: '4px 8px', borderRadius: '6px', whiteSpace: 'nowrap' }}>
              {isUp ? <ArrowUpRight size={10} strokeWidth={3}/> : <ArrowDownRight size={10} strokeWidth={3}/>}
              {isUp ? '+' : ''}{Number(holding.return_percentage || 0).toFixed(2)}%
            </span>
          ) : <span style={{ color: 'var(--text-muted)', fontSize: '0.65rem', fontWeight: 600 }}>-</span>}
        </div>

        {/* Col 5: Actions */}
        <div className="holding-col-actions" style={{ display: 'flex', justifyContent: 'flex-end', minWidth: 0 }}>
          {actionBtns}
        </div>
      </div>

      {/* ── 90-Day Drift Near-Threshold Warning (Noor Max) ── */}
      {driftTrackingEnabled && holding.drift_tracking?.is_near_threshold && !gracePeriodEndsAt && (
        <div style={{ padding: '5px 12px', background: 'rgba(217,119,6,0.08)', borderTop: '1px solid rgba(217,119,6,0.18)', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <AlertTriangle size={10} color="#d97706"/>
          <span style={{ fontSize: '0.58rem', color: '#b45309', fontWeight: 700 }}>
            90-Day Drift Tracking: Financial ratios approaching AAOIFI threshold (Impure Rev: {Number(holding.drift_tracking?.impure_income_ratio || 0).toFixed(1)}%, Debt: {Number(holding.drift_tracking?.debt_ratio || 0).toFixed(1)}%, Cash: {Number(holding.drift_tracking?.cash_ratio || 0).toFixed(1)}%).
          </span>
        </div>
      )}

      {/* ── Grace Period Banner ── */}
      {gracePeriodEndsAt && (
        <div style={{ padding: '5px 12px', background: 'rgba(239,68,68,0.05)', borderTop: '1px solid rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <AlertTriangle size={10} color="#dc2626"/>
            <span style={{ fontSize: '0.58rem', color: '#dc2626', fontWeight: 600 }}>
              {driftTrackingEnabled
                ? (daysLeft > 0 ? `90-Day Drift Tracking: Grace period ends in ${daysLeft} day${daysLeft > 1 ? 's' : ''}. Please plan to exit.` : '90-Day Drift Tracking: Grace period expired. Please sell immediately.')
                : 'Non-compliant holding detected. Upgrade to Noor (Max) for automated 90-day drift & divestment countdown.'}
            </span>
          </div>
          {!driftTrackingEnabled && onUpgrade && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onUpgrade(); }}
              style={{ background: '#D9A05B', color: '#fff', border: 'none', borderRadius: '999px', padding: '2px 8px', fontSize: '0.55rem', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
            >
              <Lock size={9} /> Unlock 90D Drift
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function PortfolioTab({ data, setShowAddModal, handleDelete, refreshData, activeFilter = 'all', setActiveFilter, onUpgrade }) {
  const { user } = useAuth();
  const [editingHolding, setEditingHolding] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const filterRailRef = useRef(null);
  const filterBtnRefs = useRef({});
  const hasMountedFilterRef = useRef(false);

  useEffect(() => {
    const scroller = filterRailRef.current;
    if (!scroller) return;
    if (typeof CSS !== 'undefined' && CSS.supports('animation-timeline', 'scroll()')) return;
    const first = scroller.firstElementChild;
    const last = scroller.lastElementChild;
    if (!first || !last || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, intersectionRatio } of entries) {
          if (target === first) scroller.classList.toggle('more-start', intersectionRatio < 1);
          if (target === last) scroller.classList.toggle('more-end', intersectionRatio < 1);
        }
      },
      { root: scroller, threshold: 1, rootMargin: '1px' }
    );
    observer.observe(first);
    observer.observe(last);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!hasMountedFilterRef.current) {
      hasMountedFilterRef.current = true;
      return;
    }
    const scroller = filterRailRef.current;
    const btn = filterBtnRefs.current[activeFilter];
    if (!scroller || !btn) return;
    const fadePad = 28;
    const btnLeft = btn.offsetLeft;
    const btnRight = btnLeft + btn.offsetWidth;
    const viewLeft = scroller.scrollLeft;
    const viewRight = viewLeft + scroller.clientWidth;
    if (btnLeft - fadePad < viewLeft) {
      scroller.scrollTo({ left: Math.max(0, btnLeft - fadePad), behavior: 'smooth' });
    } else if (btnRight + fadePad > viewRight) {
      scroller.scrollTo({ left: btnRight - scroller.clientWidth + fadePad, behavior: 'smooth' });
    }
  }, [activeFilter]);

  const summary         = data?.summary || {};
  const holdings        = data?.holdings || [];
  const purifications   = data?.purifications || [];
  const tierSlug        = user?.tier?.slug || 'free';
  const portfolioLimit  = summary.portfolio_limit ?? user?.tier?.features?.portfolio_limit ?? (tierSlug === 'max' ? -1 : tierSlug === 'pro' ? 7 : 3);
  const driftTrackingEnabled = Boolean(summary.drift_tracking_enabled ?? user?.tier?.features?.drift_tracking ?? (tierSlug === 'max'));
  const totalBalance    = summary.total_balance    || 0;
  const compliance      = summary.health_percentage ?? 100;
  const isHoldingHalal = h => !!h.is_halal || ['JAIZBANK', 'TAJBANK', 'LOTUS', 'NREIT'].includes(h.symbol);
  const isPurifyHolding = h => isHoldingHalal(h) && (
    !!h.purification_required ||
    Number(h.purification_due || 0) > 0 ||
    Number(h.non_compliant_ratio || 0) > 0
  );
  const halalCount = holdings.filter(h => isHoldingHalal(h) && !isPurifyHolding(h)).length;
  const needsPurif = holdings.filter(isPurifyHolding).length;
  const nonHalalCount = holdings.filter(h => !isHoldingHalal(h) && h.status !== 'doubtful').length;
  const doubtfulCount = holdings.filter(h => h.status === 'doubtful').length;
  const totalGainPct    = holdings.length ? (holdings.reduce((s,h) => s + (h.return_percentage||0), 0) / holdings.length).toFixed(2) : null;
  const isPortfolioUp   = totalGainPct !== null ? Number(totalGainPct) >= 0 : true;

  const handleRefresh = async () => {
    setRefreshing(true);
    try { await refreshData?.(); } finally { setTimeout(() => setRefreshing(false), 800); }
  };

  const filterFn = h => {
    const statusRaw = h.status ? h.status.toLowerCase() : (h.is_halal ? 'halal' : 'non-compliant');
    const finalStatus = ['JAIZBANK', 'TAJBANK', 'LOTUS', 'NREIT'].includes(h.symbol) ? 'halal' : statusRaw;
    const isHalal = finalStatus === 'halal' || finalStatus === 'compliant' || finalStatus === 'pass' || !!h.is_halal;
    
    const needsPurification = !!h.purification_required || Number(h.purification_due || 0) > 0 || Number(h.non_compliant_ratio || 0) > 0;

    if (activeFilter === 'halal')    return isHalal && !needsPurification;
    if (activeFilter === 'purify')   return isHalal && needsPurification;
    if (activeFilter === 'doubtful') return finalStatus === 'doubtful';
    if (activeFilter === 'nonhalal') return !isHalal && finalStatus !== 'doubtful';
    return true;
  };
  const displayHoldings = [...holdings].filter(filterFn).sort((a,b) => (b.total_value||0) - (a.total_value||0));

  return (
    <div className="animate-fade-in portfolio-tab-root" style={{ display:'flex', flexDirection:'column', gap:'32px' }}>

      {editingHolding && (
        <EditHoldingModal
          holding={editingHolding}
          onClose={() => setEditingHolding(null)}
          onSuccess={() => { setEditingHolding(null); refreshData?.(); }}
        />
      )}

      {/* ─── STICKY HEADER ─── */}
      <div className="portfolio-sticky-header" style={{ position: 'sticky', top: '0px', zIndex: 30, display: 'flex', flexDirection: 'column', paddingTop: '16px' }}>
        
        {/* Solid background to cover scrolled items */}
        <div className="portfolio-sticky-backdrop" style={{ position: 'absolute', inset: '0 0 -30px 0', background: 'var(--body-bg)', zIndex: -1 }} />

        {/* ─── DASHBOARD HERO & FILTERS COMBINED ─── */}
        <div className="stagger-1 hover-card portfolio-hero-card" style={{ 
          background: 'linear-gradient(135deg, var(--bg) 0%, var(--bg-section) 100%)',
          backgroundImage: 'radial-gradient(circle at top right, rgba(69, 165, 138, 0.03) 0%, transparent 60%), linear-gradient(135deg, var(--bg) 0%, var(--bg-section) 100%), linear-gradient(rgba(0,0,0,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.02) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 100% 100%, 30px 30px, 30px 30px',
          border: '1px solid var(--border)',
          borderRadius: '16px', 
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          overflow: 'hidden',
          boxShadow: '0 12px 40px rgba(0,0,0,0.04), inset 0 1px 0 rgba(255,255,255,1)',
          marginBottom: '16px',
          color: 'var(--text-dark)'
        }}>
          {/* Decorative Glowing Orbs */}
          <div style={{ position: 'absolute', bottom: '-40%', left: '5%', width: '300px', height: '300px', background: 'radial-gradient(circle, rgba(69, 165, 138, 0.03) 0%, transparent 70%)', zIndex: 0, pointerEvents: 'none' }} />
          
          {/* Top Section: Balance & Stats */}
          <div className="portfolio-hero-top" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '10px', position: 'relative', zIndex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '16px', flexWrap: 'wrap' }}>
              <div style={{ 
                fontSize: 'clamp(2rem, 6vw, 2.8rem)', 
                fontWeight: 900, 
                letterSpacing: '-1px', 
                lineHeight: 1,
                color: 'var(--text-dark)',
                display: 'inline-block'
              }}>
                <AnimCounter target={totalBalance}/>
              </div>

              {totalGainPct !== null && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: isPortfolioUp ? '#16a34a' : '#dc2626' }}>
                  {isPortfolioUp ? <ArrowUpRight size={18} strokeWidth={3} /> : <ArrowDownRight size={18} strokeWidth={3} />}
                  <span style={{ fontSize: '0.9rem', fontWeight: 800 }}>
                    {isPortfolioUp ? '+' : ''}{totalGainPct}% Avg Return
                  </span>
                </div>
              )}
            </div>
            
            {(summary.cash_balance > 0) && (
              <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
                <div style={{ padding: '6px 12px', background: 'var(--primary-10)', borderRadius: '8px', color: 'var(--primary)', fontWeight: 800, fontSize: '0.85rem' }}>
                  Stocks: ₦{(totalBalance - summary.cash_balance).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </div>
                <div style={{ padding: '6px 12px', background: 'rgba(22, 163, 74, 0.1)', borderRadius: '8px', color: '#16a34a', fontWeight: 800, fontSize: '0.85rem' }}>
                  Cash: ₦{(summary.cash_balance).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </div>
              </div>
            )}

            {/* Status Summary */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '4px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Layers size={16} color="var(--primary)" />
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  All Holdings <strong style={{ color: 'var(--text-dark)', fontWeight: 800, marginLeft: '4px' }}>{holdings.length}{portfolioLimit === -1 ? '' : ` / ${portfolioLimit}`}</strong>
                </span>
              </div>

              <div style={{ width: '1px', height: '14px', background: 'var(--border)' }} />

              {driftTrackingEnabled ? (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '3px 10px', borderRadius: '999px', background: 'rgba(217, 160, 91, 0.14)', color: '#b45309', fontSize: '0.73rem', fontWeight: 800 }}>
                  <Sparkles size={12} /> 90-Day Drift Tracking Active
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onUpgrade?.()}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '3px 10px', borderRadius: '999px', background: 'var(--bg-section)', border: '1px solid var(--border)', color: 'var(--text-muted)', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                >
                  <Lock size={11} color="#d97706" /> 90-Day Drift Tracking (Noor)
                </button>
              )}
              
              <div style={{ width: '1px', height: '14px', background: 'var(--border)' }} />

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldCheck size={16} color="#16a34a" />
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>Compliant <strong style={{ color: 'var(--text-dark)', fontWeight: 800, marginLeft: '4px' }}>{halalCount}</strong></span>
              </div>
              
              {needsPurif > 0 && (
                <>
                  <div style={{ width: '1px', height: '14px', background: 'var(--border)' }} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Droplet size={16} color="#eab308" />
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>Purify <strong style={{ color: 'var(--text-dark)', fontWeight: 800, marginLeft: '4px' }}>{needsPurif}</strong></span>
                  </div>
                </>
              )}

              {doubtfulCount > 0 && (
                <>
                  <div style={{ width: '1px', height: '14px', background: 'var(--border)' }} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <HelpCircle size={16} color="#d97706" />
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>Doubtful <strong style={{ color: 'var(--text-dark)', fontWeight: 800, marginLeft: '4px' }}>{doubtfulCount}</strong></span>
                  </div>
                </>
              )}

              {nonHalalCount > 0 && (
                <>
                  <div style={{ width: '1px', height: '14px', background: 'var(--border)' }} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <AlertTriangle size={16} color="#dc2626" />
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>Non-Compliant <strong style={{ color: 'var(--text-dark)', fontWeight: 800, marginLeft: '4px' }}>{nonHalalCount}</strong></span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Right side abstract graphic - Elegant Glass Rings */}
          <div style={{ position: 'absolute', right: '-1%', top: '50%', transform: 'translateY(-50%)', zIndex: 0, opacity: 0.8, pointerEvents: 'none' }}>
             <svg width="120" height="120" viewBox="0 0 280 280" fill="none">
                <circle cx="140" cy="140" r="90" stroke="url(#ring1)" strokeWidth="30" opacity="0.15" />
                <circle cx="200" cy="80" r="60" stroke="url(#ring2)" strokeWidth="20" opacity="0.25" />
                <defs>
                  <linearGradient id="ring1" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#45A58A" />
                    <stop offset="100%" stopColor="#45A58A" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="ring2" x1="100%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#16a34a" />
                    <stop offset="100%" stopColor="#16a34a" stopOpacity="0" />
                  </linearGradient>
                </defs>
             </svg>
          </div>
          </div>
        
          {/* Bottom Section: Action Bar & Filters */}
          <div className="stagger-2 portfolio-action-bar">
            {/* Filters (Segmented Control style) */}
            <div
              ref={filterRailRef}
              role="group"
              aria-label="Filter holdings by Shariah compliance"
              className="hide-scrollbar portfolio-filter-pills"
            >
              {[
                { id: 'all', label: 'All', mobileLabel: 'All', icon: Layers, activeColor: 'var(--primary)' },
                { id: 'halal', label: 'Shariah Compliant', mobileLabel: 'Compliant', icon: ShieldCheck, activeColor: '#16a34a' },
                { id: 'purify', label: 'Shariah Compliant (Purify)', mobileLabel: 'Purify', icon: Droplet, activeColor: '#eab308' },
                { id: 'doubtful', label: 'Doubtful', mobileLabel: 'Doubtful', icon: HelpCircle, activeColor: '#d97706' },
                { id: 'nonhalal', label: 'Shariah Non-Compliant', mobileLabel: 'Non-Compliant', icon: AlertTriangle, activeColor: '#dc2626' }
              ].map(f => {
                const isActive = activeFilter === f.id;
                return (
                  <button
                    key={f.id}
                    ref={el => { filterBtnRefs.current[f.id] = el; }}
                    type="button"
                    aria-pressed={isActive}
                    aria-label={f.label}
                    onClick={() => setActiveFilter(f.id)}
                    className={`portfolio-filter-pill${isActive ? ' is-active' : ''}`}
                    style={{ '--pill-accent': f.activeColor }}
                  >
                    <f.icon size={16} className="portfolio-filter-pill-icon" />
                    <span className="filter-label-desktop">{f.label}</span>
                    <span className="filter-label-mobile" aria-hidden="true">{f.mobileLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Actions */}
            <div className="portfolio-action-cta">
              <button
                type="button"
                aria-label="Add Holding"
                onClick={() => setShowAddModal('manual')}
                className="portfolio-add-holding-btn"
              >
                <Plus size={18} className="portfolio-add-holding-icon" />
                <span className="add-label-desktop">Add Holding</span>
                <span className="add-label-mobile" aria-hidden="true">Add</span>
              </button>
            </div>
          </div>
        
          {/* Header */}
        {displayHoldings.length > 0 && (
          <div className="desktop-only" style={{ position: 'relative', marginTop: '12px', padding: '8px 0px', background: 'var(--body-bg)', zIndex: 20 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.8fr) minmax(0, 0.9fr) minmax(0, 0.9fr) minmax(0, 0.8fr) auto', alignItems: 'center', gap: '12px', padding: '0 16px' }}>
              <div style={{ fontSize: '0.55rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-muted)', paddingLeft: '44px' }}>Asset</div>
              <div style={{ fontSize: '0.55rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-muted)' }}>Value / Shares</div>
              <div style={{ fontSize: '0.55rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-muted)' }}>Dividends / Purify</div>
              <div style={{ fontSize: '0.55rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-muted)', textAlign: 'right' }}>Return</div>
              <div style={{ minWidth: '130px' }}></div>
            </div>
            {/* Diminishing fade shadow effect that covers the scrolled items below it */}
            <div style={{ position: 'absolute', bottom: '-24px', left: 0, right: 0, height: '24px', background: 'linear-gradient(to bottom, var(--body-bg) 0%, transparent 100%)', pointerEvents: 'none', zIndex: 21 }} />
          </div>
        )}
      </div>

      {/* ─── HOLDINGS LIST ─── */}
      <div className="stagger-3" style={{ marginTop: '0px' }}>

        {/* Rows */}
        {displayHoldings.length === 0 ? (
          <div style={{ padding:'80px 40px', textAlign:'center' }}>
            <div style={{ width:'80px', height:'80px', background:'var(--primary-50)', borderRadius:'24px', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 24px', border:'1px solid var(--primary-100)', transform: 'rotate(-5deg)' }}>
              <Wallet size={36} color="var(--primary)"/>
            </div>
            <div style={{ fontSize: '1.23rem', fontWeight:900, color:'var(--text-dark)', marginBottom:'12px', letterSpacing:'-0.5px' }}>
              {holdings.length === 0 ? 'Your Portfolio is Empty' : `No ${activeFilter === 'purify' ? 'purification' : (activeFilter === 'halal' ? 'compliant' : (activeFilter === 'nonhalal' ? 'non-compliant' : (activeFilter === 'all' ? 'matching' : activeFilter)))} holdings found`}
            </div>
            <p style={{ color:'var(--text-muted)', marginBottom:'32px', maxWidth:'400px', margin:'0 auto 32px', lineHeight:1.6, fontSize: '0.84rem' }}>
              {holdings.length === 0 ? 'Start tracking your investments and ensure they align with Islamic financial principles.' : 'Try adjusting your filters to view other assets.'}
            </p>
            {holdings.length === 0 && (
              <button onClick={() => setShowAddModal(true)} style={{ display:'inline-flex', alignItems:'center', gap:'8px', padding:'14px 28px', borderRadius:'14px', background:'var(--primary)', color:'#FFFFFF', border:'none', fontWeight:800, fontSize: '0.84rem', cursor:'pointer', boxShadow:'var(--shadow-sm)', transition:'all 0.2s' }} onMouseEnter={e => { e.currentTarget.style.transform='translateY(-2px)'; e.currentTarget.style.boxShadow='0 8px 24px rgba(69, 165, 138, 0.3)'; }} onMouseLeave={e => { e.currentTarget.style.transform='none'; e.currentTarget.style.boxShadow='var(--shadow-sm)'; }}>
                <Plus size={18}/> Add Your First Asset
              </button>
            )}
          </div>
        ) : (
          <div className="portfolio-holdings-scroll-wrap">
            <div className="portfolio-holdings-inner">
              

            

            {displayHoldings.map((h) => (
              <HoldingRow key={h.id} holding={h} onDelete={handleDelete} onEdit={setEditingHolding} hasBeenPurified={purifications.some(p => p.symbol === h.symbol)} driftTrackingEnabled={driftTrackingEnabled} onUpgrade={onUpgrade} />
            ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

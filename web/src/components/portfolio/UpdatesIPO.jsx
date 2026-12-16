import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Rocket, FileText, BarChart2, Building, X, DollarSign, Clock, Shield, ChevronRight, ExternalLink, Play, Video } from 'lucide-react';
import localforage from 'localforage';
import api from '../../services/api';
import { ResourceViewerModal } from '../ResourceMedia';

const DEFAULT_DANGOTE_UPDATE_VIDEOS = [
  {
    id: 43,
    title: 'Dangote Refinery IPO Update',
    scholar: 'Irshad',
    type: 'video',
    category: 'Investment Literacy',
    url: 'https://irshad-backend-production.up.railway.app/api/v1/resources/media/kNhaPj92lcU0MarD7cLcmmKKLMi8NNtpTyU695qN.mp4',
    thumbnail: null,
    duration: null,
    description: 'Latest Dangote Refinery IPO update on shares landing in CSCS accounts and Shariah compliance insights.'
  },
  {
    id: 42,
    title: 'Dangote Refinery IPO - What next?',
    scholar: 'Irshad',
    type: 'video',
    category: 'Investment Literacy',
    url: 'https://irshad-backend-production.up.railway.app/api/v1/resources/media/YSpq5VJtgXuKt83ivqmCpPsDamuMFKqNTeo7ToW4.mp4',
    thumbnail: null,
    duration: null,
    description: 'Follow-up insights and guidance on what comes next after the Dangote Petroleum Refinery & Petrochemicals IPO.'
  }
];

const INITIAL_IPO_LIST = [
  {
    id: 'mcnichols-po-rights-2026',
    name: 'McNichols Consolidated Plc',
    offerSubtitle: 'Public Offer & Rights Issue Details',
    offerBadge: 'Public Offer & Rights Issue',
    status: 'OPEN',
    statusColor: 'var(--halal)',
    statusBg: 'var(--halal-bg)',
    sector: 'Consumer Goods',
    exchange: 'NGX (Growth Board)',
    logo: 'https://raw.githubusercontent.com/iisinan/irshad/main/mobile/assets/logos/MCNICHOLS.png',
    shariahAssessment: 'Core business activity (manufacturing, packaging, and distribution of consumer food products including granulated/icing sugar, custard powder, and chocolate drinks) is permissible (Halal). Based on Q3 2026 financial statements (published October 29, 2026), McNichols holds ₦0 total debt (0.00% Debt Ratio), ₦477.01M cash & equivalents (7.98% Cash Ratio), and ₦48.42M interest/impermissible income on ₦4.85B total revenue (0.9975% Impermissible Income Ratio). It passes all AAOIFI quantitative screens with a 0.9975% dividend purification factor. Status: 100% HALAL.',
    description: 'McNichols Consolidated Plc has received SEC registration (14 December 2026) and opened a dual equity raise from 15 December 2026 to 25 January 2027: (1) Public Offer of 638,678,118 ordinary shares of 50 kobo each at ₦3.00 per share (SEC Reg: SR/MNCP/2026/000443A), and (2) Rights Issue of 744,528,753 ordinary shares of 50 kobo each at ₦1.50 per share on the basis of 2 new ordinary shares for every 3 existing ordinary shares held as at close of business on Wednesday, 8 July 2026 (SEC Reg: SR/MNCP/2026/000443B).',
    dateStart: 'December 15, 2026',
    dateEnd: 'January 25, 2027',
    price: '₦3.00 (Public Offer) • ₦1.50 (Rights Issue)',
    detailItems: [
      { label: 'Public Offer', value: '638,678,118 shares @ ₦3.00 (Reg: SR/MNCP/2026/000443A)' },
      { label: 'Rights Issue', value: '744,528,753 shares @ ₦1.50 — 2 new for 3 held as at Jul 8, 2026 (Reg: SR/MNCP/2026/000443B)' },
      { label: 'Listing Location', value: 'Nigerian Exchange (NGX Growth Board — MCNICHOLS)' },
    ],
    sourceUrl: null,
  },
  {
    id: 'dangote-refinery',
    name: 'Dangote Refinery',
    status: 'OPEN',
    statusColor: 'var(--halal)',
    statusBg: 'var(--halal-bg)',
    sector: 'Oil & Gas',
    exchange: 'NGX (Planned)',
    valuation: '~$20B+',
    logo: 'https://raw.githubusercontent.com/iisinan/irshad/main/mobile/assets/logos/DPRP.png',
    timeline: 'Q4 2026 - Q1 2027 (Est.)',
    capacity: '650,000 barrels per day',
    listingLocation: 'Nigerian Exchange (NGX), London (LSE)',
    shariahAssessment: 'As a refining business, the core activity (petroleum processing) is permissible (Halal). The H1 2026 audited statements have been analyzed: The company holds ₦5.66B in debt (0.0086% Debt Ratio) and ₦4.26B in cash (0.0065% Cash Ratio), while impure income stands safely at 0.35%. It passes all AAOIFI quantitative financial screening ratios. Status: 100% HALAL.',
    description: "The Dangote Petroleum Refinery and Petrochemicals FZE initial public offering is now live. The offering involves 4.1 billion ordinary shares aimed at raising ₦2.15 trillion ($1.6 billion), representing one of the largest IPOs in African history. Minimum subscription is 10 shares (₦5,250), with subsequent multiples of 10. The offering is officially certified as Shariah-compliant.",
    dateStart: 'September 14, 2026',
    dateEnd: 'October 13, 2026',
    price: '₦525 per share',
    sourceUrl: 'https://acrobat.adobe.com/id/urn:aaid:sc:EU:9676fb4f-2d53-4785-a994-5cac81b2c454?viewer%21megaVerb=group-discover',
    updateVideos: DEFAULT_DANGOTE_UPDATE_VIDEOS
  }
];

function matchDangoteIpoVideos(resources) {
  if (!Array.isArray(resources)) return null;
  const byId = new Map(DEFAULT_DANGOTE_UPDATE_VIDEOS.map(v => [Number(v.id), v]));
  let hasMatch = false;
  for (const item of resources) {
    if (!item || item.type !== 'video') continue;
    const id = Number(item.id) || 0;
    const title = String(item.title || '').toLowerCase();
    const isTarget = id === 43 || id === 42 || (id >= 42 && title.includes('dangote') && (title.includes('ipo') || title.includes('refin')));
    if (isTarget) {
      hasMatch = true;
      const base = byId.get(id) || {};
      byId.set(id, { ...base, ...item });
    }
  }
  if (!hasMatch) return null;
  return Array.from(byId.values())
    .sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0))
    .slice(0, 2);
}

function IPOCard({ ipo, onClick, onWatchVideo }) {
  const videos = Array.isArray(ipo.updateVideos)
    ? ipo.updateVideos
    : (ipo.updateVideo ? [ipo.updateVideo] : []);

  return (
    <div 
      onClick={onClick}
      style={{ 
        background: 'linear-gradient(180deg, var(--bg-section) 0%, var(--bg) 100%)',
        borderRadius: '20px', 
        border: '1px solid var(--border)',
        overflow: 'hidden',
        transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        cursor: 'pointer',
        boxShadow: '0 4px 12px rgba(0,0,0,0.02)',
        position: 'relative'
      }}
      onMouseEnter={e => {
        e.currentTarget.style.transform = 'translateY(-3px)';
        e.currentTarget.style.boxShadow = '0 12px 32px rgba(69, 165, 138, 0.08)';
        e.currentTarget.style.borderColor = 'var(--primary-100)';
      }}
      onMouseLeave={e => {
        e.currentTarget.style.transform = 'none';
        e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.02)';
        e.currentTarget.style.borderColor = 'var(--border)';
      }}
    >
      <div style={{ padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flex: 1, minWidth: '280px' }}>
          <div style={{ width: '72px', height: '72px', background: 'var(--bg)', borderRadius: '16px', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0, boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }}>
            <img src={ipo.logo} alt={ipo.name} style={{ width: '75%', height: '75%', objectFit: 'contain' }} onError={(e) => e.target.style.display = 'none'} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--text-dark)', margin: 0, letterSpacing: '-0.2px' }}>{ipo.name}</h3>
              <span style={{ fontSize: '0.6rem', fontWeight: 800, background: ipo.statusBg, color: ipo.statusColor, padding: '4px 10px', borderRadius: '100px', letterSpacing: '0.5px', boxShadow: '0 2px 8px ' + ipo.statusBg }}>
                {ipo.status}
              </span>
              {ipo.offerBadge && (
                <span style={{ fontSize: '0.6rem', fontWeight: 700, background: 'var(--bg)', color: 'var(--text-muted)', border: '1px solid var(--border)', padding: '4px 10px', borderRadius: '100px', letterSpacing: '0.2px' }}>
                  {ipo.offerBadge}
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Building size={16} style={{opacity: 0.7}} /> {ipo.sector}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><BarChart2 size={16} style={{opacity: 0.7}} /> {ipo.exchange}</span>
            </div>
          </div>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flexShrink: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', borderLeft: '1px solid var(--border)', paddingLeft: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600 }}><Clock size={14} color="var(--primary)" /> Offer Period</div>
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-dark)' }}>{ipo.dateStart.split(',')[0]} - {ipo.dateEnd.split(',')[0]}</div>
          </div>
          
          <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--primary-50)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0, transition: 'all 0.2s' }} className="ipo-arrow">
            <ChevronRight size={20} />
          </div>
        </div>
      </div>

      {/* Video Update Banners on the Dangote IPO Card */}
      {videos.map((video) => (
        <div
          key={video.id || video.url}
          onClick={(e) => {
            e.stopPropagation();
            onWatchVideo(video);
          }}
          style={{
            borderTop: '1px solid var(--border)',
            background: 'linear-gradient(135deg, var(--primary-50) 0%, var(--bg-section) 100%)',
            padding: '16px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '16px',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.background = 'linear-gradient(135deg, var(--primary-100) 0%, var(--primary-50) 100%)';
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = 'linear-gradient(135deg, var(--primary-50) 0%, var(--bg-section) 100%)';
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1, minWidth: '240px' }}>
            {/* Mini Video Thumbnail Preview */}
            <div
              style={{
                width: '112px',
                height: '66px',
                borderRadius: '12px',
                overflow: 'hidden',
                position: 'relative',
                background: 'radial-gradient(circle at center, #1e293b 0%, #090d16 100%)',
                border: '1px solid rgba(255,255,255,0.14)',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 6px 16px rgba(0,0,0,0.14)',
              }}
            >
              {video.thumbnail ? (
                <img
                  src={video.thumbnail}
                  alt={video.title}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.85 }}
                />
              ) : (
                <video
                  src={`${video.url}#t=0.5`}
                  preload="metadata"
                  muted
                  playsInline
                  style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.85, pointerEvents: 'none' }}
                />
              )}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(0,0,0,0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    background: 'var(--primary)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
                  }}
                >
                  <Play size={14} fill="currentColor" style={{ marginLeft: '2px' }} />
                </div>
              </div>
            </div>

            {/* Video Metadata */}
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontSize: '0.6rem',
                    fontWeight: 800,
                    background: 'var(--primary)',
                    color: '#fff',
                    padding: '3px 9px',
                    borderRadius: '100px',
                    letterSpacing: '0.5px',
                    textTransform: 'uppercase',
                  }}
                >
                  <Video size={10} /> Video Update
                </span>
                {video.category && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--primary)' }}>
                    {video.category}
                  </span>
                )}
              </div>
              <div
                style={{
                  fontSize: '0.95rem',
                  fontWeight: 800,
                  color: 'var(--text-dark)',
                  letterSpacing: '-0.2px',
                  lineHeight: 1.3,
                }}
              >
                {video.title}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '2px', fontWeight: 600 }}>
                By {video.scholar || 'Irshad'} • Click to watch video update
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onWatchVideo(video);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: '12px',
              background: 'var(--primary)',
              color: '#fff',
              border: 'none',
              fontSize: '0.78rem',
              fontWeight: 800,
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(69, 165, 138, 0.25)',
              flexShrink: 0,
            }}
          >
            <Play size={14} fill="currentColor" />
            Watch Video
          </button>
        </div>
      ))}
    </div>
  );
}

function IPOModal({ ipo, onClose, onWatchVideo }) {
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = 'auto'; };
  }, []);

  return createPortal(
    <div
      onClick={onClose}
      style={{ 
        position: 'fixed', inset: 0, 
        backgroundColor: 'rgba(0,0,0,0.6)', 
        backdropFilter: 'blur(8px)',
        zIndex: 9999, 
        display: 'flex', alignItems: 'center', justifyContent: 'center', 
        padding: '20px' 
      }}
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="animate-scale-up"
        style={{ 
          background: 'var(--bg)', 
          borderRadius: '28px', 
          width: '100%', maxWidth: '680px', 
          maxHeight: '90vh', 
          overflowY: 'auto',
          boxShadow: '0 24px 64px rgba(0,0,0,0.3)',
          border: '1px solid var(--border)'
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '32px', borderBottom: '1px solid var(--border)', background: 'linear-gradient(to bottom, var(--bg-section) 0%, var(--bg) 100%)' }}>
          <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
            <div style={{ width: '64px', height: '64px', background: 'var(--bg)', borderRadius: '16px', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0, boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }}>
              <img src={ipo.logo} alt={ipo.name} style={{ width: '75%', height: '75%', objectFit: 'contain' }} onError={(e) => e.target.style.display = 'none'} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '2px', flexWrap: 'wrap' }}>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 900, color: 'var(--text-dark)', margin: 0, letterSpacing: '-0.2px' }}>{ipo.name}</h3>
                <span style={{ fontSize: '0.6rem', fontWeight: 800, background: ipo.statusBg, color: ipo.statusColor, padding: '4px 10px', borderRadius: '100px', letterSpacing: '0.5px', boxShadow: '0 2px 8px ' + ipo.statusBg }}>
                  {ipo.status}
                </span>
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{ipo.offerSubtitle || 'Initial Public Offering Details'}</div>
            </div>
          </div>
          <button 
            onClick={onClose}
            style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--bg-section)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)', transition: 'all 0.2s' }}
            onMouseEnter={e => { e.currentTarget.style.color = 'var(--text-dark)'; e.currentTarget.style.background = 'var(--border)'; }}
            onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.background = 'var(--bg-section)'; }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '32px' }}>
          {/* Video Update Highlights inside IPO Modal */}
          {(Array.isArray(ipo.updateVideos) ? ipo.updateVideos : (ipo.updateVideo ? [ipo.updateVideo] : [])).length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '28px' }}>
              {(Array.isArray(ipo.updateVideos) ? ipo.updateVideos : [ipo.updateVideo]).map((video) => (
                <div
                  key={video.id || video.url}
                  onClick={() => onWatchVideo && onWatchVideo(video)}
                  style={{
                    padding: '16px 20px',
                    borderRadius: '20px',
                    border: '1px solid var(--primary-100)',
                    background: 'linear-gradient(135deg, var(--primary-50) 0%, var(--bg-section) 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '16px',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: '220px' }}>
                    <div
                      style={{
                        width: '88px',
                        height: '54px',
                        borderRadius: '10px',
                        overflow: 'hidden',
                        position: 'relative',
                        background: '#0f172a',
                        flexShrink: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <video
                        src={`${video.url}#t=0.5`}
                        preload="metadata"
                        muted
                        playsInline
                        style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.85, pointerEvents: 'none' }}
                      />
                      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.28)' }}>
                        <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'var(--primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Play size={12} fill="currentColor" style={{ marginLeft: '2px' }} />
                        </div>
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.62rem', fontWeight: 800, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '2px' }}>
                        Video Update • {video.category || 'Investment Literacy'}
                      </div>
                      <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-dark)' }}>
                        {video.title}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                        By {video.scholar || 'Irshad'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onWatchVideo) onWatchVideo(video);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '9px 16px',
                      borderRadius: '10px',
                      background: 'var(--primary)',
                      color: '#fff',
                      border: 'none',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    <Play size={13} fill="currentColor" />
                    Play Video
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Key Metrics Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '32px' }}>
            <div style={{ padding: '20px', background: 'linear-gradient(135deg, var(--bg-section) 0%, var(--bg) 100%)', borderRadius: '20px', border: '1px solid var(--border)', boxShadow: '0 4px 12px rgba(0,0,0,0.01)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', marginBottom: '12px', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                <Clock size={16} /> Offer Starts
              </div>
              <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-dark)' }}>{ipo.dateStart}</div>
            </div>
            <div style={{ padding: '20px', background: 'linear-gradient(135deg, var(--bg-section) 0%, var(--bg) 100%)', borderRadius: '20px', border: '1px solid var(--border)', boxShadow: '0 4px 12px rgba(0,0,0,0.01)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', marginBottom: '12px', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                <Clock size={16} /> Offer Ends
              </div>
              <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-dark)' }}>{ipo.dateEnd}</div>
            </div>
            <div style={{ padding: '20px', background: 'linear-gradient(135deg, var(--bg-section) 0%, var(--bg) 100%)', borderRadius: '20px', border: '1px solid var(--border)', boxShadow: '0 4px 12px rgba(0,0,0,0.01)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', marginBottom: '12px', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                <DollarSign size={16} /> Share Price
              </div>
              <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-dark)' }}>{ipo.price}</div>
            </div>
          </div>

          <div style={{ marginBottom: '32px' }}>
            <h4 style={{ fontSize: '1.05rem', fontWeight: 900, color: 'var(--text-dark)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText size={20} color="var(--primary)" /> Overview
            </h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.7, margin: 0 }}>
              {ipo.description}
            </p>
          </div>

          {/* Additional Details */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '32px' }}>
            {(Array.isArray(ipo.detailItems) ? ipo.detailItems : [
              { label: 'Target Valuation', value: ipo.valuation },
              { label: 'Capacity', value: ipo.capacity },
              { label: 'Listing Location', value: ipo.listingLocation },
            ]).map((item) => (
              <div key={item.label} style={{ padding: '16px', background: 'var(--bg)', borderRadius: '16px', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{item.label}</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-dark)', lineHeight: 1.4 }}>{item.value}</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '20px', background: 'linear-gradient(135deg, var(--halal-bg) 0%, rgba(255,255,255,0) 100%)', padding: '24px', borderRadius: '20px', color: 'var(--text-dark)', border: '1px solid var(--halal-border)' }}>
            <Shield size={28} color="var(--halal)" style={{ flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <strong style={{ display: 'block', marginBottom: '8px', fontSize: '0.95rem', fontWeight: 900, color: 'var(--halal)' }}>Preliminary Shariah Assessment</strong>
              <div style={{ fontSize: '0.8rem', lineHeight: 1.7, color: 'var(--text-muted)' }}>
                {ipo.shariahAssessment}
              </div>
              {ipo.sourceUrl && (
                <button 
                  onClick={() => window.open(ipo.sourceUrl, '_blank')}
                  style={{ marginTop: '16px', background: 'var(--bg-section)', border: '1px solid var(--border)', padding: '8px 16px', borderRadius: '8px', color: 'var(--text-dark)', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s' }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.color = 'var(--primary)'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-dark)'; }}
                >
                  <ExternalLink size={14} />
                  View Original Document
                </button>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>,
    document.body
  );
}

export default function UpdatesIPO() {
  const [ipoList, setIpoList] = useState(INITIAL_IPO_LIST);
  const [selectedIPO, setSelectedIPO] = useState(null);
  const [activeVideo, setActiveVideo] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const applyMatchedVideos = (matchedList) => {
      if (!Array.isArray(matchedList) || matchedList.length === 0 || !isMounted) return;
      setIpoList(prev =>
        prev.map(ipo =>
          ipo.id === 'dangote-refinery'
            ? {
                ...ipo,
                updateVideos: matchedList,
              }
            : ipo
        )
      );
    };

    localforage
      .getItem('irshad_resources_cache')
      .then(cached => {
        const matched = matchDangoteIpoVideos(cached);
        if (matched) applyMatchedVideos(matched);
      })
      .catch(() => {});

    api
      .get('/resources', { params: { search: 'Dangote', type: 'video' } })
      .then(res => {
        const list = res?.data?.data || [];
        const matched = matchDangoteIpoVideos(list);
        if (matched) applyMatchedVideos(matched);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div style={{ padding: '24px', background: 'var(--bg)', borderRadius: '20px', border: '1px solid var(--border)', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '32px' }}>
        <div style={{ width: '48px', height: '48px', background: 'var(--primary-50)', color: 'var(--primary)', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Rocket size={24} />
        </div>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 900, color: 'var(--text-dark)', margin: '0 0 4px 0', letterSpacing: '-0.3px' }}>PO Center</h2>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Upcoming Public Offerings & Shariah analysis</p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {ipoList.map(ipo => (
          <IPOCard
            key={ipo.id}
            ipo={ipo}
            onClick={() => setSelectedIPO(ipo)}
            onWatchVideo={(video) => setActiveVideo(video)}
          />
        ))}
        {ipoList.length === 0 && (
          <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)', background: 'var(--bg-section)', borderRadius: '16px', border: '1px dashed var(--border)' }}>
            No upcoming Public Offerings found.
          </div>
        )}
      </div>

      {selectedIPO && (
        <IPOModal
          ipo={selectedIPO}
          onClose={() => setSelectedIPO(null)}
          onWatchVideo={(video) => setActiveVideo(video)}
        />
      )}

      {/* Video Player Modal on the IPOs Page */}
      <ResourceViewerModal
        item={activeVideo}
        onClose={() => setActiveVideo(null)}
      />
    </div>
  );
}

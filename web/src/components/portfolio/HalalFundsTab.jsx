import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Search, X, ExternalLink, Shield, Landmark, Umbrella, Activity, ChevronRight
} from 'lucide-react';
import { fetchHalalDirectory, fetchNgxStocks } from '../../services/api';

const STATIC_BANKING = [
  {
    id: 'jaiz-bank',
    name: 'Jaiz Bank Plc',
    short_name: 'Jaiz Bank',
    category: 'Banking',
    sub_type: 'Full Commercial Bank',
    regulator: 'Central Bank of Nigeria (CBN)',
    license_type: 'National Non-Interest Banking License',
    deposit_insurance: 'NDIC Insured',
    launched: '2012',
    headquarters: 'Jaiz Bank House, Plot 1073, J.S. Tarka Way, Area 3, Garki, Abuja',
    website: 'https://jaizbankplc.com',
    tagline: 'The Pioneer Non-Interest Bank in Nigeria',
    description: "Nigeria's pioneer full-fledged non-interest (Islamic) commercial bank, providing ethical retail, commercial, corporate banking, trade finance and Sukuk financing across Nigeria.",
    shariah_board: 'Advisory Committee of Experts (ACE) chaired by Dr. Muhammad Bashir',
    key_products: [
      'Qard (Non-interest Current Account)',
      'Mudarabah (Profit-sharing Savings & Term Deposits)',
      'Murabaha (Cost-plus asset & trade financing)',
      'Ijarah (Lease-to-own equipment & vehicle financing)',
      "Istisna'a (Project & real estate construction financing)",
      'JaizMobile & Digital Banking Services'
    ]
  },
  {
    id: 'lotus-bank',
    name: 'Lotus Bank Limited',
    short_name: 'Lotus Bank',
    category: 'Banking',
    sub_type: 'Commercial Bank',
    regulator: 'Central Bank of Nigeria (CBN)',
    license_type: 'Non-Interest Banking License',
    deposit_insurance: 'NDIC Insured',
    launched: 'July 2021',
    headquarters: '16 Billings Way, Oregun, Ikeja / Victoria Island, Lagos',
    website: 'https://lotusbank.com',
    tagline: 'Ethical, Inclusive & Digitally-Driven Non-Interest Banking',
    description: 'A dynamic non-interest bank dedicated to ethical principles, financial inclusion, digital convenience, and shared prosperity for individuals, SMEs, and corporate entities.',
    shariah_board: 'Advisory Committee of Experts (ACE) ensuring strict adherence to AAOIFI & CBN standards',
    key_products: [
      'Lotus Current & Savings Accounts',
      'Lotus Business & SME Financing',
      'Asset Acquisition Finance (Ijarah)',
      'Working Capital & Trade Finance (Murabaha)',
      'Import & Export Ethical Trade Solutions',
      'Lotus Digital Banking Mobile App'
    ]
  },
  {
    id: 'taj-bank',
    name: 'TAJBank Limited',
    short_name: 'Taj Bank',
    category: 'Banking',
    sub_type: 'Full Commercial Bank',
    regulator: 'Central Bank of Nigeria (CBN)',
    license_type: 'National Non-Interest Banking License',
    deposit_insurance: 'NDIC Insured',
    launched: '2019',
    headquarters: 'Plot 72 Ahmadu Bello Way, Central Business District, Abuja',
    website: 'https://tajbank.com',
    tagline: 'Bank with Peace of Mind',
    description: 'Leading non-interest bank recognized for innovative Sukuk issuances, high-yield ethical investments, customer-centric services, and seamless digital banking.',
    shariah_board: 'Advisory Committee of Experts (ACE) overseeing product governance',
    key_products: [
      'TAJ Savings & Current Accounts',
      'Mudarabah Term Deposit Accounts',
      'TAJ Mudarabah Sukuk Series',
      'Auto & Equipment Finance (Ijarah wa Iqtina)',
      'Corporate & SME Working Capital Financing',
      'TAJWay Mobile Banking Application'
    ]
  },
  {
    id: 'summit-bank',
    name: 'Summit Non-Interest Bank',
    short_name: 'Summit Bank',
    category: 'Banking',
    sub_type: 'Non-Interest Commercial Bank',
    regulator: 'Central Bank of Nigeria (CBN)',
    license_type: 'Non-Interest Banking License',
    deposit_insurance: 'NDIC Insured',
    launched: '2023',
    headquarters: 'Abuja / Lagos, Nigeria',
    website: 'https://summitbank.ng',
    tagline: 'Empowering Ethical Financial Growth',
    description: 'Specialized non-interest banking institution focused on financing productive real-sector commerce, small and medium enterprises, and ethical consumer needs.',
    shariah_board: 'Advisory Committee of Experts (ACE) in accordance with CBN regulations',
    key_products: [
      'Ethical Personal Accounts',
      'Commercial & SME Shariah Financing',
      'Agricultural & Commodity Trade Financing',
      'Asset Acquisition & Leasing Facilities',
      'Electronic Payment & Collection Services'
    ]
  },
  {
    id: 'alternative-bank',
    name: 'The Alternative Bank Limited',
    short_name: 'Alternative Bank',
    category: 'Banking',
    sub_type: 'Full Commercial Bank',
    regulator: 'Central Bank of Nigeria (CBN)',
    license_type: 'Non-Interest Commercial Banking License',
    deposit_insurance: 'NDIC Insured',
    launched: '2023',
    headquarters: 'Sterling Towers, 20 Marina, Lagos, Nigeria',
    website: 'https://altbank.ng',
    tagline: 'Banking on Human Flourishing',
    description: 'Evolved from Sterling Alternative Finance into a standalone ethical bank offering transformative Islamic financial solutions, zero-interest consumer e-commerce, and sustainable wealth creation.',
    shariah_board: 'Advisory Committee of Experts (ACE) overseeing all Shariah structures',
    key_products: [
      'AltBank App & Digital Accounts',
      'AltInvest (Shariah-compliant investment marketplace)',
      'AltMall (Zero-interest asset & electronics purchase financing)',
      'Commodity & Real Sector Trade Finance',
      'Corporate Murabaha & Mudarabah Partnerships',
      'Women & SME Ethical Business Support'
    ]
  }
];

const STATIC_TAKAFUL = [
  {
    id: 'jaiz-takaful',
    name: 'Jaiz Takaful Insurance Plc',
    short_name: 'Jaiz Takaful',
    category: 'Takaful',
    sub_type: 'Composite Takaful Operator',
    regulator: 'National Insurance Commission (NAICOM)',
    license_type: 'Full Composite Takaful License',
    operational_model: 'Hybrid Mudarabah & Wakala Model',
    launched: '2016',
    headquarters: 'Plot 1073, J.S. Tarka Way, Area 3, Garki, Abuja',
    website: 'https://jaiztakafulinsurance.com',
    tagline: 'Solidarity and Ethical Protection for All',
    description: 'Premier Takaful operator established to deliver cooperative risk protection based on mutual assistance, social solidarity, and transparent surplus distribution.',
    shariah_board: 'Advisory Committee of Experts (ACE) supervising underwriting & investment pools',
    key_products: [
      'General Takaful: Motor, Fire & Special Perils, Burglary, Marine Cargo',
      'Family Takaful: Group Family Plan, Education Plan, Credit Life Protection',
      "Engineering & Contractors' All-Risk Takaful",
      'Micro-Takaful for Individuals and Small Businesses',
      'Annual Participant Underwriting Surplus Sharing'
    ]
  },
  {
    id: 'noor-takaful',
    name: 'Noor Takaful Insurance Ltd',
    short_name: 'Noor Takaful',
    category: 'Takaful',
    sub_type: 'Composite Takaful Operator',
    regulator: 'National Insurance Commission (NAICOM)',
    license_type: 'Full Composite Takaful License',
    operational_model: 'Wakala-Waqf Model',
    launched: '2016',
    headquarters: '170 Awolowo Road, Ikoyi / Victoria Island, Lagos',
    website: 'https://noortakaful.ng',
    tagline: 'Your Ethical Financial Security Partner',
    description: "Nigeria's pioneer composite Takaful operator with an established track record of prompt claim settlements and consecutive surplus cash back payments to participants.",
    shariah_board: 'Advisory Council of Experts (ACE) led by prominent international and local scholars',
    key_products: [
      'Family Takaful: Tahfeez Plan, Family Shield, Education Plan, Group Life Takaful',
      'General Takaful: Motor Vehicle, Home Protection, Marine Cargo, Commercial Assets',
      'Travel Takaful: Hajj, Umrah & Worldwide Shariah Travel Protection',
      'Agric & SME Takaful Solutions',
      'Cash Surplus Sharing (Refunds to policyholders)'
    ]
  },
  {
    id: 'crown-takaful',
    name: 'Crown Takaful Insurance Limited',
    short_name: 'Crown Takaful',
    category: 'Takaful',
    sub_type: 'Composite Takaful Operator',
    regulator: 'National Insurance Commission (NAICOM)',
    license_type: 'Composite Takaful Operator License',
    operational_model: 'Wakala & Mudarabah Model',
    launched: 'December 2023',
    headquarters: 'Victoria Island, Lagos, Nigeria',
    website: 'https://crowntakaful.com',
    tagline: 'Redefining Insurance with Dignity & Trust',
    description: 'Modern ethical insurance firm providing forward-thinking General and Family Takaful policies backed by digital underwriting and equitable community risk pooling.',
    shariah_board: 'Advisory Committee of Experts (ACE) ensuring strict adherence to AAOIFI governance',
    key_products: [
      'Motor Takaful (Comprehensive & Third Party)',
      'Fire & Industrial Risk Takaful',
      'Family Life Protection & Child Education Takaful',
      'Marine Cargo & Aviation Takaful Coverage',
      'Community Participant Surplus Fund'
    ]
  },
  {
    id: 'hilal-takaful',
    name: 'Hilal Takaful Nigeria Limited',
    short_name: 'Hilal Takaful',
    category: 'Takaful',
    sub_type: 'Composite Takaful Operator',
    regulator: 'National Insurance Commission (NAICOM)',
    license_type: 'Composite Takaful Operator License',
    operational_model: 'Mudarabah & Wakala Model',
    launched: '2020',
    headquarters: '21 Water Corporation Drive, Victoria Island, Lagos',
    website: 'https://hilaltakafulng.com',
    tagline: 'The Crescent of Ethical Security',
    description: 'A premier subsidiary of Cornerstone Insurance Plc providing specialized Shariah-compliant risk mitigation and family financial planning across Nigeria.',
    shariah_board: 'Advisory Committee of Experts (ACE)',
    key_products: [
      'Hilal Education Takaful Plan',
      'Hilal Golden Family Plan (Savings & Life Cover)',
      'Hilal Motor & Commercial Vehicle Takaful',
      'Property, Fire & Burglary Takaful Protection',
      'Travel & Medical Takaful Plans'
    ]
  },
  {
    id: 'salam-takaful',
    name: 'Salam Takaful Insurance Limited',
    short_name: 'Salam Takaful',
    category: 'Takaful',
    sub_type: 'Composite Takaful Operator',
    regulator: 'National Insurance Commission (NAICOM)',
    license_type: 'Composite Takaful Operator License',
    operational_model: 'Wakala & Mudarabah Model',
    launched: '2019',
    headquarters: 'Kano / Abuja, Nigeria',
    website: 'https://salamtakaful.com',
    tagline: 'Peace of Mind through Islamic Solidarity',
    description: 'Northern Nigeria-rooted composite Takaful operator offering grassroots and corporate non-interest insurance, agricultural safety nets, and cooperative family security.',
    shariah_board: "Advisory Committee of Experts (ACE) monitoring all Tabarru' allocations",
    key_products: [
      'Family Takaful: Education Support, Individual Family Term, Group Life',
      'General Takaful: Motor, Agribusiness & Livestock, Fire, Marine',
      'Micro-Takaful for Smallholder Farmers and Traders',
      'Public Liability & Personal Accident Coverage',
      'Participant Surplus Distribution'
    ]
  }
];

const STATIC_PLATFORMS = [
  {
    id: 'cowrywise',
    name: 'Cowrywise',
    short_name: 'Cowrywise',
    category: 'Other Platforms',
    sub_type: 'Digital Wealth & Savings',
    offerings: 'Halal savings, Halal mutual funds',
    regulator: 'SEC Nigeria',
    license_type: 'Fund / Portfolio Manager',
    launched: '2017',
    website: 'https://my.cowrywise.com',
    tagline: 'Halal Savings & Mutual Fund Investing',
    description: 'Automated digital wealth platform offering dedicated Halal savings plans and SEC-registered Shariah-compliant mutual funds.',
    key_products: ['Halal savings', 'Halal mutual funds'],
  },
  {
    id: 'altinvest',
    name: 'Altinvest (by Alternative Bank)',
    short_name: 'Altinvest',
    category: 'Other Platforms',
    sub_type: 'Ethical Digital Investments',
    offerings: 'Gold, Sukuk',
    regulator: 'Central Bank of Nigeria (CBN)',
    license_type: 'Non-Interest Investment App',
    launched: '2021',
    website: 'https://apps.apple.com/us/app/altinvest/id1526012590',
    ios_url: 'https://apps.apple.com/us/app/altinvest/id1526012590',
    android_url: 'https://play.google.com/store/apps/details?id=ng.sterling.AltInvest',
    tagline: 'Ethical Gold & Sukuk Investments',
    description: 'Non-interest investment app by The Alternative Bank giving investors access to Shariah-compliant Gold and Sukuk offerings.',
    key_products: ['Gold', 'Sukuk'],
  },
  {
    id: 'halvest',
    name: 'Halvest',
    short_name: 'Halvest',
    category: 'Other Platforms',
    sub_type: 'Asset-Backed Financing',
    offerings: 'Short-term asset-backed financing',
    regulator: 'Nigeria Ethical Finance',
    license_type: 'Ethical Asset-Backed Platform',
    launched: '2022',
    website: 'https://halvestco.com',
    tagline: 'Short-Term Asset-Backed Ethical Financing',
    description: 'Ethical investment and financing platform focused on short-term, real-asset-backed Halal financing opportunities.',
    key_products: ['Short-term asset-backed financing'],
  },
];

const FUND_TYPE_CONFIG = {
  'Fixed Income': { bg: 'var(--primary-50)', color: 'var(--primary)', border: 'var(--primary-100)', label: 'Fixed Income' },
  Balanced: { bg: 'var(--halal-bg)', color: 'var(--halal)', border: 'var(--halal-border)', label: 'Balanced' },
  ETF: { bg: 'var(--gold-50)', color: 'var(--accent)', border: 'var(--gold-border)', label: 'ETF' },
  Endowment: { bg: 'var(--gold-50)', color: 'var(--accent)', border: 'var(--gold-border)', label: 'Endowment' },
  Commodities: { bg: 'var(--gold-50)', color: 'var(--accent)', border: 'var(--gold-border)', label: 'Commodities' },
};

const ALL_FUND_TYPES = ['All Types', ...Object.keys(FUND_TYPE_CONFIG)];

function getEntryMeta(entry) {
  if (!entry) return null;
  if (entry.kind === 'fund') {
    const fd = entry.raw?.fund_details || {};
    const sector = entry.raw?.sector || 'Balanced';
    return {
      title: entry.raw?.name,
      badgeLabel: sector === 'ETF' ? 'Halal ETF' : 'Halal Fund',
      badgeStyle: { bg: 'var(--gold-50)', color: '#856527', border: 'var(--gold-border)' },
      statusLabel: 'Halal',
      provider: fd.provider || '—',
      typePill: sector,
      launched: fd.launched || '—',
      licensePill: 'SEC Registered',
    };
  }
  if (entry.kind === 'banking') {
    return {
      title: entry.raw?.name,
      badgeLabel: 'Non-Interest Bank',
      badgeStyle: { bg: 'var(--primary-50)', color: 'var(--primary)', border: 'var(--primary-100)' },
      statusLabel: 'Halal · CBN',
      provider: entry.raw?.regulator || 'CBN',
      typePill: 'Banking',
      launched: entry.raw?.launched || '—',
      licensePill: entry.raw?.deposit_insurance || 'NDIC Insured',
    };
  }
  if (entry.kind === 'platform') {
    return {
      title: entry.raw?.name,
      badgeLabel: 'Other Platform',
      badgeStyle: { bg: 'var(--primary-50)', color: 'var(--primary)', border: 'var(--primary-100)' },
      statusLabel: 'Halal',
      provider: entry.raw?.offerings || entry.raw?.regulator || '—',
      typePill: entry.raw?.sub_type || 'Platform',
      launched: entry.raw?.launched || '—',
      licensePill: entry.raw?.regulator || 'Shariah Compliant',
    };
  }
  return {
    title: entry.raw?.name,
    badgeLabel: 'Takaful Operator',
    badgeStyle: { bg: 'rgba(124, 58, 237, 0.08)', color: '#6d28d9', border: 'rgba(124, 58, 237, 0.22)' },
    statusLabel: 'Halal · NAICOM',
    provider: entry.raw?.regulator || 'NAICOM',
    typePill: 'Takaful',
    launched: entry.raw?.launched || '—',
    licensePill: entry.raw?.operational_model || 'Surplus Sharing',
  };
}

function DrawerSection({ title, children }) {
  return (
    <div style={{ paddingTop: '18px', borderTop: '1px solid var(--border)' }}>
      <div style={{
        fontSize: '0.67rem',
        fontWeight: 800,
        letterSpacing: '0.9px',
        textTransform: 'uppercase',
        color: 'var(--text-muted)',
        marginBottom: '10px',
      }}>
        {title}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {children}
      </div>
    </div>
  );
}

function DrawerRow({ label, value, valueColor }) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: '16px',
      fontSize: '0.82rem',
      lineHeight: 1.5,
    }}>
      <span style={{ color: 'var(--text-muted)', flexShrink: 0 }}>{label}</span>
      <span style={{
        color: valueColor || 'var(--text-dark)',
        fontWeight: 600,
        textAlign: 'right',
        wordBreak: 'break-word',
      }}>
        {value}
      </span>
    </div>
  );
}

function DirectoryRightDrawer({ entry, onClose }) {
  useEffect(() => {
    if (!entry) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [entry, onClose]);

  if (!entry) return null;

  const meta = getEntryMeta(entry);
  const raw = entry.raw || {};
  const fd = raw.fund_details || {};
  const history = fd.purification_history || [];

  return createPortal(
    <div
      onClick={onClose}
      role="presentation"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        backgroundColor: 'rgba(15, 23, 42, 0.36)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}
    >
      <style>{`
        @keyframes irshadSlideInRight {
          from { transform: translateX(100%); opacity: 0.6; }
          to { transform: translateX(0); opacity: 1; }
        }
      `}</style>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={meta.title}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(460px, 100vw)',
          height: '100%',
          background: 'var(--bg)',
          borderLeft: '1px solid var(--border-strong)',
          boxShadow: '-16px 0 48px rgba(0, 0, 0, 0.16)',
          display: 'flex',
          flexDirection: 'column',
          animation: 'irshadSlideInRight 0.24s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* Drawer Header */}
        <div style={{
          padding: '22px 24px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          flexShrink: 0,
          background: 'var(--bg)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
            <h2 style={{
              margin: 0,
              fontSize: '1.18rem',
              fontWeight: 800,
              color: 'var(--text-dark)',
              lineHeight: 1.3,
              letterSpacing: '-0.2px',
            }}>
              {meta.title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details drawer"
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--bg-section)',
                color: 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <X size={16} />
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{
              fontSize: '0.7rem',
              fontWeight: 700,
              padding: '3px 10px',
              borderRadius: '7px',
              background: meta.badgeStyle.bg,
              color: meta.badgeStyle.color,
              border: `1px solid ${meta.badgeStyle.border}`,
            }}>
              {meta.badgeLabel}
            </span>
            <span style={{
              fontSize: '0.7rem',
              fontWeight: 700,
              padding: '3px 10px',
              borderRadius: '7px',
              background: 'var(--halal-bg)',
              color: 'var(--halal)',
              border: '1px solid var(--halal-border)',
            }}>
              {meta.statusLabel}
            </span>
          </div>
        </div>

        {/* Drawer Scrollable Body */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '0 24px 28px',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
        }}>
          {entry.kind === 'fund' && (
            <>
              <DrawerSection title="Asset Information">
                <DrawerRow label="Name" value={raw.name} />
                <DrawerRow label="Symbol" value={raw.symbol} />
                <DrawerRow label="Type" value={raw.sector === 'ETF' ? 'Halal ETF' : 'Halal Fund'} />
                <DrawerRow label="Class" value={raw.sector || 'Balanced'} />
                <DrawerRow label="Currency" value="NGN" />
                <DrawerRow label="Launched" value={fd.launched || '—'} />
              </DrawerSection>

              <DrawerSection title="Issuer / Provider">
                <DrawerRow label="Name" value={fd.provider || 'N/A'} />
                <DrawerRow label="SEC registered" value="Yes" />
                <DrawerRow label="Trustee" value={fd.trustee || 'Not disclosed'} />
                <DrawerRow label="Custodian" value={fd.custodian || 'Not disclosed'} />
                {fd.registrar && <DrawerRow label="Registrar" value={fd.registrar} />}
                {fd.shariah_adviser && <DrawerRow label="Shariah Adviser" value={fd.shariah_adviser} />}
              </DrawerSection>

              <DrawerSection title="Strategy & Asset Mix">
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px' }}>
                    Investment Components / Mandate
                  </div>
                  <p style={{ margin: 0, fontSize: '0.81rem', color: 'var(--text-dark)', lineHeight: 1.6 }}>
                    {fd.investment_components_target || 'No strategy details provided.'}
                  </p>
                </div>
                <div style={{ marginTop: '6px' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px' }}>
                    Asset Mix
                  </div>
                  <p style={{ margin: 0, fontSize: '0.81rem', color: 'var(--text-body)', lineHeight: 1.6 }}>
                    {fd.asset_mix || 'Current allocation not available.'}
                  </p>
                </div>
              </DrawerSection>

              <DrawerSection title="Shariah & Purification">
                <p style={{ margin: 0, fontSize: '0.81rem', color: 'var(--text-body)', lineHeight: 1.6 }}>
                  {fd.purification_note || 'Not disclosed in public documents.'}
                </p>
                {history.length > 0 && (
                  <div style={{
                    marginTop: '6px',
                    border: '1px solid var(--border)',
                    borderRadius: '10px',
                    overflow: 'hidden',
                  }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ background: 'var(--bg-alt)' }}>
                          <th style={{ padding: '7px 12px', fontSize: '0.67rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Year</th>
                          <th style={{ padding: '7px 12px', fontSize: '0.67rem', color: 'var(--text-muted)', textTransform: 'uppercase', textAlign: 'right' }}>Per Unit (₦)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history.map((h) => (
                          <tr key={h.year} style={{ borderTop: '1px solid var(--border)' }}>
                            <td style={{ padding: '7px 12px', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-dark)' }}>{h.year}</td>
                            <td style={{ padding: '7px 12px', fontSize: '0.78rem', fontWeight: 700, color: 'var(--doubtful, #d97706)', textAlign: 'right' }}>
                              ₦{Number(h.per_unit).toFixed(5)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </DrawerSection>
            </>
          )}

          {entry.kind === 'banking' && (
            <>
              <DrawerSection title="Institution Information">
                <DrawerRow label="Name" value={raw.name} />
                <DrawerRow label="Category" value="Non-Interest Banking" />
                <DrawerRow label="Type" value={raw.sub_type} />
                <DrawerRow label="Launched" value={raw.launched || '—'} />
                <DrawerRow label="Headquarters" value={raw.headquarters} />
              </DrawerSection>

              <DrawerSection title="Regulation & Shariah Governance">
                <DrawerRow label="Regulator" value={raw.regulator} />
                <DrawerRow label="License" value={raw.license_type} />
                <DrawerRow label="Deposit Insurance" value={raw.deposit_insurance} valueColor="var(--halal)" />
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', marginTop: '4px' }}>
                    Shariah Board
                  </div>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-dark)', lineHeight: 1.55 }}>
                    {raw.shariah_board}
                  </p>
                </div>
              </DrawerSection>

              <DrawerSection title="Overview">
                <p style={{ margin: 0, fontSize: '0.81rem', color: 'var(--text-body)', lineHeight: 1.6 }}>
                  {raw.description}
                </p>
              </DrawerSection>

              {Array.isArray(raw.key_products) && raw.key_products.length > 0 && (
                <DrawerSection title="Key Products & Services">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {raw.key_products.map((prod, idx) => (
                      <div key={idx} style={{
                        fontSize: '0.78rem',
                        color: 'var(--text-dark)',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        background: 'var(--bg-alt)',
                        border: '1px solid var(--border)',
                        fontWeight: 500,
                      }}>
                        {prod}
                      </div>
                    ))}
                  </div>
                </DrawerSection>
              )}

              {(raw.ios_url || raw.android_url) ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '6px' }}>
                  {raw.ios_url && (
                    <a
                      href={raw.ios_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        width: '100%',
                        padding: '11px 16px',
                        borderRadius: '10px',
                        background: 'var(--primary)',
                        color: '#fff',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        textDecoration: 'none',
                      }}
                    >
                      Download on App Store <ExternalLink size={14} />
                    </a>
                  )}
                  {raw.android_url && (
                    <a
                      href={raw.android_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        width: '100%',
                        padding: '11px 16px',
                        borderRadius: '10px',
                        background: 'var(--bg-alt)',
                        color: 'var(--text-dark)',
                        border: '1px solid var(--border-strong)',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        textDecoration: 'none',
                      }}
                    >
                      Get it on Google Play <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              ) : raw.website ? (
                <div style={{ paddingTop: '6px' }}>
                  <a
                    href={raw.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      width: '100%',
                      padding: '11px 16px',
                      borderRadius: '10px',
                      background: 'var(--primary)',
                      color: '#fff',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    Visit Official Website <ExternalLink size={14} />
                  </a>
                </div>
              ) : null}
            </>
          )}

          {entry.kind === 'takaful' && (
            <>
              <DrawerSection title="Operator Information">
                <DrawerRow label="Name" value={raw.name} />
                <DrawerRow label="Category" value="Takaful (Islamic Insurance)" />
                <DrawerRow label="Type" value={raw.sub_type} />
                <DrawerRow label="Operational Model" value={raw.operational_model} />
                <DrawerRow label="Launched" value={raw.launched || '—'} />
                <DrawerRow label="Headquarters" value={raw.headquarters} />
              </DrawerSection>

              <DrawerSection title="Regulation & Shariah Governance">
                <DrawerRow label="Regulator" value={raw.regulator} />
                <DrawerRow label="License" value={raw.license_type} />
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', marginTop: '4px' }}>
                    Shariah Supervisory Board
                  </div>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-dark)', lineHeight: 1.55 }}>
                    {raw.shariah_board}
                  </p>
                </div>
              </DrawerSection>

              <DrawerSection title="Overview">
                <p style={{ margin: 0, fontSize: '0.81rem', color: 'var(--text-body)', lineHeight: 1.6 }}>
                  {raw.description}
                </p>
              </DrawerSection>

              {Array.isArray(raw.key_products) && raw.key_products.length > 0 && (
                <DrawerSection title="Key Plans & Coverage">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {raw.key_products.map((prod, idx) => (
                      <div key={idx} style={{
                        fontSize: '0.78rem',
                        color: 'var(--text-dark)',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        background: 'var(--bg-alt)',
                        border: '1px solid var(--border)',
                        fontWeight: 500,
                      }}>
                        {prod}
                      </div>
                    ))}
                  </div>
                </DrawerSection>
              )}

              {(raw.ios_url || raw.android_url) ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '6px' }}>
                  {raw.ios_url && (
                    <a
                      href={raw.ios_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        width: '100%',
                        padding: '11px 16px',
                        borderRadius: '10px',
                        background: 'var(--primary)',
                        color: '#fff',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        textDecoration: 'none',
                      }}
                    >
                      Download on App Store <ExternalLink size={14} />
                    </a>
                  )}
                  {raw.android_url && (
                    <a
                      href={raw.android_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        width: '100%',
                        padding: '11px 16px',
                        borderRadius: '10px',
                        background: 'var(--bg-alt)',
                        color: 'var(--text-dark)',
                        border: '1px solid var(--border-strong)',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        textDecoration: 'none',
                      }}
                    >
                      Get it on Google Play <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              ) : raw.website ? (
                <div style={{ paddingTop: '6px' }}>
                  <a
                    href={raw.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      width: '100%',
                      padding: '11px 16px',
                      borderRadius: '10px',
                      background: 'var(--primary)',
                      color: '#fff',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    Visit Official Website <ExternalLink size={14} />
                  </a>
                </div>
              ) : null}
            </>
          )}
        </div>
      </aside>
    </div>,
    document.body
  );
}

export default function HalalFundsTab() {
  const [search, setSearch] = useState('');
  const [activeGrouping, setActiveGrouping] = useState('funds'); // 'funds' | 'banking' | 'takaful' | 'platforms'
  const [activeFundType, setActiveFundType] = useState('All Types');

  const [funds, setFunds] = useState([]);
  const [banking, setBanking] = useState(STATIC_BANKING);
  const [takaful, setTakaful] = useState(STATIC_TAKAFUL);
  const [platforms, setPlatforms] = useState(STATIC_PLATFORMS);
  const [loading, setLoading] = useState(true);
  const [selectedEntry, setSelectedEntry] = useState(null);

  useEffect(() => {
    fetchHalalDirectory()
      .then((res) => {
        if (res) {
          if (Array.isArray(res.funds) && res.funds.length > 0) setFunds(res.funds);
          if (Array.isArray(res.banking) && res.banking.length > 0) setBanking(res.banking);
          if (Array.isArray(res.takaful) && res.takaful.length > 0) setTakaful(res.takaful);
          if (Array.isArray(res.platforms) && res.platforms.length > 0) setPlatforms(res.platforms);
          setLoading(false);
          return;
        }
        return fetchNgxStocks().then((stockRes) => {
          const data = stockRes?.data || [];
          setFunds(data.filter((s) => s.asset_class === 'mutual_fund'));
          setLoading(false);
        });
      })
      .catch((err) => {
        console.error('Error fetching directory data:', err);
        fetchNgxStocks()
          .then((stockRes) => {
            const data = stockRes?.data || [];
            setFunds(data.filter((s) => s.asset_class === 'mutual_fund'));
            setLoading(false);
          })
          .catch(() => setLoading(false));
      });
  }, []);

  const filteredFunds = useMemo(() => {
    const q = search.trim().toLowerCase();
    return funds.filter((f) => {
      const provider = f.fund_details?.provider || '';
      const desc = f.fund_details?.investment_components_target || '';
      const matchSearch =
        !q ||
        (f.name || '').toLowerCase().includes(q) ||
        (f.symbol || '').toLowerCase().includes(q) ||
        provider.toLowerCase().includes(q) ||
        desc.toLowerCase().includes(q);
      const matchType = activeFundType === 'All Types' || f.sector === activeFundType;
      return matchSearch && matchType;
    });
  }, [funds, search, activeFundType]);

  const filteredBanking = useMemo(() => {
    const q = search.trim().toLowerCase();
    return banking.filter((b) => {
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        (b.tagline || '').toLowerCase().includes(q) ||
        (b.description || '').toLowerCase().includes(q) ||
        (b.headquarters || '').toLowerCase().includes(q) ||
        (b.key_products || []).join(' ').toLowerCase().includes(q)
      );
    });
  }, [banking, search]);

  const filteredTakaful = useMemo(() => {
    const q = search.trim().toLowerCase();
    return takaful.filter((t) => {
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        (t.tagline || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.headquarters || '').toLowerCase().includes(q) ||
        (t.key_products || []).join(' ').toLowerCase().includes(q)
      );
    });
  }, [takaful, search]);

  const filteredPlatforms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return platforms.filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.offerings || '').toLowerCase().includes(q) ||
        (p.tagline || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.key_products || []).join(' ').toLowerCase().includes(q)
      );
    });
  }, [platforms, search]);

  const tableRows = useMemo(() => {
    const rows = [];
    if (activeGrouping === 'funds') {
      filteredFunds.forEach((f) => rows.push({ key: `fund-${f.id || f.symbol}`, kind: 'fund', raw: f }));
    }
    if (activeGrouping === 'banking') {
      filteredBanking.forEach((b) => rows.push({ key: `bank-${b.id}`, kind: 'banking', raw: b }));
    }
    if (activeGrouping === 'takaful') {
      filteredTakaful.forEach((t) => rows.push({ key: `takaful-${t.id}`, kind: 'takaful', raw: t }));
    }
    if (activeGrouping === 'platforms') {
      filteredPlatforms.forEach((p) => rows.push({ key: `platform-${p.id}`, kind: 'platform', raw: p }));
    }
    return rows;
  }, [activeGrouping, filteredFunds, filteredBanking, filteredTakaful, filteredPlatforms]);

  const GROUPINGS = [
    { id: 'funds', label: 'Ethical Funds', count: funds.length },
    { id: 'banking', label: 'Banking', count: banking.length },
    { id: 'takaful', label: 'Takaful', count: takaful.length },
    { id: 'platforms', label: 'Other Platforms', count: platforms.length },
  ];

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Header */}
      <div>
        <h2 style={{ fontSize: '1.4rem', fontWeight: 900, color: 'var(--text-dark)', letterSpacing: '-0.4px', margin: 0 }}>
          Halal Directory
        </h2>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: '4px 0 0' }}>
          Shariah-compliant mutual funds, non-interest banks &amp; Takaful operators in Nigeria — click any row for full details
        </p>
      </div>

      {/* Underline Grouping Tabs (matching institutional table directory style) */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        borderBottom: '1px solid var(--border)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '22px', overflowX: 'auto' }}>
          {GROUPINGS.map((g) => {
            const isActive = activeGrouping === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setActiveGrouping(g.id)}
                style={{
                  background: 'none',
                  border: 'none',
                  borderBottom: isActive ? '2px solid var(--text-dark)' : '2px solid transparent',
                  padding: '10px 2px',
                  marginBottom: '-1px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  fontSize: '0.85rem',
                  fontWeight: isActive ? 800 : 600,
                  color: isActive ? 'var(--text-dark)' : 'var(--text-muted)',
                  whiteSpace: 'nowrap',
                  transition: 'color 0.15s ease',
                }}
              >
                <span>{g.label}</span>
                <span style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: isActive ? 'var(--primary)' : 'var(--text-muted)',
                }}>
                  {g.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Sub-type filter pills when funds are visible */}
        {activeGrouping === 'funds' && (
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', paddingBottom: '8px' }}>
            {ALL_FUND_TYPES.map((type) => {
              const isActive = activeFundType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setActiveFundType(type)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '999px',
                    cursor: 'pointer',
                    fontSize: '0.71rem',
                    fontWeight: 700,
                    border: '1px solid',
                    borderColor: isActive ? 'var(--primary)' : 'var(--border)',
                    background: isActive ? 'var(--primary-50)' : 'transparent',
                    color: isActive ? 'var(--primary)' : 'var(--text-muted)',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {type}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Search Bar */}
      <div style={{ position: 'relative', maxWidth: '340px', width: '100%' }}>
        <Search
          size={14}
          color="var(--text-muted)"
          style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
        />
        <input
          type="text"
          placeholder="Search by asset, provider, or institution..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            width: '100%',
            padding: '10px 14px 10px 36px',
            borderRadius: '10px',
            border: '1px solid var(--border-strong)',
            background: 'var(--bg)',
            fontSize: '0.82rem',
            color: 'var(--text-dark)',
            outline: 'none',
            boxSizing: 'border-box',
          }}
        />
      </div>

      {/* Directory Table */}
      {loading ? (
        <div style={{
          padding: '56px 20px',
          textAlign: 'center',
          color: 'var(--text-muted)',
          background: 'var(--bg)',
          border: '1px solid var(--border)',
          borderRadius: '14px',
          fontSize: '0.88rem',
        }}>
          Loading directory...
        </div>
      ) : tableRows.length === 0 ? (
        <div style={{
          padding: '56px 20px',
          textAlign: 'center',
          background: 'var(--bg)',
          border: '1px solid var(--border)',
          borderRadius: '14px',
        }}>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: 0 }}>
            No directory entries found{search ? ` for "${search}"` : ''}.
          </p>
        </div>
      ) : (
        <div style={{
          background: 'var(--bg)',
          border: '1px solid var(--border)',
          borderRadius: '14px',
          overflow: 'hidden',
          boxShadow: 'var(--shadow-sm)',
        }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: '720px', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{
                  borderBottom: '1px solid var(--border)',
                  background: 'var(--bg-alt)',
                }}>
                  {['ASSET / INSTITUTION', 'PROVIDER / REGULATOR', 'TYPE', 'LAUNCHED', 'LICENSE / GOVERNANCE', 'STATUS', ''].map((col, idx) => (
                    <th
                      key={col || `col-${idx}`}
                      style={{
                        padding: '12px 18px',
                        fontSize: '0.67rem',
                        fontWeight: 700,
                        letterSpacing: '0.7px',
                        color: 'var(--text-muted)',
                        textTransform: 'uppercase',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row) => {
                  const meta = getEntryMeta(row);
                  const isSelected = selectedEntry?.key === row.key;
                  const TypeIcon = row.kind === 'banking' ? Landmark : row.kind === 'takaful' ? Umbrella : Activity;
                  return (
                    <tr
                      key={row.key}
                      onClick={() => setSelectedEntry(row)}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedEntry(row);
                        }
                      }}
                      style={{
                        borderBottom: '1px solid var(--border)',
                        cursor: 'pointer',
                        background: isSelected ? 'var(--primary-50)' : 'transparent',
                        transition: 'background 0.14s ease',
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) e.currentTarget.style.background = 'var(--bg-alt)';
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) e.currentTarget.style.background = 'transparent';
                      }}
                    >
                      <td style={{ padding: '14px 18px', fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-dark)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '8px',
                            background: meta.badgeStyle.bg,
                            color: meta.badgeStyle.color,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}>
                            <TypeIcon size={14} />
                          </span>
                          <span style={{ lineHeight: 1.35 }}>{meta.title}</span>
                        </div>
                      </td>
                      <td style={{ padding: '14px 18px', fontSize: '0.81rem', color: 'var(--text-muted)', maxWidth: '240px' }}>
                        <span style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {meta.provider}
                        </span>
                      </td>
                      <td style={{ padding: '14px 18px', whiteSpace: 'nowrap' }}>
                        <span style={{
                          display: 'inline-block',
                          padding: '3px 9px',
                          borderRadius: '7px',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          background: meta.badgeStyle.bg,
                          color: meta.badgeStyle.color,
                          border: `1px solid ${meta.badgeStyle.border}`,
                        }}>
                          {meta.typePill}
                        </span>
                      </td>
                      <td style={{ padding: '14px 18px', fontSize: '0.81rem', color: 'var(--text-dark)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {meta.launched}
                      </td>
                      <td style={{ padding: '14px 18px', fontSize: '0.79rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {meta.licensePill}
                      </td>
                      <td style={{ padding: '14px 18px', whiteSpace: 'nowrap' }}>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '3px 9px',
                          borderRadius: '7px',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          background: 'var(--halal-bg)',
                          color: 'var(--halal)',
                          border: '1px solid var(--halal-border)',
                        }}>
                          <Shield size={11} /> Halal
                        </span>
                      </td>
                      <td style={{ padding: '14px 14px', textAlign: 'right', color: 'var(--text-muted)', width: '28px' }}>
                        <ChevronRight size={15} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Right-Side Slide-Over Detail Drawer */}
      <DirectoryRightDrawer
        entry={selectedEntry}
        onClose={() => setSelectedEntry(null)}
      />
    </div>
  );
}

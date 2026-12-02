import React, { useState, useEffect, useMemo } from 'react';
import {
  Mail, Send, Users, CheckCircle2, AlertCircle, Clock, Sparkles, Layers, FlaskConical
} from 'lucide-react';
import {
  fetchAdminCampaignAudiences,
  sendAdminCampaign,
  sendAdminCampaignTest,
  fetchAdminThematicBaskets,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { toastSuccess, toastError } from '../utils/toast';
import { customConfirm } from '../utils/confirm';

const GROUP_META = {
  all: { badge: 'All Investors', color: 'var(--primary)' },
  all_accounts: { badge: 'All Accounts', color: '#0ea5e9' },
  miftah: { badge: 'Miftah (Free)', color: '#64748b' },
  rawdha: { badge: 'Rawdha (Pro)', color: '#059669' },
  noor: { badge: 'Noor (Max)', color: '#d97706' },
  rawdha_noor: { badge: 'Paid Plans', color: '#10b981' },
  institution: { badge: 'Institutional', color: '#6366f1' },
  verified: { badge: 'Verified', color: '#16a34a' },
  unverified: { badge: 'Unverified', color: '#f59e0b' },
  admins: { badge: 'Team', color: '#8b5cf6' },
  custom: { badge: 'Custom List', color: '#ec4899' },
};

export default function AdminMessaging() {
  const { user } = useAuth();
  const [audiences, setAudiences] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [thematicBaskets, setThematicBaskets] = useState([]);
  const [loading, setLoading] = useState(true);

  // Composer state
  const [recipientGroup, setRecipientGroup] = useState('all');
  const [customEmails, setCustomEmails] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Open Irshad');
  const [ctaUrl, setCtaUrl] = useState('/portfolio');
  const [basketId, setBasketId] = useState('');
  const [alsoNotifyInApp, setAlsoNotifyInApp] = useState(true);

  const [testEmail, setTestEmail] = useState(user?.email || '');
  const [sendingTest, setSendingTest] = useState(false);
  const [sending, setSending] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [campRes, basketRes] = await Promise.allSettled([
        fetchAdminCampaignAudiences(),
        fetchAdminThematicBaskets(),
      ]);

      if (campRes.status === 'fulfilled') {
        const d = campRes.value?.data || {};
        setAudiences(d.audiences || []);
        setCampaigns(d.campaigns || []);
      }
      if (basketRes.status === 'fulfilled') {
        const list = Array.isArray(basketRes.value?.data) ? basketRes.value.data : [];
        setThematicBaskets(list);
      }
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to load messaging data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (user?.email && !testEmail) {
      setTestEmail(user.email);
    }
  }, [user?.email, testEmail]);

  const selectedAudience = useMemo(
    () => audiences.find(a => a.key === recipientGroup),
    [audiences, recipientGroup]
  );

  const parsedCustomEmails = useMemo(() => {
    return customEmails
      .split(/[\s,;]+/)
      .map(s => s.trim())
      .filter(Boolean);
  }, [customEmails]);

  const handleSendTest = async () => {
    if (!testEmail.trim()) {
      toastError('Please enter a test recipient email address.');
      return;
    }
    if (!subject.trim() || !body.trim()) {
      toastError('Please write a subject and message body before sending a test.');
      return;
    }
    try {
      setSendingTest(true);
      await sendAdminCampaignTest({
        test_email: testEmail.trim(),
        subject: subject.trim(),
        body: body.trim(),
        cta_label: ctaLabel.trim() || null,
        cta_url: ctaUrl.trim() || null,
        basket_id: basketId ? Number(basketId) : null,
      });
      toastSuccess(`Preview email sent to ${testEmail.trim()}`);
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to send test email.');
    } finally {
      setSendingTest(false);
    }
  };

  const handleSendCampaign = async (e) => {
    e.preventDefault();
    if (!subject.trim()) {
      toastError('Email subject is required.');
      return;
    }
    if (!body.trim()) {
      toastError('Email message body is required.');
      return;
    }
    if (recipientGroup === 'custom' && parsedCustomEmails.length === 0) {
      toastError('Please enter at least one email address.');
      return;
    }

    const audienceLabel = selectedAudience?.label || recipientGroup;
    const targetCountLabel = recipientGroup === 'custom'
      ? `${parsedCustomEmails.length} email address(es)`
      : `${selectedAudience?.count ?? 0} user(s) in "${audienceLabel}"`;

    const confirmed = await customConfirm(
      `Send "${subject.trim()}" to ${targetCountLabel} now?`
    );
    if (!confirmed) return;

    try {
      setSending(true);
      const res = await sendAdminCampaign({
        recipient_group: recipientGroup,
        custom_emails: recipientGroup === 'custom' ? parsedCustomEmails : undefined,
        subject: subject.trim(),
        body: body.trim(),
        cta_label: ctaLabel.trim() || null,
        cta_url: ctaUrl.trim() || null,
        basket_id: basketId ? Number(basketId) : null,
        also_notify_in_app: alsoNotifyInApp,
      });

      const camp = res?.data;
      toastSuccess(
        res?.message ||
        `Sent to ${camp?.sent_count ?? 0} user(s).`
      );
      setSubject('');
      setBody('');
      setBasketId('');
      await loadData();
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to dispatch campaign.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ maxWidth: '1320px', margin: '0 auto', padding: '24px 20px 64px' }}>
      {/* Header */}
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: '999px', background: 'var(--primary-50)', color: 'var(--primary)', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '8px' }}>
            <Mail size={12} /> Admin Broadcasts
          </div>
          <h1 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 900, color: 'var(--text-dark)', letterSpacing: '-0.4px' }}>
            Email Users &amp; Plan Groups
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Send targeted email announcements to Miftah, Rawdha, Noor, Institutional, or all registered users.
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.45fr) minmax(0, 1fr)', gap: '24px', alignItems: 'start' }} className="admin-messaging-grid">
        <style>{`
          @media (max-width: 980px) {
            .admin-messaging-grid {
              grid-template-columns: 1fr !important;
            }
          }
        `}</style>

        {/* Left: Composer */}
        <form onSubmit={handleSendCampaign} style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '20px', padding: '24px', boxShadow: 'var(--shadow-sm)', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Audience Selection */}
          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '10px' }}>
              <Users size={14} color="var(--primary)" /> Recipient Group
            </label>
            {loading && audiences.length === 0 ? (
              <div style={{ padding: '16px', color: 'var(--text-muted)', fontSize: '0.84rem' }}>Loading audience counts...</div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: '8px' }}>
                {audiences.map(aud => {
                  const active = recipientGroup === aud.key;
                  const meta = GROUP_META[aud.key] || { color: 'var(--primary)' };
                  return (
                    <button
                      type="button"
                      key={aud.key}
                      onClick={() => setRecipientGroup(aud.key)}
                      style={{
                        textAlign: 'left',
                        padding: '10px 12px',
                        borderRadius: '12px',
                        border: active ? `1.5px solid ${meta.color}` : '1px solid var(--border)',
                        background: active ? 'var(--primary-50)' : 'var(--bg-section)',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '3px',
                        transition: 'all 0.15s',
                      }}
                    >
                      <span style={{ fontSize: '0.78rem', fontWeight: 800, color: active ? meta.color : 'var(--text-dark)' }}>
                        {aud.label}
                      </span>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                        {aud.count === null ? `${parsedCustomEmails.length} entered` : `${aud.count} recipient${aud.count === 1 ? '' : 's'}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {recipientGroup === 'custom' && (
            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, color: 'var(--text-dark)', marginBottom: '6px' }}>
                Email Addresses (comma or newline separated)
              </label>
              <textarea
                rows={3}
                value={customEmails}
                onChange={e => setCustomEmails(e.target.value)}
                placeholder="investor1@gmail.com, investor2@yahoo.com"
                style={{ width: '100%', padding: '11px 14px', borderRadius: '12px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontSize: '0.85rem', outline: 'none', boxSizing: 'border-box', resize: 'vertical' }}
              />
            </div>
          )}

          {/* Subject */}
          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, color: 'var(--text-dark)', marginBottom: '6px' }}>
              Email Subject *
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={e => setSubject(e.target.value)}
              placeholder="e.g., Important NGX Screening Update or New Rawdha Features"
              style={{ width: '100%', padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontSize: '0.88rem', fontWeight: 600, outline: 'none', boxSizing: 'border-box' }}
            />
          </div>

          {/* Body */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--text-dark)' }}>
                Message Body *
              </label>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                Auto-greets recipient with &ldquo;As-salamu alaykum, FirstName!&rdquo;
              </span>
            </div>
            <textarea
              required
              rows={7}
              value={body}
              onChange={e => setBody(e.target.value)}
              placeholder="Write your announcement message here. Separate paragraphs with blank lines."
              style={{ width: '100%', padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontSize: '0.86rem', lineHeight: 1.6, outline: 'none', boxSizing: 'border-box', resize: 'vertical' }}
            />
          </div>

          {/* Optional Basket Highlight + CTA */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', padding: '14px', borderRadius: '14px', background: 'var(--bg-section)', border: '1px solid var(--border)' }}>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                <Layers size={12} /> Attach Thematic Basket (Optional)
              </label>
              <select
                value={basketId}
                onChange={e => {
                  const val = e.target.value;
                  setBasketId(val);
                  if (val && ctaUrl === '/portfolio') {
                    setCtaUrl('/portfolio#baskets');
                    setCtaLabel('Explore Thematic Baskets');
                  }
                }}
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-dark)', fontSize: '0.82rem', fontWeight: 600, outline: 'none' }}
              >
                <option value="">None</option>
                {thematicBaskets.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({(b.symbols || []).length} stocks)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                Button Label
              </label>
              <input
                type="text"
                value={ctaLabel}
                onChange={e => setCtaLabel(e.target.value)}
                placeholder="Open Irshad"
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-dark)', fontSize: '0.82rem', outline: 'none', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                Button Link
              </label>
              <input
                type="text"
                value={ctaUrl}
                onChange={e => setCtaUrl(e.target.value)}
                placeholder="/portfolio"
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-dark)', fontSize: '0.82rem', outline: 'none', boxSizing: 'border-box' }}
              />
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-dark)' }}>
            <input
              type="checkbox"
              checked={alsoNotifyInApp}
              onChange={e => setAlsoNotifyInApp(e.target.checked)}
              style={{ width: '16px', height: '16px', accentColor: 'var(--primary)' }}
            />
            <span>Also deliver as an in-app notification to matched user accounts</span>
          </label>

          {/* Test Preview + Send Row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 260px' }}>
              <input
                type="email"
                value={testEmail}
                onChange={e => setTestEmail(e.target.value)}
                placeholder="Test email address..."
                style={{ flex: 1, padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontSize: '0.82rem', outline: 'none' }}
              />
              <button
                type="button"
                onClick={handleSendTest}
                disabled={sendingTest || sending}
                style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-dark)', fontWeight: 700, fontSize: '0.8rem', cursor: sendingTest ? 'not-allowed' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' }}
              >
                <FlaskConical size={14} /> {sendingTest ? 'Sending...' : 'Send Test'}
              </button>
            </div>

            <button
              type="submit"
              disabled={sending}
              style={{
                padding: '12px 24px',
                borderRadius: '12px',
                border: 'none',
                background: 'var(--primary)',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '0.88rem',
                cursor: sending ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                opacity: sending ? 0.7 : 1,
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <Send size={15} /> {sending ? 'Dispatching Emails...' : 'Send Email Campaign'}
            </button>
          </div>
        </form>

        {/* Right: Campaign History */}
        <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '20px', padding: '22px', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 900, color: 'var(--text-dark)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Clock size={16} color="var(--primary)" /> Sent History
            </h2>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              {campaigns.length} campaign{campaigns.length === 1 ? '' : 's'}
            </span>
          </div>

          {campaigns.length === 0 ? (
            <div style={{ padding: '36px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
              <Sparkles size={26} style={{ opacity: 0.4, marginBottom: '8px' }} />
              <div>No broadcast campaigns sent yet.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '650px', overflowY: 'auto' }}>
              {campaigns.map(c => {
                const meta = GROUP_META[c.recipient_group] || { badge: c.recipient_group, color: 'var(--primary)' };
                return (
                  <div key={c.id} style={{ padding: '14px', borderRadius: '14px', background: 'var(--bg-section)', border: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '6px' }}>
                      <div style={{ fontWeight: 800, fontSize: '0.86rem', color: 'var(--text-dark)', lineHeight: 1.35 }}>
                        {c.subject}
                      </div>
                      <span style={{ fontSize: '0.66rem', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: 'var(--bg)', border: '1px solid var(--border)', color: meta.color, whiteSpace: 'nowrap' }}>
                        {meta.badge}
                      </span>
                    </div>

                    {c.basket && (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.7rem', fontWeight: 700, color: 'var(--primary)', marginBottom: '6px' }}>
                        <Layers size={11} /> Basket: {c.basket.name}
                      </div>
                    )}

                    <p style={{ margin: '0 0 10px', fontSize: '0.77rem', color: 'var(--text-muted)', lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {c.body}
                    </p>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ color: '#16a34a', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <CheckCircle2 size={11} /> {c.sent_count} sent
                        </span>
                        {c.skipped_count > 0 && <span>· {c.skipped_count} skipped</span>}
                        {c.failed_count > 0 && (
                          <span style={{ color: 'var(--non-compliant)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <AlertCircle size={11} /> {c.failed_count} failed
                          </span>
                        )}
                      </div>
                      <span>{new Date(c.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

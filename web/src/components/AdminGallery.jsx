import React, { useEffect, useRef, useState } from 'react';
import {
  Image as ImageIcon,
  UploadCloud,
  Trash2,
  Eye,
  EyeOff,
  Edit3,
  Check,
  X,
  Plus,
  Sparkles,
  ArrowUpDown,
} from 'lucide-react';
import {
  fetchAdminGalleryImages,
  uploadAdminGalleryImage,
  updateAdminGalleryImage,
  deleteAdminGalleryImage,
} from '../services/api';
import { toastSuccess, toastError } from '../utils/toast';
import { customConfirm } from '../utils/confirm';

export default function AdminGallery() {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [badge, setBadge] = useState('Highlights');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);

  const [editingItem, setEditingItem] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editBadge, setEditBadge] = useState('');
  const [editSortOrder, setEditSortOrder] = useState('0');
  const [savingEdit, setSavingEdit] = useState(false);

  const fileInputRef = useRef(null);

  const loadGallery = async () => {
    try {
      setLoading(true);
      const res = await fetchAdminGalleryImages();
      setImages(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to load gallery images');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGallery();
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleSelectFile = (selectedFile) => {
    if (!selectedFile) return;
    if (!selectedFile.type.startsWith('image/')) {
      toastError('Please select a valid image file (JPG, PNG, WebP, GIF)');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(selectedFile);
    setPreviewUrl(URL.createObjectURL(selectedFile));
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) handleSelectFile(dropped);
  };

  const resetForm = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl('');
    setTitle('');
    setCaption('');
    setBadge('Highlights');
    setSortOrder('0');
    setIsActive(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      toastError('Please choose a picture to upload');
      return;
    }
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('image', file);
      if (title.trim()) formData.append('title', title.trim());
      if (caption.trim()) formData.append('caption', caption.trim());
      if (badge.trim()) formData.append('badge', badge.trim());
      formData.append('sort_order', String(parseInt(sortOrder, 10) || 0));
      formData.append('is_active', isActive ? '1' : '0');

      await uploadAdminGalleryImage(formData);
      toastSuccess('Picture uploaded to Landing Gallery');
      resetForm();
      await loadGallery();
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to upload picture');
    } finally {
      setUploading(false);
    }
  };

  const handleToggleActive = async (item) => {
    try {
      await updateAdminGalleryImage(item.id, { is_active: !item.is_active });
      setImages((prev) =>
        prev.map((img) => (img.id === item.id ? { ...img, is_active: !item.is_active } : img))
      );
      toastSuccess(item.is_active ? 'Hidden from landing page' : 'Visible on landing page');
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to update visibility');
    }
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setEditTitle(item.title || '');
    setEditCaption(item.caption || '');
    setEditBadge(item.badge || '');
    setEditSortOrder(String(item.sort_order ?? 0));
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      setSavingEdit(true);
      const res = await updateAdminGalleryImage(editingItem.id, {
        title: editTitle.trim() || null,
        caption: editCaption.trim() || null,
        badge: editBadge.trim() || null,
        sort_order: parseInt(editSortOrder, 10) || 0,
      });
      const updated = res?.data;
      setImages((prev) =>
        prev
          .map((img) => (img.id === editingItem.id ? updated || { ...img, title: editTitle, caption: editCaption, badge: editBadge, sort_order: parseInt(editSortOrder, 10) || 0 } : img))
          .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || b.id - a.id)
      );
      setEditingItem(null);
      toastSuccess('Gallery slide updated');
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to update slide');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (item) => {
    const ok = await customConfirm(`Remove "${item.title || 'this picture'}" from the landing gallery?`);
    if (!ok) return;
    try {
      await deleteAdminGalleryImage(item.id);
      setImages((prev) => prev.filter((img) => img.id !== item.id));
      toastSuccess('Picture removed from gallery');
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to delete picture');
    }
  };

  return (
    <div style={{ padding: '24px 28px 60px', maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginBottom: 28 }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--primary)', marginBottom: 6 }}>
            <Sparkles size={14} /> Landing Page Showcase
          </div>
          <h1 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 900, color: 'var(--text-dark)', letterSpacing: '-0.02em' }}>
            Landing Gallery Slideshow
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Upload photos here to showcase them in the animated slideshow on the public landing page.
          </p>
        </div>
        <div style={{ padding: '8px 14px', borderRadius: 12, background: 'var(--bg-section)', border: '1px solid var(--border)', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-dark)' }}>
          {images.filter((i) => i.is_active).length} Active · {images.length} Total
        </div>
      </div>

      {/* Upload Card */}
      <form
        onSubmit={handleUpload}
        style={{
          background: 'var(--bg-section)',
          border: '1px solid var(--border)',
          borderRadius: 20,
          padding: 24,
          marginBottom: 32,
          boxShadow: '0 8px 28px rgba(0,0,0,0.04)',
        }}
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 1fr) 1.4fr', gap: 24, alignItems: 'start' }}>
          {/* Dropzone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            style={{
              border: `2px dashed ${dragActive ? 'var(--primary)' : 'var(--border)'}`,
              borderRadius: 16,
              background: dragActive ? 'var(--primary-50)' : 'var(--bg)',
              minHeight: 220,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              overflow: 'hidden',
              position: 'relative',
              transition: 'all 0.2s ease',
              padding: previewUrl ? 0 : 20,
              textAlign: 'center',
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleSelectFile(e.target.files?.[0])}
              style={{ display: 'none' }}
            />
            {previewUrl ? (
              <>
                <img
                  src={previewUrl}
                  alt="Preview"
                  style={{ width: '100%', height: 220, objectFit: 'cover', display: 'block' }}
                />
                <div
                  style={{
                    position: 'absolute',
                    bottom: 10,
                    right: 10,
                    padding: '6px 12px',
                    borderRadius: 999,
                    background: 'rgba(15, 28, 24, 0.78)',
                    color: '#fff',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                  }}
                >
                  Click to change
                </div>
              </>
            ) : (
              <>
                <div style={{ width: 52, height: 52, borderRadius: 14, background: 'var(--primary-50)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                  <UploadCloud size={24} />
                </div>
                <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-dark)', marginBottom: 4 }}>
                  Drop a picture here or click to browse
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  JPG, PNG, WebP, or GIF up to 10 MB
                </div>
              </>
            )}
          </div>

          {/* Metadata fields */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 180px', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
                  Slide Title (Optional)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Irshad Lagos Investor Summit"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-dark)', fontSize: '0.86rem' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
                  Badge / Tag
                </label>
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  placeholder="Highlights"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-dark)', fontSize: '0.86rem' }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
                Caption (Optional)
              </label>
              <textarea
                rows={2}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Short story or context shown inside the slideshow..."
                style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-dark)', fontSize: '0.86rem', resize: 'vertical' }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, paddingTop: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-dark)' }}>
                  <ArrowUpDown size={14} color="var(--text-muted)" />
                  Order:
                  <input
                    type="number"
                    min="0"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    style={{ width: 68, padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-dark)', fontSize: '0.82rem' }}
                  />
                </label>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-dark)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                  />
                  Show on landing page
                </label>
              </div>

              <button
                type="submit"
                disabled={uploading || !file}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 20px',
                  borderRadius: 12,
                  border: 'none',
                  background: 'var(--primary)',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: '0.85rem',
                  cursor: uploading || !file ? 'not-allowed' : 'pointer',
                  opacity: uploading || !file ? 0.6 : 1,
                }}
              >
                <Plus size={16} />
                {uploading ? 'Uploading...' : 'Add to Gallery'}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Gallery Grid */}
      {loading ? (
        <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)', fontWeight: 600 }}>
          Loading gallery slides...
        </div>
      ) : images.length === 0 ? (
        <div style={{ padding: 56, textAlign: 'center', background: 'var(--bg-section)', borderRadius: 20, border: '1px solid var(--border)' }}>
          <ImageIcon size={36} color="var(--text-muted)" style={{ marginBottom: 12 }} />
          <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-dark)', marginBottom: 4 }}>
            No gallery pictures yet
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Upload your first picture above — it will automatically appear in the landing page slideshow.
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20 }}>
          {images.map((item) => (
            <div
              key={item.id}
              style={{
                background: 'var(--bg-section)',
                border: '1px solid var(--border)',
                borderRadius: 18,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                opacity: item.is_active ? 1 : 0.65,
              }}
            >
              <div style={{ position: 'relative', height: 185, background: '#0f172a' }}>
                <img
                  src={item.image_url}
                  alt={item.title || 'Gallery slide'}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
                {item.badge && (
                  <span style={{ position: 'absolute', top: 10, left: 10, padding: '4px 10px', borderRadius: 999, background: 'rgba(15,28,24,0.75)', color: '#fff', fontSize: '0.68rem', fontWeight: 800, backdropFilter: 'blur(8px)' }}>
                    {item.badge}
                  </span>
                )}
                <span style={{ position: 'absolute', top: 10, right: 10, padding: '4px 9px', borderRadius: 999, background: item.is_active ? 'var(--primary)' : 'rgba(100,116,139,0.85)', color: '#fff', fontSize: '0.66rem', fontWeight: 800 }}>
                  {item.is_active ? 'Visible' : 'Hidden'} · #{item.sort_order ?? 0}
                </span>
              </div>

              <div style={{ padding: 16, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div style={{ fontSize: '0.94rem', fontWeight: 800, color: 'var(--text-dark)', marginBottom: 4 }}>
                    {item.title || 'Untitled Slide'}
                  </div>
                  {item.caption && (
                    <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                      {item.caption}
                    </p>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(item)}
                    style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, padding: '7px 10px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-dark)', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    {item.is_active ? <EyeOff size={13} /> : <Eye size={13} />}
                    {item.is_active ? 'Hide' : 'Show'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, padding: '7px 10px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-dark)', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    <Edit3 size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '7px 10px', borderRadius: 10, border: '1px solid rgba(239,68,68,0.28)', background: 'rgba(239,68,68,0.08)', color: '#ef4444', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
                    title="Delete"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Modal */}
      {editingItem && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 10000, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
          onClick={() => setEditingItem(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveEdit}
            style={{ width: '100%', maxWidth: 460, background: 'var(--bg)', borderRadius: 20, border: '1px solid var(--border)', padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 900, color: 'var(--text-dark)' }}>Edit Slide</h3>
              <button type="button" onClick={() => setEditingItem(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 5 }}>Title</label>
              <input type="text" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 100px', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 5 }}>Badge</label>
                <input type="text" value={editBadge} onChange={(e) => setEditBadge(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 5 }}>Order</label>
                <input type="number" min="0" value={editSortOrder} onChange={(e) => setEditSortOrder(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)' }} />
              </div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 5 }}>Caption</label>
              <textarea rows={3} value={editCaption} onChange={(e) => setEditCaption(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
              <button type="button" onClick={() => setEditingItem(null)} style={{ padding: '9px 16px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-section)', color: 'var(--text-dark)', fontWeight: 700, cursor: 'pointer' }}>
                Cancel
              </button>
              <button type="submit" disabled={savingEdit} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 18px', borderRadius: 10, border: 'none', background: 'var(--primary)', color: '#fff', fontWeight: 800, cursor: 'pointer' }}>
                <Check size={15} /> {savingEdit ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

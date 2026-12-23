import React, { useState, useEffect, useRef } from 'react';
import { Upload, Image as ImageIcon, ExternalLink, MapPin, Pencil, Trash2, CheckCircle2, PauseCircle } from 'lucide-react';
import { AdDeviceVisibility, HouseAdRecord } from '../../types';
import { TOOLS } from '../../data/tools';
import { AD_SLOTS, ALLOWED_AD_DOMAINS, validateAdTargetUrl } from '../../utils/adConfig';
import { useAds } from '../../context/AdContext';

export const AddAdTab: React.FC = () => {
  const { refreshActiveAds } = useAds();
  const [ads, setAds] = useState<HouseAdRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Form states
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [altText, setAltText] = useState('');
  const [targetUrl, setTargetUrl] = useState('/?tool=invoco');
  const [scopeType, setScopeType] = useState<'landing' | 'all_pages' | 'tool'>('landing');
  const [specificToolSlug, setSpecificToolSlug] = useState(TOOLS[0].slug);
  const [deviceVisibility, setDeviceVisibility] = useState<AdDeviceVisibility>('all');

  // Image upload states (Desktop / Default + Optional Mobile-Optimized Image)
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string>('');
  const [pendingFile, setPendingFile] = useState<{ mimeType: string; dataBase64: string; sizeBytes: number } | null>(null);
  const [imgDims, setImgDims] = useState<{ w: number; h: number } | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const [mobilePreviewUrl, setMobilePreviewUrl] = useState<string>('');
  const [uploadedMobileImageUrl, setUploadedMobileImageUrl] = useState<string>('');
  const [pendingMobileFile, setPendingMobileFile] = useState<{ mimeType: string; dataBase64: string; sizeBytes: number } | null>(null);
  const mobileFileInputRef = useRef<HTMLInputElement>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const getToken = () => sessionStorage.getItem('across_admin_token') || '';

  const loadAdminAds = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/ads', {
        cache: 'no-store',
        headers: { 'x-admin-passcode': getToken() },
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setAds(data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminAds();
  }, []);

  const MAX_SELECT_BYTES = 10 * 1024 * 1024;
  const TARGET_UPLOAD_BYTES = 3.6 * 1024 * 1024;

  const prepareAdImage = (file: File): Promise<{ mimeType: string; dataBase64: string; sizeBytes: number; w: number; h: number }> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.onload = () => {
        const rawUrl = String(reader.result || '');
        const img = new window.Image();
        img.onerror = () => reject(new Error('Invalid image file.'));
        img.onload = () => {
          if (file.size <= TARGET_UPLOAD_BYTES) {
            resolve({ mimeType: file.type, dataBase64: rawUrl, sizeBytes: file.size, w: img.naturalWidth, h: img.naturalHeight });
            return;
          }
          // Auto-optimize large images (3.6 MB - 10 MB) so they upload cleanly to Netlify & load fast
          const maxDim = 1920;
          const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
          const targetW = Math.round(img.naturalWidth * scale);
          const targetH = Math.round(img.naturalHeight * scale);
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ mimeType: file.type, dataBase64: rawUrl, sizeBytes: file.size, w: img.naturalWidth, h: img.naturalHeight });
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const outMime = 'image/webp';
          let dataUrl = canvas.toDataURL(outMime, 0.86);
          let approxBytes = Math.round((dataUrl.length * 3) / 4);
          if (approxBytes > TARGET_UPLOAD_BYTES) {
            dataUrl = canvas.toDataURL(outMime, 0.72);
            approxBytes = Math.round((dataUrl.length * 3) / 4);
          }
          resolve({ mimeType: outMime, dataBase64: dataUrl, sizeBytes: approxBytes, w: targetW, h: targetH });
        };
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFileSelected = async (file: File) => {
    setErrorMsg('');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMsg('Only PNG, JPG, and WebP images are allowed.');
      return;
    }
    if (file.size > MAX_SELECT_BYTES) {
      setErrorMsg('Image exceeds the 10 MB maximum file size.');
      return;
    }
    try {
      const prepared = await prepareAdImage(file);
      setPreviewUrl(prepared.dataBase64);
      setImgDims({ w: prepared.w, h: prepared.h });
      setPendingFile({
        mimeType: prepared.mimeType,
        dataBase64: prepared.dataBase64,
        sizeBytes: prepared.sizeBytes,
      });
    } catch {
      setErrorMsg('Could not process image file.');
    }
  };

  const handleMobileFileSelected = async (file: File) => {
    setErrorMsg('');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMsg('Only PNG, JPG, and WebP images are allowed.');
      return;
    }
    if (file.size > MAX_SELECT_BYTES) {
      setErrorMsg('Mobile ad image exceeds the 10 MB maximum file size.');
      return;
    }
    try {
      const prepared = await prepareAdImage(file);
      setMobilePreviewUrl(prepared.dataBase64);
      setPendingMobileFile({
        mimeType: prepared.mimeType,
        dataBase64: prepared.dataBase64,
        sizeBytes: prepared.sizeBytes,
      });
    } catch {
      setErrorMsg('Could not process mobile image file.');
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setAltText('');
    setTargetUrl('/?tool=invoco');
    setScopeType('landing');
    setDeviceVisibility('all');
    setPreviewUrl('');
    setUploadedImageUrl('');
    setPendingFile(null);
    setMobilePreviewUrl('');
    setUploadedMobileImageUrl('');
    setPendingMobileFile(null);
    setImgDims(null);
    setErrorMsg('');
  };

  const navigateToPlacement = (ad: HouseAdRecord) => {
    const scope = ad.target_scope;
    const isTool = scope !== 'landing' && scope !== 'all_pages' && TOOLS.some((t) => t.slug === scope);
    const url = isTool
      ? `/?tool=${encodeURIComponent(scope)}&ad_placement=true&ad_id=${encodeURIComponent(ad.id)}`
      : `/?ad_placement=true&ad_id=${encodeURIComponent(ad.id)}`;
    window.location.href = url;
  };

  const handleSubmit = async (openPlacementAfter: boolean) => {
    setErrorMsg('');
    setStatusMsg('');

    if (!title.trim()) {
      setErrorMsg('Internal Ad Name is required.');
      return;
    }
    const urlCheck = validateAdTargetUrl(targetUrl);
    if (!urlCheck.valid || !urlCheck.normalized) {
      setErrorMsg(urlCheck.error || 'Invalid Destination URL.');
      return;
    }
    if (!pendingFile && !uploadedImageUrl) {
      setErrorMsg('Please upload an ad image (PNG, JPG, or WebP).');
      return;
    }

    const resolvedScope = scopeType === 'tool' ? specificToolSlug : scopeType;
    setSubmitting(true);

    try {
      let finalImageUrl = uploadedImageUrl;
      let finalMobileImageUrl = uploadedMobileImageUrl;

      if (pendingFile) {
        const upRes = await fetch('/api/admin/ads/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-passcode': getToken(),
          },
          body: JSON.stringify({
            mimeType: pendingFile.mimeType,
            dataBase64: pendingFile.dataBase64,
          }),
        });
        const upData = await upRes.json();
        if (!upRes.ok || !upData.image_url) {
          setErrorMsg(upData.error || 'Failed to upload image.');
          setSubmitting(false);
          return;
        }
        finalImageUrl = upData.image_url;
      }

      if (pendingMobileFile) {
        const upMobRes = await fetch('/api/admin/ads/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-passcode': getToken(),
          },
          body: JSON.stringify({
            mimeType: pendingMobileFile.mimeType,
            dataBase64: pendingMobileFile.dataBase64,
          }),
        });
        const upMobData = await upMobRes.json();
        if (!upMobRes.ok || !upMobData.image_url) {
          setErrorMsg(upMobData.error || 'Failed to upload mobile image.');
          setSubmitting(false);
          return;
        }
        finalMobileImageUrl = upMobData.image_url;
      }

      if (editingId) {
        const patchRes = await fetch(`/api/admin/ads/${encodeURIComponent(editingId)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-passcode': getToken(),
          },
          body: JSON.stringify({
            title: title.trim(),
            image_url: finalImageUrl,
            mobile_image_url: finalMobileImageUrl,
            alt_text: (altText || title).trim(),
            target_url: urlCheck.normalized,
            target_scope: resolvedScope,
            device_visibility: deviceVisibility,
          }),
        });
        const patchData = await patchRes.json();
        if (!patchRes.ok || !patchData.success) {
          setErrorMsg(patchData.error || 'Failed to update ad.');
          setSubmitting(false);
          return;
        }
        await loadAdminAds();
        await refreshActiveAds();
        if (openPlacementAfter) {
          navigateToPlacement(patchData.ad);
          return;
        }
        resetForm();
        setStatusMsg('Ad updated successfully.');
      } else {
        const createRes = await fetch('/api/admin/ads', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-passcode': getToken(),
          },
          body: JSON.stringify({
            title: title.trim(),
            image_url: finalImageUrl,
            mobile_image_url: finalMobileImageUrl,
            alt_text: (altText || title).trim(),
            target_url: urlCheck.normalized,
            target_scope: resolvedScope,
            device_visibility: deviceVisibility,
            slot_id: '',
            width_preset: 'standard',
            alignment: 'center',
            is_active: false,
          }),
        });
        const createData = await createRes.json();
        if (!createRes.ok || !createData.success) {
          setErrorMsg(createData.error || 'Failed to create draft ad.');
          setSubmitting(false);
          return;
        }
        await loadAdminAds();
        if (openPlacementAfter) {
          navigateToPlacement(createData.ad);
          return;
        }
        resetForm();
        setStatusMsg('Draft ad saved.');
      }
    } catch {
      setErrorMsg('Network error while saving ad.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (ad: HouseAdRecord) => {
    setErrorMsg('');
    if (!ad.is_active && !ad.slot_id) {
      navigateToPlacement(ad);
      return;
    }
    const res = await fetch(`/api/admin/ads/${encodeURIComponent(ad.id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-passcode': getToken(),
      },
      body: JSON.stringify({ is_active: !ad.is_active }),
    });
    if (res.ok) {
      await loadAdminAds();
      await refreshActiveAds();
    }
  };

  const handleEdit = (ad: HouseAdRecord) => {
    setEditingId(ad.id);
    setTitle(ad.title);
    setAltText(ad.alt_text);
    setTargetUrl(ad.target_url);
    if (ad.target_scope === 'landing' || ad.target_scope === 'all_pages') {
      setScopeType(ad.target_scope);
    } else {
      setScopeType('tool');
      setSpecificToolSlug(ad.target_scope);
    }
    setPreviewUrl(ad.image_url);
    setUploadedImageUrl(ad.image_url);
    setPendingFile(null);
    setMobilePreviewUrl(ad.mobile_image_url || '');
    setUploadedMobileImageUrl(ad.mobile_image_url || '');
    setPendingMobileFile(null);
    setDeviceVisibility(ad.device_visibility || 'all');
    setImgDims(null);
    setErrorMsg('');
    setStatusMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (ad: HouseAdRecord) => {
    if (!window.confirm(`Delete "${ad.title}" and remove its uploaded image file permanently?`)) return;
    const res = await fetch(`/api/admin/ads/${encodeURIComponent(ad.id)}`, {
      method: 'DELETE',
      headers: { 'x-admin-passcode': getToken() },
    });
    if (res.ok) {
      if (editingId === ad.id) resetForm();
      await loadAdminAds();
      await refreshActiveAds();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* A. CREATE & UPLOAD PANEL */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: 'var(--radius-card)',
          padding: '28px',
          boxShadow: 'var(--shadow-subtle)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h3 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--ink)' }}>
              {editingId ? 'Edit First-Party House Ad' : 'Add Ad — First-Party Self-Promotion'}
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--slate)', marginTop: '2px' }}>
              Upload an image banner for ACROSS, InvoCo, or ACROSS tools, then place it visually on the live site.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              style={{
                padding: '7px 14px',
                borderRadius: '10px',
                border: '1px solid #CBD5E1',
                background: '#F8FAFC',
                color: 'var(--ink)',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '22px' }}>
          {/* Left: Drag & Drop Image Upload */}
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '8px', color: 'var(--ink)' }}>
              Ad Image (PNG, JPG, WebP • Max 10 MB) <span style={{ color: '#EF4444' }}>*</span>
            </label>

            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const f = e.dataTransfer.files?.[0];
                if (f) handleFileSelected(f);
              }}
              onClick={() => fileInputRef.current?.click()}
              style={{
                border: dragOver ? '2px dashed #2563EB' : '2px dashed #CBD5E1',
                backgroundColor: dragOver ? '#EFF6FF' : '#F8FAFC',
                borderRadius: '16px',
                padding: '22px',
                textAlign: 'center',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileSelected(f);
                }}
              />

              {previewUrl ? (
                <div>
                  <img
                    src={previewUrl}
                    alt="Ad preview"
                    onLoad={(e) => {
                      const el = e.currentTarget;
                      if (!imgDims) setImgDims({ w: el.naturalWidth, h: el.naturalHeight });
                    }}
                    style={{
                      maxWidth: '100%',
                      maxHeight: '190px',
                      borderRadius: '10px',
                      objectFit: 'contain',
                      border: '1px solid #E2E8F0',
                      background: '#FFFFFF',
                      marginBottom: '10px',
                    }}
                  />
                  <div style={{ fontSize: '12px', color: 'var(--slate)', fontWeight: 600 }}>
                    {imgDims ? `${imgDims.w} × ${imgDims.h} px` : 'Image loaded'}
                    {pendingFile ? ` • ${(pendingFile.sizeBytes / 1024).toFixed(1)} KB` : ''}
                    {' • '}
                    <span style={{ color: 'var(--blue-primary)', fontWeight: 700 }}>Click or drop to replace</span>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', color: 'var(--slate)' }}>
                  <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#EFF6FF', color: 'var(--blue-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Upload size={20} />
                  </div>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--ink)' }}>
                    Drag &amp; drop ad image here, or click to browse
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--slate-light)' }}>
                    Supports PNG, JPG, WebP up to 10 MB (auto-optimized for fast loading)
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Metadata Inputs */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '5px', color: 'var(--ink)' }}>
                Internal Ad Name <span style={{ color: '#EF4444' }}>*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., InvoCo 16:9 Launch Banner"
                style={{ width: '100%', padding: '11px 14px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', outline: 'none' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '5px', color: 'var(--ink)' }}>
                Alt Text (Accessible Description)
              </label>
              <input
                type="text"
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder="e.g., Try InvoCo free for client invoicing and scope control"
                style={{ width: '100%', padding: '11px 14px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', outline: 'none' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '5px', color: 'var(--ink)' }}>
                Destination URL (ACROSS-owned only) <span style={{ color: '#EF4444' }}>*</span>
              </label>
              <input
                type="text"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="/?tool=invoco or https://invocco.netlify.app/"
                style={{ width: '100%', padding: '11px 14px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', outline: 'none' }}
              />
              <div style={{ fontSize: '11px', color: 'var(--slate-light)', marginTop: '4px' }}>
                Allowed: internal <code>/...</code> paths or {ALLOWED_AD_DOMAINS.join(', ')}
              </div>
            </div>

            <div>
              <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '5px', color: 'var(--ink)' }}>
                Target Scope &amp; Device Optimization
              </label>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <select
                  value={scopeType}
                  onChange={(e) => setScopeType(e.target.value as 'landing' | 'all_pages' | 'tool')}
                  style={{ flex: 1, minWidth: '150px', padding: '11px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', background: '#FFFFFF', outline: 'none' }}
                >
                  <option value="landing">Main Landing Page</option>
                  <option value="tool">Specific Tool Page</option>
                  <option value="all_pages">All Pages</option>
                </select>

                {scopeType === 'tool' && (
                  <select
                    value={specificToolSlug}
                    onChange={(e) => setSpecificToolSlug(e.target.value)}
                    style={{ flex: 1, minWidth: '150px', padding: '11px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', background: '#FFFFFF', outline: 'none' }}
                  >
                    {TOOLS.map((t) => (
                      <option key={t.slug} value={t.slug}>{t.name}</option>
                    ))}
                  </select>
                )}

                <select
                  value={deviceVisibility}
                  onChange={(e) => setDeviceVisibility(e.target.value as AdDeviceVisibility)}
                  style={{ flex: 1, minWidth: '150px', padding: '11px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', background: '#FFFFFF', outline: 'none' }}
                >
                  <option value="all">All Devices (Desktop + Mobile)</option>
                  <option value="desktop">Desktop Only</option>
                  <option value="mobile">Mobile Only</option>
                </select>
              </div>
            </div>

            <div>
              <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '5px', color: 'var(--ink)' }}>
                Mobile-Optimized Image <span style={{ fontWeight: 500, color: 'var(--slate-light)' }}>(Optional — overrides main image on phones)</span>
              </label>
              <input
                ref={mobileFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleMobileFileSelected(f);
                }}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => mobileFileInputRef.current?.click()}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '10px',
                    border: '1px solid #CBD5E1',
                    background: '#F8FAFC',
                    color: 'var(--ink)',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {mobilePreviewUrl ? 'Change Mobile Image' : 'Upload Mobile Banner'}
                </button>
                {mobilePreviewUrl && (
                  <>
                    <img
                      src={mobilePreviewUrl}
                      alt="Mobile ad preview"
                      style={{ width: '48px', height: '34px', borderRadius: '6px', objectFit: 'cover', border: '1px solid #CBD5E1' }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setMobilePreviewUrl('');
                        setUploadedMobileImageUrl('');
                        setPendingMobileFile(null);
                      }}
                      style={{ background: 'none', border: 'none', color: '#DC2626', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Remove
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div style={{ marginTop: '16px', padding: '11px 14px', borderRadius: '10px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626', fontSize: '13px', fontWeight: 700 }}>
            {errorMsg}
          </div>
        )}

        {statusMsg && (
          <div style={{ marginTop: '16px', padding: '11px 14px', borderRadius: '10px', background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#047857', fontSize: '13px', fontWeight: 700 }}>
            {statusMsg}
          </div>
        )}

        <div style={{ display: 'flex', gap: '12px', marginTop: '20px', flexWrap: 'wrap' }}>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit(true)}
            className="btn-primary btn-shimmer"
            style={{ padding: '12px 24px', fontSize: '13.5px' }}
          >
            <MapPin size={15} />
            <span>{submitting ? 'Uploading...' : editingId ? 'Update & Place on Site' : 'Add Ad & Place on Site'}</span>
          </button>

          {editingId && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(false)}
              style={{
                padding: '12px 20px',
                borderRadius: '9999px',
                border: '1px solid #CBD5E1',
                background: '#FFFFFF',
                color: 'var(--ink)',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Save Changes Only
            </button>
          )}
        </div>
      </div>

      {/* B. MANAGE EXISTING ADS TABLE / GRID */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: 'var(--radius-card)',
          padding: '28px',
          boxShadow: 'var(--shadow-subtle)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h3 style={{ fontSize: '19px', fontWeight: 800, color: 'var(--ink)' }}>
              Manage House Ads ({ads.length})
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--slate)', marginTop: '2px' }}>
              Toggle live visibility, move ads between page slots, edit metadata, or delete permanently.
            </p>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: '30px', textAlign: 'center', color: 'var(--slate-light)', fontSize: '13.5px' }}>
            Loading ads...
          </div>
        ) : ads.length === 0 ? (
          <div style={{ padding: '36px', textAlign: 'center', background: '#F8FAFC', borderRadius: '14px', border: '1px dashed #CBD5E1', color: 'var(--slate)' }}>
            <ImageIcon size={28} style={{ marginBottom: '8px', opacity: 0.6 }} />
            <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--ink)' }}>No house ads created yet</div>
            <div style={{ fontSize: '12.5px', marginTop: '4px' }}>Upload an image above and click "Add Ad &amp; Place on Site" to get started.</div>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '14px' }}>
            {ads.map((ad) => {
              const slotName = AD_SLOTS.find((s) => s.id === ad.slot_id)?.label || 'Unassigned (Draft)';
              return (
                <div
                  key={ad.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    flexWrap: 'wrap',
                    padding: '16px',
                    borderRadius: '14px',
                    border: '1px solid #E2E8F0',
                    backgroundColor: '#F8FAFC',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0, flex: '1 1 280px' }}>
                    <img
                      src={ad.image_url}
                      alt={ad.alt_text || ad.title}
                      style={{
                        width: '92px',
                        height: '58px',
                        borderRadius: '10px',
                        objectFit: 'cover',
                        border: '1px solid #CBD5E1',
                        backgroundColor: '#FFFFFF',
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                        <span style={{ fontSize: '15px', fontWeight: 800, color: 'var(--ink)' }}>{ad.title}</span>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '2px 9px',
                            borderRadius: '9999px',
                            fontSize: '11px',
                            fontWeight: 800,
                            background: ad.is_active ? '#ECFDF5' : '#FEF3C7',
                            color: ad.is_active ? '#047857' : '#B45309',
                            border: ad.is_active ? '1px solid #A7F3D0' : '1px solid #FCD34D',
                          }}
                        >
                          {ad.is_active ? <CheckCircle2 size={11} /> : <PauseCircle size={11} />}
                          {ad.is_active ? 'Live' : 'Paused'}
                        </span>
                      </div>

                      <div style={{ fontSize: '12px', color: 'var(--slate)', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        <span>Slot: <strong>{slotName}</strong></span>
                        <span>•</span>
                        <span>Scope: <strong>{ad.target_scope}</strong></span>
                        <span>•</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: 'var(--blue-primary)' }}>
                          <ExternalLink size={11} />
                          {ad.target_url}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(ad)}
                      style={{
                        padding: '7px 12px',
                        borderRadius: '9px',
                        border: '1px solid #CBD5E1',
                        background: ad.is_active ? '#FEF3C7' : '#ECFDF5',
                        color: ad.is_active ? '#B45309' : '#047857',
                        fontSize: '12px',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      {ad.is_active ? 'Pause' : 'Go Live'}
                    </button>

                    <button
                      type="button"
                      onClick={() => navigateToPlacement(ad)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '7px 12px',
                        borderRadius: '9px',
                        border: '1px solid #BFDBFE',
                        background: '#EFF6FF',
                        color: '#1D4ED8',
                        fontSize: '12px',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      <MapPin size={12} />
                      Move / Place on Site
                    </button>

                    <button
                      type="button"
                      onClick={() => handleEdit(ad)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '7px 11px',
                        borderRadius: '9px',
                        border: '1px solid #CBD5E1',
                        background: '#FFFFFF',
                        color: 'var(--ink)',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <Pencil size={12} />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(ad)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '7px 11px',
                        borderRadius: '9px',
                        border: '1px solid #FECACA',
                        background: '#FEF2F2',
                        color: '#DC2626',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={12} />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};


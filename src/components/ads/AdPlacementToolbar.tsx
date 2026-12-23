import React, { useState, useRef } from 'react';
import { Monitor, Smartphone, Check, ArrowLeft, Save, Rocket, LayoutGrid, RotateCcw, GripHorizontal, ArrowUp, ArrowDown, Minimize2, Maximize2 } from 'lucide-react';
import { useAds } from '../../context/AdContext';
import { AdAlignment, AdDeviceVisibility, AdSlotId, AdWidthPreset } from '../../types';
import { AD_SLOTS } from '../../utils/adConfig';

/**
 * Renders a mini wireframe diagram matching each placement slot, inspired by visual ad placement maps.
 */
const SlotWireframeIcon: React.FC<{ slotId: AdSlotId; active: boolean }> = ({ slotId, active }) => {
  const accent = active ? '#2563EB' : '#3B82F6';
  const muted = '#CBD5E1';
  return (
    <svg viewBox="0 0 64 46" style={{ width: '52px', height: '38px', display: 'block', margin: '0 auto 5px auto' }}>
      <rect x="1" y="1" width="62" height="44" rx="4" fill="#FFFFFF" stroke={active ? '#2563EB' : '#CBD5E1'} strokeWidth="1.5" />
      {/* Base page wireframe */}
      <rect x="10" y="9" width="44" height="3" rx="1" fill={muted} />
      <rect x="14" y="16" width="36" height="3" rx="1" fill="#E2E8F0" />
      <rect x="14" y="22" width="36" height="3" rx="1" fill="#E2E8F0" />
      <rect x="14" y="28" width="36" height="3" rx="1" fill="#E2E8F0" />
      <rect x="10" y="36" width="44" height="3" rx="1" fill={muted} />

      {/* Highlighted Ad Zone */}
      {slotId === 'above_navbar' && <rect x="6" y="3" width="52" height="4.5" rx="1.5" fill={accent} />}
      {slotId === 'top_strip' && <rect x="8" y="13" width="48" height="4" rx="1.5" fill={accent} />}
      {slotId === 'hero_banner' && <rect x="10" y="15.5" width="44" height="4.5" rx="1.5" fill={accent} />}
      {slotId === 'after_hero' && <rect x="12" y="18" width="40" height="5" rx="1.5" fill={accent} />}
      {slotId === 'mid_page' && <rect x="12" y="23" width="40" height="5" rx="1.5" fill={accent} />}
      {slotId === 'before_pricing' && <rect x="12" y="29" width="40" height="5" rx="1.5" fill={accent} />}
      {slotId === 'tool_detail_banner' && <rect x="12" y="15" width="40" height="6" rx="1.5" fill={accent} />}
      {slotId === 'left_rail' && <rect x="3" y="13" width="7" height="21" rx="1.5" fill={accent} />}
      {slotId === 'right_rail' && <rect x="54" y="13" width="7" height="21" rx="1.5" fill={accent} />}
      {slotId === 'pre_footer' && <rect x="8" y="31" width="48" height="4.5" rx="1.5" fill={accent} />}
      {slotId === 'sticky_bottom' && <rect x="4" y="39" width="56" height="5" rx="1.5" fill={accent} />}
      {slotId === 'floating_corner' && <rect x="38" y="30" width="21" height="12" rx="2" fill={accent} />}
    </svg>
  );
};

export const AdPlacementToolbar: React.FC = () => {
  const {
    isPlacementMode,
    placingAd,
    previewDevice,
    setPreviewDevice,
    updatePlacingDraft,
    savePlacement,
    exitPlacementMode,
  } = useAds();

  const [saving, setSaving] = useState(false);
  const [showLayoutMap, setShowLayoutMap] = useState(false);
  const [dock, setDock] = useState<'bottom' | 'top'>('bottom');
  const [minimized, setMinimized] = useState(false);
  const [barOffset, setBarOffset] = useState({ x: 0, y: 0 });
  const [draggingBar, setDraggingBar] = useState(false);
  const barDragRef = useRef<{ px: number; py: number; sx: number; sy: number } | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!isPlacementMode || !placingAd) return null;

  const currentSlotLabel = AD_SLOTS.find((s) => s.id === placingAd.slot_id)?.label || 'Not placed yet';
  const hasCustomOffset = Boolean(placingAd.offset_x || placingAd.offset_y);
  const hasCustomSize = Boolean(placingAd.custom_width || placingAd.custom_height);

  const handleBarPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDraggingBar(true);
    barDragRef.current = {
      px: e.clientX,
      py: e.clientY,
      sx: barOffset.x,
      sy: barOffset.y,
    };
  };

  const handleBarPointerMove = (e: React.PointerEvent) => {
    if (!draggingBar || !barDragRef.current) return;
    setBarOffset({
      x: Math.round(barDragRef.current.sx + (e.clientX - barDragRef.current.px)),
      y: Math.round(barDragRef.current.sy + (e.clientY - barDragRef.current.py)),
    });
  };

  const handleBarPointerUp = (e: React.PointerEvent) => {
    if (!draggingBar) return;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
    setDraggingBar(false);
    barDragRef.current = null;
  };

  const handleSave = async (goLive: boolean) => {
    setSaving(true);
    setToast(null);
    const res = await savePlacement(goLive);
    setSaving(false);
    if (!res.ok) {
      setToast({ type: 'err', text: res.error || 'Failed to save.' });
      return;
    }
    setToast({
      type: 'ok',
      text: goLive ? 'Ad is now LIVE worldwide!' : 'Draft placement saved.',
    });
  };

  return (
    <div
      style={{
        position: 'fixed',
        left: '10px',
        right: '10px',
        ...(dock === 'bottom' ? { bottom: '10px' } : { top: '10px' }),
        zIndex: 110,
        maxWidth: minimized ? '320px' : '1220px',
        margin: '0 auto',
        backgroundColor: 'rgba(15, 23, 42, 0.97)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        color: '#FFFFFF',
        border: '1px solid rgba(255, 255, 255, 0.16)',
        borderRadius: '18px',
        padding: minimized ? '8px 12px' : '10px 16px 12px 16px',
        boxShadow: '0 24px 54px rgba(0, 0, 0, 0.45)',
        transform: `translate(${barOffset.x}px, ${barOffset.y}px)`,
        transition: draggingBar ? 'none' : 'transform 0.15s ease',
      }}
    >
      {/* Top Grip / Move / Dock / Minimize Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          marginBottom: minimized ? 0 : '8px',
          paddingBottom: minimized ? 0 : '6px',
          borderBottom: minimized ? 'none' : '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <button
          type="button"
          onPointerDown={handleBarPointerDown}
          onPointerMove={handleBarPointerMove}
          onPointerUp={handleBarPointerUp}
          title="Drag to move this toolbar anywhere"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            background: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.14)',
            borderRadius: '9999px',
            padding: '3px 10px',
            color: '#CBD5E1',
            fontSize: '11px',
            fontWeight: 700,
            cursor: draggingBar ? 'grabbing' : 'grab',
            touchAction: 'none',
          }}
        >
          <GripHorizontal size={13} />
          <span>{draggingBar ? 'Moving Toolbar...' : 'Drag Toolbar'}</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            onClick={() => {
              setDock((d) => (d === 'bottom' ? 'top' : 'bottom'));
              setBarOffset({ x: 0, y: 0 });
            }}
            title={dock === 'bottom' ? 'Move toolbar to Top' : 'Move toolbar to Bottom'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: '8px',
              padding: '3px 8px',
              color: '#E2E8F0',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {dock === 'bottom' ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
            <span>{dock === 'bottom' ? 'Move to Top' : 'Move to Bottom'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            title={minimized ? 'Expand toolbar' : 'Minimize toolbar to see behind'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: '8px',
              padding: '3px 8px',
              color: '#E2E8F0',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {minimized ? <Maximize2 size={12} /> : <Minimize2 size={12} />}
            <span>{minimized ? 'Expand' : 'Hide'}</span>
          </button>
        </div>
      </div>

      {!minimized && (
        <>
      {/* Visual Layout Map Picker */}
      {showLayoutMap && (
        <div
          style={{
            marginBottom: '12px',
            padding: '12px',
            borderRadius: '14px',
            backgroundColor: '#F8FAFC',
            color: '#0F172A',
            maxHeight: '260px',
            overflowY: 'auto',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 800 }}>
              Choose Ad Placement Position (or drag the ad picture directly on screen)
            </span>
            <button
              type="button"
              onClick={() => setShowLayoutMap(false)}
              style={{
                background: '#E2E8F0',
                border: 'none',
                borderRadius: '8px',
                padding: '4px 10px',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
                color: '#0F172A',
              }}
            >
              Close Map
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(105px, 1fr))',
              gap: '8px',
            }}
          >
            {AD_SLOTS.map((slot) => {
              const active = placingAd.slot_id === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => {
                    updatePlacingDraft({ slot_id: slot.id, offset_x: 0, offset_y: 0 });
                    setShowLayoutMap(false);
                  }}
                  title={slot.description}
                  style={{
                    padding: '8px 6px',
                    borderRadius: '10px',
                    border: active ? '2px solid #2563EB' : '1px solid #CBD5E1',
                    background: active ? '#EFF6FF' : '#FFFFFF',
                    color: active ? '#1D4ED8' : '#334155',
                    cursor: 'pointer',
                    textAlign: 'center',
                    fontSize: '11px',
                    fontWeight: 800,
                  }}
                >
                  <SlotWireframeIcon slotId={slot.id} active={active} />
                  <div>{slot.label}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {toast && (
        <div
          style={{
            marginBottom: '10px',
            padding: '8px 12px',
            borderRadius: '10px',
            fontSize: '12.5px',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexWrap: 'wrap',
            backgroundColor: toast.type === 'ok' ? 'rgba(16, 185, 129, 0.18)' : 'rgba(239, 68, 68, 0.2)',
            border: toast.type === 'ok' ? '1px solid rgba(16, 185, 129, 0.45)' : '1px solid rgba(239, 68, 68, 0.45)',
            color: toast.type === 'ok' ? '#6EE7B7' : '#FCA5A5',
          }}
        >
          <span>{toast.text}</span>
          {toast.type === 'ok' && (
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => exitPlacementMode(false)}
                style={{
                  background: '#10B981',
                  color: '#064E3B',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '4px 10px',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                View Live Site
              </button>
              <button
                type="button"
                onClick={() => exitPlacementMode(true)}
                style={{
                  background: 'rgba(255,255,255,0.14)',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '4px 10px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Back to Admin Panel
              </button>
            </div>
          )}
        </div>
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        {/* Ad Thumbnail + Title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <img
            src={placingAd.image_url}
            alt=""
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              objectFit: 'cover',
              border: '1px solid rgba(255,255,255,0.2)',
              flexShrink: 0,
            }}
          />
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: '12.5px',
                fontWeight: 800,
                color: '#FFFFFF',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: '175px',
              }}
            >
              {placingAd.title}
            </div>
            <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>
              Slot: <strong style={{ color: '#38BDF8' }}>{currentSlotLabel}</strong>
            </div>
          </div>
        </div>

        {/* Controls: Layout Map, Device, Width, Alignment, Visibility, Reset Move */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowLayoutMap((v) => !v)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 10px',
              borderRadius: '8px',
              border: '1px solid rgba(96, 165, 250, 0.45)',
              background: showLayoutMap ? '#2563EB' : 'rgba(37, 99, 235, 0.2)',
              color: '#FFFFFF',
              fontSize: '11.5px',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            <LayoutGrid size={13} />
            <span>Layout Map</span>
          </button>

          {/* Device Toggle */}
          <div style={{ display: 'inline-flex', background: 'rgba(255,255,255,0.08)', borderRadius: '8px', padding: '2px' }}>
            <button
              type="button"
              onClick={() => setPreviewDevice('desktop')}
              title="Desktop preview"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 8px',
                borderRadius: '6px',
                border: 'none',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                background: previewDevice === 'desktop' ? '#3B82F6' : 'transparent',
                color: '#FFFFFF',
              }}
            >
              <Monitor size={12} />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice('mobile')}
              title="Mobile 375px preview"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 8px',
                borderRadius: '6px',
                border: 'none',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                background: previewDevice === 'mobile' ? '#3B82F6' : 'transparent',
                color: '#FFFFFF',
              }}
            >
              <Smartphone size={12} />
              <span>Mobile</span>
            </button>
          </div>

          <select
            aria-label="Ad width preset"
            value={placingAd.width_preset}
            onChange={(e) =>
              updatePlacingDraft({
                width_preset: e.target.value as AdWidthPreset,
                custom_width: null,
              })
            }
            style={{
              background: '#1E293B',
              color: '#FFFFFF',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '8px',
              padding: '6px 8px',
              fontSize: '11.5px',
              fontWeight: 700,
              outline: 'none',
            }}
          >
            <option value="compact">Preset: Compact</option>
            <option value="standard">Preset: Standard</option>
            <option value="wide">Preset: Wide</option>
          </select>

          {/* Custom Width Slider */}
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: '#1E293B',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '8px',
              padding: '4px 8px',
              fontSize: '11px',
              fontWeight: 700,
              color: '#E2E8F0',
            }}
          >
            <span>W: {placingAd.custom_width ? `${placingAd.custom_width}px` : 'Auto'}</span>
            <input
              type="range"
              aria-label="Custom ad width"
              min={160}
              max={1200}
              step={10}
              value={placingAd.custom_width || (placingAd.width_preset === 'compact' ? 420 : placingAd.width_preset === 'wide' ? 1040 : 720)}
              onChange={(e) => updatePlacingDraft({ custom_width: Number(e.target.value) })}
              style={{ width: '78px', accentColor: '#38BDF8', cursor: 'pointer' }}
            />
          </label>

          {/* Custom Max Height Slider */}
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: '#1E293B',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '8px',
              padding: '4px 8px',
              fontSize: '11px',
              fontWeight: 700,
              color: '#E2E8F0',
            }}
          >
            <span>H: {placingAd.custom_height ? `${placingAd.custom_height}px` : 'Auto'}</span>
            <input
              type="range"
              aria-label="Custom ad height"
              min={70}
              max={700}
              step={10}
              value={placingAd.custom_height || 260}
              onChange={(e) => updatePlacingDraft({ custom_height: Number(e.target.value) })}
              style={{ width: '72px', accentColor: '#A855F7', cursor: 'pointer' }}
            />
          </label>

          {hasCustomSize && (
            <button
              type="button"
              onClick={() => updatePlacingDraft({ custom_width: null, custom_height: null })}
              title="Reset to automatic size"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 8px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'rgba(255,255,255,0.08)',
                color: '#93C5FD',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Auto Size
            </button>
          )}

          <select
            aria-label="Ad alignment"
            value={placingAd.alignment}
            onChange={(e) => updatePlacingDraft({ alignment: e.target.value as AdAlignment })}
            style={{
              background: '#1E293B',
              color: '#FFFFFF',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '8px',
              padding: '6px 8px',
              fontSize: '11.5px',
              fontWeight: 700,
              outline: 'none',
            }}
          >
            <option value="left">Align: Left</option>
            <option value="center">Align: Center</option>
            <option value="right">Align: Right</option>
          </select>

          <select
            aria-label="Device visibility"
            value={placingAd.device_visibility || 'all'}
            onChange={(e) => updatePlacingDraft({ device_visibility: e.target.value as AdDeviceVisibility })}
            style={{
              background: '#1E293B',
              color: '#FFFFFF',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '8px',
              padding: '6px 8px',
              fontSize: '11.5px',
              fontWeight: 700,
              outline: 'none',
            }}
          >
            <option value="all">Show: All Devices</option>
            <option value="desktop">Show: Desktop Only</option>
            <option value="mobile">Show: Mobile Only</option>
          </select>

          {hasCustomOffset && (
            <button
              type="button"
              onClick={() => updatePlacingDraft({ offset_x: 0, offset_y: 0 })}
              title="Reset dragged position"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 9px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'rgba(255,255,255,0.08)',
                color: '#FDE68A',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <RotateCcw size={12} />
              <span>Reset Pos</span>
            </button>
          )}
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(true)}
            className="btn-lime"
            style={{ padding: '8px 15px', fontSize: '12px', fontWeight: 800 }}
          >
            {saving ? <Check size={14} /> : <Rocket size={14} />}
            <span>Save &amp; Go Live</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '8px 12px',
              borderRadius: '9999px',
              border: '1px solid rgba(255,255,255,0.22)',
              background: 'rgba(255,255,255,0.08)',
              color: '#FFFFFF',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <Save size={13} />
            <span>Save Draft</span>
          </button>

          <button
            type="button"
            onClick={() => exitPlacementMode(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '8px 10px',
              borderRadius: '9999px',
              border: 'none',
              background: 'transparent',
              color: '#CBD5E1',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={13} />
            <span>Back</span>
          </button>
        </div>
      </div>
        </>
      )}
    </div>
  );
};

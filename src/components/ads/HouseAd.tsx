import React, { useState, useRef } from 'react';
import { X, Move } from 'lucide-react';
import { HouseAdRecord } from '../../types';
import { isExternalAdUrl } from '../../utils/adConfig';

interface HouseAdProps {
  ad: HouseAdRecord;
  onDismiss?: (id: string) => void;
  isPreview?: boolean;
  isMobile?: boolean;
  onMoveOffset?: (offsetX: number, offsetY: number) => void;
  onResizeSize?: (customWidth: number, customHeight: number | null) => void;
  lazy?: boolean;
}

const WIDTH_MAP: Record<HouseAdRecord['width_preset'], string> = {
  compact: '420px',
  standard: '720px',
  wide: '1040px',
};

export const HouseAd: React.FC<HouseAdProps> = ({
  ad,
  onDismiss,
  isPreview = false,
  isMobile = false,
  onMoveOffset,
  onResizeSize,
  lazy = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [collapsing, setCollapsing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [resizing, setResizing] = useState(false);
  const asideRef = useRef<HTMLElement>(null);
  const dragStartRef = useRef<{ pointerX: number; pointerY: number; startX: number; startY: number } | null>(null);
  const resizeStartRef = useRef<{ pointerX: number; pointerY: number; startW: number; startH: number } | null>(null);

  const activeImageUrl = isMobile && ad.mobile_image_url ? ad.mobile_image_url : ad.image_url;
  if (imgFailed || !activeImageUrl) return null;

  const isCorner = ad.slot_id === 'floating_corner';
  const isRail = ad.slot_id === 'left_rail' || ad.slot_id === 'right_rail';
  const presetWidth = isCorner ? '320px' : isRail ? '170px' : WIDTH_MAP[ad.width_preset] || '720px';
  const resolvedMaxWidth = ad.custom_width
    ? isMobile
      ? `min(${ad.custom_width}px, 100%)`
      : `${ad.custom_width}px`
    : isMobile
    ? '100%'
    : presetWidth;

  const isExternal = isExternalAdUrl(ad.target_url);

  const alignMargins =
    ad.alignment === 'left'
      ? { marginLeft: 0, marginRight: 'auto' }
      : ad.alignment === 'right'
      ? { marginLeft: 'auto', marginRight: 0 }
      : { marginLeft: 'auto', marginRight: 'auto' };

  // Desktop custom drag offsets (automatically disabled on mobile so ads never overflow narrow screens)
  const offsetX = isMobile ? 0 : Number(ad.offset_x || 0);
  const offsetY = isMobile ? 0 : Number(ad.offset_y || 0);

  const handleClose = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isPreview) return;
    setCollapsing(true);
    setTimeout(() => {
      onDismiss?.(ad.id);
    }, 180);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!isPreview || !onMoveOffset) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startX: Number(ad.offset_x || 0),
      startY: Number(ad.offset_y || 0),
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging || !dragStartRef.current || !onMoveOffset) return;
    const dx = Math.round(e.clientX - dragStartRef.current.pointerX);
    const dy = Math.round(e.clientY - dragStartRef.current.pointerY);
    const clampedX = Math.max(-280, Math.min(280, dragStartRef.current.startX + dx));
    const clampedY = Math.max(-160, Math.min(160, dragStartRef.current.startY + dy));
    onMoveOffset(clampedX, clampedY);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragging) return;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
    setDragging(false);
    dragStartRef.current = null;
  };

  const handleResizeDown = (e: React.PointerEvent) => {
    if (!isPreview || !onResizeSize || !asideRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const rect = asideRef.current.getBoundingClientRect();
    setResizing(true);
    resizeStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startW: Math.round(rect.width),
      startH: Math.round(rect.height - 34),
    };
  };

  const handleResizeMove = (e: React.PointerEvent) => {
    if (!resizing || !resizeStartRef.current || !onResizeSize) return;
    const dx = Math.round(e.clientX - resizeStartRef.current.pointerX);
    const dy = Math.round(e.clientY - resizeStartRef.current.pointerY);
    const nextW = Math.max(140, Math.min(1200, resizeStartRef.current.startW + dx));
    const nextH = Math.max(70, Math.min(800, resizeStartRef.current.startH + dy));
    onResizeSize(nextW, nextH);
  };

  const handleResizeUp = (e: React.PointerEvent) => {
    if (!resizing) return;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
    setResizing(false);
    resizeStartRef.current = null;
  };

  return (
    <aside
      ref={asideRef}
      aria-label="Advertisement"
      draggable={isPreview && !resizing}
      onDragStart={(e) => {
        if (!isPreview || resizing) return;
        e.dataTransfer.setData('text/plain', ad.id);
      }}
      style={{
        width: '100%',
        maxWidth: resolvedMaxWidth,
        ...alignMargins,
        backgroundColor: '#FFFFFF',
        border: isPreview ? '1.5px solid #3B82F6' : '1px solid #E2E8F0',
        borderRadius: isMobile ? '12px' : '16px',
        overflow: 'hidden',
        boxShadow: isCorner || isRail
          ? '0 20px 44px -10px rgba(15, 23, 42, 0.22)'
          : '0 8px 24px -6px rgba(15, 23, 42, 0.08)',
        opacity: collapsing ? 0 : 1,
        transform: `translate(${offsetX}px, ${offsetY}px) scale(${collapsing ? 0.97 : 1})`,
        transition: dragging || resizing ? 'none' : 'opacity 0.18s ease, transform 0.18s ease',
        position: 'relative',
        zIndex: isPreview ? 20 : undefined,
      }}
    >
      {/* Required Header Bar directly above the image */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '4px 10px 4px 12px',
          backgroundColor: '#F8FAFC',
          borderBottom: '1px solid #E2E8F0',
          minHeight: '32px',
          gap: '8px',
        }}
      >
        <span
          style={{
            fontSize: '11px',
            fontWeight: 700,
            color: '#64748B',
            letterSpacing: '0.02em',
          }}
        >
          Advertisement
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {isPreview && onMoveOffset && (
            <button
              type="button"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              title="Drag to move ad position freely"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '3px 9px',
                borderRadius: '9999px',
                border: '1px solid #BFDBFE',
                background: dragging ? '#2563EB' : '#EFF6FF',
                color: dragging ? '#FFFFFF' : '#1D4ED8',
                fontSize: '10.5px',
                fontWeight: 800,
                cursor: dragging ? 'grabbing' : 'grab',
                touchAction: 'none',
              }}
            >
              <Move size={11} />
              <span>{dragging ? `Moving (${offsetX}, ${offsetY})` : 'Drag to Move'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close advertisement"
            title="Close advertisement"
            style={{
              width: '28px',
              height: '28px',
              minWidth: '28px',
              minHeight: '28px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: 'transparent',
              color: '#475569',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'background-color 0.15s ease, color 0.15s ease',
            }}
          >
            <X size={15} strokeWidth={2.4} />
          </button>
        </div>
      </div>

      {/* Responsive Clickable Image Body */}
      <a
        href={ad.target_url}
        target={isExternal ? '_blank' : undefined}
        rel={isExternal ? 'noopener noreferrer' : undefined}
        onClick={(e) => {
          if (isPreview) e.preventDefault();
        }}
        style={{
          display: 'block',
          width: '100%',
          lineHeight: 0,
          textDecoration: 'none',
          backgroundColor: '#FFFFFF',
          transition: 'opacity 0.2s ease',
        }}
      >
        <img
          src={activeImageUrl}
          alt={ad.alt_text || ad.title}
          loading={lazy ? 'lazy' : 'eager'}
          onError={() => setImgFailed(true)}
          style={{
            width: '100%',
            maxWidth: '100%',
            height: ad.custom_height ? `${ad.custom_height}px` : 'auto',
            maxHeight: ad.custom_height ? `${ad.custom_height}px` : undefined,
            display: 'block',
            objectFit: ad.custom_height ? 'contain' : 'contain',
          }}
        />
      </a>

      {/* Interactive Corner Resize Handle in Placement Mode */}
      {isPreview && onResizeSize && (
        <button
          type="button"
          onPointerDown={handleResizeDown}
          onPointerMove={handleResizeMove}
          onPointerUp={handleResizeUp}
          title="Drag corner to resize ad"
          aria-label="Resize advertisement"
          style={{
            position: 'absolute',
            right: '4px',
            bottom: '4px',
            width: '22px',
            height: '22px',
            borderRadius: '6px',
            border: '1px solid #93C5FD',
            backgroundColor: resizing ? '#2563EB' : 'rgba(255, 255, 255, 0.92)',
            color: resizing ? '#FFFFFF' : '#1D4ED8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'nwse-resize',
            fontSize: '11px',
            fontWeight: 900,
            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.18)',
            touchAction: 'none',
          }}
        >
          ↘
        </button>
      )}
    </aside>
  );
};

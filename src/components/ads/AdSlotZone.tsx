import React, { useState, useEffect } from 'react';
import { MapPin, CheckCircle2 } from 'lucide-react';
import { AdSlotId } from '../../types';
import { useAds } from '../../context/AdContext';
import { AD_SLOTS } from '../../utils/adConfig';
import { HouseAd } from './HouseAd';

interface AdSlotZoneProps {
  slotId: AdSlotId;
  pageType: 'landing' | 'tool' | 'other';
  toolSlug?: string | null;
  lazy?: boolean;
}

export const AdSlotZone: React.FC<AdSlotZoneProps> = ({
  slotId,
  pageType,
  toolSlug,
  lazy = false,
}) => {
  const {
    activeAds,
    dismissedIds,
    dismissAd,
    isPlacementMode,
    placingAd,
    previewDevice,
    isMobileViewport,
    updatePlacingDraft,
  } = useAds();
  const [dragOver, setDragOver] = useState(false);
  const [isWideDesktop, setIsWideDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true
  );

  useEffect(() => {
    const onResize = () => setIsWideDesktop(window.innerWidth >= 1280);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const effectiveMobile = isMobileViewport || (isPlacementMode && previewDevice === 'mobile');
  const isRail = slotId === 'left_rail' || slotId === 'right_rail';
  const isCorner = slotId === 'floating_corner';
  const isStickyBottom = slotId === 'sticky_bottom';

  // Hide side rails on narrow viewports unless admin is actively placing in desktop mode
  if (isRail && (!isWideDesktop || effectiveMobile)) {
    return null;
  }

  const matchesScope = (scope: string) => {
    if (scope === 'all_pages') return true;
    if (scope === 'landing') return pageType === 'landing';
    if (pageType === 'tool' && toolSlug) return scope === toolSlug;
    return false;
  };

  const matchesDevice = (vis?: string) => {
    if (!vis || vis === 'all') return true;
    if (vis === 'mobile') return effectiveMobile;
    if (vis === 'desktop') return !effectiveMobile;
    return true;
  };

  const slotAds = activeAds.filter(
    (ad) =>
      ad.slot_id === slotId &&
      matchesScope(ad.target_scope) &&
      matchesDevice(ad.device_visibility) &&
      !dismissedIds.includes(ad.id) &&
      (!isPlacementMode || !placingAd || ad.id !== placingAd.id)
  );

  const isSelectedSlot = isPlacementMode && placingAd?.slot_id === slotId;
  const slotMeta = AD_SLOTS.find((s) => s.id === slotId);

  if (!isPlacementMode && slotAds.length === 0) {
    return null;
  }

  const wrapperStyle: React.CSSProperties = isCorner
    ? {
        position: 'fixed',
        right: '14px',
        bottom: isPlacementMode ? '106px' : '16px',
        zIndex: 85,
        width: 'min(320px, calc(100vw - 28px))',
      }
    : isStickyBottom
    ? {
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: isPlacementMode ? '100px' : 0,
        zIndex: 84,
        padding: '8px 12px',
        pointerEvents: 'none',
      }
    : isRail
    ? {
        position: 'fixed',
        top: '120px',
        ...(slotId === 'left_rail' ? { left: '12px' } : { right: '12px' }),
        width: '175px',
        zIndex: 75,
      }
    : {
        padding: slotId === 'above_navbar' || slotId === 'top_strip' ? '8px 0' : '12px 0',
      };

  const innerContent = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', pointerEvents: 'auto' }}>
      {isPlacementMode && placingAd && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            updatePlacingDraft({ slot_id: slotId, offset_x: 0, offset_y: 0 });
          }}
          style={{
            border: isSelectedSlot
              ? '2px solid #2563EB'
              : dragOver
              ? '2px solid #10B981'
              : '2px dashed #94A3B8',
            backgroundColor: isSelectedSlot
              ? 'rgba(239, 246, 255, 0.94)'
              : dragOver
              ? 'rgba(236, 253, 245, 0.95)'
              : 'rgba(248, 250, 252, 0.92)',
            borderRadius: '14px',
            padding: isRail ? '8px' : '10px 14px',
            backdropFilter: 'blur(8px)',
            transition: 'border-color 0.15s ease, background-color 0.15s ease',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              flexWrap: 'wrap',
              marginBottom: isSelectedSlot ? '10px' : 0,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  color: isSelectedSlot ? '#1D4ED8' : '#0F172A',
                }}
              >
                <MapPin size={13} />
                {slotMeta?.label || slotId}
              </span>
              {slotAds.length > 0 && (
                <span
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 700,
                    background: '#FEF3C7',
                    color: '#B45309',
                    padding: '2px 7px',
                    borderRadius: '9999px',
                  }}
                >
                  {slotAds.length} active
                </span>
              )}
            </div>

            {isSelectedSlot ? (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  color: '#059669',
                }}
              >
                <CheckCircle2 size={14} />
                Active
              </span>
            ) : (
              <button
                type="button"
                onClick={() => updatePlacingDraft({ slot_id: slotId, offset_x: 0, offset_y: 0 })}
                className="btn-primary"
                style={{ padding: '6px 12px', fontSize: '11.5px' }}
              >
                Place Ad Here
              </button>
            )}
          </div>

          {isSelectedSlot && (
            <HouseAd
              ad={placingAd}
              isPreview
              isMobile={effectiveMobile}
              onMoveOffset={(x, y) => updatePlacingDraft({ offset_x: x, offset_y: y })}
              onResizeSize={(w, h) => updatePlacingDraft({ custom_width: w, custom_height: h })}
            />
          )}
        </div>
      )}

      {slotAds.map((ad) => (
        <HouseAd
          key={ad.id}
          ad={ad}
          onDismiss={dismissAd}
          isMobile={effectiveMobile}
          lazy={lazy}
        />
      ))}
    </div>
  );

  if (isCorner || isRail || isStickyBottom) {
    return <div style={wrapperStyle}>{innerContent}</div>;
  }

  return (
    <div style={wrapperStyle}>
      <div className="container">{innerContent}</div>
    </div>
  );
};

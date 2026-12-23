import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { AdAlignment, AdDeviceVisibility, AdSlotId, AdWidthPreset, HouseAdRecord } from '../types';

interface AdContextType {
  activeAds: HouseAdRecord[];
  dismissedIds: string[];
  dismissAd: (id: string) => void;
  refreshActiveAds: () => Promise<void>;
  isPlacementMode: boolean;
  placingAd: HouseAdRecord | null;
  previewDevice: 'desktop' | 'mobile';
  setPreviewDevice: (mode: 'desktop' | 'mobile') => void;
  isMobileViewport: boolean;
  updatePlacingDraft: (
    patch: Partial<
      Pick<
        HouseAdRecord,
        'slot_id' | 'width_preset' | 'alignment' | 'device_visibility' | 'offset_x' | 'offset_y' | 'custom_width' | 'custom_height'
      >
    >
  ) => void;
  savePlacement: (goLive: boolean) => Promise<{ ok: boolean; error?: string }>;
  exitPlacementMode: (goToAdmin?: boolean) => void;
}

const AdContext = createContext<AdContextType | undefined>(undefined);

const DISMISSED_KEY = 'across_dismissed_ads';

function readDismissed(): string[] {
  try {
    const raw = sessionStorage.getItem(DISMISSED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const AdProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeAds, setActiveAds] = useState<HouseAdRecord[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => readDismissed());
  const [isPlacementMode, setIsPlacementMode] = useState(false);
  const [placingAd, setPlacingAd] = useState<HouseAdRecord | null>(null);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const refreshActiveAds = useCallback(async () => {
    try {
      const res = await fetch('/api/ads', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setActiveAds(data);
      }
    } catch {
      // Fail gracefully without breaking page
    }
  }, []);

  useEffect(() => {
    refreshActiveAds();
  }, [refreshActiveAds]);

  // Check for ?ad_placement=true&ad_id=<id> and strictly verify admin session
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const placementParam = params.get('ad_placement');
    const adId = params.get('ad_id');
    if (placementParam !== 'true' || !adId) {
      setIsPlacementMode(false);
      setPlacingAd(null);
      return;
    }

    const isAuthed = sessionStorage.getItem('across_admin_auth') === 'true';
    const token = sessionStorage.getItem('across_admin_token') || '';
    if (!isAuthed || !token) {
      // Silently ignore for non-admin visitors
      setIsPlacementMode(false);
      setPlacingAd(null);
      return;
    }

    fetch('/api/admin/ads', {
      cache: 'no-store',
      headers: { 'x-admin-passcode': token },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((ads: HouseAdRecord[] | null) => {
        if (!Array.isArray(ads)) {
          setIsPlacementMode(false);
          return;
        }
        const found = ads.find((a) => a.id === adId);
        if (found) {
          setPlacingAd(found);
          setIsPlacementMode(true);
        }
      })
      .catch(() => {
        setIsPlacementMode(false);
      });
  }, []);

  const dismissAd = (id: string) => {
    setDismissedIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        sessionStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const updatePlacingDraft = (
    patch: Partial<
      Pick<
        HouseAdRecord,
        'slot_id' | 'width_preset' | 'alignment' | 'device_visibility' | 'offset_x' | 'offset_y' | 'custom_width' | 'custom_height'
      >
    >
  ) => {
    setPlacingAd((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const savePlacement = async (goLive: boolean): Promise<{ ok: boolean; error?: string }> => {
    if (!placingAd) return { ok: false, error: 'No ad selected for placement.' };
    if (goLive && !placingAd.slot_id) {
      return { ok: false, error: 'Please click "Place Ad Here" on a slot before going live.' };
    }
    const token = sessionStorage.getItem('across_admin_token') || '';
    try {
      const res = await fetch(`/api/admin/ads/${encodeURIComponent(placingAd.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-passcode': token,
        },
        body: JSON.stringify({
          slot_id: placingAd.slot_id as AdSlotId | '',
          width_preset: placingAd.width_preset as AdWidthPreset,
          alignment: placingAd.alignment as AdAlignment,
          device_visibility: (placingAd.device_visibility || 'all') as AdDeviceVisibility,
          offset_x: Number(placingAd.offset_x || 0),
          offset_y: Number(placingAd.offset_y || 0),
          custom_width: placingAd.custom_width ?? null,
          custom_height: placingAd.custom_height ?? null,
          is_active: goLive,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { ok: false, error: data.error || 'Failed to save ad placement.' };
      }
      setPlacingAd(data.ad);
      await refreshActiveAds();
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while saving ad placement.' };
    }
  };

  const exitPlacementMode = (goToAdmin = false) => {
    setIsPlacementMode(false);
    setPlacingAd(null);
    setPreviewDevice('desktop');
    if (goToAdmin) {
      window.location.href = '?view=admin&tab=add-ad';
    } else {
      const params = new URLSearchParams(window.location.search);
      params.delete('ad_placement');
      params.delete('ad_id');
      const qs = params.toString();
      window.history.replaceState({}, '', qs ? `?${qs}` : window.location.pathname);
    }
  };

  return (
    <AdContext.Provider
      value={{
        activeAds,
        dismissedIds,
        dismissAd,
        refreshActiveAds,
        isPlacementMode,
        placingAd,
        previewDevice,
        setPreviewDevice,
        isMobileViewport,
        updatePlacingDraft,
        savePlacement,
        exitPlacementMode,
      }}
    >
      {children}
    </AdContext.Provider>
  );
};

export const useAds = () => {
  const ctx = useContext(AdContext);
  if (!ctx) throw new Error('useAds must be used within an AdProvider');
  return ctx;
};


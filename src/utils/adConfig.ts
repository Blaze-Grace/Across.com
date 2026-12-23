import { AdSlotId } from '../types';

/**
 * First-party allowlisted domains for ACROSS house ads.
 * Relative internal routes starting with `/` are always permitted.
 */
export const ALLOWED_AD_DOMAINS = [
  'across.app',
  'www.across.app',
  'invocco.netlify.app',
  'invoco.netlify.app',
] as const;

export interface AdSlotMeta {
  id: AdSlotId;
  label: string;
  description: string;
  scopeHint: 'landing' | 'tool' | 'all';
}

export const AD_SLOTS: AdSlotMeta[] = [
  {
    id: 'above_navbar',
    label: 'Above Header',
    description: 'Leaderboard banner at the very top above the Navigation Bar',
    scopeHint: 'all',
  },
  {
    id: 'top_strip',
    label: 'Below Navbar',
    description: 'Slim banner directly below the navbar & above the hero',
    scopeHint: 'all',
  },
  {
    id: 'hero_banner',
    label: 'Inside Hero',
    description: 'Featured banner directly below the main Hero headline',
    scopeHint: 'landing',
  },
  {
    id: 'after_hero',
    label: 'After Hero',
    description: 'Between the Hero section and the About / Tools directory',
    scopeHint: 'landing',
  },
  {
    id: 'mid_page',
    label: 'Mid Content',
    description: 'Between the Tools catalog and Benefits section',
    scopeHint: 'landing',
  },
  {
    id: 'before_pricing',
    label: 'Before Pricing',
    description: 'Between Benefits and Pricing section',
    scopeHint: 'landing',
  },
  {
    id: 'left_rail',
    label: 'Left Sidebar',
    description: 'Sticky left-side rail banner on wide desktop screens',
    scopeHint: 'all',
  },
  {
    id: 'right_rail',
    label: 'Right Sidebar',
    description: 'Sticky right-side rail banner on wide desktop screens',
    scopeHint: 'all',
  },
  {
    id: 'tool_detail_banner',
    label: 'Tool Banner',
    description: 'Below the header on individual tool detail pages',
    scopeHint: 'tool',
  },
  {
    id: 'pre_footer',
    label: 'Above Footer',
    description: 'Directly above the site footer across pages',
    scopeHint: 'all',
  },
  {
    id: 'sticky_bottom',
    label: 'Sticky Bottom',
    description: 'Dismissible full-width sticky bar pinned at the bottom',
    scopeHint: 'all',
  },
  {
    id: 'floating_corner',
    label: 'Floating Corner',
    description: 'Dismissible bottom-right corner card',
    scopeHint: 'all',
  },
];

export function validateAdTargetUrl(rawUrl: string): { valid: boolean; normalized?: string; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Destination URL is required.' };
  }

  // Allow internal relative routes starting with '/' (but not '//')
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return { valid: true, normalized: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, error: 'Only http/https or internal "/" routes are allowed.' };
    }
    const host = parsed.hostname.toLowerCase();
    const isAllowed = ALLOWED_AD_DOMAINS.some(
      (domain) => host === domain || host.endsWith(`.${domain}`)
    );
    if (!isAllowed) {
      return {
        valid: false,
        error: `External domain "${host}" is not allowlisted. Use an internal "/" route or an ACROSS-owned domain (${ALLOWED_AD_DOMAINS.join(', ')}).`,
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return {
      valid: false,
      error: 'Enter a valid internal path (e.g. /?tool=invoco) or an allowlisted ACROSS URL (e.g. https://invocco.netlify.app/).',
    };
  }
}

export function isExternalAdUrl(url: string): boolean {
  return url.startsWith('http://') || url.startsWith('https://');
}

export type Currency = 'INR' | 'USD';

export interface ToolScreenshot {
  src: string;
  title: string;
  caption?: string;
}

export interface SaaSTool {
  id: number;
  slug: string;
  name: string;
  shortName: string;
  category: string;
  filterCategory: string;
  persona: string;
  tagline: string;
  shortDesc: string;
  detailDesc: string;
  problem: string;
  features: string[];
  competitors: string[];
  pricingFutureINR: string;
  pricingFutureUSD: string;
  icon: string;
  logoUrl?: string;
  status?: 'Available' | 'Coming Soon';
  liveUrl?: string;
  screenshots?: ToolScreenshot[];
  color: string;
  roiMetric: string;
  roiDefault: number;
  roiMax: number;
  roiRatePerHourINR: number;
  roiRatePerHourUSD: number;
}

export type VipCodeStatus = 'Unused' | 'Used' | 'Expired' | 'Revoked';

export interface VipCodeRecord {
  id: string;
  codeMasked: string;
  codeHash: string;
  toolSlug: string;
  toolName: string;
  status: VipCodeStatus;
  createdAt: string;
  expiresAt: string;
  redeemedAt?: string | null;
  revokedAt?: string | null;
  waitlistId?: string | null;
  waitlistContact?: string | null;
}

export interface WaitlistEntry {
  id: string;
  name?: string;
  email?: string;
  phone?: string;
  instagram?: string;
  preferredContact?: 'email' | 'phone' | 'instagram';
  role: string;
  code?: string;
  vipCodeMasked?: string;
  toolSlug: string;
  queueNumber: number;
  createdAt: string;
}

export interface AnalyticsData {
  pageVisits: number;
  toolClicks: Record<string, number>;
  sandboxRuns: Record<string, number>;
  waitlistCount: number;
  waitlistSignups: WaitlistEntry[];
}

export type AdSlotId =
  | 'above_navbar'
  | 'top_strip'
  | 'hero_banner'
  | 'after_hero'
  | 'mid_page'
  | 'before_pricing'
  | 'left_rail'
  | 'right_rail'
  | 'tool_detail_banner'
  | 'pre_footer'
  | 'sticky_bottom'
  | 'floating_corner';

export type AdWidthPreset = 'compact' | 'standard' | 'wide';
export type AdAlignment = 'left' | 'center' | 'right';
export type AdDeviceVisibility = 'all' | 'desktop' | 'mobile';

export interface HouseAdRecord {
  id: string;
  title: string;
  image_url: string;
  mobile_image_url?: string;
  alt_text: string;
  target_url: string;
  target_scope: string; // 'landing' | 'all_pages' | specific tool slug
  slot_id: AdSlotId | '';
  width_preset: AdWidthPreset;
  alignment: AdAlignment;
  device_visibility?: AdDeviceVisibility;
  offset_x?: number;
  offset_y?: number;
  custom_width?: number | null;
  custom_height?: number | null;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface SaasOnDemandRequest {
  id: string;
  category: string;
  toolNameIdea: string;
  description: string;
  currentWorkaround?: string;
  targetUsers?: string;
  email?: string;
  whatsapp?: string;
  phone?: string;
  instagram?: string;
  createdAt: string;
}



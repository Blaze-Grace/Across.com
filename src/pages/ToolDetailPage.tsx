import React, { useState } from 'react';
import { Maximize2, X, ExternalLink } from 'lucide-react';
import { SaaSTool, ToolScreenshot } from '../types';
import { TOOLS } from '../data/tools';
import { ToolHero } from '../components/tool/ToolHero';
import { RoiCalculator } from '../components/tool/RoiCalculator';
import { ToolBento } from '../components/tool/ToolBento';
import { useWaitlist } from '../context/WaitlistContext';
import { useScrollReveal } from '../hooks/useScrollReveal';
import { getToolGradient } from '../utils/toolStyles';
import { AdSlotZone } from '../components/ads/AdSlotZone';

interface ToolDetailPageProps {
  tool: SaaSTool;
}

export const ToolDetailPage: React.FC<ToolDetailPageProps> = ({ tool }) => {
  const { openWaitlist } = useWaitlist();
  const [activeShot, setActiveShot] = useState<ToolScreenshot | null>(null);
  const otherTools = TOOLS.filter(t => t.slug !== tool.slug);
  const isAvailable = tool.status === 'Available' && Boolean(tool.liveUrl);
  useScrollReveal(tool.slug);

  return (
    <div style={{ backgroundColor: '#F8FAFC', minHeight: '100vh', padding: '40px 0 80px 0' }}>
      <div className="container">
        {/* Breadcrumb Row */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '24px',
          fontSize: '13px',
          flexWrap: 'wrap',
          gap: '8px'
        }}>
          <div>
            <a href="/" style={{ color: 'var(--blue-primary)', textDecoration: 'none', fontWeight: 600 }}>Across Suite</a>
            <span style={{ margin: '0 8px', color: '#94A3B8' }}>/</span>
            <span style={{ color: 'var(--ink)', fontWeight: 700 }}>{tool.name}</span>
          </div>

          <div style={{
            fontSize: '11px',
            fontWeight: 800,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            background: isAvailable ? '#E0F2FE' : '#ECFDF5',
            color: isAvailable ? '#0369A1' : '#047857',
            padding: '4px 10px',
            borderRadius: '9999px',
            border: isAvailable ? '1px solid #BAE6FD' : '1px solid #A7F3D0'
          }}>
            {isAvailable ? '● Available Now • 100% Free' : '🎉 100% Free in Open Early Access'}
          </div>
        </div>

        {/* Tool Detail Banner Ad Slot */}
        <AdSlotZone slotId="tool_detail_banner" pageType="tool" toolSlug={tool.slug} />

        {/* Product Hero */}
        <ToolHero tool={tool} />

        {/* Play Store-Style App Screenshots Gallery */}
        {tool.screenshots && tool.screenshots.length > 0 && (
          <section
            data-reveal=""
            style={{
              backgroundColor: '#FFFFFF',
              border: '1.5px solid var(--border-light)',
              borderRadius: 'var(--radius-bento)',
              padding: '28px 32px',
              marginBottom: '32px',
              boxShadow: 'var(--shadow-card)'
            }}
          >
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              marginBottom: '18px',
              flexWrap: 'wrap'
            }}>
              <div>
                <h2 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--ink)', letterSpacing: '-0.02em', margin: 0 }}>
                  App Screenshots &amp; Preview
                </h2>
                <p style={{ fontSize: '13px', color: 'var(--slate-light)', margin: '4px 0 0 0' }}>
                  Explore {tool.shortName}&apos;s live workspace interface — click any screenshot to expand.
                </p>
              </div>
              {isAvailable && tool.liveUrl && (
                <a
                  href={tool.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary"
                  style={{ padding: '9px 16px', fontSize: '12.5px', textDecoration: 'none' }}
                >
                  <span>Visit {tool.shortName}</span>
                  <ExternalLink size={13} strokeWidth={2.4} />
                </a>
              )}
            </div>

            <div style={{
              display: 'flex',
              gap: '18px',
              overflowX: 'auto',
              paddingBottom: '10px',
              scrollSnapType: 'x mandatory',
              WebkitOverflowScrolling: 'touch'
            }}>
              {tool.screenshots.map((shot, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveShot(shot)}
                  style={{
                    flex: '0 0 min(560px, 85vw)',
                    scrollSnapAlign: 'start',
                    textAlign: 'left',
                    background: '#F8FAFC',
                    border: '1.5px solid #E2E8F0',
                    borderRadius: '18px',
                    padding: '10px',
                    cursor: 'pointer',
                    transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                    boxShadow: '0 6px 18px rgba(15, 23, 42, 0.06)'
                  }}
                >
                  <div style={{
                    position: 'relative',
                    borderRadius: '12px',
                    overflow: 'hidden',
                    border: '1px solid #E2E8F0',
                    background: '#FFFFFF',
                    aspectRatio: '16 / 9'
                  }}>
                    <img
                      src={shot.src}
                      alt={shot.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top left', display: 'block' }}
                    />
                    <span style={{
                      position: 'absolute',
                      right: '10px',
                      bottom: '10px',
                      background: 'rgba(15, 23, 42, 0.78)',
                      color: '#FFFFFF',
                      borderRadius: '9999px',
                      padding: '5px 10px',
                      fontSize: '11px',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      backdropFilter: 'blur(6px)'
                    }}>
                      <Maximize2 size={11} />
                      <span>Expand</span>
                    </span>
                  </div>
                  <div style={{ padding: '10px 6px 4px 6px' }}>
                    <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--ink)' }}>{shot.title}</div>
                    {shot.caption && (
                      <div style={{ fontSize: '12px', color: 'var(--slate)', marginTop: '3px', lineHeight: 1.45 }}>
                        {shot.caption}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Interactive ROI Calculator */}
        <RoiCalculator tool={tool} />

        {/* Structured Product Breakdown */}
        <ToolBento tool={tool} />

        {/* Explore Other Tools */}
        <div data-reveal="" style={{ marginTop: '60px' }}>
          <h2 style={{ fontSize: '24px', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--ink)', marginBottom: '20px' }}>
            Explore Other Across Tools
          </h2>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: '16px'
          }}>
            {otherTools.map((t) => {
              const gradient = getToolGradient(t.slug);
              return (
                <a
                  key={t.slug}
                  href={`?tool=${t.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bento-card"
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid var(--border-light)',
                    borderRadius: '16px',
                    padding: '18px 20px',
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '14px',
                    boxShadow: 'var(--shadow-subtle)'
                  }}
                >
                  <div style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '11px',
                    background: t.logoUrl ? '#FFFFFF' : gradient.bg,
                    border: t.logoUrl ? '1px solid #E2E8F0' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '20px',
                    flexShrink: 0,
                    boxShadow: `${gradient.shadow}, inset 0 1px 0 rgba(255,255,255,0.4)`,
                    overflow: 'hidden'
                  }}>
                    {t.logoUrl ? (
                      <img src={t.logoUrl} alt={`${t.name} logo`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      t.icon
                    )}
                  </div>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--ink)' }}>{t.shortName}</div>
                    <div style={{ fontSize: '11px', color: 'var(--slate-light)' }}>{t.category}</div>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sticky Mobile Conversion Bar (Pinned at bottom on phones) */}
      <div className="tool-mobile-sticky-bar">
        <div>
          <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--ink)' }}>{tool.shortName}</div>
          <div style={{ fontSize: '11px', color: '#059669', fontWeight: 700 }}>
            {isAvailable ? 'Available Now • 100% Free' : '100% Free on Launch'}
          </div>
        </div>
        {isAvailable && tool.liveUrl ? (
          <a
            href={tool.liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-lime"
            style={{ padding: '9px 18px', fontSize: '12.5px', fontWeight: 800, textDecoration: 'none' }}
          >
            Visit {tool.shortName} ↗
          </a>
        ) : (
          <button
            onClick={() => openWaitlist(tool.slug)}
            className="btn-lime"
            style={{ padding: '9px 18px', fontSize: '12.5px', fontWeight: 800 }}
          >
            Free Access ↗
          </button>
        )}
      </div>

      {/* Screenshot Lightbox Modal */}
      {activeShot && (
        <div
          className="modal-overlay"
          onClick={() => setActiveShot(null)}
          style={{ zIndex: 120 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              padding: '16px',
              maxWidth: '1080px',
              width: '94vw',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.35)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--ink)' }}>{activeShot.title}</div>
              <button
                type="button"
                onClick={() => setActiveShot(null)}
                aria-label="Close screenshot preview"
                style={{
                  background: '#F1F5F9',
                  border: 'none',
                  borderRadius: '50%',
                  width: '34px',
                  height: '34px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#475569'
                }}
              >
                <X size={16} />
              </button>
            </div>
            <div style={{ overflow: 'auto', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
              <img
                src={activeShot.src}
                alt={activeShot.title}
                style={{ width: '100%', height: 'auto', display: 'block' }}
              />
            </div>
            {activeShot.caption && (
              <div style={{ fontSize: '13px', color: 'var(--slate)' }}>{activeShot.caption}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};


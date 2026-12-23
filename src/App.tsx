import React, { useState, useEffect } from 'react';
import { CurrencyProvider } from './context/CurrencyContext';
import { WaitlistProvider } from './context/WaitlistContext';
import { AdProvider, useAds } from './context/AdContext';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { WaitlistModal } from './components/common/WaitlistModal';
import { DesktopOnlyAlertModal } from './components/common/DesktopOnlyAlertModal';
import { AdSlotZone } from './components/ads/AdSlotZone';
import { AdPlacementToolbar } from './components/ads/AdPlacementToolbar';
import { LandingPage } from './pages/LandingPage';
import { ToolDetailPage } from './pages/ToolDetailPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { SaasOnDemandPage } from './pages/SaasOnDemandPage';
import { VipGeneratorPage } from './pages/VipGeneratorPage';
import { TOOLS } from './data/tools';
import { trackEvent } from './utils/analytics';

export const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<'landing' | 'tool' | 'admin' | 'saas-on-demand' | 'vip-access'>('landing');
  const [activeToolSlug, setActiveToolSlug] = useState<string | null>(null);

  useEffect(() => {
    const parseUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const view = params.get('view');
      const tool = params.get('tool');

      if (view === 'vip-access' || window.location.pathname === '/vip') {
        setCurrentView('vip-access');
        setActiveToolSlug(null);
        document.title = 'Get Your VIP Access — Across Early Access Code Generator';
      } else if (view === 'admin') {
        setCurrentView('admin');
        setActiveToolSlug(null);
        document.title = 'Across Founder Demand Dashboard — Real-time Analytics';
      } else if (view === 'saas-on-demand') {
        setCurrentView('saas-on-demand');
        setActiveToolSlug(null);
        document.title = 'SaaS on Demand — Request Custom Workflow Tools | Across';
      } else if (tool) {
        const found = TOOLS.find(t => t.slug === tool);
        if (found) {
          setCurrentView('tool');
          setActiveToolSlug(found.slug);
          document.title = `${found.name} — Across Early Access`;
        } else {
          setCurrentView('landing');
          setActiveToolSlug(null);
          document.title = 'Across — Streamlined SaaS Workflow Tools for Modern Teams';
        }
      } else {
        setCurrentView('landing');
        setActiveToolSlug(null);
        document.title = 'Across — Streamlined SaaS Workflow Tools for Modern Teams';
      }
    };

    parseUrl();
    const initialView = new URLSearchParams(window.location.search).get('view');
    if (initialView !== 'admin' && !sessionStorage.getItem('across_visit_tracked')) {
      sessionStorage.setItem('across_visit_tracked', '1');
      trackEvent('visit');
    }
    window.addEventListener('popstate', parseUrl);
    return () => window.removeEventListener('popstate', parseUrl);
  }, []);

  const navigateToHome = () => {
    window.history.pushState({}, '', window.location.pathname);
    setCurrentView('landing');
    setActiveToolSlug(null);
    document.title = 'Across — Streamlined SaaS Workflow Tools for Modern Teams';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToAdmin = () => {
    window.history.pushState({}, '', '?view=admin');
    setCurrentView('admin');
    setActiveToolSlug(null);
    document.title = 'Across Founder Demand Dashboard — Real-time Analytics';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeTool = activeToolSlug ? TOOLS.find(t => t.slug === activeToolSlug) : null;

  return (
    <CurrencyProvider>
      <WaitlistProvider>
        <AdProvider>
          <AppShell
            currentView={currentView}
            activeTool={activeTool || null}
            navigateToHome={navigateToHome}
            navigateToAdmin={navigateToAdmin}
          />
        </AdProvider>
      </WaitlistProvider>
    </CurrencyProvider>
  );
};

interface AppShellProps {
  currentView: 'landing' | 'tool' | 'admin' | 'saas-on-demand' | 'vip-access';
  activeTool: (typeof TOOLS)[number] | null;
  navigateToHome: () => void;
  navigateToAdmin: () => void;
}

const AppShell: React.FC<AppShellProps> = ({
  currentView,
  activeTool,
  navigateToHome,
  navigateToAdmin,
}) => {
  const { isPlacementMode, previewDevice } = useAds();
  const isPublicPage = currentView === 'landing' || currentView === 'tool' || currentView === 'saas-on-demand';
  const pageType = currentView === 'landing' ? 'landing' : currentView === 'tool' ? 'tool' : 'other';

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        maxWidth: isPlacementMode && previewDevice === 'mobile' ? '375px' : '100%',
        margin: isPlacementMode && previewDevice === 'mobile' ? '0 auto' : undefined,
        boxShadow: isPlacementMode && previewDevice === 'mobile' ? '0 0 0 1px #CBD5E1, 0 24px 60px rgba(15, 23, 42, 0.2)' : undefined,
        paddingBottom: isPlacementMode ? '90px' : undefined,
      }}
    >
      {isPublicPage && (
        <AdSlotZone slotId="above_navbar" pageType={pageType} toolSlug={activeTool?.slug} />
      )}

      {currentView !== 'vip-access' && (
        <Navbar
          currentView={currentView}
          onNavigateHome={navigateToHome}
          onNavigateAdmin={navigateToAdmin}
        />
      )}

      {isPublicPage && (
        <AdSlotZone slotId="top_strip" pageType={pageType} toolSlug={activeTool?.slug} />
      )}

      {isPublicPage && (
        <>
          <AdSlotZone slotId="left_rail" pageType={pageType} toolSlug={activeTool?.slug} />
          <AdSlotZone slotId="right_rail" pageType={pageType} toolSlug={activeTool?.slug} />
        </>
      )}

      <div style={{ flex: 1 }}>
        {currentView === 'vip-access' ? (
          <VipGeneratorPage />
        ) : currentView === 'admin' ? (
          <AdminDashboard onBackToLanding={navigateToHome} />
        ) : currentView === 'saas-on-demand' ? (
          <SaasOnDemandPage />
        ) : currentView === 'tool' && activeTool ? (
          <ToolDetailPage tool={activeTool} />
        ) : (
          <LandingPage />
        )}
      </div>

      {isPublicPage && (
        <AdSlotZone slotId="pre_footer" pageType={pageType} toolSlug={activeTool?.slug} lazy />
      )}

      {currentView !== 'vip-access' && <Footer />}
      {isPublicPage && (
        <>
          <AdSlotZone slotId="floating_corner" pageType={pageType} toolSlug={activeTool?.slug} />
          <AdSlotZone slotId="sticky_bottom" pageType={pageType} toolSlug={activeTool?.slug} />
        </>
      )}
      <WaitlistModal />
      <DesktopOnlyAlertModal />
      <AdPlacementToolbar />
    </div>
  );
};
export default App;


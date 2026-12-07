import { useState, useEffect } from 'react';

export const BREAKPOINTS = {
  smallMobileMax: 479,
  mobileMax: 767,
  tabletMax: 1023,
  laptopMax: 1439,
};

function getViewportState(width) {
  return {
    width,
    isSmallMobile: width < 480,
    isLargeMobile: width >= 480 && width < 768,
    isMobile: width < 768,
    isTablet: width >= 768 && width < 1024,
    isLaptop: width >= 1024 && width < 1440,
    isDesktop: width >= 1440,
    isCompact: width < 1024,
  };
}

export default function useViewport() {
  const [viewport, setViewport] = useState(() =>
    getViewportState(typeof window !== 'undefined' ? window.innerWidth : 1280)
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    let rafId = null;
    const handleResize = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        setViewport(getViewportState(window.innerWidth));
      });
    };

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('orientationchange', handleResize, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  return viewport;
}

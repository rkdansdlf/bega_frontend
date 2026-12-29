import { useEffect } from 'react';

import landingCriticalCss from './Landing.css?inline';
import LandingAppPreview from './LandingAppPreview';
import LandingClosing from './LandingClosing';
import LandingFeatureSection from './LandingFeatureSection';
import LandingFooter from './LandingFooter';
import LandingHero from './LandingHero';
import LandingOffseason from './LandingOffseason';
import LandingStadiumSection from './LandingStadiumSection';
import LandingStartGuide from './LandingStartGuide';
import LandingTicker from './LandingTicker';
import {
  LANDING_PRIMARY_FEATURE_COPY,
  LANDING_SECONDARY_FEATURE_COPY,
} from './landingShowcaseData';
import useLandingMotion from './useLandingMotion';
import LandingCheerVignette from './vignettes/LandingCheerVignette';
import LandingDiaryVignette from './vignettes/LandingDiaryVignette';
import LandingGameDataVignette from './vignettes/LandingGameDataVignette';
import LandingMateVignette from './vignettes/LandingMateVignette';
import LandingPredictionVignette from './vignettes/LandingPredictionVignette';
import { requestLoadTrace } from '../../utils/requestLoadTrace';

export default function Landing() {
  useLandingMotion();

  useEffect(() => {
    requestLoadTrace('Landing mount');
    return () => requestLoadTrace('Landing unmount');
  }, []);

  return (
    <main className="landing-page" data-testid="landing-page">
      <style>{landingCriticalCss}</style>
      <LandingTicker />
      <LandingHero />
      <LandingAppPreview />
      <LandingFeatureSection
        number="01"
        title={LANDING_PRIMARY_FEATURE_COPY['01'].title}
        description={LANDING_PRIMARY_FEATURE_COPY['01'].description}
        visual={<LandingGameDataVignette />}
        tone="muted"
      />
      <LandingFeatureSection
        number="02"
        title={LANDING_PRIMARY_FEATURE_COPY['02'].title}
        description={LANDING_PRIMARY_FEATURE_COPY['02'].description}
        visual={<LandingPredictionVignette />}
        visualFirst
        tone="plain"
      />
      <LandingFeatureSection
        number="03"
        title={LANDING_PRIMARY_FEATURE_COPY['03'].title}
        description={LANDING_PRIMARY_FEATURE_COPY['03'].description}
        visual={<LandingCheerVignette />}
        tone="muted"
      />
      <LandingFeatureSection
        number="04"
        title={LANDING_SECONDARY_FEATURE_COPY['04'].title}
        description={LANDING_SECONDARY_FEATURE_COPY['04'].description}
        visual={<LandingMateVignette />}
        visualFirst
        tone="plain"
      />
      <LandingStadiumSection />
      <LandingFeatureSection
        number="06"
        title={LANDING_SECONDARY_FEATURE_COPY['06'].title}
        description={LANDING_SECONDARY_FEATURE_COPY['06'].description}
        visual={<LandingDiaryVignette />}
        visualFirst
        tone="plain"
      />
      <LandingOffseason />
      <LandingStartGuide />
      <LandingClosing />
      <LandingFooter />
    </main>
  );
}

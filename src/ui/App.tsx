import { useCallback, useEffect, useState } from 'react';
import { useGameTick } from './hooks/useGameTick';
import { useGame } from '../store/gameStore';
import { prime, setHum, setMusicAge } from './audio';
import { gatherAdConsent, initAds } from '../platform/ads';
import { onBackButton } from '../platform/backButton';
import { authenticateGameCenter, submitScores } from '../platform/gameCenter';
import { leaderboardScores } from '../engine/leaderboards';
import { game } from '../store/gameStore';
import { PowerMeter } from './components/PowerMeter';
import { ResourceBar } from './components/ResourceBar';
import { SourcesPanel } from './components/SourcesPanel';
import { ResearchGraph } from './components/ResearchGraph';
import { MegaprojectPanel } from './components/MegaprojectPanel';
import { MarketPanel } from './components/MarketPanel';
import { ShopPanel } from './components/ShopPanel';
import { AscendPanel } from './components/AscendPanel';
import { PantheonPanel } from './components/PantheonPanel';
import { DataControls } from './components/DataControls';
import { AchievementsList } from './components/AchievementsList';
import { LeaderboardsButton } from './components/LeaderboardsButton';
import { BugReport } from './components/BugReport';
import { CheatPanel } from './components/CheatPanel';
import { Toasts } from './components/Toasts';
import { OfflineModal } from './components/OfflineModal';
import { AscensionOverlay } from './components/AscensionOverlay';
import { IntroOverlay, introSeen } from './components/IntroOverlay';
import { ObjectiveStrip } from './components/ObjectiveStrip';
import { Courtyard } from './components/Courtyard';
import { Popup } from './components/Popup';
import { Dock, type DockId } from './components/Dock';
import { usePresence } from './motion';
import { SoundToggle } from './components/SoundToggle';
import { HelpButton } from './components/HelpButton';
import { HelpPanel } from './components/HelpPanel';
import { ColonyPanel } from './components/ColonyPanel';
import { CrewPanel } from './components/CrewPanel';
import { Catapult, CatapultButton } from './components/Catapult';
import { hasNews, markNewsSeen, WhatsNew } from './components/WhatsNew';
import { CatIcon } from './components/icons';
import { PatronButton } from './components/PatronCard';
import { AdOfferCard } from './components/AdOfferCard';
import { TutorialLayer } from './components/TutorialLayer';
import { StrandedBanner } from './components/StrandedBanner';

const TITLES: Record<PanelId, string> = {
  sources: 'Power Sources',
  lab: 'The Lab',
  wonder: 'The Wonder',
  market: 'The Market',
  agora: 'The Agora',
  ascend: 'Ascend',
  help: 'Field Manual',
  colony: 'The Colony',
  crew: 'Managers',
};

/** Everything that opens as a sheet. Help and the Colony open from the header, managers from the courtyard. */
type PanelId = DockId | 'help' | 'colony' | 'crew';

/**
 * The home screen IS the courtyard. The HUD sits above it, the dock below, and
 * every system slides up between them as a sheet while the world carries on.
 */
export default function App() {
  useGameTick();
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [shown, leaving] = usePresence(panel);
  const close = useCallback(() => setPanel(null), []);
  const canAscend = useGame((s) => s.display.ascend.can);
  const dailyReady = useGame((s) => s.display.shop.canClaimDaily);
  const pps = useGame((s) => s.display.pps);
  const offline = useGame((s) => s.offline);
  const cinematic = useGame((s) => s.cinematic);
  const [launching, setLaunching] = useState(false);
  const [introDone, setIntroDone] = useState(introSeen);
  const [news, setNews] = useState(hasNews);
  // The away summary goes first: it's the player's own news.
  const newsOpen = news && !offline && !cinematic;
  const modalOpen = !!offline || !!cinematic || newsOpen || launching;
  // Tutorial beats never start behind anything else — docs/TUTORIAL.md.
  const tutorialBlocked = !introDone || modalOpen || (!!panel && panel !== 'sources');

  // The focus ring is for people steering by keyboard; a phone that focuses a
  // button for VoiceOver's sake shouldn't draw a box round it.
  useEffect(() => {
    const mark = (on: boolean) => () => document.documentElement.classList.toggle('keys', on);
    // A key somebody pressed, not the Escape that Android's back button stands in for.
    const on = (e: KeyboardEvent) => e.isTrusted && mark(true)();
    const off = mark(false);
    window.addEventListener('keydown', on);
    window.addEventListener('pointerdown', off);
    return () => {
      window.removeEventListener('keydown', on);
      window.removeEventListener('pointerdown', off);
    };
  }, []);

  useEffect(() => onBackButton(), []);

  useEffect(() => {
    const start = () => prime();
    window.addEventListener('pointerdown', start, { once: true });
    return () => window.removeEventListener('pointerdown', start);
  }, []);

  // Start the ad SDK at launch, not at the first ad. It reports ready before it
  // actually is, so requesting a load moments after starting it fails on real
  // hardware — see initAds(). No-ops off native.
  useEffect(() => {
    initAds();
  }, []);

  // The two system sheets a player can meet — Google's ad-consent form (only
  // in regions that require it) and Game Center's sign-in — wait for the intro,
  // so a brand-new player's first screen is the game. One after the other,
  // never stacked. No-ops off iOS.
  useEffect(() => {
    if (!introDone) return;
    void gatherAdConsent(true)
      .then(() => authenticateGameCenter())
      .then((ok) => {
        if (ok) submitScores(leaderboardScores(game), true);
      });
  }, [introDone]);
  useEffect(() => setHum(pps), [pps]);
  const tier = useGame((s) => s.display.tier);
  useEffect(() => setMusicAge(tier), [tier]);
  // Ascending should end on the new age, not on the panel you left from.
  useEffect(() => {
    if (cinematic) setPanel(null);
  }, [cinematic]);

  return (
    <div className="app-frame relative mx-auto max-w-md overflow-hidden">
      <div className="contents" {...(modalOpen ? { inert: '' } : {})}>
        {/* The world, always rendered and always animating. */}
        <Courtyard
          lifted={panel === 'sources'}
          covered={(!!panel && panel !== 'sources') || !!cinematic || newsOpen || launching}
          away={!!cinematic || newsOpen}
          idle={introDone && !panel && !modalOpen}
          onBuild={() => setPanel('sources')}
        />
        <CatapultButton onOpen={() => setPanel('crew')} />
        <PatronButton onOpen={() => setPanel('agora')} />

        <header data-hud className="safe-top absolute inset-x-0 top-0 z-20" style={{ background: 'var(--bg)' }}>
          <PowerMeter
            tools={
              <>
                <button
                  className="btn flex h-8 w-8 items-center justify-center !rounded-full"
                  onClick={() => setPanel((p) => (p === 'colony' ? null : 'colony'))}
                  aria-label="Meet the colony"
                >
                  <CatIcon size={20} />
                </button>
                <SoundToggle />
                <HelpButton onOpen={() => setPanel((p) => (p === 'help' ? null : 'help'))} />
              </>
            }
          />
          <ResourceBar />
          <ObjectiveStrip onOpen={(target) => setPanel(target === 'courtyard' ? null : target)} />
          {/* Only shows when output is actually being thrown away, and is
              itself the route to the fix — the Transmission lanes live inside
              the sources sheet. */}
          <StrandedBanner onOpen={() => setPanel('sources')} />
          <div className="meander" aria-hidden />
        </header>

        {shown && (
          <Popup key={shown} title={TITLES[shown]} onClose={close} leaving={leaving} half={shown === 'sources'}>
            {shown === 'sources' && <SourcesPanel />}
            {shown === 'help' && <HelpPanel />}
            {shown === 'colony' && <ColonyPanel />}
            {shown === 'crew' && <CrewPanel onLaunch={() => setLaunching(true)} />}
            {shown === 'lab' && <ResearchGraph />}
            {shown === 'wonder' && <MegaprojectPanel />}
            {shown === 'market' && <MarketPanel />}
            {shown === 'agora' && <ShopPanel />}
            {shown === 'ascend' && (
              <div className="cascade flex flex-col gap-3 p-3">
                <AscendPanel />
                <PantheonPanel />
                <LeaderboardsButton />
                <AchievementsList />
                <DataControls />
                <BugReport />
                <CheatPanel />
              </div>
            )}
          </Popup>
        )}

        <Dock
          active={panel === 'help' || panel === 'colony' || panel === 'crew' ? null : panel}
          onSelect={(id) => setPanel((cur) => (cur === id ? null : id))}
          badges={{ ascend: canAscend, agora: dailyReady }}
        />
      </div>

      {launching && (
        <Catapult
          onClose={(toCity) => {
            setLaunching(false);
            // Back in the courtyard, where the new manager is just arriving.
            if (toCity) setPanel(null);
          }}
        />
      )}
      <TutorialLayer blocked={tutorialBlocked} sheetOpen={panel === 'sources'} />
      <Toasts hold={modalOpen || !introDone} high={!!panel && panel !== 'sources'} />
      {/* Below the modals in the stack on purpose — an optional offer must never
          sit on top of the away summary, an ascension, or the intro. */}
      <AdOfferCard hold={!!panel || tutorialBlocked} />
      <OfflineModal />
      <AscensionOverlay />
      {newsOpen && <WhatsNew onClose={() => setNews(false)} />}
      <IntroOverlay
        onFinish={() => {
          markNewsSeen();
          setIntroDone(true);
        }}
      />
    </div>
  );
}

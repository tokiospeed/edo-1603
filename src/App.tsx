/* ------------------------------------------------------------------
   EDO 1603 — The Birth of Tokyo
   An interactive historical Japanese city.
-------------------------------------------------------------------*/

import { useCallback, useEffect, useMemo, useState } from 'react';
import { EdoWorld } from './components/EdoWorld';
import { WorldInterface } from './components/WorldInterface';
import { IntroSequence, STAGES } from './components/IntroSequence';
import { Camera } from './systems/camera';
import { AudioManager, type SoundProfile } from './systems/audio';
import { LANDMARKS } from './world/layout';
import type { Landmark, LightMode, Season } from './world/types';

export default function App() {
  const camera = useMemo(() => new Camera(), []);
  const audio = useMemo(() => new AudioManager(), []);

  const [stage, setStage] = useState(0);
  const [introDone, setIntroDone] = useState(false);
  const [season, setSeason] = useState<Season>('spring');
  const [light, setLight] = useState<LightMode>('morning');
  const [soundOn, setSoundOn] = useState(false);
  const [muted, setMuted] = useState(false);
  const [ambient, setAmbient] = useState(0.6);
  const [effects, setEffects] = useState(0.7);
  const [selected, setSelected] = useState<Landmark | null>(null);
  const [district, setDistrict] = useState('Edo Castle Town');
  const [reduced, setReduced] = useState(false);

  const phase = introDone ? 8 : Math.min(stage, 8);

  /* a small handle for deep links and automated inspection */
  useEffect(() => {
    (window as unknown as { __edo?: unknown }).__edo = { camera, audio };
  }, [camera, audio]);

  /* ----------------------- reduced motion ----------------------- */
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      setReduced(mq.matches);
      if (mq.matches) {
        setIntroDone(true);
        setStage(8);
      }
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  /* when motion is reduced there is no fly-in: the world simply
     appears, already framed on the whole city */
  useEffect(() => {
    if (!reduced) return;
    camera.fitOverview();
  }, [reduced, camera]);

  /* --------------------------- intro --------------------------- */
  useEffect(() => {
    if (introDone || reduced) return;
    const t = window.setTimeout(() => {
      if (stage >= STAGES.length - 1) {
        camera.fitOverview();
        setIntroDone(true);
      } else {
        setStage((s) => s + 1);
      }
    }, STAGES[stage].dur);
    return () => window.clearTimeout(t);
  }, [stage, introDone, reduced, camera]);

  useEffect(() => {
    if (introDone || reduced) return;
    /* the very first commit may run before the media query has been
       read, so ask it directly as well */
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const s = STAGES[stage];
    camera.flyTo(s.cam[0], s.cam[1], s.cam[2]);
  }, [stage, introDone, reduced, camera]);

  const skipIntro = useCallback(() => {
    setIntroDone(true);
    setStage(8);
    camera.fitOverview();
  }, [camera]);

  /* --------------------------- audio --------------------------- */
  useEffect(() => {
    audio.setSettings({ enabled: soundOn, muted, ambient, effects });
  }, [audio, soundOn, muted, ambient, effects]);

  useEffect(() => {
    const profile: SoundProfile =
      district === 'Edo Castle'
        ? 'castle'
        : district === 'Merchant Quarter'
          ? 'market'
          : district === 'Dōsan-bori Canal'
            ? 'canal'
            : district === 'Asakusa · Senso-ji'
              ? 'temple'
              : district === 'Outer Plain'
                ? 'rural'
                : 'overview';
    audio.setProfile(profile);
  }, [audio, district]);

  useEffect(() => {
    const id = window.setInterval(() => audio.tick(0.25, camera.zoom), 250);
    return () => window.clearInterval(id);
  }, [audio, camera]);

  useEffect(() => () => audio.dispose(), [audio]);

  /* --------------------------- keyboard --------------------------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && /input|textarea|select/i.test(target.tagName)) return;
      switch (e.key) {
        case '+':
        case '=':
          camera.zoomAt(camera.vw / 2, camera.vh / 2, 1.3);
          break;
        case '-':
        case '_':
          camera.zoomAt(camera.vw / 2, camera.vh / 2, 1 / 1.3);
          break;
        case '0':
          camera.fitOverview();
          break;
        case 'Escape':
          setSelected(null);
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [camera]);

  const handleSound = useCallback(
    async (v: boolean) => {
      setSoundOn(v);
      if (v) await audio.enable();
    },
    [audio],
  );

  const handleSelect = useCallback((id: string) => {
    const lm = LANDMARKS.find((l) => l.id === id) ?? null;
    setSelected(lm);
    if (lm) camera.flyTo(lm.x, lm.y, lm.zoom);
  }, [camera]);

  return (
    <div className={`app ${introDone ? '' : 'is-intro'}`} data-season={season} data-light={light}>
      <EdoWorld
        season={season}
        light={light}
        phase={phase}
        reduced={reduced}
        camera={camera}
        onDistrict={setDistrict}
        onPick={handleSelect}
      />

      <WorldInterface
        season={season}
        light={light}
        district={district}
        selected={selected}
        soundOn={soundOn}
        muted={muted}
        ambient={ambient}
        effects={effects}
        camera={camera}
        onSeason={setSeason}
        onLight={setLight}
        onSound={handleSound}
        onMute={setMuted}
        onAmbient={setAmbient}
        onEffects={setEffects}
        onSelect={setSelected}
      />

      {!introDone && <IntroSequence stage={stage} onSkip={skipIntro} />}
    </div>
  );
}

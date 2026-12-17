import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStore, app } from '../store';
import { LoadingScreen } from './Loading';
import { Menu } from './Menu';
import { loadGameScreen } from './lazy';

const GameScreen = lazy(() => loadGameScreen().then(m => ({ default: m.GameScreen })));
const videoRoot = import.meta.env.BASE_URL + 'videos/';

export function App() {
  const screen = useStore(app, s => s.screen);
  const inGame = screen !== 'menu';
  const [intro, setIntro] = useState(false);
  const [firstFrame, setFirstFrame] = useState(false);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const menuVideo = useRef<HTMLVideoElement>(null);
  const introVideo = useRef<HTMLVideoElement>(null);

  useLayoutEffect(() => {
    setFirstFrame(false);
    setIntro(inGame);
  }, [inGame]);

  useEffect(() => {
    const video = menuVideo.current!;
    if (inGame && (!intro || firstFrame)) {
      video.pause();
      return;
    }
    video.volume = 0.2;
    let active = true;
    void video.play().catch(error => {
      if (!active || error.name !== 'NotAllowedError') return;
      setSoundBlocked(true);
      video.muted = true;
      void video.play().catch(() => {});
    });
    const enableSound = () => {
      video.muted = false;
      void video.play().then(() => setSoundBlocked(false)).catch(() => { video.muted = true; });
    };
    window.addEventListener('pointerdown', enableSound, { once: true });
    window.addEventListener('keydown', enableSound, { once: true });
    return () => {
      active = false;
      window.removeEventListener('pointerdown', enableSound);
      window.removeEventListener('keydown', enableSound);
    };
  }, [inGame, intro, firstFrame]);

  useEffect(() => {
    if (!intro) return;
    const video = introVideo.current!;
    video.currentTime = 0;
    video.volume = 0.2;
    void video.play().catch(() => {
      video.muted = true;
      void video.play().catch(() => setIntro(false));
    });
    let time = -1;
    let stalled = 0;
    const timer = window.setInterval(() => {
      if (document.hidden || video.currentTime !== time) stalled = 0;
      else if (++stalled >= 6) setIntro(false);
      time = video.currentTime;
    }, 1000);
    return () => {
      window.clearInterval(timer);
      video.pause();
    };
  }, [intro]);

  return <>
    <div className={'menu-bg video-backdrop' + (inGame && intro && !firstFrame ? ' video-bridge' : '')}
      hidden={inGame && (!intro || firstFrame)}>
      <video ref={menuVideo} src={videoRoot + 'menu.mp4'} loop playsInline preload="auto" aria-hidden="true" />
    </div>
    {inGame ? (
      <Suspense fallback={intro ? null : <LoadingScreen title="Abrindo a mesa…" />}>
        <GameScreen intro={intro} playIntro={() => setIntro(true)} />
      </Suspense>
    ) : <Menu />}
    {!inGame && soundBlocked && <button className="menu-sound" onClick={() => {
      const video = menuVideo.current!;
      video.muted = false;
      void video.play().then(() => setSoundBlocked(false)).catch(() => { video.muted = true; });
    }}>Ativar som</button>}
    <div className={'intro-video video-backdrop' + (intro && firstFrame ? ' playing' : '')}
      inert={!intro} aria-hidden="true">
      <video ref={introVideo} src={videoRoot + 'entrada.mp4'} playsInline preload="auto"
        onPlaying={() => setFirstFrame(true)} onEnded={() => setIntro(false)} onError={() => setIntro(false)} />
    </div>
  </>;
}

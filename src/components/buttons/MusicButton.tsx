import { useCallback, useEffect, useState } from 'react';
import volumeImg from '../../../assets/volume.svg';
import { sound } from '@pixi/sound';
import { toast } from 'react-toastify';
import Button from './Button';
import { useQuery } from 'convex/react';
import { api } from '../../../convex/_generated/api';
import { assetUrl } from '../../assetUrl.ts';

const ALIAS = 'background';

export default function MusicButton() {
  const musicUrl = useQuery(api.music.getBackgroundMusic);
  const [isPlaying, setPlaying] = useState(false);

  useEffect(() => {
    if (!musicUrl || sound.exists(ALIAS)) {
      return;
    }
    sound.add(ALIAS, assetUrl(musicUrl)).loop = true;
  }, [musicUrl]);

  const flipSwitch = useCallback(() => {
    if (isPlaying) {
      sound.stop(ALIAS);
      setPlaying(false);
      return;
    }
    if (!sound.exists(ALIAS)) {
      toast.error('背景音乐还在加载，请稍后再试。');
      return;
    }
    // The shared AudioContext is created at module load, before any user
    // gesture, so browsers start it suspended. Resume it synchronously inside
    // the click/tap handler or playback stays blocked on mobile.
    const context = sound.context.audioContext;
    if (context && context.state === 'suspended') {
      void context.resume();
    }
    // sound.play resolves only after the track has loaded and decoded, so flip
    // the label first; otherwise the button looks dead for seconds on first tap.
    setPlaying(true);
    Promise.resolve(sound.play(ALIAS)).catch((e: unknown) => {
      setPlaying(false);
      toast.error(`无法播放背景音乐：${e instanceof Error ? e.message : String(e)}`);
    });
  }, [isPlaying]);

  const handleKeyPress = useCallback(
    (event: { key: string }) => {
      if (event.key === 'm' || event.key === 'M') {
        flipSwitch();
      }
    },
    [flipSwitch],
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [handleKeyPress]);

  return (
    <>
      <Button
        onClick={flipSwitch}
        title="播放 AI 生成的音乐（按 m 键播放/静音）"
        imgUrl={volumeImg}
      >
        {isPlaying ? '静音' : '音乐'}
      </Button>
    </>
  );
}

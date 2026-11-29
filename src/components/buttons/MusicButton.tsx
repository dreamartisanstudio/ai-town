import { useCallback, useEffect, useState } from 'react';
import volumeImg from '../../../assets/volume.svg';
import { sound } from '@pixi/sound';
import { toast } from 'react-toastify';
import Button from './Button';
import { useQuery } from 'convex/react';
import { api } from '../../../convex/_generated/api';
import { assetUrl } from '../../assetUrl.ts';

export default function MusicButton() {
  const musicUrl = useQuery(api.music.getBackgroundMusic);
  const [isPlaying, setPlaying] = useState(false);

  useEffect(() => {
    if (musicUrl) {
      sound.add('background', assetUrl(musicUrl)).loop = true;
    }
  }, [musicUrl]);

  const flipSwitch = async () => {
    if (isPlaying) {
      sound.stop('background');
      setPlaying(false);
      return;
    }
    if (!musicUrl || !sound.exists('background')) {
      toast.error('音乐还没有加载好，请稍后再试。');
      return;
    }
    try {
      await sound.play('background');
      setPlaying(true);
    } catch (e: any) {
      toast.error(`音乐播放失败：${e?.message ?? e}`);
    }
  };

  const handleKeyPress = useCallback(
    (event: { key: string }) => {
      if (event.key === 'm' || event.key === 'M') {
        void flipSwitch();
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
        onClick={() => void flipSwitch()}
        title="播放 AI 生成的音乐（按 m 键播放/静音）"
        imgUrl={volumeImg}
      >
        {isPlaying ? '静音' : '音乐'}
      </Button>
    </>
  );
}

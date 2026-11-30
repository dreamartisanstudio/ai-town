import { useMutation, useQuery } from 'convex/react';
import { toast } from 'react-toastify';
import { api } from '../../convex/_generated/api';
import Button from './buttons/Button';
import { assetUrl } from '../assetUrl.ts';

export default function FreezeButton() {
  const stopAllowed = useQuery(api.testing.stopAllowed) ?? false;
  const defaultWorld = useQuery(api.world.defaultWorldStatus);

  const frozen = defaultWorld?.status === 'stoppedByDeveloper';

  const unfreeze = useMutation(api.testing.resume);
  const freeze = useMutation(api.testing.stop);

  const flipSwitch = async () => {
    try {
      if (frozen) {
        console.log('Unfreezing');
        await unfreeze();
        return;
      }
      // Freezing halts the engine, so joining and conversations stop working
      // until someone unfreezes. Confirm before taking the whole town down.
      if (
        !window.confirm(
          '冻结会暂停整个小镇：AI 角色停止活动，别人也无法加入或发起对话。确定要冻结吗？',
        )
      ) {
        return;
      }
      console.log('Freezing');
      await freeze();
    } catch (e: unknown) {
      toast.error(`操作失败：${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return !stopAllowed ? null : (
    <>
      <Button
        onClick={flipSwitch}
        title="冻结世界时，AI 角色需要一些时间来处理完手头的事情，然后才会停止活动。"
        imgUrl={assetUrl('/assets/star.svg')}
      >
        {frozen ? '解冻' : '冻结'}
      </Button>
    </>
  );
}

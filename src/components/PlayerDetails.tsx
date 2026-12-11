import { useQuery } from 'convex/react';
import { useEffect } from 'react';
import { api } from '../../convex/_generated/api';
import { Id } from '../../convex/_generated/dataModel';
import closeImg from '../../assets/close.svg';
import { SelectElement } from './Player';
import { Messages } from './Messages';
import { toastOnError } from '../toasts';
import { toast } from 'react-toastify';
import { useSendInput } from '../hooks/sendInput';
import { Player } from '../../convex/aiTown/player';
import { GameId } from '../../convex/aiTown/ids';
import { ServerGame } from '../hooks/serverGame';
import { inviteAvailability, resolveSelectedPlayerId } from './playerSelection';

export default function PlayerDetails({
  worldId,
  engineId,
  game,
  playerId,
  setSelectedElement,
  scrollViewRef,
  onClose,
}: {
  worldId: Id<'worlds'>;
  engineId: Id<'engines'>;
  game: ServerGame;
  playerId?: GameId<'players'>;
  setSelectedElement: SelectElement;
  scrollViewRef: React.RefObject<HTMLDivElement>;
  onClose?: () => void;
}) {
  const humanTokenIdentifier = useQuery(api.world.userStatus, { worldId });
  const worldStatus = useQuery(api.world.defaultWorldStatus);

  // A frozen (developer-stopped) world has no running engine, so conversation
  // inputs are queued and never handled. Fail fast with an explanation.
  const ensureWorldRunning = () => {
    if (worldStatus?.status === 'stoppedByDeveloper') {
      toast.error('世界已暂停（冻结中），暂时无法对话，请先点击「解冻」。');
      return false;
    }
    return true;
  };

  const players = [...game.world.players.values()];
  const humanPlayer = players.find((p) => p.human === humanTokenIdentifier);
  const humanConversation = humanPlayer ? game.world.playerConversation(humanPlayer) : undefined;
  // An explicit tap on a character always wins. Only fall back to the
  // conversation partner when nothing is selected, so an incoming invite still
  // surfaces its accept/reject controls without swallowing later taps (DRE-253).
  const conversationPartnerIds =
    humanPlayer && humanConversation
      ? [...humanConversation.participants.keys()].filter((p) => p !== humanPlayer.id)
      : [];
  playerId = resolveSelectedPlayerId(playerId, humanPlayer?.id, conversationPartnerIds);

  const player = playerId && game.world.players.get(playerId);
  const playerConversation = player && game.world.playerConversation(player);

  const previousConversation = useQuery(
    api.world.previousConversation,
    playerId ? { worldId, playerId } : 'skip',
  );

  const playerDescription = playerId && game.playerDescriptions.get(playerId);

  // Selecting a different agent should reveal their card from the top, which
  // matters on phones where the panel is a small scrollable strip.
  useEffect(() => {
    scrollViewRef.current?.scrollTo({ top: 0 });
  }, [playerId]);

  const startConversation = useSendInput(engineId, 'startConversation');
  const acceptInvite = useSendInput(engineId, 'acceptInvite');
  const rejectInvite = useSendInput(engineId, 'rejectInvite');
  const leaveConversation = useSendInput(engineId, 'leaveConversation');

  if (!playerId) {
    return (
      <div className="h-full text-xl flex text-center items-center p-4">
        点击地图上的角色即可查看聊天记录。
      </div>
    );
  }
  if (!player) {
    return null;
  }
  const isMe = humanPlayer && player.id === humanPlayer.id;
  const sameConversation =
    !isMe &&
    humanPlayer &&
    humanConversation &&
    playerConversation &&
    humanConversation.id === playerConversation.id;
  // NPCs are usually busy with their own conversations, so "free" is a bad
  // gate for inviting: a busy NPC is invitable and the invite ends that
  // conversation first. Only a chat with another human is left alone.
  const playerConversationPartnerIds =
    playerConversation && player
      ? [...playerConversation.participants.keys()].filter((id) => id !== player.id)
      : [];
  const invite = inviteAvailability({
    isMe: !!isMe,
    sameConversation: !!sameConversation,
    partnerIds: playerConversationPartnerIds,
    isHumanPlayer: (id) => !!game.world.players.get(id)?.human,
  });
  const canInvite = !!(humanPlayer && invite.canInvite);
  const targetBusyWithNpc = canInvite && !!playerConversation;

  const humanStatus =
    humanPlayer && humanConversation && humanConversation.participants.get(humanPlayer.id)?.status;
  const playerStatus = playerConversation && playerConversation.participants.get(playerId)?.status;

  const haveInvite = sameConversation && humanStatus?.kind === 'invited';
  const waitingForAccept =
    sameConversation && playerConversation.participants.get(playerId)?.status.kind === 'invited';
  const waitingForNearby =
    sameConversation && playerStatus?.kind === 'walkingOver' && humanStatus?.kind === 'walkingOver';

  const inConversationWithMe =
    sameConversation &&
    playerStatus?.kind === 'participating' &&
    humanStatus?.kind === 'participating';

  const onStartConversation = async () => {
    if (!humanPlayer || !playerId || !ensureWorldRunning()) {
      return;
    }
    const invitee = playerId;
    console.log(`Starting conversation`);
    // Conversation.start rejects when either participant is already in a
    // conversation, and a pending invite counts. End ours first so tapping a
    // new character always starts a fresh conversation with them.
    if (humanConversation && !sameConversation) {
      await toastOnError(
        leaveConversation({
          playerId: humanPlayer.id,
          conversationId: humanConversation.id,
        }),
      );
    }
    // The invitee may be busy talking to another NPC. End that conversation
    // too (never another human's: inviteAvailability blocks those) so clicking
    // any character can start a conversation instead of silently doing nothing.
    if (playerConversation && !sameConversation) {
      await toastOnError(
        leaveConversation({
          playerId: invitee,
          conversationId: playerConversation.id,
        }),
      );
    }
    await toastOnError(startConversation({ playerId: humanPlayer.id, invitee }));
  };
  const onAcceptInvite = async () => {
    if (!humanPlayer || !humanConversation || !playerId || !ensureWorldRunning()) {
      return;
    }
    await toastOnError(
      acceptInvite({
        playerId: humanPlayer.id,
        conversationId: humanConversation.id,
      }),
    );
  };
  const onRejectInvite = async () => {
    if (!humanPlayer || !humanConversation || !ensureWorldRunning()) {
      return;
    }
    await toastOnError(
      rejectInvite({
        playerId: humanPlayer.id,
        conversationId: humanConversation.id,
      }),
    );
  };
  const onLeaveConversation = async () => {
    if (!humanPlayer || !inConversationWithMe || !humanConversation || !ensureWorldRunning()) {
      return;
    }
    await toastOnError(
      leaveConversation({
        playerId: humanPlayer.id,
        conversationId: humanConversation.id,
      }),
    );
  };
  // const pendingSuffix = (inputName: string) =>
  //   [...inflightInputs.values()].find((i) => i.name === inputName) ? ' opacity-50' : '';

  const pendingSuffix = (s: string) => '';
  return (
    <>
      <div className="flex gap-4">
        <div className="box w-3/4 sm:w-full mr-auto">
          <h2 className="bg-brown-700 p-2 font-display text-2xl sm:text-4xl tracking-wider shadow-solid text-center">
            {playerDescription?.name}
          </h2>
        </div>
        <a
          className="button text-white shadow-solid text-2xl cursor-pointer pointer-events-auto"
          onClick={() => {
            setSelectedElement(undefined);
            onClose?.();
          }}
        >
          <h2 className="h-full bg-clay-700">
            <img className="w-4 h-4 sm:w-5 sm:h-5" src={closeImg} />
          </h2>
        </a>
      </div>
      {canInvite && (
        <>
          <a
            className={
              'mt-6 button text-white shadow-solid text-xl cursor-pointer pointer-events-auto' +
              pendingSuffix('startConversation')
            }
            onClick={onStartConversation}
          >
            <div className="h-full bg-clay-700 text-center">
              <span>开始对话</span>
            </div>
          </a>
          {targetBusyWithNpc && (
            <p className="mt-2 text-sm text-center opacity-80">
              对方正在和其他角色交谈，开始对话会先结束那段对话。
            </p>
          )}
        </>
      )}
      {humanPlayer && invite.reason === 'human-partner' && (
        <p className="mt-4 text-sm text-center opacity-80">
          对方正在和其他玩家交谈，暂时无法邀请。
        </p>
      )}
      {waitingForAccept && (
        <a className="mt-6 button text-white shadow-solid text-xl cursor-pointer pointer-events-auto opacity-50">
          <div className="h-full bg-clay-700 text-center">
            <span>等待对方接受…</span>
          </div>
        </a>
      )}
      {waitingForNearby && (
        <a className="mt-6 button text-white shadow-solid text-xl cursor-pointer pointer-events-auto opacity-50">
          <div className="h-full bg-clay-700 text-center">
            <span>正在走过来…</span>
          </div>
        </a>
      )}
      {inConversationWithMe && (
        <a
          className={
            'mt-6 button text-white shadow-solid text-xl cursor-pointer pointer-events-auto' +
            pendingSuffix('leaveConversation')
          }
          onClick={onLeaveConversation}
        >
          <div className="h-full bg-clay-700 text-center">
            <span>结束对话</span>
          </div>
        </a>
      )}
      {haveInvite && (
        <>
          <a
            className={
              'mt-6 button text-white shadow-solid text-xl cursor-pointer pointer-events-auto' +
              pendingSuffix('acceptInvite')
            }
            onClick={onAcceptInvite}
          >
            <div className="h-full bg-clay-700 text-center">
              <span>接受</span>
            </div>
          </a>
          <a
            className={
              'mt-6 button text-white shadow-solid text-xl cursor-pointer pointer-events-auto' +
              pendingSuffix('rejectInvite')
            }
            onClick={onRejectInvite}
          >
            <div className="h-full bg-clay-700 text-center">
              <span>拒绝</span>
            </div>
          </a>
        </>
      )}
      {!playerConversation && player.activity && player.activity.until > Date.now() && (
        <div className="box flex-grow mt-6">
          <h2 className="bg-brown-700 text-base sm:text-lg text-center">
            {player.activity.description}
          </h2>
        </div>
      )}
      <div className="desc my-6">
        <p className="leading-tight -m-4 bg-brown-700 text-base sm:text-sm">
          {!isMe && playerDescription?.description}
          {isMe && <i>这就是你！</i>}
          {!isMe && inConversationWithMe && (
            <>
              <br />
              <br />(<i>正在和你交谈！</i>)
            </>
          )}
        </p>
      </div>
      {!isMe && playerConversation && playerStatus?.kind === 'participating' && (
        <Messages
          worldId={worldId}
          engineId={engineId}
          inConversationWithMe={inConversationWithMe ?? false}
          conversation={{ kind: 'active', doc: playerConversation }}
          humanPlayer={humanPlayer}
          scrollViewRef={scrollViewRef}
        />
      )}
      {!playerConversation && previousConversation && (
        <>
          <div className="box flex-grow">
            <h2 className="bg-brown-700 text-lg text-center">上一次对话</h2>
          </div>
          <Messages
            worldId={worldId}
            engineId={engineId}
            inConversationWithMe={false}
            conversation={{ kind: 'archived', doc: previousConversation }}
            humanPlayer={humanPlayer}
            scrollViewRef={scrollViewRef}
          />
        </>
      )}
    </>
  );
}

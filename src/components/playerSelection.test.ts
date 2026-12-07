import { GameId } from '../../convex/aiTown/ids';
import { inviteAvailability, resolveSelectedPlayerId } from './playerSelection';

const player = (id: string) => id as GameId<'players'>;
const me = player('p:me');
const alice = player('p:alice');
const bob = player('p:bob');

describe('resolveSelectedPlayerId', () => {
  it('honors an explicit selection even while in a conversation', () => {
    expect(resolveSelectedPlayerId(bob, me, [alice])).toBe(bob);
  });

  it('falls back to the conversation partner when nothing is selected', () => {
    expect(resolveSelectedPlayerId(undefined, me, [alice])).toBe(alice);
  });

  it('returns undefined when there is nothing to select', () => {
    expect(resolveSelectedPlayerId(undefined, me, [])).toBeUndefined();
    expect(resolveSelectedPlayerId(undefined, undefined, [alice])).toBeUndefined();
  });
});

describe('inviteAvailability', () => {
  const noHumans = () => false;
  const allHumans = () => true;

  it('allows inviting a free character', () => {
    expect(
      inviteAvailability({ isMe: false, sameConversation: false, partnerIds: [], isHumanPlayer: noHumans }),
    ).toEqual({ canInvite: true, reason: null });
  });

  it('allows inviting a character busy talking to other NPCs', () => {
    expect(
      inviteAvailability({
        isMe: false,
        sameConversation: false,
        partnerIds: [bob],
        isHumanPlayer: noHumans,
      }),
    ).toEqual({ canInvite: true, reason: null });
  });

  it('never invites yourself or the current conversation partner', () => {
    expect(
      inviteAvailability({ isMe: true, sameConversation: false, partnerIds: [], isHumanPlayer: noHumans }),
    ).toEqual({ canInvite: false, reason: 'self' });
    expect(
      inviteAvailability({
        isMe: false,
        sameConversation: true,
        partnerIds: [alice],
        isHumanPlayer: noHumans,
      }),
    ).toEqual({ canInvite: false, reason: 'same-conversation' });
  });

  it('does not interrupt a conversation with another human', () => {
    expect(
      inviteAvailability({
        isMe: false,
        sameConversation: false,
        partnerIds: [alice],
        isHumanPlayer: allHumans,
      }),
    ).toEqual({ canInvite: false, reason: 'human-partner' });
  });
});

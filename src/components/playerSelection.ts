import { GameId } from '../../convex/aiTown/ids';

// An explicit selection always wins. The conversation partner is used only as
// the default when nothing is selected, so an incoming invite can show its
// accept/reject controls without swallowing taps on other characters (DRE-253).
export function resolveSelectedPlayerId(
  selectedPlayerId: GameId<'players'> | undefined,
  humanPlayerId: GameId<'players'> | undefined,
  conversationPartnerIds: GameId<'players'>[],
): GameId<'players'> | undefined {
  if (selectedPlayerId) {
    return selectedPlayerId;
  }
  if (!humanPlayerId || conversationPartnerIds.length === 0) {
    return undefined;
  }
  return conversationPartnerIds[0];
}

export type InviteBlockReason = 'self' | 'same-conversation' | 'human-partner';

// Inviting used to require the target to be completely free. Production NPCs
// are almost always in autonomous NPC-to-NPC conversations, so clicking them
// showed a profile with no action and felt broken (DRE-253). A target chatting
// with other NPCs is now invitable: the invite ends that conversation first.
// A chat with another human is never interrupted.
export function inviteAvailability({
  isMe,
  sameConversation,
  partnerIds,
  isHumanPlayer,
}: {
  isMe: boolean;
  sameConversation: boolean;
  partnerIds: GameId<'players'>[];
  isHumanPlayer: (id: GameId<'players'>) => boolean;
}): { canInvite: boolean; reason: InviteBlockReason | null } {
  if (isMe) {
    return { canInvite: false, reason: 'self' };
  }
  if (sameConversation) {
    return { canInvite: false, reason: 'same-conversation' };
  }
  if (partnerIds.some((id) => isHumanPlayer(id))) {
    return { canInvite: false, reason: 'human-partner' };
  }
  return { canInvite: true, reason: null };
}

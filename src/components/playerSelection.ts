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

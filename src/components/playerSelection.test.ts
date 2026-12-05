import { GameId } from '../../convex/aiTown/ids';
import { resolveSelectedPlayerId } from './playerSelection';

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

import * as PIXI from 'pixi.js';
import { useApp } from '@pixi/react';
import { Player, SelectElement } from './Player.tsx';
import { useEffect, useRef, useState } from 'react';
import { PixiStaticMap } from './PixiStaticMap.tsx';
import PixiViewport from './PixiViewport.tsx';
import { Viewport } from 'pixi-viewport';
import { Id } from '../../convex/_generated/dataModel';
import { useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api.js';
import { useSendInput } from '../hooks/sendInput.ts';
import { toastOnError } from '../toasts.ts';
import { toast } from 'react-toastify';
import { DebugPath } from './DebugPath.tsx';
import { PositionIndicator } from './PositionIndicator.tsx';
import { SHOW_DEBUG_UI } from './Game.tsx';
import { ServerGame } from '../hooks/serverGame.ts';

export const PixiGame = (props: {
  worldId: Id<'worlds'>;
  engineId: Id<'engines'>;
  game: ServerGame;
  historicalTime: number | undefined;
  width: number;
  height: number;
  setSelectedElement: SelectElement;
}) => {
  // PIXI setup.
  const pixiApp = useApp();
  const viewportRef = useRef<Viewport | undefined>();

  const humanTokenIdentifier = useQuery(api.world.userStatus, { worldId: props.worldId }) ?? null;
  const humanPlayerId = [...props.game.world.players.values()].find(
    (p) => p.human === humanTokenIdentifier,
  )?.id;

  const worldStatus = useQuery(api.world.defaultWorldStatus);
  const moveTo = useSendInput(props.engineId, 'moveTo');

  // Interaction for clicking/tapping on the world to navigate. Tracks the
  // active pointers so a two-finger pinch never turns into a walk command.
  const dragStart = useRef<{ screenX: number; screenY: number; pointerId: number } | null>(null);
  const activePointers = useRef(new Set<number>());
  const isPinching = useRef(false);

  const onMapPointerDown = (e: any) => {
    // https://pixijs.download/dev/docs/PIXI.FederatedPointerEvent.html
    activePointers.current.add(e.pointerId);
    if (activePointers.current.size > 1) {
      isPinching.current = true;
      dragStart.current = null;
      return;
    }
    dragStart.current = { screenX: e.screenX, screenY: e.screenY, pointerId: e.pointerId };
  };
  const onMapPointerEnd = (e: any) => {
    activePointers.current.delete(e.pointerId);
    if (activePointers.current.size === 0) {
      isPinching.current = false;
    }
  };

  const [lastDestination, setLastDestination] = useState<{
    x: number;
    y: number;
    t: number;
  } | null>(null);
  const onMapPointerUp = async (e: any) => {
    const wasPinching = isPinching.current;
    const start = dragStart.current;
    onMapPointerEnd(e);
    dragStart.current = null;
    if (!start || wasPinching || start.pointerId !== e.pointerId) {
      return;
    }
    const [dx, dy] = [start.screenX - e.screenX, start.screenY - e.screenY];
    const dist = Math.sqrt(dx * dx + dy * dy);
    const tapSlop = e.pointerType === 'touch' ? 16 : 10;
    if (dist > tapSlop) {
      console.log(`Skipping navigation on drag event (${dist}px)`);
      return;
    }
    if (!humanPlayerId) {
      return;
    }
    if (worldStatus?.status === 'stoppedByDeveloper') {
      toast.error('世界已暂停（冻结中），暂时无法移动，请先点击顶部「解冻」。');
      return;
    }
    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }
    const gameSpacePx = viewport.toWorld(e.screenX, e.screenY);
    const tileDim = props.game.worldMap.tileDim;
    const gameSpaceTiles = {
      x: gameSpacePx.x / tileDim,
      y: gameSpacePx.y / tileDim,
    };
    setLastDestination({ t: Date.now(), ...gameSpaceTiles });
    const roundedTiles = {
      x: Math.floor(gameSpaceTiles.x),
      y: Math.floor(gameSpaceTiles.y),
    };
    console.log(`Moving to ${JSON.stringify(roundedTiles)}`);
    await toastOnError(moveTo({ playerId: humanPlayerId, destination: roundedTiles }));
  };
  const { width, height, tileDim } = props.game.worldMap;
  const players = [...props.game.world.players.values()];

  // Zoom on the user’s avatar when it is created
  useEffect(() => {
    if (!viewportRef.current || humanPlayerId === undefined) return;

    const humanPlayer = props.game.world.players.get(humanPlayerId)!;
    viewportRef.current.animate({
      position: new PIXI.Point(humanPlayer.position.x * tileDim, humanPlayer.position.y * tileDim),
      scale: 1.5,
    });
  }, [humanPlayerId]);

  return (
    <PixiViewport
      app={pixiApp}
      screenWidth={props.width}
      screenHeight={props.height}
      worldWidth={width * tileDim}
      worldHeight={height * tileDim}
      viewportRef={viewportRef}
    >
      <PixiStaticMap
        map={props.game.worldMap}
        onpointerup={onMapPointerUp}
        onpointerdown={onMapPointerDown}
        onpointerupoutside={onMapPointerEnd}
        onpointercancel={onMapPointerEnd}
      />
      {players.map(
        (p) =>
          // Only show the path for the human player in non-debug mode.
          (SHOW_DEBUG_UI || p.id === humanPlayerId) && (
            <DebugPath key={`path-${p.id}`} player={p} tileDim={tileDim} />
          ),
      )}
      {lastDestination && <PositionIndicator destination={lastDestination} tileDim={tileDim} />}
      {players.map((p) => (
        <Player
          key={`player-${p.id}`}
          game={props.game}
          player={p}
          isViewer={p.id === humanPlayerId}
          onClick={props.setSelectedElement}
          historicalTime={props.historicalTime}
        />
      ))}
    </PixiViewport>
  );
};
export default PixiGame;

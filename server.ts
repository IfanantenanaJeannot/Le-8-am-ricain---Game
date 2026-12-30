import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import {
  announceCarte,
  buildClientView,
  chooseSuit,
  createInitialGameState,
  createPlayer,
  drawCardAction,
  handleTurnTimeout,
  passTurn,
  playCard,
  skipDisconnectedTurn,
  startRound,
  toPublicPlayer,
} from './src/game/engine.ts';
import { decideAIMove } from './src/game/ai.ts';
import {
  normalizeTurnTime,
  type AIDifficulty,
  type ChatMessage,
  type GameConfig,
  type GameState,
  type RoomInfo,
  type Suit,
} from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ROOM_IDLE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const AI_NAMES = ['Lucie (IA)', 'Henri (IA)', 'Camille (IA)', 'Théo (IA)'];

interface Room {
  code: string;
  state: GameState;
  chat: ChatMessage[];
  lastActivity: number;
  socketToPlayerId: Map<string, string>;
  playerIdToSocketId: Map<string, string>;
  aiTimer: NodeJS.Timeout | null;
  turnTimer: NodeJS.Timeout | null;
  turnDeadlineMs: number | null;
  turnKey: string | null;
}

const rooms = new Map<string, Room>();

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, maxLen);
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 100; attempt += 1) {
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function isValidSuit(val: unknown): val is Suit {
  return val === 'spades' || val === 'hearts' || val === 'diamonds' || val === 'clubs';
}

function createRoomInfo(room: Room): RoomInfo {
  const host = room.state.players.find((p) => p.isHost);
  return {
    code: room.code,
    config: { ...room.state.config },
    players: room.state.players.map(toPublicPlayer),
    chat: room.chat.slice(-40),
    inGame: room.state.phase !== 'LOBBY',
    hostId: host?.id ?? null,
  };
}

function addSystemChat(room: Room, text: string): void {
  room.chat.push({
    id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    senderName: 'Table',
    text,
    timestamp: Date.now(),
    isSystem: true,
  });
  if (room.chat.length > 60) {
    room.chat = room.chat.slice(-60);
  }
}

function getTurnKey(state: GameState): string | null {
  if (state.phase === 'AWAITING_SUIT') {
    return `SUIT|${state.roundNumber}|${state.awaitingSuitPlayerId ?? ''}|${state.discardPile.length}`;
  }
  if (state.phase === 'PLAYING') {
    const cur = state.players[state.currentPlayerIndex];
    return `PLAY|${state.roundNumber}|${cur?.id ?? ''}|${state.discardPile.length}|${state.hasDrawnThisTurn ? 1 : 0}|${state.pendingEffect}`;
  }
  return null;
}

function clearTurnTimer(room: Room): void {
  if (room.turnTimer) {
    clearTimeout(room.turnTimer);
    room.turnTimer = null;
  }
  room.turnDeadlineMs = null;
  room.turnKey = null;
}

function emitRoomState(io: SocketIOServer, room: Room, sound?: string): void {
  room.lastActivity = Date.now();
  const info = createRoomInfo(room);
  io.to(room.code).emit('room:update', info);

  if (room.state.phase !== 'LOBBY') {
    const remainingMs =
      room.turnDeadlineMs !== null
        ? Math.max(0, room.turnDeadlineMs - Date.now())
        : null;
    for (const player of room.state.players) {
      const sockId = room.playerIdToSocketId.get(player.id);
      if (sockId) {
        const view = buildClientView(room.state, player.id);
        view.turnRemainingMs = remainingMs;
        io.to(sockId).emit('game:state', { view, sound });
      }
    }
  }
}

function clearAiTimer(room: Room): void {
  if (room.aiTimer) {
    clearTimeout(room.aiTimer);
    room.aiTimer = null;
  }
}

function syncTurnTimer(io: SocketIOServer, room: Room): void {
  const st = room.state;
  const limitSec = st.config.turnTimeSeconds;
  const nextKey = getTurnKey(st);

  if (!limitSec || limitSec <= 0 || !nextKey) {
    clearTurnTimer(room);
    return;
  }

  const activePlayer =
    st.phase === 'AWAITING_SUIT'
      ? st.players.find((p) => p.id === st.awaitingSuitPlayerId)
      : st.players[st.currentPlayerIndex];

  if (!activePlayer || activePlayer.isAI || !activePlayer.isConnected) {
    clearTurnTimer(room);
    return;
  }

  if (room.turnKey === nextKey && room.turnDeadlineMs !== null) {
    return;
  }

  clearTurnTimer(room);
  room.turnKey = nextKey;
  room.turnDeadlineMs = Date.now() + limitSec * 1000;
  const expectedPlayerId = activePlayer.id;

  room.turnTimer = setTimeout(() => {
    room.turnTimer = null;
    room.turnDeadlineMs = null;
    room.turnKey = null;
    const res = handleTurnTimeout(room.state, expectedPlayerId);
    if (res.ok) {
      room.state = res.state;
      scheduleAiTurnIfNeeded(io, room);
      emitRoomState(io, room, res.sound);
    }
  }, limitSec * 1000);
}

function scheduleAiTurnIfNeeded(io: SocketIOServer, room: Room): void {
  clearAiTimer(room);
  syncTurnTimer(io, room);
  const st = room.state;

  if (st.phase === 'AWAITING_SUIT') {
    const waiting = st.players.find((p) => p.id === st.awaitingSuitPlayerId);
    if (waiting && waiting.isAI) {
      room.aiTimer = setTimeout(() => {
        const decision = decideAIMove(room.state, waiting.id);
        if (decision.type === 'CHOOSE_SUIT') {
          const res = chooseSuit(room.state, waiting.id, decision.suit);
          if (res.ok) {
            room.state = res.state;
            scheduleAiTurnIfNeeded(io, room);
            emitRoomState(io, room, res.sound);
          }
        }
      }, 650);
    } else if (waiting && !waiting.isConnected) {
      room.aiTimer = setTimeout(() => {
        room.state = skipDisconnectedTurn(room.state);
        scheduleAiTurnIfNeeded(io, room);
        emitRoomState(io, room);
      }, 1200);
    }
    return;
  }

  if (st.phase !== 'PLAYING') return;
  const current = st.players[st.currentPlayerIndex];
  if (!current) return;

  if (!current.isConnected && !current.isAI) {
    room.aiTimer = setTimeout(() => {
      if (room.state.phase !== 'PLAYING') return;
      const cur = room.state.players[room.state.currentPlayerIndex];
      if (!cur || cur.id !== current.id || cur.isConnected) return;
      room.state = skipDisconnectedTurn(room.state);
      scheduleAiTurnIfNeeded(io, room);
      emitRoomState(io, room);
    }, 1500);
    return;
  }

  if (current.isAI) {
    room.aiTimer = setTimeout(() => {
      const cur = room.state.players[room.state.currentPlayerIndex];
      if (!cur || cur.id !== current.id || room.state.phase !== 'PLAYING') return;

      const decision = decideAIMove(room.state, current.id);
      let res;
      if (decision.type === 'PLAY') {
        res = playCard(room.state, current.id, decision.cardId, decision.chosenSuit);
      } else if (decision.type === 'DRAW') {
        res = drawCardAction(room.state, current.id);
      } else {
        res = passTurn(room.state, current.id);
      }

      if (res.ok) {
        room.state = res.state;
        scheduleAiTurnIfNeeded(io, room);
        emitRoomState(io, room, res.sound);
      }
    }, 850);
  }
}

function findPlayerContext(
  socket: Socket,
): { room: Room; playerId: string } | null {
  const roomCode = socket.data.roomCode as string | undefined;
  const playerId = socket.data.playerId as string | undefined;
  if (!roomCode || !playerId) return null;
  const room = rooms.get(roomCode);
  if (!room) return null;
  return { room, playerId };
}

function cleanupInactiveRooms(): void {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.lastActivity > ROOM_IDLE_TTL_MS) {
      clearAiTimer(room);
      clearTurnTimer(room);
      rooms.delete(code);
    }
  }
}

setInterval(cleanupInactiveRooms, 60_000).unref();

async function bootstrap(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: {
      origin: false,
      credentials: false,
    },
    maxHttpBufferSize: 64 * 1024,
  });

  io.on('connection', (socket) => {
    socket.on(
      'room:create',
      (
        payload: { playerName?: unknown; config?: Partial<GameConfig> },
        ack?: (res: { ok: boolean; error?: string; code?: string; playerId?: string; room?: RoomInfo }) => void,
      ) => {
        const name = sanitizeText(payload?.playerName, 20);
        if (name.length < 2) {
          ack?.({ ok: false, error: 'Le pseudo doit contenir au moins 2 caractères.' });
          return;
        }

        const code = generateRoomCode();
        const playerId = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
        const maxPlayersRaw = Number(payload?.config?.maxPlayers ?? 4);
        const maxPlayers = Math.max(2, Math.min(4, Number.isFinite(maxPlayersRaw) ? maxPlayersRaw : 4));
        const cardsPerPlayer: 7 | 8 = payload?.config?.cardsPerPlayer === 8 ? 8 : 7;
        const allowAI = payload?.config?.allowAI !== false;
        const turnTimeSeconds = normalizeTurnTime(payload?.config?.turnTimeSeconds);

        const host = createPlayer({
          id: playerId,
          name,
          seatIndex: 0,
          isHost: true,
          isReady: true,
          isConnected: true,
        });

        const state = createInitialGameState([host], {
          maxPlayers,
          cardsPerPlayer,
          allowAI,
          targetScore: 500,
          turnTimeSeconds,
        });

        const room: Room = {
          code,
          state,
          chat: [],
          lastActivity: Date.now(),
          socketToPlayerId: new Map([[socket.id, playerId]]),
          playerIdToSocketId: new Map([[playerId, socket.id]]),
          aiTimer: null,
          turnTimer: null,
          turnDeadlineMs: null,
          turnKey: null,
        };

        rooms.set(code, room);
        socket.join(code);
        socket.data.roomCode = code;
        socket.data.playerId = playerId;

        addSystemChat(room, `${name} a créé la salle ${code}.`);
        const info = createRoomInfo(room);
        emitRoomState(io, room);
        ack?.({ ok: true, code, playerId, room: info });
      },
    );

    socket.on(
      'room:join',
      (
        payload: { code?: unknown; playerName?: unknown },
        ack?: (res: { ok: boolean; error?: string; code?: string; playerId?: string; room?: RoomInfo; reconnected?: boolean }) => void,
      ) => {
        const code = sanitizeText(payload?.code, 6).toUpperCase();
        const name = sanitizeText(payload?.playerName, 20);

        if (!/^[A-Z0-9]{6}$/.test(code)) {
          ack?.({ ok: false, error: 'Le code de room doit comporter 6 caractères alphanumériques.' });
          return;
        }
        if (name.length < 2) {
          ack?.({ ok: false, error: 'Le pseudo doit contenir au moins 2 caractères.' });
          return;
        }

        const room = rooms.get(code);
        if (!room) {
          ack?.({ ok: false, error: 'Cette salle est introuvable ou expirée.' });
          return;
        }

        // Reconnection path: matching disconnected player name
        const existing = room.state.players.find(
          (p) => !p.isAI && p.name.toLowerCase() === name.toLowerCase(),
        );
        if (existing) {
          if (existing.isConnected && room.playerIdToSocketId.get(existing.id) !== socket.id) {
            ack?.({ ok: false, error: 'Ce pseudo est déjà utilisé dans cette salle.' });
            return;
          }
          existing.isConnected = true;
          room.socketToPlayerId.set(socket.id, existing.id);
          room.playerIdToSocketId.set(existing.id, socket.id);
          socket.join(code);
          socket.data.roomCode = code;
          socket.data.playerId = existing.id;
          addSystemChat(room, `${existing.name} est de retour dans la salle.`);
          emitRoomState(io, room);
          scheduleAiTurnIfNeeded(io, room);
          ack?.({
            ok: true,
            code,
            playerId: existing.id,
            room: createRoomInfo(room),
            reconnected: true,
          });
          return;
        }

        if (room.state.phase !== 'LOBBY') {
          ack?.({ ok: false, error: 'La partie a déjà commencé.' });
          return;
        }

        const humanPlayers = room.state.players.filter((p) => !p.isAI);
        if (humanPlayers.length >= room.state.config.maxPlayers) {
          ack?.({ ok: false, error: 'Cette salle est pleine.' });
          return;
        }

        const playerId = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
        const player = createPlayer({
          id: playerId,
          name,
          seatIndex: room.state.players.length,
          isHost: false,
          isReady: false,
          isConnected: true,
        });
        room.state.players.push(player);
        room.socketToPlayerId.set(socket.id, playerId);
        room.playerIdToSocketId.set(playerId, socket.id);

        socket.join(code);
        socket.data.roomCode = code;
        socket.data.playerId = playerId;

        addSystemChat(room, `${name} a rejoint la salle.`);
        emitRoomState(io, room);
        ack?.({ ok: true, code, playerId, room: createRoomInfo(room) });
      },
    );

    socket.on(
      'room:toggleReady',
      (ack?: (res: { ok: boolean; error?: string }) => void) => {
        const ctx = findPlayerContext(socket);
        if (!ctx) {
          ack?.({ ok: false, error: 'Non connecté à une salle.' });
          return;
        }
        const player = ctx.room.state.players.find((p) => p.id === ctx.playerId);
        if (!player || ctx.room.state.phase !== 'LOBBY') {
          ack?.({ ok: false, error: 'Action impossible.' });
          return;
        }
        player.isReady = !player.isReady;
        emitRoomState(io, ctx.room);
        ack?.({ ok: true });
      },
    );

    socket.on(
      'room:updateConfig',
      (
        payload: {
          maxPlayers?: unknown;
          cardsPerPlayer?: unknown;
          allowAI?: unknown;
          turnTimeSeconds?: unknown;
        },
        ack?: (res: { ok: boolean; error?: string }) => void,
      ) => {
        const ctx = findPlayerContext(socket);
        if (!ctx) {
          ack?.({ ok: false, error: 'Non connecté à une salle.' });
          return;
        }
        const player = ctx.room.state.players.find((p) => p.id === ctx.playerId);
        if (!player?.isHost || ctx.room.state.phase !== 'LOBBY') {
          ack?.({ ok: false, error: 'Seul l’hôte peut modifier les options.' });
          return;
        }
        const maxPlayersRaw = Number(payload?.maxPlayers ?? ctx.room.state.config.maxPlayers);
        const minAllowed = Math.max(2, ctx.room.state.players.length);
        ctx.room.state.config.maxPlayers = Math.max(
          minAllowed,
          Math.min(4, Number.isFinite(maxPlayersRaw) ? maxPlayersRaw : 4),
        );
        if (payload?.cardsPerPlayer === 7 || payload?.cardsPerPlayer === 8) {
          ctx.room.state.config.cardsPerPlayer = payload.cardsPerPlayer;
        }
        if (typeof payload?.allowAI === 'boolean') {
          ctx.room.state.config.allowAI = payload.allowAI;
        }
        if (payload?.turnTimeSeconds !== undefined) {
          ctx.room.state.config.turnTimeSeconds = normalizeTurnTime(payload.turnTimeSeconds);
        }
        emitRoomState(io, ctx.room);
        ack?.({ ok: true });
      },
    );

    socket.on(
      'room:startGame',
      (
        payload: { aiDifficulty?: AIDifficulty } | undefined,
        ack?: (res: { ok: boolean; error?: string }) => void,
      ) => {
        const ctx = findPlayerContext(socket);
        if (!ctx) {
          ack?.({ ok: false, error: 'Non connecté à une salle.' });
          return;
        }
        const host = ctx.room.state.players.find((p) => p.id === ctx.playerId);
        if (!host?.isHost) {
          ack?.({ ok: false, error: 'Seul l’hôte peut lancer la partie.' });
          return;
        }
        if (ctx.room.state.phase !== 'LOBBY') {
          ack?.({ ok: false, error: 'La partie est déjà en cours.' });
          return;
        }

        // Fill with AIs if allowed and fewer players than maxPlayers (or fewer than 2)
        const desiredCount = ctx.room.state.config.maxPlayers;
        const difficulty: AIDifficulty =
          payload?.aiDifficulty === 'facile' || payload?.aiDifficulty === 'difficile'
            ? payload.aiDifficulty
            : 'normal';

        if (ctx.room.state.players.length < 2 && !ctx.room.state.config.allowAI) {
          ack?.({ ok: false, error: 'Il faut au moins 2 joueurs ou activer les IA.' });
          return;
        }

        if (ctx.room.state.config.allowAI) {
          let aiIdx = 0;
          while (ctx.room.state.players.length < desiredCount) {
            const aiName = AI_NAMES[aiIdx % AI_NAMES.length];
            aiIdx += 1;
            ctx.room.state.players.push(
              createPlayer({
                id: `ai-${ctx.room.code}-${aiIdx}`,
                name: aiName,
                seatIndex: ctx.room.state.players.length,
                isAI: true,
                aiDifficulty: difficulty,
                isReady: true,
                isConnected: true,
              }),
            );
          }
        }

        const unready = ctx.room.state.players.find((p) => !p.isAI && !p.isHost && !p.isReady);
        if (unready) {
          ack?.({ ok: false, error: `${unready.name} n’est pas encore prêt.` });
          return;
        }

        ctx.room.state = startRound(ctx.room.state, { resetMatch: true });
        addSystemChat(ctx.room, 'La partie commence ! Bonne chance à tous.');
        scheduleAiTurnIfNeeded(io, ctx.room);
        emitRoomState(io, ctx.room, 'card');
        ack?.({ ok: true });
      },
    );

    socket.on(
      'room:chat',
      (payload: { text?: unknown }, ack?: (res: { ok: boolean; error?: string }) => void) => {
        const ctx = findPlayerContext(socket);
        if (!ctx) {
          ack?.({ ok: false, error: 'Non connecté à une salle.' });
          return;
        }
        const player = ctx.room.state.players.find((p) => p.id === ctx.playerId);
        const text = sanitizeText(payload?.text, 240);
        if (!player || !text) {
          ack?.({ ok: false, error: 'Message vide.' });
          return;
        }
        ctx.room.chat.push({
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          senderName: player.name,
          text,
          timestamp: Date.now(),
        });
        if (ctx.room.chat.length > 60) {
          ctx.room.chat = ctx.room.chat.slice(-60);
        }
        emitRoomState(io, ctx.room);
        ack?.({ ok: true });
      },
    );

    socket.on(
      'game:playCard',
      (
        payload: { cardId?: unknown; chosenSuit?: unknown },
        ack?: (res: { ok: boolean; error?: string }) => void,
      ) => {
        const ctx = findPlayerContext(socket);
        if (!ctx) {
          ack?.({ ok: false, error: 'Non connecté à une salle.' });
          return;
        }
        const cardId = typeof payload?.cardId === 'string' ? payload.cardId : '';
        const suit = isValidSuit(payload?.chosenSuit) ? payload.chosenSuit : undefined;
        const res = playCard(ctx.room.state, ctx.playerId, cardId, suit);
        if (!res.ok) {
          ack?.({ ok: false, error: res.error });
          return;
        }
        ctx.room.state = res.state;
        scheduleAiTurnIfNeeded(io, ctx.room);
        emitRoomState(io, ctx.room, res.sound);
        ack?.({ ok: true });
      },
    );

    socket.on(
      'game:chooseSuit',
      (payload: { suit?: unknown }, ack?: (res: { ok: boolean; error?: string }) => void) => {
        const ctx = findPlayerContext(socket);
        if (!ctx) {
          ack?.({ ok: false, error: 'Non connecté à une salle.' });
          return;
        }
        if (!isValidSuit(payload?.suit)) {
          ack?.({ ok: false, error: 'Couleur invalide.' });
          return;
        }
        const res = chooseSuit(ctx.room.state, ctx.playerId, payload.suit);
        if (!res.ok) {
          ack?.({ ok: false, error: res.error });
          return;
        }
        ctx.room.state = res.state;
        scheduleAiTurnIfNeeded(io, ctx.room);
        emitRoomState(io, ctx.room, res.sound);
        ack?.({ ok: true });
      },
    );

    socket.on('game:drawCard', (ack?: (res: { ok: boolean; error?: string }) => void) => {
      const ctx = findPlayerContext(socket);
      if (!ctx) {
        ack?.({ ok: false, error: 'Non connecté à une salle.' });
        return;
      }
      const res = drawCardAction(ctx.room.state, ctx.playerId);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      ctx.room.state = res.state;
      scheduleAiTurnIfNeeded(io, ctx.room);
      emitRoomState(io, ctx.room, res.sound);
      ack?.({ ok: true });
    });

    socket.on('game:passTurn', (ack?: (res: { ok: boolean; error?: string }) => void) => {
      const ctx = findPlayerContext(socket);
      if (!ctx) {
        ack?.({ ok: false, error: 'Non connecté à une salle.' });
        return;
      }
      const res = passTurn(ctx.room.state, ctx.playerId);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      ctx.room.state = res.state;
      scheduleAiTurnIfNeeded(io, ctx.room);
      emitRoomState(io, ctx.room, res.sound);
      ack?.({ ok: true });
    });

    socket.on('game:announceCarte', (ack?: (res: { ok: boolean; error?: string }) => void) => {
      const ctx = findPlayerContext(socket);
      if (!ctx) {
        ack?.({ ok: false, error: 'Non connecté à une salle.' });
        return;
      }
      const res = announceCarte(ctx.room.state, ctx.playerId);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      ctx.room.state = res.state;
      emitRoomState(io, ctx.room, res.sound);
      ack?.({ ok: true });
    });

    socket.on('game:nextRound', (ack?: (res: { ok: boolean; error?: string }) => void) => {
      const ctx = findPlayerContext(socket);
      if (!ctx) {
        ack?.({ ok: false, error: 'Non connecté à une salle.' });
        return;
      }
      const player = ctx.room.state.players.find((p) => p.id === ctx.playerId);
      if (!player?.isHost) {
        ack?.({ ok: false, error: 'Seul l’hôte peut lancer la manche suivante.' });
        return;
      }
      if (ctx.room.state.phase !== 'ROUND_END' && ctx.room.state.phase !== 'GAME_OVER') {
        ack?.({ ok: false, error: 'La manche n’est pas terminée.' });
        return;
      }
      const resetMatch = ctx.room.state.phase === 'GAME_OVER';
      ctx.room.state = startRound(ctx.room.state, { resetMatch });
      addSystemChat(
        ctx.room,
        resetMatch ? 'Nouvelle partie lancée !' : `Manche ${ctx.room.state.roundNumber} lancée !`,
      );
      scheduleAiTurnIfNeeded(io, ctx.room);
      emitRoomState(io, ctx.room, 'card');
      ack?.({ ok: true });
    });

    socket.on('room:leave', () => {
      const ctx = findPlayerContext(socket);
      if (!ctx) return;
      const { room, playerId } = ctx;
      const player = room.state.players.find((p) => p.id === playerId);
      socket.leave(room.code);
      room.socketToPlayerId.delete(socket.id);
      room.playerIdToSocketId.delete(playerId);
      socket.data.roomCode = undefined;
      socket.data.playerId = undefined;

      if (player) {
        if (room.state.phase === 'LOBBY') {
          room.state.players = room.state.players.filter((p) => p.id !== playerId);
          if (player.isHost && room.state.players.length > 0) {
            const nextHost = room.state.players.find((p) => !p.isAI) ?? room.state.players[0];
            nextHost.isHost = true;
            nextHost.isReady = true;
          }
          addSystemChat(room, `${player.name} a quitté la salle.`);
        } else {
          player.isConnected = false;
          addSystemChat(room, `${player.name} est absent (déconnecté).`);
        }
      }

      const anyHumanConnected = room.state.players.some((p) => !p.isAI && p.isConnected);
      if (!anyHumanConnected && room.state.phase === 'LOBBY') {
        clearAiTimer(room);
        clearTurnTimer(room);
        rooms.delete(room.code);
        return;
      }

      scheduleAiTurnIfNeeded(io, room);
      emitRoomState(io, room);
    });

    socket.on('disconnect', () => {
      const ctx = findPlayerContext(socket);
      if (!ctx) return;
      const { room, playerId } = ctx;
      room.socketToPlayerId.delete(socket.id);
      if (room.playerIdToSocketId.get(playerId) === socket.id) {
        room.playerIdToSocketId.delete(playerId);
      }

      const player = room.state.players.find((p) => p.id === playerId);
      if (!player) return;

      if (room.state.phase === 'LOBBY') {
        player.isConnected = false;
        addSystemChat(room, `${player.name} s’est déconnecté.`);
      } else {
        player.isConnected = false;
        addSystemChat(room, `${player.name} est absent (reconnexion possible).`);
      }

      scheduleAiTurnIfNeeded(io, room);
      emitRoomState(io, room);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Le 8 Américain server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

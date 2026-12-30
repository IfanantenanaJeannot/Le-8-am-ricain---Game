import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { GameTable } from './components/GameTable';
import { LeaveConfirmModal } from './components/LeaveConfirmModal';
import { MultiplayerView } from './components/MultiplayerView';
import { RulesModal } from './components/RulesModal';
import { SuitPickerModal } from './components/SuitPickerModal';
import { TitleScreen } from './components/TitleScreen';
import { VictoryPodiumModal } from './components/VictoryPodiumModal';
import { decideAIMove } from './game/ai';
import { playSound, type SoundKind } from './game/audio';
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
  startRound,
} from './game/engine';
import {
  TURN_TIME_DEFAULT,
  type AIDifficulty,
  type ClientGameView,
  type GameState,
  type RoomInfo,
  type Suit,
  type TurnTimeOption,
} from './game/types';

const FELT_BG_URL = '/src/assets/images/card_table_felt_1798610888558.jpg';
const STORAGE_NAME_KEY = 'le8_player_name';
const STORAGE_ROOM_KEY = 'le8_last_room';
const STORAGE_MUTE_KEY = 'le8_muted';
const AI_NAMES = ['Lucie (IA)', 'Henri (IA)', 'Camille (IA)', 'Théo (IA)'];

type Screen = 'title' | 'solo_game' | 'mp_hub' | 'mp_game';

export default function App() {
  const [screen, setScreen] = useState<Screen>('title');
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_NAME_KEY) || '';
    } catch {
      return '';
    }
  });
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_MUTE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [rulesOpen, setRulesOpen] = useState(false);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [feltLoaded, setFeltLoaded] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);

  // Solo state
  const [soloState, setSoloState] = useState<GameState | null>(null);
  const soloAiTimerRef = useRef<number | null>(null);

  // Multiplayer state
  const socketRef = useRef<Socket | null>(null);
  const [mpConnecting, setMpConnecting] = useState(false);
  const [mpError, setMpError] = useState<string | null>(null);
  const [roomInfo, setRoomInfo] = useState<RoomInfo | null>(null);
  const [mpPlayerId, setMpPlayerId] = useState<string | null>(null);
  const [mpView, setMpView] = useState<ClientGameView | null>(null);
  const autoReconnectTriedRef = useRef(false);

  // Turn countdown timer state (shared display for Solo and Multiplayer)
  const [turnRemainingMs, setTurnRemainingMs] = useState<number | null>(null);
  const soloDeadlineRef = useRef<number | null>(null);
  const soloTurnKeyRef = useRef<string | null>(null);
  const mpDeadlineRef = useRef<number | null>(null);

  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const triggerSound = useCallback((kind?: SoundKind | string) => {
    if (!kind) return;
    if (
      kind === 'card' ||
      kind === 'draw' ||
      kind === 'special' ||
      kind === 'carte' ||
      kind === 'penalty' ||
      kind === 'victory'
    ) {
      playSound(kind, mutedRef.current);
    }
  }, []);

  const flashError = useCallback((msg: string) => {
    setActionError(msg);
    window.setTimeout(() => {
      setActionError((cur) => (cur === msg ? null : cur));
    }, 2800);
  }, []);

  const savePlayerName = useCallback((name: string) => {
    setPlayerName(name);
    try {
      localStorage.setItem(STORAGE_NAME_KEY, name);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_MUTE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Derive active client view
  const activeView: ClientGameView | null = useMemo(() => {
    if (screen === 'solo_game' && soloState) {
      return buildClientView(soloState, 'human');
    }
    if (screen === 'mp_game' && mpView) {
      return mpView;
    }
    return null;
  }, [screen, soloState, mpView]);

  // Mirror game state to document.body.dataset.state
  useEffect(() => {
    if (screen === 'title' || screen === 'mp_hub') {
      document.body.dataset.state = 'title';
    } else if (activeView?.phase === 'GAME_OVER') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [screen, activeView?.phase]);

  // Clear solo AI timer helper
  const clearSoloAiTimer = useCallback(() => {
    if (soloAiTimerRef.current !== null) {
      window.clearTimeout(soloAiTimerRef.current);
      soloAiTimerRef.current = null;
    }
  }, []);

  // Launch Solo Game
  const handleStartSolo = useCallback(
    (config: {
      playerName: string;
      totalPlayers: number;
      difficulty: AIDifficulty;
      cardsPerPlayer: 7 | 8;
      turnTimeSeconds: TurnTimeOption;
    }) => {
      clearSoloAiTimer();
      savePlayerName(config.playerName);
      const players = [
        createPlayer({
          id: 'human',
          name: config.playerName || 'Vous',
          seatIndex: 0,
          isHost: true,
          isReady: true,
          isConnected: true,
        }),
      ];
      for (let i = 1; i < config.totalPlayers; i += 1) {
        players.push(
          createPlayer({
            id: `ai-${i}`,
            name: AI_NAMES[(i - 1) % AI_NAMES.length],
            seatIndex: i,
            isAI: true,
            aiDifficulty: config.difficulty,
            isReady: true,
            isConnected: true,
          }),
        );
      }

      const initial = startRound(
        createInitialGameState(players, {
          maxPlayers: config.totalPlayers,
          cardsPerPlayer: config.cardsPerPlayer,
          allowAI: true,
          targetScore: 500,
          turnTimeSeconds: config.turnTimeSeconds,
        }),
        { resetMatch: true },
      );

      soloTurnKeyRef.current = null;
      soloDeadlineRef.current = null;
      setTurnRemainingMs(config.turnTimeSeconds > 0 ? config.turnTimeSeconds * 1000 : null);
      setSoloState(initial);
      setActionError(null);
      setScreen('solo_game');
      triggerSound('card');
    },
    [clearSoloAiTimer, savePlayerName, triggerSound],
  );

  // ?autostart=1 support for direct testing
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const timeParam = Number(params.get('timer'));
      const turnTimeSeconds: TurnTimeOption =
        timeParam === 0 || timeParam === 15 || timeParam === 30 || timeParam === 45 || timeParam === 60
          ? timeParam
          : TURN_TIME_DEFAULT;
      handleStartSolo({
        playerName: playerName || 'Vous',
        totalPlayers: 4,
        difficulty: 'normal',
        cardsPerPlayer: 7,
        turnTimeSeconds,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard Enter/Space on title triggers quick start? Only when focused isn't an input
  useEffect(() => {
    if (screen !== 'title') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON')) {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleStartSolo({
          playerName: playerName || 'Vous',
          totalPlayers: 4,
          difficulty: 'normal',
          cardsPerPlayer: 7,
          turnTimeSeconds: TURN_TIME_DEFAULT,
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, handleStartSolo, playerName]);

  // Solo AI loop
  useEffect(() => {
    if (screen !== 'solo_game' || !soloState) return;
    clearSoloAiTimer();

    if (soloState.phase === 'AWAITING_SUIT') {
      const waiting = soloState.players.find((p) => p.id === soloState.awaitingSuitPlayerId);
      if (waiting?.isAI) {
        soloAiTimerRef.current = window.setTimeout(() => {
          setSoloState((prev) => {
            if (!prev || prev.phase !== 'AWAITING_SUIT') return prev;
            const dec = decideAIMove(prev, waiting.id);
            if (dec.type !== 'CHOOSE_SUIT') return prev;
            const res = chooseSuit(prev, waiting.id, dec.suit);
            if (res.ok) {
              triggerSound(res.sound);
              return res.state;
            }
            return prev;
          });
        }, 600);
      }
      return;
    }

    if (soloState.phase !== 'PLAYING') return;
    const current = soloState.players[soloState.currentPlayerIndex];
    if (!current || !current.isAI) return;

    soloAiTimerRef.current = window.setTimeout(() => {
      setSoloState((prev) => {
        if (!prev || prev.phase !== 'PLAYING') return prev;
        const cur = prev.players[prev.currentPlayerIndex];
        if (!cur || !cur.isAI || cur.id !== current.id) return prev;
        const dec = decideAIMove(prev, cur.id);
        let res;
        if (dec.type === 'PLAY') {
          res = playCard(prev, cur.id, dec.cardId, dec.chosenSuit);
        } else if (dec.type === 'DRAW') {
          res = drawCardAction(prev, cur.id);
        } else {
          res = passTurn(prev, cur.id);
        }
        if (res.ok) {
          triggerSound(res.sound);
          return res.state;
        }
        return prev;
      });
    }, 820);

    return () => clearSoloAiTimer();
  }, [screen, soloState, clearSoloAiTimer, triggerSound]);

  // Solo human thinking timer & auto-action on expiry
  useEffect(() => {
    if (screen !== 'solo_game' || !soloState) {
      soloTurnKeyRef.current = null;
      soloDeadlineRef.current = null;
      if (screen !== 'mp_game') setTurnRemainingMs(null);
      return;
    }

    const limitSec = soloState.config.turnTimeSeconds;
    if (!limitSec || limitSec <= 0) {
      soloTurnKeyRef.current = null;
      soloDeadlineRef.current = null;
      setTurnRemainingMs(null);
      return;
    }

    const isHumanAwaitingSuit =
      soloState.phase === 'AWAITING_SUIT' && soloState.awaitingSuitPlayerId === 'human';
    const isHumanPlaying =
      soloState.phase === 'PLAYING' &&
      soloState.players[soloState.currentPlayerIndex]?.id === 'human';

    if (!isHumanAwaitingSuit && !isHumanPlaying) {
      soloTurnKeyRef.current = null;
      soloDeadlineRef.current = null;
      setTurnRemainingMs(null);
      return;
    }

    const key = isHumanAwaitingSuit
      ? `SUIT|${soloState.roundNumber}|${soloState.discardPile.length}`
      : `PLAY|${soloState.roundNumber}|${soloState.discardPile.length}|${soloState.hasDrawnThisTurn ? 1 : 0}|${soloState.pendingEffect}`;

    if (soloTurnKeyRef.current !== key || soloDeadlineRef.current === null) {
      soloTurnKeyRef.current = key;
      soloDeadlineRef.current = Date.now() + limitSec * 1000;
      setTurnRemainingMs(limitSec * 1000);
    }

    const interval = window.setInterval(() => {
      if (soloDeadlineRef.current === null) return;
      const rem = Math.max(0, soloDeadlineRef.current - Date.now());
      setTurnRemainingMs(rem);
      if (rem <= 0) {
        soloDeadlineRef.current = null;
        soloTurnKeyRef.current = null;
        window.clearInterval(interval);
        setSoloState((prev) => {
          if (!prev) return prev;
          const res = handleTurnTimeout(prev, 'human');
          if (res.ok) {
            triggerSound(res.sound);
            return res.state;
          }
          return prev;
        });
      }
    }, 200);

    return () => window.clearInterval(interval);
  }, [screen, soloState, triggerSound]);

  // Multiplayer client display countdown synced to server turnRemainingMs
  useEffect(() => {
    if (screen !== 'mp_game' || !mpView) {
      mpDeadlineRef.current = null;
      return;
    }
    const limitSec = mpView.config.turnTimeSeconds;
    if (!limitSec || limitSec <= 0 || mpView.turnRemainingMs === null || mpView.turnRemainingMs === undefined) {
      mpDeadlineRef.current = null;
      setTurnRemainingMs(null);
      return;
    }

    mpDeadlineRef.current = Date.now() + mpView.turnRemainingMs;
    setTurnRemainingMs(mpView.turnRemainingMs);

    const interval = window.setInterval(() => {
      if (mpDeadlineRef.current === null) return;
      const rem = Math.max(0, mpDeadlineRef.current - Date.now());
      setTurnRemainingMs(rem);
    }, 200);

    return () => window.clearInterval(interval);
  }, [screen, mpView]);

  // Automatic draw when no card is playable, and auto-pass when the drawn card is unplayable
  const autoActionKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if ((screen !== 'solo_game' && screen !== 'mp_game') || !activeView) {
      autoActionKeyRef.current = null;
      return;
    }
    if (activeView.phase !== 'PLAYING' || activeView.currentPlayerId !== activeView.myId) {
      autoActionKeyRef.current = null;
      return;
    }
    if (activeView.playableCardIds.length > 0) {
      autoActionKeyRef.current = null;
      return;
    }

    const actionType = activeView.hasDrawnThisTurn ? 'PASS' : 'DRAW';
    const key = `${activeView.roundNumber}|${activeView.discardCount}|${activeView.myHand.length}|${activeView.pendingEffect}|${activeView.hasDrawnThisTurn}|${actionType}`;
    if (autoActionKeyRef.current === key) return;
    autoActionKeyRef.current = key;

    const timer = window.setTimeout(() => {
      if (actionType === 'DRAW') {
        if (screen === 'solo_game') {
          setSoloState((prev) => {
            if (!prev || prev.phase !== 'PLAYING') return prev;
            const cur = prev.players[prev.currentPlayerIndex];
            if (!cur || cur.id !== 'human') return prev;
            const res = drawCardAction(prev, 'human');
            if (res.ok) {
              triggerSound(res.sound);
              return res.state;
            }
            return prev;
          });
        } else {
          socketRef.current?.emit('game:drawCard');
        }
      } else {
        if (screen === 'solo_game') {
          setSoloState((prev) => {
            if (!prev || prev.phase !== 'PLAYING') return prev;
            const cur = prev.players[prev.currentPlayerIndex];
            if (!cur || cur.id !== 'human' || !prev.hasDrawnThisTurn) return prev;
            const res = passTurn(prev, 'human');
            if (res.ok) {
              triggerSound(res.sound);
              return res.state;
            }
            return prev;
          });
        } else {
          socketRef.current?.emit('game:passTurn');
        }
      }
    }, activeView.pendingEffect !== 'NONE' ? 780 : 680);

    return () => {
      window.clearTimeout(timer);
      if (autoActionKeyRef.current === key) {
        autoActionKeyRef.current = null;
      }
    };
  }, [screen, activeView, triggerSound]);

  // Socket.IO connection helper (lazy connect when opening multiplayer)
  const ensureSocket = useCallback((): Socket => {
    if (socketRef.current) return socketRef.current;

    const socket = io({
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 8,
    });

    socket.on('connect', () => {
      setMpConnecting(false);
      // Try auto-reconnect if we previously joined a room in localStorage
      if (!autoReconnectTriedRef.current) {
        autoReconnectTriedRef.current = true;
        try {
          const savedRoom = localStorage.getItem(STORAGE_ROOM_KEY);
          const savedName = localStorage.getItem(STORAGE_NAME_KEY);
          if (savedRoom && savedName) {
            socket.emit(
              'room:join',
              { code: savedRoom, playerName: savedName },
              (res: { ok: boolean; code?: string; playerId?: string; room?: RoomInfo }) => {
                if (res?.ok && res.room && res.playerId) {
                  setRoomInfo(res.room);
                  setMpPlayerId(res.playerId);
                  setMpError(null);
                  setScreen(res.room.inGame ? 'mp_game' : 'mp_hub');
                } else {
                  localStorage.removeItem(STORAGE_ROOM_KEY);
                }
              },
            );
          }
        } catch {
          // ignore
        }
      }
    });

    socket.on('disconnect', () => {
      setMpError('Connexion perdue. Tentative de reconnexion…');
    });

    socket.on('room:update', (info: RoomInfo) => {
      setRoomInfo(info);
      setMpError(null);
      if (info.inGame) {
        setScreen((prev) => (prev === 'mp_hub' || prev === 'mp_game' ? 'mp_game' : prev));
      }
    });

    socket.on('game:state', (payload: { view: ClientGameView; sound?: string }) => {
      setMpView(payload.view);
      setMpError(null);
      setScreen('mp_game');
      if (payload.sound) {
        triggerSound(payload.sound);
      }
    });

    socketRef.current = socket;
    return socket;
  }, [triggerSound]);

  // Clean up socket on unmount
  useEffect(() => {
    return () => {
      clearSoloAiTimer();
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [clearSoloAiTimer]);

  const handleOpenMultiplayer = () => {
    setMpError(null);
    setScreen('mp_hub');
    ensureSocket();
  };

  const handleCreateRoom = (config: {
    maxPlayers: number;
    cardsPerPlayer: 7 | 8;
    allowAI: boolean;
    turnTimeSeconds: TurnTimeOption;
  }) => {
    const clean = playerName.trim();
    if (clean.length < 2) {
      setMpError('Veuillez entrer un pseudo d’au moins 2 caractères.');
      return;
    }
    savePlayerName(clean);
    setMpConnecting(true);
    setMpError(null);
    const socket = ensureSocket();
    socket.emit(
      'room:create',
      { playerName: clean, config },
      (res: { ok: boolean; error?: string; code?: string; playerId?: string; room?: RoomInfo }) => {
        setMpConnecting(false);
        if (!res?.ok || !res.room || !res.playerId) {
          setMpError(res?.error || 'Impossible de créer la salle.');
          return;
        }
        setRoomInfo(res.room);
        setMpPlayerId(res.playerId);
        try {
          localStorage.setItem(STORAGE_ROOM_KEY, res.room.code);
        } catch {
          // ignore
        }
      },
    );
  };

  const handleJoinRoom = (code: string) => {
    const clean = playerName.trim();
    const cleanCode = code.trim().toUpperCase();
    if (clean.length < 2) {
      setMpError('Veuillez entrer un pseudo d’au moins 2 caractères.');
      return;
    }
    if (!/^[A-Z0-9]{6}$/.test(cleanCode)) {
      setMpError('Le code de room doit comporter 6 caractères alphanumériques.');
      return;
    }
    savePlayerName(clean);
    setMpConnecting(true);
    setMpError(null);
    const socket = ensureSocket();
    socket.emit(
      'room:join',
      { code: cleanCode, playerName: clean },
      (res: { ok: boolean; error?: string; playerId?: string; room?: RoomInfo }) => {
        setMpConnecting(false);
        if (!res?.ok || !res.room || !res.playerId) {
          setMpError(res?.error || 'Impossible de rejoindre cette salle.');
          return;
        }
        setRoomInfo(res.room);
        setMpPlayerId(res.playerId);
        try {
          localStorage.setItem(STORAGE_ROOM_KEY, res.room.code);
        } catch {
          // ignore
        }
        if (res.room.inGame) {
          setScreen('mp_game');
        }
      },
    );
  };

  const handleToggleReady = () => {
    socketRef.current?.emit('room:toggleReady', (res: { ok: boolean; error?: string }) => {
      if (!res?.ok && res?.error) setMpError(res.error);
    });
  };

  const handleUpdateConfig = (config: {
    maxPlayers?: number;
    cardsPerPlayer?: 7 | 8;
    allowAI?: boolean;
    turnTimeSeconds?: TurnTimeOption;
  }) => {
    socketRef.current?.emit('room:updateConfig', config, (res: { ok: boolean; error?: string }) => {
      if (!res?.ok && res?.error) setMpError(res.error);
    });
  };

  const handleStartMpGame = (aiDifficulty: AIDifficulty) => {
    socketRef.current?.emit(
      'room:startGame',
      { aiDifficulty },
      (res: { ok: boolean; error?: string }) => {
        if (!res?.ok && res?.error) setMpError(res.error);
      },
    );
  };

  const handleSendChat = (text: string) => {
    socketRef.current?.emit('room:chat', { text });
  };

  const confirmLeave = () => {
    setLeaveModalOpen(false);
    clearSoloAiTimer();
    if (screen === 'mp_game' || screen === 'mp_hub') {
      socketRef.current?.emit('room:leave');
      try {
        localStorage.removeItem(STORAGE_ROOM_KEY);
      } catch {
        // ignore
      }
      setRoomInfo(null);
      setMpView(null);
      setMpPlayerId(null);
      setMpError(null);
    }
    setSoloState(null);
    setActionError(null);
    setScreen('title');
  };

  // Gameplay action dispatchers (Solo or Multiplayer)
  const handlePlayCard = (cardId: string) => {
    if (screen === 'solo_game' && soloState) {
      const res = playCard(soloState, 'human', cardId);
      if (!res.ok) {
        if (res.error) flashError(res.error);
        return;
      }
      setSoloState(res.state);
      triggerSound(res.sound);
      return;
    }
    if (screen === 'mp_game') {
      socketRef.current?.emit(
        'game:playCard',
        { cardId },
        (res: { ok: boolean; error?: string }) => {
          if (!res?.ok && res?.error) flashError(res.error);
        },
      );
    }
  };

  const handleChooseSuit = (suit: Suit) => {
    if (screen === 'solo_game' && soloState) {
      const res = chooseSuit(soloState, 'human', suit);
      if (!res.ok) {
        if (res.error) flashError(res.error);
        return;
      }
      setSoloState(res.state);
      triggerSound(res.sound);
      return;
    }
    if (screen === 'mp_game') {
      socketRef.current?.emit(
        'game:chooseSuit',
        { suit },
        (res: { ok: boolean; error?: string }) => {
          if (!res?.ok && res?.error) flashError(res.error);
        },
      );
    }
  };

  const handleDrawCard = () => {
    if (screen === 'solo_game' && soloState) {
      const res = drawCardAction(soloState, 'human');
      if (!res.ok) {
        if (res.error) flashError(res.error);
        return;
      }
      setSoloState(res.state);
      triggerSound(res.sound);
      return;
    }
    if (screen === 'mp_game') {
      socketRef.current?.emit('game:drawCard', (res: { ok: boolean; error?: string }) => {
        if (!res?.ok && res?.error) flashError(res.error);
      });
    }
  };

  const handlePassTurn = () => {
    if (screen === 'solo_game' && soloState) {
      const res = passTurn(soloState, 'human');
      if (!res.ok) {
        if (res.error) flashError(res.error);
        return;
      }
      setSoloState(res.state);
      triggerSound(res.sound);
      return;
    }
    if (screen === 'mp_game') {
      socketRef.current?.emit('game:passTurn', (res: { ok: boolean; error?: string }) => {
        if (!res?.ok && res?.error) flashError(res.error);
      });
    }
  };

  const handleAnnounceCarte = () => {
    if (screen === 'solo_game' && soloState) {
      const res = announceCarte(soloState, 'human');
      if (!res.ok) {
        if (res.error) flashError(res.error);
        return;
      }
      setSoloState(res.state);
      triggerSound(res.sound);
      return;
    }
    if (screen === 'mp_game') {
      socketRef.current?.emit('game:announceCarte', (res: { ok: boolean; error?: string }) => {
        if (!res?.ok && res?.error) flashError(res.error);
      });
    }
  };

  const handleNextRound = () => {
    if (screen === 'solo_game' && soloState) {
      const isReset = soloState.phase === 'GAME_OVER';
      setSoloState(startRound(soloState, { resetMatch: isReset }));
      triggerSound('card');
      return;
    }
    if (screen === 'mp_game') {
      socketRef.current?.emit('game:nextRound', (res: { ok: boolean; error?: string }) => {
        if (!res?.ok && res?.error) flashError(res.error);
      });
    }
  };

  const isMyHost =
    screen === 'solo_game' ||
    Boolean(activeView?.players.find((p) => p.id === activeView.myId)?.isHost);

  const showSuitPicker =
    Boolean(activeView) &&
    activeView?.phase === 'AWAITING_SUIT' &&
    activeView?.awaitingSuitPlayerId === activeView?.myId;

  const showPodium =
    Boolean(activeView) &&
    (activeView?.phase === 'ROUND_END' || activeView?.phase === 'GAME_OVER');

  return (
    <div className="relative min-h-screen w-full felt-surface overflow-x-hidden">
      {/* Generated seamless felt card table backdrop */}
      {feltLoaded && (
        <img
          src={FELT_BG_URL}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setFeltLoaded(false)}
          className="fixed inset-0 w-full h-full object-cover opacity-85 pointer-events-none select-none"
        />
      )}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 40%, rgba(15, 92, 58, 0.15) 0%, rgba(3, 20, 12, 0.58) 100%)',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 min-h-screen">
        {screen === 'title' && (
          <TitleScreen
            defaultPlayerName={playerName || 'Vous'}
            onStartSolo={handleStartSolo}
            onOpenMultiplayer={handleOpenMultiplayer}
            onOpenRules={() => setRulesOpen(true)}
          />
        )}

        {screen === 'mp_hub' && (
          <MultiplayerView
            room={roomInfo}
            myId={mpPlayerId}
            playerName={playerName}
            onChangePlayerName={savePlayerName}
            error={mpError}
            connecting={mpConnecting}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onToggleReady={handleToggleReady}
            onUpdateConfig={handleUpdateConfig}
            onStartGame={handleStartMpGame}
            onSendChat={handleSendChat}
            onLeaveRoom={() => setLeaveModalOpen(true)}
            onBackHome={() => setScreen('title')}
          />
        )}

        {(screen === 'solo_game' || screen === 'mp_game') && activeView && (
          <GameTable
            view={activeView}
            mode={screen === 'mp_game' ? 'multiplayer' : 'solo'}
            roomCode={screen === 'mp_game' ? roomInfo?.code : undefined}
            chat={screen === 'mp_game' ? roomInfo?.chat : undefined}
            muted={muted}
            onToggleMute={toggleMute}
            onOpenRules={() => setRulesOpen(true)}
            onRequestLeave={() => setLeaveModalOpen(true)}
            onPlayCard={handlePlayCard}
            onDrawCard={handleDrawCard}
            onPassTurn={handlePassTurn}
            onAnnounceCarte={handleAnnounceCarte}
            onSendChat={screen === 'mp_game' ? handleSendChat : undefined}
            actionError={actionError}
            turnRemainingMs={turnRemainingMs}
          />
        )}
      </div>

      {/* Modals */}
      <SuitPickerModal isOpen={showSuitPicker} onSelect={handleChooseSuit} />

      <VictoryPodiumModal
        isOpen={showPodium}
        isFinal={activeView?.phase === 'GAME_OVER'}
        roundNumber={activeView?.roundNumber ?? 1}
        rankings={
          activeView?.phase === 'GAME_OVER'
            ? activeView.finalRankings
            : activeView?.roundRankings ?? []
        }
        isHost={isMyHost}
        onNextRound={handleNextRound}
        onReturnHome={() => setLeaveModalOpen(true)}
      />

      <RulesModal isOpen={rulesOpen} onClose={() => setRulesOpen(false)} />

      <LeaveConfirmModal
        isOpen={leaveModalOpen}
        title={screen === 'mp_hub' ? 'Quitter la room ?' : 'Quitter la partie ?'}
        description={
          screen === 'mp_game'
            ? 'Votre place restera marquée « absent » et vous pourrez vous reconnecter avec le même pseudo et code.'
            : 'Votre progression de la manche en cours sera perdue.'
        }
        confirmLabel="Quitter"
        onConfirm={confirmLeave}
        onCancel={() => setLeaveModalOpen(false)}
      />
    </div>
  );
}

import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  LogOut,
  Play,
  Send,
  Users,
} from 'lucide-react';
import {
  TURN_TIME_DEFAULT,
  TURN_TIME_OPTIONS,
  type AIDifficulty,
  type RoomInfo,
  type TurnTimeOption,
} from '../game/types';

interface MultiplayerViewProps {
  room: RoomInfo | null;
  myId: string | null;
  playerName: string;
  onChangePlayerName: (name: string) => void;
  error: string | null;
  connecting: boolean;
  onCreateRoom: (config: {
    maxPlayers: number;
    cardsPerPlayer: 7 | 8;
    allowAI: boolean;
    turnTimeSeconds: TurnTimeOption;
  }) => void;
  onJoinRoom: (code: string) => void;
  onToggleReady: () => void;
  onUpdateConfig: (config: {
    maxPlayers?: number;
    cardsPerPlayer?: 7 | 8;
    allowAI?: boolean;
    turnTimeSeconds?: TurnTimeOption;
  }) => void;
  onStartGame: (difficulty: AIDifficulty) => void;
  onSendChat: (text: string) => void;
  onLeaveRoom: () => void;
  onBackHome: () => void;
}

export function MultiplayerView({
  room,
  myId,
  playerName,
  onChangePlayerName,
  error,
  connecting,
  onCreateRoom,
  onJoinRoom,
  onToggleReady,
  onUpdateConfig,
  onStartGame,
  onSendChat,
  onLeaveRoom,
  onBackHome,
}: MultiplayerViewProps) {
  const [joinCode, setJoinCode] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [cardsPerPlayer, setCardsPerPlayer] = useState<7 | 8>(7);
  const [allowAI, setAllowAI] = useState(true);
  const [turnTimeSeconds, setTurnTimeSeconds] = useState<TurnTimeOption>(TURN_TIME_DEFAULT);
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('normal');
  const [chatText, setChatText] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API fallback ignored silently
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(chatText.trim());
    setChatText('');
  };

  // Lobby View when inside a room
  if (room) {
    const me = room.players.find((p) => p.id === myId);
    const isHost = Boolean(me?.isHost);
    const allHumansReady = room.players
      .filter((p) => !p.isAI && !p.isHost)
      .every((p) => p.isReady);

    return (
      <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-4xl rounded-2xl bg-[#072618]/94 border border-[#d4af37]/40 shadow-2xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
            <div>
              <p className="text-xs text-[#a9c4b4] uppercase tracking-wider font-medium">
                Salle multijoueur
              </p>
              <div className="flex items-center gap-3 mt-1">
                <span className="font-mono-tab text-2xl sm:text-3xl font-bold tracking-[0.2em] text-[#f1d479]">
                  {room.code}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0d3524] border border-[#d4af37]/40 text-xs font-semibold text-[#f8f5ec] hover:bg-[#144c34] cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#34d399]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copié' : 'Copier le code'}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onLeaveRoom}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-400/40 text-sm font-medium text-red-200 hover:bg-red-950/50 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Quitter la room
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/10">
            {/* Left: Players & Host config */}
            <div className="lg:col-span-7 p-6 space-y-6">
              <div>
                <h2 className="font-display text-xl font-bold text-[#f8f5ec] mb-3 flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#f1d479]" />
                  Joueurs ({room.players.length}/{room.config.maxPlayers})
                </h2>

                <div className="space-y-2">
                  {room.players.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between px-4 py-3 rounded-lg bg-[#041a10]/85 border border-white/10"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-semibold text-[#f8f5ec] truncate">
                          {p.name}
                          {p.id === myId ? ' (vous)' : ''}
                        </span>
                        {p.isHost && (
                          <span className="text-xs font-medium text-[#f1d479]">· Hôte</span>
                        )}
                        {!p.isConnected && (
                          <span className="text-xs font-medium text-amber-300">· Absent</span>
                        )}
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          p.isReady || p.isHost ? 'text-[#34d399]' : 'text-[#a9c4b4]'
                        }`}
                      >
                        {p.isReady || p.isHost ? 'Prêt' : 'En attente'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Room Options */}
              <div className="pt-2 border-t border-white/10 space-y-3">
                <h3 className="text-sm font-semibold text-[#f1d479]">Paramètres de la table</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="block text-[#a9c4b4] mb-1">Joueurs max</span>
                    {isHost ? (
                      <div className="grid grid-cols-3 gap-1 p-1 rounded bg-[#041a10]">
                        {[2, 3, 4].map((n) => (
                          <button
                            key={n}
                            type="button"
                            disabled={n < room.players.length}
                            onClick={() => onUpdateConfig({ maxPlayers: n })}
                            className={`py-1 rounded font-semibold cursor-pointer disabled:opacity-40 ${
                              room.config.maxPlayers === n
                                ? 'bg-[#d4af37] text-[#141a16]'
                                : 'text-[#cfe3d8]'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="font-mono-tab text-sm font-semibold text-[#f8f5ec]">
                        {room.config.maxPlayers} joueurs
                      </p>
                    )}
                  </div>

                  <div>
                    <span className="block text-[#a9c4b4] mb-1">Distribution</span>
                    {isHost ? (
                      <div className="grid grid-cols-2 gap-1 p-1 rounded bg-[#041a10]">
                        {([7, 8] as const).map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => onUpdateConfig({ cardsPerPlayer: c })}
                            className={`py-1 rounded font-semibold cursor-pointer ${
                              room.config.cardsPerPlayer === c
                                ? 'bg-[#d4af37] text-[#141a16]'
                                : 'text-[#cfe3d8]'
                            }`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="font-mono-tab text-sm font-semibold text-[#f8f5ec]">
                        {room.config.cardsPerPlayer} cartes
                      </p>
                    )}
                  </div>

                  <div>
                    <span className="block text-[#a9c4b4] mb-1">Compléter avec IA</span>
                    {isHost ? (
                      <button
                        type="button"
                        onClick={() => onUpdateConfig({ allowAI: !room.config.allowAI })}
                        className={`w-full py-1.5 px-2 rounded font-semibold cursor-pointer border ${
                          room.config.allowAI
                            ? 'bg-[#065f46] border-[#34d399]/60 text-white'
                            : 'bg-[#041a10] border-white/15 text-[#a9c4b4]'
                        }`}
                      >
                        {room.config.allowAI ? 'Activé' : 'Désactivé'}
                      </button>
                    ) : (
                      <p className="text-sm font-semibold text-[#f8f5ec]">
                        {room.config.allowAI ? 'Oui' : 'Non'}
                      </p>
                    )}
                  </div>
                </div>

                {isHost && room.config.allowAI && (
                  <div className="flex items-center gap-3 pt-1">
                    <span className="text-xs text-[#a9c4b4]">Difficulté IA :</span>
                    <div className="flex gap-1 p-0.5 rounded bg-[#041a10]">
                      {(['facile', 'normal', 'difficile'] as AIDifficulty[]).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setAiDifficulty(d)}
                          className={`px-2.5 py-1 rounded text-xs font-semibold capitalize cursor-pointer ${
                            aiDifficulty === d ? 'bg-[#d4af37] text-[#141a16]' : 'text-[#cfe3d8]'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <span className="text-xs text-[#a9c4b4]">Temps de réflexion :</span>
                  {isHost ? (
                    <div className="flex gap-1 p-0.5 rounded bg-[#041a10]">
                      {TURN_TIME_OPTIONS.map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => onUpdateConfig({ turnTimeSeconds: sec })}
                          className={`px-2.5 py-1 rounded text-xs font-semibold tabular-nums cursor-pointer ${
                            room.config.turnTimeSeconds === sec
                              ? 'bg-[#d4af37] text-[#141a16]'
                              : 'text-[#cfe3d8]'
                          }`}
                          title={sec === 0 ? 'Temps illimité' : `${sec} secondes par tour`}
                        >
                          {sec === 0 ? '∞' : `${sec}s`}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className="text-sm font-semibold text-[#f8f5ec] tabular-nums">
                      {room.config.turnTimeSeconds === 0
                        ? 'Illimité'
                        : `${room.config.turnTimeSeconds}s / tour`}
                    </span>
                  )}
                </div>
              </div>

              {error && (
                <p className="text-sm text-red-200 bg-red-950/60 border border-red-400/40 rounded-lg px-3.5 py-2">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {!isHost && (
                  <button
                    type="button"
                    onClick={onToggleReady}
                    className={`flex-1 py-3 px-5 rounded-lg font-bold text-sm cursor-pointer transition-colors ${
                      me?.isReady
                        ? 'bg-[#041a10] border border-[#34d399]/60 text-[#34d399]'
                        : 'bg-[#d4af37] text-[#141a16] hover:bg-[#e5c24f]'
                    }`}
                  >
                    {me?.isReady ? 'Je suis prêt (annuler)' : 'Prêt'}
                  </button>
                )}

                {isHost && (
                  <button
                    type="button"
                    onClick={() => onStartGame(aiDifficulty)}
                    disabled={!allHumansReady || (!room.config.allowAI && room.players.length < 2)}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-6 rounded-lg bg-[#d4af37] text-[#141a16] font-bold text-sm hover:bg-[#e5c24f] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Lancer la partie
                  </button>
                )}
              </div>
            </div>

            {/* Right: Simple Chat */}
            <div className="lg:col-span-5 flex flex-col p-6 h-[340px] lg:h-auto">
              <h3 className="text-sm font-semibold text-[#f1d479] mb-3">Discussion de la salle</h3>
              <div className="flex-1 overflow-y-auto thin-scroll space-y-2 mb-3 pr-1">
                {room.chat.length === 0 ? (
                  <p className="text-xs text-[#89a996]">Aucun message pour le moment.</p>
                ) : (
                  room.chat.map((msg) => (
                    <div
                      key={msg.id}
                      className={`text-xs leading-relaxed ${
                        msg.isSystem ? 'text-[#f1d479]/85 italic' : 'text-[#e7e2d4]'
                      }`}
                    >
                      {!msg.isSystem && (
                        <strong className="font-semibold text-white mr-1.5">
                          {msg.senderName} :
                        </strong>
                      )}
                      <span>{msg.text}</span>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleChatSubmit} className="flex gap-2">
                <input
                  type="text"
                  maxLength={240}
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Écrire un message…"
                  aria-label="Message de chat"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#041a10] border border-white/15 text-sm text-[#f8f5ec] placeholder:text-[#789986] focus:outline-none focus:border-[#f1d479]"
                />
                <button
                  type="submit"
                  aria-label="Envoyer le message"
                  className="px-3.5 py-2 rounded-lg bg-[#0d3524] border border-[#d4af37]/40 text-[#f1d479] hover:bg-[#144c34] cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Hub View (Create or Join Room)
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-3xl">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm text-[#cfe3d8] hover:text-white mb-5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Retour à l’accueil
        </button>

        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#f8f5ec] mb-2">
          Multijoueur en ligne
        </h1>
        <p className="text-sm text-[#b7cfc0] mb-6">
          Créez une salle privée avec un code à 6 caractères ou rejoignez vos amis.
        </p>

        <div className="mb-6 max-w-sm">
          <label
            htmlFor="mp-name"
            className="block text-xs font-medium text-[#cfe3d8] mb-1.5"
          >
            Votre pseudo (requis)
          </label>
          <input
            id="mp-name"
            type="text"
            maxLength={20}
            value={playerName}
            onChange={(e) => onChangePlayerName(e.target.value)}
            placeholder="Ex. Jean"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#041a10] border border-[#d4af37]/40 text-[#f8f5ec] placeholder:text-[#789986] focus:outline-none focus:border-[#f1d479]"
          />
        </div>

        {error && (
          <p className="mb-5 text-sm text-red-200 bg-red-950/65 border border-red-400/45 rounded-lg px-4 py-2.5">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Create Room */}
          <div className="rounded-xl bg-[#072618]/92 border border-[#d4af37]/35 p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#f8f5ec]">Créer une room</h2>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="block text-[#a9c4b4] mb-1">Joueurs max</span>
                <div className="grid grid-cols-3 gap-1 p-1 rounded bg-[#041a10]">
                  {[2, 3, 4].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setMaxPlayers(n)}
                      className={`py-1.5 rounded font-semibold cursor-pointer ${
                        maxPlayers === n ? 'bg-[#d4af37] text-[#141a16]' : 'text-[#cfe3d8]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[#a9c4b4] mb-1">Distribution</span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded bg-[#041a10]">
                  {([7, 8] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCardsPerPlayer(c)}
                      className={`py-1.5 rounded font-semibold cursor-pointer ${
                        cardsPerPlayer === c ? 'bg-[#d4af37] text-[#141a16]' : 'text-[#cfe3d8]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-xs">
              <span className="block text-[#a9c4b4] mb-1">Temps de réflexion par tour</span>
              <div className="grid grid-cols-5 gap-1 p-1 rounded bg-[#041a10]">
                {TURN_TIME_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setTurnTimeSeconds(sec)}
                    className={`py-1.5 rounded font-semibold tabular-nums cursor-pointer ${
                      turnTimeSeconds === sec ? 'bg-[#d4af37] text-[#141a16]' : 'text-[#cfe3d8]'
                    }`}
                    title={sec === 0 ? 'Temps illimité' : `${sec} secondes par tour`}
                  >
                    {sec === 0 ? '∞' : `${sec}s`}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-sm text-[#dce8e1] cursor-pointer">
              <input
                type="checkbox"
                checked={allowAI}
                onChange={(e) => setAllowAI(e.target.checked)}
                className="w-4 h-4 accent-[#d4af37]"
              />
              Autoriser les IA pour compléter la table
            </label>

            <button
              type="button"
              disabled={connecting}
              onClick={() =>
                onCreateRoom({ maxPlayers, cardsPerPlayer, allowAI, turnTimeSeconds })
              }
              className="w-full py-3 rounded-lg bg-[#d4af37] text-[#141a16] font-bold text-sm hover:bg-[#e5c24f] disabled:opacity-50 cursor-pointer"
            >
              Créer une room
            </button>
          </div>

          {/* Join Room */}
          <div className="rounded-xl bg-[#072618]/92 border border-white/15 p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#f8f5ec]">
                Rejoindre une room
              </h2>
              <div>
                <label
                  htmlFor="join-code"
                  className="block text-xs font-medium text-[#a9c4b4] mb-1.5"
                >
                  Code à 6 caractères
                </label>
                <input
                  id="join-code"
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="EX. ABC123"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#041a10] border border-white/20 text-[#f1d479] font-mono-tab text-lg tracking-[0.2em] uppercase placeholder:text-[#5d7f6b] placeholder:tracking-normal placeholder:text-sm focus:outline-none focus:border-[#f1d479]"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={connecting}
              onClick={() => onJoinRoom(joinCode)}
              className="w-full py-3 rounded-lg bg-[#0d3524] border border-[#d4af37]/50 text-[#f8f5ec] font-bold text-sm hover:bg-[#144c34] disabled:opacity-50 cursor-pointer"
            >
              Rejoindre la salle
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

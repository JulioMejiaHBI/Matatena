import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Dice1, Dice2, Dice3, Dice4, Dice5, Dice6, Cpu, User, RotateCcw, Trophy, Zap, Volume2, VolumeX } from 'lucide-react';
import { Player, GameState, calculateTotalScore, calculateColumnScore } from './types';
import { soundManager } from './sounds';

const DICE_ICONS = [null, Dice1, Dice2, Dice3, Dice4, Dice5, Dice6];

const RobotAvatar = ({ color = 'cyan', size = 'md', active = false }: { color?: string, size?: 'sm' | 'md' | 'lg', active?: boolean }) => {
  const sizes = { sm: 'w-12 h-12', md: 'w-24 h-24', lg: 'w-32 h-32' };
  return (
    <div className={`${sizes[size]} relative flex items-center justify-center transition-all duration-500 ${active ? 'scale-110' : 'opacity-50'}`}>
      <div className={`absolute inset-0 rounded-2xl border-2 border-${color}-500/50 neon-border ${active ? 'animate-pulse' : ''}`} />
      <Cpu className={`w-2/3 h-2/3 text-${color}-400`} />
      {active && (
        <motion.div 
          layoutId="active-glow"
          className={`absolute -inset-4 bg-${color}-500/10 blur-2xl rounded-full -z-10`}
        />
      )}
    </div>
  );
};

export default function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [showSetup, setShowSetup] = useState(true);
  const [setupMode, setSetupMode] = useState<'pvp' | 'pve' | null>(null);
  const [names, setNames] = useState({ p1: '', p2: '' });
  const [muted, setMuted] = useState(false);
  const [showSurrenderConfirm, setShowSurrenderConfirm] = useState(false);
  
  const rollIntervalRef = useRef<number | null>(null);

  const initGame = (mode: 'pvp' | 'pve', p1Name: string, p2Name: string) => {
    const initialState: GameState = {
      players: [
        { name: p1Name || 'ROBO-01', type: 'human', grid: [[], [], []], score: 0 },
        { name: p2Name || (mode === 'pve' ? 'MAINFRAME' : 'ROBO-02'), type: mode === 'pve' ? 'ai' : 'human', grid: [[], [], []], score: 0 }
      ],
      currentPlayerIndex: 0,
      currentDieValue: null,
      isGameOver: false,
      winner: null,
      gameMode: mode,
      isRolling: false
    };
    setGameState(initialState);
    setShowSetup(false);
  };

  const rollDie = async () => {
    if (!gameState || gameState.currentDieValue !== null || gameState.isRolling || gameState.isGameOver) return;

    setGameState(prev => prev ? { ...prev, isRolling: true } : null);
    
    if (!muted) {
      rollIntervalRef.current = window.setInterval(() => soundManager.playRoll(), 100);
    }

    await new Promise(resolve => setTimeout(resolve, 800));
    
    if (rollIntervalRef.current) {
      clearInterval(rollIntervalRef.current);
      rollIntervalRef.current = null;
    }

    const newValue = Math.floor(Math.random() * 6) + 1;
    if (!muted) soundManager.playDiceLand();

    setGameState(prev => {
      if (!prev) return null;
      return {
        ...prev,
        currentDieValue: newValue,
        isRolling: false
      };
    });
  };

  const placeDie = useCallback((colIndex: number) => {
    if (!gameState || gameState.currentDieValue === null || gameState.isGameOver) return;
    
    const currentPlayer = gameState.players[gameState.currentPlayerIndex];
    if (currentPlayer.grid[colIndex].length >= 3) return;

    if (!muted) soundManager.playPlace();

    const newPlayers = [...gameState.players] as [Player, Player];
    const opponentIndex = (gameState.currentPlayerIndex + 1) % 2;
    const opponent = { ...newPlayers[opponentIndex] };
    const current = { ...newPlayers[gameState.currentPlayerIndex] };

    // Elimination detection
    const elimCount = opponent.grid[colIndex].filter(v => v === gameState.currentDieValue).length;
    if (elimCount > 0 && !muted) {
      setTimeout(() => soundManager.playEliminate(), 100);
    }

    // Add die to current player's column
    const newGrid = current.grid.map((col, idx) => 
      idx === colIndex ? [...col, gameState.currentDieValue!] : [...col]
    );
    current.grid = newGrid;
    current.score = calculateTotalScore(newGrid);

    // Elimination logic
    const opponentGrid = opponent.grid.map((col, idx) => {
      if (idx === colIndex) {
        return col.filter(val => val !== gameState.currentDieValue);
      }
      return [...col];
    });
    opponent.grid = opponentGrid;
    opponent.score = calculateTotalScore(opponentGrid);

    newPlayers[gameState.currentPlayerIndex] = current;
    newPlayers[opponentIndex] = opponent;

    const isFull = current.grid.every(col => col.length === 3);
    let isGameOver = isFull;
    let winner = null;

    if (isGameOver) {
      winner = current.score > opponent.score ? current : (opponent.score > current.score ? opponent : null);
      if (!muted) {
        if (winner && winner.type === 'human') soundManager.playVictory();
        else soundManager.playDefeat();
      }
    }

    setGameState(prev => {
      if (!prev) return null;
      return {
        ...prev,
        players: newPlayers,
        currentPlayerIndex: isGameOver ? prev.currentPlayerIndex : opponentIndex,
        currentDieValue: null,
        isGameOver,
        winner
      };
    });
  }, [gameState, muted]);

  const handleSurrender = () => {
    if (!gameState || gameState.isGameOver) return;
    
    const opponentIndex = (gameState.currentPlayerIndex + 1) % 2;
    const winner = gameState.players[opponentIndex];
    
    setGameState(prev => {
      if (!prev) return null;
      return {
        ...prev,
        isGameOver: true,
        winner: winner
      };
    });
    setShowSurrenderConfirm(false);
    
    if (!muted) soundManager.playDefeat();
  };

  // AI Logic
  useEffect(() => {
    if (gameState && !gameState.isGameOver && gameState.players[gameState.currentPlayerIndex].type === 'ai') {
      if (gameState.currentDieValue === null && !gameState.isRolling) {
        const timer = setTimeout(() => rollDie(), 1000);
        return () => clearTimeout(timer);
      } else if (gameState.currentDieValue !== null) {
        const timer = setTimeout(() => {
          const dieValue = gameState.currentDieValue!;
          const opponent = gameState.players[(gameState.currentPlayerIndex + 1) % 2];
          
          let bestCol = -1;
          let maxElims = -1;

          for (let i = 0; i < 3; i++) {
            if (gameState.players[gameState.currentPlayerIndex].grid[i].length < 3) {
              const elims = opponent.grid[i].filter(v => v === dieValue).length;
              if (elims > maxElims) {
                maxElims = elims;
                bestCol = i;
              }
            }
          }

          if (bestCol !== -1) {
            placeDie(bestCol);
          }
        }, 1200);
        return () => clearTimeout(timer);
      }
    }
  }, [gameState, placeDie]);

  if (showSetup) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 scanline relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-cyan-900/20 via-black to-black" />
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel p-8 rounded-3xl w-full max-w-md relative z-10 neon-border"
        >
          <div className="text-center mb-8">
            <h1 className="text-4xl font-black neon-text-blue mb-2 tracking-tighter italic">ROBO-DICE</h1>
            <p className="text-cyan-500/60 text-xs font-mono uppercase tracking-widest">Neural Luck Protocol</p>
          </div>

          {!setupMode ? (
            <div className="space-y-4">
              <button 
                onClick={() => setSetupMode('pve')}
                className="w-full py-4 px-6 rounded-xl bg-cyan-500/10 border border-cyan-500/30 hover:bg-cyan-500/20 transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-lg bg-cyan-500/20 group-hover:scale-110 transition-transform">
                    <Cpu className="text-cyan-400" />
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-lg">VS MAINFRAME</p>
                    <p className="text-xs text-cyan-500/50">Single Player Mode</p>
                  </div>
                </div>
                <Zap className="text-cyan-500/30 group-hover:text-cyan-400 transition-colors" />
              </button>

              <button 
                onClick={() => setSetupMode('pvp')}
                className="w-full py-4 px-6 rounded-xl bg-purple-500/10 border border-purple-500/30 hover:bg-purple-500/20 transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-lg bg-purple-500/20 group-hover:scale-110 transition-transform">
                    <User className="text-purple-400" />
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-lg">LOCAL CO-OP</p>
                    <p className="text-xs text-purple-500/50">Two Player Mode</p>
                  </div>
                </div>
                <Zap className="text-purple-500/30 group-hover:text-purple-400 transition-colors" />
              </button>
            </div>
          ) : (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] uppercase tracking-widest text-cyan-500/50 font-bold mb-1 block">User 01 Designation</label>
                  <input 
                    type="text" 
                    value={names.p1}
                    onChange={e => setNames(n => ({ ...n, p1: e.target.value }))}
                    placeholder="Enter Name..."
                    className="w-full bg-black/50 border border-cyan-500/30 rounded-lg p-3 focus:outline-none focus:border-cyan-400 text-cyan-100 placeholder:text-cyan-900"
                  />
                </div>
                {setupMode === 'pvp' && (
                  <div>
                    <label className="text-[10px] uppercase tracking-widest text-purple-500/50 font-bold mb-1 block">User 02 Designation</label>
                    <input 
                      type="text" 
                      value={names.p2}
                      onChange={e => setNames(n => ({ ...n, p2: e.target.value }))}
                      placeholder="Enter Name..."
                      className="w-full bg-black/50 border border-purple-500/30 rounded-lg p-3 focus:outline-none focus:border-purple-400 text-purple-100 placeholder:text-purple-900"
                    />
                  </div>
                )}
              </div>
              <div className="flex gap-3">
                <button 
                  onClick={() => setSetupMode(null)}
                  className="flex-1 py-3 rounded-lg border border-white/10 hover:bg-white/5 transition-all text-sm font-bold"
                >
                  BACK
                </button>
                <button 
                  disabled={!names.p1.trim() || (setupMode === 'pvp' && !names.p2.trim())}
                  onClick={() => initGame(setupMode, names.p1, names.p2)}
                  className={`flex-[2] py-3 rounded-lg font-black transition-all shadow-[0_0_20px_rgba(6,182,212,0.4)] ${
                    (!names.p1.trim() || (setupMode === 'pvp' && !names.p2.trim()))
                      ? 'bg-white/5 text-white/20 cursor-not-allowed shadow-none'
                      : 'bg-cyan-500 text-black hover:bg-cyan-400'
                  }`}
                >
                  INITIALIZE
                </button>
              </div>
            </motion.div>
          )}
        </motion.div>
      </div>
    );
  }

  if (!gameState) return null;

  const isP1Turn = gameState.currentPlayerIndex === 0;
  const currentPlayer = gameState.players[gameState.currentPlayerIndex];

  return (
    <div className="h-screen bg-black text-white p-4 flex overflow-hidden scanline relative">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-cyan-900/10 via-black to-black" />
      
      {/* Audio Toggle */}
      <button 
        onClick={() => setMuted(!muted)}
        className="fixed top-4 right-4 z-50 p-2 rounded-full glass-panel border-white/10 hover:bg-white/5 transition-all"
      >
        {muted ? <VolumeX size={16} className="text-red-500" /> : <Volume2 size={16} className="text-cyan-400" />}
      </button>

      {/* Sidebar: Controls & Info */}
      <div className="w-64 flex flex-col justify-between p-4 glass-panel rounded-3xl border-white/5 relative z-10 shrink-0">
        {/* Opponent Info (Top) */}
        <div className={`transition-all duration-500 ${!isP1Turn ? 'scale-105' : 'opacity-40'}`}>
          <div className="flex items-center gap-3 mb-2">
            <RobotAvatar color="red" size="sm" active={!isP1Turn} />
            <h2 className="text-sm font-black truncate neon-text-red uppercase">{gameState.players[1].name}</h2>
          </div>
          <div className="bg-red-500/10 rounded-xl p-3 border border-red-500/20">
            <p className="text-[10px] text-red-500/50 uppercase font-bold mb-1">Score</p>
            <p className="text-3xl font-mono font-bold text-red-400 leading-none">{gameState.players[1].score}</p>
          </div>
        </div>

        {/* Center: Die & Roll */}
        <div className="flex flex-col items-center gap-4 py-8">
          <div className="relative group">
            <div className={`absolute -inset-4 blur-2xl rounded-full transition-all duration-1000 ${isP1Turn ? 'bg-cyan-500/20' : 'bg-red-500/20'}`} />
            <motion.div 
              animate={gameState.isRolling ? { rotate: [0, 90, 180, 270, 360], scale: [1, 1.1, 1] } : {}}
              transition={gameState.isRolling ? { repeat: Infinity, duration: 0.3, ease: 'linear' } : {}}
              className={`w-28 h-28 glass-panel rounded-3xl flex items-center justify-center border-2 relative z-10 shadow-xl transition-colors duration-500 ${isP1Turn ? 'border-cyan-500/50' : 'border-red-500/50'}`}
            >
              {gameState.currentDieValue ? (
                (() => {
                  const Icon = DICE_ICONS[gameState.currentDieValue]!;
                  return <Icon size={56} className={isP1Turn ? 'text-cyan-400' : 'text-red-400'} />;
                })()
              ) : (
                <Zap size={32} className={`animate-pulse ${isP1Turn ? 'text-cyan-500/30' : 'text-red-500/30'}`} />
              )}
            </motion.div>
          </div>

          {!gameState.isGameOver && (
            <motion.button 
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => rollDie()}
              disabled={gameState.currentDieValue !== null || gameState.isRolling || currentPlayer.type === 'ai'}
              className={`w-full py-3 rounded-xl font-black tracking-widest transition-all text-xs ${
                gameState.currentDieValue !== null || gameState.isRolling || currentPlayer.type === 'ai'
                  ? 'bg-white/5 text-white/10 cursor-not-allowed'
                  : 'bg-white text-black shadow-lg'
              }`}
            >
              {gameState.isRolling ? 'SCANNING' : gameState.currentDieValue ? 'DEPLOYING' : 'ROLL DICE'}
            </motion.button>
          )}
        </div>

        {/* Player Info (Bottom) */}
        <div className={`transition-all duration-500 ${isP1Turn ? 'scale-105' : 'opacity-40'}`}>
          <div className="bg-cyan-500/10 rounded-xl p-3 border border-cyan-500/20 mb-2">
            <p className="text-[10px] text-cyan-500/50 uppercase font-bold mb-1">Score</p>
            <p className="text-3xl font-mono font-bold text-cyan-400 leading-none">{gameState.players[0].score}</p>
          </div>
          <div className="flex items-center gap-3 justify-end">
            <h2 className="text-sm font-black truncate neon-text-blue uppercase">{gameState.players[0].name}</h2>
            <RobotAvatar color="cyan" size="sm" active={isP1Turn} />
          </div>
        </div>

        {/* Surrender Button */}
        {!gameState.isGameOver && (
          <button 
            onClick={() => setShowSurrenderConfirm(true)}
            className="mt-4 py-2 px-4 rounded-xl border border-red-500/30 text-red-500/70 text-[10px] font-bold uppercase tracking-widest hover:bg-red-500/10 transition-all flex items-center justify-center gap-2"
          >
            <Zap size={12} className="rotate-180" />
            Surrender
          </button>
        )}
      </div>

      {/* Main Arena: Grids */}
      <div className="flex-1 flex flex-col relative z-10 px-8 py-2 overflow-hidden">
        {/* Opponent Grid (Top) */}
        <div className={`flex-1 flex items-center justify-center pb-4 transition-all duration-700 ${!isP1Turn ? 'scale-100' : 'scale-100'}`}>
          <div className="grid grid-cols-3 gap-4 w-full max-w-lg h-full max-h-[35vh]">
            {gameState.players[1].grid.map((col, colIdx) => (
              <div 
                key={colIdx} 
                onClick={() => !isP1Turn && currentPlayer.type === 'human' && placeDie(colIdx)}
                className={`h-full relative glass-panel rounded-2xl grid grid-rows-3 p-2 gap-2 transition-all border-2 border-transparent ${!isP1Turn && currentPlayer.type === 'human' && col.length < 3 && gameState.currentDieValue ? 'cursor-pointer hover:bg-red-500/10 border-red-500/40' : ''}`}
              >
                <AnimatePresence mode="popLayout">
                  {[0, 1, 2].map((i) => {
                    const val = col[i];
                    if (val === undefined) return <div key={`empty-${colIdx}-${i}`} className="w-full h-full rounded-xl bg-white/[0.02] border border-white/[0.05]" />;
                    const Icon = DICE_ICONS[val]!;
                    const isMultiplied = col.filter(v => v === val).length > 1;
                    return (
                      <motion.div 
                        key={`${colIdx}-${i}-${val}`}
                        initial={{ scale: 0, rotate: 45, y: -10 }}
                        animate={{ scale: 1, rotate: 0, y: 0 }}
                        exit={{ scale: 0, opacity: 0, filter: 'blur(8px)' }}
                        className={`w-full h-full rounded-xl flex items-center justify-center ${isMultiplied ? 'bg-red-500 text-black shadow-[0_0_20px_rgba(239,68,68,0.8)]' : 'bg-white/5 text-red-400 border border-red-500/20'}`}
                      >
                        <Icon size={48} strokeWidth={2.5} className="w-2/3 h-2/3" />
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
                <div className="absolute -bottom-8 left-0 right-0 text-center">
                  <span className="text-sm font-mono font-bold text-red-400">{calculateColumnScore(col)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Laser Divider */}
        <div className="h-16 flex items-center justify-center relative shrink-0">
          <div className="absolute inset-0 flex items-center justify-center">
            <div className={`w-full h-[2px] transition-colors duration-500 ${isP1Turn ? 'bg-cyan-500 shadow-[0_0_20px_rgba(6,182,212,1)]' : 'bg-red-500 shadow-[0_0_20px_rgba(239,68,68,1)]'}`} />
            <div className={`absolute w-4 h-4 rounded-full transition-colors duration-500 ${isP1Turn ? 'bg-cyan-400 shadow-[0_0_25px_rgba(6,182,212,1)]' : 'bg-red-400 shadow-[0_0_25px_rgba(239,68,68,1)]'} animate-ping`} />
          </div>
        </div>

        {/* Player Grid (Bottom) */}
        <div className={`flex-1 flex items-center justify-center pt-4 transition-all duration-700 ${isP1Turn ? 'scale-100' : 'scale-100'}`}>
          <div className="grid grid-cols-3 gap-4 w-full max-w-lg h-full max-h-[35vh]">
            {gameState.players[0].grid.map((col, colIdx) => (
              <div 
                key={colIdx} 
                onClick={() => isP1Turn && placeDie(colIdx)}
                className={`h-full relative glass-panel rounded-2xl grid grid-rows-3 p-2 gap-2 transition-all border-2 border-transparent ${isP1Turn && col.length < 3 && gameState.currentDieValue ? 'cursor-pointer hover:bg-cyan-500/10 border-cyan-500/40' : ''}`}
              >
                <AnimatePresence mode="popLayout">
                  {[0, 1, 2].map((i) => {
                    const val = col[i];
                    if (val === undefined) return <div key={`empty-${colIdx}-${i}`} className="w-full h-full rounded-xl bg-white/[0.02] border border-white/[0.05]" />;
                    const Icon = DICE_ICONS[val]!;
                    const isMultiplied = col.filter(v => v === val).length > 1;
                    return (
                      <motion.div 
                        key={`${colIdx}-${i}-${val}`}
                        initial={{ scale: 0, rotate: -45, y: 10 }}
                        animate={{ scale: 1, rotate: 0, y: 0 }}
                        exit={{ scale: 0, opacity: 0, filter: 'blur(8px)' }}
                        className={`w-full h-full rounded-xl flex items-center justify-center ${isMultiplied ? 'bg-cyan-500 text-black shadow-[0_0_20px_rgba(6,182,212,0.8)]' : 'bg-white/5 text-cyan-400 border border-cyan-500/20'}`}
                      >
                        <Icon size={48} strokeWidth={2.5} className="w-2/3 h-2/3" />
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
                <div className="absolute -top-8 left-0 right-0 text-center">
                  <span className="text-sm font-mono font-bold text-cyan-400">{calculateColumnScore(col)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Game Over Modal */}
      <AnimatePresence>
        {showSurrenderConfirm && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              className="glass-panel p-8 rounded-3xl max-w-sm w-full text-center neon-border"
            >
              <h3 className="text-xl font-black mb-4 neon-text-red italic">TERMINATE MISSION?</h3>
              <p className="text-white/60 text-xs font-mono mb-8 uppercase tracking-widest">Surrendering will result in immediate defeat.</p>
              <div className="flex gap-4">
                <button 
                  onClick={() => setShowSurrenderConfirm(false)}
                  className="flex-1 py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all font-bold text-xs"
                >
                  CANCEL
                </button>
                <button 
                  onClick={handleSurrender}
                  className="flex-1 py-3 rounded-xl bg-red-500 text-black font-black hover:bg-red-400 transition-all text-xs"
                >
                  CONFIRM
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {gameState.isGameOver && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/95 backdrop-blur-xl"
          >
            <motion.div 
              initial={{ scale: 0.8, y: 40 }}
              animate={{ scale: 1, y: 0 }}
              className="glass-panel p-12 rounded-[4rem] max-w-xl w-full text-center neon-border relative overflow-hidden"
            >
              <div className="absolute inset-0 bg-gradient-to-b from-cyan-500/5 to-transparent pointer-events-none" />
              
              <motion.div
                animate={{ rotate: [0, 10, -10, 0], scale: [1, 1.1, 1] }}
                transition={{ repeat: Infinity, duration: 4 }}
              >
                <Trophy className="w-32 h-32 mx-auto mb-8 text-yellow-400 drop-shadow-[0_0_30px_rgba(250,204,21,0.6)]" />
              </motion.div>

              <h2 className="text-6xl font-black mb-4 italic tracking-tighter uppercase">
                {gameState.winner ? (
                  gameState.winner.type === 'human' ? 'Challenge Won' : 'Challenge Lost'
                ) : 'Tie Detected'}
              </h2>
              <p className="text-white/30 font-mono text-sm uppercase tracking-[0.6em] mb-12">Luck Optimization Finalized</p>
              
              {gameState.winner && (
                <div className="space-y-6 mb-12">
                  <div className="p-8 rounded-3xl bg-white/5 border border-white/10">
                    <p className="text-cyan-400 text-xs font-bold uppercase tracking-[0.3em] mb-4">Dominant User</p>
                    <p className="text-5xl font-black neon-text-blue mb-6">{gameState.winner.name}</p>
                    <div className="flex justify-center gap-12">
                      <div className="text-center">
                        <p className="text-[10px] text-white/20 uppercase mb-1">Final Score</p>
                        <p className="text-4xl font-mono font-bold">{gameState.winner.score}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-[10px] text-white/20 uppercase mb-1">Efficiency</p>
                        <p className="text-4xl font-mono font-bold">
                          {gameState.players[0].score + gameState.players[1].score > 0 
                            ? (gameState.winner.score / (gameState.players[0].score + gameState.players[1].score) * 100).toFixed(1) 
                            : '0.0'}%
                        </p>
                      </div>
                    </div>
                  </div>

                  {gameState.gameMode === 'pvp' && (
                    <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 opacity-80">
                      <p className="text-red-400/50 text-[10px] font-bold uppercase tracking-[0.2em] mb-2">Dominated User</p>
                      <div className="flex items-center justify-center gap-8">
                        <p className="text-xl font-black text-white/40 uppercase">
                          {gameState.players.find(p => p.name !== gameState.winner?.name)?.name}
                        </p>
                        <div className="flex gap-4">
                          <div className="text-center">
                            <p className="text-[8px] text-white/20 uppercase">Score</p>
                            <p className="text-lg font-mono font-bold text-white/30">
                              {gameState.players.find(p => p.name !== gameState.winner?.name)?.score}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-6">
                <button 
                  onClick={() => {
                    setSetupMode(null);
                    setNames({ p1: '', p2: '' });
                    setShowSetup(true);
                  }}
                  className="flex-1 py-5 rounded-3xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all font-bold text-lg"
                >
                  EXIT
                </button>
                <button 
                  onClick={() => initGame(gameState.gameMode!, gameState.players[0].name, gameState.players[1].name)}
                  className="flex-1 py-5 rounded-3xl bg-cyan-500 text-black font-black hover:bg-cyan-400 transition-all flex items-center justify-center gap-3 text-lg shadow-[0_0_30px_rgba(6,182,212,0.4)]"
                >
                  <RotateCcw size={24} />
                  REBOOT
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

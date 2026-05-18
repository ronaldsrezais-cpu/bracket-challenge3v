'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Trophy, Users, RotateCcw, Save, Crown, Pencil, Link as LinkIcon, Lock, Unlock, Database, CalendarClock, Copy, ShieldCheck, Cloud, KeyRound } from 'lucide-react';

const DEFAULT_TEAMS = [
  'Winnipeg Jets', 'Wild Card 2', 'Dallas Stars', 'Colorado Avalanche',
  'Vegas Golden Knights', 'Wild Card 1', 'Los Angeles Kings', 'Edmonton Oilers',
  'Toronto Maple Leafs', 'Wild Card 2', 'Florida Panthers', 'Tampa Bay Lightning',
  'Washington Capitals', 'Wild Card 1', 'Carolina Hurricanes', 'New Jersey Devils',
];

const ROUND_NAMES = ['Round 1', 'Round 2', 'Conference Finals', 'Stanley Cup Final'];
const ROUND_POINTS = [1, 2, 4, 8];
const STORAGE_KEY = 'bracket-challenge-mvp-v2';

type Rounds = string[][];
type GameState = {
  gameId: string;
  inviteCode: string;
  gameName: string;
  players: string[];
  teams: string[];
  predictions: Record<string, Rounds>;
  actualResults: Rounds;
  deadline: string;
  isManuallyLocked: boolean;
  savedAt: string | null;
  lastNhlSync: string | null;
};

function Button({ children, onClick, variant = 'primary', className = '', disabled = false }: { children: React.ReactNode; onClick?: () => void; variant?: 'primary' | 'secondary'; className?: string; disabled?: boolean }) {
  const base = 'inline-flex items-center justify-center px-4 py-2 font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed';
  const style = variant === 'secondary' ? 'bg-white/15 hover:bg-white/25 text-white' : 'bg-white hover:bg-slate-200 text-slate-950';
  return <button onClick={onClick} disabled={disabled} className={`${base} ${style} ${className}`}>{children}</button>;
}

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`bg-white/10 border border-white/10 text-white rounded-2xl shadow-xl ${className}`}>{children}</div>;
}

function makeInviteCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

function makeGameId() {
  return `game_${Math.random().toString(36).substring(2, 10)}`;
}

function tomorrowAtNoon() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(12, 0, 0, 0);
  return date.toISOString().slice(0, 16);
}

function blankRounds(): Rounds {
  return [Array(8).fill(''), Array(4).fill(''), Array(2).fill(''), Array(1).fill('')];
}

function initialState(): GameState {
  return {
    gameId: makeGameId(),
    inviteCode: makeInviteCode(),
    gameName: 'NHL Playoff Bracket Challenge',
    players: ['You', 'Friend'],
    teams: DEFAULT_TEAMS,
    predictions: { You: blankRounds(), Friend: blankRounds() },
    actualResults: blankRounds(),
    deadline: tomorrowAtNoon(),
    isManuallyLocked: false,
    savedAt: null,
    lastNhlSync: null,
  };
}

function getInitialState(): GameState {
  if (typeof window === 'undefined') return initialState();
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : initialState();
  } catch {
    return initialState();
  }
}

function getMatchTeams(roundIndex: number, matchIndex: number, baseTeams: string[], source: Rounds) {
  if (roundIndex === 0) return [baseTeams[matchIndex * 2], baseTeams[matchIndex * 2 + 1]];
  return [source[roundIndex - 1][matchIndex * 2] || 'TBD', source[roundIndex - 1][matchIndex * 2 + 1] || 'TBD'];
}

function calculateScore(playerPredictions: Rounds, actualResults: Rounds) {
  let score = 0;
  const details: number[] = [];
  playerPredictions.forEach((round, roundIndex) => {
    let roundScore = 0;
    round.forEach((prediction, matchIndex) => {
      if (prediction && actualResults[roundIndex][matchIndex] && prediction === actualResults[roundIndex][matchIndex]) {
        roundScore += ROUND_POINTS[roundIndex];
      }
    });
    details.push(roundScore);
    score += roundScore;
  });
  return { score, details };
}

function shareUrlFor(gameId: string, inviteCode: string) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-app.com';
  return `${origin}/?game=${gameId}&invite=${inviteCode}`;
}

export default function BracketGame() {
  const [state, setState] = useState<GameState>(getInitialState);
  const [activePlayer, setActivePlayer] = useState('You');
  const [editingTeams, setEditingTeams] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Loaded local MVP. Next step: add Supabase so friends can save to the same online game.');

  const deadlineDate = useMemo(() => new Date(state.deadline), [state.deadline]);
  const deadlinePassed = Number.isFinite(deadlineDate.getTime()) && new Date() > deadlineDate;
  const picksLocked = state.isManuallyLocked || deadlinePassed;
  const shareUrl = shareUrlFor(state.gameId, state.inviteCode);

  useEffect(() => {
    const existingPlayers = Object.keys(state.predictions);
    if (!existingPlayers.includes(activePlayer)) setActivePlayer(existingPlayers[0] || 'You');
  }, [state.predictions, activePlayer]);

  const scores = useMemo(() => {
    return state.players.map((player) => ({ player, ...calculateScore(state.predictions[player] || blankRounds(), state.actualResults) })).sort((a, b) => b.score - a.score);
  }, [state.players, state.predictions, state.actualResults]);

  function persist(nextState: GameState, message = 'Game saved locally.') {
    const withTimestamp = { ...nextState, savedAt: new Date().toISOString() };
    setState(withTimestamp);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(withTimestamp));
    setStatusMessage(message);
  }

  function updateState(patch: Partial<GameState>, message: string) {
    persist({ ...state, ...patch }, message);
  }

  function updateTeam(index: number, value: string) {
    const teams = [...state.teams];
    teams[index] = value;
    updateState({ teams }, 'Teams updated and saved locally.');
  }

  function updatePlayerName(index: number, value: string) {
    const oldName = state.players[index];
    const cleanName = value.trim() || `Player ${index + 1}`;
    const players = [...state.players];
    players[index] = cleanName;
    const predictions = { ...state.predictions };
    if (oldName !== cleanName) {
      predictions[cleanName] = predictions[oldName] || blankRounds();
      delete predictions[oldName];
    }
    persist({ ...state, players, predictions }, 'Player name updated.');
    setActivePlayer(cleanName);
  }

  function addPlayer() {
    const name = `Player ${state.players.length + 1}`;
    persist({ ...state, players: [...state.players, name], predictions: { ...state.predictions, [name]: blankRounds() } }, 'New player added.');
  }

  function updatePrediction(player: string, roundIndex: number, matchIndex: number, winner: string) {
    if (picksLocked) {
      setStatusMessage('Predictions are locked. Unlock manually or move the deadline if this is still a test game.');
      return;
    }
    const predictions = structuredClone(state.predictions);
    predictions[player][roundIndex][matchIndex] = winner;
    for (let r = roundIndex + 1; r < predictions[player].length; r++) {
      predictions[player][r] = predictions[player][r].map((existing) => {
        if (!existing) return existing;
        const validTeams = predictions[player][r - 1].filter(Boolean);
        return validTeams.includes(existing) ? existing : '';
      });
    }
    persist({ ...state, predictions }, `${player}'s pick saved.`);
  }

  function updateActual(roundIndex: number, matchIndex: number, winner: string) {
    const actualResults = structuredClone(state.actualResults);
    actualResults[roundIndex][matchIndex] = winner;
    for (let r = roundIndex + 1; r < actualResults.length; r++) {
      actualResults[r] = actualResults[r].map((existing) => {
        if (!existing) return existing;
        const validTeams = actualResults[r - 1].filter(Boolean);
        return validTeams.includes(existing) ? existing : '';
      });
    }
    persist({ ...state, actualResults }, 'Actual result saved and scores recalculated.');
  }

  function resetGame() {
    const fresh = initialState();
    persist(fresh, 'New game created.');
    setActivePlayer(fresh.players[0]);
  }

  function copyShareLink() {
    navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    setStatusMessage('Invite link copied. In this first version, the link opens the app; shared database saving comes next.');
    setTimeout(() => setCopied(false), 1800);
  }

  function mockNhlImport() {
    const demoTeams = [
      'Winnipeg Jets', 'St. Louis Blues', 'Dallas Stars', 'Colorado Avalanche',
      'Vegas Golden Knights', 'Minnesota Wild', 'Los Angeles Kings', 'Edmonton Oilers',
      'Toronto Maple Leafs', 'Ottawa Senators', 'Florida Panthers', 'Tampa Bay Lightning',
      'Washington Capitals', 'Montreal Canadiens', 'Carolina Hurricanes', 'New Jersey Devils',
    ];
    persist({ ...state, teams: demoTeams, lastNhlSync: new Date().toISOString() }, 'Demo NHL playoff teams imported.');
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <motion.header initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm text-slate-200 mb-3"><Trophy size={16} /> Playoff prediction MVP</div>
            <h1 className="text-3xl md:text-5xl font-bold tracking-tight">Bracket Challenge</h1>
            <p className="text-slate-300 mt-2 max-w-2xl">Create a game, invite friends, lock picks after a deadline, enter real results, and track the winner.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setEditingTeams((v) => !v)} className="rounded-2xl"><Pencil size={16} className="mr-2" /> {editingTeams ? 'Hide setup' : 'Setup'}</Button>
            <Button variant="secondary" onClick={() => updateState({ isManuallyLocked: !state.isManuallyLocked }, state.isManuallyLocked ? 'Predictions manually unlocked.' : 'Predictions manually locked.')} className="rounded-2xl">
              {picksLocked ? <Unlock size={16} className="mr-2" /> : <Lock size={16} className="mr-2" />}{state.isManuallyLocked ? 'Unlock' : 'Lock picks'}
            </Button>
            <Button variant="secondary" onClick={resetGame} className="rounded-2xl"><RotateCcw size={16} className="mr-2" /> New game</Button>
          </div>
        </motion.header>

        <Card><div className="p-5 grid lg:grid-cols-4 gap-4 items-center">
          <div className="lg:col-span-2"><div className="flex items-center gap-2 text-lg font-semibold mb-1"><LinkIcon size={18} /> Shareable game</div><div className="rounded-xl bg-slate-900/90 border border-white/10 p-3 text-sm text-slate-300 overflow-x-auto">{shareUrl}</div></div>
          <div><div className="text-sm text-slate-400 mb-1">Invite code</div><div className="flex gap-2"><div className="rounded-xl bg-white text-slate-950 px-4 py-2 font-bold tracking-widest">{state.inviteCode}</div><Button variant="secondary" className="rounded-xl" onClick={() => updateState({ inviteCode: makeInviteCode() }, 'New invite code generated.')}><KeyRound size={16} /></Button></div></div>
          <Button onClick={copyShareLink} className="rounded-2xl h-12"><Copy size={16} className="mr-2" /> {copied ? 'Copied' : 'Copy invite link'}</Button>
        </div></Card>

        <section className="grid lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2"><div className="p-5"><div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4"><div><div className="flex items-center gap-2 mb-1"><Users size={18} /><h2 className="text-xl font-semibold">Players</h2></div><p className="text-sm text-slate-300">Each player has a separate bracket. Picks lock at the deadline.</p></div><Button onClick={addPlayer} variant="secondary" className="rounded-2xl">Add player</Button></div><div className="flex gap-3 flex-wrap">{state.players.map((player, index) => (<div key={`${player}-${index}`} className={`rounded-2xl p-2 border ${activePlayer === player ? 'bg-white text-slate-950 border-white' : 'bg-white/10 border-white/10'}`}><button onClick={() => setActivePlayer(player)} className="font-semibold px-3 py-1">{player}'s bracket</button><input value={player} onChange={(e) => updatePlayerName(index, e.target.value)} className={`block w-36 rounded-xl px-3 py-2 text-sm outline-none ${activePlayer === player ? 'bg-slate-100 text-slate-950' : 'bg-slate-900 text-white'}`} /></div>))}</div></div></Card>
          <Card><div className="p-5"><div className="flex items-center gap-2 mb-4"><Crown size={18} /><h2 className="text-xl font-semibold">Scoreboard</h2></div><div className="space-y-3">{scores.map((item, index) => (<div key={item.player} className="flex items-center justify-between bg-white/10 rounded-2xl p-3"><div><div className="font-semibold">{index === 0 ? '🏆 ' : ''}{item.player}</div><div className="text-xs text-slate-300">By round: {item.details.join(' / ')}</div></div><div className="text-2xl font-bold">{item.score}</div></div>))}</div>{state.actualResults[3][0] && <div className="mt-4 rounded-2xl bg-white text-slate-950 p-3 font-semibold">Actual champion: {state.actualResults[3][0]}</div>}</div></Card>
        </section>

        <section className="grid lg:grid-cols-3 gap-4">
          <Card><div className="p-5"><div className="flex items-center gap-2 mb-3"><CalendarClock size={18} /><h2 className="text-xl font-semibold">Deadline lock</h2></div><input type="datetime-local" value={state.deadline} onChange={(e) => updateState({ deadline: e.target.value }, 'Deadline updated.')} className="w-full rounded-xl bg-slate-900 border border-white/10 px-3 py-2 outline-none focus:ring-2 focus:ring-white/40" /><div className={`mt-3 rounded-2xl p-3 text-sm ${picksLocked ? 'bg-red-500/20 text-red-100' : 'bg-emerald-500/20 text-emerald-100'}`}>{picksLocked ? 'Predictions are locked.' : 'Predictions are open.'}</div></div></Card>
          <Card><div className="p-5"><div className="flex items-center gap-2 mb-3"><Cloud size={18} /><h2 className="text-xl font-semibold">Saved brackets</h2></div><p className="text-sm text-slate-300 mb-3">This first version saves in your browser. Online shared saving is the next step.</p><Button onClick={() => persist(state, 'Saved locally again.')} className="rounded-2xl w-full"><Save size={16} className="mr-2" /> Save now</Button><div className="text-xs text-slate-400 mt-3">Last saved: {state.savedAt ? new Date(state.savedAt).toLocaleString() : 'Not yet'}</div></div></Card>
          <Card><div className="p-5"><div className="flex items-center gap-2 mb-3"><Database size={18} /><h2 className="text-xl font-semibold">NHL data</h2></div><p className="text-sm text-slate-300 mb-3">Use manual entry now. Later, connect a backend sync to NHL schedule/results data.</p><Button onClick={mockNhlImport} variant="secondary" className="rounded-2xl w-full">Import demo NHL teams</Button><div className="text-xs text-slate-400 mt-3">Last sync: {state.lastNhlSync ? new Date(state.lastNhlSync).toLocaleString() : 'Not synced'}</div></div></Card>
        </section>

        {editingTeams && <Card><div className="p-5"><h2 className="text-xl font-semibold mb-4">Setup playoff teams</h2><div className="grid sm:grid-cols-2 md:grid-cols-4 gap-3">{state.teams.map((team, index) => (<input key={index} value={team} onChange={(e) => updateTeam(index, e.target.value)} className="rounded-xl bg-slate-900 border border-white/10 px-3 py-2 outline-none focus:ring-2 focus:ring-white/40" placeholder={`Seed ${index + 1}`} />))}</div></div></Card>}

        <main className="grid xl:grid-cols-2 gap-6">
          <BracketPanel title={`${activePlayer}'s predictions`} mode="prediction" locked={picksLocked} baseTeams={state.teams} source={state.predictions[activePlayer] || blankRounds()} values={state.predictions[activePlayer] || blankRounds()} onPick={(roundIndex, matchIndex, winner) => updatePrediction(activePlayer, roundIndex, matchIndex, winner)} />
          <BracketPanel title="Actual results" mode="actual" locked={false} baseTeams={state.teams} source={state.actualResults} values={state.actualResults} onPick={updateActual} />
        </main>

        <Card><div className="p-5 grid lg:grid-cols-2 gap-5"><div><h2 className="text-xl font-semibold flex items-center gap-2"><ShieldCheck size={18} /> Production note</h2><p className="mt-3 text-sm text-slate-300">This package is ready to deploy as a basic website. To make the invite link truly shared between different people/devices, the next step is adding Supabase database saving.</p></div><div><h2 className="text-xl font-semibold mb-3">Status</h2><div className="rounded-2xl bg-slate-900 border border-white/10 p-4 text-slate-300">{statusMessage}</div></div></div></Card>
      </div>
    </div>
  );
}

function BracketPanel({ title, mode, locked, baseTeams, source, values, onPick }: { title: string; mode: 'prediction' | 'actual'; locked: boolean; baseTeams: string[]; source: Rounds; values: Rounds; onPick: (roundIndex: number, matchIndex: number, winner: string) => void; }) {
  return (
    <Card className="overflow-hidden"><div className="p-5"><div className="flex items-center justify-between gap-4 mb-5"><h2 className="text-2xl font-bold">{title}</h2>{locked && <div className="inline-flex items-center gap-2 rounded-full bg-red-500/20 text-red-100 px-3 py-1 text-sm"><Lock size={14} /> Locked</div>}</div><div className="grid md:grid-cols-4 gap-4 overflow-x-auto pb-2">{ROUND_NAMES.map((roundName, roundIndex) => (<div key={roundName} className="min-w-[210px] space-y-4"><div><h3 className="font-semibold">{roundName}</h3><p className="text-xs text-slate-400">{ROUND_POINTS[roundIndex]} pts per correct pick</p></div>{values[roundIndex].map((winner, matchIndex) => { const [teamA, teamB] = getMatchTeams(roundIndex, matchIndex, baseTeams, source); const isDisabled = locked || teamA === 'TBD' || teamB === 'TBD'; return (<div key={`${roundIndex}-${matchIndex}`} className="rounded-2xl bg-slate-900/80 p-3 border border-white/10"><div className="text-xs text-slate-400 mb-2">Series {matchIndex + 1}</div>{[teamA, teamB].map((team) => (<button key={team} disabled={isDisabled || team === 'TBD'} onClick={() => onPick(roundIndex, matchIndex, team)} className={`w-full text-left rounded-xl px-3 py-2 mb-2 transition border ${winner === team ? mode === 'actual' ? 'bg-emerald-400 text-slate-950 border-emerald-200 font-bold' : 'bg-sky-300 text-slate-950 border-sky-100 font-bold' : 'bg-white/5 hover:bg-white/10 border-white/10 text-white'} ${isDisabled || team === 'TBD' ? 'opacity-50 cursor-not-allowed' : ''}`}>{team}</button>))}{winner && <div className="text-xs text-slate-400 mt-1">Selected: {winner}</div>}</div>); })}</div>))}</div></div></Card>
  );
}

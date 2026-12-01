import React, { useState, useEffect } from 'react';
import { Gamepad2, Search, Grid, Brain, Link2, FileEdit, Shuffle, Volume2, VolumeX } from 'lucide-react';
import WordSearch from './WordSearch';
import CrosswordGenerator from './CrosswordGenerator';
import MemoryMatrix from './MemoryMatrix';
import MatchingPairs from './MatchingPairs';
import FillBlanks from './FillBlanks';
import UnscrambleLetters from './UnscrambleLetters';
import { setGameAudioMuted, isGameAudioMuted, gameAudio } from '../lib/gameAudio';

const GAME_CATALOG = [
  {
    id: 'puzzle',
    name: 'Cari Kata',
    shortDesc: 'Grid pencarian huruf interaktif',
    icon: Search,
  },
  {
    id: 'crossword',
    name: 'Teka-Teki Silang',
    shortDesc: 'TTS layar kelas & lembar cetak',
    icon: Grid,
  },
  {
    id: 'memory-matrix',
    name: 'Memory Matrix',
    shortDesc: 'Kartu pasangan daya ingat',
    icon: Brain,
  },
  {
    id: 'matching-pairs',
    name: 'Matching Pairs',
    shortDesc: 'Jodohkan istilah & definisi',
    icon: Link2,
  },
  {
    id: 'fill-blanks',
    name: 'Fill in the Blanks',
    shortDesc: 'Lengkapi kalimat rumpang murid',
    icon: FileEdit,
  },
  {
    id: 'unscramble-letters',
    name: 'Unscramble Letters',
    shortDesc: 'Susun huruf acak jadi istilah',
    icon: Shuffle,
  },
];

export default function GamesHub() {
  const [selectedGame, setSelectedGame] = useState('puzzle');
  const [muted, setMuted] = useState(() => isGameAudioMuted());

  useEffect(() => {
    const saved = localStorage.getItem('pemuryadi_gamesTab');
    if (saved && GAME_CATALOG.some(g => g.id === saved)) {
      setSelectedGame(saved);
    }
  }, []);

  const handleSelectGame = (id: string) => {
    gameAudio.click();
    setSelectedGame(id);
    localStorage.setItem('pemuryadi_gamesTab', id);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setGameAudioMuted(next);
  };

  return (
    <div className="flex flex-col h-full bg-gray-50 text-gray-900">
      {/* Header Standar Website */}
      <div className="bg-white border-b border-gray-200 px-6 py-5 shrink-0">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-center text-blue-600 shrink-0">
              <Gamepad2 size={20} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900 tracking-tight">Games Center</h1>
              <p className="text-xs sm:text-sm text-gray-500">
                Main langsung di proyektor kelas, cetak lembar aktivitas murid &amp; kunci jawaban, atau susun soal otomatis dengan AI.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleMute}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-2 transition-colors ${
              muted
                ? 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                : 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100/70'
            }`}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            <span>{muted ? 'Efek Suara: Mati' : 'Efek Suara: Aktif'}</span>
          </button>
        </div>

        {/* Kartu Navigasi Game — Standar Card & Border Website */}
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {GAME_CATALOG.map(game => {
            const Icon = game.icon;
            const active = selectedGame === game.id;
            return (
              <button
                key={game.id}
                type="button"
                onClick={() => handleSelectGame(game.id)}
                className={`text-left p-3 rounded-xl border transition-colors flex items-start gap-2.5 ${
                  active
                    ? 'bg-blue-50 border-blue-600 text-blue-700 shadow-sm'
                    : 'bg-white border-gray-200 text-gray-800 hover:border-blue-300 hover:bg-gray-50/70'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                    active ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  <Icon size={15} />
                </div>
                <div className="min-w-0">
                  <div className={`text-xs font-bold leading-snug truncate ${active ? 'text-blue-700' : 'text-gray-900'}`}>
                    {game.name}
                  </div>
                  <div className="text-[11px] text-gray-500 leading-tight mt-0.5 line-clamp-1">
                    {game.shortDesc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Area Permainan Aktif */}
      <div className="flex-1 overflow-auto p-4 md:p-6">
        <div className="max-w-7xl mx-auto">
          {selectedGame === 'puzzle' && <WordSearch />}
          {selectedGame === 'crossword' && <CrosswordGenerator />}
          {selectedGame === 'memory-matrix' && <MemoryMatrix />}
          {selectedGame === 'matching-pairs' && <MatchingPairs />}
          {selectedGame === 'fill-blanks' && <FillBlanks />}
          {selectedGame === 'unscramble-letters' && <UnscrambleLetters />}
        </div>
      </div>
    </div>
  );
}

'use client';

import { usePartyStore } from '@/store/partyStore';
import { Clock, Plus, Camera, X, Pin, Volume2, VolumeX } from 'lucide-react';
import { useMemo, useState, useEffect } from 'react';
import { EvidenceCategory, SuspectedRegion } from '@/types';
import { isMuted, playEvidenceSound, playPingSound, playTimerWarning, playUIClick, setMuted, startAmbientDrone } from '@/lib/sounds';

const CATEGORIES: EvidenceCategory[] = ['Language', 'Road', 'Terrain', 'Architecture', 'Vegetation', 'Misc'];
const REGIONS: SuspectedRegion[] = ['Europe', 'Balkans', 'Middle East', 'North Africa', 'South America', 'East Asia', 'North America', 'Southeast Asia', 'Oceania', 'Sub-Saharan Africa'];
const REACTIONS = ['👍', '🔥', '🤔'] as const;

function timeAgo(ts: number) {
  const diff = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

export default function CoopHUD() {
  const { updateStatus, addEvidence, evidence, gameMode, timerRemaining, pinEvidence, reactToEvidence, voteRegion, regionVotes, sendCluePing, lastPing } = usePartyStore();
  const [showEvidenceForm, setShowEvidenceForm] = useState(false);
  const [showBoard, setShowBoard] = useState(false);
  const [noteContent, setNoteContent] = useState('');
  const [category, setCategory] = useState<EvidenceCategory>('Misc');
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [selectedGalleryImage, setSelectedGalleryImage] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<EvidenceCategory | 'All'>('All');
  const [muted, setMutedUI] = useState(isMuted());

  const votesCount = useMemo(() => {
    const tally: Record<string, number> = {};
    REGIONS.forEach((r) => (tally[r] = 0));
    Object.values(regionVotes).forEach((r) => {
      tally[r] = (tally[r] || 0) + 1;
    });
    return tally;
  }, [regionVotes]);

  const leading = useMemo(() => {
    return REGIONS.reduce((best, r) => (votesCount[r] > votesCount[best] ? r : best), REGIONS[0]);
  }, [votesCount]);

  const filteredEvidence = useMemo(() => {
    const base = [...evidence].sort((a, b) => (a.pinned === b.pinned ? b.timestamp - a.timestamp : a.pinned ? -1 : 1));
    return filterCategory === 'All' ? base : base.filter((e) => e.category === filterCategory);
  }, [evidence, filterCategory]);

  useEffect(() => {
    startAmbientDrone();
  }, []);

  useEffect(() => {
    if (timerRemaining === 30) playTimerWarning();
  }, [timerRemaining]);

  useEffect(() => {
    if (lastPing) playPingSound();
  }, [lastPing]);

  useEffect(() => {
    const handleSnapshotReady = (e: Event) => {
      const dataUrl = (e as CustomEvent<string>).detail;
      setScreenshot(dataUrl);
      setNoteContent((prev) => prev || 'Visual Evidence');
    };
    window.addEventListener('mapillary-snapshot-ready', handleSnapshotReady);
    return () => window.removeEventListener('mapillary-snapshot-ready', handleSnapshotReady);
  }, []);

  const takeScreenshot = () => window.dispatchEvent(new CustomEvent('mapillary-request-snapshot'));

  const handlePasteScreenshot = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    const imageItem = Array.from(items).find((item) => item.type.startsWith('image/'));
    if (!imageItem) return;

    const file = imageItem.getAsFile();
    if (!file) return;

    e.preventDefault();
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (!result) return;
      setScreenshot(result);
      setNoteContent((prev) => prev || 'Visual Evidence');
    };
    reader.readAsDataURL(file);
  };

  const handleAddEvidence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim() && !screenshot) return;
    addEvidence(noteContent || 'Visual Evidence', category, screenshot ? 'screenshot' : 'note', screenshot || undefined);
    playEvidenceSound();
    setNoteContent('');
    setScreenshot(null);
    setShowEvidenceForm(false);
    updateStatus('Exploring');
  };

  return (
    <>
      <div className="absolute top-4 right-4 z-50">
        <button
          onClick={() => {
            const next = !muted;
            setMuted(next);
            setMutedUI(next);
            playUIClick();
          }}
          className="px-3 py-2 rounded-xl border border-white/20 bg-black/40 text-white text-xs font-bold"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {gameMode === 'FAST' && (
        <div className="absolute top-6 left-1/2 -translate-x-1/2 z-40 px-6 py-3 rounded-xl bg-black/50 border border-white/10 text-white font-mono text-2xl">
          <Clock className="inline w-4 h-4 mr-2" />{Math.floor(timerRemaining / 60)}:{String(timerRemaining % 60).padStart(2, '0')}
        </div>
      )}

      <div className="absolute top-6 right-6 z-40 flex flex-col items-end gap-3">
        <button onClick={() => setShowBoard(!showBoard)} className="px-5 py-3 rounded-xl bg-blue-700 text-white font-bold border border-blue-400/30">EVIDENCE {evidence.length}</button>
        <button onClick={() => { setShowEvidenceForm(!showEvidenceForm); updateStatus(showEvidenceForm ? 'Exploring' : 'Viewing Evidence'); }} className="px-5 py-3 rounded-xl bg-white/10 text-white font-bold border border-white/10">ADD CLUE</button>
      </div>

      <div className="absolute bottom-8 left-8 z-40 w-[420px] rounded-2xl bg-black/55 border border-white/10 p-4">
        <div className="text-xs text-white/40 font-black tracking-widest mb-3">TEAM THEORY</div>
        <div className="flex flex-wrap gap-2">
          {REGIONS.map((region) => (
            <button
              key={region}
              onClick={() => { voteRegion(region); playUIClick(); }}
              className={`px-3 py-1 rounded-full text-xs border ${leading === region ? 'border-emerald-400 animate-glow-pulse' : 'border-white/20'} text-white bg-white/5`}
            >
              {region} <span className="text-blue-300">{votesCount[region] || 0}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-40">
        <button onClick={() => { sendCluePing(); playPingSound(); }} className="px-6 py-3 rounded-xl bg-amber-600/90 text-white font-black border border-amber-300/30">INTERESTING CLUE</button>
      </div>

      {lastPing && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-100 animate-slide-up">
          {lastPing.playerName} found an important clue
        </div>
      )}

      {showEvidenceForm && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-6 bg-slate-950/50 backdrop-blur-sm">
          <div className="bg-slate-900 border border-white/10 rounded-3xl p-8 w-full max-w-md shadow-2xl">
            <h2 className="text-xl font-black text-white mb-6 flex items-center justify-between">
              <div className="flex items-center gap-2"><Plus className="w-5 h-5 text-blue-400" />ADD EVIDENCE</div>
              <button type="button" onClick={takeScreenshot} className="flex items-center gap-2 px-4 py-2 bg-white/5 text-white rounded-xl text-xs font-black border border-white/10"><Camera className="w-4 h-4" />SNAPSHOT</button>
            </h2>
            <form onSubmit={handleAddEvidence} className="space-y-4">
              {screenshot && <img src={screenshot} alt="Evidence" className="w-full rounded-xl border border-white/10 aspect-video object-cover" />}
              <textarea
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                onPaste={handlePasteScreenshot}
                placeholder="Describe this clue (or Ctrl+V an image)"
                className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white min-h-[90px]"
              />
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => (
                  <button key={c} type="button" onClick={() => setCategory(c)} className={`px-3 py-1 rounded-full text-xs border ${category === c ? 'border-blue-400 bg-blue-500/20 text-blue-200' : 'border-white/20 text-white/70'}`}>{c}</button>
                ))}
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => { setShowEvidenceForm(false); updateStatus('Exploring'); }} className="flex-1 p-3 bg-white/10 text-white rounded-xl">Cancel</button>
                <button type="submit" className="flex-1 p-3 bg-blue-600 text-white rounded-xl font-bold">Save Clue</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBoard && (
        <div className="absolute inset-y-0 right-0 w-full max-w-2xl z-40 p-4">
          <div className="h-full bg-slate-950/92 border border-white/10 rounded-3xl flex flex-col overflow-hidden">
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <div className="text-white font-black">Evidence Board</div>
              <button onClick={() => setShowBoard(false)} className="text-white/60"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-3 flex flex-wrap gap-2 border-b border-white/10">
              <button onClick={() => setFilterCategory('All')} className={`px-2 py-1 rounded text-xs ${filterCategory === 'All' ? 'bg-blue-600 text-white' : 'bg-white/10 text-white/70'}`}>All</button>
              {CATEGORIES.map((c) => <button key={c} onClick={() => setFilterCategory(c)} className={`px-2 py-1 rounded text-xs ${filterCategory === c ? 'bg-blue-600 text-white' : 'bg-white/10 text-white/70'}`}>{c}</button>)}
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 tactical-scrollbar">
              {filteredEvidence.map((item, idx) => (
                <div key={item.id} className="p-4 bg-white/5 border border-white/10 rounded-2xl hover:scale-[1.01] hover:border-blue-400/40 transition-all animate-evidence-in" style={{ animationDelay: `${idx * 40}ms` }}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-white text-sm font-bold">{item.playerName} <span className="text-white/40 text-xs">{timeAgo(item.timestamp)}</span></div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] px-2 py-1 rounded bg-blue-500/20 text-blue-200">{item.category}</span>
                      <button onClick={() => pinEvidence(item.id)}><Pin className={`w-4 h-4 ${item.pinned ? 'text-amber-300' : 'text-white/40'}`} /></button>
                    </div>
                  </div>
                  {item.image && (
                    <div className="mb-2 rounded-xl overflow-hidden border border-white/10 cursor-pointer" onClick={() => setSelectedGalleryImage(item.image || null)}>
                      <img src={item.image} alt="Evidence" className="w-full aspect-video object-cover" />
                    </div>
                  )}
                  <div className="text-white/80 text-sm mb-3">{item.content}</div>
                  <div className="flex items-center gap-2">
                    {REACTIONS.map((emoji, i) => (
                      <button key={`${item.id}-${emoji}-${i}`} onClick={() => reactToEvidence(item.id, emoji)} className="px-2 py-1 rounded-lg bg-white/10 text-xs text-white">
                        {emoji} {item.reactions[emoji]?.length || 0}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {selectedGalleryImage && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-8" onClick={() => setSelectedGalleryImage(null)}>
          <button className="absolute top-6 right-6 text-white" onClick={() => setSelectedGalleryImage(null)}><X className="w-8 h-8" /></button>
          <img src={selectedGalleryImage} alt="Fullscreen Evidence" className="max-w-full max-h-full object-contain rounded-2xl border border-white/10" />
          <div className="absolute bottom-4 px-3 py-2 rounded bg-black/40 text-xs text-white/70">Fullscreen Evidence</div>
        </div>
      )}
    </>
  );
}


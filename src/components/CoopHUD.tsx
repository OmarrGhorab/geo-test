'use client';

import { usePartyStore } from '@/store/partyStore';
import { usePartyStore as useEvidenceStore } from '@/store/partyStore'; // Same store
import { 
  Users, 
  MessageSquare, 
  Tag, 
  Plus, 
  Clock, 
  ChevronRight,
  Eye,
  MapPin,
  ClipboardList,
  Navigation,
  Camera,
  X,
  Maximize2
} from 'lucide-react';
import { useState, useEffect } from 'react';

export default function CoopHUD() {
  const { 
    players, 
    me, 
    updateStatus, 
    addEvidence, 
    evidence,
    gameMode,
    timerRemaining
  } = usePartyStore();
  
  const [showEvidenceForm, setShowEvidenceForm] = useState(false);
  const [showBoard, setShowBoard] = useState(false);
  const [noteContent, setNoteContent] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [selectedGalleryImage, setSelectedGalleryImage] = useState<string | null>(null);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Listen for snapshot results from PanoramaViewer
  useEffect(() => {
    const handleSnapshotReady = (e: any) => {
      const dataUrl = e.detail;
      console.log('[HUD] Snapshot received, size:', dataUrl?.length);
      setScreenshot(dataUrl);
      setNoteContent(prev => prev || 'Visual Evidence');
    };
    window.addEventListener('mapillary-snapshot-ready', handleSnapshotReady);
    return () => window.removeEventListener('mapillary-snapshot-ready', handleSnapshotReady);
  }, []); // Remove noteContent dependency to prevent constant re-binding

  // Debug: Log evidence updates
  useEffect(() => {
    console.log('[HUD] Evidence updated, count:', evidence.length);
  }, [evidence]);

  // Support Ctrl+V paste for images
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (!showEvidenceForm) return;
      
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const blob = items[i].getAsFile();
          if (blob) {
            const reader = new FileReader();
            reader.onload = (event) => {
              const dataUrl = event.target?.result as string;
              setScreenshot(dataUrl);
              if (!noteContent) setNoteContent('Pasted Evidence');
            };
            reader.readAsDataURL(blob);
          }
          break;
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [showEvidenceForm, noteContent]);

  const takeScreenshot = () => {
    // Request a snapshot from the PanoramaViewer component
    window.dispatchEvent(new CustomEvent('mapillary-request-snapshot'));
  };

  const handleAddEvidence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim() && !screenshot) {
      console.warn('[HUD] Cannot add evidence: empty content and no screenshot');
      alert('Please add some text or take a screenshot first!');
      return;
    }
    
    const tags = tagInput.split(',').map(t => t.trim()).filter(t => t !== '');
    const type = screenshot ? 'screenshot' : 'note';
    
    console.log('[HUD] Sending evidence:', { 
      type, 
      contentLength: noteContent.length, 
      hasImage: !!screenshot,
      imageSize: screenshot?.length,
      tags
    });

    addEvidence(noteContent || (screenshot ? 'Visual Evidence' : ''), tags, type, screenshot || undefined);
    
    // Show confirmation
    alert('Evidence added successfully!');
    
    setNoteContent('');
    setTagInput('');
    setScreenshot(null);
    setShowEvidenceForm(false);
    updateStatus('Exploring');
  };

  return (
    <>
      {/* Top Center: Timer (Fast Mode Only) */}
      {gameMode === 'FAST' && (
        <div className="absolute top-6 left-1/2 -translate-x-1/2 z-40">
          <div className={`
            px-8 py-3 rounded-2xl backdrop-blur-2xl border flex items-center gap-4 transition-all duration-500
            ${timerRemaining <= 30 
              ? 'bg-red-500/20 border-red-500/40 shadow-[0_0_30px_rgba(239,68,68,0.2)] animate-pulse' 
              : 'bg-slate-950/80 border-white/10 shadow-2xl'}
          `}>
            <div className="flex flex-col items-center">
              <span className="text-[9px] font-black text-white/40 uppercase tracking-[0.2em] mb-1">Investigation Time</span>
              <div className="flex items-center gap-3">
                <Clock className={`w-5 h-5 ${timerRemaining <= 30 ? 'text-red-400' : 'text-blue-400'}`} />
                <span className={`text-3xl font-black font-mono tracking-wider ${timerRemaining <= 30 ? 'text-red-400' : 'text-white'}`}>
                  {formatTime(timerRemaining)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top Left: Players Status */}
      <div className="absolute top-6 left-6 z-40 flex flex-col gap-2">
        <div className="bg-slate-950/80 backdrop-blur-xl border border-white/10 rounded-2xl p-4 shadow-2xl min-w-[200px]">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-4 h-4 text-blue-400" />
            <h3 className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em]">Investigation Team</h3>
          </div>
          
          <div className="space-y-3">
            {players.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <div className={`w-1.5 h-1.5 rounded-full ${p.id === me?.id ? 'bg-blue-400' : 'bg-white/20'}`} />
                  <span className={`text-xs font-bold ${p.id === me?.id ? 'text-white' : 'text-white/60'}`}>
                    {p.name} {p.id === me?.id ? '(You)' : ''}
                  </span>
                </div>
                <span className={`text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-tighter ${
                  p.status === 'Exploring' ? 'bg-emerald-500/10 text-emerald-400' :
                  p.status === 'Viewing Evidence' ? 'bg-blue-500/10 text-blue-400' :
                  'bg-amber-500/10 text-amber-400'
                }`}>
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Right: Evidence Board Toggle & Quick Add */}
      <div className="absolute top-6 right-6 z-40 flex flex-col items-end gap-3">
        <button
          onClick={() => setShowBoard(!showBoard)}
          className="flex items-center gap-3 px-6 py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-black text-sm transition-all shadow-[0_10px_30px_rgba(37,99,235,0.3)] hover:scale-105 active:scale-95 group"
        >
          <ClipboardList className="w-5 h-5" />
          EVIDENCE BOARD
          <span className="bg-white/20 px-2 py-0.5 rounded-lg text-[10px]">{evidence.length}</span>
        </button>

        <button
          onClick={() => {
            setShowEvidenceForm(!showEvidenceForm);
            updateStatus(showEvidenceForm ? 'Exploring' : 'Viewing Evidence');
          }}
          className="flex items-center gap-3 px-6 py-4 bg-white/5 hover:bg-white/10 text-white border border-white/10 backdrop-blur-xl rounded-2xl font-black text-sm transition-all hover:scale-105 active:scale-95"
        >
          <Plus className="w-5 h-5" />
          ADD CLUE
        </button>

        {/* Host Only: Final Guess Trigger */}
        {players[0]?.id === me?.id && (
          <button
            onClick={() => usePartyStore.getState().setPhase('GUESSING')}
            className="flex items-center gap-3 px-6 py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl font-black text-sm transition-all shadow-[0_10px_30px_rgba(16,185,129,0.3)] hover:scale-105 active:scale-95 group"
          >
            <Navigation className="w-5 h-5" />
            FINAL GUESS
          </button>
        )}
      </div>

      {/* Evidence Quick Form Modal */}
      {showEvidenceForm && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-6 bg-slate-950/40 backdrop-blur-sm">
          <div className="bg-slate-900 border border-white/10 rounded-3xl p-8 w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
            <h2 className="text-xl font-black text-white mb-6 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-blue-400" />
                ADD EVIDENCE
              </div>
              <button 
                type="button"
                onClick={takeScreenshot}
                className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-black transition-all border border-white/5"
              >
                <Camera className="w-4 h-4" />
                TAKE SNAPSHOT
              </button>
            </h2>
            
            <form onSubmit={handleAddEvidence} className="space-y-6">
              {screenshot && (
                <div 
                  className="relative rounded-2xl overflow-hidden border border-blue-500/50 aspect-video group cursor-zoom-in"
                  onClick={() => setSelectedGalleryImage(screenshot)}
                >
                  <img src={screenshot} alt="Evidence" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  <div className="absolute inset-0 bg-blue-500/10 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                    <Maximize2 className="w-6 h-6 text-white" />
                  </div>
                  <button 
                    type="button"
                    onClick={() => setScreenshot(null)}
                    className="absolute top-2 right-2 p-2 bg-black/60 text-white rounded-lg hover:bg-red-500 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <div className="absolute bottom-3 left-3 bg-blue-600 px-2 py-1 rounded text-[8px] font-black uppercase tracking-widest text-white shadow-lg">
                    Captured Snapshot
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-black text-white/30 uppercase tracking-widest mb-2">
                  {screenshot ? 'Caption / Description' : 'Note Content'}
                </label>
                <textarea
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder={screenshot ? 'What did you find in this view?' : 'e.g., Found a road sign for Route 66...'}
                  className="w-full bg-black/40 border border-white/5 rounded-2xl p-4 text-white placeholder:text-white/20 focus:outline-hidden focus:border-blue-500/50 min-h-[100px] transition-all"
                  autoFocus={!screenshot}
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-white/30 uppercase tracking-widest mb-2">Tags (Comma separated)</label>
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder="signs, flags, language..."
                  className="w-full bg-black/40 border border-white/5 rounded-2xl p-4 text-white placeholder:text-white/20 focus:outline-hidden focus:border-blue-500/50 transition-all"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowEvidenceForm(false);
                    updateStatus('Exploring');
                  }}
                  className="flex-1 p-4 bg-white/5 hover:bg-white/10 text-white font-bold rounded-2xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-2 p-4 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-2xl transition-all shadow-lg"
                >
                  Save Clue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Evidence Board Overlay */}
      {showBoard && (
        <div className="absolute inset-y-0 right-0 w-full max-w-xl z-40 p-6 flex">
          <div className="flex-1 bg-slate-950/90 border-l border-white/10 backdrop-blur-2xl rounded-l-[3rem] shadow-[-20px_0_50px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
            <div className="p-8 border-b border-white/5 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-black text-white tracking-tight">Shared Evidence</h2>
                <p className="text-xs text-white/40 font-bold uppercase tracking-widest mt-1">Investigation Progress</p>
              </div>
              <button 
                onClick={() => setShowBoard(false)}
                className="p-3 hover:bg-white/10 rounded-2xl transition-colors text-white/40 hover:text-white"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-8 space-y-6 custom-scrollbar">
              {evidence.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-4">
                  <div className="w-16 h-16 bg-white/5 rounded-3xl flex items-center justify-center text-white/10">
                    <MessageSquare className="w-8 h-8" />
                  </div>
                  <p className="text-white/30 font-bold uppercase tracking-wider text-sm">No evidence gathered yet</p>
                  <p className="text-xs text-white/20 max-w-[200px]">Explore the area and add clues to help your team.</p>
                </div>
              ) : (
                evidence.map((item) => (
                  <div key={item.id} className="p-6 bg-white/5 border border-white/5 rounded-3xl hover:border-white/10 transition-all group">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-blue-500/20 rounded-lg flex items-center justify-center text-xs font-black text-blue-400">
                          {item.playerName[0].toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-black text-white">{item.playerName}</p>
                          <div className="flex items-center gap-1.5 text-[9px] text-white/30 font-bold uppercase tracking-tighter">
                            <Clock className="w-2.5 h-2.5" />
                            {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </div>
                      <div className="px-2 py-1 bg-white/5 rounded-lg text-[10px] font-black text-white/40 uppercase">
                        {item.type}
                      </div>
                    </div>
                    
                    {item.image && (
                      <div 
                        className="mb-4 rounded-2xl overflow-hidden border border-white/10 aspect-video cursor-zoom-in relative group/img"
                        onClick={() => setSelectedGalleryImage(item.image || null)}
                      >
                        <img src={item.image} alt="Evidence" className="w-full h-full object-cover group-hover/img:scale-105 transition-transform duration-500" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                          <div className="bg-white/20 backdrop-blur-md p-3 rounded-2xl scale-75 group-hover/img:scale-100 transition-transform duration-300">
                            <Maximize2 className="w-6 h-6 text-white" />
                          </div>
                        </div>
                      </div>
                    )}

                    <p className="text-white/80 leading-relaxed mb-4 text-sm font-medium">
                      {item.content}
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {item.tags.map(tag => (
                        <span key={tag} className="px-2 py-1 bg-blue-500/10 text-blue-400 text-[9px] font-black uppercase tracking-widest rounded-lg">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-8 bg-white/5 border-t border-white/5 flex gap-4">
               <div className="flex-1">
                  <p className="text-[10px] font-black text-white/40 uppercase tracking-widest mb-1">Collaboration</p>
                  <p className="text-xs text-white/60">Discuss clues with your team on voice chat to narrow down the target.</p>
               </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Full Screen Image Gallery Overlay */}
      {selectedGalleryImage && (
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-2xl animate-in fade-in duration-300 p-8"
          onClick={() => setSelectedGalleryImage(null)}
        >
          <button 
            className="absolute top-10 right-10 p-4 text-white/40 hover:text-white hover:bg-white/10 rounded-full transition-all z-[101]"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedGalleryImage(null);
            }}
          >
            <X className="w-8 h-8" />
          </button>
          
          <div 
            className="relative max-w-7xl w-full h-full flex items-center justify-center animate-in zoom-in-95 duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            <img 
              src={selectedGalleryImage} 
              alt="Gallery Fullscreen" 
              className="max-w-full max-h-full object-contain rounded-3xl shadow-2xl border border-white/5 bg-slate-900" 
            />
            
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-6 py-3 bg-black/40 backdrop-blur-xl rounded-2xl border border-white/10 text-white/60 text-xs font-black uppercase tracking-widest pointer-events-none">
              Full Evidence Preview
            </div>
          </div>
        </div>
      )}
    </>
  );
}

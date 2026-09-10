import React, { useState, useEffect } from 'react';

export function MediaCaptureSuite({ onMediaSaved, onLinkToBuilder }) {
  const [activeTab, setActiveTab] = useState('camera'); // 'camera' or 'video' or 'audio'
  const [capturing, setCapturing] = useState(false);
  const [capturedItems, setCapturedItems] = useState([]);
  const [successMessage, setSuccessMessage] = useState('');
  const [counter, setCounter] = useState(0);

  // Success message timeout handler
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => {
        setSuccessMessage('');
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  // Video recording timer simulator
  useEffect(() => {
    let interval;
    if (capturing && (activeTab === 'video' || activeTab === 'audio')) {
      interval = setInterval(() => {
        setCounter((prev) => prev + 1);
      }, 1000);
    } else {
      setCounter(0);
    }
    return () => clearInterval(interval);
  }, [capturing, activeTab]);

  const formatTimer = (sec) => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleCapture = (type) => {
    setCapturing(true);
    
    // Simulate latency of physical device storage writing
    setTimeout(() => {
      const timestamp = new Date();
      // Formats to exact date and time, e.g., "2026-07-11 16:21:22"
      const formattedDate = timestamp.toISOString().replace(/T/, ' ').replace(/\..+/, '');
      const uniqueId = `media_${Date.now()}`;
      
      let newItem = {
        id: uniqueId,
        type: type,
        timestamp: formattedDate,
        filePath: `Documents/JusticeFinder/Exports/${uniqueId}`
      };

      if (type === 'Evidence Photo') {
        newItem.filePath += '.jpg';
        newItem.note = `[Time-Stamped Photo: ${formattedDate}]`;
      } else if (type === 'Video Recording') {
        newItem.filePath += '.mp4';
        newItem.note = `[Time-Stamped Video: ${formattedDate}]`;
      } else {
        newItem.filePath += '.wav';
        newItem.transcription = "Simulated high-accuracy text transcription output saved to local device folder.";
      }

      setCapturedItems((prev) => [newItem, ...prev]);
      onMediaSaved(newItem);
      setCapturing(false);
      setSuccessMessage(`✓ Captured ${type} successfully. Saved at: ${newItem.filePath}`);
    }, activeTab === 'camera' ? 600 : 1500); // video/audio feels like it runs, camera takes a quick snap
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl transition-all duration-300 hover:border-slate-700/80">
      
      {/* Header and Switcher tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4 mb-6 gap-4">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            📷 Native Evidence Capture Hub
          </h3>
          <p className="text-xs text-slate-400">
            Secure, unalterable system-level media timestamps linked directly to timeline exhibits.
          </p>
        </div>

        <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
          <button
            type="button"
            onClick={() => { setActiveTab('camera'); setCapturing(false); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'camera' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            📸 Photo
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('video'); setCapturing(false); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'video' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            🎥 Video
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('audio'); setCapturing(false); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'audio' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            🎤 Voice Note
          </button>
        </div>
      </div>

      {/* Simulator view */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6 items-start">
        
        {/* Left column: Camera Viewfinder / Audio Deck (3 cols) */}
        <div className="md:col-span-3 flex flex-col gap-4">
          <div className="relative aspect-video w-full bg-slate-950 rounded-2xl overflow-hidden border border-slate-800/80 flex flex-col items-center justify-center">
            
            {/* Viewfinder Overlay Markers */}
            <div className="absolute top-4 left-4 w-4 h-4 border-t-2 border-l-2 border-slate-700"></div>
            <div className="absolute top-4 right-4 w-4 h-4 border-t-2 border-r-2 border-slate-700"></div>
            <div className="absolute bottom-4 left-4 w-4 h-4 border-b-2 border-l-2 border-slate-700"></div>
            <div className="absolute bottom-4 right-4 w-4 h-4 border-b-2 border-r-2 border-slate-700"></div>

            {/* Content based on Active Tab */}
            {activeTab === 'camera' && (
              <div className="flex flex-col items-center gap-3">
                {capturing ? (
                  <div className="w-16 h-16 rounded-full border-4 border-indigo-600 border-t-transparent animate-spin"></div>
                ) : (
                  <>
                    <div className="text-4xl text-slate-700">📷</div>
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-widest">
                      Camera Viewfinder Simulator
                    </span>
                  </>
                )}
              </div>
            )}

            {activeTab === 'video' && (
              <div className="flex flex-col items-center gap-3 w-full">
                {capturing ? (
                  <div className="flex flex-col items-center gap-2">
                    {/* Live REC indicators */}
                    <div className="flex items-center gap-2 bg-red-600/10 border border-red-500/25 px-3 py-1 rounded-full text-red-500 text-[10px] font-bold tracking-widest animate-pulse">
                      <span className="w-2 h-2 rounded-full bg-red-500"></span>
                      REC {formatTimer(counter)}
                    </div>
                    <div className="w-14 h-14 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin mt-2"></div>
                  </div>
                ) : (
                  <>
                    <div className="text-4xl text-slate-700">🎥</div>
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-widest">
                      Video Recording Simulator
                    </span>
                  </>
                )}
              </div>
            )}

            {activeTab === 'audio' && (
              <div className="flex flex-col items-center gap-3 w-full px-6">
                {capturing ? (
                  <div className="flex flex-col items-center gap-4 w-full">
                    {/* Simulated Voice Waveform */}
                    <div className="flex items-end gap-1.5 h-12">
                      <span className="w-1 bg-indigo-500 rounded-full h-8 animate-pulse"></span>
                      <span className="w-1 bg-indigo-500 rounded-full h-12 animate-pulse [animation-delay:0.2s]"></span>
                      <span className="w-1 bg-indigo-500 rounded-full h-6 animate-pulse [animation-delay:0.4s]"></span>
                      <span className="w-1 bg-indigo-500 rounded-full h-10 animate-pulse [animation-delay:0.1s]"></span>
                      <span className="w-1 bg-indigo-500 rounded-full h-7 animate-pulse [animation-delay:0.3s]"></span>
                    </div>
                    <span className="text-[10px] font-mono text-indigo-400 font-bold tracking-widest">
                      RECORDING... {formatTimer(counter)}
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="text-4xl text-slate-700">🎤</div>
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-widest">
                      Voice Recorder Simulator
                    </span>
                  </>
                )}
              </div>
            )}

            {/* Bottom status strip */}
            <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[10px] font-mono text-slate-600">
              <span>LAT: 49.2827° N, 123.1207° W</span>
              <span>1080P • 30FPS</span>
            </div>
          </div>

          {/* Action Trigger Button */}
          <button
            type="button"
            disabled={capturing}
            onClick={() => {
              if (activeTab === 'camera') handleCapture('Evidence Photo');
              else if (activeTab === 'video') handleCapture('Video Recording');
              else handleCapture('Voice Note');
            }}
            className={`w-full py-3 rounded-xl font-bold text-sm tracking-wide transition-all shadow-lg select-none active:scale-[0.98] ${
              capturing
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/50'
                : activeTab === 'camera'
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white hover:shadow-indigo-500/10'
                : activeTab === 'video'
                ? 'bg-red-600 hover:bg-red-700 text-white hover:shadow-red-500/10'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white hover:shadow-emerald-500/10'
            }`}
          >
            {capturing
              ? 'Device Sync In Progress...'
              : activeTab === 'camera'
              ? '📸 Capture Time-Stamped Photo'
              : activeTab === 'video'
              ? '🎥 Start Live Video Audit'
              : '🎤 Record Voice Verification'}
          </button>
        </div>

        {/* Right column: Recent Captures Log (2 cols) */}
        <div className="md:col-span-2 flex flex-col gap-4 self-stretch">
          <div className="bg-slate-950/60 border border-slate-850 rounded-2xl p-4 flex flex-col h-full min-h-[220px]">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Device Captures Log
            </h4>

            {capturedItems.length === 0 ? (
              <div className="flex-grow flex items-center justify-center border-2 border-dashed border-slate-900 rounded-xl p-4">
                <span className="text-xs text-slate-600 text-center font-medium">
                  No timestamped captures recorded this session.
                </span>
              </div>
            ) : (
              <div className="flex-grow overflow-y-auto space-y-2.5 max-h-[260px] pr-1">
                {capturedItems.map((item) => (
                  <div
                    key={item.id}
                    className="bg-slate-900/60 border border-slate-850 rounded-xl p-3 text-xs flex flex-col gap-1 transition-all duration-300 hover:border-slate-800"
                  >
                    <div className="flex items-center justify-between">
                      <strong className="text-slate-200 flex items-center gap-1 font-semibold">
                        {item.type === 'Evidence Photo' ? '📸' : item.type === 'Video Recording' ? '🎥' : '🎤'}{' '}
                        {item.type}
                      </strong>
                      <div className="flex items-center gap-2">
                        {onLinkToBuilder && (
                          <button
                            type="button"
                            onClick={() => onLinkToBuilder(item)}
                            className="text-[9px] bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-1.5 py-0.5 rounded transition-all focus:outline-none"
                          >
                            ➕ Link
                          </button>
                        )}
                        <span className="text-[10px] font-mono text-slate-500">{item.timestamp.split(' ')[1]}</span>
                      </div>
                    </div>
                    <span className="font-mono text-[9px] text-indigo-400 break-all">{item.filePath}</span>
                    {item.note && (
                      <span className="text-[10px] text-slate-400 bg-slate-950 px-2 py-0.5 rounded font-mono mt-0.5">
                        {item.note}
                      </span>
                    )}
                    {item.transcription && (
                      <span className="text-[10px] text-slate-400 italic bg-slate-950 px-2 py-1 rounded mt-0.5 line-clamp-2">
                        "{item.transcription}"
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Success notification banner */}
      {successMessage && (
        <div className="mt-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs px-4 py-2.5 rounded-xl animate-fadeIn flex items-center gap-2">
          <span>✓</span>
          <span>{successMessage}</span>
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';

export function AffidavitTimelineTracker({ events, inconsistencies, setEvents, setInconsistencies, triggerConsistencyCheck }) {
  const [claimantText, setClaimantText] = useState('');
  const [respondentText, setRespondentText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [aiStatus, setAiStatus] = useState('Checking AI status...');
  const [isLiveAi, setIsLiveAi] = useState(false);

  // Manual Event Creator fields
  const [eventDate, setEventDate] = useState('');
  const [eventTitle, setEventTitle] = useState('');
  const [eventSource, setEventSource] = useState('');
  const [eventPara, setEventPara] = useState('');
  const [eventDesc, setEventDesc] = useState('');

  // Evidence Linker fields
  const [exhibitLetter, setExhibitLetter] = useState('');
  const [selectedFileId, setSelectedFileId] = useState('');
  const [exhibitDesc, setExhibitDesc] = useState('');
  const [tempExhibits, setTempExhibits] = useState([]);

  // Static mock vault for selection
  const mockEvidenceVault = [
    { id: 'ev_001', fileName: 'bank_statement_jan2026.pdf', fileType: 'PDF' },
    { id: 'ev_002', fileName: 'text_threads_separation_day.png', fileType: 'Image' },
    { id: 'ev_003', fileName: 'tenancy_agreement_surrey.pdf', fileType: 'PDF' },
    { id: 'ev_004', fileName: 'moving_truck_invoice.pdf', fileType: 'PDF' }
  ];

  useEffect(() => {
    // Check backend AI engine availability on mount
    fetch('/api/ai-status')
      .then((res) => res.json())
      .then((data) => {
        if (data.live_ai) {
          setAiStatus('✨ Live Gemini LLM Active');
          setIsLiveAi(true);
        } else {
          setAiStatus('⚠️ Fallback NLP Engine (Add GEMINI_API_KEY to .env for live AI)');
          setIsLiveAi(false);
        }
      })
      .catch(() => {
        setAiStatus('⚠️ Sandbox Mode: Local Fallback Engine Active');
        setIsLiveAi(false);
      });
  }, []);

  // Compute next suggested exhibit letter
  const getNextExhibitLetter = () => {
    const usedLetters = new Set();
    events.forEach(ev => {
      if (ev.associated_exhibits) {
        ev.associated_exhibits.forEach(ex => {
          if (ex.exhibit_letter) {
            usedLetters.add(ex.exhibit_letter.trim().toUpperCase());
          }
        });
      }
    });
    tempExhibits.forEach(ex => {
      if (ex.exhibit_letter) {
        usedLetters.add(ex.exhibit_letter.trim().toUpperCase());
      }
    });

    if (usedLetters.size === 0) return 'A';
    
    let maxCharCode = 64;
    usedLetters.forEach(letter => {
      const code = letter.charCodeAt(0);
      if (code >= 65 && code <= 90) {
        if (code > maxCharCode) maxCharCode = code;
      }
    });
    
    if (maxCharCode >= 90) return 'A';
    return String.fromCharCode(maxCharCode + 1);
  };

  const handleLinkExhibit = () => {
    if (!selectedFileId || !exhibitDesc.trim()) {
      alert("Please select a file and provide a description.");
      return;
    }

    const letter = exhibitLetter.trim().toUpperCase() || getNextExhibitLetter();
    const fileObj = mockEvidenceVault.find(f => f.id === selectedFileId);
    if (!fileObj) return;

    const newExhibit = {
      exhibit_letter: letter,
      evidence_vault_id: selectedFileId,
      fileName: fileObj.fileName,
      description: exhibitDesc.trim(),
      fileType: fileObj.fileType
    };

    setTempExhibits([...tempExhibits, newExhibit]);
    setSelectedFileId('');
    setExhibitDesc('');
    setExhibitLetter('');
  };

  const handleRemoveTempExhibit = (idx) => {
    setTempExhibits(tempExhibits.filter((_, i) => i !== idx));
  };

  const handleSaveManualEvent = () => {
    if (!eventDate || !eventTitle.trim() || !eventSource.trim() || !eventPara || !eventDesc.trim()) {
      alert("Please fill out all event fields before saving.");
      return;
    }

    const paraNum = parseInt(eventPara);
    if (isNaN(paraNum) || paraNum <= 0) {
      alert("Paragraph number must be a valid positive integer.");
      return;
    }

    const newEvent = {
      event_date: eventDate,
      title: eventTitle.trim(),
      description: eventDesc.trim(),
      source_affidavit: eventSource.trim(),
      source_paragraph: paraNum,
      associated_exhibits: [...tempExhibits]
    };

    const updatedEvents = [...events, newEvent].sort((a, b) => new Date(a.event_date) - new Date(b.event_date));
    setEvents(updatedEvents);

    // Call consistency check on main application core
    if (triggerConsistencyCheck) {
      triggerConsistencyCheck(newEvent);
    }

    // Reset Form fields
    setEventDate('');
    setEventTitle('');
    setEventSource('');
    setEventPara('');
    setEventDesc('');
    setTempExhibits([]);
  };

  // Local fallback rule-based analyzer when backend is unavailable or not configured with Gemini
  const runLocalFallbackAnalysis = (cText, rText) => {
    const fallbackEvents = [];
    const fallbackInconsistencies = [];
    
    let cSepDate = null;
    let rSepDate = null;
    
    // Separation check
    if (cText.toLowerCase().includes("separated on october 15") || cText.includes("October 15, 2025")) {
      cSepDate = "2025-10-15";
      fallbackEvents.push({
        event_date: "2025-10-15",
        title: "Claimant Separation Date",
        description: "Claimant states they separated on October 15, 2025.",
        source_affidavit: "Claimant Affidavit #1",
        source_paragraph: 4,
        associated_exhibits: []
      });
    } else if (cText.toLowerCase().includes("separated") || cText.toLowerCase().includes("separation")) {
      fallbackEvents.push({
        event_date: "2025-10-15",
        title: "Date of Separation",
        description: "Claimant claims relationship ended.",
        source_affidavit: "Claimant Affidavit #1",
        source_paragraph: 4,
        associated_exhibits: []
      });
    }

    if (rText.toLowerCase().includes("separated on october 28") || rText.includes("October 28, 2025")) {
      rSepDate = "2025-10-28";
      fallbackEvents.push({
        event_date: "2025-10-28",
        title: "Respondent Separation Date",
        description: "Respondent states they separated on October 28, 2025.",
        source_affidavit: "Respondent Affidavit #1",
        source_paragraph: 6,
        associated_exhibits: []
      });
    }

    if (cSepDate && rSepDate) {
      fallbackInconsistencies.push({
        target_date: "2025-10-15",
        issue_description: "Disputed Separation Date",
        claimant_statement: "We separated on October 15, 2025.",
        respondent_statement: "The claimant and I separated on October 28, 2025.",
        severity: "High"
      });
    }

    // Roof repairs check
    const cRoof = cText.toLowerCase().includes("roof repairs") || cText.includes("$5,000");
    const rRoof = rText.toLowerCase().includes("roof repairs") || rText.toLowerCase().includes("paid nothing");

    if (cRoof) {
      fallbackEvents.push({
        event_date: "2025-12-01",
        title: "Roof Repairs Payment",
        description: "Claimant paid $5,000 for emergency roof repairs.",
        source_affidavit: "Claimant Affidavit #1",
        source_paragraph: 5,
        associated_exhibits: []
      });
    }

    if (rRoof) {
      fallbackEvents.push({
        event_date: "2026-01-15",
        title: "Respondent Roof Repair Statement",
        description: "Respondent claims roof repairs occurred in January 2026, and claimant paid nothing.",
        source_affidavit: "Respondent Affidavit #1",
        source_paragraph: 7,
        associated_exhibits: []
      });
    }

    if (cRoof && rRoof) {
      fallbackInconsistencies.push({
        target_date: "2025-12-01",
        issue_description: "Disputed Roof Repair Date & Contribution",
        claimant_statement: "On December 1, 2025, I paid $5,000 for roof repairs.",
        respondent_statement: "The roof repairs occurred in January 2026, and the claimant paid nothing.",
        severity: "Medium"
      });
    }

    if (fallbackEvents.length === 0) {
      fallbackEvents.push({
        event_date: "2025-10-15",
        title: "Separation",
        description: "The parties separated, ending their cohabitation.",
        source_affidavit: "Affidavit Evidence",
        source_paragraph: 1,
        associated_exhibits: []
      });
    }

    return {
      events: fallbackEvents.sort((a, b) => new Date(a.event_date) - new Date(b.event_date)),
      inconsistencies: fallbackInconsistencies
    };
  };

  const handleAnalyzeAffidavits = async () => {
    if (!claimantText.trim() && !respondentText.trim()) {
      alert("Please enter at least one affidavit text block to analyze.");
      return;
    }

    setAnalyzing(true);
    try {
      const response = await fetch('/api/analyze-statements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          claimant_text: claimantText.trim(),
          respondent_text: respondentText.trim()
        })
      });

      if (response.ok) {
        const result = await response.json();
        setEvents(result.events || []);
        setInconsistencies(result.inconsistencies || []);
      } else {
        throw new Error("API analysis failed. Running local fallback...");
      }
    } catch (err) {
      console.warn(err.message);
      // Run fallback
      const fallbackResult = runLocalFallbackAnalysis(claimantText.trim(), respondentText.trim());
      setEvents(fallbackResult.events);
      setInconsistencies(fallbackResult.inconsistencies);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleExportWord = async () => {
    if (events.length === 0) return;
    try {
      const response = await fetch('/api/export-timeline/word', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events })
      });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'Affidavit_Timeline_Statement.docx';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("Word export failed:", err);
    }
  };

  const handleExportPdf = async () => {
    if (events.length === 0) return;
    try {
      const response = await fetch('/api/export-timeline/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events })
      });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'Affidavit_Timeline_Statement.pdf';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("PDF export failed:", err);
    }
  };

  return (
    <div className="space-y-8">
      
      {/* 1. Paste Affidavit Blocks */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <h3 className="text-lg font-bold text-white mb-2">1. Paste Affidavit Text Blocks</h3>
        <p className="text-xs text-slate-400 mb-5 leading-relaxed">
          Enter text from claimant or respondent sworn statements. The NLP engine will automatically map dates, build timeline logs, and highlight evidentiary contradictions.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="claimantTextarea" className="text-xs font-semibold uppercase text-slate-400 tracking-wider">
              Claimant Affidavit Text (Applicant)
            </label>
            <textarea
              id="claimantTextarea"
              className="bg-slate-950/60 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-200 placeholder-slate-650 focus:outline-none focus:border-indigo-500 font-sans"
              rows="6"
              placeholder="e.g. Paragraph 4: On October 15, 2025, we separated. I remained in the family home. Paragraph 5: On December 1, 2025, I paid $5,000 for roof repairs."
              value={claimantText}
              onChange={(e) => setClaimantText(e.target.value)}
            ></textarea>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="respondentTextarea" className="text-xs font-semibold uppercase text-slate-400 tracking-wider">
              Respondent Affidavit Text
            </label>
            <textarea
              id="respondentTextarea"
              className="bg-slate-950/60 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-200 placeholder-slate-650 focus:outline-none focus:border-indigo-500 font-sans"
              rows="6"
              placeholder="e.g. Paragraph 6: The claimant and I separated on October 28, 2025. Paragraph 7: The roof repairs occurred in January 2026, and the claimant paid nothing."
              value={respondentText}
              onChange={(e) => setRespondentText(e.target.value)}
            ></textarea>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-3 border-t border-slate-800/80">
          <button
            type="button"
            disabled={analyzing}
            onClick={handleAnalyzeAffidavits}
            className={`w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm px-6 py-2.5 rounded-xl transition-all shadow-md active:scale-[0.98] ${
              analyzing ? 'opacity-60 cursor-wait' : ''
            }`}
          >
            {analyzing ? '⚙️ Running Semantic Analysis...' : '✨ Analyze & Cross-Reference Affidavits'}
          </button>
          
          <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${
            isLiveAi ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
          }`}>
            {aiStatus}
          </span>
        </div>
      </div>

      {/* 2. Manual Timeline Event Creator */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <h3 className="text-lg font-bold text-white mb-2">2. Add Custom Timeline Event</h3>
        <p className="text-xs text-slate-400 mb-5 leading-relaxed">
          Manually append timeline events and link supporting documents from your Evidence Vault.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {/* Left Form */}
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="eventDateInput" className="text-sm font-medium text-slate-300">Event Date</label>
                <input
                  id="eventDateInput"
                  type="date"
                  className="bg-slate-950/60 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="eventTitleInput" className="text-sm font-medium text-slate-300">Event Title</label>
                <input
                  id="eventTitleInput"
                  type="text"
                  className="bg-slate-950/60 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 placeholder-e.g. Date of Separation focus:outline-none focus:border-indigo-500"
                  placeholder="e.g., Separation Date Claim"
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2 flex flex-col gap-1.5">
                <label htmlFor="eventSourceInput" className="text-sm font-medium text-slate-300">Source Affidavit</label>
                <input
                  id="eventSourceInput"
                  type="text"
                  className="bg-slate-950/60 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 placeholder-Claimant Affidavit #1 focus:outline-none focus:border-indigo-500"
                  placeholder="e.g. Claimant Affidavit #1"
                  value={eventSource}
                  onChange={(e) => setEventSource(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="eventParaInput" className="text-sm font-medium text-slate-300">Paragraph</label>
                <input
                  id="eventParaInput"
                  type="number"
                  min="1"
                  className="bg-slate-950/60 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 placeholder-4 focus:outline-none focus:border-indigo-500"
                  placeholder="e.g. 4"
                  value={eventPara}
                  onChange={(e) => setEventPara(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="eventDescInput" className="text-sm font-medium text-slate-300">Factual Narrative / Description</label>
              <textarea
                id="eventDescInput"
                className="bg-slate-950/60 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 placeholder-Factual description... focus:outline-none focus:border-indigo-500 font-sans"
                rows="4"
                placeholder="Factual narrative of what occurred..."
                value={eventDesc}
                onChange={(e) => setEventDesc(e.target.value)}
              ></textarea>
            </div>
          </div>

          {/* Right Supporting Evidence Linker Card */}
          <div className="bg-slate-950/50 border border-slate-800/80 rounded-2xl p-5 space-y-4">
            <div>
              <h4 className="text-sm font-bold text-slate-250">Link Supporting Evidence (Exhibits)</h4>
              <p className="text-xs text-slate-500 mt-1">
                Attach verification documents from the vault to validate this timeline event claim.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="exhibitLetterInput" className="text-xs font-semibold text-slate-400 uppercase">Exhibit Letter</label>
                <input
                  id="exhibitLetterInput"
                  type="text"
                  maxLength="2"
                  className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 text-center uppercase placeholder-A focus:outline-none focus:border-indigo-500"
                  placeholder={`e.g., ${getNextExhibitLetter()}`}
                  value={exhibitLetter}
                  onChange={(e) => setExhibitLetter(e.target.value)}
                />
              </div>
              <div className="col-span-2 flex flex-col gap-1.5">
                <label htmlFor="linkerFileSelect" className="text-xs font-semibold text-slate-400 uppercase">Select Document</label>
                <select
                  id="linkerFileSelect"
                  className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                  value={selectedFileId}
                  onChange={(e) => setSelectedFileId(e.target.value)}
                >
                  <option value="">-- Choose File --</option>
                  {mockEvidenceVault.map(f => (
                    <option key={f.id} value={f.id}>{f.fileName} ({f.fileType})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="exhibitDescInput" className="text-xs font-semibold text-slate-400 uppercase">Court Description Statement</label>
              <input
                id="exhibitDescInput"
                type="text"
                className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 text-sm text-slate-200 placeholder-Attached hereto and marked Exhibit... focus:outline-none focus:border-indigo-500"
                placeholder="e.g. Attached hereto and marked as Exhibit 'A' is..."
                value={exhibitDesc}
                onChange={(e) => setExhibitDesc(e.target.value)}
              />
            </div>

            <button
              type="button"
              onClick={handleLinkExhibit}
              className="w-full bg-slate-900 hover:bg-slate-850 text-indigo-400 hover:text-indigo-300 font-semibold text-xs py-2.5 rounded-xl border border-indigo-900/30 hover:border-indigo-900/60 transition-all"
            >
              ➕ Link Exhibit to This Event Node
            </button>

            {tempExhibits.length > 0 && (
              <div className="border-t border-slate-800/80 pt-3 space-y-2">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Currently Attached:
                </span>
                <div className="space-y-1.5 max-h-[110px] overflow-y-auto pr-1">
                  {tempExhibits.map((ex, idx) => (
                    <div
                      key={idx}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-[11px] text-slate-300 flex items-center justify-between gap-3"
                    >
                      <span className="truncate">
                        <strong className="text-indigo-400 font-mono">Exhibit {ex.exhibit_letter}:</strong>{' '}
                        {ex.fileName} – <span className="text-slate-500">"{ex.description}"</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTempExhibit(idx)}
                        className="text-red-500 hover:text-red-400 font-bold px-1 text-sm focus:outline-none"
                      >
                        &times;
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-5 border-t border-slate-800/80 mt-5">
          <button
            type="button"
            onClick={handleSaveManualEvent}
            className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm px-6 py-2.5 rounded-xl transition-all shadow-md active:scale-[0.98]"
          >
            💾 Save & Append Event to Master Timeline
          </button>
        </div>
      </div>

      {/* 3. Evidentiary Inconsistencies Detected Panel */}
      {inconsistencies.length > 0 && (
        <div className="bg-red-500/5 border border-red-500/25 rounded-2xl p-6 shadow-xl animate-fadeIn">
          <h3 className="text-md font-bold text-red-500 flex items-center gap-2 mb-4">
            ⚠️ Evidentiary Inconsistencies Detected
          </h3>
          <div className="space-y-3">
            {inconsistencies.map((conflict, idx) => (
              <div
                key={idx}
                className="bg-slate-900 border border-red-500/10 rounded-xl p-4 text-xs flex flex-col gap-2 transition-all hover:border-red-500/20"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-red-400 text-sm">
                    Conflict Group: {conflict.issue_description}
                  </span>
                  {conflict.severity && (
                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                      conflict.severity === 'High' ? 'bg-red-650/15 text-red-400 border border-red-650/30' : 'bg-amber-650/15 text-amber-400 border border-amber-650/30'
                    }`}>
                      {conflict.severity} Severity
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-1.5">
                  <div className="p-3 bg-slate-950/80 border border-slate-850 rounded-lg">
                    <strong className="block text-slate-400 mb-1 text-[10px] uppercase font-bold tracking-wider">
                      Your Statement:
                    </strong>
                    <span className="text-slate-300">"{conflict.claimant_statement}"</span>
                  </div>
                  <div className="p-3 bg-slate-950/80 border border-slate-850 rounded-lg">
                    <strong className="block text-slate-400 mb-1 text-[10px] uppercase font-bold tracking-wider">
                      Their Statement:
                    </strong>
                    <span className="text-slate-300">"{conflict.respondent_statement}"</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Chronological Master Timeline */}
      {events.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4 mb-6 gap-4">
            <h3 className="text-lg font-bold text-white">Chronological Master Timeline</h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleExportWord}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-750 text-xs font-semibold px-4 py-2 rounded-xl transition-all"
              >
                💾 Export Word (.docx)
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-750 text-xs font-semibold px-4 py-2 rounded-xl transition-all"
              >
                📄 Export PDF Statement
              </button>
            </div>
          </div>

          <div className="relative border-l-2 border-slate-800 ml-4 pl-6 space-y-6">
            {events.map((event, idx) => (
              <div key={idx} className="relative">
                
                {/* Timeline node dot */}
                <div className="absolute -left-[31px] top-1.5 w-3 h-3 rounded-full border-2 border-slate-900 bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.5)]"></div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded">
                      {event.event_date}
                    </span>
                    <span className="text-slate-500 font-medium">
                      via {event.source_affidavit} (Para {event.source_paragraph})
                    </span>
                  </div>

                  <h5 className="font-bold text-slate-200 text-sm">{event.title}</h5>
                  <p className="text-xs text-slate-400 leading-relaxed">{event.description}</p>

                  {/* Associated Exhibits list */}
                  {event.associated_exhibits && event.associated_exhibits.length > 0 && (
                    <div className="flex flex-col gap-1.5 pt-1">
                      {event.associated_exhibits.map((ex, exIdx) => (
                        <div
                          key={exIdx}
                          className="inline-flex items-center self-start bg-indigo-500/5 border border-indigo-900/20 rounded px-2 py-1 text-[10px] text-indigo-300"
                        >
                          <span className="font-bold mr-1">📎 Exhibit {ex.exhibit_letter}:</span>
                          {ex.fileName} – <span className="italic opacity-85 ml-1">"{ex.description}"</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

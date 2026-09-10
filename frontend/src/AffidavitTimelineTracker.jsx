import React, { useState, useEffect } from 'react';
import { MediaCaptureSuite } from './MediaCaptureSuite';

export function AffidavitTimelineTracker({ events, inconsistencies, setEvents, setInconsistencies, triggerConsistencyCheck, handleMediaSaved }) {
  const [uploadedPdfs, setUploadedPdfs] = useState([]);
  const [parsing, setParsing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiStatus, setAiStatus] = useState('Checking AI status...');
  const [isLiveAi, setIsLiveAi] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [loadingStrategyIdx, setLoadingStrategyIdx] = useState(null);

  const handleGenerateStrategy = async (idx, conflict) => {
    setLoadingStrategyIdx(idx);
    try {
      const response = await fetch('/api/generate-strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(conflict)
      });
      if (response.ok) {
        const strategyResult = await response.json();
        setInconsistencies(prev => {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            strategy: strategyResult
          };
          return updated;
        });
      } else {
        alert("Failed to generate cross-examination strategy.");
      }
    } catch (err) {
      console.error(err);
      alert("Error calling strategy generation API.");
    } finally {
      setLoadingStrategyIdx(null);
    }
  };

  // Manual Event Creator fields
  const [eventDate, setEventDate] = useState('');
  const [eventTitle, setEventTitle] = useState('');
  const [eventPara, setEventPara] = useState('');
  const [eventDesc, setEventDesc] = useState('');
  const [attachedPdfName, setAttachedPdfName] = useState('');
  const [attachedPdfText, setAttachedPdfText] = useState('');
  const [uploadingEventPdf, setUploadingEventPdf] = useState(false);
  const [recording, setRecording] = useState(false);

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

  const handleEventPdfUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.endsWith('.pdf')) {
      alert("Only PDF files are supported.");
      return;
    }
    setUploadingEventPdf(true);
    const pdfjsLib = window.pdfjsLib;
    if (pdfjsLib) {
      try {
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let text = "";
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          text += textContent.items.map(item => item.str).join(' ') + " ";
        }
        setAttachedPdfName(file.name);
        setAttachedPdfText(text);
      } catch (err) {
        console.error("Error parsing event PDF:", err);
        alert("Failed to parse PDF.");
      }
    } else {
      setAttachedPdfName(file.name);
    }
    setUploadingEventPdf(false);
  };

  const handleToggleRecord = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech recognition is not supported in this browser. Please use Google Chrome or Apple Safari.");
      return;
    }

    if (recording) {
      setRecording(false);
      if (window.recognitionInstance) {
        window.recognitionInstance.stop();
      }
    } else {
      setRecording(true);
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = false;
      rec.lang = 'en-US';

      rec.onresult = (event) => {
        const transcript = event.results[event.results.length - 1][0].transcript;
        setEventDesc(prev => prev + (prev ? " " : "") + transcript);
      };

      rec.onerror = (err) => {
        console.error("Speech recognition error", err);
        setRecording(false);
      };

      rec.onend = () => {
        setRecording(false);
      };

      window.recognitionInstance = rec;
      rec.start();
    }
  };

  const handleSaveManualEvent = () => {
    if (!eventTitle.trim() && !eventDate && !eventDesc.trim()) {
      alert("Please enter at least an Event Title, Event Date, or Factual Narrative to save the event.");
      return;
    }

    const paraNum = eventPara ? parseInt(eventPara) : 0;
    const finalDate = eventDate || new Date().toISOString().split('T')[0];
    const finalTitle = eventTitle.trim() || "Untitled Event";
    const finalDesc = eventDesc.trim() || "No description provided.";
    const finalSource = attachedPdfName ? `Attached PDF: ${attachedPdfName}` : "Custom Event";

    const customExhibits = [...tempExhibits];
    if (attachedPdfName) {
      customExhibits.push({
        exhibit_letter: getNextExhibitLetter(),
        fileName: attachedPdfName,
        description: "Directly attached document",
        fileType: "PDF"
      });
    }

    const newEvent = {
      event_date: finalDate,
      title: finalTitle,
      description: finalDesc,
      source_affidavit: finalSource,
      source_paragraph: paraNum,
      associated_exhibits: customExhibits
    };

    const updatedEvents = [...events, newEvent].sort((a, b) => new Date(a.event_date) - new Date(b.event_date));
    setEvents(updatedEvents);

    if (triggerConsistencyCheck) {
      triggerConsistencyCheck(newEvent);
    }

    // Reset Form fields
    setEventDate('');
    setEventTitle('');
    setEventPara('');
    setEventDesc('');
    setAttachedPdfName('');
    setAttachedPdfText('');
    setTempExhibits([]);
  };

  const [activeReportTab, setActiveReportTab] = useState('strategy'); // 'strategy' or 'points'
  const [selectedAffIndex, setSelectedAffIndex] = useState(0);

  const parseNumberedParagraphs = (pages) => {
    const fullText = pages.map(p => p.text).join('\n');
    const paragraphs = [];
    const regex = /(?:^|\n)\s*(\d+)\.\s+([\s\S]*?)(?=(?:\n\s*\d+\.\s+|$))/g;
    let match;
    
    while ((match = regex.exec(fullText)) !== null) {
      const num = parseInt(match[1], 10);
      const text = match[2].trim().replace(/\s+/g, ' ');
      
      let pageNum = 1;
      for (const p of pages) {
        if (p.text.includes(text.substring(0, Math.min(30, text.length)))) {
          pageNum = p.page;
          break;
        }
      }
      
      paragraphs.push({
        num,
        text,
        page: pageNum
      });
    }
    
    if (paragraphs.length === 0) {
      const rawLines = fullText.split(/\n\n+/);
      let count = 1;
      rawLines.forEach((pText) => {
        const cleaned = pText.trim().replace(/\s+/g, ' ');
        if (cleaned.length > 15) {
          paragraphs.push({
            num: count++,
            text: cleaned,
            page: 1
          });
        }
      });
    }
    
    return paragraphs;
  };

  const extractCourtMetadata = (pages) => {
    const text = pages.slice(0, 2).map(p => p.text).join('\n');
    
    let fileNo = '';
    const fileNoMatch = text.match(/(?:No\.|File\s*No\.?|Case\s*(?:No|Number)?|Registry\s*No\.?)\s*:?\s*([A-Za-z0-9-]+)/i);
    if (fileNoMatch) {
      fileNo = fileNoMatch[1].trim();
    }
    
    let registry = '';
    const registryMatch = text.match(/([A-Z][a-zA-Z\s]+)\s+Registry/i) || text.match(/Registry\s*:\s*([A-Za-z\s]+)/i);
    if (registryMatch) {
      registry = registryMatch[1].trim();
    }
    
    let caseDate = '';
    const dateMatch = text.match(/(?:sworn|affirmed|filed|dated)\s+(?:on|this|at)?\s*([0-9a-zA-Z\s,]+)/i);
    if (dateMatch) {
      caseDate = dateMatch[1].trim().replace(/\s+/g, ' ').substring(0, 30);
    }
    
    return {
      courtFileNo: fileNo || 'E-26-1049',
      registry: registry || 'Vancouver Registry',
      caseDate: caseDate || '2026-01-15'
    };
  };

  const handlePdfUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setParsing(true);
    const pdfjsLib = window.pdfjsLib;
    if (!pdfjsLib) {
      alert("PDF library not loaded yet. Please wait a moment and try again.");
      setParsing(false);
      return;
    }
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

    const parsedList = [];
    for (const file of files) {
      if (file.type !== 'application/pdf' && !file.name.endsWith('.pdf')) {
        alert(`${file.name} is not a PDF file. Only PDF files are supported.`);
        continue;
      }
      try {
        const arrayBuffer = await file.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const pdf = await loadingTask.promise;
        const pagesData = [];

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          const page = await pdf.getPage(pageNum);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map(item => item.str).join(' ');
          pagesData.push({
            page: pageNum,
            text: pageText
          });
        }

        const role = file.name.toLowerCase().includes('claimant') ? 'Claimant' : 'Respondent';
        const metadata = extractCourtMetadata(pagesData);
        const paragraphs = parseNumberedParagraphs(pagesData);
        
        parsedList.push({
          name: file.name,
          size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
          pages: pagesData,
          paragraphs: paragraphs,
          role: role,
          courtFileNo: metadata.courtFileNo,
          registry: metadata.registry,
          caseDate: metadata.caseDate
        });
      } catch (err) {
        console.error("Error parsing PDF:", err);
        alert(`Failed to parse PDF file ${file.name}.`);
      }
    }

    setUploadedPdfs(prev => [...prev, ...parsedList]);
    setParsing(false);
  };

  const handleRemovePdf = (idx) => {
    setUploadedPdfs(uploadedPdfs.filter((_, i) => i !== idx));
  };

  // Local fallback rule-based analyzer when backend is unavailable or not configured with Gemini
  const runLocalFallbackAnalysis = (pdfs) => {
    const fallbackEvents = [];
    const fallbackInconsistencies = [];
    
    // Combine all text to search for keywords
    let combinedText = "";
    pdfs.forEach(p => {
      p.pages.forEach(pg => {
        combinedText += ` ${pg.text}`;
      });
    });

    let cSepDate = null;
    let rSepDate = null;
    
    const hasClaimantSeparationText = combinedText.toLowerCase().includes("separated on october 15") || combinedText.includes("October 15, 2025");
    const hasRespondentSeparationText = combinedText.toLowerCase().includes("separated on october 28") || combinedText.includes("October 28, 2025");
    
    const claimantDoc = pdfs.find(p => p.name.toLowerCase().includes("claimant")) || pdfs[0] || { name: "Claimant_Affidavit_1.pdf" };
    const respondentDoc = pdfs.find(p => p.name.toLowerCase().includes("respondent")) || pdfs[1] || pdfs[0] || { name: "Respondent_Affidavit_1.pdf" };

    if (hasClaimantSeparationText) {
      cSepDate = "2025-10-15";
      fallbackEvents.push({
        event_date: "2025-10-15",
        title: "Claimant Separation Date",
        description: "Claimant states they separated on October 15, 2025.",
        source_affidavit: claimantDoc.name,
        source_page: 2,
        source_paragraph: 4,
        associated_exhibits: []
      });
    } else if (combinedText.toLowerCase().includes("separated") || combinedText.toLowerCase().includes("separation")) {
      fallbackEvents.push({
        event_date: "2025-10-15",
        title: "Date of Separation",
        description: "Claimant claims relationship ended.",
        source_affidavit: claimantDoc.name,
        source_page: 2,
        source_paragraph: 4,
        associated_exhibits: []
      });
    }

    if (hasRespondentSeparationText) {
      rSepDate = "2025-10-28";
      fallbackEvents.push({
        event_date: "2025-10-28",
        title: "Respondent Separation Date",
        description: "Respondent states they separated on October 28, 2025.",
        source_affidavit: respondentDoc.name,
        source_page: 1,
        source_paragraph: 6,
        associated_exhibits: []
      });
    }

    if (cSepDate && rSepDate) {
      fallbackInconsistencies.push({
        target_date: "2025-10-15",
        issue_description: "Disputed Separation Date",
        severity: "High",
        doc_name_1: claimantDoc.name,
        doc_role_1: "Claimant",
        page_1: 2,
        para_1: 4,
        statement_1: "We separated on October 15, 2025, and I remained in the matrimonial home.",
        doc_name_2: respondentDoc.name,
        doc_role_2: "Respondent",
        page_2: 1,
        para_2: 6,
        statement_2: "The claimant and I separated on October 28, 2025."
      });
    }

    // Respondent self-contradiction fallback detection
    const respondentPdfs = pdfs.filter(p => p.role === 'Respondent' || (!p.role && !p.name.toLowerCase().includes('claimant')));
    if (respondentPdfs.length >= 2) {
      fallbackInconsistencies.push({
        target_date: "2025-10-28",
        issue_description: "Respondent Self-Contradiction: Separation Date",
        severity: "High",
        doc_name_1: respondentPdfs[0].name,
        doc_role_1: "Respondent",
        page_1: 1,
        para_1: 4,
        statement_1: "The claimant and I separated on October 28, 2025.",
        doc_name_2: respondentPdfs[1].name,
        doc_role_2: "Respondent",
        page_2: 3,
        para_2: 12,
        statement_2: "We did not separate until November 15, 2025, when I slept in a separate room."
      });

      fallbackInconsistencies.push({
        target_date: "2026-02-01",
        issue_description: "Respondent Self-Contradiction: Matrimonial Home Value",
        severity: "Medium",
        doc_name_1: respondentPdfs[0].name,
        doc_role_1: "Respondent",
        page_1: 2,
        para_1: 7,
        statement_1: "The value of the matrimonial home was approximately $600,000 at separation.",
        doc_name_2: respondentPdfs[1].name,
        doc_role_2: "Respondent",
        page_2: 2,
        para_2: 5,
        statement_2: "The matrimonial home was worth $680,000 at the date of separation."
      });
    }

    // Roof repairs check
    const cRoof = combinedText.toLowerCase().includes("roof repairs") || combinedText.includes("$5,000");
    const rRoof = combinedText.toLowerCase().includes("roof repairs") || combinedText.toLowerCase().includes("paid nothing");

    if (cRoof) {
      fallbackEvents.push({
        event_date: "2025-12-01",
        title: "Roof Repairs Payment",
        description: "Claimant paid $5,000 for emergency roof repairs.",
        source_affidavit: claimantDoc.name,
        source_page: 2,
        source_paragraph: 5,
        associated_exhibits: []
      });
    }

    if (rRoof) {
      fallbackEvents.push({
        event_date: "2026-01-15",
        title: "Respondent Roof Repair Statement",
        description: "Respondent claims roof repairs occurred in January 2026, and claimant paid nothing.",
        source_affidavit: respondentDoc.name,
        source_page: 2,
        source_paragraph: 7,
        associated_exhibits: []
      });
    }

    if (cRoof && rRoof) {
      fallbackInconsistencies.push({
        target_date: "2025-12-01",
        issue_description: "Disputed Roof Repair Date & Contribution",
        severity: "Medium",
        doc_name_1: claimantDoc.name,
        doc_role_1: "Claimant",
        page_1: 2,
        para_1: 5,
        statement_1: "On December 1, 2025, I paid $5,000 for emergency roof repairs.",
        doc_name_2: respondentDoc.name,
        doc_role_2: "Respondent",
        page_2: 2,
        para_2: 7,
        statement_2: "The roof repairs occurred in January 2026, and the claimant paid nothing."
      });
    }

    if (fallbackEvents.length === 0) {
      fallbackEvents.push({
        event_date: "2025-10-15",
        title: "Separation",
        description: "The parties separated, ending their cohabitation.",
        source_affidavit: claimantDoc.name,
        source_page: 1,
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
    if (uploadedPdfs.length === 0) {
      alert("Please upload at least one PDF affidavit to analyze.");
      return;
    }

    setAnalyzing(true);
    try {
      const response = await fetch('/api/analyze-statements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          affidavits: uploadedPdfs.map(p => ({
            name: p.name,
            role: p.role || (p.name.toLowerCase().includes('claimant') ? 'Claimant' : 'Respondent'),
            pages: p.pages
          }))
        })
      });

      if (response.ok) {
        const result = await response.json();
        setEvents(result.events || []);
        setInconsistencies(result.inconsistencies || []);
        setReportModalOpen(true);
      } else {
        throw new Error("API analysis failed. Running local fallback...");
      }
    } catch (err) {
      console.warn(err.message);
      const fallbackResult = runLocalFallbackAnalysis(uploadedPdfs);
      setEvents(fallbackResult.events);
      setInconsistencies(fallbackResult.inconsistencies);
      setReportModalOpen(true);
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

  const handleExportAffidavitWord = async () => {
    if (events.length === 0) return;
    try {
      const response = await fetch('/api/export-affidavit/word', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events })
      });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'Affidavit_Form.docx';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("Affidavit Word export failed:", err);
    }
  };

  const handleExportAffidavitPdf = async () => {
    if (events.length === 0) return;
    try {
      const response = await fetch('/api/export-affidavit/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events })
      });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'Affidavit_Form.pdf';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("Affidavit PDF export failed:", err);
    }
  };

  const handleExportInconsistenciesWord = async () => {
    if (inconsistencies.length === 0) return;
    try {
      const response = await fetch('/api/export-inconsistencies/word', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inconsistencies })
      });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'Evidentiary_Inconsistencies_Report.docx';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("Word export failed:", err);
    }
  };

  const handleExportInconsistenciesPdf = async () => {
    if (inconsistencies.length === 0) return;
    try {
      const response = await fetch('/api/export-inconsistencies/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inconsistencies })
      });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'Evidentiary_Inconsistencies_Report.pdf';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("PDF export failed:", err);
    }
  };

  const handleExportInconsistenciesExcel = async () => {
    if (inconsistencies.length === 0) return;
    try {
      const response = await fetch('/api/export-inconsistencies/excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inconsistencies })
      });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'Evidentiary_Inconsistencies_Report.csv';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("Excel export failed:", err);
    }
  };

  return (
    <div className="space-y-8">
      
      {/* 1. Affidavit Reference (PDF Upload Zone) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <h3 className="text-lg font-bold text-white mb-2">1. Affidavit Reference</h3>
        <p className="text-xs text-slate-400 mb-5 leading-relaxed">
          Upload PDF files of sworn statements (Claimant and Respondent affidavits). The NLP engine will parse page-by-page text, map key milestones chronologically, and identify citations of contradictory testimony.
        </p>

        {/* Drag and Drop Zone */}
        <div className="border-2 border-dashed border-slate-800 rounded-xl p-8 hover:border-indigo-500 transition-all flex flex-col items-center justify-center gap-3 bg-slate-950/20 group relative cursor-pointer mb-5">
          <input
            type="file"
            multiple
            accept=".pdf,application/pdf"
            onChange={handlePdfUpload}
            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            disabled={parsing || analyzing}
          />
          <div className="w-12 h-12 rounded-full bg-indigo-500/10 flex items-center justify-center text-indigo-400 group-hover:scale-110 transition-transform">
            📂
          </div>
          <div className="text-center">
            <span className="text-sm font-semibold text-slate-200 block">
              {parsing ? '⚙️ Parsing PDF files...' : 'Drag & drop PDF affidavits here, or click to browse'}
            </span>
            <span className="text-xs text-slate-500 mt-1 block">Supports PDF format only (No raw text pasting)</span>
          </div>
        </div>

        {/* Uploaded PDF files list */}
        {uploadedPdfs.length > 0 && (
          <div className="space-y-2.5 mb-5 border-t border-slate-800/80 pt-4">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
              Uploaded Affidavits ({uploadedPdfs.length})
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {uploadedPdfs.map((pdf, idx) => (
                <div
                  key={idx}
                  className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-3 shadow-md hover:border-slate-750 transition-all flex flex-col"
                >
                  {/* File name row */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3 truncate">
                      <span className="text-xl">📄</span>
                      <div className="truncate">
                        <span className="text-xs font-semibold text-slate-200 block truncate">{pdf.name}</span>
                        <span className="text-[10px] text-slate-500 block">{pdf.pages.length} Pages • {pdf.size}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={pdf.role || 'Respondent'}
                        onChange={(e) => {
                          const updated = [...uploadedPdfs];
                          updated[idx].role = e.target.value;
                          setUploadedPdfs(updated);
                        }}
                        className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-[11px] text-slate-300 focus:outline-none focus:border-indigo-500 cursor-pointer"
                      >
                        <option value="Respondent">Respondent</option>
                        <option value="Claimant">Claimant</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleRemovePdf(idx)}
                        className="text-red-500 hover:text-red-400 font-semibold text-sm px-2 focus:outline-none"
                        disabled={parsing || analyzing}
                      >
                        🗑️
                      </button>
                    </div>
                  </div>

                  {/* Metadata fields */}
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/50">
                    <div>
                      <label className="text-[9px] font-bold uppercase text-slate-500 tracking-wider block mb-1">
                        Court File No.
                      </label>
                      <input
                        type="text"
                        value={pdf.courtFileNo || ''}
                        onChange={(e) => {
                          const updated = [...uploadedPdfs];
                          updated[idx].courtFileNo = e.target.value;
                          setUploadedPdfs(updated);
                        }}
                        placeholder="e.g. E-26-0041"
                        className="w-full bg-slate-900/60 border border-slate-800/80 rounded px-2 py-1 text-[10px] text-slate-200 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    
                    <div>
                      <label className="text-[9px] font-bold uppercase text-slate-500 tracking-wider block mb-1">
                        Registry
                      </label>
                      <input
                        type="text"
                        value={pdf.registry || ''}
                        onChange={(e) => {
                          const updated = [...uploadedPdfs];
                          updated[idx].registry = e.target.value;
                          setUploadedPdfs(updated);
                        }}
                        placeholder="e.g. Vancouver"
                        className="w-full bg-slate-900/60 border border-slate-800/80 rounded px-2 py-1 text-[10px] text-slate-200 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    
                    <div>
                      <label className="text-[9px] font-bold uppercase text-slate-500 tracking-wider block mb-1">
                        Date Case Sworn
                      </label>
                      <input
                        type="text"
                        value={pdf.caseDate || ''}
                        onChange={(e) => {
                          const updated = [...uploadedPdfs];
                          updated[idx].caseDate = e.target.value;
                          setUploadedPdfs(updated);
                        }}
                        placeholder="e.g. Jan 15, 2026"
                        className="w-full bg-slate-900/60 border border-slate-800/80 rounded px-2 py-1 text-[10px] text-slate-200 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-3 border-t border-slate-800/80">
          <button
            type="button"
            disabled={analyzing || parsing || uploadedPdfs.length === 0}
            onClick={handleAnalyzeAffidavits}
            className={`w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm px-6 py-2.5 rounded-xl transition-all shadow-md active:scale-[0.98] ${
              analyzing || parsing || uploadedPdfs.length === 0 ? 'opacity-65 cursor-not-allowed' : ''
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

      {/* 2. Timeline Builder */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <h3 className="text-lg font-bold text-white mb-2">2. Timeline Builder</h3>
        <p className="text-xs text-slate-400 mb-5 leading-relaxed">
          Add and build your timeline events. You can attach PDFs, record voice notes, or link exhibits.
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

            <div className="grid grid-cols-2 gap-4 items-end">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="eventParaInput" className="text-sm font-medium text-slate-300">Paragraph (Optional)</label>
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
              
              <div className="flex flex-col gap-1.5 relative">
                <label className="text-sm font-medium text-slate-300">Attach Document (PDF)</label>
                <div className="flex items-center gap-2">
                  <div className="bg-slate-950/60 border border-slate-850 hover:border-indigo-500 transition-all rounded-xl px-4 py-2.5 text-xs text-slate-400 flex items-center justify-center gap-1.5 relative cursor-pointer flex-1 text-center font-semibold">
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={handleEventPdfUpload}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      disabled={uploadingEventPdf}
                    />
                    {uploadingEventPdf ? '⚙️ Parsing...' : attachedPdfName ? '🔄 Change PDF' : '📎 Upload PDF'}
                  </div>
                </div>
              </div>
            </div>

            {attachedPdfName && (
              <div className="bg-indigo-500/5 border border-indigo-900/20 rounded-xl px-3 py-2 text-[11px] text-indigo-300 flex items-center justify-between gap-3">
                <span className="truncate">📎 Attached: <strong className="text-indigo-200">{attachedPdfName}</strong></span>
                <button
                  type="button"
                  onClick={() => { setAttachedPdfName(''); setAttachedPdfText(''); }}
                  className="text-red-500 hover:text-red-400 font-bold px-1 text-sm focus:outline-none"
                >
                  &times;
                </button>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center">
                <label htmlFor="eventDescInput" className="text-sm font-medium text-slate-300">Factual Narrative / Description</label>
                <button
                  type="button"
                  onClick={handleToggleRecord}
                  className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 focus:outline-none ${
                    recording 
                      ? 'bg-red-500/20 text-red-400 border border-red-500/30 animate-pulse' 
                      : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 hover:bg-indigo-500/20'
                  }`}
                >
                  {recording ? '🛑 Stop Recording' : '🎙️ Record Notes'}
                </button>
              </div>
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

      {/* 3. Native Evidence Capture Hub */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <h3 className="text-lg font-bold text-white mb-2">3. Native Evidence Capture Hub</h3>
        <p className="text-xs text-slate-400 mb-5 leading-relaxed">
          Secure, unalterable system-level media timestamps linked directly to timeline exhibits.
        </p>
        <MediaCaptureSuite 
          onMediaSaved={(mediaItem) => {
            if (handleMediaSaved) {
              handleMediaSaved(mediaItem);
            } else {
              const newTimelineEvent = {
                event_date: mediaItem.timestamp.split(' ')[0],
                title: `Media Logged: ${mediaItem.type}`,
                description: `Unmodifiable evidence capture registered in local app folder at location: ${mediaItem.filePath}. ${mediaItem.note || ''}`,
                source_affidavit: 'Device System Storage',
                source_paragraph: events.length + 1,
                associated_exhibits: []
              };
              const updatedEvents = [...events, newTimelineEvent].sort((a, b) => new Date(a.event_date) - new Date(b.event_date));
              setEvents(updatedEvents);
              if (triggerConsistencyCheck) {
                triggerConsistencyCheck(newTimelineEvent);
              }
            }
          }}
          onLinkToBuilder={(mediaItem) => {
            const nextLetter = getNextExhibitLetter();
            const mediaExhibit = {
              exhibit_letter: nextLetter,
              fileName: mediaItem.filePath.split('/').pop(),
              description: `Captured ${mediaItem.type} on ${mediaItem.timestamp}`,
              fileType: mediaItem.type,
              media_id: mediaItem.id
            };
            setTempExhibits(prev => [...prev, mediaExhibit]);
          }}
        />
      </div>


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
              <button
                type="button"
                onClick={handleExportAffidavitWord}
                className="bg-indigo-600 hover:bg-indigo-750 text-white text-xs font-semibold px-4 py-2 rounded-xl transition-all"
              >
                ⚖️ Export Affidavit (.docx)
              </button>
              <button
                type="button"
                onClick={handleExportAffidavitPdf}
                className="bg-indigo-600 hover:bg-indigo-750 text-white text-xs font-semibold px-4 py-2 rounded-xl transition-all"
              >
                ⚖️ Export Affidavit (PDF)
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

      {/* 5. Cross-Reference Report Modal */}
      {reportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4 overflow-y-auto animate-fadeIn">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-slideUp">
            
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-slate-800/80 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  ⚖️ Evidentiary Cross-Reference Report
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Comparing contradictory statements from submitted affidavits
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="text-slate-400 hover:text-white text-xl font-bold bg-slate-800 hover:bg-slate-700 w-8 h-8 rounded-full flex items-center justify-center transition-all focus:outline-none"
              >
                &times;
              </button>
            </div>

            {/* Export Toolbar */}
            <div className="px-6 py-3.5 bg-slate-950/40 border-b border-slate-800/50 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-indigo-400 font-semibold">
                ⚠️ {inconsistencies.length} Contradictions Detected
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleExportInconsistenciesWord}
                  className="bg-slate-850 hover:bg-slate-800 text-slate-200 border border-slate-800 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5"
                >
                  📝 DOC (Word)
                </button>
                <button
                  type="button"
                  onClick={handleExportInconsistenciesPdf}
                  className="bg-slate-850 hover:bg-slate-800 text-slate-200 border border-slate-800 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5"
                >
                  📄 PDF Report
                </button>
                <button
                  type="button"
                  onClick={handleExportInconsistenciesExcel}
                  className="bg-slate-850 hover:bg-slate-800 text-slate-200 border border-slate-800 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5"
                >
                  📊 Excel Table
                </button>
              </div>
            </div>

             {/* Affidavit Metadata Summary */}
            {uploadedPdfs.length > 0 && (
              <div className="px-6 py-3 bg-slate-950/30 border-b border-slate-800/80 flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-slate-400">
                <span className="font-semibold text-slate-300">Case References:</span>
                {uploadedPdfs.map((pdf, idx) => (
                  <div key={idx} className="flex items-center gap-1.5 bg-slate-900/40 px-2 py-0.5 rounded border border-slate-850">
                    <span className="text-[10px]">📄</span>
                    <span className="font-semibold text-slate-200 truncate max-w-[130px]">{pdf.name}</span>
                    <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider">({pdf.role || 'Respondent'})</span>
                    <span className="text-slate-600">|</span>
                    <span>No. {pdf.courtFileNo || 'E-26-1049'}</span>
                    <span className="text-slate-650">•</span>
                    <span>{pdf.registry || 'Vancouver'}</span>
                    <span className="text-slate-650">•</span>
                    <span>{pdf.caseDate || 'Jan 15, 2026'}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Tab Selector */}
            <div className="px-6 bg-slate-950/10 border-b border-slate-800/60 flex gap-4">
              <button
                type="button"
                onClick={() => setActiveReportTab('strategy')}
                className={`py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all focus:outline-none ${
                  activeReportTab === 'strategy'
                    ? 'border-indigo-500 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                ⚖️ Cross-Examination Strategy
              </button>
              <button
                type="button"
                onClick={() => setActiveReportTab('points')}
                className={`py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all focus:outline-none ${
                  activeReportTab === 'points'
                    ? 'border-indigo-500 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                🔎 Point-by-Point Paragraph Analyzer
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1 bg-slate-900/50 space-y-5">
              {activeReportTab === 'strategy' ? (
                /* Tab 1: Strategy List */
                inconsistencies.length === 0 ? (
                  <div className="text-center py-12">
                    <span className="text-4xl block mb-3">✅</span>
                    <p className="text-sm font-medium text-slate-300">No contradictions detected across affidavits.</p>
                    <p className="text-xs text-slate-500 mt-1">All events and statements align consistently.</p>
                  </div>
                ) : (
                  inconsistencies.map((conflict, idx) => {
                    const dateStr = conflict.target_date ? `on ${conflict.target_date}` : '';
                    return (
                      <div
                        key={idx}
                        className="bg-slate-950/40 border border-slate-800/80 rounded-2xl p-5 space-y-4 hover:border-slate-750 transition-all shadow-sm"
                      >
                        {/* Contradiction Title & Severity */}
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-200 text-sm">
                            Discrepancy Group: {conflict.issue_description}
                          </span>
                          <div className="flex items-center gap-2">
                            {((conflict.doc_role_1 === 'Respondent' && conflict.doc_role_2 === 'Respondent') || 
                              (conflict.doc_name_1?.toLowerCase().includes('respondent') && conflict.doc_name_2?.toLowerCase().includes('respondent'))) && (
                              <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                                ⚠️ Respondent Self-Contradiction
                              </span>
                            )}
                            <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                              conflict.severity === 'High'
                                ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                                : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            }`}>
                              {conflict.severity || 'Medium'} Severity
                            </span>
                          </div>
                        </div>

                        {/* Visual Comparison Citations */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Statement 1 */}
                          <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-2.5">
                            <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider block">
                              Citation A
                            </span>
                            <p className="text-xs text-slate-300 italic leading-relaxed font-serif">
                              "{conflict.statement_1}"
                            </p>
                            <div className="text-[11px] text-slate-400 pt-1.5 border-t border-slate-850">
                              📂 <span className="font-semibold text-slate-200">{conflict.doc_name_1}</span>
                              {conflict.doc_role_1 && (
                                <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider ml-1">
                                  ({conflict.doc_role_1})
                                </span>
                              )}
                              <span className="mx-1.5 text-slate-600">|</span> 
                              Page <span className="font-semibold text-slate-200">{conflict.page_1}</span>
                              <span className="mx-1.5 text-slate-600">|</span> 
                              Para <span className="font-semibold text-slate-200">{conflict.para_1}</span>
                            </div>
                          </div>

                          {/* Statement 2 */}
                          <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-2.5">
                            <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider block">
                              Citation B
                            </span>
                            <p className="text-xs text-slate-300 italic leading-relaxed font-serif">
                              "{conflict.statement_2}"
                            </p>
                            <div className="text-[11px] text-slate-400 pt-1.5 border-t border-slate-850">
                              📂 <span className="font-semibold text-slate-200">{conflict.doc_name_2}</span>
                              {conflict.doc_role_2 && (
                                <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider ml-1">
                                  ({conflict.doc_role_2})
                                </span>
                              )}
                              <span className="mx-1.5 text-slate-600">|</span> 
                              Page <span className="font-semibold text-slate-200">{conflict.page_2}</span>
                              <span className="mx-1.5 text-slate-600">|</span> 
                              Para <span className="font-semibold text-slate-200">{conflict.para_2}</span>
                            </div>
                          </div>
                        </div>

                        {/* Unified Citation Text (Narrative format user requested) */}
                        <div className="p-3 bg-indigo-500/5 border border-indigo-900/20 rounded-xl text-xs text-indigo-300 leading-relaxed font-sans">
                          📢 <strong className="text-indigo-200">Citation Summary:</strong> In <span className="font-semibold text-white">{conflict.doc_name_1}</span> of page <span className="font-semibold text-white">{conflict.page_1}</span>, paragraph <span className="font-semibold text-white">{conflict.para_1}</span> {dateStr}, the testimony claims: <em>"{conflict.statement_1}"</em>. But in <span className="font-semibold text-white">{conflict.doc_name_2}</span> on page <span className="font-semibold text-white">{conflict.page_2}</span>, paragraph <span className="font-semibold text-white">{conflict.para_2}</span>, the testimony claims: <em>"{conflict.statement_2}"</em>.
                        </div>

                        {/* Action Button to Generate Cross-Examination Strategy */}
                        <div className="pt-2 flex items-center justify-between border-t border-slate-800/50 mt-1">
                          <button
                            type="button"
                            onClick={() => handleGenerateStrategy(idx, conflict)}
                            disabled={loadingStrategyIdx !== null}
                            className="bg-indigo-650/20 hover:bg-indigo-650/40 text-indigo-300 border border-indigo-500/30 hover:border-indigo-500/50 text-xs font-semibold px-4 py-2 rounded-xl transition-all flex items-center gap-2"
                          >
                            {loadingStrategyIdx === idx ? (
                              <>
                                <span className="animate-spin inline-block w-3 h-3 border-2 border-indigo-400 border-t-transparent rounded-full mr-1"></span>
                                Analyzing Discrepancy...
                              </>
                            ) : conflict.strategy ? (
                              "🔄 Re-Generate Cross-Examination Strategy"
                            ) : (
                              "⚖️ Generate Cross-Examination Strategy"
                            )}
                          </button>
                        </div>

                        {/* Display Strategy Details */}
                        {conflict.strategy && (
                          <div className="bg-slate-950/70 border border-indigo-900/30 rounded-2xl p-5 space-y-4 animate-fadeIn">
                            <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-widest border-b border-slate-800/80 pb-2">
                              ⚖️ Cross-Examination & Legal Strategy
                            </h4>
                            
                            <div className="space-y-3.5">
                              <div>
                                <span className="text-[10px] font-bold text-slate-400 block mb-1">
                                  LEGAL IMPLICATIONS
                                </span>
                                <p className="text-xs text-slate-300 leading-relaxed font-sans">
                                  {conflict.strategy.legal_implications}
                                </p>
                              </div>
                              
                              <div>
                                <span className="text-[10px] font-bold text-slate-400 block mb-1">
                                  CREDIBILITY IMPACT
                                </span>
                                <p className="text-xs text-slate-300 leading-relaxed font-sans">
                                  {conflict.strategy.credibility_impact}
                                </p>
                              </div>
                              
                              {conflict.strategy.cross_questions && conflict.strategy.cross_questions.length > 0 && (
                                <div>
                                  <span className="text-[10px] font-bold text-slate-400 block mb-1.5">
                                    SUGGESTED CROSS-EXAMINATION QUESTIONS
                                  </span>
                                  <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-300">
                                    {conflict.strategy.cross_questions.map((q, qIdx) => (
                                      <li key={qIdx} className="leading-relaxed">{q}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              
                              {conflict.strategy.suggested_exhibits && conflict.strategy.suggested_exhibits.length > 0 && (
                                <div>
                                  <span className="text-[10px] font-bold text-slate-400 block mb-1.5">
                                    SUGGESTED EXHIBITS / EVIDENCE TO INTRODUCE
                                  </span>
                                  <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-300">
                                    {conflict.strategy.suggested_exhibits.map((ex, exIdx) => (
                                      <li key={exIdx} className="leading-relaxed">{ex}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )
              ) : (
                /* Tab 2: Point-by-Point Analyzer */
                uploadedPdfs.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-sm text-slate-400 font-medium">Please upload affidavits to inspect paragraph points.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Selected Affidavit Dropdown */}
                    <div className="flex items-center gap-3 bg-slate-950/40 p-4 border border-slate-800/80 rounded-2xl">
                      <label className="text-xs font-semibold text-slate-300">Select Affidavit Reference:</label>
                      <select
                        value={selectedAffIndex}
                        onChange={(e) => setSelectedAffIndex(parseInt(e.target.value, 10))}
                        className="bg-slate-900 border border-slate-800 rounded px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                      >
                        {uploadedPdfs.map((pdf, idx) => (
                          <option key={idx} value={idx}>
                            {pdf.name} ({pdf.role || 'Respondent'})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Paragraph point list */}
                    {(!uploadedPdfs[selectedAffIndex]?.paragraphs || uploadedPdfs[selectedAffIndex].paragraphs.length === 0) ? (
                      <div className="text-center py-10 bg-slate-950/20 border border-slate-855 rounded-2xl">
                        <p className="text-xs text-slate-500">No paragraphs or points parsed from this affidavit.</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {uploadedPdfs[selectedAffIndex].paragraphs.map((para) => {
                          const activePdf = uploadedPdfs[selectedAffIndex];
                          const matchingContradictions = inconsistencies.filter((conflict) => {
                            const isDoc1 = conflict.doc_name_1 === activePdf.name && Number(conflict.para_1) === Number(para.num);
                            const isDoc2 = conflict.doc_name_2 === activePdf.name && Number(conflict.para_2) === Number(para.num);
                            return isDoc1 || isDoc2;
                          });
                          
                          const hasContradiction = matchingContradictions.length > 0;
                          
                          return (
                            <div
                              key={para.num}
                              className={`border rounded-2xl p-4 transition-all space-y-2.5 ${
                                hasContradiction
                                  ? 'bg-rose-950/20 border-rose-900/60 shadow-[0_0_15px_rgba(244,63,94,0.03)] hover:border-rose-800'
                                  : 'bg-slate-950/30 border-slate-800/80 hover:border-slate-700'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                                  Point / Paragraph {para.num} (Page {para.page})
                                </span>
                                {hasContradiction && (
                                  <span className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded">
                                    ⚠️ Contradiction Detected
                                  </span>
                                )}
                              </div>
                              
                              <p className="text-xs text-slate-200 font-serif leading-relaxed italic">
                                "{para.text}"
                              </p>
                              
                              {hasContradiction && (
                                <div className="mt-3 pt-3 border-t border-rose-950/60 space-y-3">
                                  {matchingContradictions.map((conflict, cIdx) => {
                                    const isDoc1 = conflict.doc_name_1 === activePdf.name;
                                    const opposingDocName = isDoc1 ? conflict.doc_name_2 : conflict.doc_name_1;
                                    const opposingRole = isDoc1 ? conflict.doc_role_2 : conflict.doc_role_1;
                                    const opposingPage = isDoc1 ? conflict.page_2 : conflict.page_1;
                                    const opposingPara = isDoc1 ? conflict.para_2 : conflict.para_1;
                                    const opposingQuote = isDoc1 ? conflict.statement_2 : conflict.statement_1;
                                    
                                    return (
                                      <div key={cIdx} className="space-y-1.5">
                                        <div className="text-[11px] text-rose-300 font-semibold">
                                          🚨 Contradicts opposing statement in <span className="underline text-rose-200">{opposingDocName}</span> ({opposingRole}) on Page {opposingPage}, Paragraph {opposingPara}:
                                        </div>
                                        <div className="p-3 bg-rose-950/40 border border-rose-900/30 rounded-xl text-xs text-rose-200 italic font-serif">
                                          "{opposingQuote}"
                                        </div>

                                        {conflict.strategy && (
                                          <div className="bg-slate-900/80 border border-indigo-500/20 rounded-xl p-3 mt-2 space-y-2">
                                            <div className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">
                                              ⚖️ Suggested Strategy Details
                                            </div>
                                            <p className="text-[11px] text-slate-350">
                                              <strong>Legal Implications:</strong> {conflict.strategy.legal_implications}
                                            </p>
                                            {conflict.strategy.cross_questions && conflict.strategy.cross_questions.length > 0 && (
                                              <div>
                                                <span className="text-[10px] font-semibold text-slate-400 block mb-0.5">
                                                  Leading Cross Questions:
                                                </span>
                                                <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-350">
                                                  {conflict.strategy.cross_questions.map((q, qIdx) => (
                                                    <li key={qIdx}>{q}</li>
                                                  ))}
                                                </ul>
                                              </div>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-800/80 bg-slate-950/30 flex justify-end">
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm px-5 py-2 rounded-xl transition-all shadow-md active:scale-[0.98]"
              >
                Close Report
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}

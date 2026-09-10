import React, { useState } from 'react';

export function EmailFetcherModule() {
  const [provider, setProvider] = useState('gmail');
  const [imapServer, setImapServer] = useState('imap.gmail.com');
  const [port, setPort] = useState('993');
  const [useSsl, setUseSsl] = useState(true);
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [senderQuery, setSenderQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  
  const [viewMode, setViewMode] = useState('threads'); // 'threads' or 'messages'
  const [loading, setLoading] = useState(false);
  const [emails, setEmails] = useState([]);
  const [threads, setThreads] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');

  const handleProviderChange = (e) => {
    const val = e.target.value;
    setProvider(val);
    if (val === 'gmail') {
      setImapServer('imap.gmail.com');
      setPort('993');
      setUseSsl(true);
    } else if (val === 'outlook') {
      setImapServer('outlook.office365.com');
      setPort('993');
      setUseSsl(true);
    } else if (val === 'yahoo') {
      setImapServer('imap.mail.yahoo.com');
      setPort('993');
      setUseSsl(true);
    }
  };

  const handleFetchEmails = async (useDemo = false) => {
    setLoading(true);
    setStatusMsg(useDemo ? 'Loading sample evidentiary email threads...' : 'Connecting to IMAP server & retrieving email threads...');
    try {
      const payload = useDemo ? {
        sender_query: senderQuery || 'respondent@example.com',
        start_date: startDate || null,
        end_date: endDate || null
      } : {
        imap_server: imapServer,
        port: parseInt(port, 10),
        use_ssl: useSsl,
        email_address: emailAddress,
        password: password,
        sender_query: senderQuery,
        start_date: startDate || null,
        end_date: endDate || null
      };

      const response = await fetch('/api/fetch-emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        const result = await response.json();
        const fetchedEmails = result.emails || [];
        const fetchedThreads = result.threads || [];
        setEmails(fetchedEmails);
        setThreads(fetchedThreads);
        setStatusMsg(`Successfully loaded ${fetchedEmails.length} emails across ${fetchedThreads.length} conversation threads.`);
      } else {
        alert("Failed to fetch emails. Please check your IMAP server and credentials.");
        setStatusMsg('Failed to connect.');
      }
    } catch (err) {
      console.error(err);
      alert("Error calling email search API.");
      setStatusMsg('Error fetching emails.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportWord = async () => {
    if (emails.length === 0) return;
    try {
      const response = await fetch('/api/export-emails/word', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emails, sender_filter: senderQuery, start_date: startDate, end_date: endDate })
      });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'Chronological_Email_Evidence_Report.docx';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error(err);
      alert("Word export failed.");
    }
  };

  const handleExportPdf = async () => {
    if (emails.length === 0) return;
    try {
      const response = await fetch('/api/export-emails/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emails, sender_filter: senderQuery, start_date: startDate, end_date: endDate })
      });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'Chronological_Email_Evidence_Report.pdf';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error(err);
      alert("PDF export failed.");
    }
  };

  const handleExportExcel = async () => {
    if (emails.length === 0) return;
    try {
      const response = await fetch('/api/export-emails/excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emails, sender_filter: senderQuery, start_date: startDate, end_date: endDate })
      });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'Chronological_Email_Evidence_Table.csv';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error(err);
      alert("Excel export failed.");
    }
  };

  return (
    <div className="space-y-8">
      {/* IMAP Search Config Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            📧 Email Evidence Extractor & Chronological Thread Exporter
          </h3>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            Connect to your email server via IMAP, specify a Date Range and Sender filter, reconstruct whole email threads, and generate court-ready reports in PDF, Word, or Excel format.
          </p>
        </div>

        {/* Credentials & Date Filter Form */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-950/40 p-5 border border-slate-800/80 rounded-2xl">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">Email Provider / Preset</label>
            <select
              value={provider}
              onChange={handleProviderChange}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            >
              <option value="gmail">Gmail (imap.gmail.com)</option>
              <option value="outlook">Outlook / Hotmail (outlook.office365.com)</option>
              <option value="yahoo">Yahoo Mail (imap.mail.yahoo.com)</option>
              <option value="custom">Custom IMAP Server</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">Email Address</label>
            <input
              type="email"
              value={emailAddress}
              onChange={(e) => setEmailAddress(e.target.value)}
              placeholder="e.g. yourname@gmail.com"
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">Password / App Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {provider === 'custom' && (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">IMAP Server Host</label>
                <input
                  type="text"
                  value={imapServer}
                  onChange={(e) => setImapServer(e.target.value)}
                  placeholder="imap.example.com"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Port & SSL</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={port}
                    onChange={(e) => setPort(e.target.value)}
                    placeholder="993"
                    className="w-1/2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                  <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useSsl}
                      onChange={(e) => setUseSsl(e.target.checked)}
                      className="rounded bg-slate-900 border-slate-800 text-indigo-600 focus:ring-indigo-500"
                    />
                    SSL
                  </label>
                </div>
              </div>
            </>
          )}

          {/* Search Query */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">Sender / Keyword Filter</label>
            <input
              type="text"
              value={senderQuery}
              onChange={(e) => setSenderQuery(e.target.value)}
              placeholder="e.g. respondent@example.com"
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Date Range Inputs */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">Start Date (From)</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">End Date (To)</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
            />
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleFetchEmails(false)}
              disabled={loading}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs px-5 py-2.5 rounded-xl transition-all shadow-md flex items-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <span className="animate-spin inline-block w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full mr-1"></span>
                  Searching Emails...
                </>
              ) : (
                <>🔍 Connect & Search Emails</>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleFetchEmails(true)}
              disabled={loading}
              className="bg-slate-800 hover:bg-slate-750 text-indigo-300 border border-indigo-500/30 text-xs font-semibold px-4 py-2.5 rounded-xl transition-all flex items-center gap-2"
            >
              ⚡ Load Sample Evidentiary Thread (Demo)
            </button>
          </div>

          {statusMsg && (
            <span className="text-xs text-indigo-400 font-medium">
              {statusMsg}
            </span>
          )}
        </div>
      </div>

      {/* Chronological Email Threads & Feed */}
      {emails.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
          {/* Header Bar & View Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h4 className="text-base font-bold text-white flex items-center gap-2">
                📅 Extracted Emails ({emails.length} Messages in {threads.length} Threads)
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                {startDate || endDate ? `Filtered Date Range: ${startDate || 'Earliest'} to ${endDate || 'Latest'}` : 'All extracted dates chronologically'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* View Switcher */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-1 flex gap-1">
                <button
                  type="button"
                  onClick={() => setViewMode('threads')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    viewMode === 'threads'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  💬 Whole Email Threads ({threads.length})
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('messages')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    viewMode === 'messages'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  📄 All Messages ({emails.length})
                </button>
              </div>

              {/* Export Toolbar */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleExportWord}
                  className="bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-750 text-xs font-semibold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5"
                >
                  📝 DOC (Word)
                </button>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-750 text-xs font-semibold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5"
                >
                  📄 PDF Report
                </button>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-750 text-xs font-semibold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5"
                >
                  📊 Excel Table
                </button>
              </div>
            </div>
          </div>

          {/* VIEW MODE 1: Conversation Threads (Whole Email Threads) */}
          {viewMode === 'threads' && (
            <div className="space-y-6">
              {threads.map((th, thIdx) => (
                <div
                  key={th.thread_id || thIdx}
                  className="bg-slate-950/60 border border-indigo-500/20 rounded-2xl p-5 space-y-4 shadow-lg"
                >
                  {/* Thread Group Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="bg-indigo-600 text-white font-bold text-[10px] px-2 py-0.5 rounded font-mono">
                          THREAD #{thIdx + 1}
                        </span>
                        <h5 className="text-sm font-extrabold text-white">
                          Subject: {th.thread_subject}
                        </h5>
                      </div>
                      <div className="text-xs text-slate-400 font-mono">
                        Date Span: <span className="text-slate-200 font-semibold">{th.start_date}</span> to <span className="text-slate-200 font-semibold">{th.end_date}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-bold px-3 py-1 rounded-full">
                        {th.message_count} {th.message_count === 1 ? 'Message' : 'Messages in Thread'}
                      </span>
                    </div>
                  </div>

                  {/* Thread Messages Timeline */}
                  <div className="space-y-3 pl-2 border-l-2 border-indigo-500/30 ml-2">
                    {th.messages.map((em, msgIdx) => (
                      <div
                        key={em.id || msgIdx}
                        className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-2.5 shadow-sm"
                      >
                        {/* Header line */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-850 pb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-indigo-400">
                              Response #{msgIdx + 1}
                            </span>
                            <span className="text-slate-600">•</span>
                            <span className="text-xs font-semibold text-slate-300 font-mono">
                              {em.date}
                            </span>
                          </div>

                          {em.has_attachments && (
                            <span className="bg-indigo-500/10 text-indigo-300 text-[10px] font-semibold px-2 py-0.5 rounded">
                              📎 {em.attachment_names?.join(', ') || 'Attachment'}
                            </span>
                          )}
                        </div>

                        {/* From/To */}
                        <div className="text-xs space-y-0.5">
                          <div className="text-slate-300">
                            <strong className="text-slate-400">From:</strong> {em.sender}
                          </div>
                          <div className="text-slate-300">
                            <strong className="text-slate-400">To:</strong> {em.recipient}
                          </div>
                        </div>

                        {/* Full Email Message Body */}
                        <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 text-xs text-slate-200 font-mono leading-relaxed whitespace-pre-wrap">
                          {em.body}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* VIEW MODE 2: All Messages Chronological Feed */}
          {viewMode === 'messages' && (
            <div className="space-y-4">
              {emails.map((em, idx) => {
                const isExpanded = expandedId === em.id || expandedId === idx;
                return (
                  <div
                    key={em.id || idx}
                    className="bg-slate-950/50 border border-slate-800 hover:border-slate-750 rounded-2xl p-4 transition-all space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-850 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-bold px-2 py-0.5 rounded font-mono">
                          #{idx + 1}
                        </span>
                        <span className="text-xs font-semibold text-slate-300 font-mono">
                          {em.date}
                        </span>
                      </div>

                      {em.has_attachments && (
                        <span className="bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-[10px] font-semibold px-2 py-0.5 rounded">
                          📎 Attachments ({em.attachment_names?.length || 1})
                        </span>
                      )}
                    </div>

                    <div className="space-y-1 text-xs">
                      <div className="text-slate-300">
                        <strong className="text-slate-400">From:</strong> {em.sender}
                      </div>
                      <div className="text-slate-300">
                        <strong className="text-slate-400">To:</strong> {em.recipient}
                      </div>
                      <div className="text-slate-200 text-sm font-semibold pt-1">
                        Subject: {em.subject}
                      </div>
                      {em.has_attachments && em.attachment_names && em.attachment_names.length > 0 && (
                        <div className="text-[11px] text-indigo-400 font-medium pt-0.5">
                          Attached Files: {em.attachment_names.join(', ')}
                        </div>
                      )}
                    </div>

                    <div className="bg-slate-900/80 border border-slate-850 rounded-xl p-3 text-xs text-slate-300 font-mono leading-relaxed whitespace-pre-wrap">
                      {isExpanded ? em.body : (em.body.length > 250 ? `${em.body.substring(0, 250)}...` : em.body)}
                    </div>

                    {em.body.length > 250 && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : (em.id || idx))}
                        className="text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 focus:outline-none"
                      >
                        {isExpanded ? '▲ Collapse Message' : '▼ Read Full Email Message'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

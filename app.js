const API_BASE_URL = 'http://localhost:5000/api';

document.addEventListener('DOMContentLoaded', () => {
    let lastAnalysisData = null; // Store data for exporting

    // Navigation Logic
    const tabs = document.querySelectorAll('nav li');
    const sections = document.querySelectorAll('.tab-content');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            sections.forEach(s => s.classList.remove('active'));
            
            tab.classList.add('active');
            document.getElementById(tab.dataset.tab).classList.add('active');
        });
    });

    // Check API Status
    fetch(`${API_BASE_URL}/status`)
        .then(res => res.json())
        .then(data => {
            const statusEl = document.getElementById('api-status');
            const indicator = document.querySelector('.status-indicator');
            if (data.status === 'online') {
                statusEl.textContent = data.llm_configured ? 'Online (AI Active)' : 'Online (Offline Mode)';
                indicator.className = 'status-indicator online';
            }
        })
        .catch(err => {
            document.getElementById('api-status').textContent = 'Backend Offline';
            document.querySelector('.status-indicator').className = 'status-indicator offline';
        });

    // Handle Triage
    document.getElementById('analyze-triage-btn').addEventListener('click', async () => {
        const text = document.getElementById('triage-input').value;
        const btn = document.getElementById('analyze-triage-btn');
        if (!text) return;

        btn.textContent = 'Analyzing...';
        try {
            const res = await fetch(`${API_BASE_URL}/analyze-statements`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text })
            });
            const data = await res.json();
            
            document.getElementById('triage-result').style.display = 'block';
            document.getElementById('triage-output').textContent = JSON.stringify(data, null, 2);
        } catch (err) {
            console.error(err);
        }
        btn.textContent = 'Analyze Entry';
    });

    // Handle Contradiction Engine Manual Input
    document.getElementById('evaluate-consistency-btn').addEventListener('click', async () => {
        const claimant = document.getElementById('claimant-input').value;
        const respondent = document.getElementById('respondent-input').value;
        const btn = document.getElementById('evaluate-consistency-btn');
        
        if (!claimant || !respondent) return;

        btn.textContent = 'Evaluating...';
        try {
            const res = await fetch(`${API_BASE_URL}/evaluate-consistency`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    claimant_statement: claimant,
                    respondent_statement: respondent
                })
            });
            const data = await res.json();
            
            document.getElementById('consistency-result').style.display = 'block';
            document.getElementById('consistency-output').textContent = JSON.stringify(data, null, 2);
        } catch (err) {
            console.error(err);
        }
        btn.textContent = 'Evaluate Consistency';
    });

    // Handle Sub-Tabs in Contradiction Engine
    const subTabs = document.querySelectorAll('.sub-tab');
    subTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            subTabs.forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.sub-section').forEach(s => s.classList.remove('active'));
            
            tab.classList.add('active');
            document.getElementById(tab.dataset.target).classList.add('active');
        });
    });

    // Handle File Upload Analysis
    document.getElementById('analyze-files-btn').addEventListener('click', async () => {
        const cFile = document.getElementById('claimant-file').files[0];
        const rFile = document.getElementById('respondent-file').files[0];
        
        const cExhibits = document.getElementById('claimant-exhibits').files;
        const rExhibits = document.getElementById('respondent-exhibits').files;
        
        const btn = document.getElementById('analyze-files-btn');
        const output = document.getElementById('consistency-output');
        const resultContainer = document.getElementById('consistency-result');

        if (!cFile || !rFile) {
            alert('Please select both a Claimant and a Respondent affidavit file.');
            return;
        }

        btn.textContent = 'Uploading and Analyzing...';
        resultContainer.style.display = 'block';
        output.textContent = "Processing documents with Gemini AI... This may take up to 60 seconds if many exhibits are attached.";

        const formData = new FormData();
        formData.append('claimant_file', cFile);
        formData.append('respondent_file', rFile);
        
        for (let i=0; i < cExhibits.length; i++) formData.append('claimant_exhibits', cExhibits[i]);
        for (let i=0; i < rExhibits.length; i++) formData.append('respondent_exhibits', rExhibits[i]);

        try {
            const res = await fetch(`${API_BASE_URL}/analyze-affidavits`, {
                method: 'POST',
                body: formData
            });
            const data = await res.json();
            lastAnalysisData = data; // save for export
            
            // Render Contradictions
            output.textContent = JSON.stringify(data.inconsistencies_found || data, null, 2);
            
            // Render Cross-Referenced Timeline
            const timelineOutput = document.getElementById('cross-timeline-output');
            timelineOutput.innerHTML = ''; // clear previous
            
            if (data.chronological_events && Array.isArray(data.chronological_events)) {
                data.chronological_events.forEach(ev => {
                    const el = document.createElement('div');
                    const isConflict = ev.has_conflict ? 'conflict' : 'match';
                    el.className = `timeline-item cross-timeline-item ${isConflict}`;
                    
                    el.innerHTML = `
                        <div class="timeline-date">${ev.date || 'Unknown Date'}</div>
                        <h4>${ev.event_summary || 'Event'}</h4>
                        <div class="timeline-versions">
                            <div class="version-box claimant">
                                <h5>Claimant Version</h5>
                                <p>${ev.claimant_version || 'N/A'}</p>
                            </div>
                            <div class="version-box respondent">
                                <h5>Respondent Version</h5>
                                <p>${ev.respondent_version || 'N/A'}</p>
                            </div>
                        </div>
                        ${ev.evidence_citation ? `<div style="margin-top: 1rem; padding: 0.5rem; background: rgba(0,0,0,0.3); border-radius: 4px; border-left: 2px solid #a855f7; font-size: 0.85rem; color: #d8b4fe;"><strong style="color: #c084fc;">Evidence:</strong> ${ev.evidence_citation}</div>` : ''}
                    `;
                    timelineOutput.appendChild(el);
                });
            } else {
                timelineOutput.innerHTML = '<p style="color: var(--text-muted)">No timeline data generated by the AI.</p>';
            }

        } catch (err) {
            console.error(err);
            output.textContent = "An error occurred during analysis.";
        }
        btn.textContent = 'Analyze Documents';
    });

    // Export Handlers
    document.getElementById('export-pdf-btn').addEventListener('click', () => {
        window.print();
    });

    document.getElementById('export-text-btn').addEventListener('click', () => {
        if (!lastAnalysisData) return;
        
        let textContent = "JUSTICE FINDER - LEGAL ANALYSIS REPORT\n";
        textContent += "========================================\n\n";
        
        textContent += "INCONSISTENCIES FOUND\n";
        textContent += "---------------------\n";
        if (lastAnalysisData.inconsistencies_found) {
            lastAnalysisData.inconsistencies_found.forEach(inc => {
                textContent += `Date: ${inc.target_date || 'N/A'}\n`;
                textContent += `Severity: ${inc.severity || 'N/A'}\n`;
                textContent += `Issue: ${inc.issue_description || 'N/A'}\n`;
                textContent += `Claimant: ${inc.claimant_statement || 'N/A'}\n`;
                textContent += `Respondent: ${inc.respondent_statement || 'N/A'}\n\n`;
            });
        }
        
        textContent += "\nCHRONOLOGICAL TIMELINE\n";
        textContent += "----------------------\n";
        if (lastAnalysisData.chronological_events) {
            lastAnalysisData.chronological_events.forEach(ev => {
                textContent += `Date: ${ev.date || 'N/A'}\n`;
                textContent += `Event: ${ev.event_summary || 'N/A'}\n`;
                textContent += `Claimant Version: ${ev.claimant_version || 'N/A'}\n`;
                textContent += `Respondent Version: ${ev.respondent_version || 'N/A'}\n`;
                if (ev.evidence_citation) textContent += `Evidence: ${ev.evidence_citation}\n`;
                textContent += `Conflict: ${ev.has_conflict ? 'YES' : 'NO'}\n\n`;
            });
        }
        
        const blob = new Blob([textContent], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Justice_Finder_Report_${new Date().toISOString().split('T')[0]}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    });

    document.getElementById('export-csv-btn').addEventListener('click', () => {
        if (!lastAnalysisData || !lastAnalysisData.chronological_events) {
            alert("No timeline data to export.");
            return;
        }

        // Create CSV Header
        const headers = ["Date", "Event Summary", "Claimant Version", "Respondent Version", "Evidence", "Has Conflict"];
        let csvContent = headers.join(",") + "\n";

        // Escape function for CSV cells
        const escapeCSV = (str) => {
            if (!str) return '""';
            const escaped = str.toString().replace(/"/g, '""');
            return `"${escaped}"`;
        };

        // Populate rows
        lastAnalysisData.chronological_events.forEach(ev => {
            const row = [
                escapeCSV(ev.date),
                escapeCSV(ev.event_summary),
                escapeCSV(ev.claimant_version),
                escapeCSV(ev.respondent_version),
                escapeCSV(ev.evidence_citation),
                escapeCSV(ev.has_conflict ? 'YES' : 'NO')
            ];
            csvContent += row.join(",") + "\n";
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Justice_Finder_Timeline_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    });

    // Handle Timeline
    document.getElementById('generate-timeline-btn').addEventListener('click', async () => {
        const transcript = document.getElementById('timeline-input').value;
        const btn = document.getElementById('generate-timeline-btn');
        if (!transcript) return;

        btn.textContent = 'Extracting...';
        try {
            const res = await fetch(`${API_BASE_URL}/export-timeline`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ transcript })
            });
            const data = await res.json();
            
            const resultContainer = document.getElementById('timeline-result');
            const output = document.getElementById('timeline-output');
            resultContainer.style.display = 'block';
            output.innerHTML = ''; // Clear previous

            if (data.events && Array.isArray(data.events)) {
                data.events.forEach(ev => {
                    const el = document.createElement('div');
                    el.className = 'timeline-item';
                    el.innerHTML = `
                        <div class="timeline-date">${ev.date || 'Unknown Date'}</div>
                        <h4>${ev.title || 'Event'}</h4>
                        <p>${ev.summary || ''}</p>
                    `;
                    output.appendChild(el);
                });
            } else {
                output.innerHTML = `<pre>${JSON.stringify(data, null, 2)}</pre>`;
            }

        } catch (err) {
            console.error(err);
        }
        btn.textContent = 'Extract Timeline';
    });

    // Handle Video Simulator (mocking timeline endpoint for now)
    document.getElementById('simulate-btn').addEventListener('click', () => {
        const simText = document.getElementById('sim-transcript').textContent;
        document.getElementById('timeline-input').value = simText;
        document.querySelector('[data-tab="timeline"]').click();
        document.getElementById('generate-timeline-btn').click();
    });
});

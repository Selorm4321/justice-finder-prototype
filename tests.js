// ============================================================================
// JUSTICE FINDER INTAKE SYSTEM - E2E DIAGNOSTIC TEST SUITE
// ============================================================================

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

document.addEventListener('DOMContentLoaded', () => {
    const btnRunTests = document.getElementById('btn-run-tests');
    const testRunnerPanel = document.getElementById('test-runner-panel');
    const closeTestsBtn = document.getElementById('close-tests-btn');
    const btnStartTests = document.getElementById('btn-start-tests');
    
    if (!btnRunTests || !testRunnerPanel || !closeTestsBtn || !btnStartTests) return;

    // Toggle test panel
    btnRunTests.addEventListener('click', () => {
        testRunnerPanel.classList.add('active');
    });

    closeTestsBtn.addEventListener('click', () => {
        testRunnerPanel.classList.remove('active');
    });

    btnStartTests.addEventListener('click', runAllDiagnostics);
});

async function runAllDiagnostics() {
    const resultsContainer = document.getElementById('test-results-list');
    const runnerStatus = document.getElementById('test-runner-status');
    const btnStartTests = document.getElementById('btn-start-tests');

    btnStartTests.disabled = true;
    resultsContainer.innerHTML = '';
    runnerStatus.innerHTML = '🧪 Running diagnostic suite...';

    // Helper: Reset Wizard to Step 1
    AppState.currentStep = 'safety';
    AppState.data = {
        safetyDanger: '',
        relationshipStatus: '',
        separation_date: '',
        hasDivorceOrder: '',
        divorceOrderDate: '',
        limitation_warning_acknowledged: false,
        legalMatter: '',
        matterDetails: {
            issues: [],
            role: '',
            rentAmount: '',
            claimantName: '',
            defendantName: '',
            claimAmount: '',
            disputeDetails: ''
        },
        assets: [],
        debts: []
    };
    
    // Clear inputs in HTML
    document.querySelectorAll('input[type="radio"]').forEach(r => r.checked = false);
    document.querySelectorAll('input[type="checkbox"]').forEach(c => c.checked = false);
    document.querySelectorAll('input[type="number"]').forEach(n => n.value = '');
    document.querySelectorAll('input[type="date"]').forEach(d => d.value = '');
    document.querySelectorAll('select').forEach(s => s.value = '');
    
    // Refresh UI
    handleRelationshipStatusChange('');
    evaluateBCClock();
    renderPropertyLedger();
    updateNavigationUI();

    const tests = [
        {
            name: "1. Safety Screen Alert Toggle",
            fn: async () => {
                // Sim YES danger
                const radioYes = document.querySelector('input[name="safetyDanger"][value="yes"]');
                radioYes.checked = true;
                radioYes.dispatchEvent(new Event('change'));
                await wait(400);

                const warningVisible = !DOM.safetyWarningBox.classList.contains('hidden');
                if (!warningVisible) {
                    throw new Error("Safety Warning Banner failed to display when safety danger was flagged 'yes'.");
                }

                // Sim NO danger
                const radioNo = document.querySelector('input[name="safetyDanger"][value="no"]');
                radioNo.checked = true;
                radioNo.dispatchEvent(new Event('change'));
                await wait(400);

                const warningHidden = DOM.safetyWarningBox.classList.contains('hidden');
                if (!warningHidden) {
                    throw new Error("Safety Warning Banner failed to hide when safety danger was cleared 'no'.");
                }
            }
        },
        {
            name: "2. Expired BC Clock Assessment",
            fn: async () => {
                // Select Common-Law
                DOM.relationshipStatus.value = 'commonlaw';
                DOM.relationshipStatus.dispatchEvent(new Event('change'));
                await wait(400);

                // Set date to 2024-04-15 (over 2 years ago relative to 2026-07-09)
                DOM.separationDate.value = '2024-04-15';
                DOM.separationDate.dispatchEvent(new Event('input'));
                await wait(500);

                // Verify alert displays expired
                if (DOM.limitationAlert.classList.contains('hidden')) {
                    throw new Error("Limitation Clock alert did not trigger for Common-Law status.");
                }

                if (!DOM.limitationAlert.classList.contains('alert-danger')) {
                    throw new Error("Limitation Clock did not trigger red 'EXPIRED' status for date: 2024-04-15.");
                }
            }
        },
        {
            name: "3. Safe BC Clock & Acknowledgement",
            fn: async () => {
                // Shift date to recent (2025-10-15)
                DOM.separationDate.value = '2025-10-15';
                DOM.separationDate.dispatchEvent(new Event('input'));
                await wait(500);

                // Verify warning safe or imminent displays
                if (!DOM.limitationAlert.classList.contains('alert-success') && !DOM.limitationAlert.classList.contains('alert-warning')) {
                    throw new Error("Limitation Clock failed to clear 'EXPIRED' warning on safe separation date update.");
                }

                // Check acknowledgement checkbox
                DOM.limitationWarningAcknowledged.checked = true;
                DOM.limitationWarningAcknowledged.dispatchEvent(new Event('change'));
                await wait(300);
            }
        },
        {
            name: "4. Triage Routing (Family Law)",
            fn: async () => {
                // Navigate to Triage step
                DOM.btnNext.click();
                await wait(500);

                if (AppState.currentStep !== 'triage') {
                    throw new Error("Validation blocked navigation despite all fields being valid.");
                }

                // Select Family Law
                const familyRadio = document.querySelector('input[name="legalMatter"][value="family"]');
                familyRadio.checked = true;
                familyRadio.dispatchEvent(new Event('change'));
                await wait(400);

                // Navigate to Details step
                DOM.btnNext.click();
                await wait(500);

                if (AppState.currentStep !== 'details') {
                    throw new Error(`Expected step 'details', got '${AppState.currentStep}'`);
                }

                // Select child support
                const csCheckbox = DOM.detailsDynamicContent.querySelector('input[value="child_support"]');
                if (csCheckbox) {
                    csCheckbox.checked = true;
                    csCheckbox.dispatchEvent(new Event('change'));
                }
                await wait(300);

                // Fill metadata names & registry to pass validation schema rules
                const claimantInput = DOM.detailsDynamicContent.querySelector('#familyClaimantName');
                const respondentInput = DOM.detailsDynamicContent.querySelector('#familyRespondentName');
                const registryInput = DOM.detailsDynamicContent.querySelector('#familyRegistry');
                if (claimantInput) claimantInput.value = 'Jane Doe';
                if (respondentInput) respondentInput.value = 'John Doe';
                if (registryInput) registryInput.value = 'Vancouver Registry';
                await wait(300);
            }
        },
        {
            name: "5. Pydantic Property growth division math",
            fn: async () => {
                // Navigate to Property step
                DOM.btnNext.click();
                await wait(500);

                if (AppState.currentStep !== 'property') {
                    throw new Error(`Expected step 'property', got '${AppState.currentStep}'`);
                }

                // Log Excluded Asset: separation value 600000, baseline value 450000 (divisible growth 150000)
                DOM.assetName.value = 'Family Home';
                DOM.assetType.value = 'real_estate';
                DOM.assetValueSeparation.value = '600000';
                DOM.assetValueCurrent.value = '650000';
                DOM.assetIsExcluded.checked = true;
                DOM.assetIsExcluded.dispatchEvent(new Event('change'));
                await wait(300);
                DOM.assetValueBaseline.value = '450000';
                await wait(300);
                DOM.btnAddAsset.click();
                await wait(400);

                // Log Family Asset: current value 50000, separation value 45000 (divisible 50000)
                DOM.assetName.value = 'Joint Savings';
                DOM.assetType.value = 'bank_account';
                DOM.assetValueSeparation.value = '45000';
                DOM.assetValueCurrent.value = '50000';
                DOM.assetIsExcluded.checked = false;
                DOM.assetIsExcluded.dispatchEvent(new Event('change'));
                await wait(300);
                DOM.btnAddAsset.click();
                await wait(400);

                // Log Family Debt: current balance 20000, separation balance 18000
                DOM.debtCreditorName.value = 'TD Visa';
                DOM.debtType.value = 'credit_card';
                DOM.debtAccountHolder.value = 'joint';
                DOM.debtValueSeparation.value = '18000';
                DOM.debtValueCurrent.value = '20000';
                await wait(300);
                DOM.btnAddDebt.click();
                await wait(400);

                // Verify calculation totals
                const excludedText = DOM.summaryTotalExcluded.innerText.replace(/[$,]/g, '');
                const familyText = DOM.summaryTotalFamily.innerText.replace(/[$,]/g, '');
                const shareText = DOM.summaryEqualShare.innerText.replace(/[$,]/g, '');

                const totalExcluded = parseFloat(excludedText);
                const totalFamily = parseFloat(familyText);
                const equalShare = parseFloat(shareText);

                if (totalExcluded !== 450000) {
                    throw new Error(`Expected Protected Excluded Value to be $450,000, got: $${totalExcluded}`);
                }
                if (totalFamily !== 177000) {
                    throw new Error(`Expected Net Divisible Family Property to be $177,000, got: $${totalFamily}`);
                }
                if (equalShare !== 88500) {
                    throw new Error(`Expected Presumed 50/50 Net Split Share to be $88,500, got: $${equalShare}`);
                }
            }
        },
        {
            name: "6. Affidavit Timeline & Conflict Analysis",
            fn: async () => {
                // Navigate to Timeline step
                DOM.btnNext.click();
                await wait(500);

                if (AppState.currentStep !== 'timeline') {
                    throw new Error(`Expected step 'timeline', got '${AppState.currentStep}'`);
                }

                // Verify text areas exist
                DOM.timelineClaimantText.value = "Paragraph 4: On October 15, 2025, we separated. I remained in the family home. Paragraph 5: On December 1, 2025, I paid $5,000 for roof repairs.";
                DOM.timelineRespondentText.value = "Paragraph 6: The claimant and I separated on October 28, 2025. Paragraph 7: The roof repairs occurred in January 2026, and the claimant paid nothing.";

                // Trigger analysis
                DOM.btnAnalyzeAffidavits.click();
                await wait(800); // Allow fallback analysis to render

                if (AppState.data.timelineEvents.length !== 4) {
                    throw new Error(`Expected 4 timeline events, got ${AppState.data.timelineEvents.length}`);
                }
                if (AppState.data.inconsistencies.length !== 2) {
                    throw new Error(`Expected 2 inconsistencies, got ${AppState.data.inconsistencies.length}`);
                }
                
                const inconsistenciesText = DOM.timelineInconsistencyList.innerText;
                if (!inconsistenciesText.includes("Disputed Separation Date")) {
                    throw new Error("Timeline inconsistency check failed to identify disputed separation date.");
                }

                // --- Test EvidenceLinker and Manual Timeline Event Creator ---
                DOM.manualEventDate.value = "2026-02-15";
                DOM.manualEventTitle.value = "Moving Out & Storage Rental";
                DOM.manualEventSource.value = "Claimant Affidavit #1";
                DOM.manualEventPara.value = "9";
                DOM.manualEventDesc.value = "Claimant moved personal property to storage units.";

                // Link an exhibit from Evidence Vault picker
                DOM.linkerFilePicker.value = "ev_004"; // moving_truck_invoice.pdf
                DOM.linkerExhibitLetter.value = "A";
                DOM.linkerDescription.value = "True copy of moving truck rental receipt.";

                // Click Link Exhibit
                DOM.btnLinkExhibit.click();
                await wait(200);

                if (tempExhibits.length !== 1) {
                    throw new Error(`Expected 1 temp exhibit, got ${tempExhibits.length}`);
                }

                // Click Save Manual Event
                DOM.btnSaveManualEvent.click();
                await wait(200);

                if (AppState.data.timelineEvents.length !== 5) {
                    throw new Error(`Expected timeline events length to be 5, got ${AppState.data.timelineEvents.length}`);
                }

                const savedEvent = AppState.data.timelineEvents.find(ev => ev.event_date === "2026-02-15");
                if (!savedEvent) {
                    throw new Error("Failed to find manually added timeline event in state arrays.");
                }
                if (!savedEvent.associated_exhibits || savedEvent.associated_exhibits.length !== 1) {
                    throw new Error("Timeline event record appended without associated_exhibits mapped fields.");
                }
                const linkedEx = savedEvent.associated_exhibits[0];
                if (linkedEx.evidence_vault_id !== "ev_004" || linkedEx.exhibit_letter !== "A") {
                    throw new Error("Mapped exhibit fields contain incorrect metadata structure.");
                }

                // --- Test Dynamic Consistency Evaluation ---
                DOM.manualEventDate.value = "2025-10-28";
                DOM.manualEventTitle.value = "Respondent Separation Date Claim";
                DOM.manualEventSource.value = "Respondent Affidavit #1";
                DOM.manualEventPara.value = "6";
                DOM.manualEventDesc.value = "Respondent claims separation date was October 28, 2025.";
                
                DOM.btnSaveManualEvent.click();
                await wait(500); // Allow consistency API request to complete
                
                const hasDisputedSep = AppState.data.inconsistencies.some(inc => 
                    inc.issue_description === "Disputed Separation Date"
                );
                if (!hasDisputedSep) {
                    throw new Error("E2E verification failed: Expected to append a 'Disputed Separation Date' inconsistency upon saving conflicting timeline event.");
                }

                // --- Test Media Capture Tool and Strict Video Timestamps ---
                const startVaultSize = MOCK_EVIDENCE_VAULT.length;
                DOM.btnCaptureVideo.click();
                await wait(200);
                
                if (MOCK_EVIDENCE_VAULT.length !== startVaultSize + 1) {
                    throw new Error("Media Capture Tool failed: Expected MOCK_EVIDENCE_VAULT to grow by 1 item after video capture click.");
                }
                
                const latestVideo = MOCK_EVIDENCE_VAULT[MOCK_EVIDENCE_VAULT.length - 1];
                if (latestVideo.fileType !== 'Video' || latestVideo.type !== 'Video Recording') {
                    throw new Error("Captured media type metadata is not correctly mapped in Evidence Vault.");
                }
                
                if (!latestVideo.note.includes("[Time-Stamped Video:")) {
                    throw new Error("Video recording failed to generate a strict, system-level execution timestamp note.");
                }

                // --- Test Mobile Document Upload and FileReader ---
                const startVaultSizeUpload = MOCK_EVIDENCE_VAULT.length;
                const mockFile = new File(["dummy content"], "phone_screenshot_bank.png", { type: "image/png" });
                const mockEvent = {
                    target: {
                        files: [mockFile],
                        value: ''
                    }
                };
                
                handleFileUploaded(mockEvent);
                await wait(200);
                
                if (MOCK_EVIDENCE_VAULT.length !== startVaultSizeUpload + 1) {
                    throw new Error("Device File Uploader failed: Expected MOCK_EVIDENCE_VAULT to grow by 1 item after upload.");
                }
                
                const uploadedItem = MOCK_EVIDENCE_VAULT[MOCK_EVIDENCE_VAULT.length - 1];
                if (uploadedItem.fileName !== "phone_screenshot_bank.png" || uploadedItem.fileType !== "Image") {
                    throw new Error("Uploaded file metadata is not mapped correctly in Evidence Vault.");
                }

                // --- Test Evidence Vault Dashboard Filter & Category Updates ---
                const testItem = MOCK_EVIDENCE_VAULT.find(f => f.id === 'ev_001');
                if (!testItem || testItem.category !== 'Financial') {
                    throw new Error("Preloaded mock item ev_001 is missing or has incorrect category.");
                }
                
                handleVaultCategoryChange('ev_001', 'Communications');
                if (testItem.category !== 'Communications') {
                    throw new Error("Category change handler failed: Expected ev_001 category to update to Communications.");
                }
                
                const communicationTab = DOM.vaultCategoryTabs.querySelector('[data-category="Communications"]');
                if (!communicationTab) {
                    throw new Error("Evidence Vault Dashboard Category Tabs did not render correctly.");
                }
                communicationTab.click();
                if (AppState.vaultFilter !== 'Communications') {
                    throw new Error("Evidence Vault Dashboard category tab click failed to update vaultFilter state.");
                }
                
                AppState.vaultFilter = 'all';
                renderEvidenceVaultDashboard();
            }
        },
        {
            name: "7. Remote Court Appearance Scheduler & Simulator",
            fn: async () => {
                // Navigate to Remote Hearing step from timeline
                DOM.btnNext.click();
                await wait(500);

                if (AppState.currentStep !== 'remote-hearing') {
                    throw new Error(`Expected step 'remote-hearing', got '${AppState.currentStep}'`);
                }

                // Fill scheduler form
                document.getElementById('hearing-case-number').value = 'E260195';
                document.getElementById('hearing-registry').value = 'Vancouver Law Courts';
                document.getElementById('hearing-date').value = '2026-08-15';
                document.getElementById('hearing-time').value = '10:00';
                document.getElementById('hearing-platform').value = 'zoom';

                document.getElementById('btn-save-hearing').click();
                await wait(300);

                if (AppState.data.remoteHearings.length !== 1) {
                    throw new Error("E2E verification failed: Expected AppState.data.remoteHearings to have 1 item.");
                }

                const scheduled = AppState.data.remoteHearings[0];
                if (scheduled.case_number !== 'E260195' || scheduled.registry !== 'Vancouver Law Courts') {
                    throw new Error("Hearing record metadata was not saved correctly.");
                }

                // Test simulator launch
                document.getElementById('btn-start-sim').click();
                await wait(500);

                const statusBadge = document.getElementById('sim-status-badge');
                if (statusBadge.innerText !== 'CONNECTED') {
                    throw new Error(`Expected simulator status badge to be CONNECTED, got: ${statusBadge.innerText}`);
                }

                // Speak & trigger dialogue exchange
                const btnSpeak = document.getElementById('btn-speak-court');
                btnSpeak.click();
                await wait(500);

                // Exit simulator
                document.getElementById('btn-hangup').click();
                await wait(300);

                if (statusBadge.innerText !== 'OFFLINE') {
                    throw new Error(`Expected simulator status badge to be OFFLINE, got: ${statusBadge.innerText}`);
                }
            }
        },
        {
            name: "8. Interactive Popover Glossary Click",
            fn: async () => {
                // Navigate to Review step from remote-hearing
                DOM.btnNext.click();
                await wait(500);

                if (AppState.currentStep !== 'review') {
                    throw new Error(`Expected step 'review', got '${AppState.currentStep}'`);
                }

                // Click glossary link
                const glossaryLink = document.querySelector('.glossary-term[data-term="excluded property"]');
                if (!glossaryLink) {
                    throw new Error("Failed to find 'excluded property' glossary link in Review screen.");
                }

                glossaryLink.click();
                await wait(400);

                // Assert tooltip is active
                const popover = document.getElementById('glossary-popover');
                if (!popover.classList.contains('active')) {
                    throw new Error("Glossary Popover did not show up upon trigger link click.");
                }

                const definitionText = document.getElementById('popover-definition').innerText;
                if (!definitionText.includes("owned before the relationship")) {
                    throw new Error(`Incorrect plain-language glossary tooltip: "${definitionText}"`);
                }

                // Close popover
                document.getElementById('popover-close-btn').click();
                await wait(200);
            }
        },
        {
            name: "9. Schema Conformity and Validation Status",
            fn: async () => {
                const banner = document.getElementById('schema-validation-banner');
                if (!banner || !banner.classList.contains('alert-success')) {
                    throw new Error("Final summary state failed schema validation status check.");
                }
            }
        }
    ];

    let passed = 0;

    for (let i = 0; i < tests.length; i++) {
        const test = tests[i];
        
        // Add test element
        const itemEl = document.createElement('div');
        itemEl.className = 'test-item';
        itemEl.innerHTML = `
            <div class="test-item-header">
                <span class="test-item-name">${test.name}</span>
                <span class="test-badge badge-running">Running</span>
            </div>
            <div class="test-item-details">Executing simulated DOM E2E actions...</div>
        `;
        resultsContainer.appendChild(itemEl);
        resultsContainer.scrollTop = resultsContainer.scrollHeight;

        await wait(300);
        const start = performance.now();

        try {
            await test.fn();
            const duration = (performance.now() - start).toFixed(0);
            itemEl.querySelector('.test-badge').className = 'test-badge badge-passed';
            itemEl.querySelector('.test-badge').innerText = 'Passed';
            itemEl.querySelector('.test-item-details').innerText = `Completed in ${duration}ms.`;
            passed++;
        } catch (err) {
            itemEl.querySelector('.test-badge').className = 'test-badge badge-failed';
            itemEl.querySelector('.test-badge').innerText = 'Failed';
            itemEl.querySelector('.test-item-details').innerHTML = `<span style="color: #f87171; font-weight: 500;">Error:</span> ${err.message}`;
            console.error(err);
        }
    }

    btnStartTests.disabled = false;
    
    if (passed === tests.length) {
        runnerStatus.innerHTML = `🏆 <strong>Diagnostic Success!</strong> All ${passed}/${tests.length} E2E tests passed successfully.`;
    } else {
        runnerStatus.innerHTML = `❌ <strong>Diagnostic Failed:</strong> ${passed}/${tests.length} tests passed. See failures below.`;
    }
}

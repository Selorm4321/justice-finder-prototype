// ==========================================
// 1. DATA SCHEMA & VALIDATION ENGINE
// ==========================================

const IntakeSchema = {
    // Step 1: Safety & Deadlines
    safetyDanger: {
        type: 'string',
        enum: ['yes', 'no'],
        required: true,
        errorMessage: 'Please answer the safety screening question.'
    },
    relationshipStatus: {
        type: 'string',
        enum: ['married', 'commonlaw', 'never_cohabited'],
        required: true,
        errorMessage: 'Please select your relationship status.'
    },
    separation_date: {
        type: 'string',
        format: 'date',
        required: (data) => ['married', 'commonlaw'].includes(data.relationshipStatus),
        errorMessage: 'Please enter your separation date.'
    },
    hasDivorceOrder: {
        type: 'string',
        enum: ['yes', 'no'],
        required: (data) => data.relationshipStatus === 'married',
        errorMessage: 'Please select whether a divorce order was granted.'
    },
    divorceOrderDate: {
        type: 'string',
        format: 'date',
        required: (data) => data.relationshipStatus === 'married' && data.hasDivorceOrder === 'yes',
        errorMessage: 'Please enter the date of your divorce order.'
    },
    limitation_warning_acknowledged: {
        type: 'boolean',
        required: (data) => ['married', 'commonlaw'].includes(data.relationshipStatus),
        errorMessage: 'You must acknowledge that you have read and understand the limitation clock warning.'
    },
    
    // Step 2: Legal Matter Triage
    legalMatter: {
        type: 'string',
        enum: ['family', 'landlord_tenant', 'small_claims'],
        required: true,
        errorMessage: 'Please select a legal matter category.'
    },

    // Step 3: Matter-specific Details
    matterDetails: {
        type: 'object',
        required: true,
        validate: (details, data) => {
            const errors = {};
            if (data.legalMatter === 'family') {
                if (!details.issues || details.issues.length === 0) {
                    errors.issues = 'Please select at least one family law issue.';
                }
                if (!details.claimantName || details.claimantName.trim() === '') {
                    errors.claimantName = 'Claimant name is required.';
                }
                if (!details.respondentName || details.respondentName.trim() === '') {
                    errors.respondentName = 'Respondent name is required.';
                }
                if (!details.registryName || details.registryName.trim() === '') {
                    errors.registryName = 'Court registry is required.';
                }
            } else if (data.legalMatter === 'landlord_tenant') {
                if (!details.role) {
                    errors.role = 'Please specify if you are a landlord or tenant.';
                }
                if (!details.rentAmount || isNaN(details.rentAmount) || Number(details.rentAmount) <= 0) {
                    errors.rentAmount = 'Please enter a valid monthly rent amount.';
                }
                if (!details.issues || details.issues.length === 0) {
                    errors.issues = 'Please select at least one tenancy issue.';
                }
            } else if (data.legalMatter === 'small_claims') {
                if (!details.claimantName || details.claimantName.trim() === '') {
                    errors.claimantName = 'Please enter the Claimant name.';
                }
                if (!details.defendantName || details.defendantName.trim() === '') {
                    errors.defendantName = 'Please enter the Defendant name.';
                }
                if (!details.claimAmount || isNaN(details.claimAmount) || Number(details.claimAmount) <= 0) {
                    errors.claimAmount = 'Please enter a valid claim amount.';
                }
                if (!details.disputeDetails || details.disputeDetails.trim() === '') {
                    errors.disputeDetails = 'Please provide details about the dispute.';
                }
            }
            return {
                isValid: Object.keys(errors).length === 0,
                errors
            };
        }
    },

    // Step 4: Family Law Assets (Conditional)
    assets: {
        type: 'array',
        required: (data) => data.legalMatter === 'family',
        validate: (assets) => {
            if (!Array.isArray(assets)) {
                return { isValid: false, errors: { assets: 'Assets must be a list.' } };
            }
            // Validate each asset record strictly matches AssetRecord schema
            const errors = {};
            assets.forEach((asset, idx) => {
                if (!asset.asset_name || asset.asset_name.trim() === '') {
                    errors[`assets_${idx}_asset_name`] = 'Asset name is required.';
                }
                if (!asset.asset_type || asset.asset_type.trim() === '') {
                    errors[`assets_${idx}_asset_type`] = 'Asset category is required.';
                }
                if (asset.is_pre_relationship_or_gift === undefined) {
                    errors[`assets_${idx}_is_pre_relationship_or_gift`] = 'Exclusion flag is required.';
                }
                if (isNaN(asset.separation_value)) {
                    errors[`assets_${idx}_separation_value`] = 'Separation value must be a number.';
                }
                if (isNaN(asset.current_value)) {
                    errors[`assets_${idx}_current_value`] = 'Current value must be a number.';
                }
                if (asset.is_pre_relationship_or_gift && isNaN(asset.baseline_value)) {
                    errors[`assets_${idx}_baseline_value`] = 'Baseline value is required for excluded assets.';
                }
            });
            return {
                isValid: Object.keys(errors).length === 0,
                errors
            };
        }
    },
    debts: {
        type: 'array',
        required: (data) => data.legalMatter === 'family',
        validate: (debts) => {
            if (!Array.isArray(debts)) {
                return { isValid: false, errors: { debts: 'Debts must be a list.' } };
            }
            const errors = {};
            debts.forEach((debt, idx) => {
                if (!debt.creditor_name || debt.creditor_name.trim() === '') {
                    errors[`debts_${idx}_creditor_name`] = 'Creditor name is required.';
                }
                if (!debt.debt_type || debt.debt_type.trim() === '') {
                    errors[`debts_${idx}_debt_type`] = 'Debt category is required.';
                }
                if (!debt.account_holder || debt.account_holder.trim() === '') {
                    errors[`debts_${idx}_account_holder`] = 'Account holder is required.';
                }
                if (isNaN(debt.separation_balance)) {
                    errors[`debts_${idx}_separation_balance`] = 'Separation balance must be a number.';
                }
                if (isNaN(debt.current_balance)) {
                    errors[`debts_${idx}_current_balance`] = 'Current balance must be a number.';
                }
            });
            return {
                isValid: Object.keys(errors).length === 0,
                errors
            };
        }
    },
    remoteHearings: {
        type: 'array',
        required: false,
        validate: (hearings) => {
            if (!Array.isArray(hearings)) {
                return { isValid: false, errors: { hearings: 'Hearings must be a list.' } };
            }
            const errors = {};
            hearings.forEach((h, idx) => {
                if (!h.case_number || h.case_number.trim() === '') {
                    errors[`hearings_${idx}_case_number`] = 'Case number is required.';
                }
                if (!h.registry || h.registry.trim() === '') {
                    errors[`hearings_${idx}_registry`] = 'Registry is required.';
                }
                if (!h.hearing_date || h.hearing_date.trim() === '') {
                    errors[`hearings_${idx}_hearing_date`] = 'Hearing date is required.';
                }
                if (!h.hearing_time || h.hearing_time.trim() === '') {
                    errors[`hearings_${idx}_hearing_time`] = 'Hearing time is required.';
                }
                if (!h.platform || h.platform.trim() === '') {
                    errors[`hearings_${idx}_platform`] = 'Platform is required.';
                }
            });
            return {
                isValid: Object.keys(errors).length === 0,
                errors
            };
        }
    }
};

// Main Validator Function
function validateIntakeData(data) {
    const errors = {};
    
    // Validate flat fields
    for (const [key, rules] of Object.entries(IntakeSchema)) {
        const isRequired = typeof rules.required === 'function' ? rules.required(data) : rules.required;
        const val = data[key];
        
        if (isRequired) {
            if (val === undefined || val === null || val === '') {
                errors[key] = rules.errorMessage || `${key} is required.`;
                continue;
            }
            
            if (rules.type === 'boolean' && val !== true) {
                errors[key] = rules.errorMessage || `${key} must be checked.`;
                continue;
            }
            
            if (rules.enum && !rules.enum.includes(val)) {
                errors[key] = `Invalid value for ${key}.`;
                continue;
            }
            
            if (rules.format === 'date') {
                const parsedDate = Date.parse(val);
                if (isNaN(parsedDate)) {
                    errors[key] = `Please enter a valid date for ${key}.`;
                    continue;
                }
            }
        }
        
        // Execute custom validate functions
        if (rules.validate && val !== undefined) {
            const customValResult = rules.validate(val, data);
            if (!customValResult.isValid) {
                for (const [subKey, subErr] of Object.entries(customValResult.errors)) {
                    errors[`${key}_${subKey}`] = subErr;
                }
            }
        }
    }
    
    return {
        isValid: Object.keys(errors).length === 0,
        errors
    };
}


// ==========================================
// 2. STATE MANAGER & FLOW CONTROLLER
// ==========================================

const AppState = {
    currentStep: 'safety',
    steps: ['safety', 'triage', 'details', 'review'],
    vaultFilter: 'all',
    data: {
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
        assets: [], // strictly stores AssetRecord fields
        debts: [], // strictly stores DebtRecord fields
        timelineEvents: [],
        inconsistencies: [],
        remoteHearings: []
    }
};

// DOM Cache
const DOM = {
    form: document.getElementById('intake-form'),
    btnPrev: document.getElementById('btn-prev'),
    btnNext: document.getElementById('btn-next'),
    quickExitBtn: document.getElementById('quick-exit-btn'),
    stepIndicators: document.getElementById('step-indicators'),
    progressBarFill: document.getElementById('progress-bar-fill'),
    
    // Step containers
    stepSafety: document.getElementById('step-safety'),
    stepTriage: document.getElementById('step-triage'),
    stepDetails: document.getElementById('step-details'),
    stepProperty: document.getElementById('step-property'),
    stepRemoteHearing: document.getElementById('step-remote-hearing'),
    stepReview: document.getElementById('step-review'),
    stepTimeline: document.getElementById('step-timeline'),
    
    // Step 1: Safety & Deadlines DOM
    safetyDangerYes: document.querySelector('input[name="safetyDanger"][value="yes"]'),
    safetyDangerNo: document.querySelector('input[name="safetyDanger"][value="no"]'),
    safetyWarningBox: document.getElementById('safety-warning-box'),
    relationshipStatus: document.getElementById('relationshipStatus'),
    groupSeparationDate: document.getElementById('group-separation-date'),
    separationDate: document.getElementById('separationDate'),
    groupDivorceDate: document.getElementById('group-divorce-date'),
    hasDivorceOrderYes: document.querySelector('input[name="hasDivorceOrder"][value="yes"]'),
    hasDivorceOrderNo: document.querySelector('input[name="hasDivorceOrder"][value="no"]'),
    groupDivorceOrderDate: document.getElementById('group-divorce-order-date'),
    divorceOrderDate: document.getElementById('divorceOrderDate'),
    limitationAlert: document.getElementById('limitation-alert'),
    limitationAlertTitle: document.getElementById('limitation-alert-title'),
    limitationAlertDesc: document.getElementById('limitation-alert-desc'),
    limitationAlertAction: document.getElementById('limitation-alert-action'),
    groupLimitationAcknowledgement: document.getElementById('group-limitation-acknowledgement'),
    limitationWarningAcknowledged: document.getElementById('limitationWarningAcknowledged'),
    
    // Step 2: Triage DOM
    legalMatters: document.getElementsByName('legalMatter'),
    
    // Step 3: Details DOM
    detailsDynamicContent: document.getElementById('details-dynamic-content'),
    
    // Step 4: Property & Debt DOM
    assetName: document.getElementById('assetName'),
    assetType: document.getElementById('assetType'),
    assetValueSeparation: document.getElementById('assetValueSeparation'),
    assetValueCurrent: document.getElementById('assetValueCurrent'),
    assetIsExcluded: document.getElementById('assetIsExcluded'),
    groupAssetBaseline: document.getElementById('group-asset-baseline'),
    assetValueBaseline: document.getElementById('assetValueBaseline'),
    btnAddAsset: document.getElementById('btn-add-asset'),
    assetListTbody: document.getElementById('asset-list-tbody'),
    
    debtType: document.getElementById('debtType'),
    debtAccountHolder: document.getElementById('debtAccountHolder'),
    debtCreditorName: document.getElementById('debtCreditorName'),
    debtValueSeparation: document.getElementById('debtValueSeparation'),
    debtValueCurrent: document.getElementById('debtValueCurrent'),
    btnAddDebt: document.getElementById('btn-add-debt'),
    debtListTbody: document.getElementById('debt-list-tbody'),
    
    summaryTotalFamily: document.getElementById('summary-total-family'),
    summaryTotalExcluded: document.getElementById('summary-total-excluded'),
    summaryEqualShare: document.getElementById('summary-equal-share'),
    
    // Step 5: Review DOM
    schemaValidationBanner: document.getElementById('schema-validation-banner'),
    summaryDangerFlag: document.getElementById('summary-danger-flag'),
    summaryLimitationStatus: document.getElementById('summary-limitation-status'),
    summaryLimitationExpiry: document.getElementById('summary-limitation-expiry'),
    summaryMatterType: document.getElementById('summary-matter-type'),
    rowSummaryRelationship: document.getElementById('row-summary-relationship'),
    summaryRelationship: document.getElementById('summary-relationship'),
    summaryMatterDetailsContent: document.getElementById('summary-matter-details-content'),
    summarySectionAssets: document.getElementById('summary-section-assets'),
    summaryAssetListTbody: document.getElementById('summary-asset-list-tbody'),
    summaryDebtListTbody: document.getElementById('summary-debt-list-tbody'),
    btnExportJson: document.getElementById('btn-export-json'),
    btnExportPdf: document.getElementById('btn-export-pdf'),
    timelineClaimantText: document.getElementById('timelineClaimantText'),
    timelineRespondentText: document.getElementById('timelineRespondentText'),
    btnAnalyzeAffidavits: document.getElementById('btn-analyze-affidavits'),
    timelineInconsistencyPanel: document.getElementById('timeline-inconsistency-panel'),
    timelineInconsistencyList: document.getElementById('timeline-inconsistency-list'),
    timelineMasterSection: document.getElementById('timeline-master-section'),
    timelineEventList: document.getElementById('timeline-event-list'),
    btnExportTimelineWord: document.getElementById('btn-export-timeline-word'),
    btnExportTimelinePdf: document.getElementById('btn-export-timeline-pdf'),
    aiEngineStatus: document.getElementById('ai-engine-status'),
    manualEventDate: document.getElementById('manualEventDate'),
    manualEventTitle: document.getElementById('manualEventTitle'),
    manualEventSource: document.getElementById('manualEventSource'),
    manualEventPara: document.getElementById('manualEventPara'),
    manualEventDesc: document.getElementById('manualEventDesc'),
    linkerExhibitLetter: document.getElementById('linkerExhibitLetter'),
    linkerFilePicker: document.getElementById('linkerFilePicker'),
    linkerDescription: document.getElementById('linkerDescription'),
    btnLinkExhibit: document.getElementById('btn-link-exhibit'),
    btnSaveManualEvent: document.getElementById('btn-save-manual-event'),
    attachedExhibitsPreview: document.getElementById('attached-exhibits-preview'),
    attachedExhibitsList: document.getElementById('attached-exhibits-list'),
    btnCapturePhoto: document.getElementById('btn-capture-photo'),
    btnCaptureVideo: document.getElementById('btn-capture-video'),
    btnCaptureAudio: document.getElementById('btn-capture-audio'),
    btnUploadFile: document.getElementById('btn-upload-file'),
    vaultFilePicker: document.getElementById('vault-file-picker'),
    evidenceVaultDashboardSection: document.getElementById('evidence-vault-dashboard-section'),
    vaultCategoryTabs: document.getElementById('vault-category-tabs'),
    vaultCardsGrid: document.getElementById('vault-cards-grid'),
    
    // Glossary Tooltip DOM
    glossaryPopover: document.getElementById('glossary-popover'),
    popoverTerm: document.getElementById('popover-term'),
    popoverDefinition: document.getElementById('popover-definition'),
    popoverCloseBtn: document.getElementById('popover-close-btn')
};


// Initialize application
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    populateInitialEvidencePicker();
    updateNavigationUI();
});

function setupEventListeners() {
    // Safety exit triggers
    DOM.quickExitBtn.addEventListener('click', quickSafetyExit);
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            quickSafetyExit();
        }
    });

    // Navigation buttons
    DOM.btnNext.addEventListener('click', handleNextStep);
    DOM.btnPrev.addEventListener('click', handlePrevStep);

    // Step 1: Safety triggers
    document.querySelectorAll('input[name="safetyDanger"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            AppState.data.safetyDanger = e.target.value;
            toggleSafetyWarning(e.target.value === 'yes');
            clearError('safetyDanger');
        });
    });

    DOM.relationshipStatus.addEventListener('change', (e) => {
        AppState.data.relationshipStatus = e.target.value;
        handleRelationshipStatusChange(e.target.value);
        clearError('relationshipStatus');
        evaluateBCClock();
    });

    DOM.separationDate.addEventListener('input', (e) => {
        AppState.data.separation_date = e.target.value;
        clearError('separationDate');
        evaluateBCClock();
    });

    document.querySelectorAll('input[name="hasDivorceOrder"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            AppState.data.hasDivorceOrder = e.target.value;
            DOM.groupDivorceOrderDate.classList.toggle('hidden', e.target.value !== 'yes');
            if (e.target.value !== 'yes') {
                DOM.divorceOrderDate.value = '';
                AppState.data.divorceOrderDate = '';
            }
            clearError('hasDivorceOrder');
            evaluateBCClock();
        });
    });

    DOM.divorceOrderDate.addEventListener('input', (e) => {
        AppState.data.divorceOrderDate = e.target.value;
        clearError('divorceOrderDate');
        evaluateBCClock();
    });

    DOM.limitationWarningAcknowledged.addEventListener('change', (e) => {
        AppState.data.limitation_warning_acknowledged = e.target.checked;
        clearError('limitationWarningAcknowledged');
    });

    // Step 2: Triage triggers
    document.querySelectorAll('input[name="legalMatter"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            AppState.data.legalMatter = e.target.value;
            clearError('legalMatter');
            configureWizardSteps();
        });
    });

    // Step 4: Property triggers
    DOM.assetIsExcluded.addEventListener('change', (e) => {
        DOM.groupAssetBaseline.classList.toggle('hidden', !e.target.checked);
        if (!e.target.checked) {
            DOM.assetValueBaseline.value = '';
        }
    });

    DOM.btnAddAsset.addEventListener('click', handleAddAsset);

    // Step 5: Export trigger
    DOM.btnExportJson.addEventListener('click', handleDataExport);
    DOM.btnExportPdf.addEventListener('click', handlePdfExport);

    // Step 6: Timeline triggers
    DOM.btnAnalyzeAffidavits.addEventListener('click', handleAnalyzeAffidavits);
    DOM.btnExportTimelineWord.addEventListener('click', handleExportTimelineWord);
    DOM.btnExportTimelinePdf.addEventListener('click', handleExportTimelinePdf);
    DOM.btnLinkExhibit.addEventListener('click', handleLinkExhibit);
    DOM.btnSaveManualEvent.addEventListener('click', handleSaveManualEvent);
    
    if (DOM.btnCapturePhoto) DOM.btnCapturePhoto.addEventListener('click', () => handleCapture('Evidence Photo'));
    if (DOM.btnCaptureVideo) DOM.btnCaptureVideo.addEventListener('click', () => handleCapture('Video Recording'));
    if (DOM.btnCaptureAudio) DOM.btnCaptureAudio.addEventListener('click', () => handleCapture('Voice Note'));

    if (DOM.btnUploadFile && DOM.vaultFilePicker) {
        DOM.btnUploadFile.addEventListener('click', () => DOM.vaultFilePicker.click());
        DOM.vaultFilePicker.addEventListener('change', handleFileUploaded);
    }

    setupRemoteHearingEvents();

    // Glossary Tooltip close
    DOM.popoverCloseBtn.addEventListener('click', hideGlossaryTooltip);
    document.addEventListener('click', handleOutsidePopoverClick);
    
    DOM.glossaryPopover.addEventListener('mouseenter', () => {
        if (tooltipTimeout) clearTimeout(tooltipTimeout);
    });
    DOM.glossaryPopover.addEventListener('mouseleave', () => {
        tooltipTimeout = setTimeout(() => {
            hideGlossaryTooltip();
        }, 200);
    });
    
    // Bind glossary trigger clicks
    bindGlossaryTriggers(document.body);
}


// ==========================================
// 3. NAVIGATION & STEP FLOW
// ==========================================

function configureWizardSteps() {
    const isFamily = AppState.data.legalMatter === 'family';
    const propertyIndicator = document.getElementById('id-indicator-property');
    const timelineIndicator = document.getElementById('id-indicator-timeline');
    const remoteHearingIndicator = document.getElementById('id-indicator-remote-hearing');
    const reviewStepNum = document.getElementById('review-step-num');
    const remoteHearingStepNum = document.getElementById('remote-hearing-step-num');
    
    if (isFamily) {
        AppState.steps = ['safety', 'triage', 'details', 'property', 'timeline', 'remote-hearing', 'review'];
        if (propertyIndicator) propertyIndicator.classList.remove('hidden');
        if (timelineIndicator) timelineIndicator.classList.remove('hidden');
        if (remoteHearingIndicator) remoteHearingIndicator.classList.remove('hidden');
        if (remoteHearingStepNum) remoteHearingStepNum.innerText = '6';
        if (reviewStepNum) reviewStepNum.innerText = '7';
    } else {
        AppState.steps = ['safety', 'triage', 'details', 'remote-hearing', 'review'];
        if (propertyIndicator) propertyIndicator.classList.add('hidden');
        if (timelineIndicator) timelineIndicator.classList.add('hidden');
        if (remoteHearingIndicator) remoteHearingIndicator.classList.remove('hidden');
        if (remoteHearingStepNum) remoteHearingStepNum.innerText = '4';
        if (reviewStepNum) reviewStepNum.innerText = '5';
    }
    
    updateIndicatorsUI();
}

function updateIndicatorsUI() {
    const indicators = DOM.stepIndicators.querySelectorAll('.step-indicator');
    
    indicators.forEach((indicator) => {
        const stepId = indicator.getAttribute('data-step');
        const stepIndex = AppState.steps.indexOf(stepId);
        const currentIndex = AppState.steps.indexOf(AppState.currentStep);
        
        if (stepIndex === -1) {
            indicator.classList.add('hidden');
        } else {
            indicator.classList.toggle('hidden', false);
            indicator.classList.toggle('active', stepId === AppState.currentStep);
            indicator.classList.toggle('completed', stepIndex < currentIndex);
            
            const numEl = indicator.querySelector('.step-num');
            if (numEl) {
                numEl.innerText = stepIndex + 1;
            }
        }
    });
}

function updateNavigationUI() {
    DOM.stepSafety.classList.remove('active');
    DOM.stepTriage.classList.remove('active');
    DOM.stepDetails.classList.remove('active');
    DOM.stepProperty.classList.remove('active');
    DOM.stepTimeline.classList.remove('active');
    DOM.stepReview.classList.remove('active');

    if (AppState.currentStep === 'safety') DOM.stepSafety.classList.add('active');
    else if (AppState.currentStep === 'triage') DOM.stepTriage.classList.add('active');
    else if (AppState.currentStep === 'details') DOM.stepDetails.classList.add('active');
    else if (AppState.currentStep === 'property') DOM.stepProperty.classList.add('active');
    else if (AppState.currentStep === 'timeline') {
        DOM.stepTimeline.classList.add('active');
        checkAiEngineStatus();
        updateExhibitLetterSuggestion();
        renderEvidenceVaultDashboard();
    }
    else if (AppState.currentStep === 'review') {
        DOM.stepReview.classList.add('active');
        buildSummaryScreen();
    }

    const stepIndex = AppState.steps.indexOf(AppState.currentStep);
    DOM.btnPrev.classList.toggle('hidden', stepIndex === 0);

    if (stepIndex === AppState.steps.length - 1) {
        DOM.btnNext.classList.add('hidden');
    } else {
        DOM.btnNext.classList.remove('hidden');
        DOM.btnNext.innerText = stepIndex === AppState.steps.length - 2 ? 'Review & Submit →' : 'Next Step →';
    }

    const progressPercent = ((stepIndex) / (AppState.steps.length - 1)) * 100;
    DOM.progressBarFill.style.width = `${progressPercent}%`;

    updateIndicatorsUI();
}

function handleNextStep() {
    if (validateCurrentStep()) {
        const stepIndex = AppState.steps.indexOf(AppState.currentStep);
        if (stepIndex < AppState.steps.length - 1) {
            if (AppState.steps[stepIndex + 1] === 'details') {
                renderDynamicDetailsForm();
            }
            AppState.currentStep = AppState.steps[stepIndex + 1];
            updateNavigationUI();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }
}

function handlePrevStep() {
    const stepIndex = AppState.steps.indexOf(AppState.currentStep);
    if (stepIndex > 0) {
        AppState.currentStep = AppState.steps[stepIndex - 1];
        updateNavigationUI();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}


// ==========================================
// 4. SCREEN VALIDATION LOGIC (STEP-BY-STEP)
// ==========================================

function validateCurrentStep() {
    let isValid = true;
    const data = AppState.data;
    const errors = validateIntakeData(data).errors;

    if (AppState.currentStep === 'safety') {
        if (errors.safetyDanger) {
            showError('safetyDanger', errors.safetyDanger);
            isValid = false;
        }
        if (errors.relationshipStatus) {
            showError('relationshipStatus', errors.relationshipStatus);
            isValid = false;
        }
        if (errors.separation_date) {
            showError('separationDate', errors.separation_date);
            isValid = false;
        }
        if (errors.hasDivorceOrder) {
            showError('hasDivorceOrder', errors.hasDivorceOrder);
            isValid = false;
        }
        if (errors.divorceOrderDate) {
            showError('divorceOrderDate', errors.divorceOrderDate);
            isValid = false;
        }
        if (errors.limitation_warning_acknowledged) {
            showError('limitationWarningAcknowledged', errors.limitation_warning_acknowledged);
            isValid = false;
        }
    } 
    else if (AppState.currentStep === 'triage') {
        if (errors.legalMatter) {
            showError('legalMatter', errors.legalMatter);
            isValid = false;
        }
    } 
    else if (AppState.currentStep === 'details') {
        collectDetailsData();
        const freshErrors = validateIntakeData(AppState.data).errors;
        const detailErrorKeys = Object.keys(freshErrors).filter(k => k.startsWith('matterDetails_'));
        
        if (detailErrorKeys.length > 0) {
            isValid = false;
            detailErrorKeys.forEach(errKey => {
                const fieldName = errKey.replace('matterDetails_', '');
                showError(`detail_${fieldName}`, freshErrors[errKey]);
            });
        }
    }

    return isValid;
}

function collectDetailsData() {
    const matter = AppState.data.legalMatter;
    
    if (matter === 'family') {
        const checkboxes = DOM.detailsDynamicContent.querySelectorAll('input[name="familyIssues"]:checked');
        const claimantInput = DOM.detailsDynamicContent.querySelector('#familyClaimantName');
        const respondentInput = DOM.detailsDynamicContent.querySelector('#familyRespondentName');
        const registryInput = DOM.detailsDynamicContent.querySelector('#familyRegistry');
        
        AppState.data.matterDetails = {
            issues: Array.from(checkboxes).map(cb => cb.value),
            claimantName: claimantInput ? claimantInput.value.trim() : '',
            respondentName: respondentInput ? respondentInput.value.trim() : '',
            registryName: registryInput ? registryInput.value.trim() : ''
        };
    } 
    else if (matter === 'landlord_tenant') {
        const role = DOM.detailsDynamicContent.querySelector('input[name="tenancyRole"]:checked')?.value || '';
        const rentAmount = parseFloat(DOM.detailsDynamicContent.querySelector('#tenancyRentAmount').value) || 0;
        const checkboxes = DOM.detailsDynamicContent.querySelectorAll('input[name="tenancyIssues"]:checked');
        
        AppState.data.matterDetails = {
            role,
            rentAmount,
            issues: Array.from(checkboxes).map(cb => cb.value)
        };
    } 
    else if (matter === 'small_claims') {
        AppState.data.matterDetails = {
            claimantName: DOM.detailsDynamicContent.querySelector('#scClaimantName').value || '',
            defendantName: DOM.detailsDynamicContent.querySelector('#scDefendantName').value || '',
            claimAmount: parseFloat(DOM.detailsDynamicContent.querySelector('#scClaimAmount').value) || 0,
            disputeDetails: DOM.detailsDynamicContent.querySelector('#scDisputeDetails').value || ''
        };
    }
}

function showError(fieldId, msg) {
    const errEl = document.getElementById(`err-${fieldId}`);
    if (errEl) {
        errEl.innerText = msg;
    }
    let inputEl = document.getElementById(fieldId);
    if (!inputEl) {
        const shortName = fieldId.replace('detail_', '');
        const capitalized = shortName.charAt(0).toUpperCase() + shortName.slice(1);
        inputEl = document.getElementById(`family${capitalized}`) ||
                  document.getElementById(`sc${capitalized}`) ||
                  document.getElementById(`tenancy${capitalized}`);
    }
    if (inputEl) {
        inputEl.classList.add('is-invalid');
    }
}

function clearError(fieldId) {
    const errEl = document.getElementById(`err-${fieldId}`);
    if (errEl) {
        errEl.innerText = '';
    }
    let inputEl = document.getElementById(fieldId);
    if (!inputEl) {
        const shortName = fieldId.replace('detail_', '');
        const capitalized = shortName.charAt(0).toUpperCase() + shortName.slice(1);
        inputEl = document.getElementById(`family${capitalized}`) ||
                  document.getElementById(`sc${capitalized}`) ||
                  document.getElementById(`tenancy${capitalized}`);
    }
    if (inputEl) {
        inputEl.classList.remove('is-invalid');
    }
}


// ==========================================
// 5. SAFETY SCREENING & BC 2-YEAR CLOCK MATH
// ==========================================

function toggleSafetyWarning(show) {
    DOM.safetyWarningBox.classList.toggle('hidden', !show);
}

function handleRelationshipStatusChange(status) {
    const isRel = ['married', 'commonlaw'].includes(status);
    DOM.groupSeparationDate.classList.toggle('hidden', !isRel);
    DOM.groupDivorceDate.classList.toggle('hidden', status !== 'married');
    DOM.groupLimitationAcknowledgement.classList.toggle('hidden', !isRel);
    
    if (!isRel) {
        DOM.separationDate.value = '';
        AppState.data.separation_date = '';
        DOM.limitationWarningAcknowledged.checked = false;
        AppState.data.limitation_warning_acknowledged = false;
    }
    if (status !== 'married') {
        document.querySelectorAll('input[name="hasDivorceOrder"]').forEach(radio => radio.checked = false);
        DOM.groupDivorceOrderDate.classList.add('hidden');
        DOM.divorceOrderDate.value = '';
        AppState.data.hasDivorceOrder = '';
        AppState.data.divorceOrderDate = '';
    }
}

function evaluateBCClock() {
    const status = AppState.data.relationshipStatus;
    const separationDateVal = AppState.data.separation_date;
    const hasDivorceVal = AppState.data.hasDivorceOrder;
    const divorceDateVal = AppState.data.divorceOrderDate;
    
    DOM.limitationAlert.classList.add('hidden');
    DOM.groupLimitationAcknowledgement.classList.add('hidden');
    
    let clockStartDate = null;
    
    if (status === 'commonlaw' && separationDateVal) {
        clockStartDate = new Date(separationDateVal);
    } else if (status === 'married') {
        if (hasDivorceVal === 'yes' && divorceDateVal) {
            clockStartDate = new Date(divorceDateVal);
        } else if (hasDivorceVal === 'no') {
            displayClockStatus('not_started', null);
            return;
        }
    }
    
    if (!clockStartDate) {
        return;
    }
    
    DOM.groupLimitationAcknowledgement.classList.remove('hidden');
    
    const expiryDate = new Date(clockStartDate);
    expiryDate.setFullYear(expiryDate.getFullYear() + 2);
    
    // Current date from local system metadata
    const today = new Date("2026-07-08T10:31:10-07:00");
    
    const diffTime = expiryDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) {
        displayClockStatus('expired', expiryDate, Math.abs(diffDays));
    } else if (diffDays <= 180) {
        displayClockStatus('imminent', expiryDate, diffDays);
    } else {
        displayClockStatus('safe', expiryDate, diffDays);
    }
}

function displayClockStatus(state, expiryDate, days) {
    DOM.limitationAlert.classList.remove('hidden');
    DOM.limitationAlert.className = 'alert-box';
    
    const expiryStr = expiryDate ? expiryDate.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' }) : '';
    
    if (state === 'not_started') {
        DOM.limitationAlert.classList.add('alert-info');
        DOM.limitationAlertTitle.innerHTML = '🕒 Clock Status: Pending Divorce Order';
        DOM.limitationAlertDesc.innerHTML = 'For married couples, the strict 2-year <span class="glossary-term" data-term="limitation period">limitation period</span> starts running only on the date the Divorce Order is granted. You can apply to divide property anytime before then.';
        DOM.limitationAlertAction.innerText = '';
    } else if (state === 'expired') {
        DOM.limitationAlert.classList.add('alert-danger');
        DOM.limitationAlertTitle.innerHTML = '⚠️ Clock Status: EXPIRED';
        DOM.limitationAlertDesc.innerHTML = `Your limitation deadline was <strong>${expiryStr}</strong> (expired approximately ${days} days ago).`;
        DOM.limitationAlertAction.innerText = 'CRITICAL: You may have lost your legal right to file a property split claim in BC. You should consult a lawyer immediately to check if you qualify for a court extension.';
    } else if (state === 'imminent') {
        DOM.limitationAlert.classList.add('alert-warning');
        DOM.limitationAlertTitle.innerHTML = '⚡ Clock Status: IMMINENT DEADLINE';
        DOM.limitationAlertDesc.innerHTML = `Your limitation deadline is <strong>${expiryStr}</strong>. You have only <strong>${days} days</strong> remaining to submit a court application.`;
        DOM.limitationAlertAction.innerText = 'URGENT: File your court documents immediately to preserve your right to division.';
    } else if (state === 'safe') {
        DOM.limitationAlert.classList.add('alert-success');
        DOM.limitationAlertTitle.innerHTML = '✅ Clock Status: ACTIVE & SAFE';
        DOM.limitationAlertDesc.innerHTML = `Your limitation deadline is <strong>${expiryStr}</strong>. You have <strong>${days} days</strong> remaining.`;
        DOM.limitationAlertAction.innerText = 'REASONABLE TIME: You have active runway, but start preparing your files early to avoid last-minute rushes.';
    }
    
    bindGlossaryTriggers(DOM.limitationAlert);
}


// ==========================================
// 6. DYNAMIC DETAIL FORMS (TRIAGE ROUTING)
// ==========================================

function renderDynamicDetailsForm() {
    const matter = AppState.data.legalMatter;
    let html = '';
    
    if (matter === 'family') {
        html = `
            <div class="step-header">
                <h2>Family Law Details</h2>
                <p class="step-desc">Specify the issues and case identifier names you want to address in your action.</p>
            </div>
            
            <div class="form-section">
                <h3>Select Family Issues</h3>
                <div class="form-group">
                    <label>What legal solutions are you seeking? (Select all that apply)</label>
                    <div class="checkbox-list">
                        <label class="checkbox-container">
                            <input type="checkbox" name="familyIssues" value="property_division" checked disabled>
                            <span class="checkbox-checkmark"></span>
                            Property & Debt Division (Automatically included)
                        </label>
                        <label class="checkbox-container">
                            <input type="checkbox" name="familyIssues" value="divorce">
                            <span class="checkbox-checkmark"></span>
                            Divorce Certificate
                        </label>
                        <label class="checkbox-container">
                            <input type="checkbox" name="familyIssues" value="child_support">
                            <span class="checkbox-checkmark"></span>
                            Child Support
                        </label>
                        <label class="checkbox-container">
                            <input type="checkbox" name="familyIssues" value="spousal_support">
                            <span class="checkbox-checkmark"></span>
                            Spousal Support
                        </label>
                    </div>
                    <span class="error-msg" id="err-detail_issues"></span>
                </div>
            </div>

            <div class="form-section">
                <h3>Court Case Identification</h3>
                <div class="form-group">
                    <label for="familyClaimantName">Claimant Full Name (Your Name)</label>
                    <input type="text" id="familyClaimantName" class="form-control" placeholder="Your full legal name">
                    <span class="error-msg" id="err-detail_claimantName"></span>
                </div>
                <div class="form-group">
                    <label for="familyRespondentName">Respondent Full Name (Ex-Spouse Name)</label>
                    <input type="text" id="familyRespondentName" class="form-control" placeholder="Respondent full legal name">
                    <span class="error-msg" id="err-detail_respondentName"></span>
                </div>
                <div class="form-group">
                    <label for="familyRegistry">Court Registry Location</label>
                    <input type="text" id="familyRegistry" class="form-control" placeholder="e.g. Vancouver Registry, New Westminster">
                    <span class="error-msg" id="err-detail_registryName"></span>
                </div>
            </div>
        `;
    } 
    else if (matter === 'landlord_tenant') {
        html = `
            <div class="step-header">
                <h2>Residential Tenancy Details</h2>
                <p class="step-desc">Provide details regarding your tenancy and the nature of the dispute.</p>
            </div>
            
            <div class="form-section">
                <h3>Tenancy Profile</h3>
                
                <div class="form-group">
                    <label>What is your role?</label>
                    <div class="radio-group-horizontal">
                        <label class="radio-inline">
                            <input type="radio" name="tenancyRole" value="tenant"> Tenant
                        </label>
                        <label class="radio-inline">
                            <input type="radio" name="tenancyRole" value="landlord"> Landlord
                        </label>
                    </div>
                    <span class="error-msg" id="err-detail_role"></span>
                </div>

                <div class="form-group">
                    <label for="tenancyRentAmount">Monthly Rent Amount ($)</label>
                    <input type="number" id="tenancyRentAmount" class="form-control" placeholder="e.g., 2000" min="0">
                    <span class="error-msg" id="err-detail_rentAmount"></span>
                </div>
            </div>

            <div class="form-section">
                <h3>Select Disputes</h3>
                <div class="form-group">
                    <label>What are the key issues? (Select all that apply)</label>
                    <div class="checkbox-list">
                        <label class="checkbox-container">
                            <input type="checkbox" name="tenancyIssues" value="eviction">
                            <span class="checkbox-checkmark"></span>
                            Eviction / Notice to End Tenancy
                        </label>
                        <label class="checkbox-container">
                            <input type="checkbox" name="tenancyIssues" value="security_deposit">
                            <span class="checkbox-checkmark"></span>
                            Security / Pet Deposit Return or Claim
                        </label>
                        <label class="checkbox-container">
                            <input type="checkbox" name="tenancyIssues" value="repairs">
                            <span class="checkbox-checkmark"></span>
                            Repairs & Maintenance Issues
                        </label>
                        <label class="checkbox-container">
                            <input type="checkbox" name="tenancyIssues" value="unpaid_rent">
                            <span class="checkbox-checkmark"></span>
                            Unpaid Rent or Damages Claim
                        </label>
                        <label class="checkbox-container">
                            <input type="checkbox" name="tenancyIssues" value="other">
                            <span class="checkbox-checkmark"></span>
                            Other Tenancy Issue
                        </label>
                    </div>
                    <span class="error-msg" id="err-detail_issues"></span>
                </div>
            </div>
        `;
    } 
    else if (matter === 'small_claims') {
        html = `
            <div class="step-header">
                <h2>Small Claims Details</h2>
                <p class="step-desc">Enter the primary names and dollar amounts for the civil dispute.</p>
            </div>
            
            <div class="form-section">
                <h3>Party Names & Claim Size</h3>
                
                <div class="form-group">
                    <label for="scClaimantName">Claimant Full Name (Person starting the lawsuit)</label>
                    <input type="text" id="scClaimantName" class="form-control" placeholder="Your name or organization">
                    <span class="error-msg" id="err-detail_claimantName"></span>
                </div>

                <div class="form-group">
                    <label for="scDefendantName">Defendant Full Name (Person being sued)</label>
                    <input type="text" id="scDefendantName" class="form-control" placeholder="Other party name or organization">
                    <span class="error-msg" id="err-detail_defendantName"></span>
                </div>

                <div class="form-group">
                    <label for="scClaimAmount">Disputed / Claimed Amount ($)</label>
                    <input type="number" id="scClaimAmount" class="form-control" placeholder="e.g., 5000" min="0">
                    <span class="error-msg" id="err-detail_claimAmount"></span>
                    <div class="helper-text">Verify this falls within Civil Resolution Tribunal (up to $5,000) or Provincial Small Claims (up to $35,000) limits in BC.</div>
                </div>
            </div>

            <div class="form-section">
                <h3>Dispute Narrative</h3>
                <div class="form-group">
                    <label for="scDisputeDetails">Explain the details of your claim (What happened, when, and how you computed the damages)</label>
                    <textarea id="scDisputeDetails" class="form-control" rows="5" placeholder="Be clear and concise. If you are claiming an unpaid invoice, state the date of the invoice and when payment was due."></textarea>
                    <span class="error-msg" id="err-detail_disputeDetails"></span>
                </div>
            </div>
        `;
    }
    
    DOM.detailsDynamicContent.innerHTML = html;
    
    // Pre-populate if values exist
    const details = AppState.data.matterDetails;
    if (details) {
        if (matter === 'family') {
            if (details.issues) {
                details.issues.forEach(val => {
                    const cb = DOM.detailsDynamicContent.querySelector(`input[name="familyIssues"][value="${val}"]`);
                    if (cb) cb.checked = true;
                });
            }
            const claimantInput = DOM.detailsDynamicContent.querySelector('#familyClaimantName');
            const respondentInput = DOM.detailsDynamicContent.querySelector('#familyRespondentName');
            const registryInput = DOM.detailsDynamicContent.querySelector('#familyRegistry');
            
            if (claimantInput && details.claimantName) claimantInput.value = details.claimantName;
            if (respondentInput && details.respondentName) respondentInput.value = details.respondentName;
            if (registryInput && details.registryName) registryInput.value = details.registryName;
        } else if (matter === 'landlord_tenant') {
            if (details.role) {
                const rb = DOM.detailsDynamicContent.querySelector(`input[name="tenancyRole"][value="${details.role}"]`);
                if (rb) rb.checked = true;
            }
            const rentInput = DOM.detailsDynamicContent.querySelector('#tenancyRentAmount');
            if (rentInput && details.rentAmount) rentInput.value = details.rentAmount;
            if (details.issues) {
                details.issues.forEach(val => {
                    const cb = DOM.detailsDynamicContent.querySelector(`input[name="tenancyIssues"][value="${val}"]`);
                    if (cb) cb.checked = true;
                });
            }
        } else if (matter === 'small_claims') {
            const scClaimantInput = DOM.detailsDynamicContent.querySelector('#scClaimantName');
            const scDefendantInput = DOM.detailsDynamicContent.querySelector('#scDefendantName');
            const scAmountInput = DOM.detailsDynamicContent.querySelector('#scClaimAmount');
            const scDisputeInput = DOM.detailsDynamicContent.querySelector('#scDisputeDetails');
            
            if (scClaimantInput && details.claimantName) scClaimantInput.value = details.claimantName;
            if (scDefendantInput && details.defendantName) scDefendantInput.value = details.defendantName;
            if (scAmountInput && details.claimAmount) scAmountInput.value = details.claimAmount;
            if (scDisputeInput && details.disputeDetails) scDisputeInput.value = details.disputeDetails;
        }
    }
    
    bindGlossaryTriggers(DOM.detailsDynamicContent);
    
    // Clear validation errors dynamically on input
    DOM.detailsDynamicContent.querySelectorAll('input[type="text"], input[type="number"], textarea').forEach(input => {
        input.addEventListener('input', (e) => {
            const id = e.target.id;
            let fieldName = id;
            if (id.startsWith('family')) fieldName = 'detail_' + id.slice(6).charAt(0).toLowerCase() + id.slice(7);
            else if (id.startsWith('sc')) fieldName = 'detail_' + id.slice(2).charAt(0).toLowerCase() + id.slice(3);
            else if (id.startsWith('tenancy')) fieldName = 'detail_' + id.slice(7).charAt(0).toLowerCase() + id.slice(8);
            clearError(fieldName);
        });
    });
}


// ==========================================
// 7. PROPERTY CALCULATIONS & LEDGER LOOP
// ==========================================

function handleAddAsset() {
    const name = DOM.assetName.value.trim();
    const type = DOM.assetType.value;
    const separationVal = parseFloat(DOM.assetValueSeparation.value);
    const currentVal = parseFloat(DOM.assetValueCurrent.value);
    const isExcluded = DOM.assetIsExcluded.checked;
    const baselineVal = parseFloat(DOM.assetValueBaseline.value) || 0;
    
    document.getElementById('err-assetName').innerText = '';
    document.getElementById('err-assetValueSeparation').innerText = '';
    document.getElementById('err-assetValueCurrent').innerText = '';
    document.getElementById('err-assetValueBaseline').innerText = '';
    
    let localValid = true;
    
    if (!name) {
        document.getElementById('err-assetName').innerText = 'Please enter an asset name.';
        localValid = false;
    }
    if (isNaN(separationVal) || separationVal < 0) {
        document.getElementById('err-assetValueSeparation').innerText = 'Please enter a valid separation value.';
        localValid = false;
    }
    if (isNaN(currentVal) || currentVal < 0) {
        document.getElementById('err-assetValueCurrent').innerText = 'Please enter a valid current value.';
        localValid = false;
    }
    if (isExcluded && (isNaN(baselineVal) || baselineVal < 0)) {
        document.getElementById('err-assetValueBaseline').innerText = 'Please enter a valid baseline value.';
        localValid = false;
    }
    
    if (!localValid) return;
    
    // Create new asset item mapping Pydantic AssetRecord schema
    const newItem = {
        id: 'asset_' + Date.now(),
        asset_type: type,
        asset_name: name,
        is_pre_relationship_or_gift: isExcluded,
        baseline_value: isExcluded ? baselineVal : 0.0,
        separation_value: separationVal,
        current_value: currentVal
    };
    
    triggerConsistencyCheck(newItem);
    AppState.data.assets.push(newItem);
    
    // Clear inputs
    DOM.assetName.value = '';
    DOM.assetValueSeparation.value = '';
    DOM.assetValueCurrent.value = '';
    DOM.assetIsExcluded.checked = false;
    DOM.assetValueBaseline.value = '';
    DOM.groupAssetBaseline.classList.add('hidden');
    
    renderPropertyLedger();
}

function handleAddDebt() {
    const creditorName = DOM.debtCreditorName.value.trim();
    const debtType = DOM.debtType.value;
    const accountHolder = DOM.debtAccountHolder.value;
    const separationBalance = parseFloat(DOM.debtValueSeparation.value);
    const currentBalance = parseFloat(DOM.debtValueCurrent.value);
    
    document.getElementById('err-debtCreditorName').innerText = '';
    document.getElementById('err-debtValueSeparation').innerText = '';
    document.getElementById('err-debtValueCurrent').innerText = '';
    
    let localValid = true;
    
    if (!creditorName) {
        document.getElementById('err-debtCreditorName').innerText = 'Please enter a creditor name.';
        localValid = false;
    }
    if (isNaN(separationBalance) || separationBalance < 0) {
        document.getElementById('err-debtValueSeparation').innerText = 'Please enter a valid separation balance.';
        localValid = false;
    }
    if (isNaN(currentBalance) || currentBalance < 0) {
        document.getElementById('err-debtValueCurrent').innerText = 'Please enter a valid current balance.';
        localValid = false;
    }
    
    if (!localValid) return;
    
    const newDebt = {
        id: 'debt_' + Date.now(),
        debt_type: debtType,
        creditor_name: creditorName,
        account_holder: accountHolder,
        separation_balance: separationBalance,
        current_balance: currentBalance
    };
    
    triggerConsistencyCheck(newDebt);
    AppState.data.debts.push(newDebt);
    
    // Reset Form
    DOM.debtCreditorName.value = '';
    DOM.debtAccountHolder.value = 'joint';
    DOM.debtValueSeparation.value = '';
    DOM.debtValueCurrent.value = '';
    
    renderPropertyLedger();
}

window.deleteDebt = function(id) {
    AppState.data.debts = AppState.data.debts.filter(d => d.id !== id);
    renderPropertyLedger();
};

window.deleteAsset = function(id) {
    AppState.data.assets = AppState.data.assets.filter(asset => asset.id !== id);
    renderPropertyLedger();
};

function formatDebtType(type) {
    const map = {
        credit_card: '💳 Credit Card Balance',
        line_of_credit: '🏦 Line of Credit / Personal Loan',
        mortgage: '🏠 Mortgage / Property Lien',
        car_loan: '🚗 Vehicle Financing or Lease',
        student_loan: '🎓 Student Loans',
        other: '📦 Other Outstanding Liability'
    };
    return map[type] || 'Debt';
}

function formatAccountHolder(val) {
    const map = {
        joint: 'Joint (Both Names)',
        applicant: 'Applicant (You)',
        respondent: 'Respondent (Ex-Spouse)'
    };
    return map[val] || val;
}

function renderPropertyLedger() {
    const assets = AppState.data.assets || [];
    const debts = AppState.data.debts || [];
    const tbodyAssets = DOM.assetListTbody;
    const tbodyDebts = DOM.debtListTbody;
    
    tbodyAssets.innerHTML = '';
    tbodyDebts.innerHTML = '';
    
    if (assets.length === 0) {
        tbodyAssets.innerHTML = `
            <tr class="empty-row-placeholder">
                <td colspan="5">No assets logged yet. Use the intake form to populate your balance sheet.</td>
            </tr>
        `;
    }
    
    let totalFamilyAssets = 0; // Represents Total Divisible Family Assets (family property + growth on exclusions)
    let totalExcluded = 0; // Represents Protected Excluded Value
    
    const formatCurrency = (val) => {
        const isNeg = val < 0;
        const abs = Math.abs(val);
        return (isNeg ? '-' : '') + '$' + abs.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };
    
    assets.forEach(asset => {
        let divisibleAmount = 0;
        const baseline = parseFloat(asset.baseline_value) || 0;
        const separation = parseFloat(asset.separation_value) || 0;
        const current = parseFloat(asset.current_value) || 0;
        
        if (asset.is_pre_relationship_or_gift) {
            const growth = separation - baseline;
            divisibleAmount = Math.max(0.0, growth);
            totalExcluded += baseline;
            totalFamilyAssets += divisibleAmount;
        } else {
            divisibleAmount = separation;
            totalFamilyAssets += divisibleAmount;
        }
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <strong>${escapeHtml(asset.asset_name)}</strong><br>
                <small class="text-muted">${formatAssetType(asset.asset_type)}</small>
            </td>
            <td>
                <span class="badge ${asset.is_pre_relationship_or_gift ? 'badge-yellow' : 'badge-blue'}">
                    ${asset.is_pre_relationship_or_gift ? 'Excluded Property' : 'Family Property'}
                </span>
            </td>
            <td class="text-right font-mono">${asset.is_pre_relationship_or_gift ? formatCurrency(baseline) : '—'}</td>
            <td class="text-right font-mono text-bold">${formatCurrency(divisibleAmount)}</td>
            <td class="text-center">
                <button type="button" class="btn-delete-row" onclick="deleteAsset('${asset.id}')" title="Remove item">🗑️</button>
            </td>
        `;
        tbodyAssets.appendChild(tr);
    });
    
    if (debts.length === 0) {
        tbodyDebts.innerHTML = `
            <tr class="empty-row-placeholder">
                <td colspan="5">No debts logged yet. Use the intake form to populate your liabilities.</td>
            </tr>
        `;
    }
    
    let totalFamilyDebts = 0;
    
    debts.forEach(debt => {
        const current = parseFloat(debt.current_balance) || 0;
        const separation = parseFloat(debt.separation_balance) || 0;
        totalFamilyDebts += separation;
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <strong>${escapeHtml(debt.creditor_name)}</strong><br>
                <small class="text-muted">${formatDebtType(debt.debt_type)}</small>
            </td>
            <td>
                <span class="badge badge-red">${formatAccountHolder(debt.account_holder)}</span>
            </td>
            <td class="text-right font-mono">${formatCurrency(debt.separation_balance)}</td>
            <td class="text-right font-mono text-bold">${formatCurrency(current)}</td>
            <td class="text-center">
                <button type="button" class="btn-delete-row" onclick="deleteDebt('${debt.id}')" title="Remove item">🗑️</button>
            </td>
        `;
        tbodyDebts.appendChild(tr);
    });
    
    const netFamilyProperty = totalFamilyAssets - totalFamilyDebts;
    const equalShare = netFamilyProperty / 2;
    
    const formatTotal = (val) => {
        const isNeg = val < 0;
        const abs = Math.abs(val);
        return (isNeg ? '-' : '') + '$' + abs.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };
    
    DOM.summaryTotalFamily.innerText = formatTotal(netFamilyProperty);
    DOM.summaryTotalExcluded.innerText = formatTotal(totalExcluded);
    DOM.summaryEqualShare.innerText = formatTotal(equalShare);
    
    bindGlossaryTriggers(tbodyAssets);
    bindGlossaryTriggers(tbodyDebts);
}

function formatAssetType(type) {
    const map = {
        real_estate: '🏠 Real Estate (Home, Land)',
        bank_account: '💰 Bank Account / Cash',
        vehicle: '🚗 Vehicle (Car, Truck, Boat)',
        investment: '📈 Investments / RRSPs / TFSA',
        business: '💼 Business Interests',
        other: '📦 Other Valuable Property'
    };
    return map[type] || 'Asset';
}


// ==========================================
// 8. REVIEW SCREEN GENERATOR
// ==========================================

function buildSummaryScreen() {
    const data = AppState.data;
    
    const schemaResult = validateIntakeData(data);
    if (schemaResult.isValid) {
        DOM.schemaValidationBanner.className = 'alert-box alert-success';
        DOM.schemaValidationBanner.innerHTML = `<h4>✅ Schema Status: Validated</h4>
            <p>All data strictly conforms to the <code>Justice Finder Intake Schema v1.0.0</code>.</p>`;
    } else {
        DOM.schemaValidationBanner.className = 'alert-box alert-danger';
        DOM.schemaValidationBanner.innerHTML = `<h4>❌ Schema Status: Invalid Fields Detected</h4>
            <p>Some inputs are missing or contain structural errors. Details:</p>
            <ul style="padding-left: 1.5rem; margin-top: 0.5rem;">
                ${Object.entries(schemaResult.errors).map(([key, msg]) => `<li><strong>${key}:</strong> ${msg}</li>`).join('')}
            </ul>`;
    }

    DOM.summaryDangerFlag.innerText = data.safetyDanger === 'yes' ? '🚨 Physical Danger Flags Raised' : '✅ Clear (No danger flagged)';
    DOM.summaryDangerFlag.className = data.safetyDanger === 'yes' ? 'text-bold text-danger' : 'text-bold text-success';
    
    let limitationText = '-';
    let expiryText = 'Not applicable';
    
    if (data.relationshipStatus === 'never_cohabited') {
        limitationText = 'N/A (Never lived together)';
    } else {
        const separationDateVal = data.separation_date;
        const status = data.relationshipStatus;
        const hasDivorceVal = data.hasDivorceOrder;
        const divorceDateVal = data.divorceOrderDate;
        
        let start = null;
        if (status === 'commonlaw' && separationDateVal) {
            start = new Date(separationDateVal);
        } else if (status === 'married' && hasDivorceVal === 'yes' && divorceDateVal) {
            start = new Date(divorceDateVal);
        }
        
        if (start) {
            const expiry = new Date(start);
            expiry.setFullYear(expiry.getFullYear() + 2);
            expiryText = expiry.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' });
            
            const today = new Date("2026-07-08T10:31:10-07:00");
            const diffTime = expiry - today;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            
            if (diffDays < 0) {
                limitationText = `🔴 EXPIRED (${Math.abs(diffDays)} days ago)`;
            } else if (diffDays <= 180) {
                limitationText = `🟠 IMMINENT WARNING (${diffDays} days remaining)`;
            } else {
                limitationText = `🟢 Active & Safe (${diffDays} days remaining)`;
            }
        } else if (status === 'married' && hasDivorceVal === 'no') {
            limitationText = '🔵 Clock pending (No divorce certificate issued yet)';
        }
    }
    
    DOM.summaryLimitationStatus.innerText = limitationText;
    DOM.summaryLimitationExpiry.innerText = expiryText;
    
    const matterMap = {
        family: 'Family Law',
        landlord_tenant: 'Landlord-Tenant',
        small_claims: 'Small Claims'
    };
    DOM.summaryMatterType.innerText = matterMap[data.legalMatter] || '-';
    
    if (data.legalMatter === 'family') {
        DOM.rowSummaryRelationship.classList.remove('hidden');
        const relMap = {
            married: 'Married',
            commonlaw: 'Common-Law',
            never_cohabited: 'Never Cohabited'
        };
        DOM.summaryRelationship.innerText = relMap[data.relationshipStatus] || '-';
    } else {
        DOM.rowSummaryRelationship.classList.add('hidden');
    }

    let detailsHtml = '';
    const details = data.matterDetails;
    
    if (data.legalMatter === 'family') {
        const issuesLabels = {
            property_division: 'Property & Debt Division',
            divorce: 'Divorce Certificate',
            child_support: 'Child Support',
            spousal_support: 'Spousal Support'
        };
        const activeIssues = (details.issues || []).map(i => issuesLabels[i] || i);
        
        detailsHtml = `
            <table class="summary-table">
                <tbody>
                    <tr>
                        <th>Requested Actions:</th>
                        <td>${activeIssues.length > 0 ? activeIssues.join(', ') : 'None selected'}</td>
                    </tr>
                    <tr>
                        <th>Limitation Warning Acknowledged:</th>
                        <td class="text-bold ${data.limitation_warning_acknowledged ? 'text-success' : 'text-danger'}">
                            ${data.limitation_warning_acknowledged ? 'Yes (Acknowledged)' : 'No'}
                        </td>
                    </tr>
                </tbody>
            </table>
        `;
    } 
    else if (data.legalMatter === 'landlord_tenant') {
        const disputesLabels = {
            eviction: 'Eviction / Notice Dispute',
            security_deposit: 'Security Deposit Claim',
            repairs: 'Repairs & Maintenance',
            unpaid_rent: 'Unpaid Rent or Damages',
            other: 'Other tenancy issue'
        };
        const activeDisputes = (details.issues || []).map(d => disputesLabels[d] || d);
        
        detailsHtml = `
            <table class="summary-table">
                <tbody>
                    <tr>
                        <th>Role in Dispute:</th>
                        <td class="text-bold" style="text-transform: capitalize">${details.role || '-'}</td>
                    </tr>
                    <tr>
                        <th>Monthly Rent Amount:</th>
                        <td>$${(details.rentAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    </tr>
                    <tr>
                        <th>Filing Disputes:</th>
                        <td>${activeDisputes.length > 0 ? activeDisputes.join(', ') : 'None selected'}</td>
                    </tr>
                </tbody>
            </table>
        `;
    } 
    else if (data.legalMatter === 'small_claims') {
        detailsHtml = `
            <table class="summary-table">
                <tbody>
                    <tr>
                        <th>Claimant (Plaintiff):</th>
                        <td>${escapeHtml(details.claimantName || '-')}</td>
                    </tr>
                    <tr>
                        <th>Defendant (Sued Party):</th>
                        <td>${escapeHtml(details.defendantName || '-')}</td>
                    </tr>
                    <tr>
                        <th>Disputed Amount:</th>
                        <td class="text-bold" style="color: var(--color-accent)">$${(details.claimAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    </tr>
                    <tr>
                        <th>Claim Narrative:</th>
                        <td><p style="white-space: pre-wrap; font-size: 0.85rem;">${escapeHtml(details.disputeDetails || '-')}</p></td>
                    </tr>
                </tbody>
            </table>
        `;
    }
    
    DOM.summaryMatterDetailsContent.innerHTML = detailsHtml;

    if (data.legalMatter === 'family') {
        DOM.summarySectionAssets.classList.remove('hidden');
        const stbody = DOM.summaryAssetListTbody;
        const sdbody = DOM.summaryDebtListTbody;
        stbody.innerHTML = '';
        sdbody.innerHTML = '';
        
        const formatCurrency = (val) => {
            const isNeg = val < 0;
            const abs = Math.abs(val);
            return (isNeg ? '-' : '') + '$' + abs.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        };
        
        // Render Assets
        if (data.assets.length === 0) {
            stbody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center text-muted" style="padding: 1.5rem;">No assets logged in property ledger.</td>
                </tr>
            `;
        } else {
            data.assets.forEach(asset => {
                const tr = document.createElement('tr');
                let divisibleAmount = 0;
                let split = '';
                
                if (asset.is_pre_relationship_or_gift) {
                    const growth = asset.separation_value - asset.baseline_value;
                    divisibleAmount = Math.max(0.0, growth);
                    split = '50% of Growth';
                } else {
                    divisibleAmount = asset.separation_value;
                    split = '50% of Value';
                }
                
                tr.innerHTML = `
                    <td><strong>${escapeHtml(asset.asset_name)}</strong></td>
                    <td><small>${formatAssetType(asset.asset_type)}</small></td>
                    <td>${asset.is_pre_relationship_or_gift ? 'Excluded' : 'Family Property'}</td>
                    <td>${formatCurrency(asset.current_value)}</td>
                    <td>${formatCurrency(asset.separation_value)}</td>
                    <td class="text-bold">${formatCurrency(divisibleAmount)}</td>
                    <td><small>${split}</small></td>
                `;
                stbody.appendChild(tr);
            });
        }
        
        // Render Debts
        if (data.debts.length === 0) {
            sdbody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center text-muted" style="padding: 1.5rem;">No family debts logged.</td>
                </tr>
            `;
        } else {
            data.debts.forEach(debt => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td><strong>${escapeHtml(debt.creditor_name)}</strong></td>
                    <td><small>${formatDebtType(debt.debt_type)}</small></td>
                    <td>${formatAccountHolder(debt.account_holder)}</td>
                    <td>${formatCurrency(debt.separation_balance)}</td>
                    <td>${formatCurrency(debt.current_balance)}</td>
                    <td><small>50% of Balance</small></td>
                `;
                sdbody.appendChild(tr);
            });
        }
    } else {
        DOM.summarySectionAssets.classList.add('hidden');
    }
    
    // Parse glossary terms dynamically across the review container
    bindGlossaryTriggers(DOM.stepReview);
}


// ==========================================
// 9. EXPORT & SYSTEM ACTIONS
// ==========================================

function handleDataExport() {
    const validationResult = validateIntakeData(AppState.data);
    
    if (!validationResult.isValid) {
        alert('Intake data contains validation schema violations. Please review the summary details banner before exporting.');
        return;
    }
    
    let payload = {};
    
    if (AppState.data.legalMatter === 'family') {
        payload = {
            separation_date: AppState.data.separation_date,
            limitation_warning_acknowledged: AppState.data.limitation_warning_acknowledged,
            assets: AppState.data.assets.map(a => ({
                asset_type: a.asset_type,
                asset_name: a.asset_name,
                is_pre_relationship_or_gift: a.is_pre_relationship_or_gift,
                baseline_value: a.baseline_value,
                separation_value: a.separation_value,
                current_value: a.current_value
            })),
            debts: AppState.data.debts.map(d => ({
                debt_type: d.debt_type,
                creditor_name: d.creditor_name,
                account_holder: d.account_holder,
                separation_balance: d.separation_balance,
                current_balance: d.current_balance
            })),
            remoteHearings: AppState.data.remoteHearings.map(h => ({
                case_number: h.case_number,
                registry: h.registry,
                hearing_date: h.hearing_date,
                hearing_time: h.hearing_time,
                platform: h.platform
            }))
        };
    } else {
        payload = {
            metadata: {
                application: 'Justice Finder Intake System',
                schemaVersion: '1.0.0',
                timestamp: new Date().toISOString(),
                status: 'validated'
            },
            payload: AppState.data
        };
    }
    
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `justice_finder_intake_${AppState.data.legalMatter}_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

async function handlePdfExport() {
    const validationResult = validateIntakeData(AppState.data);
    
    if (!validationResult.isValid) {
        alert('Intake data contains validation schema violations. Please review the summary details banner before exporting.');
        return;
    }
    
    const data = AppState.data;
    const caseMetaData = {
        claimant_name: data.matterDetails.claimantName || 'Jane Doe',
        respondent_name: data.matterDetails.respondentName || 'John Doe',
        registry_name: data.matterDetails.registryName || 'Vancouver Registry',
        separation_date: data.separation_date || 'Not Provided'
    };
    
    const exportPayload = {
        meta: caseMetaData,
        assets: data.assets.map(a => ({
            asset_type: a.asset_type,
            asset_name: a.asset_name,
            is_pre_relationship_or_gift: a.is_pre_relationship_or_gift,
            baseline_value: a.baseline_value,
            separation_value: a.separation_value,
            current_value: a.current_value
        })),
        debts: data.debts.map(d => ({
            debt_type: d.debt_type,
            creditor_name: d.creditor_name,
            account_holder: d.account_holder,
            separation_balance: d.separation_balance,
            current_balance: d.current_balance
        }))
    };
    
    try {
        DOM.btnExportPdf.disabled = true;
        const originalText = DOM.btnExportPdf.innerText;
        DOM.btnExportPdf.innerText = '⚙️ Generating PDF...';
        
        const response = await fetch('/api/export-court-statement', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(exportPayload),
        });
        
        if (response.ok) {
            const blob = await response.blob();
            const downloadUrl = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = downloadUrl;
            link.setAttribute('download', 'BC_FLA_Property_Division_Statement.pdf');
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(downloadUrl);
        } else {
            const errJson = await response.json().catch(() => ({}));
            console.error("PDF engine initialization failed:", errJson.error || response.statusText);
            alert("PDF generation failed: " + (errJson.error || "Server error. Check server console."));
        }
    } catch (err) {
        console.error("Network communication failure with backend print module:", err);
        alert("Network error. Could not connect to the PDF generation backend.");
    } finally {
        DOM.btnExportPdf.disabled = false;
        DOM.btnExportPdf.innerText = '📄 Export Court-Ready PDF Statement';
    }
}

function quickSafetyExit() {
    AppState.data = null;
    window.location.replace('https://www.weather.com');
}

const MOCK_EVIDENCE_VAULT = [
  { id: 'ev_001', fileName: 'bank_statement_jan2026.pdf', fileType: 'PDF', uploadDate: '2026-01-20', category: 'Financial' },
  { id: 'ev_002', fileName: 'text_threads_separation_day.png', fileType: 'Image', uploadDate: '2026-01-16', category: 'Communications' },
  { id: 'ev_003', fileName: 'tenancy_agreement_surrey.pdf', fileType: 'PDF', uploadDate: '2026-03-02', category: 'Property' },
  { id: 'ev_004', fileName: 'moving_truck_invoice.pdf', fileType: 'PDF', uploadDate: '2026-02-10', category: 'Property' }
];

let capturedItems = [];

const handleCapture = (type) => {
  const timestamp = new Date();
  // Formats to exact date and time, e.g., "2026-07-10 07:36:46"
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
    // Hardcodes the unmodifiable timestamp metadata right into the video's local note field
    newItem.note = `[Time-Stamped Video: ${formattedDate}]`;
  } else {
    newItem.filePath += '.wav';
    newItem.transcription = "Simulated high-accuracy text transcription output saved to local device folder.";
  }

  const updatedList = [...capturedItems, newItem];
  capturedItems = updatedList;
  onMediaSaved(newItem);
};

function onMediaSaved(newItem) {
    const fileType = newItem.type === 'Evidence Photo' ? 'Image' : newItem.type === 'Video Recording' ? 'Video' : 'Audio';
    const name = newItem.filePath.split('/').pop();
    
    const vaultItem = {
        id: newItem.id,
        fileName: name,
        fileType: fileType,
        uploadDate: newItem.timestamp.split(' ')[0],
        type: newItem.type,
        note: newItem.note || newItem.transcription || '',
        category: 'Device Capture',
        timestamp: newItem.timestamp,
        filePath: newItem.filePath
    };
    
    MOCK_EVIDENCE_VAULT.push(vaultItem);
    
    if (DOM.linkerFilePicker) {
        const option = document.createElement('option');
        option.value = vaultItem.id;
        option.text = `${vaultItem.fileName} (${vaultItem.fileType} - Captured)`;
        DOM.linkerFilePicker.appendChild(option);
        DOM.linkerFilePicker.value = vaultItem.id;
    }
    
    renderEvidenceVaultDashboard();
    
    const statusNote = document.getElementById('capture-status-note');
    if (statusNote) {
        statusNote.classList.remove('hidden');
        statusNote.innerText = `✓ Captured ${newItem.type} successfully. Saved at: ${newItem.filePath}`;
        setTimeout(() => {
            statusNote.classList.add('hidden');
        }, 5000);
    }
}

let tempExhibits = [];

function getNextExhibitLetter() {
    const usedLetters = new Set();
    if (AppState.data.timelineEvents) {
        AppState.data.timelineEvents.forEach(ev => {
            if (ev.associated_exhibits) {
                ev.associated_exhibits.forEach(ex => {
                    if (ex.exhibit_letter) {
                        usedLetters.add(ex.exhibit_letter.trim().toUpperCase());
                    }
                });
            }
        });
    }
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
}

function updateExhibitLetterSuggestion() {
    if (DOM.linkerExhibitLetter) {
        DOM.linkerExhibitLetter.placeholder = `e.g., ${getNextExhibitLetter()}`;
    }
}

function handleLinkExhibit() {
    const fileId = DOM.linkerFilePicker.value;
    const desc = DOM.linkerDescription.value.trim();
    let letter = DOM.linkerExhibitLetter.value.trim().toUpperCase();
    
    if (!fileId || !desc) {
        alert("Please select a file and provide a description.");
        return;
    }
    
    if (!letter) {
        letter = getNextExhibitLetter();
    }
    
    const fileObj = MOCK_EVIDENCE_VAULT.find(f => f.id === fileId);
    if (!fileObj) return;
    
    const exhibitPayload = {
        exhibit_letter: letter,
        evidence_vault_id: fileId,
        fileName: fileObj.fileName,
        description: desc,
        type: fileObj.type || '',
        note: fileObj.note || '',
        fileType: fileObj.fileType || '',
        dataUrl: fileObj.dataUrl || ''
    };
    
    tempExhibits.push(exhibitPayload);
    
    DOM.linkerFilePicker.value = '';
    DOM.linkerDescription.value = '';
    DOM.linkerExhibitLetter.value = '';
    updateExhibitLetterSuggestion();
    
    renderTempExhibitsList();
}

function renderTempExhibitsList() {
    if (tempExhibits.length === 0) {
        DOM.attachedExhibitsPreview.classList.add('hidden');
        DOM.attachedExhibitsList.innerHTML = '';
    } else {
        DOM.attachedExhibitsPreview.classList.remove('hidden');
        DOM.attachedExhibitsList.innerHTML = tempExhibits.map((ex, idx) => `
            <div style="display: flex; align-items: center; justify-content: space-between; background-color: white; border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 0.5rem 0.75rem; font-size: 0.8rem; background: white;">
                <div style="display: flex; align-items: center; gap: 0.5rem;">
                    ${ex.dataUrl && ex.fileType === 'Image' ? `<img src="${ex.dataUrl}" style="width: 28px; height: 28px; object-fit: cover; border-radius: var(--radius-sm); border: 1px solid var(--border-color);" />` : ''}
                    <span>
                        <strong style="color: var(--color-primary); font-family: monospace; font-weight: bold; margin-right: 0.25rem;">Exhibit ${ex.exhibit_letter}:</strong>
                        ${escapeHtml(ex.fileName)} — <span class="text-muted" style="font-style: italic;">"${escapeHtml(ex.description)}"</span>
                    </span>
                </div>
                <button type="button" class="btn-remove-temp-exhibit" data-index="${idx}" style="background: none; border: none; color: #ef4444; cursor: pointer; font-size: 0.95rem; padding: 0 0.25rem;">&times;</button>
            </div>
        `).join('');
        
        DOM.attachedExhibitsList.querySelectorAll('.btn-remove-temp-exhibit').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.target.getAttribute('data-index'));
                tempExhibits.splice(idx, 1);
                renderTempExhibitsList();
                updateExhibitLetterSuggestion();
            });
        });
    }
}

function handleFileUploaded(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(evt) {
        const dataUrl = evt.target.result;
        const uniqueId = `ev_upload_${Date.now()}`;
        
        let typeLabel = 'Document';
        if (file.type.startsWith('image/')) {
            typeLabel = 'Image';
        } else if (file.type === 'application/pdf') {
            typeLabel = 'PDF';
        } else if (file.type.startsWith('audio/')) {
            typeLabel = 'Audio';
        } else if (file.type.startsWith('video/')) {
            typeLabel = 'Video';
        }

        let categoryLabel = 'Property';
        if (file.type.startsWith('image/') || file.type.startsWith('video/') || file.type.startsWith('audio/')) {
            categoryLabel = 'Device Capture';
        } else if (file.name.toLowerCase().includes('bank') || file.name.toLowerCase().includes('tax') || file.name.toLowerCase().includes('statement') || file.name.toLowerCase().includes('invoice')) {
            categoryLabel = 'Financial';
        }

        const vaultItem = {
            id: uniqueId,
            fileName: file.name,
            fileType: typeLabel,
            uploadDate: new Date().toISOString().split('T')[0],
            dataUrl: dataUrl,
            category: categoryLabel,
            timestamp: new Date().toISOString().replace(/T/, ' ').replace(/\..+/, ''),
            filePath: `Local Device / ${file.name}`
        };

        MOCK_EVIDENCE_VAULT.push(vaultItem);

        if (DOM.linkerFilePicker) {
            const option = document.createElement('option');
            option.value = vaultItem.id;
            option.text = `${vaultItem.fileName} (${vaultItem.fileType} - Uploaded)`;
            DOM.linkerFilePicker.appendChild(option);
            DOM.linkerFilePicker.value = vaultItem.id;
        }

        renderEvidenceVaultDashboard();

        const statusNote = document.getElementById('capture-status-note');
        if (statusNote) {
            statusNote.classList.remove('hidden');
            statusNote.innerText = `✓ Uploaded ${file.name} successfully.`;
            setTimeout(() => {
                statusNote.classList.add('hidden');
            }, 5000);
        }

        e.target.value = '';
    };

    reader.readAsDataURL(file);
}

function handleSaveManualEvent() {
    const eventDate = DOM.manualEventDate.value;
    const title = DOM.manualEventTitle.value.trim();
    const source = DOM.manualEventSource.value.trim();
    const paraStr = DOM.manualEventPara.value;
    const desc = DOM.manualEventDesc.value.trim();
    
    if (!eventDate || !title || !source || !paraStr || !desc) {
        alert("Please fill out all event fields before saving.");
        return;
    }
    
    const para = parseInt(paraStr);
    if (isNaN(para) || para <= 0) {
        alert("Paragraph number must be a valid positive integer.");
        return;
    }
    
    const newEvent = {
        event_date: eventDate,
        title: title,
        description: desc,
        source_affidavit: source,
        source_paragraph: para,
        associated_exhibits: [...tempExhibits]
    };
    
    if (!AppState.data.timelineEvents) {
        AppState.data.timelineEvents = [];
    }
    
    triggerConsistencyCheck(newEvent);
    AppState.data.timelineEvents.push(newEvent);
    
    AppState.data.timelineEvents.sort((a, b) => new Date(a.event_date) - new Date(b.event_date));
    
    DOM.manualEventDate.value = '';
    DOM.manualEventTitle.value = '';
    DOM.manualEventSource.value = '';
    DOM.manualEventPara.value = '';
    DOM.manualEventDesc.value = '';
    tempExhibits = [];
    
    renderTempExhibitsList();
    updateExhibitLetterSuggestion();
    
    renderTimeline();
}

async function triggerConsistencyCheck(newNode) {
    const intakeState = {
        separation_date: AppState.data.separation_date || null,
        limitation_warning_acknowledged: AppState.data.limitation_warning_acknowledged || false,
        assets: (AppState.data.assets || []).map(a => ({
            asset_type: a.asset_type,
            asset_name: a.asset_name,
            is_pre_relationship_or_gift: a.is_pre_relationship_or_gift,
            baseline_value: a.baseline_value,
            separation_value: a.separation_value,
            current_value: a.current_value
        })),
        debts: (AppState.data.debts || []).map(d => ({
            debt_type: d.debt_type,
            creditor_name: d.creditor_name,
            account_holder: d.account_holder,
            separation_balance: d.separation_balance,
            current_balance: d.current_balance
        })),
        timelineEvents: (AppState.data.timelineEvents || []).map(ev => ({
            event_date: ev.event_date,
            title: ev.title,
            description: ev.description,
            source_affidavit: ev.source_affidavit,
            source_paragraph: ev.source_paragraph,
            associated_exhibits: ev.associated_exhibits || []
        }))
    };
    
    try {
        const response = await fetch('/api/evaluate-consistency', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                intake_state: intakeState,
                new_node: newNode
            })
        });
        
        if (response.ok) {
            const result = await response.json();
            const inconsistencies = result.inconsistencies || result.inconsistencies_found || [];
            if (inconsistencies.length > 0) {
                if (!AppState.data.inconsistencies) {
                    AppState.data.inconsistencies = [];
                }
                inconsistencies.forEach(flag => {
                    const isDup = AppState.data.inconsistencies.some(existing => 
                        existing.target_date === flag.target_date && 
                        existing.issue_description === flag.issue_description &&
                        existing.claimant_statement === flag.claimant_statement &&
                        existing.respondent_statement === flag.respondent_statement
                    );
                    if (!isDup) {
                        AppState.data.inconsistencies.push(flag);
                    }
                });
                renderTimeline();
            }
        } else {
            console.error("Consistency evaluation failed on server.");
        }
    } catch (err) {
        console.error("Error during consistency check connection:", err);
    }
}

async function checkAiEngineStatus() {
    try {
        const response = await fetch('/api/ai-status');
        if (response.ok) {
            const data = await response.json();
            if (data.live_ai) {
                DOM.aiEngineStatus.innerText = '✨ Live Gemini LLM Active';
                DOM.aiEngineStatus.className = 'badge badge-blue';
            } else {
                DOM.aiEngineStatus.innerText = '⚠️ Fallback NLP Engine (Add GEMINI_API_KEY to .env for live AI)';
                DOM.aiEngineStatus.className = 'badge badge-yellow';
            }
        }
    } catch (err) {
        console.error("AI Status check failed:", err);
    }
}

async function handleAnalyzeAffidavits() {
    const claimantText = DOM.timelineClaimantText.value.trim();
    const respondentText = DOM.timelineRespondentText.value.trim();
    
    if (!claimantText && !respondentText) {
        alert('Please enter at least one affidavit text block to analyze.');
        return;
    }
    
    try {
        DOM.btnAnalyzeAffidavits.disabled = true;
        DOM.btnAnalyzeAffidavits.innerText = '⚙️ Analyzing Statements...';
        
        const response = await fetch('/api/analyze-statements', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                claimant_text: claimantText,
                respondent_text: respondentText
            })
        });
        
        if (response.ok) {
            const result = await response.json();
            AppState.data.timelineEvents = result.events || [];
            AppState.data.inconsistencies = result.inconsistencies || [];
            
            renderTimeline();
        } else {
            console.error("Affidavit analysis failed.");
            alert("Analysis failed. See backend logs.");
        }
    } catch (err) {
        console.error("Network communication failure during analysis:", err);
        alert("Network error connecting to analysis backend.");
    } finally {
        DOM.btnAnalyzeAffidavits.disabled = false;
        DOM.btnAnalyzeAffidavits.innerText = '✨ Analyze & Cross-Reference Affidavits';
    }
}

function renderTimeline() {
    const events = AppState.data.timelineEvents || [];
    const conflicts = AppState.data.inconsistencies || [];
    
    // 1. Render inconsistencies
    if (conflicts.length === 0) {
        DOM.timelineInconsistencyPanel.classList.add('hidden');
        DOM.timelineInconsistencyList.innerHTML = '';
    } else {
        DOM.timelineInconsistencyPanel.classList.remove('hidden');
        DOM.timelineInconsistencyList.innerHTML = conflicts.map(conflict => `
            <div style="padding: 1rem; background-color: white; border: 1px solid rgba(239, 68, 68, 0.15); border-radius: var(--radius-md); font-size: 0.85rem; margin-bottom: 0.5rem;">
                <span style="font-weight: bold; color: #b91c1c; display: block; margin-bottom: 0.5rem;">
                    Conflict Group: ${escapeHtml(conflict.issue_description)}
                </span>
                <div class="logger-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-top: 0.5rem;">
                    <div style="padding: 0.75rem; background-color: #fffaf0; border: 1px solid #fee2e2; border-radius: var(--radius-sm);">
                        <strong style="display: block; color: var(--text-dark); margin-bottom: 0.25rem;">Your Statement:</strong>
                        <span class="text-muted">"${escapeHtml(conflict.claimant_statement)}"</span>
                    </div>
                    <div style="padding: 0.75rem; background-color: #fffaf0; border: 1px solid #fee2e2; border-radius: var(--radius-sm);">
                        <strong style="display: block; color: var(--text-dark); margin-bottom: 0.25rem;">Their Statement:</strong>
                        <span class="text-muted">"${escapeHtml(conflict.respondent_statement)}"</span>
                    </div>
                </div>
            </div>
        `).join('');
    }
    
    // 2. Render timeline points
    if (events.length === 0) {
        DOM.timelineMasterSection.classList.add('hidden');
        DOM.timelineEventList.innerHTML = '';
    } else {
        DOM.timelineMasterSection.classList.remove('hidden');
        DOM.timelineEventList.innerHTML = events.map(event => {
            const exhibitsHtml = (event.associated_exhibits && event.associated_exhibits.length > 0) 
                ? `<div style="margin-top: 0.5rem; display: flex; flex-direction: column; gap: 0.25rem;">
                     ${event.associated_exhibits.map(ex => `
                        <div style="display: inline-flex; align-items: center; background-color: rgba(99, 102, 241, 0.05); border: 1px solid rgba(99, 102, 241, 0.1); border-radius: var(--radius-sm); padding: 0.25rem 0.5rem; font-size: 0.75rem; color: var(--color-primary); margin-bottom: 0.25rem;">
                            <span style="font-weight: bold; margin-right: 0.25rem;">📎 Exhibit ${escapeHtml(ex.exhibit_letter)}:</span>
                            ${escapeHtml(ex.fileName)} — <span style="font-style: italic; opacity: 0.85; margin-left: 0.25rem;">"${escapeHtml(ex.description)}"</span>
                        </div>
                     `).join('')}
                   </div>`
                : '';
                
            return `
                <div class="timeline-item" style="position: relative; padding-bottom: 0.5rem;">
                    <div class="timeline-bullet" style="position: absolute; left: -31px; top: 4px; width: 10px; height: 10px; border-radius: 50%; border: 2px solid white; background-color: var(--color-primary);"></div>
                    <div style="font-size: 0.85rem;">
                        <span class="font-mono" style="font-weight: bold; color: var(--color-primary); background-color: rgba(99, 102, 241, 0.1); padding: 0.2rem 0.5rem; border-radius: var(--radius-sm);">
                            ${escapeHtml(event.event_date)}
                        </span>
                        <span class="text-muted" style="margin-left: 0.5rem;">
                            via ${escapeHtml(event.source_affidavit)} (Para ${event.source_paragraph})
                        </span>
                        <h5 style="font-weight: bold; font-size: 0.95rem; margin-top: 0.5rem; color: var(--text-dark);">${escapeHtml(event.title)}</h5>
                        <p class="text-muted" style="margin-top: 0.25rem; line-height: 1.4;">${escapeHtml(event.description)}</p>
                        ${exhibitsHtml}
                    </div>
                </div>
            `;
        }).join('');
    }
    
    // Parse glossary links dynamically on the newly rendered components
    bindGlossaryTriggers(DOM.stepTimeline);
}

async function handleExportTimelineWord() {
    const events = AppState.data.timelineEvents || [];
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
            const a = document.createElement('a');
            a.href = url;
            a.download = 'Affidavit_Timeline_Statement.docx';
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        }
    } catch (err) {
        console.error("Word export failed:", err);
    }
}

async function handleExportTimelinePdf() {
    const events = AppState.data.timelineEvents || [];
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
            const a = document.createElement('a');
            a.href = url;
            a.download = 'Affidavit_Timeline_Statement.pdf';
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        }
    } catch (err) {
        console.error("PDF export failed:", err);
    }
}


// ==========================================
// 10. INLINE GLOSSARY HIGH-FIDELITY TOOLTIP
// ==========================================

const Glossary = {
    'limitation period': "The strict legal deadline you have to file a claim in court. For common-law property division in BC, this is exactly 2 years from your separation date. For married couples, it is 2 years from the date of your final divorce order. Missing this deadline usually means losing your right to claim.",
    'family property': "Everything you or your spouse bought or accumulated during the relationship, regardless of whose name is on the title, bill, or account. This includes houses, vehicles, bank accounts, and pensions. By default, the law presumes this gets split 50/50.",
    'excluded property': "Assets that belong to only one person and are not split 50/50. This includes things you owned before the relationship started, inheritances, or personal gifts from someone outside the relationship. However, any increase in the value of these assets during the relationship *is* split 50/50.",
    'separation date': "The exact day at least one person decides the relationship is over and acts on it (like moving out or explicitly stating it). This date is incredibly important because it freezes the value of assets and starts the 2-year clock to file a legal claim.",
    'injunction': "A temporary court order that forces someone to stop doing something specific—like a 'property injunction' that bans a spouse from selling a house or draining a bank account before the court splits it.",
    'proof of service': "A formal document (usually an affidavit) that proves to the judge that the other party actually received copies of the court papers. Court cannot move forward until this is properly filed.",
    'family debt': "Any debt taken on by either spouse during the relationship, from credit cards and lines of credit to car loans and mortgages. Even if only one person's name is on the card, both are generally responsible for half of it upon separation."
};

let activeTermElement = null;
let tooltipTimeout = null;

const GLOSSARY_KEYWORDS = [
    "family property",
    "excluded property",
    "limitation period",
    "separation date",
    "injunction",
    "proof of service",
    "family debt"
];

function parseTextWithGlossary(text) {
    if (!text) return "";
    const pattern = new RegExp(`\\b(${GLOSSARY_KEYWORDS.join('|')})\\b`, 'gi');
    return text.replace(pattern, (match) => {
        const termKey = match.toLowerCase();
        return `<span class="glossary-term" data-term="${termKey}">${match}</span>`;
    });
}

function parseElementTextNodes(element) {
    const walk = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, null, false);
    const textNodes = [];
    let node;
    while (node = walk.nextNode()) {
        const parentTag = node.parentElement.tagName.toLowerCase();
        if (parentTag !== 'script' && 
            parentTag !== 'style' && 
            parentTag !== 'textarea' && 
            parentTag !== 'option' && 
            !node.parentElement.classList.contains('glossary-term')) {
            textNodes.push(node);
        }
    }
    
    textNodes.forEach(textNode => {
        const text = textNode.nodeValue;
        const parsedHtml = parseTextWithGlossary(escapeHtml(text));
        if (parsedHtml !== escapeHtml(text)) {
            const temp = document.createElement('div');
            temp.innerHTML = parsedHtml;
            const fragment = document.createDocumentFragment();
            while (temp.firstChild) {
                fragment.appendChild(temp.firstChild);
            }
            textNode.parentNode.replaceChild(fragment, textNode);
        }
    });
}

function bindGlossaryTriggers(parent) {
    // Dynamic text parsing runs first
    parseElementTextNodes(parent);
    
    const terms = parent.querySelectorAll('.glossary-term');
    terms.forEach(el => {
        el.removeEventListener('click', handleGlossaryTermClick);
        el.removeEventListener('mouseenter', handleGlossaryTermMouseEnter);
        el.removeEventListener('mouseleave', handleGlossaryTermMouseLeave);
        
        el.addEventListener('click', handleGlossaryTermClick);
        el.addEventListener('mouseenter', handleGlossaryTermMouseEnter);
        el.addEventListener('mouseleave', handleGlossaryTermMouseLeave);
    });
}

function handleGlossaryTermClick(e) {
    e.stopPropagation();
    e.preventDefault();
    
    const term = e.currentTarget.getAttribute('data-term') || e.currentTarget.innerText.trim().toLowerCase();
    const definition = Glossary[term] || Glossary[term.replace('s', '')];
    
    if (!definition) return;
    
    if (activeTermElement === e.currentTarget && DOM.glossaryPopover.classList.contains('active')) {
        hideGlossaryTooltip();
    } else {
        if (tooltipTimeout) clearTimeout(tooltipTimeout);
        activeTermElement = e.currentTarget;
        showGlossaryTooltip(term, definition, e.currentTarget);
    }
}

function handleGlossaryTermMouseEnter(e) {
    if (tooltipTimeout) clearTimeout(tooltipTimeout);
    
    const term = e.currentTarget.getAttribute('data-term') || e.currentTarget.innerText.trim().toLowerCase();
    const definition = Glossary[term] || Glossary[term.replace('s', '')];
    
    if (!definition) return;
    
    activeTermElement = e.currentTarget;
    showGlossaryTooltip(term, definition, e.currentTarget);
}

function handleGlossaryTermMouseLeave(e) {
    tooltipTimeout = setTimeout(() => {
        hideGlossaryTooltip();
    }, 200);
}

function showGlossaryTooltip(term, definition, targetEl) {
    DOM.popoverTerm.innerHTML = `💼 ${term.charAt(0).toUpperCase() + term.slice(1)}`;
    DOM.popoverDefinition.innerText = definition;
    
    DOM.glossaryPopover.classList.add('active');
    
    const rect = targetEl.getBoundingClientRect();
    const popoverRect = DOM.glossaryPopover.getBoundingClientRect();
    
    // Position popover bubble above the target word
    const top = rect.top + window.scrollY - popoverRect.height - 12;
    let left = rect.left + window.scrollX - (popoverRect.width / 2) + (rect.width / 2);
    
    // Boundary checks
    if (left < 10) left = 10;
    if (left + popoverRect.width > window.innerWidth - 10) {
        left = window.innerWidth - popoverRect.width - 10;
    }
    
    DOM.glossaryPopover.style.top = `${top}px`;
    DOM.glossaryPopover.style.left = `${left}px`;
    
    DOM.glossaryPopover.setAttribute('aria-hidden', 'false');
}

function hideGlossaryTooltip() {
    DOM.glossaryPopover.classList.remove('active');
    DOM.glossaryPopover.setAttribute('aria-hidden', 'true');
    activeTermElement = null;
}

function handleOutsidePopoverClick(e) {
    if (!DOM.glossaryPopover.classList.contains('active')) return;
    
    if (!DOM.glossaryPopover.contains(e.target) && e.target !== activeTermElement) {
        hideGlossaryTooltip();
    }
}


// ==========================================
// 11. GENERAL UTILITIES
// ==========================================

function escapeHtml(str) {
    if (!str) return '';
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// ==========================================
// 12. REMOTE COURT HEARING PLANNER & SIMULATOR
// ==========================================

let courtroomStream = null;
let simulatedDialogTimeout = null;
let dialogIndex = 0;

function setupRemoteHearingEvents() {
    const btnSaveHearing = document.getElementById('btn-save-hearing');
    const btnStartSim = document.getElementById('btn-start-sim');
    const btnToggleMic = document.getElementById('btn-toggle-mic');
    const btnToggleVideo = document.getElementById('btn-toggle-video');
    const btnSpeakCourt = document.getElementById('btn-speak-court');
    const btnHangup = document.getElementById('btn-hangup');

    if (btnSaveHearing) {
        btnSaveHearing.addEventListener('click', handleSaveHearing);
    }
    if (btnStartSim) {
        btnStartSim.addEventListener('click', startCourtroomSimulator);
    }
    if (btnToggleMic) {
        btnToggleMic.addEventListener('click', toggleSimulatorMic);
    }
    if (btnToggleVideo) {
        btnToggleVideo.addEventListener('click', toggleSimulatorVideo);
    }
    if (btnSpeakCourt) {
        btnSpeakCourt.addEventListener('click', speakToCourtroom);
    }
    if (btnHangup) {
        btnHangup.addEventListener('click', stopCourtroomSimulator);
    }

    renderHearingsList();
}

function handleSaveHearing() {
    const caseNumInput = document.getElementById('hearing-case-number');
    const registryInput = document.getElementById('hearing-registry');
    const dateInput = document.getElementById('hearing-date');
    const timeInput = document.getElementById('hearing-time');
    const platformSelect = document.getElementById('hearing-platform');

    if (!caseNumInput || !registryInput || !dateInput || !timeInput || !platformSelect) return;

    const caseNumber = caseNumInput.value.trim();
    const registry = registryInput.value.trim();
    const hearingDate = dateInput.value;
    const hearingTime = timeInput.value;
    const platform = platformSelect.value;

    if (!caseNumber || !registry || !hearingDate || !hearingTime) {
        alert("Please fill out all required fields to schedule your hearing.");
        return;
    }

    const newHearing = {
        case_number: caseNumber,
        registry: registry,
        hearing_date: hearingDate,
        hearing_time: hearingTime,
        platform: platform
    };

    AppState.data.remoteHearings.push(newHearing);
    renderHearingsList();

    // Clear inputs
    caseNumInput.value = '';
    registryInput.value = '';
    dateInput.value = '';
    timeInput.value = '';
}

function renderHearingsList() {
    const listContainer = document.getElementById('scheduled-hearings-list');
    if (!listContainer) return;

    if (AppState.data.remoteHearings.length === 0) {
        listContainer.innerHTML = `
            <div class="text-muted" style="font-size: 0.85rem; padding: 1rem; text-align: center; border: 1px dashed var(--border-color); border-radius: var(--radius-md);">
                No remote hearings scheduled.
            </div>
        `;
        return;
    }

    listContainer.innerHTML = '';
    AppState.data.remoteHearings.forEach((hearing, idx) => {
        const div = document.createElement('div');
        div.className = 'hearing-card';
        div.innerHTML = `
            <div class="hearing-details-meta">
                <strong style="color: var(--color-text-dark);">${escapeHtml(hearing.case_number)} — ${escapeHtml(hearing.registry)}</strong>
                <span style="font-size: 0.8rem; color: #64748b;">📅 ${hearing.hearing_date} at 🕒 ${hearing.hearing_time}</span>
                <div style="margin-top: 0.25rem;">
                    <span class="hearing-platform-badge platform-${hearing.platform}">${hearing.platform}</span>
                </div>
            </div>
            <button type="button" class="btn-delete-row" onclick="deleteHearing(${idx})" title="Remove schedule" style="margin-left: 1rem;">🗑️</button>
        `;
        listContainer.appendChild(div);
    });
}

window.deleteHearing = function(idx) {
    AppState.data.remoteHearings.splice(idx, 1);
    renderHearingsList();
};

async function startCourtroomSimulator() {
    const videoEl = document.getElementById('webcam-preview');
    const placeholderEl = document.getElementById('webcam-placeholder');
    const statusBadge = document.getElementById('sim-status-badge');
    const btnToggleMic = document.getElementById('btn-toggle-mic');
    const btnToggleVideo = document.getElementById('btn-toggle-video');
    const btnSpeakCourt = document.getElementById('btn-speak-court');
    const btnHangup = document.getElementById('btn-hangup');

    const judgeStatus = document.getElementById('judge-status');
    const opposingStatus = document.getElementById('opposing-status');

    statusBadge.innerText = 'Connecting...';
    statusBadge.style.backgroundColor = '#fbbf24';

    // Set simulator active caption Dialogue Feed
    const dialogFeed = document.getElementById('dialogue-feed');
    if (dialogFeed) {
        dialogFeed.innerHTML = `
            <div class="dialog-msg" style="color: #64748b;">
                Connecting to virtual courtroom servers...
            </div>
        `;
    }

    // Try camera access
    try {
        courtroomStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (videoEl) {
            videoEl.srcObject = courtroomStream;
            videoEl.style.display = 'block';
        }
        if (placeholderEl) {
            placeholderEl.style.display = 'none';
        }
    } catch (err) {
        console.warn("Camera/microphone access failed or was rejected. Graceful mock loop active.", err);
        if (videoEl) videoEl.style.display = 'none';
        if (placeholderEl) {
            placeholderEl.innerHTML = `
                <span style="font-size: 2.5rem; color: #fbbf24;">⚠️</span>
                <span style="color: #fbbf24; font-weight: bold;">Camera Access Denied</span>
                <span style="font-size: 0.75rem; color: #9ca3af; margin-top: 0.25rem;">Graceful Simulator Fallback Loop Active</span>
            `;
            placeholderEl.style.display = 'flex';
        }
    }

    statusBadge.innerText = 'Connected';
    statusBadge.style.backgroundColor = '#22c55e';

    if (btnToggleMic) btnToggleMic.removeAttribute('disabled');
    if (btnToggleVideo) btnToggleVideo.removeAttribute('disabled');
    if (btnSpeakCourt) btnSpeakCourt.removeAttribute('disabled');
    if (btnHangup) btnHangup.removeAttribute('disabled');

    if (judgeStatus) judgeStatus.innerText = '🟢 Connected (Audio/Video)';
    if (opposingStatus) opposingStatus.innerText = '🟢 Connected (Audio/Video)';

    // Trigger mock judge introductory speech dialog
    dialogIndex = 0;
    simulatedDialogTimeout = setTimeout(triggerJudgeIntroduction, 1500);
}

function triggerJudgeIntroduction() {
    const dialogFeed = document.getElementById('dialogue-feed');
    if (!dialogFeed) return;

    dialogFeed.innerHTML += `
        <div class="dialog-msg judge">
            <span class="dialog-speaker">Justice Sterling</span>: Good morning. We are here to hear submissions in Case File ${escapeHtml(AppState.data.matterDetails.caseNumber || 'E260195')}. I see both parties are present. Applicant, when you are ready, please unmute and address the Court.
        </div>
    `;
    dialogFeed.scrollTop = dialogFeed.scrollHeight;
}

function stopCourtroomSimulator() {
    const videoEl = document.getElementById('webcam-preview');
    const placeholderEl = document.getElementById('webcam-placeholder');
    const statusBadge = document.getElementById('sim-status-badge');
    
    const btnToggleMic = document.getElementById('btn-toggle-mic');
    const btnToggleVideo = document.getElementById('btn-toggle-video');
    const btnSpeakCourt = document.getElementById('btn-speak-court');
    const btnHangup = document.getElementById('btn-hangup');

    const judgeStatus = document.getElementById('judge-status');
    const opposingStatus = document.getElementById('opposing-status');

    if (courtroomStream) {
        courtroomStream.getTracks().forEach(track => track.stop());
        courtroomStream = null;
    }

    if (videoEl) {
        videoEl.srcObject = null;
        videoEl.style.display = 'none';
    }

    if (placeholderEl) {
        placeholderEl.innerHTML = `
            <span style="font-size: 2.5rem; color: #64748b;">📷</span>
            <span>Camera Stream Inactive</span>
            <button type="button" id="btn-start-sim" class="btn btn-secondary btn-xs" style="margin-top: 0.5rem;">🎥 Launch Virtual Courtroom</button>
        `;
        placeholderEl.style.display = 'flex';
        // Re-bind the click listener because placeholder HTML got rewritten
        const btnStartSim = document.getElementById('btn-start-sim');
        if (btnStartSim) {
            btnStartSim.addEventListener('click', startCourtroomSimulator);
        }
    }

    statusBadge.innerText = 'Offline';
    statusBadge.style.backgroundColor = '#ef4444';

    if (btnToggleMic) {
        btnToggleMic.setAttribute('disabled', 'true');
        btnToggleMic.classList.toggle('muted', false);
    }
    if (btnToggleVideo) {
        btnToggleVideo.setAttribute('disabled', 'true');
        btnToggleVideo.classList.toggle('muted', false);
    }
    if (btnSpeakCourt) btnSpeakCourt.setAttribute('disabled', 'true');
    if (btnHangup) btnHangup.setAttribute('disabled', 'true');

    if (judgeStatus) judgeStatus.innerText = 'Awaiting feed...';
    if (opposingStatus) opposingStatus.innerText = 'Awaiting feed...';

    if (simulatedDialogTimeout) {
        clearTimeout(simulatedDialogTimeout);
        simulatedDialogTimeout = null;
    }

    const dialogFeed = document.getElementById('dialogue-feed');
    if (dialogFeed) {
        dialogFeed.innerHTML = `
            <div class="dialog-msg" style="color: #64748b;">
                Simulator session ended.
            </div>
        `;
    }
}

function toggleSimulatorMic() {
    const btn = document.getElementById('btn-toggle-mic');
    if (!btn) return;

    const isMuted = btn.classList.toggle('muted');
    if (courtroomStream) {
        courtroomStream.getAudioTracks().forEach(track => {
            track.enabled = !isMuted;
        });
    }

    const dialogFeed = document.getElementById('dialogue-feed');
    if (dialogFeed) {
        dialogFeed.innerHTML += `
            <div class="dialog-msg" style="color: #64748b;">
                * Microphone ${isMuted ? 'Muted' : 'Unmuted'} *
            </div>
        `;
        dialogFeed.scrollTop = dialogFeed.scrollHeight;
    }
}

function toggleSimulatorVideo() {
    const btn = document.getElementById('btn-toggle-video');
    if (!btn) return;

    const isVideoOff = btn.classList.toggle('muted');
    const videoEl = document.getElementById('webcam-preview');

    if (courtroomStream) {
        courtroomStream.getVideoTracks().forEach(track => {
            track.enabled = !isVideoOff;
        });
    }

    if (videoEl) {
        videoEl.style.opacity = isVideoOff ? '0' : '1';
    }

    const dialogFeed = document.getElementById('dialogue-feed');
    if (dialogFeed) {
        dialogFeed.innerHTML += `
            <div class="dialog-msg" style="color: #64748b;">
                * Camera ${isVideoOff ? 'Disabled' : 'Enabled'} *
            </div>
        `;
        dialogFeed.scrollTop = dialogFeed.scrollHeight;
    }
}

function speakToCourtroom() {
    const dialogFeed = document.getElementById('dialogue-feed');
    if (!dialogFeed) return;

    const statements = [
        "My Lord, I submit that the Separation Date of October 15, 2025 should stand.",
        "As outlined in my affidavit timeline, the claimant moved out and terminated joint financial shares.",
        "Under BC Family Law Act rules, the division assets freeze should be applied correctly.",
        "Thank you, My Lord. Those are all my submissions for this hearing."
    ];

    const phrase = statements[dialogIndex % statements.length];
    dialogIndex++;

    dialogFeed.innerHTML += `
        <div class="dialog-msg">
            <span class="dialog-speaker">Applicant (You)</span>: ${phrase}
        </div>
    `;
    dialogFeed.scrollTop = dialogFeed.scrollHeight;

    // Trigger mock judge feedback response after delay
    if (simulatedDialogTimeout) clearTimeout(simulatedDialogTimeout);
    simulatedDialogTimeout = setTimeout(triggerJudgeResponse, 1800);
}

function triggerJudgeResponse() {
    const dialogFeed = document.getElementById('dialogue-feed');
    if (!dialogFeed) return;

    const judgePhrases = [
        "I have noted your submission regarding the Separation Date.",
        "Opposing counsel, do you wish to respond to the Applicant's statement?",
        "Thank you. The Court will review the affidavit exhibit ledger and evidence logs.",
        "Indeed. The separation timeline is crucial for asset property divisions."
    ];

    const judgePhrase = judgePhrases[Math.floor(Math.random() * judgePhrases.length)];

    dialogFeed.innerHTML += `
        <div class="dialog-msg judge">
            <span class="dialog-speaker">Justice Sterling</span>: ${judgePhrase}
        </div>
    `;
    dialogFeed.scrollTop = dialogFeed.scrollHeight;
}

function renderEvidenceVaultDashboard() {
    if (!DOM.evidenceVaultDashboardSection) return;
    
    DOM.evidenceVaultDashboardSection.classList.remove('hidden');

    const categories = [
        { value: 'all', label: '📂 All Files' },
        { value: 'Financial', label: '💰 Financial' },
        { value: 'Property', label: '🏠 Property & Assets' },
        { value: 'Communications', label: '💬 Messages & Texts' },
        { value: 'Device Capture', label: '📱 Media Recordings' }
    ];

    DOM.vaultCategoryTabs.innerHTML = categories.map(cat => `
        <button type="button" class="vault-tab-btn ${AppState.vaultFilter === cat.value ? 'active' : ''}" data-category="${cat.value}">
            ${cat.label}
        </button>
    `).join('');

    DOM.vaultCategoryTabs.querySelectorAll('.vault-tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            AppState.vaultFilter = e.target.getAttribute('data-category');
            renderEvidenceVaultDashboard();
        });
    });

    const filteredItems = AppState.vaultFilter === 'all'
        ? MOCK_EVIDENCE_VAULT
        : MOCK_EVIDENCE_VAULT.filter(item => item.category === AppState.vaultFilter);

    if (filteredItems.length === 0) {
        DOM.vaultCardsGrid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 2.5rem; border: 2px dashed var(--border-color); border-radius: var(--radius-md); color: var(--text-muted); font-size: 0.8rem;">
                No files found in this category. Use the capture hub or upload tools to populate your vault.
            </div>
        `;
    } else {
        DOM.vaultCardsGrid.innerHTML = filteredItems.map(item => {
            const formattedDate = item.timestamp || `${item.uploadDate} 00:00:00`;
            const displayPath = item.filePath || `Documents/JusticeFinder/Vault/${item.fileName}`;
            const displayTitle = item.fileName || `Media Asset #${item.id.split('_')[1]}`;
            
            return `
                <div class="vault-card" id="vault-card-${item.id}">
                    <div style="display: flex; flex-direction: column; gap: 0.5rem;">
                        <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 0.5rem;">
                            <div style="display: flex; flex-direction: column; gap: 0.25rem;">
                                <span class="vault-badge">${escapeHtml(item.fileType)}</span>
                                <h4 style="font-weight: bold; font-size: 0.85rem; color: var(--text-dark); margin: 0.25rem 0 0 0; word-break: break-all;">
                                    ${escapeHtml(displayTitle)}
                                </h4>
                            </div>
                            
                            <select class="vault-select-cat" data-id="${item.id}">
                                <option value="Device Capture" ${item.category === 'Device Capture' ? 'selected' : ''}>Media Recording</option>
                                <option value="Financial" ${item.category === 'Financial' ? 'selected' : ''}>Financial</option>
                                <option value="Property" ${item.category === 'Property' ? 'selected' : ''}>Property</option>
                                <option value="Communications" ${item.category === 'Communications' ? 'selected' : ''}>Communications</option>
                            </select>
                        </div>
                        
                        <p style="font-size: 0.7rem; color: var(--text-muted); margin: 0; font-family: monospace; word-break: break-all;">
                            📍 Path: <span style="color: var(--text-dark);">${escapeHtml(displayPath)}</span>
                        </p>

                        ${item.note ? `
                            <p style="font-size: 0.75rem; color: #16a34a; font-weight: bold; background-color: #f0fdf4; border: 1px solid #dcfce7; padding: 0.4rem; border-radius: var(--radius-sm); margin: 0.25rem 0 0 0;">
                                🛡️ ${escapeHtml(item.note)}
                            </p>
                        ` : ''}

                        ${item.transcription ? `
                            <p style="font-size: 0.75rem; font-style: italic; background-color: white; border: 1px solid var(--border-color); padding: 0.4rem; border-radius: var(--radius-sm); margin: 0.25rem 0 0 0; line-clamp: 3; -webkit-line-clamp: 3; display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden;">
                                "${escapeHtml(item.transcription)}"
                            </p>
                        ` : ''}
                    </div>

                    <div style="border-top: 1px solid var(--border-color); padding-top: 0.5rem; display: flex; align-items: center; justify-content: space-between; font-size: 0.7rem; color: var(--text-muted);">
                        <span>Logged: ${escapeHtml(formattedDate)}</span>
                        <span style="color: var(--color-primary); font-weight: 600;">Ready to link →</span>
                    </div>
                </div>
            `;
        }).join('');

        DOM.vaultCardsGrid.querySelectorAll('.vault-select-cat').forEach(select => {
            select.addEventListener('change', (e) => {
                const itemId = e.target.getAttribute('data-id');
                const newCat = e.target.value;
                handleVaultCategoryChange(itemId, newCat);
            });
        });
    }
}

function handleVaultCategoryChange(itemId, newCategory) {
    const item = MOCK_EVIDENCE_VAULT.find(f => f.id === itemId);
    if (item) {
        item.category = newCategory;
        
        if (DOM.linkerFilePicker) {
            const options = DOM.linkerFilePicker.options;
            for (let i = 0; i < options.length; i++) {
                if (options[i].value === itemId) {
                    options[i].text = `${item.fileName} (${item.fileType} - ${newCategory})`;
                    break;
                }
            }
        }
        renderEvidenceVaultDashboard();
    }
}

function populateInitialEvidencePicker() {
    if (!DOM.linkerFilePicker) return;
    
    DOM.linkerFilePicker.innerHTML = '<option value="">-- Choose File --</option>';
    
    MOCK_EVIDENCE_VAULT.forEach(item => {
        const option = document.createElement('option');
        option.value = item.id;
        option.text = `${item.fileName} (${item.fileType} - ${item.category})`;
        DOM.linkerFilePicker.appendChild(option);
    });
}

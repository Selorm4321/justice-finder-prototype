import React, { useState } from 'react';
import { AssetIntakeForm } from './AssetIntakeForm';
import { AssetSummaryDashboard } from './AssetSummaryDashboard';
import { DebtIntakeForm } from './DebtIntakeForm';
import { MediaCaptureSuite } from './MediaCaptureSuite';
import { AffidavitTimelineTracker } from './AffidavitTimelineTracker';

export default function App() {
  // 1. Unified State Management for the App Core
  const [assets, setAssets] = useState([
    {
      asset_type: 'real_estate',
      asset_name: 'Matrimonial Home Surrey',
      is_pre_relationship_or_gift: false,
      baseline_value: 0,
      separation_value: 650000,
      current_value: 650000
    }
  ]);
  const [debts, setDebts] = useState([
    {
      debt_type: 'credit_card',
      creditor_name: 'TD Visa Card',
      account_holder: 'applicant',
      separation_balance: 4850,
      current_balance: 4850
    }
  ]);
  const [events, setEvents] = useState([
    {
      event_date: '2026-01-15',
      title: 'Official Date of Separation',
      description: 'The relationship fractured and the parties moved into independent separate bedrooms.',
      source_affidavit: 'Claimant Affidavit #1',
      source_paragraph: 1,
      associated_exhibits: []
    }
  ]);
  const [inconsistencies, setInconsistencies] = useState([
    {
      target_date: '2026-01-15',
      issue_description: 'Disagreement on official Separation Date',
      claimant_statement: 'Separation occurred on January 15, 2026.',
      respondent_statement: 'Separation did not occur until January 28, 2026.',
      severity: 'High'
    }
  ]);

  // 2. Consistency checking logic
  const triggerConsistencyCheck = async (newNode) => {
    const intakeState = {
      separation_date: '2026-01-15',
      limitation_warning_acknowledged: true,
      assets: assets.map(a => ({
        asset_type: a.asset_type,
        asset_name: a.asset_name,
        is_pre_relationship_or_gift: a.is_pre_relationship_or_gift,
        baseline_value: a.baseline_value,
        separation_value: a.separation_value,
        current_value: a.current_value
      })),
      debts: debts.map(d => ({
        debt_type: d.debt_type,
        creditor_name: d.creditor_name,
        account_holder: d.account_holder,
        separation_balance: d.separation_balance,
        current_balance: d.current_balance
      })),
      timelineEvents: events.map(ev => ({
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
        const newFlags = result.inconsistencies || result.inconsistencies_found || [];
        if (newFlags.length > 0) {
          setInconsistencies((prev) => {
            const updated = [...prev];
            newFlags.forEach((flag) => {
              const exists = updated.some(
                (item) =>
                  item.target_date === flag.target_date &&
                  item.issue_description === flag.issue_description &&
                  item.claimant_statement === flag.claimant_statement &&
                  item.respondent_statement === flag.respondent_statement
              );
              if (!exists) {
                updated.push(flag);
              }
            });
            return updated;
          });
        }
      }
    } catch (err) {
      console.error('Error checking consistency:', err);
    }
  };

  // 3. State Actions and Callbacks
  const handleAddAsset = (newAsset) => {
    setAssets([...assets, newAsset]);
    triggerConsistencyCheck(newAsset);
  };
  const handleRemoveAsset = (index) => setAssets(assets.filter((_, i) => i !== index));
  
  const handleAddDebt = (newDebt) => {
    setDebts([...debts, newDebt]);
    triggerConsistencyCheck(newDebt);
  };
  const handleRemoveDebt = (index) => setDebts(debts.filter((_, i) => i !== index));

  const handleMediaSaved = (mediaItem) => {
    // Dynamically generate a timeline milestone whenever a user takes a timestamped media capture
    const newTimelineEvent = {
      event_date: mediaItem.timestamp.split(' ')[0],
      title: `Media Logged: ${mediaItem.type}`,
      description: `Unmodifiable evidence capture registered in local app folder at location: ${mediaItem.filePath}. ${mediaItem.note || ''}`,
      source_affidavit: 'Device System Storage',
      source_paragraph: events.length + 1,
      associated_exhibits: []
    };
    setEvents((prevEvents) => {
      const updated = [...prevEvents, newTimelineEvent].sort((a, b) => new Date(a.event_date) - new Date(b.event_date));
      return updated;
    });
  };

  return (
    <div className="min-h-screen bg-slate-100/50 py-12 px-4 sm:px-6 lg:px-8 font-sans antialiased text-slate-800">
      
      {/* App Header Bar */}
      <header className="max-w-4xl mx-auto mb-12 text-center">
        <span className="bg-indigo-50 text-indigo-700 font-bold text-xs uppercase tracking-widest px-3 py-1 rounded-full">
          Live Sandbox Preview
        </span>
        <h1 className="text-4xl font-extrabold text-slate-900 mt-3 tracking-tight">Justice Finder</h1>
        <p className="text-sm text-slate-500 mt-2 max-w-xl mx-auto">
          Self-represented legal triaging and asset ledger balancing built under British Columbia family law protocols.
        </p>
      </header>

      <main className="max-w-4xl mx-auto space-y-12">
        
        {/* Section 1: Financial Property Division Data Entry */}
        <section className="space-y-6">
          <h2 className="text-xl font-bold text-slate-900 border-b pb-2 border-slate-200">
            1. Financial Property & Debt Triage
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <AssetIntakeForm onSaveAsset={handleAddAsset} />
            <DebtIntakeForm onSaveDebt={handleAddDebt} />
          </div>
          <AssetSummaryDashboard 
            assets={assets} 
            debts={debts} 
            onRemoveAsset={handleRemoveAsset} 
            onRemoveDebt={handleRemoveDebt} 
          />
        </section>

        {/* Section 2: Real-time Device Recording & Evidence Tracking */}
        <section className="space-y-6">
          <h2 className="text-xl font-bold text-slate-900 border-b pb-2 border-slate-200">
            2. Native Evidence Capture Hub
          </h2>
          <MediaCaptureSuite onMediaSaved={handleMediaSaved} />
        </section>

        {/* Section 3: Affidavit Timelines & Automated Contradiction Engine */}
        <section className="space-y-6">
          <h2 className="text-xl font-bold text-slate-900 border-b pb-2 border-slate-200">
            3. Sworn Statement Cross-Referencing & Timeline
          </h2>
          <AffidavitTimelineTracker 
            events={events} 
            inconsistencies={inconsistencies} 
            setEvents={setEvents}
            setInconsistencies={setInconsistencies}
            triggerConsistencyCheck={triggerConsistencyCheck}
          />
        </section>

      </main>
      
      <footer className="max-w-4xl mx-auto mt-16 text-center text-xs text-slate-400">
        Justice Finder Workspace Sandbox Engine • Native Browser Execution Safe
      </footer>
    </div>
  );
}

import React from 'react';

export function AssetSummaryDashboard({ assets, debts, onRemoveAsset, onRemoveDebt }) {
  
  // Format asset and debt categories for readable labels
  const formatAssetType = (type) => {
    const map = {
      real_estate: '🏠 Real Estate (Home, Land)',
      bank_account: '💰 Bank Account / Cash',
      vehicle: '🚗 Vehicle (Car, Truck, Boat)',
      investment: '📈 Investments / RRSPs / TFSA',
      business: '💼 Business Interests',
      other: '📦 Other Valuable Property'
    };
    return map[type] || 'Asset';
  };

  const formatDebtType = (type) => {
    const map = {
      credit_card: '💳 Credit Card Balance',
      line_of_credit: '🏦 Line of Credit / Personal Loan',
      mortgage: '🏠 Mortgage / Property Lien',
      car_loan: '🚗 Vehicle Financing or Lease',
      student_loan: '🎓 Student Loans',
      other: '📦 Other Outstanding Liability'
    };
    return map[type] || 'Debt';
  };

  const formatAccountHolder = (holder) => {
    const map = {
      joint: 'Joint (Both Names)',
      applicant: 'Applicant (You)',
      respondent: 'Respondent (Ex-Spouse)'
    };
    return map[holder] || holder;
  };

  const formatCurrency = (val) => {
    const isNeg = val < 0;
    const abs = Math.abs(val);
    return (isNeg ? '-' : '') + '$' + abs.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // 1. Math calculations
  let totalFamilyAssets = 0;
  let totalExcludedValue = 0;

  assets.forEach((asset) => {
    const baseline = parseFloat(asset.baseline_value) || 0;
    const separation = parseFloat(asset.separation_value) || 0;

    if (asset.is_pre_relationship_or_gift) {
      const growth = separation - baseline;
      const divisibleGrowth = Math.max(0.0, growth);
      totalExcludedValue += baseline;
      totalFamilyAssets += divisibleGrowth;
    } else {
      totalFamilyAssets += separation;
    }
  });

  let totalFamilyDebts = 0;
  debts.forEach((debt) => {
    const separation = parseFloat(debt.separation_balance) || 0;
    totalFamilyDebts += separation;
  });

  const netFamilyProperty = totalFamilyAssets - totalFamilyDebts;
  const equalShare = netFamilyProperty / 2;

  return (
    <div className="space-y-8">
      
      {/* Assets Ledger Section */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <h3 className="text-lg font-bold text-white mb-4">Asset Division Ledger</h3>
        <div className="overflow-x-auto border border-slate-800 rounded-xl">
          <table className="w-full border-collapse text-left text-sm text-slate-300">
            <thead>
              <tr className="bg-slate-950/70 border-b border-slate-800 text-slate-400 font-semibold">
                <th className="p-4">Asset Details</th>
                <th className="p-4">Classification</th>
                <th className="p-4 text-right">Excluded Base</th>
                <th className="p-4 text-right">Divisible Growth/Value</th>
                <th className="p-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {assets.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-8 text-center text-slate-500 italic">
                    No assets logged yet. Use the intake form to populate your balance sheet.
                  </td>
                </tr>
              ) : (
                assets.map((asset, index) => {
                  const baseline = parseFloat(asset.baseline_value) || 0;
                  const separation = parseFloat(asset.separation_value) || 0;
                  let divisibleGrowth = 0;

                  if (asset.is_pre_relationship_or_gift) {
                    divisibleGrowth = Math.max(0.0, separation - baseline);
                  } else {
                    divisibleGrowth = separation;
                  }

                  return (
                    <tr key={index} className="hover:bg-slate-800/20 transition-all">
                      <td className="p-4">
                        <span className="font-semibold text-slate-100">{asset.asset_name}</span>
                        <div className="text-xs text-slate-500 mt-0.5">{formatAssetType(asset.asset_type)}</div>
                      </td>
                      <td className="p-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            asset.is_pre_relationship_or_gift
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                              : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                          }`}
                        >
                          {asset.is_pre_relationship_or_gift ? 'Excluded Property' : 'Family Property'}
                        </span>
                      </td>
                      <td className="p-4 text-right font-mono">
                        {asset.is_pre_relationship_or_gift ? formatCurrency(baseline) : '—'}
                      </td>
                      <td className="p-4 text-right font-mono font-bold text-slate-100">
                        {formatCurrency(divisibleGrowth)}
                      </td>
                      <td className="p-4 text-center">
                        <button
                          type="button"
                          onClick={() => onRemoveAsset(index)}
                          className="text-slate-500 hover:text-red-400 p-1.5 rounded transition-all hover:bg-red-500/10 active:scale-[0.9]"
                          title="Remove item"
                        >
                          🗑️
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Debts Ledger Section */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <h3 className="text-lg font-bold text-white mb-4">Debt Division Ledger</h3>
        <div className="overflow-x-auto border border-slate-800 rounded-xl">
          <table className="w-full border-collapse text-left text-sm text-slate-300">
            <thead>
              <tr className="bg-slate-950/70 border-b border-slate-800 text-slate-400 font-semibold">
                <th className="p-4">Debt Details</th>
                <th className="p-4">Name on Account</th>
                <th className="p-4 text-right">Balance at Separation</th>
                <th className="p-4 text-right">Current Balance</th>
                <th className="p-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {debts.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-8 text-center text-slate-500 italic">
                    No debts logged yet. Use the intake form to populate your liabilities.
                  </td>
                </tr>
              ) : (
                debts.map((debt, index) => (
                  <tr key={index} className="hover:bg-slate-800/20 transition-all">
                    <td className="p-4">
                      <span className="font-semibold text-slate-100">{debt.creditor_name}</span>
                      <div className="text-xs text-slate-500 mt-0.5">{formatDebtType(debt.debt_type)}</div>
                    </td>
                    <td className="p-4">
                      <span className="inline-block px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-rose-500/10 text-rose-400 border border-rose-500/20">
                        {formatAccountHolder(debt.account_holder)}
                      </span>
                    </td>
                    <td className="p-4 text-right font-mono">
                      {formatCurrency(parseFloat(debt.separation_balance) || 0)}
                    </td>
                    <td className="p-4 text-right font-mono font-bold text-slate-100">
                      {formatCurrency(parseFloat(debt.current_balance) || 0)}
                    </td>
                    <td className="p-4 text-center">
                      <button
                        type="button"
                        onClick={() => onRemoveDebt(index)}
                        className="text-slate-500 hover:text-red-400 p-1.5 rounded transition-all hover:bg-red-500/10 active:scale-[0.9]"
                        title="Remove item"
                      >
                        🗑️
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Calculations Summary Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-4">
          Property Division Summary
        </h3>
        
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Card 1: Protected Excluded Value */}
          <div className="bg-slate-950/40 border border-slate-800 rounded-xl p-4 flex flex-col gap-1">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Protected Excluded Value
            </span>
            <span className="text-xl font-bold font-mono text-amber-400">
              {formatCurrency(totalExcludedValue)}
            </span>
            <span className="text-[10px] text-slate-500 mt-1">
              ✓ Retained 100% by original owner
            </span>
          </div>

          {/* Card 2: Net Divisible Family Property */}
          <div className="bg-slate-950/40 border border-slate-800 rounded-xl p-4 flex flex-col gap-1">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Net Divisible Family Property
            </span>
            <span className="text-xl font-bold font-mono text-slate-100">
              {formatCurrency(netFamilyProperty)}
            </span>
            <span className="text-[10px] text-slate-500 mt-1">
              Total divisible assets minus family debt
            </span>
          </div>

          {/* Card 3: Presumed 50/50 Net Split */}
          <div className="bg-indigo-600 border border-indigo-500 text-white rounded-xl p-4 flex flex-col gap-1 shadow-lg shadow-indigo-600/10">
            <span className="text-[10px] font-bold text-indigo-200 uppercase tracking-wider">
              Presumed 50/50 Share Allocation
            </span>
            <span className="text-xl font-bold font-mono text-white">
              {formatCurrency(equalShare)}
            </span>
            <span className="text-[10px] text-indigo-200 mt-1">
              Each party's net share under BC Family Law Act
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

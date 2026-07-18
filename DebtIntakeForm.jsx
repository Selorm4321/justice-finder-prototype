import React, { useState } from 'react';

export function DebtIntakeForm({ onSaveDebt }) {
  const [debtType, setDebtType] = useState('credit_card');
  const [accountHolder, setAccountHolder] = useState('joint');
  const [creditorName, setCreditorName] = useState('');
  const [separationBalance, setSeparationBalance] = useState('');
  const [currentBalance, setCurrentBalance] = useState('');

  // Validation errors state
  const [errors, setErrors] = useState({});

  const handleSubmit = (e) => {
    e.preventDefault();
    
    // Reset errors
    const newErrors = {};

    if (!creditorName.trim()) {
      newErrors.creditorName = 'Please enter a creditor name.';
    }

    const sepBal = parseFloat(separationBalance);
    if (isNaN(sepBal) || sepBal < 0) {
      newErrors.separationBalance = 'Please enter a valid separation balance.';
    }

    const currBal = parseFloat(currentBalance);
    if (isNaN(currBal) || currBal < 0) {
      newErrors.currentBalance = 'Please enter a valid current balance.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    // Clear errors and submit
    setErrors({});
    onSaveDebt({
      debt_type: debtType,
      creditor_name: creditorName.trim(),
      account_holder: accountHolder,
      separation_balance: sepBal,
      current_balance: currBal
    });

    // Reset Form
    setDebtType('credit_card');
    setAccountHolder('joint');
    setCreditorName('');
    setSeparationBalance('');
    setCurrentBalance('');
  };

  return (
    <div className="bg-slate-900 text-slate-100 border border-slate-800 rounded-2xl p-6 shadow-xl transition-all duration-300 hover:border-slate-700/80">
      <div className="border-b border-slate-800 pb-3 mb-5">
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          💳 Add Family Debt
        </h3>
        <p className="text-xs text-slate-400">
          Input any liabilities or loans. Under BC rules, family debt is generally shared equally.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          {/* Debt Type */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="debtTypeSelect" className="text-sm font-medium text-slate-300">
              Debt Type
            </label>
            <select
              id="debtTypeSelect"
              className="w-full bg-slate-950/60 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
              value={debtType}
              onChange={(e) => setDebtType(e.target.value)}
            >
              <option value="credit_card">💳 Credit Card Balance</option>
              <option value="line_of_credit">🏦 Line of Credit / Loan</option>
              <option value="mortgage">🏠 Mortgage / Property Lien</option>
              <option value="car_loan">🚗 Vehicle Financing / Lease</option>
              <option value="student_loan">🎓 Student Loans</option>
              <option value="other">📦 Other Liability</option>
            </select>
          </div>

          {/* Account Holder */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="debtAccountHolderSelect" className="text-sm font-medium text-slate-300">
              Name on Account
            </label>
            <select
              id="debtAccountHolderSelect"
              className="w-full bg-slate-950/60 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
            >
              <option value="joint">Joint (Both Names)</option>
              <option value="applicant">Applicant (You)</option>
              <option value="respondent">Respondent (Ex-Spouse)</option>
            </select>
          </div>
        </div>

        {/* Creditor Name */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="debtCreditorNameInput" className="text-sm font-medium text-slate-300">
            Creditor / Institution Name
          </label>
          <input
            id="debtCreditorNameInput"
            type="text"
            className={`w-full bg-slate-950/60 border ${
              errors.creditorName ? 'border-red-500' : 'border-slate-800'
            } rounded-xl px-4 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500`}
            placeholder="e.g., TD Visa, Scotiabank Line of Credit"
            value={creditorName}
            onChange={(e) => setCreditorName(e.target.value)}
          />
          {errors.creditorName && (
            <span className="text-xs text-red-400 font-medium">{errors.creditorName}</span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Balance at Separation */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="debtValueSeparationInput" className="text-sm font-medium text-slate-300">
              Balance at Separation ($)
            </label>
            <input
              id="debtValueSeparationInput"
              type="number"
              min="0"
              step="any"
              className={`w-full bg-slate-950/60 border ${
                errors.separationBalance ? 'border-red-500' : 'border-slate-800'
              } rounded-xl px-4 py-2.5 text-sm text-slate-200 placeholder-0.00 focus:outline-none focus:border-indigo-500`}
              placeholder="0.00"
              value={separationBalance}
              onChange={(e) => setSeparationBalance(e.target.value)}
            />
            {errors.separationBalance && (
              <span className="text-xs text-red-400 font-medium">{errors.separationBalance}</span>
            )}
          </div>

          {/* Current Outstanding Balance */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="debtValueCurrentInput" className="text-sm font-medium text-slate-300">
              Current Balance ($)
            </label>
            <input
              id="debtValueCurrentInput"
              type="number"
              min="0"
              step="any"
              className={`w-full bg-slate-950/60 border ${
                errors.currentBalance ? 'border-red-500' : 'border-slate-800'
              } rounded-xl px-4 py-2.5 text-sm text-slate-200 placeholder-0.00 focus:outline-none focus:border-indigo-500`}
              placeholder="0.00"
              value={currentBalance}
              onChange={(e) => setCurrentBalance(e.target.value)}
            />
            {errors.currentBalance && (
              <span className="text-xs text-red-400 font-medium">{errors.currentBalance}</span>
            )}
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end pt-3 border-t border-slate-800">
          <button
            type="submit"
            className="w-full sm:w-auto bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm px-6 py-2.5 rounded-xl transition-all shadow-md active:scale-[0.98]"
          >
            Add Liability to Debt Log
          </button>
        </div>
      </form>
    </div>
  );
}

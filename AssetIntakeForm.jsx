import React, { useState } from 'react';

export function AssetIntakeForm({ onSaveAsset }) {
  const [assetName, setAssetName] = useState('');
  const [assetType, setAssetType] = useState('real_estate');
  const [separationValue, setSeparationValue] = useState('');
  const [currentValue, setCurrentValue] = useState('');
  const [isExcluded, setIsExcluded] = useState(false);
  const [baselineValue, setBaselineValue] = useState('');

  // Validation errors state
  const [errors, setErrors] = useState({});

  const handleSubmit = (e) => {
    e.preventDefault();
    
    // Reset errors
    const newErrors = {};

    if (!assetName.trim()) {
      newErrors.assetName = 'Please enter an asset name.';
    }

    const sepVal = parseFloat(separationValue);
    if (isNaN(sepVal) || sepVal < 0) {
      newErrors.separationValue = 'Please enter a valid separation value.';
    }

    const currVal = parseFloat(currentValue);
    if (isNaN(currVal) || currVal < 0) {
      newErrors.currentValue = 'Please enter a valid current value.';
    }

    let baseVal = 0;
    if (isExcluded) {
      baseVal = parseFloat(baselineValue);
      if (isNaN(baseVal) || baseVal < 0) {
        newErrors.baselineValue = 'Please enter a valid baseline value.';
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    // Clear errors and submit
    setErrors({});
    onSaveAsset({
      asset_type: assetType,
      asset_name: assetName.trim(),
      is_pre_relationship_or_gift: isExcluded,
      baseline_value: isExcluded ? baseVal : 0,
      separation_value: sepVal,
      current_value: currVal
    });

    // Reset Form
    setAssetName('');
    setAssetType('real_estate');
    setSeparationValue('');
    setCurrentValue('');
    setIsExcluded(false);
    setBaselineValue('');
  };

  return (
    <div className="bg-slate-900 text-slate-100 border border-slate-800 rounded-2xl p-6 shadow-xl transition-all duration-300 hover:border-slate-700/80">
      <div className="border-b border-slate-800 pb-3 mb-5">
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          🏠 Add Asset
        </h3>
        <p className="text-xs text-slate-400">
          Fill out details below to add an asset to the property ledger.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Asset Name */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="assetNameInput" className="text-sm font-medium text-slate-300">
            Asset Name
          </label>
          <input
            id="assetNameInput"
            type="text"
            className={`w-full bg-slate-950/60 border ${
              errors.assetName ? 'border-red-500' : 'border-slate-800'
            } rounded-xl px-4 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500`}
            placeholder="e.g., Family Home, SUV, Savings Account"
            value={assetName}
            onChange={(e) => setAssetName(e.target.value)}
          />
          {errors.assetName && (
            <span className="text-xs text-red-400 font-medium">{errors.assetName}</span>
          )}
        </div>

        {/* Asset Category */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="assetTypeSelect" className="text-sm font-medium text-slate-300">
            Asset Category
          </label>
          <select
            id="assetTypeSelect"
            className="w-full bg-slate-950/60 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
            value={assetType}
            onChange={(e) => setAssetType(e.target.value)}
          >
            <option value="real_estate">🏠 Real Estate (Home, Land)</option>
            <option value="bank_account">💰 Bank Account / Cash</option>
            <option value="vehicle">🚗 Vehicle (Car, Truck, Boat)</option>
            <option value="investment">📈 Investments / RRSPs / TFSA</option>
            <option value="business">💼 Business Interests</option>
            <option value="other">📦 Other Valuable Property</option>
          </select>
        </div>

        {/* Values grid */}
        <div className="grid grid-cols-2 gap-4">
          {/* Value at Separation */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="assetValueSeparationInput" className="text-sm font-medium text-slate-300">
              Value at Separation ($)
            </label>
            <input
              id="assetValueSeparationInput"
              type="number"
              min="0"
              step="any"
              className={`w-full bg-slate-950/60 border ${
                errors.separationValue ? 'border-red-500' : 'border-slate-800'
              } rounded-xl px-4 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500`}
              placeholder="e.g., 500000"
              value={separationValue}
              onChange={(e) => setSeparationValue(e.target.value)}
            />
            {errors.separationValue && (
              <span className="text-xs text-red-400 font-medium">{errors.separationValue}</span>
            )}
          </div>

          {/* Current Fair Market Value */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="assetValueCurrentInput" className="text-sm font-medium text-slate-300">
              Current Value ($)
            </label>
            <input
              id="assetValueCurrentInput"
              type="number"
              min="0"
              step="any"
              className={`w-full bg-slate-950/60 border ${
                errors.currentValue ? 'border-red-500' : 'border-slate-800'
              } rounded-xl px-4 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500`}
              placeholder="e.g., 520000"
              value={currentValue}
              onChange={(e) => setCurrentValue(e.target.value)}
            />
            {errors.currentValue && (
              <span className="text-xs text-red-400 font-medium">{errors.currentValue}</span>
            )}
          </div>
        </div>

        {/* Excluded switch */}
        <div className="bg-slate-950/40 border border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-slate-200">Excluded Property Claim?</span>
            <span className="text-xs text-slate-400">
              Did you own this prior to the relationship, or get it via individual inheritance or gift?
            </span>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={isExcluded}
              onChange={(e) => setIsExcluded(e.target.checked)}
            />
            <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-slate-300 after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600 peer-checked:after:bg-white peer-checked:after:border-white"></div>
          </label>
        </div>

        {/* Baseline Value (Excluded Property only) */}
        {isExcluded && (
          <div className="flex flex-col gap-1.5 animate-fadeIn">
            <label htmlFor="assetValueBaselineInput" className="text-sm font-medium text-slate-300">
              Value at Start of Relationship ($)
            </label>
            <input
              id="assetValueBaselineInput"
              type="number"
              min="0"
              step="any"
              className={`w-full bg-slate-950/60 border ${
                errors.baselineValue ? 'border-red-500' : 'border-slate-800'
              } rounded-xl px-4 py-2.5 text-sm text-slate-200 placeholder-0.00 focus:outline-none focus:border-indigo-500`}
              placeholder="0.00"
              value={baselineValue}
              onChange={(e) => setBaselineValue(e.target.value)}
            />
            <p className="text-xs text-slate-500">
              Under BC law, this baseline value remains yours entirely. Only growth from this point is split.
            </p>
            {errors.baselineValue && (
              <span className="text-xs text-red-400 font-medium">{errors.baselineValue}</span>
            )}
          </div>
        )}

        {/* Submit */}
        <div className="flex justify-end pt-3 border-t border-slate-800">
          <button
            type="submit"
            className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm px-6 py-2.5 rounded-xl transition-all shadow-lg hover:shadow-indigo-500/20 active:scale-[0.98]"
          >
            Add Asset to Property Log
          </button>
        </div>
      </form>
    </div>
  );
}

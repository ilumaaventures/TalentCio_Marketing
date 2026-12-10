import React from 'react';
import { AlertTriangle, Briefcase, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import {
  createEmptyExperienceItem,
  formatDisplayDate,
  getTodayYmd
} from '../../utils/experienceGap';

export default function ExperienceGapSection({
  entries = [],
  onChangeEntries,
  detectedGaps = [],
  gapExplanations = {},
  onChangeGapExplanation,
  itemErrors = {},
  gapErrors = {}
}) {
  const todayYmd = getTodayYmd();

  const handleAdd = () => {
    onChangeEntries([...entries, createEmptyExperienceItem()]);
  };

  const handleRemove = (indexToRemove) => {
    onChangeEntries(entries.filter((_, index) => index !== indexToRemove));
  };

  const handleFieldChange = (index, field, value) => {
    const next = entries.map((entry, idx) => {
      if (idx !== index) return entry;
      if (field === 'isCurrent') {
        return {
          ...entry,
          isCurrent: Boolean(value),
          toDate: value ? '' : entry.toDate
        };
      }
      return { ...entry, [field]: value };
    });
    onChangeEntries(next);
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#ea7c00]/15 text-[#ea7c00]">
            <Briefcase size={15} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900">Work Experience History</h4>
            <p className="text-xs text-slate-500">
              Add your roles with From/To dates. Any gap (&gt; 30 days) in between must be explained.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#ea7c00]/30 bg-[#fff6ee] px-3 py-1.5 text-xs font-bold text-[#ea7c00] transition hover:bg-[#ea7c00] hover:text-white"
        >
          <Plus size={14} />
          Add Experience
        </button>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white/80 p-4 text-center text-xs text-slate-500">
          No work experience added yet. Click <span className="font-bold text-slate-700">+ Add Experience</span> if you have prior employment.
        </div>
      ) : (
        <div className="space-y-3">
          {entries.map((entry, index) => {
            const errs = itemErrors[entry.id || index] || {};
            return (
              <div
                key={entry.id || index}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Experience #{index + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemove(index)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
                  >
                    <Trash2 size={13} />
                    Remove
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Company Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={entry.companyName}
                      onChange={(e) => handleFieldChange(index, 'companyName', e.target.value)}
                      placeholder="e.g. Infosys / Acme Corp"
                      className={`input-shell text-xs ${errs.companyName ? 'border-red-300 focus:border-red-400 focus:ring-red-100' : ''}`}
                    />
                    {errs.companyName && <p className="mt-1 text-[11px] font-medium text-red-600">{errs.companyName}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Role <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={entry.role}
                      onChange={(e) => handleFieldChange(index, 'role', e.target.value)}
                      placeholder="e.g. Software Engineer"
                      className={`input-shell text-xs ${errs.role ? 'border-red-300 focus:border-red-400 focus:ring-red-100' : ''}`}
                    />
                    {errs.role && <p className="mt-1 text-[11px] font-medium text-red-600">{errs.role}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      From Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      max={todayYmd}
                      value={entry.fromDate}
                      onChange={(e) => handleFieldChange(index, 'fromDate', e.target.value)}
                      className={`input-shell text-xs ${errs.fromDate ? 'border-red-300 focus:border-red-400 focus:ring-red-100' : ''}`}
                    />
                    {errs.fromDate && <p className="mt-1 text-[11px] font-medium text-red-600">{errs.fromDate}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      To Date {!entry.isCurrent && <span className="text-red-500">*</span>}
                    </label>
                    <input
                      type="date"
                      max={todayYmd}
                      min={entry.fromDate || undefined}
                      disabled={entry.isCurrent}
                      value={entry.isCurrent ? '' : entry.toDate}
                      onChange={(e) => handleFieldChange(index, 'toDate', e.target.value)}
                      className={`input-shell text-xs ${entry.isCurrent ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : ''} ${errs.toDate ? 'border-red-300 focus:border-red-400 focus:ring-red-100' : ''}`}
                    />
                    {errs.toDate && <p className="mt-1 text-[11px] font-medium text-red-600">{errs.toDate}</p>}
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={Boolean(entry.isCurrent)}
                    onChange={(e) => handleFieldChange(index, 'isCurrent', e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#ea7c00] focus:ring-[#ea7c00]"
                  />
                  <span className="text-xs font-semibold text-slate-700">Currently working here</span>
                </label>
              </div>
            );
          })}
        </div>
      )}

      {detectedGaps.length > 0 ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h5 className="text-xs font-bold uppercase tracking-wider text-amber-900">
                Experience Gap Detected ({detectedGaps.length}) — Explanation Required
              </h5>
              <p className="text-xs text-amber-800 mt-0.5">
                We noticed gap(s) between your work experiences. Please explain each gap below before submitting.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {detectedGaps.map((gap, index) => (
              <div key={gap.gapKey} className="rounded-xl border border-amber-200 bg-white p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Gap #{index + 1}: {formatDisplayDate(gap.fromDate)} – {formatDisplayDate(gap.toDate)}
                  </span>
                  <span className="rounded-full bg-amber-100 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                    {gap.durationLabel}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Between <span className="font-semibold text-slate-700">{gap.previousCompany}</span> and{' '}
                  <span className="font-semibold text-slate-700">{gap.nextCompany}</span>
                </p>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Brief your gap reason <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={gapExplanations[gap.gapKey] || ''}
                    onChange={(e) => onChangeGapExplanation(gap.gapKey, e.target.value)}
                    placeholder="e.g. Upskilling / Certification, Family medical care, Freelancing, Sabbatical..."
                    className={`input-shell text-xs resize-none ${gapErrors[gap.gapKey] ? 'border-red-300 focus:border-red-400 focus:ring-red-100' : ''}`}
                  />
                  {gapErrors[gap.gapKey] && (
                    <p className="mt-1 text-[11px] font-medium text-red-600">{gapErrors[gap.gapKey]}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : entries.length >= 2 && Object.keys(itemErrors).length === 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 size={15} className="shrink-0" />
          No career gaps (&gt; 30 days) detected between your listed experiences.
        </div>
      ) : null}
    </div>
  );
}

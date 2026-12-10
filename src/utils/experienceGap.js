const MIN_EXPERIENCE_GAP_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const pad2 = (num) => String(num).padStart(2, '0');

export const parseDateOnlyToUtcMs = (value) => {
  if (!value) return null;
  const str = String(value).trim();
  const ymdMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    const ms = Date.UTC(year, month - 1, day);
    const dt = new Date(ms);
    if (dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day) {
      return ms;
    }
    return null;
  }

  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return null;
  return Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
};

export const formatUtcMsToYmd = (ms) => {
  if (ms === null || ms === undefined) return '';
  const dt = new Date(ms);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
};

export const getTodayYmd = () => {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
};

export const getTodayUtcMs = () => {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
};

export const formatDisplayDate = (value) => {
  const ms = parseDateOnlyToUtcMs(value);
  if (ms === null) return value || '';
  return new Date(ms).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  });
};

export const formatDurationLabel = (days) => {
  const safeDays = Math.max(0, Math.round(Number(days) || 0));
  if (safeDays < 30) {
    return `${safeDays} day${safeDays === 1 ? '' : 's'}`;
  }

  const totalMonths = Math.max(1, Math.round(safeDays / 30.4375));
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  if (years > 0 && months > 0) {
    return `${years} yr${years > 1 ? 's' : ''} ${months} mo${months > 1 ? 's' : ''}`;
  }
  if (years > 0) {
    return `${years} yr${years > 1 ? 's' : ''}`;
  }
  return `${totalMonths} month${totalMonths > 1 ? 's' : ''}`;
};

const deriveFromMonthYear = (month, year, isEnd = false) => {
  const y = Number(year);
  if (!Number.isFinite(y) || y < 1950 || y > 2100) return '';
  const m = Math.min(Math.max(Number(month) || (isEnd ? 12 : 1), 1), 12);
  const day = isEnd ? new Date(Date.UTC(y, m, 0)).getUTCDate() : 1;
  return `${y}-${pad2(m)}-${pad2(day)}`;
};

export const createEmptyExperienceItem = () => ({
  id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  companyName: '',
  role: '',
  fromDate: '',
  toDate: '',
  isCurrent: false
});

export const mapProfileExperienceToFormItems = (workExperience = []) => {
  if (!Array.isArray(workExperience)) return [];

  return workExperience
    .filter((item) => item && (item.companyName || item.jobTitle || item.role))
    .map((item, idx) => ({
      id: item._id || `exp_${idx}_${Date.now()}`,
      companyName: item.companyName || '',
      role: item.role || item.jobTitle || '',
      fromDate: item.fromDate || (item.startYear ? deriveFromMonthYear(item.startMonth, item.startYear, false) : ''),
      toDate: item.isCurrent
        ? ''
        : (item.toDate || (item.endYear ? deriveFromMonthYear(item.endMonth, item.endYear, true) : '')),
      isCurrent: Boolean(item.isCurrent)
    }));
};

export const detectExperienceGaps = (entries = [], { minGapDays = MIN_EXPERIENCE_GAP_DAYS } = {}) => {
  const todayMs = getTodayUtcMs();

  const intervals = (entries || [])
    .map((entry) => {
      const startMs = parseDateOnlyToUtcMs(entry.fromDate);
      const endMs = entry.isCurrent ? todayMs : parseDateOnlyToUtcMs(entry.toDate);
      if (startMs === null || endMs === null || endMs < startMs) return null;
      return {
        startMs,
        endMs,
        companyName: String(entry.companyName || '').trim() || 'Previous Company',
        role: String(entry.role || entry.jobTitle || '').trim()
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);

  if (intervals.length < 2) return [];

  const gaps = [];
  let currentEndMs = intervals[0].endMs;
  let currentEndEntry = intervals[0];

  for (let i = 1; i < intervals.length; i += 1) {
    const next = intervals[i];
    const diffDays = Math.floor((next.startMs - currentEndMs) / MS_PER_DAY) - 1;

    if (diffDays > minGapDays) {
      const gapStartMs = currentEndMs + MS_PER_DAY;
      const gapEndMs = next.startMs - MS_PER_DAY;
      const fromDate = formatUtcMsToYmd(gapStartMs);
      const toDate = formatUtcMsToYmd(gapEndMs);
      const durationMonths = Math.max(1, Math.round(diffDays / 30.4375));

      gaps.push({
        gapKey: `${fromDate}__${toDate}`,
        fromDate,
        toDate,
        durationDays: diffDays,
        durationMonths,
        durationLabel: formatDurationLabel(diffDays),
        previousCompany: currentEndEntry.companyName,
        previousRole: currentEndEntry.role,
        nextCompany: next.companyName,
        nextRole: next.role
      });
    }

    if (next.endMs >= currentEndMs) {
      currentEndMs = next.endMs;
      currentEndEntry = next;
    }
  }

  return gaps;
};

export const calculateTotalExperienceYears = (entries = []) => {
  const todayMs = getTodayUtcMs();
  const ranges = (entries || [])
    .map((entry) => {
      const startMs = parseDateOnlyToUtcMs(entry.fromDate);
      const endMs = entry.isCurrent ? todayMs : parseDateOnlyToUtcMs(entry.toDate);
      if (startMs === null || endMs === null || endMs < startMs) return null;
      return [startMs, endMs];
    })
    .filter(Boolean)
    .sort((a, b) => a[0] - b[0]);

  if (!ranges.length) return '';

  const merged = [];
  for (const range of ranges) {
    const prev = merged[merged.length - 1];
    if (!prev || range[0] > prev[1] + MS_PER_DAY) {
      merged.push([...range]);
    } else {
      prev[1] = Math.max(prev[1], range[1]);
    }
  }

  const totalDays = merged.reduce((sum, [start, end]) => sum + Math.floor((end - start) / MS_PER_DAY) + 1, 0);
  return String(Math.round((totalDays / 365.25) * 10) / 10);
};

export const validateExperienceAndGaps = (entries = [], gapExplanations = {}) => {
  const todayMs = getTodayUtcMs();
  const itemErrors = {};
  const gapErrors = {};

  (entries || []).forEach((entry, idx) => {
    const errs = {};
    if (!String(entry.companyName || '').trim()) {
      errs.companyName = 'Company name is required.';
    }
    if (!String(entry.role || '').trim()) {
      errs.role = 'Role is required.';
    }
    const fromMs = parseDateOnlyToUtcMs(entry.fromDate);
    if (fromMs === null) {
      errs.fromDate = 'From date is required.';
    } else if (fromMs > todayMs) {
      errs.fromDate = 'From date cannot be in the future.';
    }
    if (!entry.isCurrent) {
      const toMs = parseDateOnlyToUtcMs(entry.toDate);
      if (toMs === null) {
        errs.toDate = 'To date is required unless currently working.';
      } else if (fromMs !== null && toMs < fromMs) {
        errs.toDate = 'To date cannot be earlier than From date.';
      }
    }
    if (Object.keys(errs).length > 0) {
      itemErrors[entry.id || idx] = errs;
    }
  });

  const detectedGaps = detectExperienceGaps(entries);
  detectedGaps.forEach((gap) => {
    if (!String(gapExplanations[gap.gapKey] || '').trim()) {
      gapErrors[gap.gapKey] = 'Explanation is required for this experience gap.';
    }
  });

  return {
    isValid: Object.keys(itemErrors).length === 0 && Object.keys(gapErrors).length === 0,
    itemErrors,
    gapErrors,
    detectedGaps
  };
};

export const buildExperiencePayload = (entries = [], detectedGaps = [], gapExplanations = {}) => {
  const workExperience = (entries || []).map((entry) => ({
    companyName: String(entry.companyName || '').trim(),
    role: String(entry.role || '').trim(),
    jobTitle: String(entry.role || '').trim(),
    fromDate: entry.fromDate || '',
    toDate: entry.isCurrent ? '' : (entry.toDate || ''),
    isCurrent: Boolean(entry.isCurrent)
  }));

  const experienceGaps = (detectedGaps || []).map((gap) => ({
    gapKey: gap.gapKey,
    fromDate: gap.fromDate,
    toDate: gap.toDate,
    durationDays: gap.durationDays,
    durationMonths: gap.durationMonths,
    durationLabel: gap.durationLabel,
    previousCompany: gap.previousCompany,
    previousRole: gap.previousRole,
    nextCompany: gap.nextCompany,
    nextRole: gap.nextRole,
    explanation: String(gapExplanations[gap.gapKey] || '').trim()
  }));

  return { workExperience, experienceGaps };
};

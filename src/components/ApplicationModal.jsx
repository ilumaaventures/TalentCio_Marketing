import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { CheckCircle, FileText, LockKeyhole, Paperclip, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import api from '../api/axios';
import applicantApi from '../api/applicantApi';
import { useApplicantAuth } from '../context/ApplicantAuthContext';
import { trackEvent } from '../lib/analytics';
import CountryPhoneInput from './common/CountryPhoneInput';
import ExperienceGapSection from './common/ExperienceGapSection';
import { parsePhoneNumber, validatePhoneNumber } from '../utils/countries';
import { normalizeCandidateName } from '../utils/nameFormatter';
import {
  buildExperiencePayload,
  calculateTotalExperienceYears,
  detectExperienceGaps,
  mapProfileExperienceToFormItems,
  validateExperienceAndGaps
} from '../utils/experienceGap';

const allowedExtensions = ['pdf', 'doc', 'docx'];
const normalizeEmail = (value) => value.trim().toLowerCase();

const extractMustHaveSkillList = (skills) => {
  if (!skills) return [];

  const raw = [];
  if (Array.isArray(skills)) {
    raw.push(...skills);
  } else if (typeof skills === 'object') {
    // Only show must have technical skills only
    if (Array.isArray(skills.technical)) {
      raw.push(...skills.technical);
    }
  }

  const seen = new Set();
  const list = [];
  raw.forEach((item) => {
    const name = String(typeof item === 'string' ? item : (item?.skill || item?.name || '')).trim();
    if (name && !seen.has(name.toLowerCase())) {
      seen.add(name.toLowerCase());
      list.push(name);
    }
  });

  return list;
};

const initialForm = {
  candidateName: '',
  email: '',
  mobile: '',
  location: '',
  nationality: '',
  totalExperienceYears: '',
  currentCTC: '',
  expectedCTC: '',
  noticePeriod: '',
  coverNote: '',
  resume: null
};

const buildInitialForm = (applicant) => ({
  ...initialForm,
  candidateName: applicant ? normalizeCandidateName(`${applicant.firstName || ''} ${applicant.lastName || ''}`) : '',
  email: applicant?.email || '',
  mobile: applicant?.mobile || '',
  location: applicant?.currentCity || '',
  nationality: applicant?.nationality || '',
  totalExperienceYears: applicant?.totalExperienceYears !== undefined && applicant?.totalExperienceYears !== null ? String(applicant.totalExperienceYears) : ''
});

export default function ApplicationModal({ isOpen, onClose, jobId, jobTitle, companyName, mustHaveSkills, alreadyApplied = false, onApplied }) {
  const location = useLocation();
  const { applicant, token, isLoggedIn, profileCompletion: contextCompletion, profileLoaded, setApplicantProfile } = useApplicantAuth();
  const [form, setForm] = useState(() => buildInitialForm(applicant));
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [profileCompletion, setProfileCompletion] = useState(null);
  const [usingProfileResume, setUsingProfileResume] = useState(false);
  const [skillExperiences, setSkillExperiences] = useState({});
  const [experienceEntries, setExperienceEntries] = useState([]);
  const [gapExplanations, setGapExplanations] = useState({});
  const [experienceErrors, setExperienceErrors] = useState({ itemErrors: {}, gapErrors: {} });

  const detectedGaps = useMemo(() => detectExperienceGaps(experienceEntries), [experienceEntries]);

  const requiredSkillList = useMemo(() => extractMustHaveSkillList(mustHaveSkills), [mustHaveSkills]);
  const hasMustHaveSkills = requiredSkillList.length > 0;

  const handleSkillExpChange = (skill, value) => {
    setSkillExperiences((prev) => ({
      ...prev,
      [skill]: value
    }));
  };

  const authRedirectState = {
    from: `${location.pathname}${location.search}${location.hash}`
  };

  useEffect(() => {
    if (!isOpen) {
      setForm(buildInitialForm(applicant));
      setErrors({});
      setProfileData(null);
      setProfileCompletion(null);
      setUsingProfileResume(false);
      setSkillExperiences({});
      setExperienceEntries([]);
      setGapExplanations({});
      setExperienceErrors({ itemErrors: {}, gapErrors: {} });
      return;
    }

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose, applicant]);

  useEffect(() => {
    if (!isOpen || !token) {
      return;
    }

    if (profileLoaded && applicant) {
      setProfileData(applicant);
      setProfileCompletion(contextCompletion || null);
      if (applicant?.resumeUrl) {
        setUsingProfileResume(true);
      }
      return;
    }

    let ignore = false;
    applicantApi.get('/profile')
      .then((response) => {
        if (ignore) {
          return;
        }

        setProfileData(response.data.applicant);
        setProfileCompletion(response.data.completion || null);
        setApplicantProfile(response.data.applicant, response.data.completion || null);
        if (response.data.applicant?.resumeUrl) {
          setUsingProfileResume(true);
        }
      })
      .catch(() => {
        if (!ignore) {
          setProfileData(null);
          setProfileCompletion(null);
        }
      });

    return () => {
      ignore = true;
    };
  }, [isOpen, token, profileLoaded, applicant, contextCompletion, setApplicantProfile]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    if (profileData) {
      setForm({
        ...initialForm,
        candidateName: normalizeCandidateName(`${profileData.firstName || ''} ${profileData.lastName || ''}`),
        email: profileData.email || '',
        mobile: profileData.mobile || '',
        location: [profileData.currentCity, profileData.currentState, profileData.currentCountry].filter(Boolean).join(', '),
        nationality: profileData.nationality || '',
        totalExperienceYears: profileData.totalExperienceYears !== undefined && profileData.totalExperienceYears !== null ? String(profileData.totalExperienceYears) : '',
        currentCTC: profileData.currentCTC?.toString?.() || '',
        expectedCTC: profileData.expectedCTC?.toString?.() || '',
        noticePeriod: profileData.noticePeriod?.toString?.() || '',
        coverNote: '',
        resume: null
      });
      if (Array.isArray(profileData.workExperience) && profileData.workExperience.length > 0) {
        setExperienceEntries(mapProfileExperienceToFormItems(profileData.workExperience));
      }
      return;
    }

    if (applicant) {
      setForm((current) => ({
        ...current,
        candidateName: normalizeCandidateName(`${applicant.firstName || ''} ${applicant.lastName || ''}`),
        email: applicant.email || '',
        mobile: applicant.mobile || '',
        location: current.location || applicant.currentCity || '',
        nationality: current.nationality || applicant.nationality || '',
        totalExperienceYears: applicant.totalExperienceYears !== undefined && applicant.totalExperienceYears !== null ? String(applicant.totalExperienceYears) : current.totalExperienceYears
      }));
    }
  }, [isOpen, profileData, applicant]);

  const fileName = useMemo(() => form.resume?.name || '', [form.resume]);

  const validate = () => {
    const nextErrors = {};

    if (!form.candidateName.trim()) {
      nextErrors.candidateName = 'Full name is required.';
    }

    const normalizedEmail = normalizeEmail(form.email);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }

    const parsedPhone = parsePhoneNumber(form.mobile);
    const phoneError = validatePhoneNumber(parsedPhone.country, parsedPhone.nationalNumber, true);
    if (phoneError) {
      nextErrors.mobile = phoneError;
    }

    if (!usingProfileResume && !form.resume) {
      nextErrors.resume = 'Resume is required.';
    } else if (!usingProfileResume && form.resume) {
      const extension = form.resume.name.split('.').pop()?.toLowerCase();

      if (!allowedExtensions.includes(extension)) {
        nextErrors.resume = 'Resume must be a PDF, DOC, or DOCX file.';
      } else if (form.resume.size > 5 * 1024 * 1024) {
        nextErrors.resume = 'Resume must be smaller than 5MB.';
      }
    }

    if (form.coverNote.length > 500) {
      nextErrors.coverNote = 'Cover note cannot exceed 500 characters.';
    }

    if (hasMustHaveSkills) {
      for (const skillName of requiredSkillList) {
        const exp = skillExperiences[skillName];
        if (exp !== undefined && exp !== '' && (isNaN(Number(exp)) || Number(exp) < 0)) {
          nextErrors.mustHaveSkills = 'Skill experience must be a non-negative number.';
          break;
        }
      }
    }

    const expValidation = validateExperienceAndGaps(experienceEntries, gapExplanations);
    setExperienceErrors({
      itemErrors: expValidation.itemErrors,
      gapErrors: expValidation.gapErrors
    });

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0 && expValidation.isValid;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (alreadyApplied) {
      return;
    }

    if (!validate()) {
      return;
    }

    try {
      setSubmitting(true);

      const payload = new FormData();
      payload.append('candidateName', form.candidateName.trim());
      payload.append('email', normalizeEmail(form.email));
      payload.append('mobile', form.mobile.trim());
      if (form.location?.trim()) payload.append('location', form.location.trim());
      if (form.nationality?.trim()) payload.append('nationality', form.nationality.trim());
      if (form.totalExperienceYears !== undefined && form.totalExperienceYears !== '') {
        payload.append('totalExperienceYears', form.totalExperienceYears);
      }
      if (form.currentCTC) payload.append('currentCTC', form.currentCTC);
      if (form.expectedCTC) payload.append('expectedCTC', form.expectedCTC);
      if (form.noticePeriod) payload.append('noticePeriod', form.noticePeriod);
      if (hasMustHaveSkills) {
        const formattedSkills = requiredSkillList.map((skillName) => ({
          skill: skillName,
          experience: skillExperiences[skillName] !== undefined && skillExperiences[skillName] !== '' && !isNaN(Number(skillExperiences[skillName]))
            ? Math.max(0, Number(skillExperiences[skillName]))
            : 0
        }));
        payload.append('mustHaveSkills', JSON.stringify(formattedSkills));
      }
      if (form.coverNote.trim()) payload.append('coverNote', form.coverNote.trim());
      if (experienceEntries.length > 0) {
        const expPayload = buildExperiencePayload(experienceEntries, detectedGaps, gapExplanations);
        payload.append('workExperience', JSON.stringify(expPayload.workExperience));
        payload.append('experienceGaps', JSON.stringify(expPayload.experienceGaps));
      }
      if (usingProfileResume && profileData?.resumeUrl) {
        payload.append('useProfileResume', 'true');
        payload.append('profileResumeUrl', profileData.resumeUrl);
        payload.append('profileResumePublicId', profileData.resumePublicId || '');
      } else {
        payload.append('resume', form.resume);
      }

      await api.post(`/public/jobs/${jobId}/apply`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });

      toast.success("Application submitted! We'll be in touch.");
      onApplied?.();
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to submit application');
    } finally {
      setSubmitting(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 overflow-hidden">
          {/* Full Screen Dark Overlay - Less Blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity"
          />

          <motion.div
            className="relative z-10 flex flex-col w-full max-w-4xl max-h-[88vh] sm:max-h-[90vh] my-auto rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
            initial={{ opacity: 0, y: 12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex shrink-0 items-start justify-between border-b border-slate-200 px-6 py-5 bg-slate-50/80">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[#ea7c00]">Apply Now</p>
                <h2 className="mt-1 text-2xl font-bold text-slate-950">{jobTitle}</h2>
                <p className="mt-0.5 text-sm text-slate-500">{companyName}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 active:scale-95"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300">
              {!isLoggedIn ? (
                <div className="p-6">
                  <div className="rounded-[28px] border border-amber-100 bg-gradient-to-br from-amber-50/60 via-white to-slate-50 p-6">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ea7c00] text-white shadow-md shadow-[#ea7c00]/20">
                      <LockKeyhole size={24} />
                    </div>
                    <h3 className="mt-5 text-2xl font-bold text-slate-950">Sign in to apply</h3>
                    <p className="mt-3 text-sm leading-7 text-slate-600">
                      You can browse every public job on TalentCIO without logging in. To submit an application,
                      please sign in or create an applicant account so you can track your status later.
                    </p>

                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <Link
                        to="/applicant/login"
                        state={authRedirectState}
                        onClick={() => {
                          trackEvent('applicant_sign_in_click', { source: 'application_modal' });
                          onClose();
                        }}
                        className="btn-primary"
                      >
                        Sign In to Apply
                      </Link>
                      <Link
                        to="/applicant/register"
                        state={authRedirectState}
                        onClick={onClose}
                        className="btn-secondary"
                      >
                        Create Account
                      </Link>
                    </div>

                    <p className="mt-4 text-xs font-medium uppercase tracking-[0.18em] text-slate-400">
                      Public viewing stays open. Applying requires an applicant login.
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button type="button" onClick={onClose} className="btn-secondary">
                      Close
                    </button>
                  </div>
                </div>
              ) : alreadyApplied ? (
                <div className="p-6">
                  <div className="rounded-2xl border border-amber-200 bg-[#fff6ee] px-4 py-4 text-sm font-semibold text-slate-800">
                    You have already applied for this position. Check{' '}
                    <Link to="/my-applications" className="underline text-[#ea7c00]" onClick={onClose}>
                      My Applications
                    </Link>{' '}
                    to review your current status.
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <Link to="/my-applications" onClick={onClose} className="btn-primary">
                      View My Applications
                    </Link>
                    <button type="button" onClick={onClose} className="btn-secondary">
                      Close
                    </button>
                  </div>
                </div>
              ) : (
                <form className="p-6" onSubmit={handleSubmit}>
                  {token ? (
                    <div className="mb-5 rounded-2xl border border-amber-200 bg-[#fff6ee] px-4 py-3">
                      <div className="flex items-start gap-2 text-sm text-slate-800">
                        <CheckCircle size={15} className="mt-0.5 shrink-0 text-[#ea7c00]" />
                        <span>
                          <strong>Pre-filled from your profile.</strong>{' '}
                          <Link to="/profile" target="_blank" className="underline hover:no-underline text-[#ea7c00]" onClick={onClose}>
                            Update profile
                          </Link>{' '}
                          if anything has changed.
                        </span>
                      </div>
                    </div>
                  ) : null}

                  {token && profileCompletion && profileCompletion.score < 60 ? (
                    <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                      Your profile is {profileCompletion.score}% complete. Finish it to make future applications faster.
                    </div>
                  ) : null}

                  <div className="space-y-5">
                    {/* Section 1: Personal & Contact Details */}
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-4 sm:p-5">
                      <div className="flex items-center gap-2.5 pb-3 mb-4 border-b border-slate-200/70">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#ea7c00]/15 text-xs font-bold text-[#ea7c00]">
                          1
                        </span>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">Personal &amp; Contact Details</h4>
                          <p className="text-xs text-slate-500">Your name, contact info, current location, and nationality.</p>
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <div>
                          <label className="label-shell">Full Name*</label>
                          <input
                            className={`input-shell ${errors.candidateName ? 'border-red-300 focus:border-red-400 focus:ring-red-100' : ''}`}
                            value={form.candidateName}
                            onChange={(event) => setForm((current) => ({ ...current, candidateName: event.target.value }))}
                            onBlur={(event) => setForm((current) => ({ ...current, candidateName: normalizeCandidateName(event.target.value) }))}
                            placeholder="Your full name"
                          />
                          {errors.candidateName && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.candidateName}</p>}
                        </div>

                        <div>
                          <label className="label-shell">Email Address*</label>
                          <input
                            type="email"
                            readOnly={isLoggedIn}
                            className={`input-shell ${isLoggedIn ? 'bg-slate-100 text-slate-600 cursor-not-allowed font-medium' : ''} ${errors.email ? 'border-red-300 focus:border-red-400 focus:ring-red-100' : ''}`}
                            value={form.email}
                            onChange={(event) => !isLoggedIn && setForm((current) => ({ ...current, email: event.target.value.toLowerCase() }))}
                            placeholder="name@example.com"
                          />
                          {errors.email && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.email}</p>}
                        </div>

                        <div className="sm:col-span-2 lg:col-span-1">
                          <label className="label-shell">Phone Number*</label>
                          <CountryPhoneInput
                            id="application-phone"
                            name="mobile"
                            value={form.mobile}
                            error={errors.mobile}
                            required
                            onChange={(formattedPhone, meta) => {
                              setForm((current) => ({ ...current, mobile: formattedPhone }));
                              if (errors.mobile) {
                                setErrors((current) => ({ ...current, mobile: meta.error || null }));
                              }
                            }}
                          />
                          {errors.mobile && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.mobile}</p>}
                        </div>

                        <div className="lg:col-span-2">
                          <label className="label-shell">Current Location</label>
                          <input
                            type="text"
                            className="input-shell"
                            value={form.location}
                            onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))}
                            placeholder="e.g. Bengaluru, India"
                          />
                        </div>

                        <div>
                          <label className="label-shell">Nationality</label>
                          <input
                            type="text"
                            className="input-shell"
                            value={form.nationality}
                            onChange={(event) => setForm((current) => ({ ...current, nationality: event.target.value }))}
                            placeholder="e.g. Indian"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Section 2: Experience & Compensation */}
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-4 sm:p-5">
                      <div className="flex items-center gap-2.5 pb-3 mb-4 border-b border-slate-200/70">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#ea7c00]/15 text-xs font-bold text-[#ea7c00]">
                          2
                        </span>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">Experience &amp; Compensation</h4>
                          <p className="text-xs text-slate-500">Share your total experience, notice period, and CTC expectations.</p>
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <label className="label-shell">Total Experience (Years)</label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            onWheel={(e) => e.currentTarget.blur()}
                            className="input-shell [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            value={form.totalExperienceYears}
                            onChange={(event) => setForm((current) => ({ ...current, totalExperienceYears: event.target.value }))}
                            placeholder="e.g. 3.5"
                          />
                        </div>

                        <div>
                          <label className="label-shell">Notice Period (Days)</label>
                          <input
                            type="number"
                            min="0"
                            onWheel={(e) => e.currentTarget.blur()}
                            className="input-shell [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            value={form.noticePeriod}
                            onChange={(event) => setForm((current) => ({ ...current, noticePeriod: event.target.value }))}
                            placeholder="e.g. 30"
                          />
                        </div>

                        <div>
                          <label className="label-shell">Current CTC (LPA)</label>
                          <input
                            type="number"
                            onWheel={(e) => e.currentTarget.blur()}
                            className="input-shell [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            value={form.currentCTC}
                            onChange={(event) => setForm((current) => ({ ...current, currentCTC: event.target.value }))}
                            placeholder="e.g. 8.5"
                          />
                        </div>

                        <div>
                          <label className="label-shell">Expected CTC (LPA)</label>
                          <input
                            type="number"
                            onWheel={(e) => e.currentTarget.blur()}
                            className="input-shell [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            value={form.expectedCTC}
                            onChange={(event) => setForm((current) => ({ ...current, expectedCTC: event.target.value }))}
                            placeholder="e.g. 11"
                          />
                        </div>
                      </div>

                      <div className="mt-5">
                        <ExperienceGapSection
                          entries={experienceEntries}
                          onChangeEntries={(nextEntries) => {
                            setExperienceEntries(nextEntries);
                            const derivedYears = calculateTotalExperienceYears(nextEntries);
                            if (derivedYears) {
                              setForm((current) => ({ ...current, totalExperienceYears: derivedYears }));
                            }
                          }}
                          detectedGaps={detectedGaps}
                          gapExplanations={gapExplanations}
                          onChangeGapExplanation={(gapKey, value) => {
                            setGapExplanations((prev) => ({ ...prev, [gapKey]: value }));
                            if (experienceErrors.gapErrors?.[gapKey]) {
                              setExperienceErrors((prev) => ({
                                ...prev,
                                gapErrors: { ...prev.gapErrors, [gapKey]: undefined }
                              }));
                            }
                          }}
                          itemErrors={experienceErrors.itemErrors}
                          gapErrors={experienceErrors.gapErrors}
                        />
                      </div>
                    </div>

                    {hasMustHaveSkills && (
                      <div className="rounded-2xl border border-amber-200/90 bg-gradient-to-br from-[#fffaf4] via-white to-amber-50/30 p-4 sm:p-5 shadow-xs">
                        <div className="flex items-center gap-2.5 border-b border-amber-100/80 pb-3 mb-4">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-800">
                            3
                          </span>
                          <div>
                            <h4 className="text-sm font-bold text-slate-900">Relevant Skill Experience</h4>
                            <p className="text-xs text-slate-500">
                              Enter your hands-on experience (in years) for each required skill below.
                            </p>
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {requiredSkillList.map((skillName) => (
                            <div
                              key={skillName}
                              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs transition hover:border-[#ea7c00]/40 hover:shadow-xs"
                            >
                              <div className="mb-2">
                                <span className="text-xs font-bold text-slate-800 break-words">
                                  {skillName}
                                </span>
                              </div>

                              <div className="relative mt-auto">
                                <input
                                  type="number"
                                  step="0.1"
                                  min="0"
                                  onWheel={(e) => e.currentTarget.blur()}
                                  value={skillExperiences[skillName] ?? ''}
                                  onChange={(e) => handleSkillExpChange(skillName, e.target.value)}
                                  placeholder="e.g. 2.5"
                                  className="input-shell text-xs py-2 px-3 pr-14 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400 pointer-events-none">
                                  Years
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                        {errors.mustHaveSkills && (
                          <p className="mt-2.5 text-xs font-medium text-red-600">{errors.mustHaveSkills}</p>
                        )}
                      </div>
                    )}

                    {/* Section 3/4: Resume & Cover Note */}
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-4 sm:p-5">
                      <div className="flex items-center gap-2.5 pb-3 mb-4 border-b border-slate-200/70">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#ea7c00]/15 text-xs font-bold text-[#ea7c00]">
                          {hasMustHaveSkills ? 4 : 3}
                        </span>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">Resume &amp; Cover Note</h4>
                          <p className="text-xs text-slate-500">Attach your latest resume and optionally add a brief note for the recruiter.</p>
                        </div>
                      </div>

                      <div className="grid gap-5 lg:grid-cols-2">
                        <div>
                          <label className="label-shell">Resume*</label>
                          {usingProfileResume && profileData?.resumeUrl ? (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5">
                                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 min-w-0">
                                  <FileText size={15} className="shrink-0" />
                                  <span className="truncate">
                                    Using your saved resume
                                    {profileData.resumeFileName ? ` (${profileData.resumeFileName})` : ''}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setUsingProfileResume(false)}
                                  className="ml-2 shrink-0 text-xs font-semibold text-slate-600 underline hover:text-slate-900"
                                >
                                  Upload different
                                </button>
                              </div>
                              {profileData.resumeUpdatedAt ? (
                                <p className="px-1 text-xs text-slate-400">
                                  Last updated {new Date(profileData.resumeUpdatedAt).toLocaleDateString('en-IN', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric'
                                  })}
                                </p>
                              ) : null}
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <label className={`flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed px-4 py-5 transition ${errors.resume ? 'border-red-300 bg-red-50' : 'border-slate-300 bg-white hover:border-[#ea7c00] hover:bg-[#fff6ee]'}`}>
                                <div className="rounded-xl bg-[#fff6ee] p-3 text-[#ea7c00] shadow-xs">
                                  <Paperclip size={18} />
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-slate-800">
                                    {fileName || 'Upload PDF, DOC, or DOCX'}
                                  </p>
                                  <p className="mt-1 text-xs text-slate-500">Maximum file size: 5MB</p>
                                </div>
                                <input
                                  type="file"
                                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                                  className="hidden"
                                  onChange={(event) => setForm((current) => ({ ...current, resume: event.target.files?.[0] || null }))}
                                />
                              </label>
                              {profileData?.resumeUrl ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setUsingProfileResume(true);
                                    setForm((current) => ({ ...current, resume: null }));
                                  }}
                                  className="text-xs font-semibold text-[#ea7c00] hover:underline"
                                >
                                  Use saved resume instead
                                </button>
                              ) : null}
                            </div>
                          )}
                          {errors.resume && <p className="mt-2 text-xs font-medium text-red-600">{errors.resume}</p>}
                        </div>

                        <div>
                          <label className="label-shell">Cover Note (Optional)</label>
                          <textarea
                            rows={4}
                            className={`input-shell resize-none ${errors.coverNote ? 'border-red-300 focus:border-red-400 focus:ring-red-100' : ''}`}
                            value={form.coverNote}
                            onChange={(event) => setForm((current) => ({ ...current, coverNote: event.target.value.slice(0, 500) }))}
                            placeholder="Share any context that can help the hiring team understand your fit."
                          />
                          <div className="mt-1.5 flex items-center justify-between">
                            {errors.coverNote ? <p className="text-xs font-medium text-red-600">{errors.coverNote}</p> : <span />}
                            <p className="text-xs text-slate-400">{form.coverNote.length}/500</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <button type="submit" disabled={submitting} className="btn-primary disabled:opacity-70">
                      {submitting ? 'Submitting...' : 'Submit Application'}
                    </button>
                    <button type="button" onClick={onClose} className="btn-secondary">
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

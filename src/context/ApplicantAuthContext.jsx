import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import applicantApi from '../api/applicantApi';

const ApplicantAuthContext = createContext(null);

export function ApplicantAuthProvider({ children }) {
  const [applicant, setApplicant] = useState(() => {
    try {
      const storedApplicant = localStorage.getItem('applicant_user');
      return storedApplicant ? JSON.parse(storedApplicant) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('applicant_token') || null);
  const [profileCompletion, setProfileCompletion] = useState(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [loading, setLoading] = useState(() => {
    const hasToken = Boolean(localStorage.getItem('applicant_token'));
    const hasCachedUser = Boolean(localStorage.getItem('applicant_user'));
    return hasToken && !hasCachedUser;
  });

  const persistApplicant = useCallback((applicantData) => {
    localStorage.setItem('applicant_user', JSON.stringify(applicantData));
    setApplicant(applicantData);
  }, []);

  const refreshApplicantProfile = useCallback(async () => {
    const response = await applicantApi.get('/profile');
    persistApplicant(response.data.applicant);
    setProfileCompletion(response.data.completion || null);
    setProfileLoaded(true);
    return response.data;
  }, [persistApplicant]);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      setProfileCompletion(null);
      setProfileLoaded(false);
      return;
    }

    let ignore = false;

    refreshApplicantProfile()
      .then(() => {
        if (ignore) {
          return;
        }
      })
      .catch(() => {
        if (ignore) {
          return;
        }

        localStorage.removeItem('applicant_token');
        localStorage.removeItem('applicant_user');
        setToken(null);
        setApplicant(null);
        setProfileCompletion(null);
        setProfileLoaded(false);
      })
      .finally(() => {
        if (!ignore) {
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [token, refreshApplicantProfile]);

  const login = useCallback((tokenValue, applicantData) => {
    localStorage.setItem('applicant_token', tokenValue);
    setToken(tokenValue);
    persistApplicant(applicantData);
  }, [persistApplicant]);

  const logout = useCallback(() => {
    localStorage.removeItem('applicant_token');
    localStorage.removeItem('applicant_user');
    setToken(null);
    setApplicant(null);
    setProfileCompletion(null);
    setProfileLoaded(false);
  }, []);

  const setApplicantProfile = useCallback((applicantData, completionData = null) => {
    persistApplicant(applicantData);
    if (completionData !== null) {
      setProfileCompletion(completionData);
    }
    setProfileLoaded(true);
  }, [persistApplicant]);

  const value = useMemo(() => ({
    applicant,
    token,
    profileCompletion,
    profileLoaded,
    loading,
    login,
    logout,
    refreshApplicantProfile,
    setApplicantProfile,
    isLoggedIn: Boolean(applicant)
  }), [applicant, token, profileCompletion, profileLoaded, loading, login, logout, refreshApplicantProfile, setApplicantProfile]);

  return <ApplicantAuthContext.Provider value={value}>{children}</ApplicantAuthContext.Provider>;
}

export const useApplicantAuth = () => useContext(ApplicantAuthContext);

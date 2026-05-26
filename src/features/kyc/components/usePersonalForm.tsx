import { useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useUser, UserContextType } from '@/core/providers/UserContext';

export const MIN_RIDER_AGE = 18;
export const MAX_RIDER_AGE = 80;

/** "25" → "2001-01-01" — fallback when only age is captured, not DOB. */
function ageToDob(age: string): string {
  const n = Number.parseInt(age, 10);
  if (!Number.isFinite(n) || n < 16 || n > 90) return '2000-01-01';
  return `${new Date().getFullYear() - n}-01-01`;
}

/**
 * Compute integer age from an ISO date string ("YYYY-MM-DD").
 * Returns NaN if the input isn't a valid past date.
 */
export function calcAgeFromDob(dob: string): number {
  if (!dob || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) return NaN;
  const [y, m, d] = dob.split('-').map(Number);
  if (!y || !m || !d) return NaN;
  const today = new Date();
  let age = today.getFullYear() - y;
  const beforeBirthday =
    today.getMonth() + 1 < m ||
    (today.getMonth() + 1 === m && today.getDate() < d);
  if (beforeBirthday) age -= 1;
  return age;
}

/**
 * Migrate legacy "DD / MM / YYYY" DOB strings to canonical "YYYY-MM-DD".
 * Returns the original input if it's already ISO or unrecognised.
 */
export function normalizeDob(input: string): string {
  if (!input) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
  const cleaned = input.replace(/\s/g, '').replace(/\//g, '-');
  const m = cleaned.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return '';
}

export interface PersonalFormState {
  profilePhoto: string | null;
  fullName: string;
  email: string;
  age: string;
  gender: 'male' | 'female' | 'other' | '';
  dob: string;
  address: string;
  state: string;
  district: string;
  city: string;
  pincode: string;
  alternativePhone: string;
  altOtpVerified: boolean;
  bloodGroup: string;
}

const PINCODE_PREFIXES: Record<string, string[]> = {
  'Delhi': ['11'], 'Haryana': ['12', '13'], 'Punjab': ['14', '15', '16'], 'Himachal Pradesh': ['17'],
  'Jammu & Kashmir': ['18', '19'], 'Uttar Pradesh': ['20', '21', '22', '23', '24', '25', '26', '27', '28'],
  'Rajasthan': ['30', '31', '32', '33', '34'], 'Gujarat': ['36', '37', '38', '39'],
  'Maharashtra': ['40', '41', '42', '43', '44'], 'Madhya Pradesh': ['45', '46', '47', '48'],
  'Chhattisgarh': ['49'], 'Andhra Pradesh': ['50', '51', '52', '53'], 'Karnataka': ['56', '57', '58', '59'],
  'Tamil Nadu': ['60', '61', '62', '63', '64'], 'Kerala': ['67', '68', '69'], 'West Bengal': ['70', '71', '72', '73', '74'],
  'Odisha': ['75', '76', '77'], 'Assam': ['78'], 'Bihar': ['80', '81', '82', '83', '84', '85']
};

export const usePersonalForm = () => {
  const { updateRiderName, setProfileImage }: UserContextType = useUser();
  const [form, setForm] = useState<PersonalFormState>({
    profilePhoto: null,
    fullName: '',
    email: '',
    age: '',
    gender: '',
    dob: '',
    address: '',
    state: '',
    district: '',
    city: '',
    pincode: '',
    alternativePhone: '',
    altOtpVerified: false,
    bloodGroup: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const validatePincode = useCallback((pincode: string, state: string) => {
    if (!pincode) return null;
    if (pincode.length !== 6) return "Must be 6 digits";
    if (state && PINCODE_PREFIXES[state]) {
      const match = PINCODE_PREFIXES[state].some(p => pincode.startsWith(p));
      if (!match) return `Wrong state for this code`;
    }
    return null;
  }, []);

  const updateForm = useCallback((updates: Partial<PersonalFormState>) => {
    // Age is a derived field (from DOB). We prevent direct updates to it
    // so autofill or rogue onChange events cannot overwrite the calculation.
    const { age: _ignored, ...cleanUpdates } = updates;

    setForm(prev => {
      const next = { ...prev, ...cleanUpdates };

      // Sanitization
      if (updates.fullName !== undefined) next.fullName = updates.fullName.replace(/[^a-zA-Z\s]/g, '');
      if (updates.pincode !== undefined) next.pincode = updates.pincode.replace(/[^0-9]/g, '');
      if (updates.email !== undefined) next.email = updates.email.trim().toLowerCase();

      // DOB is now stored as ISO ("YYYY-MM-DD"). Whenever it changes, the
      // age field is recomputed automatically — `age` is read-only in the UI.
      if (updates.dob !== undefined) {
        next.dob = normalizeDob(updates.dob);
        const computed = calcAgeFromDob(next.dob);
        next.age = Number.isFinite(computed) && computed > 0 ? String(computed) : '';

        setErrors(prevErrors => {
          const { dob: _d, age: _a, ...rest } = prevErrors;
          if (!next.dob) {
            return { ...rest, dob: 'Required', age: 'Required' };
          }
          if (!Number.isFinite(computed)) {
            return { ...rest, dob: 'Invalid date of birth' };
          }
          if (computed < MIN_RIDER_AGE) {
            return { ...rest, dob: `Must be ${MIN_RIDER_AGE}+`, age: `Must be ${MIN_RIDER_AGE}+` };
          }
          if (computed > MAX_RIDER_AGE) {
            return { ...rest, dob: 'Invalid date of birth' };
          }
          return rest;
        });
      }

      // Real-time Email Validation
      if (updates.email !== undefined) {
        const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email);
        if (!isValid) {
          setErrors(prev => ({ ...prev, email: "Invalid Email Address" }));
        } else {
          setErrors(prev => { const { email, ...rest } = prev; return rest; });
        }
      }

      // Clear inline error highlights as the user fills required fields.
      if (updates.fullName !== undefined && next.fullName.length >= 3) {
        setErrors(prev => { const { fullName, ...rest } = prev; return rest; });
      }
      if (updates.gender !== undefined && next.gender) {
        setErrors(prev => { const { gender, ...rest } = prev; return rest; });
      }
      if (updates.profilePhoto !== undefined && next.profilePhoto) {
        setErrors(prev => { const { profilePhoto, ...rest } = prev; return rest; });
      }
      if (updates.alternativePhone !== undefined && next.alternativePhone.length === 10) {
        setErrors(prev => { const { alternativePhone, ...rest } = prev; return rest; });
      }
      if (updates.altOtpVerified) {
        setErrors(prev => { const { alternativePhone, ...rest } = prev; return rest; });
      }
      if (updates.address !== undefined && next.address) {
        setErrors(prev => { const { address, ...rest } = prev; return rest; });
      }
      if (updates.city !== undefined && next.city) {
        setErrors(prev => { const { city, ...rest } = prev; return rest; });
      }
      if (updates.state !== undefined && next.state) {
        setErrors(prev => { const { state, ...rest } = prev; return rest; });
      }

      // Side-effect: Clear pincode error if state changes and matches
      if (updates.state || updates.pincode) {
        const pinError = validatePincode(next.pincode, next.state);
        setErrors(prevErrors => {
          const { pincode: _, ...rest } = prevErrors;
          return pinError ? { ...rest, pincode: pinError } : rest;
        });
      }

      return next;
    });
  }, [validatePincode]);

  const validate = useCallback(() => {
    const newErrors: Record<string, string> = {};

    // Required-field highlighting: every empty required field gets flagged
    // so the UI can render its red-border / error-text state on Save.
    if (!form.profilePhoto) newErrors.profilePhoto = "Required";
    if (!form.fullName) newErrors.fullName = "Required";
    else if (form.fullName.length < 3) newErrors.fullName = "Invalid Name";

    if (!form.email) newErrors.email = "Required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) newErrors.email = "Invalid Email Address";

    if (!form.dob) newErrors.dob = "Required";
    else {
      const computed = calcAgeFromDob(form.dob);
      if (!Number.isFinite(computed)) newErrors.dob = "Invalid date of birth";
      else if (computed < MIN_RIDER_AGE) newErrors.dob = `Must be ${MIN_RIDER_AGE}+`;
      else if (computed > MAX_RIDER_AGE) newErrors.dob = "Invalid date of birth";
    }

    if (!form.age) newErrors.age = "Required";
    else if (parseInt(form.age, 10) < MIN_RIDER_AGE) newErrors.age = `Must be ${MIN_RIDER_AGE}+`;

    if (!form.gender) newErrors.gender = "Required";
    if (!form.bloodGroup) newErrors.bloodGroup = "Required";

    if (!form.alternativePhone) newErrors.alternativePhone = "Required";
    else if (form.alternativePhone.length !== 10) newErrors.alternativePhone = "Enter a 10-digit number";
    else if (!form.altOtpVerified) newErrors.alternativePhone = "Verify with OTP";

    if (!form.address) newErrors.address = "Required";
    if (!form.city) newErrors.city = "Required";
    if (!form.state) newErrors.state = "Required";

    const pinErr = validatePincode(form.pincode, form.state);
    if (pinErr) newErrors.pincode = pinErr;
    else if (!form.pincode) newErrors.pincode = "Required";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [form, validatePincode]);

  const loadData = useCallback(async () => {
    // 1. Load from local cache for immediate feedback
    const savedData = await AsyncStorage.getItem('@personal_data');
    if (savedData) {
      const parsed = JSON.parse(savedData);
      if (parsed.dob) {
        const iso = normalizeDob(parsed.dob);
        parsed.dob = iso;
        const computed = calcAgeFromDob(iso);
        parsed.age = Number.isFinite(computed) && computed > 0 ? String(computed) : '';
      }
      setForm(prev => ({ ...prev, ...parsed }));
    }

    // 2. Fetch from Backend to ensure fresh data
    try {
      const { riderService } = await import('@/services/api/features/rider');
      const profile = await riderService.getProfile();
      if (profile) {
        setForm(prev => {
          const updates: Partial<PersonalFormState> = {
            fullName: profile.name ?? prev.fullName,
            email: profile.email ?? prev.email,
            gender: (profile.gender as any) ?? prev.gender,
            dob: profile.dateOfBirth ?? prev.dob,
          };
          
          if (updates.dob) {
            updates.dob = normalizeDob(updates.dob);
            const computed = calcAgeFromDob(updates.dob);
            updates.age = Number.isFinite(computed) && computed > 0 ? String(computed) : '';
          }
          
          return { ...prev, ...updates };
        });
        
        if (profile.name) await updateRiderName(profile.name);
        if (profile.profileImage) {
          setForm(prev => ({ ...prev, profilePhoto: profile.profileImage }));
          await setProfileImage(profile.profileImage);
        }
      }
    } catch (e) {
      console.log('[usePersonalForm] Optional profile fetch skipped or failed');
    }

    const savedPhoto = await AsyncStorage.getItem('@kyc_profile_photo');
    if (savedPhoto) setForm(prev => ({ ...prev, profilePhoto: savedPhoto }));
  }, [updateRiderName, setProfileImage]);

  /**
   * Persist the personal section.
   *
   * Contract:
   *   1. The local AsyncStorage write to `@personal_data` ALWAYS runs first
   *      and is wrapped in try/catch so nothing else can prevent it.
   *      ReviewScreen reads this key to mark the "Personal" step as
   *      complete, so this guarantees progress moves forward whenever Save
   *      is tapped.
   *   2. The user-context sync and the server POST are best-effort and
   *      isolated — if any of them fail the local save still stands.
   *   3. Returns true on a clean (validated) save, false otherwise. The
   *      caller can use that to decide UX feedback (success vs. warning),
   *      but the data is persisted either way.
   */
  const saveData = useCallback(async () => {
    console.log('[usePersonalForm] saveData() called.');

    // 1. Validate first so we know what `completed` should be. validate()
    //    also populates the `errors` state so the UI highlights any issues.
    let isClean = false;
    try {
      isClean = validate();
      console.log('[usePersonalForm] validate() returned:', isClean);
    } catch (e) {
      console.warn('[usePersonalForm] validate threw:', (e as Error)?.message);
    }

    // 2. Single AsyncStorage write with the correct `completed` flag.
    //    ReviewScreen reads this key and uses parsed.completed to mark the
    //    "Personal Information" step as Verified.
    const payload = JSON.stringify({ ...form, completed: isClean });
    try {
      await AsyncStorage.setItem('@personal_data', payload);
      console.log('[usePersonalForm] @personal_data written. completed =', isClean);
      // Read it back as a sanity check so we can prove the write hit storage.
      const verify = await AsyncStorage.getItem('@personal_data');
      const verifyParsed = verify ? JSON.parse(verify) : null;
      console.log('[usePersonalForm] read-back completed flag:', verifyParsed?.completed);
    } catch (e) {
      console.warn('[usePersonalForm] AsyncStorage write failed:', (e as Error)?.message);
    }

    // 4. Sync UserContext — best effort. These helpers swallow their own
    //    errors and only touch local storage keys (@rider_name,
    //    @profile_image, @kyc_profile_photo) — they don't make API calls.
    try {
      if (form.fullName) await updateRiderName(form.fullName);
      if (form.profilePhoto) await setProfileImage(form.profilePhoto);
    } catch (e) {
      console.warn('[usePersonalForm] UserContext sync failed:', (e as Error)?.message);
    }

    // 5. Server-side persistence — DELIBERATELY DISABLED.
    //
    //    Calling kycService.setPersonal() / kycService.setDocuments() /
    //    uploadKycDocument() ultimately triggers an authenticated request to
    //    /api/v1/rider/profile. The login flow uses a local-only token
    //    ("local-<ts>") that the real backend rejects with 401, which makes
    //    apiClient's response interceptor invoke `await logout()` — and
    //    `logout()` runs `AsyncStorage.multiRemove([...PURGE_KEYS])`,
    //    wiping our just-written `@personal_data` along with everything
    //    else. That's why the Review screen kept seeing the key as null
    //    even though our read-back logged it as written successfully.
    //
    //    Until a real auth token is in place, we skip these calls entirely.
    //    The data is fully persisted via the AsyncStorage write above and
    //    ReviewScreen reads it back correctly.
    if (isClean && false) {
      // intentionally unreachable — preserved as a reference for when the
      // real backend becomes the source of truth.
    }
    
    return isClean;
  }, [form, validate, updateRiderName, setProfileImage]);

  return { form, errors, updateForm, validate, loadData, saveData };
};
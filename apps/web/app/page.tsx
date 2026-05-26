'use client';

import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  type Appointment,
  type AvailabilitySlot,
  type CurrentUser,
  type Doctor,
  type Specialization,
  apiBaseUrl,
  bookAppointment,
  getMe,
  listAppointments,
  listAvailability,
  listDoctors,
  listSpecializations,
  updateDoctorAvailability,
  updateDoctorProfile
} from '../lib/api';

const demoSpecializations: Specialization[] = [
  {
    id: 'general-medicine',
    name: 'General Medicine',
    slug: 'general-medicine',
    description: 'Everyday care, coughs, fever, and prevention.'
  },
  {
    id: 'cardiology',
    name: 'Cardiology',
    slug: 'cardiology',
    description: 'Heart health, blood pressure, and chest pain follow-up.'
  },
  {
    id: 'dermatology',
    name: 'Dermatology',
    slug: 'dermatology',
    description: 'Acne, rashes, allergy-related concerns, and skincare.'
  }
];

const demoDoctors: Doctor[] = [
  {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb9',
    display_name: 'Dr. Y Cella',
    bio: 'UP physician providing warm virtual primary care and practical follow-up guidance.',
    profile_photo_url: null,
    years_experience: 6,
    consultation_fee_cents: 120000,
    timezone: 'Asia/Manila',
    specializations: [demoSpecializations[0]]
  },
  {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
    display_name: 'Dr. Elena Santos',
    bio: 'Board-certified family physician focused on primary care, fever, cough, and preventive health.',
    profile_photo_url: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2',
    years_experience: 12,
    consultation_fee_cents: 150000,
    timezone: 'Asia/Manila',
    specializations: [demoSpecializations[0]]
  },
  {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
    display_name: 'Dr. Marco Reyes',
    bio: 'Cardiologist managing chest pain, hypertension, and heart-health follow-up consultations.',
    profile_photo_url: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d',
    years_experience: 15,
    consultation_fee_cents: 250000,
    timezone: 'Asia/Manila',
    specializations: [demoSpecializations[1]]
  },
  {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3',
    display_name: 'Dr. Liza Cruz',
    bio: 'Dermatologist supporting acne, rashes, allergy-related skin concerns, and follow-up skin care.',
    profile_photo_url: 'https://images.unsplash.com/photo-1594824476967-48c8b964273f',
    years_experience: 9,
    consultation_fee_cents: 180000,
    timezone: 'Asia/Manila',
    specializations: [demoSpecializations[2]]
  }
];

const demoAppointments: Appointment[] = [
  {
    id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
    status: 'confirmed',
    starts_at: '2026-05-28T01:00:00.000Z',
    ends_at: '2026-05-28T01:30:00.000Z',
    patient_name: 'Maria Dela Cruz',
    doctor_name: 'Dr. Elena Santos',
    doctor_id: demoDoctors[1].id,
    patient_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
  },
  {
    id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2',
    status: 'requested',
    starts_at: '2026-05-29T02:00:00.000Z',
    ends_at: '2026-05-29T02:30:00.000Z',
    patient_name: 'Juan Garcia',
    doctor_name: 'Dr. Marco Reyes',
    doctor_id: demoDoctors[2].id,
    patient_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2'
  }
];

type PatientProfile = {
  fullName: string;
  birthday: string;
  weight: string;
  height: string;
  profilePhotoUrl: string;
  phone: string;
  medicalHistory: string;
};

const emptyPatientProfile: PatientProfile = {
  fullName: '',
  birthday: '',
  weight: '',
  height: '',
  profilePhotoUrl: '',
  phone: '',
  medicalHistory: ''
};

const defaultRules = [
  { weekday: 2, startsAt: '09:00', endsAt: '12:00', slotMinutes: 30, timezone: 'Asia/Manila', isActive: true },
  { weekday: 4, startsAt: '14:00', endsAt: '17:00', slotMinutes: 30, timezone: 'Asia/Manila', isActive: true }
];

function currency(cents: number | null) {
  if (cents === null) {
    return 'Fee TBA';
  }

  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0
  }).format(cents / 100);
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  }).format(new Date(value));
}

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('');
}

function emailInitial(email: string) {
  return email.trim().charAt(0).toUpperCase() || 'D';
}

function isPatientProfileComplete(profile: PatientProfile) {
  return Boolean(
    profile.fullName.trim() &&
      profile.birthday &&
      profile.weight &&
      profile.height &&
      profile.phone.trim() &&
      profile.medicalHistory.trim()
  );
}

function nextAvailabilityWindow() {
  const from = new Date();
  const to = new Date(from);
  to.setUTCDate(to.getUTCDate() + 14);
  return { from, to };
}

function buildDemoSlots() {
  const base = new Date();
  base.setUTCDate(base.getUTCDate() + 1);
  base.setUTCHours(1, 0, 0, 0);

  return Array.from({ length: 6 }, (_, index) => {
    const startsAt = new Date(base.getTime() + index * 90 * 60_000);
    const endsAt = new Date(startsAt.getTime() + 30 * 60_000);
    return {
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString()
    };
  });
}

export default function Home() {
  const router = useRouter();
  const [specializations, setSpecializations] = useState<Specialization[]>(demoSpecializations);
  const [doctors, setDoctors] = useState<Doctor[]>(demoDoctors);
  const [appointments, setAppointments] = useState<Appointment[]>(demoAppointments);
  const [slots, setSlots] = useState<AvailabilitySlot[]>(buildDemoSlots);
  const [selectedSpecialization, setSelectedSpecialization] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState(demoDoctors[0].id);
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(null);
  const [concern, setConcern] = useState('Light fever and sore throat since yesterday.');
  const [accessToken, setAccessToken] = useState('');
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [apiState, setApiState] = useState<'connecting' | 'live' | 'demo'>('connecting');
  const [notice, setNotice] = useState('Checking your Doki session...');
  const [isBooking, setIsBooking] = useState(false);
  const [isSavingDoctor, setIsSavingDoctor] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [showWelcomeBanner, setShowWelcomeBanner] = useState(false);
  const [patientProfile, setPatientProfile] = useState<PatientProfile>(emptyPatientProfile);
  const [doctorForm, setDoctorForm] = useState({
    displayName: 'Dr. Y Cella',
    bio: 'UP physician providing warm virtual primary care and practical follow-up guidance.',
    yearsExperience: 6,
    consultationFee: 1200,
    specializationId: demoSpecializations[0].id,
    isAcceptingPatients: true
  });

  useEffect(() => {
    const savedToken = window.localStorage.getItem('doki_access_token') ?? '';
    const savedProfile = window.localStorage.getItem('doki_patient_profile');
    if (!savedToken) {
      setNotice('Please sign in to open your Doki workspace.');
      return;
    }

    if (savedProfile) {
      setPatientProfile({ ...emptyPatientProfile, ...JSON.parse(savedProfile) });
    }
    setShowWelcomeBanner(window.localStorage.getItem('doki_show_profile_prompt') === 'true');
    setAccessToken(savedToken);
  }, []);

  useEffect(() => {
    let ignore = false;

    async function loadSession() {
      if (!accessToken) {
        return;
      }

      if (accessToken.startsWith('doki_demo_') || accessToken.startsWith('doki_patient_demo_')) {
        const savedUser = window.localStorage.getItem('doki_demo_user');
        const demoUser = savedUser
          ? JSON.parse(savedUser)
          : {
              id: 'local-patient',
              email: 'yanni@email.com',
              role: 'patient',
              status: 'active',
              profile_id: null,
              display_name: null,
              profile_photo_url: null,
              timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
            };

        if (!ignore) {
          setCurrentUser(demoUser);
          setApiState('demo');
          setNotice(`Signed in as ${demoUser.email} (${demoUser.role}).`);
        }
        return;
      }

      try {
        const me = await getMe(accessToken);
        if (ignore) {
          return;
        }

        setCurrentUser(me);
        setApiState('live');
        setNotice(`Signed in as ${me.email} (${me.role}).`);
        setDoctorForm((form) => ({
          ...form,
          displayName: me.display_name ?? form.displayName
        }));
      } catch {
        if (ignore) {
          return;
        }

        window.localStorage.removeItem('doki_access_token');
        window.localStorage.removeItem('doki_refresh_token');
        window.localStorage.removeItem('doki_user_role');
        setAccessToken('');
        setCurrentUser(null);
        setApiState('demo');
        setNotice('Your session expired. Please sign in again.');
      }
    }

    loadSession();
    return () => {
      ignore = true;
    };
  }, [accessToken]);

  useEffect(() => {
    let ignore = false;

    async function loadCatalog() {
      try {
        const [specializationResult, doctorResult] = await Promise.all([
          listSpecializations(),
          listDoctors({
            specializationSlug: selectedSpecialization === 'all' ? undefined : selectedSpecialization,
            q: search.trim() || undefined
          })
        ]);

        if (ignore) {
          return;
        }

        setSpecializations(specializationResult);
        setDoctors(doctorResult);
        setDoctorForm((form) => {
          if (specializationResult.some((specialization) => specialization.id === form.specializationId)) {
            return form;
          }

          const primarySpecialization = specializationResult.find(
            (specialization) => specialization.slug === 'general-medicine'
          ) ?? specializationResult[0];

          return primarySpecialization ? { ...form, specializationId: primarySpecialization.id } : form;
        });
        if (doctorResult.length) {
          setSelectedDoctorId((currentDoctorId) =>
            doctorResult.some((doctor) => doctor.id === currentDoctorId) ? currentDoctorId : doctorResult[0].id
          );
        }
      } catch {
        if (ignore) {
          return;
        }

        const loweredSearch = search.trim().toLowerCase();
        const filteredDemoDoctors = demoDoctors.filter((doctor) => {
          const matchesSpecialization =
            selectedSpecialization === 'all' ||
            doctor.specializations.some((specialization) => specialization.slug === selectedSpecialization);
          const matchesSearch =
            !loweredSearch ||
            doctor.display_name.toLowerCase().includes(loweredSearch) ||
            (doctor.bio ?? '').toLowerCase().includes(loweredSearch);
          return matchesSpecialization && matchesSearch;
        });

        setSpecializations(demoSpecializations);
        setDoctors(filteredDemoDoctors);
        setDoctorForm((form) => {
          if (demoSpecializations.some((specialization) => specialization.id === form.specializationId)) {
            return form;
          }
          return { ...form, specializationId: demoSpecializations[0].id };
        });
        setNotice(`API unavailable at ${apiBaseUrl}; showing seeded demo data.`);
        if (filteredDemoDoctors.length) {
          setSelectedDoctorId((currentDoctorId) =>
            filteredDemoDoctors.some((doctor) => doctor.id === currentDoctorId)
              ? currentDoctorId
              : filteredDemoDoctors[0].id
          );
        }
      }
    }

    loadCatalog();
    return () => {
      ignore = true;
    };
  }, [search, selectedSpecialization]);

  useEffect(() => {
    let ignore = false;
    const selectedDoctor = doctors.find((doctor) => doctor.id === selectedDoctorId);

    if (!selectedDoctor) {
      setSlots([]);
      return;
    }

    async function loadAvailability() {
      const { from, to } = nextAvailabilityWindow();

      if (apiState !== 'live') {
        setSlots(buildDemoSlots());
        setSelectedSlot(null);
        return;
      }

      try {
        const result = await listAvailability(selectedDoctorId, from, to);
        if (!ignore) {
          setSlots(result.slice(0, 8));
          setSelectedSlot(null);
        }
      } catch {
        if (!ignore) {
          setSlots(buildDemoSlots());
          setSelectedSlot(null);
          setNotice('Doctor availability could not load; showing sample openings.');
        }
      }
    }

    loadAvailability();
    return () => {
      ignore = true;
    };
  }, [apiState, doctors, selectedDoctorId]);

  useEffect(() => {
    let ignore = false;

    async function loadAppointments() {
      if (!accessToken || apiState !== 'live') {
        setAppointments(demoAppointments);
        return;
      }

      try {
        const result = await listAppointments(accessToken);
        if (!ignore) {
          setAppointments(result);
        }
      } catch {
        if (!ignore) {
          setAppointments(demoAppointments);
          setNotice('Appointments could not load; showing sample schedule.');
        }
      }
    }

    loadAppointments();
    return () => {
      ignore = true;
    };
  }, [accessToken, apiState]);

  const selectedDoctor = useMemo(
    () => doctors.find((doctor) => doctor.id === selectedDoctorId) ?? doctors[0],
    [doctors, selectedDoctorId]
  );

  const confirmedCount = appointments.filter((appointment) => appointment.status === 'confirmed').length;
  const requestedCount = appointments.filter((appointment) => appointment.status === 'requested').length;
  const isPatient = currentUser?.role === 'patient';
  const isDoctor = currentUser?.role === 'doctor';
  const profileComplete = isPatient ? isPatientProfileComplete(patientProfile) : true;

  function logout() {
    window.localStorage.removeItem('doki_access_token');
    window.localStorage.removeItem('doki_refresh_token');
    window.localStorage.removeItem('doki_user_role');
    window.localStorage.removeItem('doki_demo_user');
    window.localStorage.removeItem('doki_show_profile_prompt');
    router.push('/login');
  }

  function openProfileModal() {
    setIsProfileMenuOpen(false);
    setIsProfileModalOpen(true);
  }

  function savePatientProfile(form?: HTMLFormElement) {
    const formData = form ? new FormData(form) : null;
    const fieldValue = (key: keyof PatientProfile) => String(formData?.get(key) ?? patientProfile[key] ?? '');
    const nextProfile = {
      ...patientProfile,
      fullName: fieldValue('fullName').trim(),
      birthday: fieldValue('birthday'),
      weight: fieldValue('weight'),
      height: fieldValue('height'),
      phone: fieldValue('phone').trim(),
      medicalHistory: fieldValue('medicalHistory').trim()
    };

    setPatientProfile(nextProfile);
    window.localStorage.setItem('doki_patient_profile', JSON.stringify(nextProfile));

    if (isPatientProfileComplete(nextProfile)) {
      setCurrentUser((user) =>
        user
          ? {
              ...user,
              display_name: nextProfile.fullName,
              profile_photo_url: nextProfile.profilePhotoUrl || user.profile_photo_url,
              profile_id: user.profile_id ?? 'local-patient-profile'
            }
          : user
      );
      window.localStorage.removeItem('doki_show_profile_prompt');
      setShowWelcomeBanner(false);
      setNotice('Profile complete. You can book your first Doki session.');
      setIsProfileModalOpen(false);
    } else {
      setNotice('Almost there. Complete all required profile fields to book your first session.');
    }
  }

  async function submitBooking() {
    if (!selectedDoctor || !selectedSlot) {
      setNotice('Choose a doctor and time before booking.');
      return;
    }

    if (!accessToken || !isPatient) {
      setNotice('Only patient accounts can book appointments.');
      return;
    }

    if (!profileComplete) {
      setShowWelcomeBanner(true);
      setIsProfileModalOpen(true);
      setNotice('Complete your patient profile before booking your first session.');
      return;
    }

    setIsBooking(true);
    try {
      await bookAppointment(accessToken, {
        doctorId: selectedDoctor.id,
        startsAt: selectedSlot.startsAt,
        endsAt: selectedSlot.endsAt,
        concern
      });
      const freshAppointments = await listAppointments(accessToken);
      setAppointments(freshAppointments);
      setNotice('Appointment confirmed and saved to the backend.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Unable to book this appointment.');
    } finally {
      setIsBooking(false);
    }
  }

  async function saveDoctorWorkspace() {
    if (!accessToken || !isDoctor) {
      setNotice('Only doctor accounts can update doctor settings.');
      return;
    }

    setIsSavingDoctor(true);
    try {
      await updateDoctorProfile(accessToken, {
        displayName: doctorForm.displayName,
        bio: doctorForm.bio,
        yearsExperience: doctorForm.yearsExperience,
        consultationFeeCents: doctorForm.consultationFee * 100,
        timezone: 'Asia/Manila',
        isAcceptingPatients: doctorForm.isAcceptingPatients,
        specializationIds: [doctorForm.specializationId]
      });
      await updateDoctorAvailability(accessToken, defaultRules);
      const [freshDoctors, freshAppointments] = await Promise.all([
        listDoctors({}),
        listAppointments(accessToken)
      ]);
      setDoctors(freshDoctors);
      setAppointments(freshAppointments);
      setNotice('Doctor profile and availability saved.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Unable to update doctor settings.');
    } finally {
      setIsSavingDoctor(false);
    }
  }

  if (!accessToken || !currentUser) {
    return (
      <main className="login-required">
        <section>
          <a className="brand" href="/" aria-label="Doki home">
            <span className="brand-mark">D</span>
            <span>Doki</span>
          </a>
          <img src="/images/doki-mascot.png" alt="Doki, a friendly baby chevrotain mascot" />
          <h1>Your Doki workspace starts with Google sign-in.</h1>
          <p>{notice}</p>
          <a className="primary-action" href="/login">Go to login</a>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <section className="hero-band">
        <nav className="topbar" aria-label="Primary">
          <a className="brand" href="#top" aria-label="Doki home">
            <span className="brand-mark">D</span>
            <span>Doki</span>
          </a>
          <div className="nav-cluster">
            <div className="nav-actions">
              <a href="#doctors">Doctors</a>
              <a href="#schedule">Schedule</a>
              <a href="#workspace">{isDoctor ? 'Doctor tools' : 'Book'}</a>
            </div>
            <div className="profile-menu-wrap">
              <button
                className="profile-avatar"
                type="button"
                onClick={() => setIsProfileMenuOpen((isOpen) => !isOpen)}
                aria-haspopup="menu"
                aria-expanded={isProfileMenuOpen}
                aria-label="Open profile menu"
              >
                {currentUser.profile_photo_url || patientProfile.profilePhotoUrl ? (
                  <img src={currentUser.profile_photo_url || patientProfile.profilePhotoUrl} alt="" />
                ) : (
                  <span>{emailInitial(currentUser.email)}</span>
                )}
              </button>
              {isProfileMenuOpen ? (
                <div className="profile-dropdown" role="menu">
                  <button type="button" role="menuitem" onClick={openProfileModal}>
                    <span>Profile</span>
                    {!profileComplete ? <span className="attention-dot" aria-label="Incomplete profile" /> : null}
                  </button>
                  <button type="button" role="menuitem" onClick={() => setIsProfileMenuOpen(false)}>
                    Settings
                  </button>
                  <button type="button" role="menuitem" onClick={logout}>
                    Logout
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </nav>

        {showWelcomeBanner && !profileComplete ? (
          <div className="onboarding-banner" role="status">
            <span>🌿</span>
            <p>Welcome to Doki! Please complete your profile to book your first session.</p>
            <button type="button" onClick={openProfileModal}>
              Complete profile
            </button>
          </div>
        ) : null}

        <div className="hero-grid" id="top">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className={apiState === 'live' ? 'signal live' : 'signal'} />
              {notice}
            </div>
            <h1>{isDoctor ? 'Doki keeps your clinic day gently organized.' : 'Doki keeps telehealth calm, warm, and close at hand.'}</h1>
            <p>
              {isDoctor
                ? 'Review patient appointments, refresh your public profile, and publish availability from one soft workspace.'
                : 'Search specialists, review open slots, and book a consultation through the completed backend API.'}
            </p>
            <div className="hero-actions">
              <a className="primary-action" href="#workspace">{isDoctor ? 'Open tools' : 'Start booking'}</a>
              <a className="secondary-action" href="#doctors">Browse care</a>
            </div>
          </div>

          <div className="mascot-panel" aria-label="Doki mascot">
            <img src="/images/doki-mascot.png" alt="Doki, a friendly baby chevrotain mascot" />
            <div className="mascot-note">
              <span>{currentUser.role}</span>
              <strong>{currentUser.display_name ?? currentUser.email}</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="metrics-strip" aria-label="Care status">
        <article>
          <span>Active doctors</span>
          <strong>{doctors.length}</strong>
        </article>
        <article>
          <span>Confirmed visits</span>
          <strong>{confirmedCount}</strong>
        </article>
        <article>
          <span>Requests waiting</span>
          <strong>{requestedCount}</strong>
        </article>
        <article>
          <span>Signed in as</span>
          <strong>{currentUser.role}</strong>
        </article>
      </section>

      <section className="workspace-grid">
        <aside className="filters-panel" id="doctors">
          <div className="section-heading">
            <span>Find care</span>
            <h2>Match with the right doctor</h2>
          </div>

          <label className="field-label" htmlFor="search">
            Search
          </label>
          <div className="search-box">
            <span aria-hidden="true">⌕</span>
            <input
              id="search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name, condition, specialty"
            />
          </div>

          <div className="specialty-list" aria-label="Specialty filters">
            <button
              className={selectedSpecialization === 'all' ? 'active' : ''}
              type="button"
              onClick={() => setSelectedSpecialization('all')}
            >
              All care
            </button>
            {specializations.map((specialization) => (
              <button
                className={selectedSpecialization === specialization.slug ? 'active' : ''}
                key={specialization.id}
                type="button"
                onClick={() => setSelectedSpecialization(specialization.slug)}
              >
                {specialization.name}
              </button>
            ))}
          </div>
        </aside>

        <section className="doctor-results" aria-label="Doctors">
          {doctors.length === 0 ? (
            <div className="empty-state">
              <h2>No doctors found</h2>
              <p>Try another specialty or search term.</p>
            </div>
          ) : (
            doctors.map((doctor) => (
              <button
                className={`doctor-card ${selectedDoctorId === doctor.id ? 'selected' : ''}`}
                key={doctor.id}
                type="button"
                onClick={() => setSelectedDoctorId(doctor.id)}
              >
                <span className="doctor-photo">
                  {doctor.profile_photo_url ? (
                    <img src={doctor.profile_photo_url} alt="" />
                  ) : (
                    <span>{initials(doctor.display_name)}</span>
                  )}
                </span>
                <span className="doctor-info">
                  <span className="doctor-title">
                    <strong>{doctor.display_name}</strong>
                    <span>{currency(doctor.consultation_fee_cents)}</span>
                  </span>
                  <span>{doctor.bio}</span>
                  <span className="doctor-meta">
                    <span>{doctor.years_experience ?? 0}+ years</span>
                    <span>{doctor.timezone ?? 'Local time'}</span>
                  </span>
                  <span className="tag-row">
                    {doctor.specializations.map((specialization) => (
                      <span key={specialization.id}>{specialization.name}</span>
                    ))}
                  </span>
                </span>
              </button>
            ))
          )}
        </section>

        <aside className="booking-panel" id="workspace">
          {isPatient ? (
            <>
              <div className="section-heading">
                <span>Book gently</span>
                <h2>{selectedDoctor ? selectedDoctor.display_name : 'Choose a doctor'}</h2>
              </div>

              <div className="slot-grid" aria-label="Available appointment times">
                {slots.map((slot) => (
                  <button
                    className={selectedSlot?.startsAt === slot.startsAt ? 'selected' : ''}
                    key={`${slot.startsAt}-${slot.endsAt}`}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                  >
                    <span>{formatDateTime(slot.startsAt)}</span>
                    <small>30 min</small>
                  </button>
                ))}
              </div>

              <label className="field-label" htmlFor="concern">
                Concern
              </label>
              <textarea
                id="concern"
                value={concern}
                onChange={(event) => setConcern(event.target.value)}
                rows={5}
              />

              <button className="booking-button" type="button" onClick={submitBooking} disabled={isBooking}>
                {isBooking ? 'Sending request...' : 'Request appointment'}
              </button>
            </>
          ) : (
            <>
              <div className="section-heading">
                <span>Doctor tools</span>
                <h2>Profile and availability</h2>
              </div>

              <label className="field-label" htmlFor="doctor-name">Display name</label>
              <input
                id="doctor-name"
                value={doctorForm.displayName}
                onChange={(event) => setDoctorForm({ ...doctorForm, displayName: event.target.value })}
              />

              <label className="field-label" htmlFor="doctor-bio">Bio</label>
              <textarea
                id="doctor-bio"
                value={doctorForm.bio}
                onChange={(event) => setDoctorForm({ ...doctorForm, bio: event.target.value })}
                rows={4}
              />

              <div className="form-pair">
                <label>
                  <span className="field-label">Years</span>
                  <input
                    type="number"
                    min={0}
                    value={doctorForm.yearsExperience}
                    onChange={(event) =>
                      setDoctorForm({ ...doctorForm, yearsExperience: Number(event.target.value) })
                    }
                  />
                </label>
                <label>
                  <span className="field-label">Fee PHP</span>
                  <input
                    type="number"
                    min={0}
                    value={doctorForm.consultationFee}
                    onChange={(event) =>
                      setDoctorForm({ ...doctorForm, consultationFee: Number(event.target.value) })
                    }
                  />
                </label>
              </div>

              <label className="field-label" htmlFor="specialization">Specialization</label>
              <select
                id="specialization"
                value={doctorForm.specializationId}
                onChange={(event) => setDoctorForm({ ...doctorForm, specializationId: event.target.value })}
              >
                {specializations.map((specialization) => (
                  <option key={specialization.id} value={specialization.id}>
                    {specialization.name}
                  </option>
                ))}
              </select>

              <label className="toggle-row">
                <input
                  type="checkbox"
                  checked={doctorForm.isAcceptingPatients}
                  onChange={(event) =>
                    setDoctorForm({ ...doctorForm, isAcceptingPatients: event.target.checked })
                  }
                />
                <span>Accepting patients</span>
              </label>

              <div className="availability-preview">
                <strong>Availability to publish</strong>
                <span>Tue 9:00 AM-12:00 PM</span>
                <span>Thu 2:00 PM-5:00 PM</span>
              </div>

              <button className="booking-button" type="button" onClick={saveDoctorWorkspace} disabled={isSavingDoctor}>
                {isSavingDoctor ? 'Saving...' : 'Save doctor settings'}
              </button>
            </>
          )}
        </aside>
      </section>

      <section className="schedule-band" id="schedule">
        <div className="section-heading">
          <span>Schedule</span>
          <h2>{isDoctor ? 'Patient appointments' : 'Your next visits'}</h2>
        </div>
        <div className="appointment-list">
          {appointments.length === 0 ? (
            <article>
              <div>
                <span className="status-pill">empty</span>
                <h3>No appointments yet</h3>
                <p>{isDoctor ? 'New patient bookings will appear here.' : 'Book a doctor to start your care plan.'}</p>
              </div>
            </article>
          ) : (
            appointments.map((appointment) => (
              <article key={appointment.id}>
                <div>
                  <span className={`status-pill ${appointment.status}`}>{appointment.status}</span>
                  <h3>{appointment.doctor_name}</h3>
                  <p>{appointment.patient_name}</p>
                </div>
                <time dateTime={appointment.starts_at}>{formatDateTime(appointment.starts_at)}</time>
              </article>
            ))
          )}
        </div>
      </section>

      {isProfileModalOpen ? (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setIsProfileModalOpen(false)}>
          <section
            className="profile-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <span className="login-kicker">Patient onboarding</span>
                <h2 id="profile-modal-title">Complete Your Information</h2>
              </div>
              <button className="icon-button" type="button" onClick={() => setIsProfileModalOpen(false)} aria-label="Close">
                x
              </button>
            </div>

            <div className="modal-tabs" role="tablist" aria-label="Profile sections">
              <button className="active" type="button" role="tab" aria-selected="true">
                Complete Your Information
              </button>
            </div>

            <form
              className="profile-form"
              onSubmit={(event: FormEvent<HTMLFormElement>) => {
                event.preventDefault();
                savePatientProfile(event.currentTarget);
              }}
            >
              <label>
                <span className="field-label">Full Name</span>
                <input
                  name="fullName"
                  value={patientProfile.fullName}
                  onChange={(event) => setPatientProfile({ ...patientProfile, fullName: event.target.value })}
                  placeholder="Yanni Cella"
                />
              </label>

              <label>
                <span className="field-label">Birthday</span>
                <input
                  name="birthday"
                  type="date"
                  value={patientProfile.birthday}
                  onChange={(event) => setPatientProfile({ ...patientProfile, birthday: event.target.value })}
                />
              </label>

              <div className="form-pair">
                <label>
                  <span className="field-label">Weight</span>
                  <input
                    name="weight"
                    inputMode="decimal"
                    value={patientProfile.weight}
                    onChange={(event) => setPatientProfile({ ...patientProfile, weight: event.target.value })}
                    placeholder="kg"
                  />
                </label>
                <label>
                  <span className="field-label">Height</span>
                  <input
                    name="height"
                    inputMode="decimal"
                    value={patientProfile.height}
                    onChange={(event) => setPatientProfile({ ...patientProfile, height: event.target.value })}
                    placeholder="cm"
                  />
                </label>
              </div>

              <label>
                <span className="field-label">Profile Picture</span>
                <span className="upload-row">
                  <span>{patientProfile.profilePhotoUrl ? 'Photo ready' : 'Upload photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (!file) {
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () =>
                        setPatientProfile({
                          ...patientProfile,
                          profilePhotoUrl: typeof reader.result === 'string' ? reader.result : ''
                        });
                      reader.readAsDataURL(file);
                    }}
                  />
                </span>
              </label>

              <label>
                <span className="field-label">Contact Details</span>
                <input
                  name="phone"
                  type="tel"
                  value={patientProfile.phone}
                  onChange={(event) => setPatientProfile({ ...patientProfile, phone: event.target.value })}
                  placeholder="+63 900 000 0000"
                />
              </label>

              <label className="profile-form-wide">
                <span className="field-label">Basic Medical History</span>
                <textarea
                  name="medicalHistory"
                  value={patientProfile.medicalHistory}
                  onChange={(event) => setPatientProfile({ ...patientProfile, medicalHistory: event.target.value })}
                  rows={5}
                  placeholder="Allergies, medications, prior diagnoses, or notes your doctor should know."
                />
              </label>

              <div className="modal-actions">
                <button className="secondary-action" type="button" onClick={() => setIsProfileModalOpen(false)}>
                  Later
                </button>
                <button className="booking-button" type="submit">
                  Save profile
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </main>
  );
}

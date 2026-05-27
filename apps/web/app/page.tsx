'use client';

import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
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

type MatchResult = {
  doctor: Doctor;
  reason: string;
  confidence: number;
};

type ChatMessage =
  | {
      id: string;
      sender: 'assistant' | 'user';
      type: 'text';
      text: string;
    }
  | {
      id: string;
      sender: 'assistant';
      type: 'doctor-cards';
      matches: MatchResult[];
    };

type ToastMessage = {
  id: string;
  tone: 'success' | 'info' | 'warning';
  title: string;
  message: string;
};

type WaitingRoomAppointment = {
  id: string;
  status: 'confirmed' | 'updated' | 'cancelled';
  doctorName: string;
  specialty: string;
  startsAt: string;
  endsAt: string;
  joinUrl: string;
};

type MedicalDocument = {
  id: string;
  title: string;
  kind: 'Clinical Note' | 'Prescription' | 'Lab Request';
  issuedAt: string;
  content: string;
};

type PastSession = {
  id: string;
  doctorName: string;
  specialty: string;
  date: string;
  summary: string;
  documents: MedicalDocument[];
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

const demoPastSessions: PastSession[] = [
  {
    id: 'session-001',
    doctorName: 'Dr. Elena Santos',
    specialty: 'General Medicine',
    date: '2026-05-12T02:00:00.000Z',
    summary: 'Follow-up for cough and mild fever. Hydration, rest, and symptom monitoring advised.',
    documents: [
      {
        id: 'doc-001',
        title: 'Visit Summary',
        kind: 'Clinical Note',
        issuedAt: '2026-05-12T02:30:00.000Z',
        content: 'Doki visit summary: mild upper respiratory symptoms. Continue fluids and monitor temperature.'
      },
      {
        id: 'doc-002',
        title: 'Digital Prescription',
        kind: 'Prescription',
        issuedAt: '2026-05-12T02:35:00.000Z',
        content: 'Paracetamol 500mg as needed for fever. Follow label dosing and consult if symptoms worsen.'
      }
    ]
  },
  {
    id: 'session-002',
    doctorName: 'Dr. Liza Cruz',
    specialty: 'Dermatology',
    date: '2026-04-28T06:30:00.000Z',
    summary: 'Reviewed recurring rash and skin sensitivity. Gentle cleanser and topical care recommended.',
    documents: [
      {
        id: 'doc-003',
        title: 'Skin Care Plan',
        kind: 'Clinical Note',
        issuedAt: '2026-04-28T07:00:00.000Z',
        content: 'Avoid harsh products. Apply prescribed topical cream thinly once daily for seven days.'
      }
    ]
  }
];

const symptomSignals = [
  {
    specialization: 'Psychiatry',
    keywords: ['anxious', 'anxiety', 'panic', 'sleep', 'sleeping', 'insomnia', 'stress', 'depressed', 'mental'],
    reason: 'Your symptoms may benefit from mental wellness support.'
  },
  {
    specialization: 'Cardiology',
    keywords: ['chest', 'heart', 'palpitation', 'palpitations', 'blood pressure', 'hypertension', 'dizzy', 'shortness'],
    reason: 'Your symptoms may need heart and blood-pressure focused care.'
  },
  {
    specialization: 'Dermatology',
    keywords: ['rash', 'skin', 'itch', 'itchy', 'acne', 'hives', 'allergy', 'eczema', 'redness'],
    reason: 'Your concern sounds skin-related, so a dermatologist is a strong fit.'
  },
  {
    specialization: 'General Medicine',
    keywords: ['fever', 'cough', 'cold', 'sore throat', 'headache', 'fatigue', 'body pain', 'nausea', 'stomach'],
    reason: 'A general medicine doctor can triage common symptoms and guide next steps.'
  }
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

function buildWaitingRoomAppointments(): WaitingRoomAppointment[] {
  const nearStart = new Date(Date.now() + 12 * 60_000);
  const nearEnd = new Date(nearStart.getTime() + 30 * 60_000);
  const laterStart = new Date();
  laterStart.setHours(16, 30, 0, 0);
  const laterEnd = new Date(laterStart.getTime() + 30 * 60_000);

  return [
    {
      id: 'today-session-001',
      status: 'confirmed',
      doctorName: 'Dr. Elena Santos',
      specialty: 'General Medicine',
      startsAt: nearStart.toISOString(),
      endsAt: nearEnd.toISOString(),
      joinUrl: 'https://meet.jit.si/doki-demo-consultation'
    },
    {
      id: 'today-session-002',
      status: 'confirmed',
      doctorName: 'Dr. Marco Reyes',
      specialty: 'Cardiology',
      startsAt: laterStart.toISOString(),
      endsAt: laterEnd.toISOString(),
      joinUrl: 'https://meet.jit.si/doki-demo-follow-up'
    }
  ];
}

function getDoctorPrimarySpecialization(doctor: Doctor) {
  return doctor.specializations[0]?.name ?? 'General Medicine';
}

function getDoctorSpecializationLabel(doctor: Doctor) {
  return doctor.specializations.map((specialization) => specialization.name).join(', ') || 'General Medicine';
}

function getNextAvailableLabel(doctor: Doctor) {
  const offset = doctor.id.charCodeAt(doctor.id.length - 1) % 6;
  const nextSlot = buildDemoSlots()[offset] ?? buildDemoSlots()[0];
  return formatDateTime(nextSlot.startsAt);
}

function isToday(value: string) {
  const date = new Date(value);
  const today = new Date();
  return date.toDateString() === today.toDateString();
}

function isJoinWindow(appointment: WaitingRoomAppointment) {
  const now = Date.now();
  const startsAt = new Date(appointment.startsAt).getTime();
  const endsAt = new Date(appointment.endsAt).getTime();
  return appointment.status !== 'cancelled' && now >= startsAt - 15 * 60_000 && now <= endsAt;
}

function minutesUntil(value: string) {
  return Math.max(0, Math.ceil((new Date(value).getTime() - Date.now()) / 60_000));
}

function buildDownloadHref(document: MedicalDocument) {
  return `data:text/plain;charset=utf-8,${encodeURIComponent(`${document.title}\n${document.kind}\nIssued ${formatDateTime(document.issuedAt)}\n\n${document.content}`)}`;
}

function matchDoctorsToConcern(doctorPool: Doctor[], input: string): MatchResult[] {
  const loweredInput = input.toLowerCase();
  const hasInput = loweredInput.trim().length > 0;

  return doctorPool
    .map((doctor) => {
      const specializationNames = doctor.specializations.map((specialization) => specialization.name);
      const signal = symptomSignals.find((item) => specializationNames.includes(item.specialization));
      const primarySpecialization = signal?.specialization ?? getDoctorPrimarySpecialization(doctor);
      const keywordHits = signal?.keywords.filter((keyword) => loweredInput.includes(keyword)).length ?? 0;
      const bioHits = hasInput
        ? loweredInput
            .split(/\s+/)
            .filter((term) => term.length > 3 && (doctor.bio ?? '').toLowerCase().includes(term)).length
        : 0;
      const generalCareBoost = specializationNames.includes('General Medicine') ? 1 : 0;
      const score = keywordHits * 3 + bioHits + generalCareBoost;

      return {
        doctor,
        reason:
          signal && keywordHits > 0
            ? signal.reason
            : `${primarySpecialization} is a useful starting point for this concern.`,
        confidence: Math.min(98, 68 + score * 7),
        score
      };
    })
    .sort((a, b) => b.score - a.score || (b.doctor.years_experience ?? 0) - (a.doctor.years_experience ?? 0))
    .slice(0, 3)
    .map(({ score: _score, ...result }) => result);
}

export default function Home() {
  const router = useRouter();
  const chatMessagesRef = useRef<HTMLDivElement | null>(null);
  const [specializations, setSpecializations] = useState<Specialization[]>(demoSpecializations);
  const [doctors, setDoctors] = useState<Doctor[]>(demoDoctors);
  const [appointments, setAppointments] = useState<Appointment[]>(demoAppointments);
  const [slots, setSlots] = useState<AvailabilitySlot[]>(buildDemoSlots);
  const [selectedSpecialization, setSelectedSpecialization] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState(demoDoctors[0].id);
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(null);
  const [concern, setConcern] = useState('Light fever and sore throat since yesterday.');
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isAssistantThinking, setIsAssistantThinking] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [waitingAppointments, setWaitingAppointments] = useState<WaitingRoomAppointment[]>(buildWaitingRoomAppointments);
  const [activeConsultation, setActiveConsultation] = useState<WaitingRoomAppointment | null>(null);
  const [activeDocument, setActiveDocument] = useState<MedicalDocument | null>(demoPastSessions[0].documents[0]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'doki-greeting',
      sender: 'assistant',
      type: 'text',
      text: "Hi! I'm Doki. How are you feeling today? Describe your symptoms or needs, and I'll find the right care for you."
    }
  ]);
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

  useEffect(() => {
    if (!isAssistantOpen) {
      return;
    }

    chatMessagesRef.current?.scrollTo({
      top: chatMessagesRef.current.scrollHeight,
      behavior: 'smooth'
    });
  }, [chatMessages, isAssistantOpen, isAssistantThinking]);

  const selectedDoctor = useMemo(
    () => doctors.find((doctor) => doctor.id === selectedDoctorId) ?? doctors[0],
    [doctors, selectedDoctorId]
  );

  const confirmedCount = appointments.filter((appointment) => appointment.status === 'confirmed').length;
  const requestedCount = appointments.filter((appointment) => appointment.status === 'requested').length;
  const isPatient = currentUser?.role === 'patient';
  const isDoctor = currentUser?.role === 'doctor';
  const profileComplete = isPatient ? isPatientProfileComplete(patientProfile) : true;
  const todaysAppointments = waitingAppointments.filter((appointment) => isToday(appointment.startsAt));

  function addToast(input: Omit<ToastMessage, 'id'>) {
    const id = `toast-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    setToasts((messages) => [...messages, { id, ...input }]);
    window.setTimeout(() => {
      setToasts((messages) => messages.filter((message) => message.id !== id));
    }, 5200);
  }

  useEffect(() => {
    if (!isPatient) {
      return;
    }

    const reminderAppointment = waitingAppointments.find(
      (appointment) => appointment.status !== 'cancelled' && minutesUntil(appointment.startsAt) <= 15
    );

    if (reminderAppointment) {
      addToast({
        tone: 'info',
        title: 'Upcoming appointment',
        message: `Your session with ${reminderAppointment.doctorName} starts in ${minutesUntil(reminderAppointment.startsAt)} mins.`
      });
    }
  }, [isPatient]);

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

  function buildAssistantReply(input: string, matches: MatchResult[]) {
    const loweredInput = input.toLowerCase();
    if (['anxious', 'anxiety', 'panic', 'sleep', 'sleeping', 'insomnia', 'stress'].some((term) => loweredInput.includes(term))) {
      return "I'm sorry to hear that. I recommend speaking with one of our mental wellness or primary care specialists. Here are some who are available soon:";
    }

    if (matches[0]) {
      return `I'm sorry you're dealing with that. Based on what you shared, ${getDoctorSpecializationLabel(matches[0].doctor)} looks like a good place to start. Here are doctors available soon:`;
    }

    return "Thanks for sharing that. I recommend starting with a general medicine doctor who can triage your symptoms and guide next steps.";
  }

  function sendAssistantMessage(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const trimmedInput = chatInput.trim();

    if (!trimmedInput || isAssistantThinking) {
      return;
    }

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      type: 'text',
      text: trimmedInput
    };

    setChatMessages((messages) => [...messages, userMessage]);
    setChatInput('');
    setIsAssistantThinking(true);

    window.setTimeout(() => {
      const matchedDoctors = matchDoctorsToConcern(doctors.length ? doctors : demoDoctors, trimmedInput);
      setChatMessages((messages) => [
        ...messages,
        {
          id: `assistant-${Date.now()}`,
          sender: 'assistant',
          type: 'text',
          text: buildAssistantReply(trimmedInput, matchedDoctors)
        },
        {
          id: `assistant-cards-${Date.now()}`,
          sender: 'assistant',
          type: 'doctor-cards',
          matches: matchedDoctors
        }
      ]);
      setConcern(trimmedInput);
      setNotice(`Doki Assistant found ${matchedDoctors.length} care ${matchedDoctors.length === 1 ? 'option' : 'options'}.`);
      setIsAssistantThinking(false);
    }, 900);
  }

  function chooseAssistantDoctor(doctor: Doctor) {
    setSelectedDoctorId(doctor.id);
    setSelectedSlot(null);
    setIsAssistantOpen(false);
    setNotice(`${doctor.display_name} is selected. Choose an available time to book.`);
    window.setTimeout(() => {
      document.getElementById('workspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  }

  function simulateScheduleUpdate(appointmentId: string) {
    setWaitingAppointments((appointmentsToUpdate) =>
      appointmentsToUpdate.map((appointment) => {
        if (appointment.id !== appointmentId) {
          return appointment;
        }

        const nextStart = new Date(new Date(appointment.startsAt).getTime() + 20 * 60_000);
        const nextEnd = new Date(nextStart.getTime() + 30 * 60_000);
        return {
          ...appointment,
          status: 'updated',
          startsAt: nextStart.toISOString(),
          endsAt: nextEnd.toISOString()
        };
      })
    );
    addToast({
      tone: 'warning',
      title: 'Schedule updated',
      message: 'Your appointment time moved by 20 minutes. The waiting room has been refreshed.'
    });
  }

  function simulateCancellation(appointmentId: string) {
    setWaitingAppointments((appointmentsToUpdate) =>
      appointmentsToUpdate.map((appointment) =>
        appointment.id === appointmentId ? { ...appointment, status: 'cancelled' } : appointment
      )
    );
    addToast({
      tone: 'warning',
      title: 'Appointment cancelled',
      message: 'This consultation was cancelled. You can book another doctor from the care directory.'
    });
  }

  function joinConsultation(appointment: WaitingRoomAppointment) {
    if (!isJoinWindow(appointment)) {
      addToast({
        tone: 'info',
        title: 'Waiting room locked',
        message: `Join opens 15 minutes before your ${formatDateTime(appointment.startsAt)} appointment.`
      });
      return;
    }

    setActiveConsultation(appointment);
    addToast({
      tone: 'success',
      title: 'Consultation room opened',
      message: `You are joining ${appointment.doctorName}.`
    });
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
      if (apiState !== 'live') {
        const localAppointment: Appointment = {
          id: `local-appointment-${Date.now()}`,
          status: 'confirmed',
          starts_at: selectedSlot.startsAt,
          ends_at: selectedSlot.endsAt,
          patient_name: patientProfile.fullName || currentUser.email,
          doctor_name: selectedDoctor.display_name,
          doctor_id: selectedDoctor.id,
          patient_id: currentUser.id
        };
        setAppointments((currentAppointments) => [localAppointment, ...currentAppointments]);
        setNotice('Appointment confirmed and added to your upcoming visits.');
        addToast({
          tone: 'success',
          title: 'Booking confirmed',
          message: `${selectedDoctor.display_name} is booked for ${formatDateTime(selectedSlot.startsAt)}.`
        });
        return;
      }

      await bookAppointment(accessToken, {
        doctorId: selectedDoctor.id,
        startsAt: selectedSlot.startsAt,
        endsAt: selectedSlot.endsAt,
        concern
      });
      const freshAppointments = await listAppointments(accessToken);
      setAppointments(freshAppointments);
      setNotice('Appointment confirmed and saved to the backend.');
      addToast({
        tone: 'success',
        title: 'Booking confirmed',
        message: `${selectedDoctor.display_name} is booked for ${formatDateTime(selectedSlot.startsAt)}.`
      });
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
              {isPatient ? <a href="#waiting-room">Waiting room</a> : null}
              {isPatient ? <a href="#records">Records</a> : null}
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
                    <span>Next: {getNextAvailableLabel(doctor)}</span>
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

      {isPatient ? (
        <>
          <section className="waiting-room-band" id="waiting-room">
            <div className="section-heading">
              <span>Waiting room</span>
              <h2>Today's Appointments</h2>
            </div>

            <div className="waiting-room-grid">
              <div className="today-appointments">
                {todaysAppointments.length === 0 ? (
                  <article className="waiting-card">
                    <div>
                      <span className="status-pill">empty</span>
                      <h3>No sessions today</h3>
                      <p>Your waiting room will activate when a booked session is close.</p>
                    </div>
                  </article>
                ) : (
                  todaysAppointments.map((appointment) => {
                    const joinReady = isJoinWindow(appointment);
                    const isCancelled = appointment.status === 'cancelled';
                    return (
                      <article className={`waiting-card ${joinReady ? 'ready' : ''}`} key={appointment.id}>
                        <div>
                          <span className={`status-pill ${appointment.status}`}>{appointment.status}</span>
                          <h3>{appointment.doctorName}</h3>
                          <p>{appointment.specialty}</p>
                          <time dateTime={appointment.startsAt}>{formatDateTime(appointment.startsAt)}</time>
                        </div>
                        <div className="waiting-card-actions">
                          <button
                            className="join-button"
                            type="button"
                            disabled={!joinReady || isCancelled}
                            onClick={() => joinConsultation(appointment)}
                          >
                            {joinReady ? 'Join Consultation' : `Opens in ${minutesUntil(appointment.startsAt)} mins`}
                          </button>
                          <button type="button" onClick={() => simulateScheduleUpdate(appointment.id)} disabled={isCancelled}>
                            Simulate update
                          </button>
                          <button type="button" onClick={() => simulateCancellation(appointment.id)} disabled={isCancelled}>
                            Cancel
                          </button>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>

              <aside className="notification-panel">
                <div className="section-heading">
                  <span>Alerts</span>
                  <h2>Live notifications</h2>
                </div>
                <div className="notification-list">
                  <article>
                    <strong>Booking confirmations</strong>
                    <p>Appear after a patient books a doctor.</p>
                  </article>
                  <article>
                    <strong>15-minute reminders</strong>
                    <p>The waiting room reminds patients when a session is close.</p>
                  </article>
                  <article>
                    <strong>Schedule changes</strong>
                    <p>Updates and cancellations surface as global toasts.</p>
                  </article>
                </div>
              </aside>
            </div>
          </section>

          <section className="records-band" id="records">
            <div className="section-heading">
              <span>Medical records</span>
              <h2>History and Documents</h2>
            </div>

            <div className="records-grid">
              <div className="past-session-list" aria-label="Past sessions">
                {demoPastSessions.map((session) => (
                  <article key={session.id}>
                    <div>
                      <span className="status-pill confirmed">completed</span>
                      <h3>{session.doctorName}</h3>
                      <p>{session.specialty}</p>
                      <time dateTime={session.date}>{formatDateTime(session.date)}</time>
                    </div>
                    <p>{session.summary}</p>
                    <div className="document-chip-row">
                      {session.documents.map((document) => (
                        <button key={document.id} type="button" onClick={() => setActiveDocument(document)}>
                          {document.kind}
                        </button>
                      ))}
                    </div>
                  </article>
                ))}
              </div>

              <aside className="document-viewer" aria-label="Medical document viewer">
                {activeDocument ? (
                  <>
                    <span className="status-pill">{activeDocument.kind}</span>
                    <h3>{activeDocument.title}</h3>
                    <time dateTime={activeDocument.issuedAt}>Issued {formatDateTime(activeDocument.issuedAt)}</time>
                    <p>{activeDocument.content}</p>
                    <a
                      className="download-button"
                      href={buildDownloadHref(activeDocument)}
                      download={`${activeDocument.title.toLowerCase().replace(/\s+/g, '-')}.txt`}
                    >
                      Download Document
                    </a>
                  </>
                ) : (
                  <p>Select a document from a past session to preview it.</p>
                )}
              </aside>
            </div>
          </section>
        </>
      ) : null}

      {activeConsultation ? (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setActiveConsultation(null)}>
          <section
            className="consultation-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="consultation-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <span className="login-kicker">Consultation room</span>
                <h2 id="consultation-title">{activeConsultation.doctorName}</h2>
              </div>
              <button className="icon-button" type="button" onClick={() => setActiveConsultation(null)} aria-label="Close">
                x
              </button>
            </div>
            <div className="consultation-frame">
              <iframe title="Doki consultation room" src={activeConsultation.joinUrl} />
            </div>
          </section>
        </div>
      ) : null}

      <div className="toast-stack" aria-live="polite" aria-label="Doki notifications">
        {toasts.map((toast) => (
          <article className={`toast-card ${toast.tone}`} key={toast.id}>
            <strong>{toast.title}</strong>
            <p>{toast.message}</p>
            <button
              type="button"
              onClick={() => setToasts((messages) => messages.filter((message) => message.id !== toast.id))}
              aria-label={`Dismiss ${toast.title}`}
            >
              x
            </button>
          </article>
        ))}
      </div>

      {isPatient ? (
        <section className={`doki-assistant ${isAssistantOpen ? 'open' : ''}`} aria-label="Doki AI Assistant">
          {isAssistantOpen ? (
            <div className="assistant-window" role="dialog" aria-modal="false" aria-labelledby="assistant-title">
              <header className="assistant-header">
                <span className="assistant-avatar">
                  <img src="/images/doki-mascot.png" alt="" />
                </span>
                <div>
                  <span>Doki AI</span>
                  <h2 id="assistant-title">Doki Assistant</h2>
                </div>
                <button
                  className="icon-button"
                  type="button"
                  onClick={() => setIsAssistantOpen(false)}
                  aria-label="Close Doki Assistant"
                >
                  x
                </button>
              </header>

              <div className="assistant-messages" ref={chatMessagesRef}>
                {chatMessages.map((message) => (
                  <article className={`chat-message ${message.sender}`} key={message.id}>
                    {message.type === 'text' ? (
                      <p>{message.text}</p>
                    ) : (
                      <div className="chat-doctor-list">
                        {message.matches.map((match) => (
                          <div className="chat-doctor-card" key={match.doctor.id}>
                            <div>
                              <strong>{match.doctor.display_name}</strong>
                              <span>{getDoctorSpecializationLabel(match.doctor)}</span>
                              <small>Next available: {getNextAvailableLabel(match.doctor)}</small>
                            </div>
                            <button type="button" onClick={() => chooseAssistantDoctor(match.doctor)}>
                              Book Appointment
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                ))}

                {isAssistantThinking ? (
                  <article className="chat-message assistant">
                    <div className="assistant-typing" aria-label="Doki is thinking">
                      <span />
                      <span />
                      <span />
                    </div>
                  </article>
                ) : null}
              </div>

              <form className="assistant-input-row" onSubmit={sendAssistantMessage}>
                <label className="sr-only" htmlFor="assistant-input">
                  Message Doki Assistant
                </label>
                <input
                  id="assistant-input"
                  value={chatInput}
                  onChange={(event) => setChatInput(event.target.value)}
                  placeholder="Tell Doki how you feel..."
                />
                <button type="submit" disabled={!chatInput.trim() || isAssistantThinking}>
                  Send
                </button>
              </form>
            </div>
          ) : null}

          <button
            className="assistant-trigger"
            type="button"
            onClick={() => setIsAssistantOpen(true)}
            aria-label="Open Doki Assistant"
          >
            <span className="assistant-tooltip">Need help finding a doctor?</span>
            <img src="/images/doki-mascot.png" alt="" />
          </button>
        </section>
      ) : null}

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

export type Specialization = {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
};

export type Doctor = {
  id: string;
  display_name: string;
  bio: string | null;
  profile_photo_url?: string | null;
  years_experience: number | null;
  consultation_fee_cents: number | null;
  timezone: string | null;
  specializations: Specialization[];
};

export type AvailabilitySlot = {
  startsAt: string;
  endsAt: string;
};

export type Appointment = {
  id: string;
  status: string;
  starts_at: string;
  ends_at: string;
  patient_name: string;
  doctor_name: string;
  doctor_id: string;
  patient_id: string;
};

export type CurrentUser = {
  id: string;
  email: string;
  role: 'patient' | 'doctor' | 'admin';
  status: string;
  profile_id: string | null;
  display_name: string | null;
  profile_photo_url: string | null;
  timezone: string | null;
};

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    role: 'patient' | 'doctor' | 'admin';
  };
};

export const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers
    },
    cache: 'no-store'
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message ?? `Request failed with ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export function listSpecializations() {
  return request<Specialization[]>('/specializations');
}

export function googleSignIn(input: { idToken: string; displayName?: string; timezone?: string }) {
  return request<AuthSession>('/auth/google', {
    method: 'POST',
    body: JSON.stringify(input)
  });
}

export function getMe(accessToken: string) {
  return request<CurrentUser>('/me', {
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });
}

export function listDoctors(filters: { specializationSlug?: string; q?: string }) {
  const params = new URLSearchParams();
  if (filters.specializationSlug) {
    params.set('specializationSlug', filters.specializationSlug);
  }
  if (filters.q) {
    params.set('q', filters.q);
  }

  const query = params.toString();
  return request<Doctor[]>(`/doctors${query ? `?${query}` : ''}`);
}

export function listAvailability(doctorId: string, from: Date, to: Date) {
  const params = new URLSearchParams({
    from: from.toISOString(),
    to: to.toISOString()
  });

  return request<AvailabilitySlot[]>(`/doctors/${doctorId}/availability?${params.toString()}`);
}

export function listAppointments(accessToken: string) {
  return request<Appointment[]>('/appointments', {
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });
}

export function updateDoctorProfile(
  accessToken: string,
  input: {
    displayName: string;
    bio?: string;
    yearsExperience?: number;
    consultationFeeCents?: number;
    timezone?: string;
    isAcceptingPatients?: boolean;
    specializationIds?: string[];
  }
) {
  return request<{ id: string }>('/doctors/me', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify(input)
  });
}

export function updateDoctorAvailability(
  accessToken: string,
  rules: Array<{
    weekday: number;
    startsAt: string;
    endsAt: string;
    slotMinutes?: number;
    timezone?: string;
    isActive?: boolean;
  }>
) {
  return request<{ doctorId: string; ruleCount: number }>('/doctors/me/availability', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify({ rules })
  });
}

export function bookAppointment(
  accessToken: string,
  input: {
    doctorId: string;
    startsAt: string;
    endsAt: string;
    concern?: string;
  }
) {
  return request<Appointment>('/appointments', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify(input)
  });
}

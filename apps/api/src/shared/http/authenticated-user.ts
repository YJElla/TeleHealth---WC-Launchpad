export type AuthenticatedUser = {
  id: string;
  email: string;
  role: 'patient' | 'doctor' | 'admin';
};

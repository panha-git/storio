import AuthPage from '../components/auth-page';

export const metadata = {
  title: 'Reset your password — STORIO',
  description: 'Request a secure link to reset your STORIO password.',
};

export default function ForgotPasswordPage({ searchParams }) {
  return <AuthPage mode="forgot" searchParams={searchParams} />;
}

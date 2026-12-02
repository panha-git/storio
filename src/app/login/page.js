import AuthPage from '../components/auth-page';

export const metadata = {
  title: 'Sign in — STORIO',
  description: 'Sign in to continue with your STORIO stories.',
};

export default function LoginPage({ searchParams }) {
  return <AuthPage mode="login" searchParams={searchParams} />;
}

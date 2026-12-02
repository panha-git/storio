import AuthPage from '../components/auth-page';

export const metadata = {
  title: 'Create an account — STORIO',
  description: 'Create a STORIO account for the memories that matter.',
};

export default function SignupPage({ searchParams }) {
  return <AuthPage mode="signup" searchParams={searchParams} />;
}

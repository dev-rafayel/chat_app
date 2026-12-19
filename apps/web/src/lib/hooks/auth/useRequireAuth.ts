import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthProvider';

// For pages that need a logged-in user: same values as useAuth(),
// plus a redirect to /login once we know nobody is logged in.
//   const { user, accessToken, loading } = useRequireAuth();
//   if (loading) return <Spinner />;
//   if (!user || !accessToken) return null; // redirecting
export function useRequireAuth() {
  const auth = useAuth();
  const router = useRouter();

  useEffect(() => {
    // wait for the refresh on page load to finish before deciding
    if (!auth.loading && !auth.user) {
      router.replace('/login');
    }
  }, [auth.loading, auth.user, router]);

  return auth;
}

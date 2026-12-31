'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { isAdminOnly } from '@/config/access';

export interface Me {
  id: string;
  firstName: string;
  lastName: string;
  roles: string[];
}

interface Session {
  me: Me;
  isAdmin: boolean;
  can: (method: string, route: string) => boolean;
  notify: (message: string) => void;
}

const SessionContext = createContext<Session | null>(null);
const TOAST_MS = 6_000;

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('Session absente');
  return session;
}

export function SessionProvider({ me, children }: { me: Me; children: React.ReactNode }) {
  const [toasts, setToasts] = useState<{ id: string; message: string }[]>([]);
  const notify = useCallback((message: string) => {
    const id = crypto.randomUUID();
    setToasts((shown) => [...shown, { id, message }]);
    setTimeout(() => setToasts((shown) => shown.filter((toast) => toast.id !== id)), TOAST_MS);
  }, []);
  const session = useMemo(() => {
    const isAdmin = me.roles.includes('ADMIN');
    return {
      me,
      isAdmin,
      can: (method: string, route: string) => isAdmin || !isAdminOnly(method, route),
      notify,
    };
  }, [me, notify]);
  return (
    <SessionContext value={session}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map(({ id, message }) => (
          <p key={id} className="toast">
            {message}
          </p>
        ))}
      </div>
    </SessionContext>
  );
}

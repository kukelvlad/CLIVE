import { getProfile, supabase, type ProfileRow } from '@clive/supabase-client';
import type { User } from '@supabase/supabase-js';
import { clearProgress, loadProgress } from './progress';
import { refreshReminders } from './reminders';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export interface Player {
  name: string;
  gender: string;
  age: string; // age group label or exact age, as typed by the user (mirrors web's `player.age`)
  ageNum: number;
}

interface PlayerContextValue {
  /** True once the initial session + profile check has finished. */
  authReady: boolean;
  authUser: User | null;
  /** Profile row from `profiles`, mapped to the shape screens use (name/gender/age/ageNum). */
  player: Player | null;
  /** Re-reads `profiles` for the current user (call after onboarding/profile edits). */
  refreshProfile: () => Promise<void>;
  /** Optimistically set the player client-side right after onboarding writes `profiles`. */
  setPlayer: (p: Player | null) => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

function rowToPlayer(row: ProfileRow): Player {
  return {
    name: row.name,
    gender: row.gender,
    age: row.age_group || String(row.age),
    ageNum: row.age,
  };
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [initialDone, setInitialDone] = useState(false);
  // False while the profile for a newly signed-in user is loading — otherwise "/" would see
  // a session without a profile for a moment and wrongly send an existing user to onboarding.
  const [profileReady, setProfileReady] = useState(true);
  const authReady = initialDone && profileReady;
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [player, setPlayer] = useState<Player | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    const row = await getProfile(userId);
    setPlayer(row ? rowToPlayer(row) : null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!authUser) return;
    await loadProfile(authUser.id);
  }, [authUser, loadProfile]);

  useEffect(() => {
    let mounted = true;

    (async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user ?? null;
      if (!mounted) return;
      setAuthUser(user);
      if (user) await loadProfile(user.id);
      if (mounted) setInitialDone(true);
    })();

    let lastUserId: string | null = null;
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, session) => {
      const user = session?.user ?? null;
      setAuthUser(user);
      if (!user) {
        lastUserId = null;
        setPlayer(null);
        clearProgress();
        setTimeout(() => {
          refreshReminders().catch(() => undefined);
        }, 0);
        return;
      }
      if (user.id !== lastUserId) {
        lastUserId = user.id;
        setTimeout(() => {
          loadProgress(true)
            .then(() => refreshReminders())
            .catch(() => undefined);
        }, 0);
        setProfileReady(false);
        // Deferred: supabase-js advises against awaiting other auth calls inside this callback.
        setTimeout(() => {
          loadProfile(user.id)
            .catch(() => undefined)
            .finally(() => {
              if (mounted) setProfileReady(true);
            });
        }, 0);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const value = useMemo<PlayerContextValue>(
    () => ({ authReady, authUser, player, refreshProfile, setPlayer }),
    [authReady, authUser, player, refreshProfile]
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within a PlayerProvider');
  return ctx;
}

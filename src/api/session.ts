import type {AuthChangeEvent, Session} from "@supabase/auth-js";
import {supabase} from "@/api/supabase";

export type SessionListener = (event: AuthChangeEvent, session: Session | null) => void;

/** Calls `listener` with the stored session first (INITIAL_SESSION), then on every sign-in and sign-out. Returns the unsubscribe. */
export const onSessionChange = (listener: SessionListener): (() => void) => {
    const {data} = supabase.auth.onAuthStateChange(listener);
    return () => data.subscription.unsubscribe();
};

/** The stored session, once it has been read (and refreshed if it had expired). */
export const readSession = async (): Promise<Session | null> => (await supabase.auth.getSession()).data.session;

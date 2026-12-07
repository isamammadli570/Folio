import type {Session} from "@supabase/auth-js";
import type {SessionListener} from "@/api/session";
import {readCurrentSession, subscribeSession} from "@/api/demo/store";

/** Demo twin of api/session: the signed-in reader is the one saved in this browser. */
export const onSessionChange = (listener: SessionListener): (() => void) => subscribeSession(listener);

export const readSession = async (): Promise<Session | null> => readCurrentSession();

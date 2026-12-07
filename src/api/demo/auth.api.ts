import type {Session, User} from "@supabase/auth-js";
import {ApiError} from "@/api/client";
import {fail, hashPassword, newId, now, read, requireUser, setSession, toAuthUser, toSession, write} from "@/api/demo/store";
import {PASSWORD_MIN_LENGTH} from "@/constants/validation";

/**
 * Demo twin of api/auth.api. Accounts live in this browser only. Passwords are checked, so signing in feels real, but
 * nothing that needs email or a third party (password reset, Google) can work without a backend.
 */

const authError = (code: string, status = 400): never => {
    throw new ApiError(code, status, code);
};

const findByEmail = (email: string) => read().users.find((user) => user.email === email.trim().toLowerCase());

export const signIn = async ({email, password}: {email: string; password: string}): Promise<{user: User; session: Session}> => {
    const user = findByEmail(email);
    if (!user || user.passwordHash !== hashPassword(email, password)) return authError("invalid_credentials");
    setSession(user.id);
    return {user: toAuthUser(user), session: toSession(user)};
};

/** New accounts are confirmed at once: there is no email to confirm with. */
export const signUp = async ({fullName, email, password}: {fullName: string; email: string; password: string}) => {
    if (findByEmail(email)) authError("user_already_exists", 422);
    if (password.length < PASSWORD_MIN_LENGTH) authError("weak_password", 422);
    const id = newId();
    write((state) => {
        const address = email.trim().toLowerCase();
        state.users.push({id, email: address, passwordHash: hashPassword(address, password), fullName: fullName.trim(), phone: "", role: "customer", createdAt: now()});
    });
    setSession(id);
    return {needsConfirmation: false};
};

export const sendPasswordReset = async (email: string): Promise<void> => {
    void email;
    authError("demo_unavailable");
};

export const updatePassword = async (password: string) => {
    const user = requireUser();
    if (password.length < PASSWORD_MIN_LENGTH) authError("weak_password", 422);
    const hash = hashPassword(user.email, password);
    if (hash === user.passwordHash) authError("same_password", 422);
    write((state) => {
        const stored = state.users.find((item) => item.id === user.id);
        if (stored) stored.passwordHash = hash;
    });
};

export const signOut = async () => {
    setSession(null);
};

export const signInWithGoogle = async (next: string): Promise<void> => {
    void next;
    fail("demo_unavailable");
};

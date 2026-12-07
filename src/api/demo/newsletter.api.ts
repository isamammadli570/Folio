import type {Subscriber} from "@/api/newsletter.api";
import type {Language} from "@/i18n/resources";
import {newId, now, read, requireAdmin, write} from "@/api/demo/store";

export type {Subscriber} from "@/api/newsletter.api";

/** Demo twin of api/newsletter.api. The address is saved in this browser; no email is ever sent. */

export const subscribe = async ({email, language}: {email: string; language: Language}): Promise<"subscribed" | "exists"> => {
    const address = email.trim().toLowerCase();
    return write((state) => {
        if (state.subscribers.some((item) => item.email === address)) return "exists";
        state.subscribers.unshift({id: newId(), email: address, language, createdAt: now()});
        return "subscribed";
    });
};

export const getSubscribers = async (): Promise<Subscriber[]> => {
    requireAdmin();
    return [...read().subscribers].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
};

export const removeSubscriber = async (id: string) => {
    requireAdmin();
    write((state) => {
        state.subscribers = state.subscribers.filter((item) => item.id !== id);
    });
};

import type {StockAlert} from "@/api/alerts.api";
import type {Language} from "@/i18n/resources";
import {newId, now, read, requireAdmin, write} from "@/api/demo/store";

export type {StockAlert} from "@/api/alerts.api";

/** Demo twin of api/alerts.api: "tell me when it is back" requests, kept in this browser. */

export const requestStockAlert = async ({bookId, email, language}: {bookId: string; email: string; language: Language}): Promise<"added" | "exists"> => {
    const address = email.trim().toLowerCase();
    return write((state) => {
        if (state.alerts.some((alert) => alert.bookId === bookId && alert.email === address)) return "exists";
        state.alerts.unshift({id: newId(), bookId, email: address, language, createdAt: now()});
        return "added";
    });
};

export const getStockAlerts = async (): Promise<StockAlert[]> => {
    requireAdmin();
    return [...read().alerts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
};

export const removeStockAlert = async (id: string) => {
    requireAdmin();
    write((state) => {
        state.alerts = state.alerts.filter((alert) => alert.id !== id);
    });
};

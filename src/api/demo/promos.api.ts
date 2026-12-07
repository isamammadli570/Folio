import type {PromoCode, PromoInput} from "@/api/promos.api";
import {fail, now, read, requireAdmin, write} from "@/api/demo/store";

export type {PromoCode, PromoInput} from "@/api/promos.api";

/** Demo twin of api/promos.api (admins only), with the table's checks on code and percentage. */

export const getPromoCodes = async (): Promise<PromoCode[]> => {
    requireAdmin();
    return [...read().promos].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
};

export const createPromoCode = async (input: PromoInput) => {
    requireAdmin();
    const code = input.code.trim().toUpperCase();
    if (!/^[A-Z0-9-]{3,24}$/.test(code) || !Number.isInteger(input.percent) || input.percent < 1 || input.percent > 90) fail("INVALID_INPUT");
    if (input.usageLimit !== null && input.usageLimit <= 0) fail("INVALID_INPUT");
    write((state) => {
        if (state.promos.some((promo) => promo.code === code)) throw new Error("DUPLICATE_ID");
        state.promos.push({code, percent: input.percent, active: true, expiresAt: input.expiresAt, usageLimit: input.usageLimit, usedCount: 0, createdAt: now()});
    });
};

export const setPromoActive = async ({code, active}: {code: string; active: boolean}) => {
    requireAdmin();
    write((state) => {
        const promo = state.promos.find((item) => item.code === code) ?? fail("NOT_FOUND", 404);
        promo.active = active;
    });
};

export const deletePromoCode = async (code: string) => {
    requireAdmin();
    write((state) => {
        state.promos = state.promos.filter((promo) => promo.code !== code);
    });
};

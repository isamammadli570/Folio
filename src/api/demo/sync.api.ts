import type {CartLine} from "@/helpers/cart";
import {read, requireUser, write} from "@/api/demo/store";

/** Demo twin of api/sync.api: the account's saved cart and favourites, kept per user in this browser. */

export const getSavedShelf = async (): Promise<{cart: CartLine[]; favorites: string[]}> => {
    const user = requireUser();
    return structuredClone(read().shelves[user.id] ?? {cart: [], favorites: []});
};

const shelfOf = (userId: string) => {
    if (requireUser().id !== userId) throw new Error("FORBIDDEN");
    return (shelves: Record<string, {cart: CartLine[]; favorites: string[]}>) => (shelves[userId] ??= {cart: [], favorites: []});
};

export const replaceCart = async (userId: string, lines: CartLine[]) => {
    const pick = shelfOf(userId);
    write((state) => { pick(state.shelves).cart = lines.map(({bookId, quantity}) => ({bookId, quantity})); });
};

export const replaceFavorites = async (userId: string, ids: string[]) => {
    const pick = shelfOf(userId);
    write((state) => { pick(state.shelves).favorites = [...ids]; });
};

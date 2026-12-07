import {invalidateCatalogue} from "@/api/client";
import type {Customer, MediaFolder, NewOrder} from "@/api/admin.api";
import type {Author, Book, Order, OrderStatus} from "@/api/types";
import {currentUser, fail, read, requireAdmin, write} from "@/api/demo/store";
import {listenForOrders} from "@/api/demo/orderFeed";
import {toOrder} from "@/api/demo/orders.api";

export type {Customer, MediaFolder, NewOrder} from "@/api/admin.api";

/** Demo twin of api/admin.api. Every change is checked against the signed-in reader's role, as the RLS policies did. */

export const getMyRole = async (): Promise<"admin" | "customer" | null> => {
    const user = currentUser();
    if (!user) return null;
    return user.role;
};

/** The database refused to delete a row others still point at; the panel recognises this message. */
const inUse = (): never => {
    throw new Error("update or delete violates foreign key constraint");
};

const duplicate = (): never => {
    throw new Error("DUPLICATE_ID");
};

export const saveBook = async (book: Book, isNew: boolean) => {
    requireAdmin();
    write((state) => {
        const index = state.books.findIndex((item) => item.id === book.id);
        if (isNew && index !== -1) duplicate();
        if (!state.authors.some((author) => author.id === book.authorId)) inUse();
        if (index === -1) state.books.push(book);
        else state.books[index] = book;
    });
    invalidateCatalogue();
};

/** A book that was ordered stays: order history points at it. */
export const deleteBook = async (bookId: string) => {
    requireAdmin();
    write((state) => {
        if (state.orders.some((order) => order.items.some((item) => item.bookId === bookId))) inUse();
        state.books = state.books.filter((book) => book.id !== bookId);
        state.reviews = state.reviews.filter((review) => review.bookId !== bookId);
        state.alerts = state.alerts.filter((alert) => alert.bookId !== bookId);
    });
    invalidateCatalogue();
};

export const saveAuthor = async (author: Author, isNew: boolean) => {
    requireAdmin();
    write((state) => {
        const index = state.authors.findIndex((item) => item.id === author.id);
        if (isNew && index !== -1) duplicate();
        if (index === -1) state.authors.push(author);
        else state.authors[index] = author;
    });
    invalidateCatalogue();
};

/** An author with books cannot be deleted; their books must go first. */
export const deleteAuthor = async (authorId: string) => {
    requireAdmin();
    write((state) => {
        if (state.books.some((book) => book.authorId === authorId)) inUse();
        state.authors = state.authors.filter((author) => author.id !== authorId);
    });
    invalidateCatalogue();
};

export const getAllOrders = async (): Promise<Order[]> => {
    requireAdmin();
    return read().orders.map(toOrder);
};

export const updateOrderStatus = async ({orderId, status}: {orderId: string; status: OrderStatus}) => {
    requireAdmin();
    write((state) => {
        const order = state.orders.find((item) => item.id === orderId) ?? fail("NOT_FOUND", 404);
        order.status = status;
    });
};

export const getCustomerCount = async (): Promise<number> => {
    requireAdmin();
    return read().users.filter((user) => user.role === "customer").length;
};

const MAX_SIDE: Record<MediaFolder, number> = {covers: 720, authors: 720, scenes: 1100};

/**
 * There is no file storage, so the picture is scaled down in the browser and kept as a data URL inside the store.
 * WebP keeps the transparent background of a bust.
 */
export const uploadMedia = async (file: File, folder: MediaFolder, name: string): Promise<string> => {
    requireAdmin();
    void name;
    const url = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const scale = Math.min(1, MAX_SIDE[folder] / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/webp", 0.82);
    } finally {
        URL.revokeObjectURL(url);
    }
};

/** Every account with its order count and spend (cancelled orders left out), latest buyers first. */
export const getCustomers = async (): Promise<Customer[]> => {
    requireAdmin();
    const {users, orders} = read();
    return users
        .map((user): Customer => {
            const own = orders.filter((order) => order.userId === user.id);
            const counted = own.filter((order) => order.status !== "cancelled");
            const lastOrderAt = own.map((order) => order.createdAt).sort().at(-1) ?? null;
            return {
                id: user.id,
                fullName: user.fullName,
                email: user.email,
                phone: user.phone,
                joinedAt: user.createdAt,
                orders: counted.length,
                spent: Math.round(counted.reduce((sum, order) => sum + order.total, 0) * 100) / 100,
                lastOrderAt,
            };
        })
        .sort((a, b) => (b.lastOrderAt ?? "").localeCompare(a.lastOrderAt ?? "") || b.joinedAt.localeCompare(a.joinedAt));
};

export const subscribeToNewOrders = (listener: (order: NewOrder) => void): (() => void) => listenForOrders(listener);

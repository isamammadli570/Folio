import type {RealtimeChannel} from "@supabase/realtime-js";
import {getCatalogue, invalidateCatalogue, unwrap} from "@/api/client";
import {supabase} from "@/api/supabase";
import {ORDER_COLUMNS, type OrderRow} from "@/api/rows";
import type {Author, Book, Order, OrderStatus} from "@/api/types";
import {mapOrderRow} from "@/helpers/rows";
import {toAuthorRow, toBookRow} from "@/helpers/admin";

const fail = (error: Parameters<typeof unwrap>[0]["error"]) => {
    if (error) unwrap({data: null, error});
};

/** "admin" or "customer" for the signed-in reader; null for a guest. */
export const getMyRole = async (): Promise<"admin" | "customer" | null> => {
    const {data: auth} = await supabase.auth.getSession();
    const userId = auth.session?.user.id;
    if (!userId) return null;
    const {data, error} = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle<{role: string}>();
    if (error) return "customer";
    return data?.role === "admin" ? "admin" : "customer";
};

/** Creates or replaces a book. A new one goes to the end of the catalogue. */
export const saveBook = async (book: Book, isNew: boolean) => {
    const {books} = await getCatalogue({fresh: true});
    const index = books.findIndex((item) => item.id === book.id);
    if (isNew && index !== -1) throw new Error("DUPLICATE_ID");
    const {error} = await supabase.from("books").upsert(toBookRow(book, index === -1 ? books.length : index));
    fail(error);
    invalidateCatalogue();
};

/** Books that were ordered cannot be deleted (order history points at them); the database refuses with a foreign-key error. */
export const deleteBook = async (bookId: string) => {
    const {error} = await supabase.from("books").delete().eq("id", bookId);
    fail(error);
    invalidateCatalogue();
};

export const saveAuthor = async (author: Author, isNew: boolean) => {
    const {authors} = await getCatalogue({fresh: true});
    const index = authors.findIndex((item) => item.id === author.id);
    if (isNew && index !== -1) throw new Error("DUPLICATE_ID");
    const {error} = await supabase.from("authors").upsert(toAuthorRow(author, index === -1 ? authors.length : index));
    fail(error);
    invalidateCatalogue();
};

/** An author with books cannot be deleted; their books must go first. */
export const deleteAuthor = async (authorId: string) => {
    const {error} = await supabase.from("authors").delete().eq("id", authorId);
    fail(error);
    invalidateCatalogue();
};

/** Every order in the shop, newest first (admins only; RLS returns nothing to anyone else). */
export const getAllOrders = async (): Promise<Order[]> => {
    const response = await supabase.from("orders").select(ORDER_COLUMNS).order("created_at", {ascending: false}).returns<OrderRow[]>();
    return unwrap(response).map(mapOrderRow);
};

export const updateOrderStatus = async ({orderId, status}: {orderId: string; status: OrderStatus}) => {
    const {error} = await supabase.from("orders").update({status}).eq("id", orderId);
    fail(error);
};

export const getCustomerCount = async (): Promise<number> => {
    const {count, error} = await supabase.from("profiles").select("id", {count: "exact", head: true}).eq("role", "customer");
    fail(error);
    return count ?? 0;
};

export type MediaFolder = "covers" | "authors" | "scenes";

/** Uploads an image to the public `media` bucket and returns its URL. A fresh name each time, so caches never show the old one. */
export const uploadMedia = async (file: File, folder: MediaFolder, name: string): Promise<string> => {
    const extension = file.type === "image/png" ? "png" : file.type === "image/jpeg" ? "jpg" : "webp";
    const path = `${folder}/${name}-${Date.now().toString(36)}.${extension}`;
    // Storage is loaded on first upload, so the storefront (which shares this module through useIsAdmin) never carries it.
    const {storage} = await import("@/api/supabaseAdmin");
    const {error} = await storage.from("media").upload(path, file, {contentType: file.type, cacheControl: "31536000"});
    if (error) throw error;
    return storage.from("media").getPublicUrl(path).data.publicUrl;
};

export type Customer = {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    joinedAt: string;
    orders: number;
    spent: number;
    lastOrderAt: string | null;
};

type CustomerRow = {id: string; full_name: string; email: string; phone: string; joined_at: string; orders: number; spent: number | string; last_order_at: string | null};

/** Every account with its order count and spend (cancelled orders left out), latest buyers first. */
export const getCustomers = async (): Promise<Customer[]> => {
    const {data, error} = await supabase.rpc("admin_customers");
    fail(error);
    return ((data ?? []) as CustomerRow[]).map((row) => ({
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        phone: row.phone,
        joinedAt: row.joined_at,
        orders: Number(row.orders),
        spent: Number(row.spent),
        lastOrderAt: row.last_order_at,
    }));
};

export type NewOrder = {number: string; firstName: string; total: number};

/**
 * Calls `listener` for every order placed while it is subscribed, by Supabase Realtime. Row-level security still
 * applies, so only admins receive the rows. Realtime is loaded on first use, never with the storefront. Returns the unsubscribe.
 */
export const subscribeToNewOrders = (listener: (order: NewOrder) => void): (() => void) => {
    let isCancelled = false;
    let channel: RealtimeChannel | null = null;
    void import("@/api/supabaseAdmin").then(({realtime}) => {
        if (isCancelled) return;
        channel = realtime
            .channel("admin-orders")
            .on("postgres_changes", {event: "INSERT", schema: "public", table: "orders"}, ({new: order}) => {
                const row = order as {number: string; first_name: string; total: number | string};
                listener({number: row.number, firstName: row.first_name, total: Number(row.total)});
            })
            .subscribe();
    });
    return () => {
        isCancelled = true;
        const current = channel;
        if (current) void import("@/api/supabaseAdmin").then(({realtime}) => realtime.removeChannel(current));
    };
};

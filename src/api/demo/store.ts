import type {AuthChangeEvent, Session, User} from "@supabase/auth-js";
import {ApiError} from "@/api/client";
import type {StockAlert} from "@/api/alerts.api";
import type {Subscriber} from "@/api/newsletter.api";
import type {PromoCode} from "@/api/promos.api";
import type {Review} from "@/api/reviews.api";
import type {SessionListener} from "@/api/session";
import type {Address, Author, Book, Order, OrderItem, OrderStatus} from "@/api/types";
import type {CartLine} from "@/helpers/cart";
import {AUTHORS} from "@/data/authors";
import {BOOKS} from "@/data/books";
import {DEMO_ACCOUNTS} from "@/constants/demo";
import {FREE_SHIPPING_FROM, SHIPPING_FEE} from "@/constants/other";

/**
 * The demo build's database: every table the Supabase project had, kept as one JSON document in the visitor's
 * localStorage. The first visit seeds it with the catalogue from src/data plus a few customers, orders, reviews and promo
 * codes, so the admin panel has something to show. The rules the database enforced (stock, prices, promo codes, who may
 * see or change what) are enforced by the src/api/demo modules instead.
 */

export type DemoUser = {
    id: string;
    email: string;
    /** See `hashPassword`. */
    passwordHash: string;
    fullName: string;
    phone: string;
    role: "admin" | "customer";
    createdAt: string;
};

export type DemoOrder = Order & {userId: string | null};

export type DemoAddress = Address & {userId: string; createdAt: string};

export type DemoState = {
    version: number;
    authors: Author[];
    books: Book[];
    users: DemoUser[];
    orders: DemoOrder[];
    reviews: Review[];
    promos: PromoCode[];
    subscribers: Subscriber[];
    alerts: StockAlert[];
    addresses: DemoAddress[];
    /** A signed-in reader's saved cart and favourites, by user id. */
    shelves: Record<string, {cart: CartLine[]; favorites: string[]}>;
    nextOrderNumber: number;
};

const STATE_KEY = "folio.demo.state";
const SESSION_KEY = "folio.demo.session";
/** Raise when the shape changes: an older copy is then replaced by a fresh seed instead of being misread. */
const VERSION = 1;

// ───────────────────────────── Helpers ─────────────────────────────

/** Throws the way a failed Supabase call does: the message carries the short code (OUT_OF_STOCK:<book>, TOO_LATE…). */
export const fail = (message: string, status = 400): never => {
    throw new ApiError(message, status, message.split(":")[0]?.trim());
};

export const newId = (): string =>
    typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export const now = () => new Date().toISOString();

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Not a security measure (everything here lives in the visitor's own browser): it only keeps a typed password from
 * sitting in localStorage as plain text. cyrb53, salted with the email.
 */
export const hashPassword = (email: string, password: string): string => {
    const text = `${email.trim().toLowerCase()}:${password}`;
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let index = 0; index < text.length; index++) {
        const code = text.charCodeAt(index);
        h1 = Math.imul(h1 ^ code, 2654435761);
        h2 = Math.imul(h2 ^ code, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
};

/** The order's money, by the rules place_order() used: free delivery from 40 ₼ on the books' price before the discount. */
export const priceItems = (books: Book[], items: {bookId: string; quantity: number}[], percent: number) => {
    const lines: OrderItem[] = items.map(({bookId, quantity}) => {
        const book = books.find((item) => item.id === bookId) ?? fail(`UNKNOWN_BOOK:${bookId}`);
        return {bookId, title: book.title, unitPrice: book.price, quantity};
    });
    const subtotal = round2(lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0));
    const discount = round2((subtotal * percent) / 100);
    const shipping = subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE;
    return {lines, subtotal, discount, shipping, total: round2(subtotal - discount + shipping)};
};

export const orderNumber = (sequence: number, createdAt: string) => `FL-${new Date(createdAt).getFullYear()}-${sequence}`;

/** A promo code that may be used right now: on, not expired, not used up. */
export const usablePromo = (promos: PromoCode[], code: string): PromoCode | undefined => {
    const wanted = code.trim().toUpperCase();
    return promos.find((promo) =>
        promo.code === wanted
        && promo.active
        && (promo.expiresAt === null || new Date(promo.expiresAt).getTime() > Date.now())
        && (promo.usageLimit === null || promo.usedCount < promo.usageLimit));
};

// ───────────────────────────── Seed ─────────────────────────────

const daysAgo = (days: number, hour = 12) => {
    const date = new Date();
    date.setDate(date.getDate() - days);
    date.setHours(hour, 17, 0, 0);
    return date.toISOString();
};

const daysAhead = (days: number) => daysAgo(-days);

type SeedOrder = {
    user: string | {firstName: string; lastName: string; email: string; phone: string};
    daysAgo: number;
    hour: number;
    status: OrderStatus;
    items: [string, number][];
    delivery: "courier" | "pickup";
    payment: "cash" | "card";
    address?: string;
    promo?: string;
};

const SEED_ORDERS: SeedOrder[] = [
    {user: "demo-murad", daysAgo: 30, hour: 11, status: "delivered", items: [["the-republic", 1], ["meditations", 1]], delivery: "courier", payment: "card", address: "Füzuli küç. 18"},
    {user: "demo-nigar", daysAgo: 27, hour: 19, status: "delivered", items: [["crime-and-punishment", 1], ["war-and-peace", 1]], delivery: "courier", payment: "cash", address: "Xətai pr. 52, mənzil 14"},
    {user: "demo-reader", daysAgo: 24, hour: 14, status: "delivered", items: [["leyli-and-majnun", 1], ["the-art-of-loving", 1]], delivery: "pickup", payment: "card"},
    {user: {firstName: "Rauf", lastName: "Babayev", email: "rauf.babayev@example.com", phone: "+994 50 731 40 58"}, daysAgo: 20, hour: 10, status: "delivered", items: [["mans-search-for-meaning", 2]], delivery: "courier", payment: "cash", address: "Bülbül pr. 7"},
    {user: "demo-elvin", daysAgo: 15, hour: 21, status: "delivered", items: [["thus-spoke-zarathustra", 1], ["interpretation-of-dreams", 1], ["the-prince", 1]], delivery: "courier", payment: "card", address: "Azadlıq pr. 120", promo: "WELCOME10"},
    {user: "demo-aysel", daysAgo: 8, hour: 13, status: "delivered", items: [["the-metamorphosis", 1]], delivery: "pickup", payment: "cash"},
    {user: "demo-murad", daysAgo: 5, hour: 16, status: "shipped", items: [["muqaddimah", 1], ["twelve-caesars", 1]], delivery: "courier", payment: "card", address: "Füzuli küç. 18"},
    {user: "demo-nigar", daysAgo: 3, hour: 9, status: "cancelled", items: [["enchiridion", 1]], delivery: "pickup", payment: "cash"},
    {user: "demo-elvin", daysAgo: 2, hour: 18, status: "processing", items: [["phenomenology-of-spirit", 1]], delivery: "courier", payment: "card", address: "Azadlıq pr. 120"},
    {user: "demo-reader", daysAgo: 1, hour: 20, status: "new", items: [["symposium", 1], ["apology", 1]], delivery: "courier", payment: "cash", address: "Nizami küç. 42, mənzil 7"},
    {user: {firstName: "Kamran", lastName: "Hüseynov", email: "kamran.huseynov@example.com", phone: "+994 55 402 19 63"}, daysAgo: 0, hour: 8, status: "new", items: [["nicomachean-ethics", 1], ["politics", 1]], delivery: "courier", payment: "card", address: "Neftçilər pr. 91"},
];

const SEED_REVIEWS: [user: string, book: string, rating: number, body: string, daysAgo: number][] = [
    ["demo-murad", "the-republic", 5, "Mağara alleqoriyasını illərdir eşidirdim, ilk dəfə oxudum. Tərcümə rəvandır, nəşr də çox gözəldir.", 26],
    ["demo-murad", "meditations", 5, "Hər səhər bir neçə səhifə oxuyuram. Stoisizmə başlamaq üçün ən yaxşı kitab.", 22],
    ["demo-nigar", "crime-and-punishment", 5, "Raskolnikovun iç dünyası adamı buraxmır. Bir həftəyə bitirdim.", 21],
    ["demo-nigar", "war-and-peace", 4, "Uzundur, amma hər səhifəsinə dəyər. Cildi ağırdır, yolda oxumaq çətin olur.", 12],
    ["demo-reader", "leyli-and-majnun", 5, "Füzulinin dili möhtəşəmdir. Hədiyyə üçün də aldım, üzlüyü çox bəyənildi.", 19],
    ["demo-elvin", "thus-spoke-zarathustra", 4, "Asan oxunmur, amma Nitsşeni anlamaq istəyən üçün vacibdir.", 9],
    ["demo-aysel", "the-metamorphosis", 4, "Qısa, qəribə və unudulmaz. Çatdırılma da sürətli idi.", 4],
];

const seed = (): DemoState => {
    const user = (id: string, email: string, fullName: string, phone: string, role: DemoUser["role"], days: number, password = newId()): DemoUser =>
        ({id, email, passwordHash: hashPassword(email, password), fullName, phone, role, createdAt: daysAgo(days, 10)});
    const users = [
        user("demo-admin", DEMO_ACCOUNTS.admin.email, "Folio Admin", "", "admin", 90, DEMO_ACCOUNTS.admin.password),
        user("demo-reader", DEMO_ACCOUNTS.reader.email, "Leyla Həsənova", "+994 50 214 37 82", "customer", 40, DEMO_ACCOUNTS.reader.password),
        user("demo-murad", "murad.aliyev@example.com", "Murad Əliyev", "+994 55 610 22 49", "customer", 33),
        user("demo-nigar", "nigar.quliyeva@example.com", "Nigar Quliyeva", "+994 70 388 15 06", "customer", 29),
        user("demo-elvin", "elvin.mammadov@example.com", "Elvin Məmmədov", "+994 51 947 63 21", "customer", 18),
        user("demo-aysel", "aysel.rzayeva@example.com", "Aysel Rzayeva", "+994 77 205 84 13", "customer", 9),
    ];
    const books = structuredClone(BOOKS);
    const promos: PromoCode[] = [
        {code: "WELCOME10", percent: 10, active: true, expiresAt: null, usageLimit: null, usedCount: 1, createdAt: daysAgo(60)},
        {code: "BOOKCLUB15", percent: 15, active: true, expiresAt: daysAhead(45), usageLimit: 50, usedCount: 12, createdAt: daysAgo(20)},
        {code: "SPRING25", percent: 25, active: true, expiresAt: daysAgo(10), usageLimit: null, usedCount: 31, createdAt: daysAgo(80)},
    ];

    let sequence = 10001;
    const orders = SEED_ORDERS.map((spec): DemoOrder => {
        const owner = typeof spec.user === "string" ? users.find((item) => item.id === spec.user) : undefined;
        const [firstName = "", ...rest] = owner?.fullName.split(" ") ?? [];
        const contact = typeof spec.user === "string"
            ? {firstName, lastName: rest.join(" "), email: owner?.email ?? "", phone: owner?.phone ?? ""}
            : spec.user;
        const percent = spec.promo ? promos.find((promo) => promo.code === spec.promo)?.percent ?? 0 : 0;
        const money = priceItems(books, spec.items.map(([bookId, quantity]) => ({bookId, quantity})), percent);
        const createdAt = daysAgo(spec.daysAgo, spec.hour);
        return {
            id: newId(),
            number: orderNumber(sequence++, createdAt),
            userId: owner?.id ?? null,
            status: spec.status,
            ...contact,
            deliveryMethod: spec.delivery,
            city: spec.delivery === "courier" ? "Bakı" : "",
            address: spec.delivery === "courier" ? spec.address ?? "" : "",
            note: "",
            paymentMethod: spec.payment,
            subtotal: money.subtotal,
            shipping: money.shipping,
            discount: money.discount,
            total: money.total,
            promoCode: spec.promo ?? "",
            createdAt,
            items: money.lines,
        };
    }).reverse();

    const reviews = SEED_REVIEWS.map(([userId, bookId, rating, body, days]): Review => ({
        id: newId(),
        bookId,
        userId,
        authorName: users.find((item) => item.id === userId)?.fullName.split(" ")[0] ?? "",
        rating,
        body,
        createdAt: daysAgo(days, 17),
    }));

    return {
        version: VERSION,
        authors: structuredClone(AUTHORS),
        books,
        users,
        orders,
        reviews,
        promos,
        subscribers: [
            {id: newId(), email: "nigar.quliyeva@example.com", language: "az", createdAt: daysAgo(28)},
            {id: newId(), email: "j.marlow@example.com", language: "en", createdAt: daysAgo(14)},
            {id: newId(), email: "olga.petrova@example.com", language: "ru", createdAt: daysAgo(6)},
        ],
        alerts: [{id: newId(), bookId: "fear-and-trembling", email: "elvin.mammadov@example.com", language: "az", createdAt: daysAgo(4)}],
        addresses: [{id: newId(), userId: "demo-reader", label: "Ev", city: "Bakı", line: "Nizami küç. 42, mənzil 7", note: "", isDefault: true, createdAt: daysAgo(38)}],
        shelves: {},
        nextOrderNumber: sequence,
    };
};

// ───────────────────────────── Reading and writing ─────────────────────────────

let cache: DemoState | null = null;
/** Used only when the browser refuses localStorage (some private modes): the demo then lasts until the tab closes. */
let memorySession: string | null = null;

const save = (state: DemoState) => {
    try {
        window.localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch {
        fail("STORAGE_FULL", 507);
    }
};

const load = (): DemoState => {
    if (cache) return cache;
    try {
        const raw = window.localStorage.getItem(STATE_KEY);
        const stored = raw ? (JSON.parse(raw) as DemoState) : null;
        if (stored?.version === VERSION) return (cache = stored);
    } catch {
        // Unreadable copy: start again from the seed.
    }
    cache = seed();
    try {
        save(cache);
    } catch {
        // No storage: keep the seed in memory.
    }
    return cache;
};

/** The current data. Read only: change it through `write`. */
export const read = (): DemoState => load();

/**
 * Changes the data as one transaction: `change` works on a copy, and the copy is saved only if it returns without
 * throwing, so a failed order leaves stock and promo counts as they were.
 */
export const write = <TResult>(change: (state: DemoState) => TResult): TResult => {
    const draft = structuredClone(load());
    const result = change(draft);
    save(draft);
    cache = draft;
    return result;
};

/** Forgets every change made in this browser: the next read starts from a fresh seed, signed out. */
export const resetDemo = () => {
    try {
        window.localStorage.removeItem(STATE_KEY);
        window.localStorage.removeItem(SESSION_KEY);
    } catch {
        // Nothing stored.
    }
    cache = null;
    memorySession = null;
};

// ───────────────────────────── Session ─────────────────────────────

const sessionListeners = new Set<SessionListener>();

const sessionUserId = (): string | null => {
    try {
        return window.localStorage.getItem(SESSION_KEY);
    } catch {
        return memorySession;
    }
};

export const currentUser = (): DemoUser | null => {
    const id = sessionUserId();
    return id ? read().users.find((user) => user.id === id) ?? null : null;
};

export const toAuthUser = (user: DemoUser): User => ({
    id: user.id,
    email: user.email,
    aud: "authenticated",
    role: "authenticated",
    app_metadata: {provider: "email", providers: ["email"]},
    user_metadata: {full_name: user.fullName},
    created_at: user.createdAt,
});

export const toSession = (user: DemoUser): Session => ({
    access_token: "demo",
    refresh_token: "demo",
    expires_in: 3600,
    token_type: "bearer",
    user: toAuthUser(user),
});

export const readCurrentSession = (): Session | null => {
    const user = currentUser();
    return user ? toSession(user) : null;
};

const emit = (event: AuthChangeEvent) => {
    const session = readCurrentSession();
    sessionListeners.forEach((listener) => listener(event, session));
};

export const setSession = (userId: string | null) => {
    try {
        if (userId) window.localStorage.setItem(SESSION_KEY, userId);
        else window.localStorage.removeItem(SESSION_KEY);
    } catch {
        memorySession = userId;
    }
    emit(userId ? "SIGNED_IN" : "SIGNED_OUT");
};

/** Tells listeners about the current session again, e.g. after the reader's name changed. */
export const refreshSession = () => emit("USER_UPDATED");

export const subscribeSession = (listener: SessionListener): (() => void) => {
    sessionListeners.add(listener);
    queueMicrotask(() => {
        if (sessionListeners.has(listener)) listener("INITIAL_SESSION", readCurrentSession());
    });
    return () => void sessionListeners.delete(listener);
};

// Another tab changed the data or signed in or out: read it again.
if (typeof window !== "undefined") {
    window.addEventListener("storage", (event) => {
        if (event.key === STATE_KEY || event.key === null) cache = null;
        if (event.key === SESSION_KEY || event.key === null) emit(sessionUserId() ? "SIGNED_IN" : "SIGNED_OUT");
    });
}

// ───────────────────────────── Who is asking ─────────────────────────────

export const requireUser = (): DemoUser => currentUser() ?? fail("NOT_AUTHENTICATED", 401);

export const requireAdmin = (): DemoUser => {
    const user = requireUser();
    if (user.role !== "admin") fail("FORBIDDEN", 403);
    return user;
};

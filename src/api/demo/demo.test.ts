import {beforeEach, describe, expect, it} from "vitest";
import {ApiError} from "@/api/client";
import {read, resetDemo} from "@/api/demo/store";
import {signIn, signOut, signUp} from "@/api/demo/auth.api";
import {cancelOrder, checkPromo, getMyOrders, placeOrder} from "@/api/demo/orders.api";
import {canReview, saveReview} from "@/api/demo/reviews.api";
import {deleteBook, getAllOrders, getCustomers} from "@/api/demo/admin.api";
import type {PlaceOrderInput} from "@/api/orders.api";
import {DEMO_ACCOUNTS} from "@/constants/demo";

const order = (items: PlaceOrderInput["items"], extra: Partial<PlaceOrderInput> = {}): PlaceOrderInput => ({
    items,
    firstName: "Test",
    lastName: "Buyer",
    email: "test@example.com",
    phone: "+994 50 000 00 00",
    deliveryMethod: "pickup",
    city: "",
    address: "",
    note: "",
    paymentMethod: "cash",
    ...extra,
});

const stockOf = (bookId: string) => read().books.find((book) => book.id === bookId)?.stock ?? -1;
const priceOf = (bookId: string) => read().books.find((book) => book.id === bookId)?.price ?? 0;

const codeOf = async (promise: Promise<unknown>) => {
    try {
        await promise;
    } catch (error) {
        return error instanceof ApiError ? error.code : (error as Error).message;
    }
    return "resolved";
};

beforeEach(() => {
    window.localStorage.clear();
    resetDemo();
});

describe("demo store", () => {
    it("seeds the catalogue and the demo accounts on first read", () => {
        const state = read();
        expect(state.books).toHaveLength(60);
        expect(state.authors).toHaveLength(45);
        expect(state.users.map((user) => user.email)).toEqual(expect.arrayContaining([DEMO_ACCOUNTS.admin.email, DEMO_ACCOUNTS.reader.email]));
        expect(state.orders.length).toBeGreaterThan(0);
    });
});

describe("demo auth", () => {
    it("checks the password and keeps the session", async () => {
        expect(await codeOf(signIn({email: DEMO_ACCOUNTS.reader.email, password: "wrong"}))).toBe("invalid_credentials");
        const {user} = await signIn(DEMO_ACCOUNTS.reader);
        expect(user.email).toBe(DEMO_ACCOUNTS.reader.email);
        expect(await getMyOrders()).not.toHaveLength(0);
        await signOut();
        expect(await getMyOrders()).toHaveLength(0);
    });

    it("refuses a second account with the same email", async () => {
        await signUp({fullName: "New Reader", email: "new@example.com", password: "secret1"});
        expect(await codeOf(signUp({fullName: "Again", email: "NEW@example.com", password: "secret1"}))).toBe("user_already_exists");
    });
});

describe("demo orders", () => {
    it("takes stock, adds delivery under 40 ₼ and counts the promo code", async () => {
        const before = stockOf("symposium");
        const used = read().promos.find((promo) => promo.code === "WELCOME10")?.usedCount ?? 0;
        const placed = await placeOrder(order([{bookId: "symposium", quantity: 2}], {promoCode: "welcome10"}));
        const subtotal = Math.round(priceOf("symposium") * 2 * 100) / 100;
        expect(subtotal).toBeLessThan(40);
        expect(placed.total).toBeCloseTo(subtotal - Math.round(subtotal * 10) / 100 + 4, 2);
        expect(stockOf("symposium")).toBe(before - 2);
        expect(read().promos.find((promo) => promo.code === "WELCOME10")?.usedCount).toBe(used + 1);
        expect(placed.number).toMatch(/^FL-\d{4}-\d+$/);
    });

    it("changes nothing when a book is out of stock", async () => {
        const before = stockOf("the-republic");
        expect(await codeOf(placeOrder(order([{bookId: "the-republic", quantity: 1}, {bookId: "fear-and-trembling", quantity: 1}])))).toBe("OUT_OF_STOCK");
        expect(stockOf("the-republic")).toBe(before);
    });

    it("refuses expired and unknown promo codes", async () => {
        expect(await checkPromo("SPRING25")).toBe(0);
        expect(await checkPromo("bookclub15")).toBe(15);
        expect(await codeOf(placeOrder(order([{bookId: "symposium", quantity: 1}], {promoCode: "SPRING25"})))).toBe("INVALID_PROMO");
    });

    it("lets the buyer cancel only a new order, and puts the copies back", async () => {
        await signIn(DEMO_ACCOUNTS.reader);
        const mine = await getMyOrders();
        const fresh = mine.find((item) => item.status === "new");
        const delivered = mine.find((item) => item.status === "delivered");
        if (!fresh || !delivered) throw new Error("seed changed");
        const bookId = fresh.items[0]?.bookId ?? "";
        const before = stockOf(bookId);
        await cancelOrder(fresh.id);
        expect(stockOf(bookId)).toBe(before + (fresh.items[0]?.quantity ?? 0));
        expect(await codeOf(cancelOrder(delivered.id))).toBe("TOO_LATE");
    });
});

describe("demo reviews", () => {
    it("lets only buyers review", async () => {
        await signIn(DEMO_ACCOUNTS.reader);
        expect(await canReview("the-art-of-loving")).toBe(true);
        expect(await canReview("war-and-peace")).toBe(false);
        expect(await codeOf(saveReview({bookId: "war-and-peace", rating: 5, body: "Great"}))).toBe("FORBIDDEN");
        await saveReview({bookId: "the-art-of-loving", rating: 4, body: "Good"});
        expect(read().reviews.find((review) => review.bookId === "the-art-of-loving")?.authorName).toBe("Leyla");
    });
});

describe("demo admin", () => {
    it("keeps the admin panel to admins", async () => {
        await signIn(DEMO_ACCOUNTS.reader);
        expect(await codeOf(getAllOrders())).toBe("FORBIDDEN");
        await signIn(DEMO_ACCOUNTS.admin);
        expect((await getAllOrders()).length).toBe(read().orders.length);
        expect((await getCustomers()).length).toBe(read().users.length);
    });

    it("refuses to delete a book that was ordered", async () => {
        await signIn(DEMO_ACCOUNTS.admin);
        expect(await codeOf(deleteBook("the-republic"))).toMatch(/foreign key/);
        expect(stockOf("the-republic")).toBeGreaterThan(0);
    });
});

import {invalidateCatalogue} from "@/api/client";
import type {PlacedOrder, PlaceOrderInput} from "@/api/orders.api";
import type {Order} from "@/api/types";
import {currentUser, fail, newId, now, orderNumber, priceItems, read, requireUser, usablePromo, write, type DemoOrder} from "@/api/demo/store";
import {announceOrder} from "@/api/demo/orderFeed";

export type {PlacedOrder, PlaceOrderInput} from "@/api/orders.api";

/** Demo twin of api/orders.api. place_order() and cancel_order() rewritten over the browser store, with the same checks and error codes. */

const blank = (value: string | undefined) => !value?.trim();

export const toOrder = (order: DemoOrder): Order => {
    const copy: Partial<DemoOrder> = structuredClone(order);
    delete copy.userId;
    return copy as Order;
};

/** One transaction: either the whole order is written (stock taken, promo counted) or nothing changes. */
export const placeOrder = async (input: PlaceOrderInput): Promise<PlacedOrder> => {
    if (input.items.length === 0) fail("EMPTY_CART");
    if (
        blank(input.firstName) || blank(input.lastName) || blank(input.email) || blank(input.phone)
        || !["courier", "pickup"].includes(input.deliveryMethod) || !["cash", "card"].includes(input.paymentMethod)
        || (input.deliveryMethod === "courier" && (blank(input.city) || blank(input.address)))
    ) fail("INVALID_INPUT");
    if (input.items.some((item) => !Number.isInteger(item.quantity) || item.quantity <= 0)) fail("INVALID_INPUT");

    const userId = currentUser()?.id ?? null;
    const order = write((state) => {
        const code = input.promoCode?.trim().toUpperCase() || "";
        const promo = code ? usablePromo(state.promos, code) ?? fail("INVALID_PROMO") : undefined;
        for (const item of input.items) {
            const book = state.books.find((entry) => entry.id === item.bookId) ?? fail(`UNKNOWN_BOOK:${item.bookId}`);
            if (book.stock < item.quantity) fail(`OUT_OF_STOCK:${book.id}`);
            book.stock -= item.quantity;
        }
        const money = priceItems(state.books, input.items, promo?.percent ?? 0);
        if (promo) promo.usedCount += 1;
        const createdAt = now();
        const placed: DemoOrder = {
            id: newId(),
            number: orderNumber(state.nextOrderNumber++, createdAt),
            userId,
            status: "new",
            firstName: input.firstName.trim(),
            lastName: input.lastName.trim(),
            email: input.email.trim(),
            phone: input.phone.trim(),
            deliveryMethod: input.deliveryMethod,
            city: input.city.trim(),
            address: input.address.trim(),
            note: input.note,
            paymentMethod: input.paymentMethod,
            subtotal: money.subtotal,
            shipping: money.shipping,
            discount: money.discount,
            total: money.total,
            promoCode: promo?.code ?? "",
            createdAt,
            items: money.lines,
        };
        state.orders.unshift(placed);
        if (userId && state.shelves[userId]) state.shelves[userId].cart = [];
        return placed;
    });
    invalidateCatalogue();
    announceOrder({number: order.number, firstName: order.firstName, total: order.total});
    return {id: order.id, number: order.number, total: order.total};
};

export const getMyOrders = async (): Promise<Order[]> => {
    const user = currentUser();
    if (!user) return [];
    return read().orders.filter((order) => order.userId === user.id).map(toOrder);
};

/** The buyer cancels an order that is still "new"; the copies go back on the shelf. */
export const cancelOrder = async (orderId: string) => {
    const user = requireUser();
    write((state) => {
        const order = state.orders.find((item) => item.id === orderId && item.userId === user.id) ?? fail("NOT_FOUND", 404);
        if (order.status !== "new") fail("TOO_LATE");
        order.items.forEach((item) => {
            const book = state.books.find((entry) => entry.id === item.bookId);
            if (book) book.stock += item.quantity;
        });
        order.status = "cancelled";
    });
    invalidateCatalogue();
};

export const checkPromo = async (code: string): Promise<number> => usablePromo(read().promos, code)?.percent ?? 0;

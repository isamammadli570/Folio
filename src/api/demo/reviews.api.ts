import type {Rating, Review} from "@/api/reviews.api";
import {currentUser, fail, newId, now, read, requireUser, write} from "@/api/demo/store";

export type {Rating, Review} from "@/api/reviews.api";

/** Demo twin of api/reviews.api. Only a reader who ordered the book (not cancelled) may review it, once. */

export const getReviews = async (bookId: string): Promise<Review[]> =>
    read().reviews.filter((review) => review.bookId === bookId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const getRatings = async (): Promise<Record<string, Rating>> => {
    const sums = new Map<string, {total: number; count: number}>();
    read().reviews.forEach(({bookId, rating}) => {
        const entry = sums.get(bookId) ?? {total: 0, count: 0};
        sums.set(bookId, {total: entry.total + rating, count: entry.count + 1});
    });
    return Object.fromEntries([...sums].map(([bookId, {total, count}]) => [bookId, {average: Math.round((total / count) * 10) / 10, count}]));
};

const hasBought = (userId: string, bookId: string) =>
    read().orders.some((order) => order.userId === userId && order.status !== "cancelled" && order.items.some((item) => item.bookId === bookId));

export const canReview = async (bookId: string): Promise<boolean> => {
    const user = currentUser();
    return user ? hasBought(user.id, bookId) : false;
};

/** The reviewer's first name is copied onto the review, as the database trigger did. */
export const saveReview = async ({bookId, rating, body, reviewId}: {bookId: string; rating: number; body: string; reviewId?: string}) => {
    const user = requireUser();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || body.trim().length > 2000) fail("INVALID_INPUT");
    const fields = {rating, body: body.trim(), authorName: user.fullName.trim().split(" ")[0] ?? ""};
    write((state) => {
        if (reviewId) {
            const review = state.reviews.find((item) => item.id === reviewId && item.userId === user.id) ?? fail("NOT_FOUND", 404);
            Object.assign(review, fields);
            return;
        }
        if (!hasBought(user.id, bookId)) fail("FORBIDDEN", 403);
        if (state.reviews.some((item) => item.bookId === bookId && item.userId === user.id)) fail("DUPLICATE", 409);
        state.reviews.push({id: newId(), bookId, userId: user.id, createdAt: now(), ...fields});
    });
};

/** A reader removes their own review; an admin may remove any. */
export const deleteReview = async (reviewId: string) => {
    const user = requireUser();
    write((state) => {
        state.reviews = state.reviews.filter((review) => !(review.id === reviewId && (review.userId === user.id || user.role === "admin")));
    });
};

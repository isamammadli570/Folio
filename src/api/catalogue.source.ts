import {unwrap, type Catalogue} from "@/api/client";
import {publicDb} from "@/api/supabase";
import {AUTHOR_COLUMNS, BOOK_COLUMNS, type AuthorRow, type BookRow} from "@/api/rows";
import {mapAuthorRow, mapBookRow} from "@/helpers/rows";

/** Every author and book in two requests. Public data: read with the anon key, without waiting for the stored session. */
export const fetchCatalogue = async (): Promise<Catalogue> => {
    const [authors, books] = await Promise.all([
        publicDb.from("authors").select(AUTHOR_COLUMNS).order("position").returns<AuthorRow[]>(),
        publicDb.from("books").select(BOOK_COLUMNS).order("position").returns<BookRow[]>(),
    ]);
    return {authors: unwrap(authors).map(mapAuthorRow), books: unwrap(books).map(mapBookRow)};
};

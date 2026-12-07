import type {Catalogue} from "@/api/client";
import {read} from "@/api/demo/store";

/** Demo twin of api/catalogue.source: the catalogue as edited in this browser (seeded from src/data). */
export const fetchCatalogue = async (): Promise<Catalogue> => {
    const {authors, books} = read();
    return structuredClone({authors, books});
};

import type {Address, Profile} from "@/api/types";
import type {AddressInput} from "@/api/account.api";
import {fail, newId, now, read, refreshSession, requireUser, write} from "@/api/demo/store";

export type {AddressInput} from "@/api/account.api";

/** Demo twin of api/account.api. A reader sees and changes only their own profile and addresses, as RLS allowed. */

const ownId = (userId: string) => {
    const user = requireUser();
    if (user.id !== userId) fail("FORBIDDEN", 403);
    return user;
};

export const getProfile = async (userId: string): Promise<Profile> => {
    const user = ownId(userId);
    return {id: user.id, fullName: user.fullName, phone: user.phone};
};

export const updateProfile = async ({id, fullName, phone}: Profile): Promise<Profile> => {
    ownId(id);
    const profile = {id, fullName: fullName.trim(), phone: phone.trim() === "+994" ? "" : phone.trim()};
    write((state) => {
        const user = state.users.find((item) => item.id === id);
        if (user) Object.assign(user, {fullName: profile.fullName, phone: profile.phone});
    });
    refreshSession();
    return profile;
};

const toAddress = (address: Address): Address => ({id: address.id, label: address.label, city: address.city, line: address.line, note: address.note, isDefault: address.isDefault});

export const getAddresses = async (): Promise<Address[]> => {
    const user = requireUser();
    return read().addresses
        .filter((address) => address.userId === user.id)
        .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.createdAt.localeCompare(b.createdAt))
        .map(toAddress);
};

const clean = (input: AddressInput) => ({
    label: input.label.trim(),
    city: input.city.trim(),
    line: input.line.trim(),
    note: input.note.trim(),
    isDefault: input.isDefault,
});

/** Only one address is the default: marking one clears the flag on the others. */
export const saveAddress = async (userId: string, input: AddressInput, addressId?: string): Promise<Address> => {
    ownId(userId);
    return write((state) => {
        if (input.isDefault) state.addresses.forEach((address) => { if (address.userId === userId) address.isDefault = false; });
        if (addressId) {
            const address = state.addresses.find((item) => item.id === addressId && item.userId === userId) ?? fail("NOT_FOUND", 404);
            Object.assign(address, clean(input));
            return toAddress(address);
        }
        const address = {id: newId(), userId, createdAt: now(), ...clean(input)};
        state.addresses.push(address);
        return toAddress(address);
    });
};

export const deleteAddress = async (addressId: string) => {
    const user = requireUser();
    write((state) => {
        state.addresses = state.addresses.filter((address) => !(address.id === addressId && address.userId === user.id));
    });
};

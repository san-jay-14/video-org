"use client";

import { createContext, useContext } from "react";

/** Teammate names for @mentions: everyone, and everyone except the signed-in user. */
export type People = { all: string[]; others: string[] };

const PeopleContext = createContext<People>({ all: [], others: [] });

export const PeopleProvider = PeopleContext.Provider;
export const usePeople = () => useContext(PeopleContext);

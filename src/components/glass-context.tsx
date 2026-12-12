"use client";

import { createContext, useContext } from "react";

/**
 * Glass redraws from the page behind it, which is too much work next to a playing video and
 * hundreds of notes. The review page turns it off and gets the plain look of the same controls.
 */
const GlassContext = createContext(true);

export const GlassProvider = GlassContext.Provider;
export const useGlass = () => useContext(GlassContext);

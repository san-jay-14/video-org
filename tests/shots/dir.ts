import { test } from "@playwright/test";

/** Light screenshots go to .shots/<size>, dark ones to .shots/dark/<size>. */
export const shotDir = () => (test.info().project.name === "shots-dark" ? ".shots/dark" : ".shots");

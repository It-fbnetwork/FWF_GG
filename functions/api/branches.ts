import { respondWithBranches } from "../../src/booking-branches";

export function onRequestGet() {
  return respondWithBranches();
}

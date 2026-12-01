import { respondWithBranches } from "../src/booking-branches";

export function GET() {
  return respondWithBranches();
}

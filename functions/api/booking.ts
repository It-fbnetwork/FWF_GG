import { handleBooking, type BookingEnv } from "../../src/booking";

export function onRequest({ request, env }: { request: Request; env: BookingEnv }) {
  return handleBooking(request, env);
}

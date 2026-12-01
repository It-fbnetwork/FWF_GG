import { handleBooking } from "../src/booking";

export default {
  fetch(request: Request) {
    return handleBooking(request, {
      BOOKING_WEBHOOK_URL: process.env.BOOKING_WEBHOOK_URL,
      BOOKING_WEBHOOK_TOKEN: process.env.BOOKING_WEBHOOK_TOKEN,
    });
  },
};

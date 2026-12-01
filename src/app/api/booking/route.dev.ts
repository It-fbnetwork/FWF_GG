import booking from "../../../../api/booking";

export function POST(request: Request) {
  return booking.fetch(request);
}

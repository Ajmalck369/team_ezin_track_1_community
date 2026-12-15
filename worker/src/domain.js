export const kinds = [
  "product",
  "harvest",
  "rental",
  "experience",
  "service",
  "event",
];
export function assert(ok, msg) {
  if (!ok) throw new Error(msg);
}
export function text(value, max = 2000) {
  return String(value || "")
    .trim()
    .slice(0, max);
}
export function number(v, min, max) {
  let n = Number(v);
  assert(
    Number.isFinite(n) && n >= min && n <= max,
    "Number outside allowed range",
  );
  return n;
}
export function validate_listing(data, user) {
  const kind = text(data.kind, 20);
  assert(kinds.includes(kind), "Invalid listing type");
  assert(text(data.name, 120), "Name required");
  let photo = text(data.photo, 350000);
  assert(
    !photo ||
      /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(photo),
    "Invalid image",
  );
  return {
    id: crypto.randomUUID(),
    name: text(data.name, 120),
    name_ar: text(data.name_ar, 120),
    kind,
    price: number(data.price, 0, 100000),
    stock: Math.floor(number(data.stock, 0, 100000)),
    capacity: Math.floor(number(data.capacity || 1, 1, 10000)),
    description: text(data.description),
    photo,
    icon: kind === "product" ? "▧" : "♧",
    location: text(data.location, 150) || "Al Dhafra",
    lat: 23.139,
    lon: 53.792,
    origin: text(data.origin, 150),
    seller_id: user.id,
    seller_name: user.username,
    status: user.role === "admin" ? "published" : "pending",
    available_from: text(data.available_from, 10),
    available_to: text(data.available_to, 10),
    terms: text(data.terms),
    language: text(data.language, 80) || "English / Arabic",
    accessibility: text(data.accessibility, 150) || "Not verified",
    demo: true,
  };
}
export function checkout(s, user, data) {
  const key = text(data.idempotency_key, 100);
  assert(key.length >= 8, "Idempotency key required");
  let prior = s.orders.find(
    (o) => o.user_id === user.id && o.idempotency_key === key,
  );
  if (prior) return prior;
  assert(
    Array.isArray(data.items) &&
      data.items.length > 0 &&
      data.items.length <= 30,
    "Cart is empty or too large",
  );
  const merged = {};
  for (const line of data.items) {
    const qty = number(line.quantity, 1, 100);
    assert(Number.isInteger(qty), "Whole quantity required");
    merged[line.id] = (merged[line.id] || 0) + qty;
  }
  const lines = Object.entries(merged).map(([id, qty]) => {
    let l = s.listings.find((x) => x.id === id && x.status === "published");
    assert(l && ["product", "harvest"].includes(l.kind), "Product unavailable");
    assert(l.stock >= qty, "Not enough stock for " + l.name);
    return {
      listing_id: id,
      name: l.name,
      quantity: qty,
      price: l.price,
      seller_id: l.seller_id,
      status: "placed",
    };
  });
  assert(["cod", "demo_payment"].includes(data.payment), "Unsupported payment");
  assert(
    ["pickup", "delivery"].includes(data.fulfilment),
    "Choose pickup or delivery",
  );
  if (data.fulfilment === "delivery")
    assert(text(data.address).length > 5, "Delivery address required");
  lines.forEach(
    (l) => (s.listings.find((x) => x.id === l.listing_id).stock -= l.quantity),
  );
  const o = {
    id: crypto.randomUUID(),
    user_id: user.id,
    idempotency_key: key,
    items: lines,
    total:
      Math.round(lines.reduce((n, l) => n + l.price * l.quantity, 0) * 100) /
      100,
    payment: data.payment,
    payment_status: data.payment === "cod" ? "cod_due" : "demo_paid_no_money",
    fulfilment: data.fulfilment,
    address: text(data.address, 500),
    status: "placed",
    created_at: new Date().toISOString(),
    demo: true,
    history: [],
  };
  s.orders.unshift(o);
  return o;
}
export function book(s, user, data) {
  let key = text(data.idempotency_key, 100);
  assert(key.length >= 8, "Idempotency key required");
  let prior = s.bookings.find(
    (b) => b.user_id === user.id && b.idempotency_key === key,
  );
  if (prior) return prior;
  let l = s.listings.find(
    (x) => x.id === data.listing_id && x.status === "published",
  );
  assert(l && !["product", "harvest"].includes(l.kind), "Offer unavailable");
  let qty = number(data.quantity, 1, l.capacity);
  assert(Number.isInteger(qty), "Whole guests required");
  let date = text(data.date, 10);
  assert(
    /^\d{4}-\d{2}-\d{2}$/.test(date) && !isNaN(Date.parse(date)),
    "Valid date required",
  );
  assert(
    date >= new Date().toISOString().slice(0, 10),
    "Choose today or a future date",
  );
  assert(
    (!l.available_from || date >= l.available_from) &&
      (!l.available_to || date <= l.available_to),
    "Date outside availability",
  );
  let used = s.bookings
    .filter(
      (b) =>
        b.listing_id === l.id && b.date === date && b.status !== "cancelled",
    )
    .reduce((n, b) => n + b.quantity, 0);
  assert(used + qty <= l.capacity, "This date is fully booked");
  const b = {
    id: crypto.randomUUID(),
    idempotency_key: key,
    user_id: user.id,
    seller_id: l.seller_id,
    listing_id: l.id,
    name: l.name,
    date,
    quantity: qty,
    total: Math.round(l.price * qty * 100) / 100,
    status: "confirmed",
    payment_status: "pay_on_arrival",
    created_at: new Date().toISOString(),
    demo: true,
  };
  s.bookings.unshift(b);
  return b;
}
export function visible(s, user) {
  return {
    ...s,
    listings: s.listings.filter(
      (l) =>
        l.status === "published" ||
        user?.role === "admin" ||
        l.seller_id === user?.id,
    ),
    orders: user
      ? s.orders
          .filter(
            (o) =>
              user.role === "admin" ||
              o.user_id === user.id ||
              o.items.some((i) => i.seller_id === user.id),
          )
          .map((o) =>
            user.role === "seller" && o.user_id !== user.id
              ? {
                  ...o,
                  items: o.items.filter((i) => i.seller_id === user.id),
                  total: o.items
                    .filter((i) => i.seller_id === user.id)
                    .reduce((n, i) => n + i.price * i.quantity, 0),
                }
              : o,
          )
      : [],
    bookings: user
      ? s.bookings.filter(
          (b) =>
            user.role === "admin" ||
            b.user_id === user.id ||
            b.seller_id === user.id,
        )
      : [],
    ...Object.fromEntries(
      [
        "stamps",
        "feedback",
        "plots",
        "finance",
        "care",
        "volunteers",
        "follows",
        "profiles",
      ].map((k) => [
        k,
        user
          ? s[k].filter((r) => user.role === "admin" || r.user_id === user.id)
          : [],
      ]),
    ),
    notifications: [],
    tasks: s.tasks.filter(
      (r) => r.status === "published" || user?.role === "admin",
    ),
  };
}

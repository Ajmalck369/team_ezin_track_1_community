import { add_user, authenticate, login, hash } from "./auth";
import { init, read, mutate } from "./store";
import {
  assert,
  text,
  number,
  validate_listing,
  checkout,
  book,
  visible,
} from "./domain";
let ready;
async function boot(env) {
  await init(env.DB);
  if (env.DEMO_MODE === "true") {
    await add_user(env.DB, "admin", "admin", "admin", "admin_demo");
    await add_user(env.DB, "seller", "seller", "seller", "seller_demo");
    await add_user(env.DB, "visitor", "visitor", "visitor", "visitor_demo");
  }
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin"),
      allowed = env.ALLOWED_ORIGIN || "";
    const cors = {
      "Access-Control-Allow-Origin": allowed,
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      Vary: "Origin",
      "Cache-Control": "no-store",
    };
    const out = (body, status = 200) =>
      Response.json(body, { status, headers: cors });
    if (origin && origin !== allowed)
      return out({ error: "Origin not permitted" }, 403);
    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers: cors });
    try {
      assert(env.DB, "D1 binding missing");
      if (!ready)
        ready = boot(env).catch((e) => {
          ready = null;
          throw e;
        });
      await ready;
      const path = new URL(request.url).pathname;
      const user = await authenticate(request, env.DB);
      if (request.method === "GET" && path === "/api/state")
        return out({
          state: visible(await read(env.DB), user),
          user,
          demo: env.DEMO_MODE === "true",
        });
      if (request.method === "GET" && path === "/api/health")
        return out({
          ok: true,
          storage: "D1 JSON document",
          demo: env.DEMO_MODE === "true",
        });
      assert(request.method === "POST", "Unknown route");
      assert(
        Number(request.headers.get("Content-Length") || 0) < 500000,
        "Request too large",
      );
      let raw = await request.text();
      assert(raw.length < 500000, "Request too large");
      let data = JSON.parse(raw || "{}");
      if (path === "/api/login")
        return out(
          await login(
            env.DB,
            text(data.username, 80),
            text(data.password, 200),
          ),
        );
      if (path === "/api/register") {
        let username = text(data.username, 80);
        assert(
          /^[a-zA-Z0-9_.-]{3,60}$/.test(username),
          "Use 3-60 letters, numbers, dots or underscores",
        );
        assert(
          String(data.password).length >= 8,
          "Password must have at least 8 characters",
        );
        assert(["visitor", "seller"].includes(data.role), "Invalid role");
        assert(
          !(await env.DB.prepare("SELECT id FROM users WHERE username=?")
            .bind(username)
            .first()),
          "Username already exists",
        );
        await add_user(env.DB, username, String(data.password), data.role);
        return out(await login(env.DB, username, String(data.password)), 201);
      }
      assert(user, "Sign in required");
      if (path === "/api/logout") {
        await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?")
          .bind(
            await hash(
              request.headers.get("Authorization").replace("Bearer ", ""),
            ),
          )
          .run();
        return out({ ok: true });
      }
      if (path === "/api/export") {
        assert(user.role === "admin", "Administrator required");
        return out(await read(env.DB));
      }
      const result = await mutate(env.DB, (s) => {
        if (path === "/api/listings") {
          assert(
            ["seller", "admin"].includes(user.role),
            "Seller account required",
          );
          let listing = validate_listing(data, user);
          s.listings.unshift(listing);
          return listing;
        }
        if (path === '/api/listing_update') {
          const existing=s.listings.find(l=>l.id===data.id);
          assert(existing && (existing.seller_id===user.id || user.role==='admin'), 'Not your listing');
          const replacement=validate_listing(data,user);
          assert(replacement.kind===existing.kind,'Listing type cannot be changed');
          const days={};
          s.bookings.filter(b=>b.listing_id===existing.id && b.status!=='cancelled').forEach(b=>days[b.date]=(days[b.date]||0)+b.quantity);
          assert(Object.values(days).every(n=>n<=replacement.capacity),'Capacity cannot be lower than existing reservations');
          Object.assign(existing,replacement,{id:existing.id,seller_id:existing.seller_id,seller_name:existing.seller_name});
          return existing;
        }
        if (path === "/api/listing_status") {
          assert(user.role === "admin", "Administrator required");
          assert(
            ["published", "rejected", "pending"].includes(data.status),
            "Invalid status",
          );
          let l = s.listings.find((x) => x.id === data.id);
          assert(l, "Listing not found");
          l.status = data.status;
          return l;
        }
        if (path === "/api/checkout") return checkout(s, user, data);
        if (path === "/api/book") return book(s, user, data);
        if (path === "/api/order_status") {
          let o = s.orders.find((x) => x.id === data.id);
          assert(o, "Order not found");
          let own = o.user_id === user.id;
          assert(
            user.role === "admin" ||
              own ||
              o.items.some((i) => i.seller_id === user.id),
            "Not permitted",
          );
          let line = o.items.find((i) => i.listing_id === data.listing_id);
          assert(line, "Choose an order line");
          assert(
            user.role === "admin" || own || line.seller_id === user.id,
            "Not your order line",
          );
          assert(
            !["cancelled", "completed"].includes(line.status),
            "Line is already closed",
          );
          if (own && user.role !== "admin")
            assert(
              data.status === "cancelled" && line.status === "placed",
              "Only unfulfilled orders can be cancelled by the customer",
            );
          const next = {
            placed: ["accepted", "cancelled"],
            accepted: ["ready", "cancelled"],
            ready: ["out_for_delivery", "completed"],
            out_for_delivery: ["completed"],
          };
          assert(
            next[line.status]?.includes(data.status),
            "Invalid status transition",
          );
          if (data.status === "cancelled")
            s.listings.find((l) => l.id === line.listing_id).stock +=
              line.quantity;
          line.status = data.status;
          o.status = o.items.every((i) => i.status === "cancelled")
            ? "cancelled"
            : o.items.every((i) =>
                  ["completed", "cancelled"].includes(i.status),
                )
              ? "completed"
              : "in_progress";
          o.history.push({
            at: new Date().toISOString(),
            actor: user.username,
            listing_id: line.listing_id,
            status: data.status,
          });
          return o;
        }
        if (path === "/api/booking_status") {
          let b = s.bookings.find((x) => x.id === data.id);
          assert(
            b &&
              (user.role === "admin" ||
                b.user_id === user.id ||
                b.seller_id === user.id),
            "Not permitted",
          );
          assert(b.status === "confirmed", "Booking already closed");
          assert(
            ["cancelled", "completed"].includes(data.status),
            "Invalid status",
          );
          if (b.user_id === user.id && user.role !== "admin")
            assert(data.status === "cancelled", "Customer can only cancel");
          b.status = data.status;
          return b;
        }
        if (path === "/api/stamp") {
          let p = s.places.find((p) => p.qr_code === data.code);
          assert(p, "Unknown demo QR code");
          let prior = s.stamps.find(
            (r) => r.place_id === p.id && r.user_id === user.id,
          );
          if (prior) return prior;
          const r = {
            id: crypto.randomUUID(),
            user_id: user.id,
            place_id: p.id,
            name: p.name,
            created_at: new Date().toISOString(),
            verification: "demo_code_not_physical_presence",
          };
          s.stamps.push(r);
          return r;
        }
        if (path === "/api/record") {
          const kind = data.collection;
          assert(
            [
              "feedback",
              "plots",
              "finance",
              "care",
              "volunteers",
              "follows",
              "profiles",
            ].includes(kind),
            "Unknown collection",
          );
          let v = data.record || {};
          if (["plots", "finance", "care", "profiles"].includes(kind))
            assert(
              ["seller", "admin"].includes(user.role),
              "Seller account required",
            );
          if (kind === "finance")
            assert(v.consent === true, "Consent required");
          const fields = {
            feedback: ["place_id", "notes"],
            plots: [
              "name",
              "crop",
              "length",
              "width",
              "eto",
              "kc",
              "efficiency",
              "work_rate",
              "yield_rate",
              "harvest_date",
              "photo",
            ],
            finance: ["amount", "purpose", "consent"],
            care: ["name", "species", "count", "notes", "vet", "follow_up"],
            volunteers: ["name", "area", "skills"],
            follows: ["seller_id", "marketing"],
            profiles: ["name", "origin", "story", "language"],
          }[kind];
          const clean = Object.fromEntries(
            fields
              .filter((k) => v[k] !== undefined)
              .map((k) => [
                k,
                typeof v[k] === "boolean"
                  ? v[k]
                  : text(v[k], k === "photo" ? 350000 : 2000),
              ]),
          );
          if (clean.photo)
            assert(
              /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(
                clean.photo,
              ),
              "Invalid image",
            );
          if (kind === "plots") {
            for (let k of [
              "length",
              "width",
              "eto",
              "kc",
              "efficiency",
              "work_rate",
              "yield_rate",
            ])
              clean[k] = number(
                v[k],
                0.001,
                k === "efficiency" ? 100 : 1000000,
              );
          }
          if (kind === "finance") clean.amount = number(v.amount, 1, 10000000);
          if (kind === "feedback") assert(text(v.notes), "Feedback required");
          if (kind === "follows") {
            let prior = s.follows.find(
              (x) => x.user_id === user.id && x.seller_id === v.seller_id,
            );
            if (prior) {
              prior.marketing = !!v.marketing;
              return prior;
            }
          }
          const r = {
            ...clean,
            id: crypto.randomUUID(),
            user_id: user.id,
            status: "pending",
            created_at: new Date().toISOString(),
          };
          s[kind].push(r);
          return r;
        }
        if (path === "/api/review") {
          assert(user.role === "admin", "Administrator required");
          assert(
            ["feedback", "finance", "volunteers"].includes(data.collection),
            "Invalid review collection",
          );
          assert(
            ["reviewed", "needs_information", "rejected"].includes(data.status),
            "Invalid review status",
          );
          let r = s[data.collection].find((x) => x.id === data.id);
          assert(r, "Record not found");
          r.status = data.status;
          r.review_note = text(data.note);
          return r;
        }
        if (path === "/api/place_update") {
          assert(user.role === "admin", "Administrator required");
          let p = s.places.find((p) => p.id === data.id);
          assert(p, "Place not found");
          p.story = text(data.story);
          p.source = text(data.source, 200);
          p.updated_at = new Date().toISOString();
          p.verified = false;
          return p;
        }
        throw new Error("Unknown route");
      });
      return out({ result, state: visible(await read(env.DB), user) });
    } catch (e) {
      return out(
        { error: e.message },
        e.message === "Sign in required" ? 401 : 400,
      );
    }
  },
};

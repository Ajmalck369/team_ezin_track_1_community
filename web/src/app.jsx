import React, { useState, useEffect } from "react";
import { MapContainer, TileLayer, CircleMarker, Tooltip } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import QRCode from "qrcode";
import { api } from "./api";
import {
  Card,
  Badge,
  Field,
  Stats,
  Modal,
  Empty,
  Download,
  FileInput,
} from "./ui";
const nav = [
  ["discover", "◈", "Discover", "اكتشف"],
  ["shop", "▧", "Local market", "السوق المحلي"],
  ["experiences", "♧", "Stays & experiences", "التجارب والإقامة"],
  ["events", "✦", "Events & stories", "الفعاليات"],
  ["journey", "⌖", "Plan a journey", "خطط رحلتك"],
  ["passport", "▣", "Tourism passport", "جواز السياحة"],
  ["orders", "◷", "My orders", "طلباتي"],
  ["seller", "⌂", "Producer workspace", "مساحة المنتج"],
  ["planning", "▦", "Farm enterprise", "المزرعة"],
  ["funding", "◇", "Funding & care", "التمويل والرعاية"],
  ["admin", "⚙", "Review centre", "المراجعة"],
];
const initial_listing = {
  name: "",
  name_ar: "",
  kind: "product",
  price: 45,
  stock: 10,
  capacity: 1,
  description: "",
  location: "Liwa, Al Dhafra",
  origin: "UAE - seller declaration",
  available_from: new Date().toISOString().slice(0, 10),
  available_to: "2027-12-31",
  terms: "Demo transaction. No real funds collected.",
  photo: "",
  accessibility: "Not verified",
};
export default function App() {
  const [state, setState] = useState(null),
    [user, setUser] = useState(null),
    [page, setPage] = useState("discover"),
    [lang, setLang] = useState("en"),
    [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [modal, setModal] = useState(null),
    [cart, setCart] = useState(() => {
      try {
        return JSON.parse(sessionStorage.getItem("eq_cart")) || [];
      } catch {
        return [];
      }
    }),
    [search, setSearch] = useState(""),
    [category, setCategory] = useState("all"),
    [listing, setListing] = useState(initial_listing),
    [form, setForm] = useState({}),
    [auth, setAuth] = useState({ username: "", password: "", role: "visitor" }),
    [register, setRegister] = useState(false),
    [busy, setBusy] = useState(false),
    [qr, setQr] = useState(""),
    [plan, setPlan] = useState(null),
    [planner, setPlanner] = useState({
      interest: "All",
      budget: 300,
      hours: 5,
    }),
    [payment, setPayment] = useState("cod"),
    [fulfilment, setFulfilment] = useState("pickup"),
    [address, setAddress] = useState(""),
    [key, setKey] = useState(crypto.randomUUID()),
    [maxPrice, setMaxPrice] = useState(10000);
  const t = (en, ar) => (lang === "ar" ? ar : en);
  const seller = ["seller", "admin"].includes(user?.role);
  async function load() {
    try {
      const r = await api("state");
      setState(r.state);
      setUser(r.user);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
    const id = setInterval(load, 7000);
    return () => clearInterval(id);
  }, []);
  useEffect(
    () => sessionStorage.setItem("eq_cart", JSON.stringify(cart)),
    [cart],
  );
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  function notify(s) {
    setToast(s);
    setTimeout(() => setToast(""), 4000);
  }
  async function action(path, data, close = true) {
    setBusy(true);
    try {
      const r = await api(path, data);
      if (r.state) setState(r.state);
      else await load();
      setError("");
      if (close) setModal(null);
      notify("Saved successfully");
      return r;
    } catch (e) {
      setError(e.message);
      return null;
    } finally {
      setBusy(false);
    }
  }
  function requireUser() {
    if (user) return true;
    setRegister(false);
    setModal("login");
    return false;
  }
  function add(l) {
    setCart((c) => {
      let prior = c.find((x) => x.id === l.id);
      return prior
        ? c.map((x) => (x.id === l.id ? { ...x, quantity: x.quantity + 1 } : x))
        : [...c, { id: l.id, quantity: 1 }];
    });
    notify("Added to basket");
  }
  function openRecord(kind) {
    if (!requireUser()) return;
    setForm({});
    setModal(kind);
  }
  function listingCard(l) {
    return (
      <Card key={l.id}>
        <div className="cover">
          {l.photo ? (
            <img src={l.photo} alt={l.name} />
          ) : (
            <span>{l.icon || "♧"}</span>
          )}
        </div>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <Badge>{l.kind.toUpperCase()}</Badge>
          <small className="subtle">Demo listing</small>
        </div>
        <h3 style={{ marginTop: 12 }}>
          {lang === "ar" && l.name_ar ? l.name_ar : l.name}
        </h3>
        <p className="subtle">
          {l.location} · {l.seller_name}
        </p>
        <p>{l.description}</p>
        <div className="section-heading">
          <span className="price">AED {l.price}</span>
          <small className="subtle">
            {["product", "harvest"].includes(l.kind)
              ? l.stock + " available"
              : l.capacity + " places / day"}
          </small>
        </div>
        <div className="row">
          <button
            onClick={() => {
              setForm({
                date: new Date().toISOString().slice(0, 10),
                quantity: 1,
              });
              setKey(crypto.randomUUID());
              setModal(l);
            }}
          >
            {["product", "harvest"].includes(l.kind)
              ? t("View product", "عرض المنتج")
              : t("View & book", "عرض وحجز")}
          </button>
          {["product", "harvest"].includes(l.kind) && (
            <button
              className="secondary"
              disabled={!l.stock}
              onClick={() => add(l)}
            >
              +
            </button>
          )}
        </div>
      </Card>
    );
  }
  const visibleNav = nav
    .filter((n) => !["seller", "planning", "funding"].includes(n[0]) || seller)
    .filter((n) => n[0] !== "admin" || user?.role === "admin");
  return (
    <div className="layout" dir={lang === "ar" ? "rtl" : "ltr"}>
      <aside className="sidebar">
        <div className="brand">
          <b className="brand-icon">✦</b>
          <div>
            Emirates Quest<small>AL DHAFRA</small>
          </div>
        </div>
        <nav>
          {visibleNav.map(([id, icon, en, ar]) => (
            <button
              key={id}
              className={page === id ? "active" : ""}
              onClick={() => {
                setPage(id);
                setSearch("");
                setCategory("all");
              }}
            >
              <i>{icon}</i>
              {t(en, ar)}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Badge tone="warning">DEMONSTRATION</Badge>
          <p>
            Sample businesses and offers. No real money or bookings with real
            venues.
          </p>
          <button className="quiet" onClick={() => openRecord("volunteers")}>
            Join a community task
          </button>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div>
            <strong>
              {t(
                "Made local. Remembered always.",
                "منتجات محلية وذكريات دائمة",
              )}
            </strong>
          </div>
          <div className="row">
            <button
              className="quiet"
              onClick={() => setLang(lang === "en" ? "ar" : "en")}
            >
              {lang === "en" ? "العربية" : "EN"}
            </button>
            <button
              className="secondary"
              onClick={() => {
                setKey(crypto.randomUUID());
                setModal("cart");
              }}
            >
              Basket ({cart.reduce((n, x) => n + x.quantity, 0)})
            </button>
            {user ? (
              <button
                className="quiet"
                onClick={async () => {
                  await api("logout", {}).catch(() => {});
                  sessionStorage.removeItem("eq_token");
                  setUser(null);
                  setPage("discover");
                  await load();
                }}
              >
                {user.username} · Sign out
              </button>
            ) : (
              <button onClick={() => setModal("login")}>Sign in</button>
            )}
          </div>
        </header>
        <div className="content">
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          {!state ? (
            <Card title="Connect to your community workspace">
              <p>
                Start the Worker API or configure its URL. The app will not
                pretend to save data if the backend is unavailable.
              </p>
              <button onClick={load}>Retry connection</button>
            </Card>
          ) : (
            <>
              {page === "discover" && (
                <>
                  <div className="hero">
                    <p className="eyebrow">AL DHAFRA • PEOPLE & PLACE</p>
                    <h1>
                      {t(
                        "Discover a place.\nStay part of its story.",
                        "اكتشف المكان وكن جزءاً من قصته",
                      )}
                    </h1>
                    <p>
                      {t(
                        "Meet the producers, hosts and storytellers who make Liwa memorable. Your next visit starts with a local connection.",
                        "تعرّف على المنتجين والمضيفين ورواة القصص في ليوا.",
                      )}
                    </p>
                    <button
                      className="secondary"
                      onClick={() => setPage("journey")}
                    >
                      Build my journey →
                    </button>
                  </div>
                  <Stats
                    items={[
                      [
                        "Local offers",
                        state.listings.filter((l) => l.status === "published")
                          .length,
                        "Illustrative catalogue",
                      ],
                      [
                        "Places to explore",
                        state.places.length,
                        "Editorial demo records",
                      ],
                      ["My passport", state.stamps.length, "Demo check-ins"],
                      [
                        "My orders",
                        state.orders.filter((o) => o.user_id === user?.id)
                          .length,
                        "Persisted in D1",
                      ],
                    ]}
                  />
                  <div className="section-heading">
                    <h2>Rooted in Liwa</h2>
                    <button className="quiet" onClick={() => setPage("shop")}>
                      Browse the market →
                    </button>
                  </div>
                  <div className="grid three">
                    {state.listings
                      .filter((l) => l.status === "published")
                      .slice(0, 3)
                      .map(listingCard)}
                  </div>
                </>
              )}
              {["shop", "experiences"].includes(page) && (
                <>
                  <div className="page-heading">
                    <div>
                      <p className="eyebrow">SUPPORT LOCAL LIVELIHOODS</p>
                      <h1>
                        {page === "shop"
                          ? "The local market"
                          : "Make time for an experience"}
                      </h1>
                      <p>Sample offers for testing purchases and bookings.</p>
                    </div>
                  </div>
                  <div className="row" style={{ marginBottom: 20 }}>
                    <input
                      aria-label="Search offers"
                      style={{ flex: 2 }}
                      placeholder="Search products, hosts or places"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    <select
                      aria-label="Category"
                      style={{ flex: 1 }}
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      <option value="all">All types</option>
                      {(page === "shop"
                        ? ["product", "harvest"]
                        : ["rental", "experience", "service", "event"]
                      ).map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                    <input
                      aria-label="Maximum price"
                      style={{ flex: 1 }}
                      type="number"
                      min="0"
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(+e.target.value)}
                      title="Maximum price AED"
                    />
                  </div>
                  <div className="grid three">
                    {state.listings
                      .filter(
                        (l) =>
                          l.status === "published" &&
                          (page === "shop"
                            ? ["product", "harvest"].includes(l.kind)
                            : !["product", "harvest"].includes(l.kind)) &&
                          (category === "all" || l.kind === category) &&
                          l.price <= maxPrice &&
                          (l.name + " " + l.description)
                            .toLowerCase()
                            .includes(search.toLowerCase()),
                      )
                      .map(listingCard)}
                  </div>
                </>
              )}
              {page === "events" && (
                <>
                  <div className="page-heading">
                    <div>
                      <p className="eyebrow">BEYOND THE SEASON</p>
                      <h1>Stories worth returning for</h1>
                    </div>
                  </div>
                  <div className="grid three">
                    {state.places.map((p) => (
                      <Card
                        key={p.id}
                        title={lang === "ar" ? p.name_ar : p.name}
                      >
                        <div className="cover">{p.icon}</div>
                        <Badge tone="warning">EDITORIAL DEMO</Badge>
                        <p>{p.story}</p>
                        <p className="subtle">
                          {p.source} · {p.duration} minutes
                        </p>
                        <div className="row">
                          <button
                            className="secondary"
                            onClick={() => {
                              setForm({ place_id: p.id, notes: "" });
                              setModal("feedback");
                            }}
                          >
                            Report a change
                          </button>
                          <button
                            className="quiet"
                            onClick={() => {
                              if ("speechSynthesis" in window) {
                                speechSynthesis.cancel();
                                let u = new SpeechSynthesisUtterance(
                                  lang === "ar" ? p.name_ar : p.story,
                                );
                                u.lang = lang === "ar" ? "ar" : "en";
                                speechSynthesis.speak(u);
                              }
                            }}
                          >
                            Listen
                          </button>
                        </div>
                      </Card>
                    ))}
                  </div>
                  <h2 style={{ margin: "25px 0" }}>Off-season events</h2>
                  <div className="grid three">
                    {state.listings
                      .filter(
                        (l) => l.kind === "event" && l.status === "published",
                      )
                      .map(listingCard)}
                  </div>
                </>
              )}
              {page === "journey" && (
                <>
                  <div className="page-heading">
                    <div>
                      <p className="eyebrow">A DAY, YOUR WAY</p>
                      <h1>Plan your Liwa journey</h1>
                    </div>
                  </div>
                  <div className="wide-grid">
                    <Card title="Your preferences">
                      <div className="grid">
                        <Field label="Interest">
                          <select
                            value={planner.interest}
                            onChange={(e) =>
                              setPlanner({
                                ...planner,
                                interest: e.target.value,
                              })
                            }
                          >
                            {["All", "Culture", "Nature", "Food"].map((x) => (
                              <option key={x}>{x}</option>
                            ))}
                          </select>
                        </Field>
                        <Field
                          label="Available hours"
                          type="number"
                          min="1"
                          max="24"
                          value={planner.hours}
                          onChange={(e) =>
                            setPlanner({ ...planner, hours: +e.target.value })
                          }
                        />
                        <Field
                          label="Budget (AED)"
                          type="number"
                          min="0"
                          value={planner.budget}
                          onChange={(e) =>
                            setPlanner({ ...planner, budget: +e.target.value })
                          }
                        />
                      </div>
                      <button
                        onClick={() => {
                          let minutes = 0;
                          const stops = state.places
                            .filter(
                              (p) =>
                                planner.interest === "All" ||
                                p.category === planner.interest,
                            )
                            .filter((p) => {
                              if (
                                minutes + p.duration + 20 >
                                planner.hours * 60
                              )
                                return false;
                              minutes += p.duration + 20;
                              return true;
                            });
                          setPlan({
                            stops,
                            offers: state.listings
                              .filter(
                                (l) =>
                                  l.status === "published" &&
                                  l.price <= planner.budget,
                              )
                              .slice(0, 2),
                            minutes,
                          });
                        }}
                      >
                        Create itinerary
                      </button>
                      <p className="subtle">
                        Rule-based suggestions, not a live AI or
                        route-optimisation service. Travel allowances are
                        illustrative; verify opening hours and access.
                      </p>
                      {plan && (
                        <>
                          <h3 style={{ marginTop: 20 }}>
                            Your suggested stops
                          </h3>
                          {plan.stops.map((p, i) => (
                            <div className="list-item" key={p.id}>
                              <Badge>STOP {i + 1}</Badge>
                              <h3>{p.name}</h3>
                              <p>
                                {p.duration} minutes + 20-minute illustrative
                                travel allowance
                              </p>
                            </div>
                          ))}
                          {!plan.stops.length && (
                            <Empty>No stops fit these preferences.</Empty>
                          )}
                          <Download data={plan} name="liwa_journey.json" />
                        </>
                      )}
                    </Card>
                    <Card title="Explore the region">
                      <div className="map">
                        <MapContainer
                          center={[23.13, 53.79]}
                          zoom={12}
                          scrollWheelZoom={false}
                        >
                          <TileLayer
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            attribution="© OpenStreetMap contributors"
                          />
                          {state.places.map((p) => (
                            <CircleMarker
                              key={p.id}
                              center={[p.lat, p.lon]}
                              pathOptions={{ color: "#087f72" }}
                            >
                              <Tooltip>{p.name}</Tooltip>
                            </CircleMarker>
                          ))}
                        </MapContainer>
                      </div>
                      <p className="subtle">
                        Illustrative destination points, not verified venue
                        entrances.
                      </p>
                    </Card>
                  </div>
                  {plan && (
                    <>
                      <h2 style={{ margin: "24px 0" }}>
                        Within your per-offer budget
                      </h2>
                      <div className="grid three">
                        {plan.offers.map(listingCard)}
                      </div>
                    </>
                  )}
                </>
              )}
              {page === "passport" && (
                <>
                  <div className="hero">
                    <p className="eyebrow">YOUR AL DHAFRA PASSPORT</p>
                    <h1>Every stamp has a story.</h1>
                    <p>
                      Explore sample places and collect persistent demonstration
                      stamps.
                    </p>
                    <Badge tone="warning">
                      DEMO QR CODES • NOT VERIFIED PHYSICAL VISITS
                    </Badge>
                  </div>
                  <div className="grid">
                    <Card title="Check in">
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (requireUser())
                            await action("stamp", { code: form.code }, false);
                        }}
                      >
                        <Field
                          label="Enter a demo QR code"
                          value={form.code || ""}
                          onChange={(e) =>
                            setForm({ ...form, code: e.target.value })
                          }
                          required
                        />
                        <button disabled={busy}>Collect stamp</button>
                      </form>
                      <p className="subtle">
                        A phone camera can read the displayed QR and show its
                        text. Enter that code here. BLE and GPS presence
                        verification are not connected.
                      </p>
                      {state.places.map((p) => (
                        <div className="farm-row" key={p.id}>
                          <div>
                            <strong>{p.name}</strong>
                            <small>{p.qr_code}</small>
                          </div>
                          <button
                            className="secondary"
                            onClick={async () => {
                              setQr(await QRCode.toDataURL(p.qr_code));
                              setModal("qr");
                            }}
                          >
                            QR
                          </button>
                        </div>
                      ))}
                    </Card>
                    <Card title="My stamps">
                      {state.stamps.map((s) => (
                        <div className="stamp" key={s.id}>
                          <b>✦</b>
                          <div>
                            <h3>{s.name}</h3>
                            <p className="subtle">
                              {new Date(s.created_at).toLocaleDateString()} ·
                              demo check-in
                            </p>
                          </div>
                        </div>
                      ))}
                      {!state.stamps.length && (
                        <Empty>Your first discovery awaits.</Empty>
                      )}
                    </Card>
                  </div>
                </>
              )}
              {page === "orders" && (
                <>
                  <div className="page-heading">
                    <h1>Orders & bookings</h1>
                    <button className="secondary" onClick={load}>
                      Refresh
                    </button>
                  </div>
                  {!user && (
                    <button onClick={() => setModal("login")}>
                      Sign in to see orders
                    </button>
                  )}
                  <div className="grid">
                    <Card title="Product orders">
                      {state.orders
                        .filter((o) => o.user_id === user?.id)
                        .map((o) => (
                          <div className="list-item" key={o.id}>
                            <Badge>{o.status}</Badge>
                            <h3 style={{ marginTop: 10 }}>
                              AED {o.total} · {o.id.slice(0, 8)}
                            </h3>
                            <p className="subtle">
                              {o.payment_status} · {o.fulfilment}
                            </p>
                            {o.items.map((i) => (
                              <div
                                className="row"
                                key={i.listing_id}
                                style={{ margin: "10px 0" }}
                              >
                                <span>
                                  {i.quantity} × {i.name} · {i.status}
                                </span>
                                {i.status === "placed" && (
                                  <button
                                    className="quiet"
                                    onClick={() =>
                                      action(
                                        "order_status",
                                        {
                                          id: o.id,
                                          listing_id: i.listing_id,
                                          status: "cancelled",
                                        },
                                        false,
                                      )
                                    }
                                  >
                                    Cancel line
                                  </button>
                                )}
                                <button
                                  className="quiet"
                                  onClick={() => add({ id: i.listing_id })}
                                >
                                  Reorder
                                </button>
                              </div>
                            ))}
                            {o.history.map((h, i) => (
                              <p className="subtle" key={i}>
                                {new Date(h.at).toLocaleString()} · {h.status}
                              </p>
                            ))}
                          </div>
                        ))}
                      {!state.orders.length && <Empty>No orders yet.</Empty>}
                    </Card>
                    <Card title="Experience bookings">
                      {state.bookings
                        .filter((b) => b.user_id === user?.id)
                        .map((b) => (
                          <div className="list-item" key={b.id}>
                            <h3>{b.name}</h3>
                            <p>
                              {b.date} · {b.quantity} guest(s) · AED {b.total}
                            </p>
                            <Badge>{b.status}</Badge>
                            {b.status === "confirmed" && (
                              <button
                                className="quiet"
                                onClick={() =>
                                  action(
                                    "booking_status",
                                    { id: b.id, status: "cancelled" },
                                    false,
                                  )
                                }
                              >
                                Cancel booking
                              </button>
                            )}
                          </div>
                        ))}
                      {!state.bookings.length && (
                        <Empty>No bookings yet.</Empty>
                      )}
                    </Card>
                  </div>
                  <Card title="Followed producers" className="full">
                    {state.follows.map((f) => (
                      <p key={f.id}>
                        {f.seller_id} · Seasonal updates:{" "}
                        {f.marketing ? "opted in" : "off"}{" "}
                        <button
                          className="quiet"
                          onClick={() =>
                            action(
                              "record",
                              {
                                collection: "follows",
                                record: {
                                  seller_id: f.seller_id,
                                  marketing: !f.marketing,
                                },
                              },
                              false,
                            )
                          }
                        >
                          Change preference
                        </button>
                      </p>
                    ))}
                    <p className="subtle">
                      Preferences are saved. No marketing messages are sent in
                      this build.
                    </p>
                  </Card>
                </>
              )}
              {page === "seller" && seller && (
                <>
                  <div className="page-heading">
                    <div>
                      <p className="eyebrow">YOUR LOCAL BUSINESS</p>
                      <h1>Producer workspace</h1>
                    </div>
                    <div className="row">
                      <button
                        className="secondary"
                        onClick={() => openRecord("profiles")}
                      >
                        Business profile
                      </button>
                      <button
                        onClick={() => {
                          setListing(initial_listing);
                          setModal("listing");
                        }}
                      >
                        + Add offer
                      </button>
                    </div>
                  </div>
                  <Stats
                    items={[
                      [
                        "My listings",
                        state.listings.filter((l) => l.seller_id === user.id)
                          .length,
                        "Drafts and published",
                      ],
                      [
                        "Received orders",
                        state.orders.filter((o) =>
                          o.items.some((i) => i.seller_id === user.id),
                        ).length,
                        "Database records",
                      ],
                      [
                        "Bookings",
                        state.bookings.filter((b) => b.seller_id === user.id)
                          .length,
                        "Capacity checked",
                      ],
                      [
                        "Demo sales value",
                        "AED " +
                          state.orders.reduce(
                            (n, o) =>
                              n +
                              o.items
                                .filter(
                                  (i) =>
                                    i.seller_id === user.id &&
                                    i.status !== "cancelled",
                                )
                                .reduce((a, i) => a + i.price * i.quantity, 0),
                            0,
                          ),
                        "Not revenue or settled funds",
                      ],
                    ]}
                  />
                  <Card title="Offers">
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Offer</th>
                            <th>Type</th>
                            <th>Price</th>
                            <th>Stock / capacity</th>
                            <th>Status</th>
                            <th>Manage</th>
                          </tr>
                        </thead>
                        <tbody>
                          {state.listings
                            .filter((l) => l.seller_id === user.id)
                            .map((l) => (
                              <tr key={l.id}>
                                <td>
                                  <strong>{l.name}</strong>
                                </td>
                                <td>{l.kind}</td>
                                <td>AED {l.price}</td>
                                <td>
                                  {l.stock} / {l.capacity}
                                </td>
                                <td>
                                  <Badge
                                    tone={
                                      l.status === "published" ? "" : "warning"
                                    }
                                  >
                                    {l.status}
                                  </Badge>
                                </td>
                                <td><button className="quiet" onClick={()=>{setListing(l);setModal('listing')}}>Edit</button></td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                  <div className="grid" style={{ marginTop: 20 }}>
                    <Card title="Fulfilment desk">
                      {state.orders
                        .filter((o) =>
                          o.items.some((i) => i.seller_id === user.id),
                        )
                        .map((o) => (
                          <div className="list-item" key={o.id}>
                            <h3>Order {o.id.slice(0, 8)}</h3>
                            <p>
                              {o.fulfilment} · {o.payment_status}
                            </p>
                            {o.items
                              .filter((i) => i.seller_id === user.id)
                              .map((i) => (
                                <div key={i.listing_id}>
                                  <p>
                                    {i.quantity} × {i.name} · <b>{i.status}</b>
                                  </p>
                                  <div className="row">
                                    {(
                                      {
                                        placed: ["accepted", "cancelled"],
                                        accepted: ["ready", "cancelled"],
                                        ready: [
                                          "out_for_delivery",
                                          "completed",
                                        ],
                                        out_for_delivery: ["completed"],
                                      }[i.status] || []
                                    ).map((status) => (
                                      <button
                                        key={status}
                                        className="secondary"
                                        onClick={() =>
                                          action(
                                            "order_status",
                                            {
                                              id: o.id,
                                              listing_id: i.listing_id,
                                              status,
                                            },
                                            false,
                                          )
                                        }
                                      >
                                        {status.replaceAll("_", " ")}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              ))}
                          </div>
                        ))}
                      {!state.orders.length && (
                        <Empty>Orders will appear here after checkout.</Empty>
                      )}
                    </Card>
                    <Card title="Booking calendar">
                      {state.bookings
                        .filter((b) => b.seller_id === user.id)
                        .map((b) => (
                          <div className="list-item" key={b.id}>
                            <h3>{b.name}</h3>
                            <p>
                              {b.date} · {b.quantity} guest(s) · {b.status}
                            </p>
                            {b.status === "confirmed" && (
                              <div className="row">
                                {["completed", "cancelled"].map((status) => (
                                  <button
                                    className="secondary"
                                    key={status}
                                    onClick={() =>
                                      action(
                                        "booking_status",
                                        { id: b.id, status },
                                        false,
                                      )
                                    }
                                  >
                                    {status}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                    </Card>
                  </div>
                </>
              )}
              {page === "planning" && seller && (
                <>
                  <div className="page-heading">
                    <div>
                      <p className="eyebrow">FROM PLOT TO MARKET</p>
                      <h1>Farm enterprise</h1>
                    </div>
                    <button
                      onClick={() => {
                        setForm({
                          name: "",
                          crop: "Dates",
                          length: 50,
                          width: 40,
                          eto: 5,
                          kc: 0.7,
                          efficiency: 85,
                          work_rate: 1000,
                          yield_rate: 0.5,
                        });
                        setModal("plots");
                      }}
                    >
                      + Add plot
                    </button>
                  </div>
                  <div className="notice">
                    Planning estimates use your assumptions. No trained yield
                    model, laboratory nutrient analysis or agronomic
                    recommendation is claimed.
                  </div>
                  <div className="grid">
                    {state.plots.map((p) => {
                      let area = p.length * p.width;
                      return (
                        <Card key={p.id} title={p.name}>
                          {p.photo && <img className="photo" src={p.photo} />}
                          <p>
                            {p.crop} · {area} m² · expected harvest{" "}
                            {p.harvest_date || "not entered"}
                          </p>
                          <Stats
                            items={[
                              [
                                "Water",
                                Math.round(
                                  (area * p.eto * p.kc) / (p.efficiency / 100),
                                ) + " L/day",
                              ],
                              [
                                "Labour",
                                Math.ceil(area / p.work_rate) + " worker-days",
                              ],
                            ]}
                          />
                          <p>
                            Yield scenario: {Math.round(area * p.yield_rate)}{" "}
                            kg. All figures are estimates from entered rates.
                          </p>
                          <button
                            onClick={() => {
                              setListing({
                                ...initial_listing,
                                kind: "harvest",
                                name: p.crop + " future harvest",
                                stock: Math.floor(area * p.yield_rate),
                                description:
                                  "Estimated supply; confirmation required before fulfilment.",
                              });
                              setModal("listing");
                            }}
                          >
                            Create harvest offer
                          </button>
                        </Card>
                      );
                    })}
                    {!state.plots.length && (
                      <Empty>
                        Add a plot to model water, labour and harvest scenarios.
                      </Empty>
                    )}
                    <Card title="Surplus to value">
                      <p>
                        Select suitable, unspoiled produce before considering
                        processing.
                      </p>
                      <Field label="Produce">
                        <select
                          value={form.produce || "dates"}
                          onChange={(e) =>
                            setForm({ ...form, produce: e.target.value })
                          }
                        >
                          <option value="dates">Dates</option>
                          <option value="vegetables">Vegetables</option>
                          <option value="milk">Milk</option>
                        </select>
                      </Field>
                      <h3>
                        {
                          {
                            dates: "Date paste, packed dates or drying",
                            vegetables:
                              "Grading, chilled packs or validated preserves",
                            milk: "Refer to a licensed dairy processor",
                          }[form.produce || "dates"]
                        }
                      </h3>
                      <p>
                        Review equipment, food safety, validated shelf life,
                        packaging, processing costs and buyer demand before
                        making a commercial offer.
                      </p>
                      <Badge tone="warning">
                        RULE-BASED IDEAS • NO PROCESSOR CONNECTED
                      </Badge>
                    </Card>
                  </div>
                </>
              )}
              {page === "funding" && seller && (
                <>
                  <div className="page-heading">
                    <h1>Support for farm enterprises</h1>
                  </div>
                  <div className="grid">
                    <Card title="Financing enquiry">
                      <p>
                        Prepare a consent-based application for future partner
                        review. No lender is connected; no financing is approved
                        or disbursed.
                      </p>
                      <button onClick={() => openRecord("finance")}>
                        Create enquiry
                      </button>
                      {state.finance.map((f) => (
                        <div className="list-item" key={f.id}>
                          <h3>AED {f.amount}</h3>
                          <p>{f.purpose}</p>
                          <Badge>{f.status}</Badge>
                          {f.review_note && <p>{f.review_note}</p>}
                        </div>
                      ))}
                      <p className="subtle">
                        Structure, profit rate and Sharia compliance require
                        assessment by a qualified financing partner and its
                        advisers.
                      </p>
                    </Card>
                    <Card title="Livestock & veterinary records">
                      <p>
                        Record group observations, vet references and follow-up
                        dates. This module does not diagnose disease or
                        prescribe medication.
                      </p>
                      <button onClick={() => openRecord("care")}>
                        + Care record
                      </button>
                      {state.care.map((c) => (
                        <div className="list-item" key={c.id}>
                          <h3>
                            {c.name} · {c.species}
                          </h3>
                          <p>{c.notes}</p>
                          <p className="subtle">
                            Vet: {c.vet || "not entered"} · follow-up{" "}
                            {c.follow_up}
                          </p>
                        </div>
                      ))}
                    </Card>
                  </div>
                </>
              )}
              {page === "admin" && user?.role === "admin" && (
                <>
                  <div className="page-heading">
                    <div>
                      <p className="eyebrow">TRUST & OPERATIONS</p>
                      <h1>Review centre</h1>
                    </div>
                    <button
                      className="secondary"
                      onClick={async () => {
                        try {
                          let data = await api("export", {});
                          let a = document.createElement("a"),
                            url = URL.createObjectURL(
                              new Blob([JSON.stringify(data, null, 2)], {
                                type: "application/json",
                              }),
                            );
                          a.href = url;
                          a.download = "emirates_quest_export.json";
                          a.click();
                          setTimeout(() => URL.revokeObjectURL(url), 1000);
                        } catch (e) {
                          setError(e.message);
                        }
                      }}
                    >
                      Export database JSON
                    </button>
                  </div>
                  <div className="grid">
                    <Card title="Listing approvals">
                      {state.listings
                        .filter((l) => l.status !== "published")
                        .map((l) => (
                          <div className="list-item" key={l.id}>
                            <h3>{l.name}</h3>
                            <p>
                              {l.seller_name} · {l.kind} · AED {l.price}
                            </p>
                            <div className="row">
                              {["published", "rejected"].map((status) => (
                                <button
                                  key={status}
                                  onClick={() =>
                                    action(
                                      "listing_status",
                                      { id: l.id, status },
                                      false,
                                    )
                                  }
                                >
                                  {status}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      {!state.listings.some(
                        (l) => l.status !== "published",
                      ) && <Empty>No pending listings.</Empty>}
                    </Card>
                    <Card title="Connection status">
                      {[
                        "Payments: demo / COD records only",
                        "Delivery: manual status only",
                        "BLE / GPS verification: not connected",
                        "Government APIs: not connected",
                        "Funding partners: not connected",
                        "Messages: preferences saved, no sends",
                      ].map((x) => (
                        <p key={x}>{x}</p>
                      ))}
                    </Card>
                    {["feedback", "finance", "volunteers"].map((kind) => (
                      <Card
                        key={kind}
                        title={kind[0].toUpperCase() + kind.slice(1)}
                      >
                        {state[kind].map((r) => (
                          <div className="list-item" key={r.id}>
                            <Badge>{r.status}</Badge>
                            <p>
                              {r.notes || r.purpose || r.name}{" "}
                              {r.amount ? " · AED " + r.amount : ""}
                            </p>
                            <button
                              className="secondary"
                              onClick={() => {
                                setForm({
                                  collection: kind,
                                  id: r.id,
                                  note: "",
                                  status: "reviewed",
                                });
                                setModal("review");
                              }}
                            >
                              Review
                            </button>
                          </div>
                        ))}
                        {!state[kind].length && <Empty>No records.</Empty>}
                      </Card>
                    ))}
                    <Card title="Tourism record stewardship">
                      {state.places.map((p) => (
                        <div className="list-item" key={p.id}>
                          <strong>{p.name}</strong>
                          <p>{p.source}</p>
                          <button
                            className="secondary"
                            onClick={() => {
                              setForm({
                                id: p.id,
                                story: p.story,
                                source: p.source,
                              });
                              setModal("place");
                            }}
                          >
                            Edit reviewed content
                          </button>
                        </div>
                      ))}
                    </Card>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </main>
      {toast && <div className="toast">{toast}</div>}
      {modal && (
        <Modal
          title={
            typeof modal === "object"
              ? modal.name
              : {
                  login: register ? "Create your account" : "Welcome back",
                  cart: "Your basket",
                  listing: "Create an offer",
                  plots: "Farm planning inputs",
                  finance: "Financing enquiry",
                  care: "Livestock care record",
                  feedback: "Report a correction",
                  review: "Review record",
                  profiles: "Business profile",
                  volunteers: "Volunteer registration",
                  place: "Edit tourism content",
                  qr: "Demonstration QR code",
                }[modal] || "Details"
          }
          onClose={() => {
            setModal(null);
            setError("");
          }}
        >
          {error && <div className="error">{error}</div>}
          {modal === "login" && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                try {
                  let r = await api(register ? "register" : "login", auth);
                  sessionStorage.setItem("eq_token", r.token);
                  setUser(r.user);
                  await load();
                  setModal(null);
                  setError("");
                  setPage(
                    r.user.role === "seller"
                      ? "seller"
                      : r.user.role === "admin"
                        ? "admin"
                        : "discover",
                  );
                } catch (e) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <div className="notice">
                Demo accounts: admin/admin, seller/seller, visitor/visitor. Use
                fictional data only.
              </div>
              <Field
                label="Username"
                autoComplete="username"
                required
                value={auth.username}
                onChange={(e) => setAuth({ ...auth, username: e.target.value })}
              />
              <Field
                label="Password"
                type="password"
                autoComplete={register ? "new-password" : "current-password"}
                required
                value={auth.password}
                onChange={(e) => setAuth({ ...auth, password: e.target.value })}
              />
              {register && (
                <Field label="Account type">
                  <select
                    value={auth.role}
                    onChange={(e) => setAuth({ ...auth, role: e.target.value })}
                  >
                    <option value="visitor">Visitor</option>
                    <option value="seller">Producer / host</option>
                  </select>
                </Field>
              )}
              <div className="row">
                <button disabled={busy}>
                  {register ? "Register" : "Sign in"}
                </button>
                <button
                  type="button"
                  className="quiet"
                  onClick={() => setRegister(!register)}
                >
                  {register ? "Already registered?" : "Create account"}
                </button>
              </div>
            </form>
          )}
          {modal === "cart" && (
            <>
              <div className="notice">
                Demonstration checkout. No real payment is collected.
              </div>
              {cart.map((c) => {
                let l = state?.listings.find((l) => l.id === c.id);
                return (
                  <div key={c.id} className="farm-row">
                    <div>
                      <strong>{l?.name || "Unavailable product"}</strong>
                      <small>AED {l?.price || 0} each</small>
                    </div>
                    <input
                      aria-label={"Quantity " + l?.name}
                      style={{ width: 75 }}
                      type="number"
                      min="1"
                      max="100"
                      value={c.quantity}
                      onChange={(e) =>
                        setCart(
                          cart.map((i) =>
                            i.id === c.id
                              ? { ...i, quantity: +e.target.value }
                              : i,
                          ),
                        )
                      }
                    />
                    <button
                      className="quiet"
                      onClick={() => setCart(cart.filter((i) => i.id !== c.id))}
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
              {!cart.length ? (
                <Empty>Your basket is empty.</Empty>
              ) : (
                <>
                  <h3 style={{ margin: "20px 0" }}>
                    Total AED{" "}
                    {cart
                      .reduce(
                        (n, c) =>
                          n +
                          (state?.listings.find((l) => l.id === c.id)?.price ||
                            0) *
                            c.quantity,
                        0,
                      )
                      .toFixed(2)}
                  </h3>
                  <Field label="Fulfilment">
                    <select
                      value={fulfilment}
                      onChange={(e) => setFulfilment(e.target.value)}
                    >
                      <option value="pickup">Pickup</option>
                      <option value="delivery">
                        Delivery request (manual)
                      </option>
                    </select>
                  </Field>
                  {fulfilment === "delivery" && (
                    <Field
                      label="Demo address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  )}
                  <Field label="Payment">
                    <select
                      value={payment}
                      onChange={(e) => setPayment(e.target.value)}
                    >
                      <option value="cod">Cash on delivery / pickup</option>
                      <option value="demo_payment">
                        Simulated payment — no money
                      </option>
                    </select>
                  </Field>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      if (!requireUser()) return;
                      let r = await action("checkout", {
                        items: cart,
                        payment,
                        fulfilment,
                        address,
                        idempotency_key: key,
                      });
                      if (r) {
                        setCart([]);
                        setPage("orders");
                        setKey(crypto.randomUUID());
                      }
                    }}
                  >
                    Place demonstration order
                  </button>
                </>
              )}
            </>
          )}
          {typeof modal === "object" && (
            <>
              <div className="cover">
                {modal.photo ? <img src={modal.photo} /> : modal.icon}
              </div>
              <Badge tone="warning">FICTIONAL OFFER</Badge>
              <p>{modal.description}</p>
              <p>
                {modal.location} · {modal.language}
                <br />
                Access: {modal.accessibility}
                <br />
                Availability: {modal.available_from} to {modal.available_to}
              </p>
              <p>{modal.terms}</p>
              <strong className="price">AED {modal.price}</strong>
              {["product", "harvest"].includes(modal.kind) ? (
                <>
                  <p>Remaining quantity: {modal.stock}</p>
                  <button
                    disabled={!modal.stock}
                    onClick={() => {
                      add(modal);
                      setModal(null);
                    }}
                  >
                    Add to basket
                  </button>
                </>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (requireUser()) {
                      let r = await action("book", {
                        listing_id: modal.id,
                        date: form.date,
                        quantity: +form.quantity,
                        idempotency_key: key,
                      });
                      if (r) setPage("orders");
                    }
                  }}
                >
                  <div className="grid">
                    <Field
                      label="Date"
                      type="date"
                      min={new Date().toISOString().slice(0, 10)}
                      required
                      value={form.date || ""}
                      onChange={(e) =>
                        setForm({ ...form, date: e.target.value })
                      }
                    />
                    <Field
                      label="Guests / units"
                      type="number"
                      min="1"
                      max={modal.capacity}
                      required
                      value={form.quantity || 1}
                      onChange={(e) =>
                        setForm({ ...form, quantity: e.target.value })
                      }
                    />
                  </div>
                  <p>Pay on arrival record only; no real venue is reserved.</p>
                  <button disabled={busy}>Confirm demo booking</button>
                </form>
              )}
              <p />
              <button
                className="secondary"
                onClick={() => {
                  if (requireUser())
                    action(
                      "record",
                      {
                        collection: "follows",
                        record: { seller_id: modal.seller_id, marketing: true },
                      },
                      false,
                    );
                }}
              >
                Follow producer & opt into seasonal updates
              </button>
            </>
          )}
          {modal === "listing" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                action(listing.id ? "listing_update" : "listings", listing);
              }}
            >
              <div className="grid">
                {[
                  ["name", "Offer name"],
                  ["name_ar", "Arabic name"],
                  ["location", "Location"],
                  ["origin", "Origin declaration"],
                ].map(([k, label]) => (
                  <Field
                    key={k}
                    label={label}
                    required={k === "name"}
                    value={listing[k]}
                    onChange={(e) =>
                      setListing({ ...listing, [k]: e.target.value })
                    }
                  />
                ))}
                <Field label="Offer type">
                  <select
                    value={listing.kind}
                    onChange={(e) =>
                      setListing({ ...listing, kind: e.target.value })
                    }
                  >
                    {[
                      "product",
                      "harvest",
                      "experience",
                      "rental",
                      "service",
                      "event",
                    ].map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </Field>
                {[
                  ["price", "Price AED", 0],
                  ["stock", "Product stock / forecast quantity", 0],
                  ["capacity", "Daily booking capacity", 1],
                ].map(([k, label, min]) => (
                  <Field
                    key={k}
                    label={label}
                    type="number"
                    min={min}
                    step={k === "price" ? ".01" : "1"}
                    required
                    value={listing[k]}
                    onChange={(e) =>
                      setListing({ ...listing, [k]: e.target.value })
                    }
                  />
                ))}
                {["available_from", "available_to"].map((k) => (
                  <Field
                    key={k}
                    label={k.replaceAll("_", " ")}
                    type="date"
                    value={listing[k]}
                    onChange={(e) =>
                      setListing({ ...listing, [k]: e.target.value })
                    }
                  />
                ))}
              </div>
              <Field label="Description">
                <textarea
                  required
                  value={listing.description}
                  onChange={(e) =>
                    setListing({ ...listing, description: e.target.value })
                  }
                />
              </Field>
              <Field label="Terms / cancellation">
                <textarea
                  value={listing.terms}
                  onChange={(e) =>
                    setListing({ ...listing, terms: e.target.value })
                  }
                />
              </Field>
              <Field label="Photo (under 250 KB)">
                <FileInput
                  onValue={(photo) => setListing({ ...listing, photo })}
                />
              </Field>
              <button disabled={busy}>Save for review</button>
            </form>
          )}
          {modal === "plots" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                action("record", { collection: "plots", record: form });
              }}
            >
              <div className="grid">
                {[
                  ["name", "Plot name", "text"],
                  ["crop", "Crop", "text"],
                  ["length", "Length m", "number"],
                  ["width", "Width m", "number"],
                  ["eto", "Assumed ET₀ mm/day", "number"],
                  ["kc", "Crop coefficient assumption", "number"],
                  ["efficiency", "Irrigation efficiency %", "number"],
                  ["work_rate", "Area per worker-day m²", "number"],
                  ["yield_rate", "Yield assumption kg/m²", "number"],
                  ["harvest_date", "Expected harvest date", "date"],
                ].map(([k, label, type]) => (
                  <Field
                    key={k}
                    label={label}
                    required={k !== "harvest_date"}
                    type={type}
                    min={type === "number" ? 0.001 : undefined}
                    max={k === "efficiency" ? 100 : undefined}
                    step="any"
                    value={form[k] || ""}
                    onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                  />
                ))}
              </div>
              <Field label="Plot photo">
                <FileInput onValue={(photo) => setForm({ ...form, photo })} />
              </Field>
              <button disabled={busy}>Save planning record</button>
            </form>
          )}
          {[
            "finance",
            "care",
            "feedback",
            "volunteers",
            "profiles",
            "review",
            "place",
          ].includes(modal) && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!requireUser()) return;
                action(
                  modal === "review"
                    ? "review"
                    : modal === "place"
                      ? "place_update"
                      : "record",
                  modal === "review" || modal === "place"
                    ? form
                    : { collection: modal, record: form },
                );
              }}
            >
              {(modal === "finance"
                ? [
                    ["amount", "Requested amount AED", "number"],
                    ["purpose", "Purpose", "textarea"],
                  ]
                : modal === "care"
                  ? [
                      ["name", "Group / animal name", "text"],
                      ["species", "Species", "text"],
                      ["count", "Number of animals", "number"],
                      ["notes", "Observation or vet instruction", "textarea"],
                      ["vet", "Veterinarian reference", "text"],
                      ["follow_up", "Follow-up", "date"],
                    ]
                  : modal === "feedback"
                    ? [["notes", "What needs correcting?", "textarea"]]
                    : modal === "volunteers"
                      ? [
                          ["name", "Display name", "text"],
                          ["area", "Area", "text"],
                          ["skills", "Interests / skills", "text"],
                        ]
                      : modal === "profiles"
                        ? [
                            ["name", "Business name", "text"],
                            ["origin", "Origin declaration", "text"],
                            ["story", "Your story", "textarea"],
                            ["language", "Languages", "text"],
                          ]
                        : modal === "review"
                          ? [["note", "Review note", "textarea"]]
                          : [
                              ["story", "Description", "textarea"],
                              ["source", "Source reference", "text"],
                            ]
              ).map(([k, label, type]) => (
                <Field key={k} label={label}>
                  {type === "textarea" ? (
                    <textarea
                      required
                      value={form[k] || ""}
                      onChange={(e) =>
                        setForm({ ...form, [k]: e.target.value })
                      }
                    />
                  ) : (
                    <input
                      type={type}
                      min={type === "number" ? 1 : undefined}
                      required={k !== "vet"}
                      value={form[k] || ""}
                      onChange={(e) =>
                        setForm({ ...form, [k]: e.target.value })
                      }
                    />
                  )}
                </Field>
              ))}
              {modal === "finance" && (
                <label className="row">
                  <input
                    type="checkbox"
                    checked={!!form.consent}
                    required
                    onChange={(e) =>
                      setForm({ ...form, consent: e.target.checked })
                    }
                  />
                  I consent to storing this enquiry. No partner receives it
                  automatically.
                </label>
              )}
              {modal === "review" && (
                <Field label="Decision">
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value })
                    }
                  >
                    {["reviewed", "needs_information", "rejected"].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </Field>
              )}
              <p />
              <button disabled={busy}>Save</button>
            </form>
          )}
          {modal === "qr" && (
            <div style={{ textAlign: "center" }}>
              <img alt="Demo check-in QR code" width="250" src={qr} />
              <p>Test code only. Does not establish physical attendance.</p>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

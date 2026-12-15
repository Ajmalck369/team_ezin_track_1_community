const enc = new TextEncoder();
export async function hash(value) {
  return [
    ...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(value))),
  ]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
export async function password_hash(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: enc.encode(salt),
      iterations: 100000,
      hash: "SHA-256",
    },
    key,
    256,
  );
  return [...new Uint8Array(bits)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
export async function add_user(
  db,
  username,
  password,
  role,
  id = crypto.randomUUID(),
) {
  const salt = crypto.randomUUID();
  await db
    .prepare("INSERT OR IGNORE INTO users VALUES(?,?,?,?,?,?)")
    .bind(
      id,
      username,
      await password_hash(password, salt),
      salt,
      role,
      new Date().toISOString(),
    )
    .run();
  return id;
}
export async function authenticate(request, db) {
  const token = (request.headers.get("Authorization") || "").replace(
    /^Bearer /,
    "",
  );
  if (!token) return null;
  return db
    .prepare(
      "SELECT users.id,users.username,users.role FROM sessions JOIN users ON users.id=sessions.user_id WHERE token_hash=? AND expires_at>?",
    )
    .bind(await hash(token), Date.now())
    .first();
}
export async function login(db, username, password) {
  const user = await db
    .prepare("SELECT * FROM users WHERE username=?")
    .bind(username)
    .first();
  if (
    !user ||
    (await password_hash(password, user.salt)) !== user.password_hash
  )
    throw new Error("Invalid username or password");
  const token = crypto.randomUUID() + crypto.randomUUID();
  await db
    .prepare("DELETE FROM sessions WHERE expires_at<?")
    .bind(Date.now())
    .run();
  await db
    .prepare("INSERT INTO sessions VALUES(?,?,?)")
    .bind(await hash(token), user.id, Date.now() + 86400000)
    .run();
  return {
    token,
    user: { id: user.id, username: user.username, role: user.role },
  };
}

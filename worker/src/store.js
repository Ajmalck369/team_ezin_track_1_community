import seed from "./seed.json";
export async function init(db) {
  await db
    .prepare(
      "INSERT OR IGNORE INTO app_state(id,version,payload) VALUES(1,0,?)",
    )
    .bind(JSON.stringify(seed))
    .run();
}
export async function read(db) {
  const r = await db
    .prepare("SELECT payload FROM app_state WHERE id=1")
    .first();
  return JSON.parse(r.payload);
}
export async function mutate(db, fn) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const row = await db
      .prepare("SELECT version,payload FROM app_state WHERE id=1")
      .first();
    const state = JSON.parse(row.payload);
    const result = fn(state);
    const saved = await db
      .prepare(
        "UPDATE app_state SET version=version+1,payload=? WHERE id=1 AND version=?",
      )
      .bind(JSON.stringify(state), row.version)
      .run();
    if (saved.meta.changes === 1) return result;
  }
  throw new Error("Concurrent update; please retry");
}

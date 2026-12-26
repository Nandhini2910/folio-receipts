import { openDB } from "idb";
import { empty, validate, type Vault } from "./domain";
const db = openDB("folio", 1, {
  upgrade(d) {
    d.createObjectStore("ledger");
  },
});
let revision = 0;
export async function read() {
  const row = await (await db).get("ledger", 1);
  revision = row?.revision || 0;
  return row ? validate(row.data) : empty();
}
export async function save(data: Vault) {
  validate(data);
  const expected = revision;
  const tx = (await db).transaction("ledger", "readwrite");
  try {
    const row = await tx.store.get(1);
    if ((row?.revision ?? 0) !== expected)
      throw Error("Records changed elsewhere. Reload Folio before saving.");
    await tx.store.put({ revision: expected + 1, data }, 1);
    await tx.done;
  } catch (error) {
    // An abort rejects the outstanding request and transaction independently.
    // Settle both before returning the original error to the draft.
    await tx.done.catch(() => undefined);
    throw error;
  }
  revision = expected + 1;
  return data;
}

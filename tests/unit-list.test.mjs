import assert from "node:assert/strict";
import test from "node:test";
import { arrange, move } from "../src/lib/unit-list.ts";

const unit = (code, book) => ({ code, book });
const ser = unit("SER", "Analysis"), dpa = unit("DPA", "CSES"), dpb = unit("DPB", "CSES");
const units = [ser, dpa, dpb]; // the Non-uni ones. A07, a uni unit, has the same book as SER
const list = (order, shown = units) => arrange(shown, order).map((b) => [b.title, ...b.units.map((u) => u.code)]);

test("without an order, units stay as the index lists them, and new units go last in their book", () => {
  assert.deepEqual(list([]), [["Analysis", "SER"], ["CSES", "DPA", "DPB"]]);
  assert.deepEqual(list(["DPB", "SER"]), [["CSES", "DPB", "DPA"], ["Analysis", "SER"]]);
});

test("a unit moves inside its book and stops at the ends", () => {
  const order = move(units, units, [], { unit: "DPB" }, -1);
  assert.deepEqual(order, ["SER", "DPB", "DPA"]);
  assert.deepEqual(move(units, units, order, { unit: "DPB" }, -1), order);
  assert.deepEqual(move(units, units, order, { unit: "NOPE" }, 1), order);
});

test("a book moves with its units", () => {
  const order = move(units, units, [], { book: "CSES" }, -1);
  assert.deepEqual(list(order), [["CSES", "DPA", "DPB"], ["Analysis", "SER"]]);
  assert.deepEqual(move(units, units, order, { book: "CSES" }, 1), ["SER", "DPA", "DPB"]);
});

test("a book takes its dropped units along, so it stays put when one of them is added back", () => {
  const shown = [ser, dpb]; // DPA is dropped
  const up = move(units, shown, [], { book: "CSES" }, -1);
  assert.deepEqual(list(up), [["CSES", "DPA", "DPB"], ["Analysis", "SER"]]);
  const down = move(units, shown, up, { book: "CSES" }, 1);
  assert.deepEqual(list(down), [["Analysis", "SER"], ["CSES", "DPA", "DPB"]]);
});

test("the units of the other study mode keep their own order", () => {
  const order = move(units, units, ["C06", "SER", "A07", "DPA", "DPB"], { book: "CSES" }, -1);
  assert.deepEqual(list(order), [["CSES", "DPA", "DPB"], ["Analysis", "SER"]]);
  assert.deepEqual(order.filter((c) => c === "A07" || c === "C06"), ["C06", "A07"]);
});

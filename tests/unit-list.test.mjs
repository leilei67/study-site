import assert from "node:assert/strict";
import test from "node:test";
import { arrange, move } from "../src/lib/unit-list.ts";

const unit = (code, book) => ({ code, book });
const a7 = unit("A07", "Analysis"), ser = unit("SER", "Analysis"), dpa = unit("DPA", "CSES"), dpb = unit("DPB", "CSES");
const all = [a7, ser, dpa, dpb], shown = [ser, dpa, dpb]; // A07 is a uni unit, so Non-uni does not show it
const list = (order, units = shown) => arrange(units, order).map((b) => [b.title, ...b.units.map((u) => u.code)]);

test("without an order, units stay as the index lists them, and new units go last in their book", () => {
  assert.deepEqual(list([]), [["Analysis", "SER"], ["CSES", "DPA", "DPB"]]);
  assert.deepEqual(list(["DPB", "SER"]), [["CSES", "DPB", "DPA"], ["Analysis", "SER"]]);
});

test("a unit moves inside its book and stops at the ends", () => {
  const order = move(all, shown, [], { unit: "DPB" }, -1);
  assert.deepEqual(order, ["A07", "SER", "DPB", "DPA"]);
  assert.deepEqual(move(all, shown, order, { unit: "DPB" }, -1), order);
  assert.deepEqual(move(all, shown, order, { unit: "NOPE" }, 1), order);
});

test("a book moves with its units, and units that are not shown keep their places", () => {
  const order = move(all, shown, [], { book: "CSES" }, -1);
  assert.deepEqual(order, ["A07", "DPA", "DPB", "SER"]);
  assert.deepEqual(list(order), [["CSES", "DPA", "DPB"], ["Analysis", "SER"]]);
  assert.deepEqual(move(all, shown, order, { book: "CSES" }, 1), ["A07", "SER", "DPA", "DPB"]);
});

test("a dropped unit keeps its place in the whole list", () => {
  const order = move(all, [ser, dpb], [], { book: "CSES" }, -1); // DPA is dropped
  assert.deepEqual(list(order, [ser, dpb]), [["CSES", "DPB"], ["Analysis", "SER"]]);
  assert.deepEqual(order, ["A07", "DPB", "DPA", "SER"]);
});

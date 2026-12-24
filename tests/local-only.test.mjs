import assert from "node:assert/strict";
import test from "node:test";
import { isLocalRequest } from "../src/lib/local-only.ts";

test("only pages opened on this Mac get an answer", () => {
  assert.ok(isLocalRequest("GET", "localhost:3100", null));
  assert.ok(isLocalRequest("POST", "127.0.0.1:3100", "http://127.0.0.1:3100"));
  assert.ok(!isLocalRequest("GET", "evil.example:3100", null));
  assert.ok(!isLocalRequest("GET", "localhost.evil.example", null));
  assert.ok(!isLocalRequest("POST", "localhost:3100", "https://evil.example"));
  assert.ok(!isLocalRequest("POST", "localhost:3100", null));
});

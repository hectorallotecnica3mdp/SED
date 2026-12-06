import test from "node:test";
import assert from "node:assert/strict";
import {
  createInitialState,
  getLampStates,
  toggleDevice,
  connectTerminals,
} from "./simulator.js";

test("simple: arranca apagada, enciende con la llave", () => {
  let s = createInitialState();
  assert.equal(getLampStates(s)["lamp-dormitorio"], false);
  s = toggleDevice(s, "switch-dormitorio");
  assert.equal(getLampStates(s)["lamp-dormitorio"], true);
});

test("combinación: cualquier punto cambia el estado", () => {
  let s = createInitialState();
  const before = getLampStates(s)["lamp-estar"];
  s = toggleDevice(s, "switch-estar-a");
  assert.equal(getLampStates(s)["lamp-estar"], !before);
  s = toggleDevice(s, "switch-estar-b");
  assert.equal(getLampStates(s)["lamp-estar"], before);
});

test("cruz: 3 puntos alternan correctamente", () => {
  let s = createInitialState();
  const seen = new Set();
  for (let i = 0; i < 2; i++) {
    for (const id of ["switch-pasillo-a", "switch-pasillo-cross", "switch-pasillo-b"]) {
      s = toggleDevice(s, id);
      seen.add(getLampStates(s)["lamp-pasillo"]);
    }
  }
  assert.deepEqual([...seen].sort(), [false, true]);
});

test("no permite fase↔neutro directo", () => {
  const s = createInitialState();
  assert.throws(() => connectTerminals(s, "source:phase", "source:neutral"), /cortocircuito/i);
});

test("cortar la protección apaga la lámpara", () => {
  let s = createInitialState();
  s = toggleDevice(s, "switch-dormitorio");
  assert.equal(getLampStates(s)["lamp-dormitorio"], true);
  s = toggleDevice(s, "breaker-dormitorio");
  assert.equal(getLampStates(s)["lamp-dormitorio"], false);
});
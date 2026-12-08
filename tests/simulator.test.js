import test from "node:test";
import assert from "node:assert/strict";
import {
  addDevice,
  connectTerminals,
  createInitialState,
  disconnectWire,
  getCircuitView,
  getLampStates,
  moveDevice,
  moveWireBend,
  removeDevice,
  resetProtections,
  toggleDevice,
  toggleWireCurve,
} from "../src/simulator.js";

test("a simple switch completes its own lamp circuit", () => {
  const state = createInitialState();
  const on = toggleDevice(state, "switch-dormitorio");

  assert.equal(getCircuitView(state, "dormitorio").lampOn, false);
  assert.equal(getCircuitView(on, "dormitorio").lampOn, true);
  assert.equal(getCircuitView(on, "dormitorio2").lampOn, false);
});

test("either combination switch changes the same lamp", () => {
  const state = createInitialState();
  const on = toggleDevice(state, "switch-estar-a");
  const off = toggleDevice(on, "switch-estar-b");

  assert.equal(getCircuitView(state, "estar").lampOn, false);
  assert.equal(getCircuitView(on, "estar").lampOn, true);
  assert.equal(getCircuitView(off, "estar").lampOn, false);
});

test("the three-point circuit responds to both combination and cross switches", () => {
  const state = createInitialState();
  const combinationOn = toggleDevice(state, "switch-pasillo-a");
  const crossOff = toggleDevice(combinationOn, "switch-pasillo-cross");
  const finalOn = toggleDevice(crossOff, "switch-pasillo-b");

  assert.equal(getCircuitView(state, "pasillo").lampOn, false);
  assert.equal(getCircuitView(combinationOn, "pasillo").lampOn, true);
  assert.equal(getCircuitView(crossOff, "pasillo").lampOn, false);
  assert.equal(getCircuitView(finalOn, "pasillo").lampOn, true);
});

test("general and branch protections interrupt only their intended circuits", () => {
  let state = createInitialState();
  for (const id of [
    "switch-dormitorio",
    "switch-estar-a",
    "switch-pasillo-cross",
    "switch-dormitorio2",
  ]) {
    state = toggleDevice(state, id);
  }

  assert.equal(getCircuitView(state, "dormitorio").lampOn, true);
  const oneBranchOpen = toggleDevice(state, "breaker-estar");
  assert.equal(getCircuitView(oneBranchOpen, "estar").lampOn, false);
  assert.equal(getCircuitView(oneBranchOpen, "dormitorio").lampOn, true);

  const mainOpen = toggleDevice(state, "main");
  const differentialOpen = toggleDevice(state, "differential");
  assert.equal(getCircuitView(mainOpen, "dormitorio").lampOn, false);
  assert.equal(getCircuitView(differentialOpen, "pasillo").lampOn, false);
  assert.equal(getCircuitView(resetProtections(oneBranchOpen), "estar").lampOn, true);
});

test("the meter and principal breaker feed all the sectional circuits", () => {
  let state = createInitialState();
  for (const id of ["switch-dormitorio", "switch-estar-a"]) {
    state = toggleDevice(state, id);
  }
  assert.equal(getCircuitView(state, "dormitorio").lampOn, true);
  assert.equal(getCircuitView(state, "estar").lampOn, true);

  const opened = toggleDevice(state, "principal");
  assert.equal(getCircuitView(opened, "dormitorio").lampOn, false);
  assert.equal(getCircuitView(opened, "estar").lampOn, false);
  assert.match(getCircuitView(opened, "estar").explanation, /interruptor principal está abierto/);
  assert.equal(getCircuitView(resetProtections(opened), "estar").lampOn, true);

  for (const terminal of ["phaseIn", "neutralIn"]) {
    const wire = state.wires.find(({ to }) => to === `meter:${terminal}`);
    const disconnected = disconnectWire(state, wire.id);
    assert.equal(getCircuitView(disconnected, "dormitorio").lampOn, false);
    assert.equal(getCircuitView(disconnected, "estar").lampOn, false);
  }
  const removed = removeDevice(state, "meter");
  assert.equal(getCircuitView(removed, "estar").lampOn, false);
  assert.match(getCircuitView(removed, "estar").explanation, /Falta el medidor/);
});

test("a user can add a component, connect terminals, and break a live path", () => {
  let state = createInitialState();
  state = toggleDevice(state, "switch-dormitorio");
  const lampWire = state.wires.find(
    ({ from, to }) =>
      (from === "switch-dormitorio:out" && to === "lamp-dormitorio:phase") ||
      (to === "switch-dormitorio:out" && from === "lamp-dormitorio:phase"),
  );
  assert.equal(getCircuitView(state, "dormitorio").lampOn, true);

  state = disconnectWire(state, lampWire.id);
  assert.equal(getCircuitView(state, "dormitorio").lampOn, false);
  state = connectTerminals(state, lampWire.from, lampWire.to);
  assert.equal(getCircuitView(state, "dormitorio").lampOn, true);

  const withAddedLamp = addDevice(state, "lamp", 1200, 800);
  const moved = moveDevice(withAddedLamp, "component-1", 1220, 830);
  assert.deepEqual(
    moved.devices.find(({ id }) => id === "component-1"),
    { id: "component-1", type: "lamp", name: "lamp", x: 1220, y: 830 },
  );
});

test("a cable cannot directly short two terminals on one component", () => {
  const state = createInitialState();

  assert.throws(
    () =>
      connectTerminals(
        state,
        "lamp-dormitorio:phase",
        "lamp-dormitorio:neutral",
      ),
    /componentes distintos/,
  );
});

test("removing a component also removes its connections and preserves the simulation", () => {
  const initial = createInitialState();
  const removedSwitch = removeDevice(initial, "switch-dormitorio");

  assert.equal(
    removedSwitch.devices.some(({ id }) => id === "switch-dormitorio"),
    false,
  );
  assert.equal(
    removedSwitch.wires.some(
      ({ from, to }) =>
        from.startsWith("switch-dormitorio:") ||
        to.startsWith("switch-dormitorio:"),
    ),
    false,
  );
  assert.equal(getCircuitView(removedSwitch, "dormitorio").lampOn, false);

  const removedMain = removeDevice(initial, "main");
  assert.match(
    getCircuitView(removedMain, "estar").explanation,
    /Falta el interruptor general/,
  );
  assert.throws(
    () => removeDevice(initial, "source"),
    /No se puede quitar la alimentación principal/,
  );
});

test("an added lamp responds to its wired branch and protection", () => {
  let state = addDevice(createInitialState(), "lamp", 1200, 850);
  state = connectTerminals(
    state,
    "breaker-dormitorio:phaseOut",
    "component-1:phase",
  );
  state = connectTerminals(
    state,
    "breaker-dormitorio:neutralOut",
    "component-1:neutral",
  );

  assert.equal(getLampStates(state)["component-1"], true);
  assert.equal(
    getLampStates(toggleDevice(state, "breaker-dormitorio"))["component-1"],
    false,
  );
});

test("a two-pole thermomagnetic breaker interrupts the neutral pole too", () => {
  let state = addDevice(createInitialState(), "lamp", 1200, 850);
  state = connectTerminals(
    state,
    "differential:phaseOut",
    "component-1:phase",
  );
  state = connectTerminals(
    state,
    "breaker-dormitorio:neutralOut",
    "component-1:neutral",
  );

  assert.equal(getLampStates(state)["component-1"], true);
  assert.equal(
    getLampStates(toggleDevice(state, "breaker-dormitorio"))["component-1"],
    false,
  );
});

test("a selected cable can be curved and straightened without changing continuity", () => {
  let state = toggleDevice(createInitialState(), "switch-dormitorio");
  const cable = state.wires.find(
    ({ from, to }) =>
      (from === "breaker-dormitorio:phaseOut" && to === "switch-dormitorio:in") ||
      (to === "breaker-dormitorio:phaseOut" && from === "switch-dormitorio:in"),
  );
  const straight = toggleWireCurve(state, cable.id);
  const curved = toggleWireCurve(straight, cable.id);

  assert.equal(straight.wires.find(({ id }) => id === cable.id).curved, false);
  assert.equal(curved.wires.find(({ id }) => id === cable.id).curved, true);
  assert.equal(getCircuitView(curved, "dormitorio").lampOn, true);
  assert.equal(getCircuitView(straight, "dormitorio").lampOn, true);
});

test("a cable bend can be dragged and keeps the circuit connected", () => {
  let state = toggleDevice(createInitialState(), "switch-dormitorio");
  const cable = state.wires.find(
    ({ from, to }) =>
      (from === "switch-dormitorio:out" && to === "lamp-dormitorio:phase") ||
      (to === "switch-dormitorio:out" && from === "lamp-dormitorio:phase"),
  );
  const bent = moveWireBend(state, cable.id, 0, 920, 505);
  const movedCable = bent.wires.find(({ id }) => id === cable.id);

  assert.deepEqual(movedCable.via[0], { x: 920, y: 505 });
  assert.deepEqual(movedCable.via[1], { x: 880, y: 900 });
  assert.equal(movedCable.curved, true);
  assert.equal(getCircuitView(bent, "dormitorio").lampOn, true);
});

test("demo cable routes include visible bends while direct cables remain straight", () => {
  const state = createInitialState();

  assert.ok(state.wires.some(({ via, curved }) => via.length > 0 && curved));
  assert.ok(state.wires.some(({ via, curved }) => via.length === 0 && !curved));
});

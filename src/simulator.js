// simulator.js — motor eléctrico tipado por circuito y polaridad
const terminalNames = {
  source: ["phase", "neutral"],
  breaker: ["phaseIn", "neutralIn", "phaseOut", "neutralOut"],
  differential: ["phaseIn", "neutralIn", "phaseOut", "neutralOut"],
  simple: ["in", "out"],
  combination: ["common", "travelerA", "travelerB"],
  cross: ["leftA", "leftB", "rightA", "rightB"],
  lamp: ["phase", "neutral"],
};

const demoCircuits = [
  { id: "dormitorio", name: "Dormitorio", topology: "simple", breakerId: "breaker-dormitorio", lampId: "lamp-dormitorio" },
  { id: "estar", name: "Estar / comedor", topology: "combinacion", breakerId: "breaker-estar", lampId: "lamp-estar" },
  { id: "pasillo", name: "Pasillo", topology: "cruz", breakerId: "breaker-pasillo", lampId: "lamp-pasillo" },
  { id: "dormitorio2", name: "Dormitorio 2", topology: "simple", breakerId: "breaker-dormitorio2", lampId: "lamp-dormitorio2" },
];

function makeDevice(id, type, name, x, y, extra = {}) {
  if (!terminalNames[type]) throw new RangeError(`Componente desconocido: ${type}`);
  return { id, type, name, x, y, ...extra };
}

function makeWire(id, from, to, circuitId = "general", kind = "phase", via = []) {
  return { id, from, to, circuitId, kind, via, curved: via.length > 0 };
}

// ---------------- Demo ----------------
function createDemoDevices() {
  return [
    makeDevice("source", "source", "Alimentación", 60, 80),
    makeDevice("main", "breaker", "Interruptor general", 192, 80, { closed: true }),
    makeDevice("differential", "differential", "Diferencial general", 318, 80, { closed: true }),
    makeDevice("breaker-dormitorio", "breaker", "Protección dormitorio", 460, 80, { closed: true, circuitId: "dormitorio" }),
    makeDevice("switch-dormitorio", "simple", "Llave simple", 650, 442, { closed: false, circuitId: "dormitorio" }),
    makeDevice("lamp-dormitorio", "lamp", "Luz dormitorio", 1075, 410, { circuitId: "dormitorio" }),
    makeDevice("breaker-estar", "breaker", "Protección estar", 580, 80, { closed: true, circuitId: "estar" }),
    makeDevice("switch-estar-a", "combination", "Combinación A", 620, 602, { position: false, circuitId: "estar" }),
    makeDevice("switch-estar-b", "combination", "Combinación B", 878, 602, { position: true, flipped: true, circuitId: "estar" }),
    makeDevice("lamp-estar", "lamp", "Luz estar", 1082, 570, { circuitId: "estar" }),
    makeDevice("breaker-pasillo", "breaker", "Protección pasillo", 700, 80, { closed: true, circuitId: "pasillo" }),
    makeDevice("switch-pasillo-a", "combination", "Combinación A", 570, 762, { position: false, circuitId: "pasillo" }),
    makeDevice("switch-pasillo-cross", "cross", "Llave de cruz", 760, 758, { position: true, circuitId: "pasillo" }),
    makeDevice("switch-pasillo-b", "combination", "Combinación B", 958, 762, { position: false, flipped: true, circuitId: "pasillo" }),
    makeDevice("lamp-pasillo", "lamp", "Luz pasillo", 1280, 730, { circuitId: "pasillo" }),
    makeDevice("breaker-dormitorio2", "breaker", "Protección dormitorio 2", 820, 80, { closed: true, circuitId: "dormitorio2" }),
    makeDevice("switch-dormitorio2", "simple", "Llave simple", 650, 922, { closed: false, circuitId: "dormitorio2" }),
    makeDevice("lamp-dormitorio2", "lamp", "Luz dormitorio 2", 1280, 890, { circuitId: "dormitorio2" }),
  ];
}

function createDemoWires() {
  const wires = [];
  let id = 1;
  const add = (from, to, circuitId, kind, via) => {
    wires.push(makeWire(`wire-${id}`, from, to, circuitId, kind, via));
    id += 1;
  };

  // Red general
  add("source:phase", "main:phaseIn", "general", "phase",
    [{ x: 175, y: 104 }, { x: 218, y: 104 }]);
  add("main:phaseOut", "differential:phaseIn", "general", "phase",
    [{ x: 230, y: 350 }, { x: 306, y: 350 }, { x: 306, y: 104 }, { x: 346, y: 104 }]);
  add("source:neutral", "main:neutralIn", "general", "neutral",
    [{ x: 180, y: 130 }, { x: 270, y: 130 }]);
  add("main:neutralOut", "differential:neutralIn", "general", "neutral",
    [{ x: 262, y: 360 }, { x: 312, y: 360 }, { x: 312, y: 104 }, { x: 401, y: 104 }]);

  const breakerX = { dormitorio: 460, estar: 580, pasillo: 700, dormitorio2: 820 };
  const lampLayout = {
    dormitorio: { x: 1075, y: 410 },
    estar: { x: 1082, y: 570 },
    pasillo: { x: 1280, y: 730 },
    dormitorio2: { x: 1280, y: 890 },
  };
  const switchFeeds = {
    dormitorio: { terminal: "switch-dormitorio:in", x: 650, y: 485 },
    estar: { terminal: "switch-estar-a:common", x: 620, y: 645 },
    pasillo: { terminal: "switch-pasillo-a:common", x: 570, y: 805 },
    dormitorio2: { terminal: "switch-dormitorio2:in", x: 650, y: 965 },
  };

  for (const [index, circuit] of demoCircuits.entries()) {
    const x = breakerX[circuit.id];
    const phaseInputX = x + 26;
    const neutralInputX = x + 78;
    const approachX = x - 12;
    const feedY = 386 + index * 12;

    add("differential:phaseOut", `${circuit.breakerId}:phaseIn`, circuit.id, "phase", [
      { x: 346, y: feedY },
      { x: approachX, y: feedY },
      { x: approachX, y: 104 },
      { x: phaseInputX, y: 104 },
    ]);
    add("differential:neutralOut", `${circuit.breakerId}:neutralIn`, circuit.id, "neutral", [
      { x: 401, y: feedY + 10 },
      { x: approachX, y: feedY + 10 },
      { x: approachX, y: 112 },
      { x: neutralInputX, y: 104 },
    ]);

    const switchFeed = switchFeeds[circuit.id];
    const switchRouteY = 410 + index * 18;
    add(`${circuit.breakerId}:phaseOut`, switchFeed.terminal, circuit.id, "phase", [
      { x: phaseInputX, y: switchRouteY },
      { x: switchFeed.x - 20, y: switchRouteY },
      { x: switchFeed.x - 20, y: switchFeed.y },
    ]);

    const lamp = lampLayout[circuit.id];
    const lampNeutralY = lamp.y + 122;
    const neutralRouteY = 418 + index * 18;
    add(`${circuit.breakerId}:neutralOut`, `${circuit.lampId}:neutral`, circuit.id, "neutral", [
      { x: neutralInputX, y: neutralRouteY },
      { x: lamp.x - 18, y: neutralRouteY },
      { x: lamp.x - 18, y: lampNeutralY },
    ]);
  }

  add("switch-dormitorio:out", "lamp-dormitorio:phase", "dormitorio", "phase",
    [{ x: 880, y: 485 }, { x: 880, y: 560 }]);
  add("switch-estar-a:travelerA", "switch-estar-b:travelerA", "estar", "traveler");
  add("switch-estar-a:travelerB", "switch-estar-b:travelerB", "estar", "traveler",
    [{ x: 830, y: 630 }, { x: 830, y: 654 }]);
  add("switch-estar-b:common", "lamp-estar:phase", "estar", "phase",
    [{ x: 1030, y: 645 }, { x: 1030, y: 720 }]);
  add("switch-pasillo-a:travelerA", "switch-pasillo-cross:leftA", "pasillo", "traveler");
  add("switch-pasillo-a:travelerB", "switch-pasillo-cross:leftB", "pasillo", "traveler",
    [{ x: 700, y: 790 }, { x: 700, y: 820 }]);
  add("switch-pasillo-cross:rightA", "switch-pasillo-b:travelerA", "pasillo", "traveler");
  add("switch-pasillo-cross:rightB", "switch-pasillo-b:travelerB", "pasillo", "traveler",
    [{ x: 930, y: 790 }, { x: 930, y: 820 }]);
  add("switch-pasillo-b:common", "lamp-pasillo:phase", "pasillo", "phase",
    [{ x: 1120, y: 805 }, { x: 1120, y: 880 }]);
  add("switch-dormitorio2:out", "lamp-dormitorio2:phase", "dormitorio2", "phase",
    [{ x: 900, y: 965 }, { x: 900, y: 1040 }]);

  return wires;
}

export function createInitialState() {
  const wires = createDemoWires();
  return {
    devices: createDemoDevices(),
    wires,
    nextDeviceId: 1,
    nextWireId: wires.length + 1,
  };
}

// ---------------- Helpers ----------------
function getDevice(state, deviceId) {
  const device = state.devices.find(({ id }) => id === deviceId);
  if (!device) throw new RangeError(`Componente desconocido: ${deviceId}`);
  return device;
}

function splitTerminalRef(terminalRef) {
  const separator = terminalRef.indexOf(":");
  if (separator <= 0 || separator === terminalRef.length - 1) {
    throw new RangeError(`Terminal inválido: ${terminalRef}`);
  }
  return {
    deviceId: terminalRef.slice(0, separator),
    terminalName: terminalRef.slice(separator + 1),
  };
}

function validateTerminal(state, terminalRef) {
  const { deviceId, terminalName } = splitTerminalRef(terminalRef);
  const device = getDevice(state, deviceId);
  if (!terminalNames[device.type].includes(terminalName)) {
    throw new RangeError(`Terminal desconocido: ${terminalRef}`);
  }
}

// ---------------- Polaridad ----------------
export function polarityOfTerminal(type, terminalName) {
  const name = terminalName.toLowerCase();
  if (name.includes("neutral")) return "neutral";
  if (name.startsWith("traveler") || name.startsWith("left") || name.startsWith("right")) {
    return "traveler";
  }
  if (type === "lamp" && terminalName === "phase") return "phase";
  if (type === "lamp" && terminalName === "neutral") return "neutral";
  return "phase";
}

function polarityOf(state, terminalRef) {
  const { deviceId, terminalName } = splitTerminalRef(terminalRef);
  return polarityOfTerminal(getDevice(state, deviceId).type, terminalName);
}

function circuitOf(state, deviceId) {
  return getDevice(state, deviceId).circuitId || "general";
}

// ---------------- Uniones internas ----------------
function internalConnections(device) {
  if ((device.type === "breaker" || device.type === "differential") && device.closed) {
    return [["phaseIn", "phaseOut"], ["neutralIn", "neutralOut"]];
  }
  if (device.type === "simple" && device.closed) return [["in", "out"]];
  if (device.type === "combination") {
    return [["common", device.position ? "travelerB" : "travelerA"]];
  }
  if (device.type === "cross") {
    return device.position
      ? [["leftA", "rightB"], ["leftB", "rightA"]]
      : [["leftA", "rightA"], ["leftB", "rightB"]];
  }
  return [];
}

// ---------------- Grafo tipado ----------------
function buildCircuitGraph(state) {
  const graph = new Map();
  const addEdge = (a, b) => {
    if (!graph.has(a)) graph.set(a, new Set());
    if (!graph.has(b)) graph.set(b, new Set());
    graph.get(a).add(b);
    graph.get(b).add(a);
  };

  const allCircuits = [...new Set(state.devices.map((d) => d.circuitId).filter(Boolean))];

  // 1) Cables
  for (const wire of state.wires) {
    const circuitId = wire.circuitId || "general";
    const fromPol = polarityOf(state, wire.from);
    const toPol = polarityOf(state, wire.to);
    const targets = circuitId === "general" ? allCircuits : [circuitId];

    for (const c of targets) {
      if (fromPol === toPol) {
        addEdge(`${c}:${fromPol}:${wire.from}`, `${c}:${toPol}:${wire.to}`);
      } else if (fromPol === "traveler" || toPol === "traveler") {
        addEdge(`${c}:traveler:${wire.from}`, `${c}:traveler:${wire.to}`);
      }
      // fase↔neutro: no se une (cortocircuito); se bloquea en connectTerminals
    }
  }

  // 2) Uniones internas de dispositivos
  for (const device of state.devices) {
    const ownCircuit = device.circuitId;
    const targets = ownCircuit ? [ownCircuit] : allCircuits;
    for (const c of targets) {
      for (const [a, b] of internalConnections(device)) {
        const pa = polarityOfTerminal(device.type, a);
        const pb = polarityOfTerminal(device.type, b);
        addEdge(`${c}:${pa}:${device.id}:${a}`, `${c}:${pb}:${device.id}:${b}`);
      }
    }
  }

  return graph;
}

let _graphCache = { state: null, graph: null };
function getCachedGraph(state) {
  if (_graphCache.state !== state) {
    _graphCache = { state, graph: buildCircuitGraph(state) };
  }
  return _graphCache.graph;
}

function isReachable(graph, start, target) {
  if (start === target) return true;
  const visited = new Set([start]);
  const queue = [start];
  while (queue.length) {
    const node = queue.shift();
    if (node === target) return true;
    for (const neighbor of graph.get(node) || []) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push(neighbor);
      }
    }
  }
  return false;
}

// ---------------- API pública ----------------
export function getLampStates(state) {
  const graph = getCachedGraph(state);
  const lamps = state.devices.filter(({ type }) => type === "lamp");
  return Object.fromEntries(
    lamps.map((lamp) => {
      const c = lamp.circuitId || "general";
      return [
        lamp.id,
        isReachable(graph, `${c}:phase:source:phase`, `${c}:phase:${lamp.id}:phase`) &&
          isReachable(graph, `${c}:neutral:source:neutral`, `${c}:neutral:${lamp.id}:neutral`),
      ];
    }),
  );
}

export function getCircuitView(state, circuitId) {
  const circuit = demoCircuits.find(({ id }) => id === circuitId);
  if (!circuit) throw new RangeError(`Circuito desconocido: ${circuitId}`);

  const lampOn = getLampStates(state)[circuit.lampId] || false;
  const main = state.devices.find(({ id }) => id === "main");
  const differential = state.devices.find(({ id }) => id === "differential");
  const breaker = state.devices.find(({ id }) => id === circuit.breakerId);
  const lamp = state.devices.find(({ id }) => id === circuit.lampId);

  let explanation;
  if (!main) explanation = "Falta el interruptor general.";
  else if (!main.closed) explanation = "El interruptor general está abierto.";
  else if (!differential) explanation = "Falta el diferencial general.";
  else if (!differential.closed) explanation = "El diferencial general está abierto.";
  else if (!breaker) explanation = `Falta la protección del circuito ${circuit.name}.`;
  else if (!breaker.closed) explanation = `La protección del circuito ${circuit.name} está abierta.`;
  else if (!lamp) explanation = `Falta la lámpara del circuito ${circuit.name}.`;
  else if (lampOn) explanation = `${circuit.name}: lámpara encendida.`;
  else explanation = `${circuit.name}: revisá las posiciones de las llaves.`;

  return { lampOn, explanation };
}

export function toggleDevice(state, deviceId) {
  const device = getDevice(state, deviceId);
  let updated;
  if (["simple", "breaker", "differential"].includes(device.type)) {
    updated = { ...device, closed: !device.closed };
  } else if (["combination", "cross"].includes(device.type)) {
    updated = { ...device, position: !device.position };
  } else {
    throw new RangeError(`El componente no se puede accionar: ${device.name}`);
  }
  return {
    ...state,
    devices: state.devices.map((item) => (item.id === deviceId ? updated : item)),
  };
}

export function moveDevice(state, deviceId, x, y) {
  const device = getDevice(state, deviceId);
  return {
    ...state,
    devices: state.devices.map((item) =>
      item.id === deviceId ? { ...device, x, y } : item,
    ),
  };
}

function inferWireKind(state, from, to) {
  const pf = polarityOf(state, from);
  const pt = polarityOf(state, to);
  if (pf === "neutral" || pt === "neutral") return "neutral";
  if (pf === "traveler" && pt === "traveler") return "traveler";
  return "phase";
}

export function connectTerminals(state, from, to) {
  validateTerminal(state, from);
  validateTerminal(state, to);
  if (from === to) throw new RangeError("Elegí dos terminales distintos.");

  const firstDeviceId = splitTerminalRef(from).deviceId;
  const secondDeviceId = splitTerminalRef(to).deviceId;
  if (firstDeviceId === secondDeviceId) {
    throw new RangeError("Conectá terminales de componentes distintos.");
  }

  const duplicate = state.wires.some(
    (wire) =>
      (wire.from === from && wire.to === to) ||
      (wire.from === to && wire.to === from),
  );
  if (duplicate) throw new RangeError("Esos terminales ya están conectados.");

  const pf = polarityOf(state, from);
  const pt = polarityOf(state, to);
  if ((pf === "phase" && pt === "neutral") || (pf === "neutral" && pt === "phase")) {
    throw new RangeError("No se puede unir fase y neutro directamente (cortocircuito).");
  }

  const circuitId =
    getDevice(state, firstDeviceId).circuitId ||
    getDevice(state, secondDeviceId).circuitId ||
    "general";
  const kind = inferWireKind(state, from, to);
  const wire = makeWire(`wire-${state.nextWireId}`, from, to, circuitId, kind);

  return {
    ...state,
    wires: [...state.wires, wire],
    nextWireId: state.nextWireId + 1,
  };
}

export function disconnectWire(state, wireId) {
  if (!state.wires.some(({ id }) => id === wireId)) {
    throw new RangeError(`Conexión desconocida: ${wireId}`);
  }
  return { ...state, wires: state.wires.filter(({ id }) => id !== wireId) };
}

export function removeDevice(state, deviceId) {
  const device = getDevice(state, deviceId);
  if (device.type === "source") {
    throw new RangeError("No se puede quitar la alimentación principal.");
  }
  const terminalPrefix = `${deviceId}:`;
  return {
    ...state,
    devices: state.devices.filter(({ id }) => id !== deviceId),
    wires: state.wires.filter(
      ({ from, to }) =>
        !from.startsWith(terminalPrefix) && !to.startsWith(terminalPrefix),
    ),
  };
}

export function toggleWireCurve(state, wireId) {
  if (!state.wires.some(({ id }) => id === wireId)) {
    throw new RangeError(`Conexión desconocida: ${wireId}`);
  }
  return {
    ...state,
    wires: state.wires.map((wire) =>
      wire.id === wireId ? { ...wire, curved: !wire.curved } : wire,
    ),
  };
}

export function moveWireBend(state, wireId, bendIndex, x, y) {
  const wire = state.wires.find(({ id }) => id === wireId);
  if (!wire) throw new RangeError(`Conexión desconocida: ${wireId}`);
  if (!Number.isInteger(bendIndex) || bendIndex < 0 || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new RangeError("El punto de curva no es válido.");
  }

  const via = [...wire.via];
  if (via.length === 0 && bendIndex === 0) via.push({ x, y });
  else if (bendIndex < via.length) via[bendIndex] = { x, y };
  else throw new RangeError("El punto de curva no existe.");

  return {
    ...state,
    wires: state.wires.map((item) =>
      item.id === wireId ? { ...item, via, curved: true } : item,
    ),
  };
}

export function addDevice(state, type, x, y) {
  if (!terminalNames[type] || type === "source") {
    throw new RangeError(`No se puede agregar el componente: ${type}`);
  }

  const id = `component-${state.nextDeviceId}`;
  const extra =
    type === "breaker" || type === "differential"
      ? { closed: true }
      : type === "simple"
        ? { closed: false }
        : type === "combination" || type === "cross"
          ? { position: false }
          : {};
  const device = makeDevice(id, type, type, x, y, extra);
  return {
    ...state,
    devices: [...state.devices, device],
    nextDeviceId: state.nextDeviceId + 1,
  };
}

export function resetProtections(state) {
  return {
    ...state,
    devices: state.devices.map((device) =>
      device.type === "breaker" || device.type === "differential"
        ? { ...device, closed: true }
        : device,
    ),
  };
}

export function getTerminalNames(type) {
  const names = terminalNames[type];
  if (!names) throw new RangeError(`Componente desconocido: ${type}`);
  return [...names];
}

export function getCircuits() {
  return demoCircuits.map((circuit) => ({ ...circuit }));
}

// ---------------- Serialización ----------------
export function serializeState(state) {
  return JSON.stringify({
    v: 1,
    devices: state.devices,
    wires: state.wires,
    nextDeviceId: state.nextDeviceId,
    nextWireId: state.nextWireId,
  });
}

export function hydrateState(json) {
  const data = typeof json === "string" ? JSON.parse(json) : json;
  if (!data || !Array.isArray(data.devices) || !Array.isArray(data.wires)) {
    throw new RangeError("Estado inválido.");
  }
  for (const wire of data.wires) {
    validateTerminal({ devices: data.devices }, wire.from);
    validateTerminal({ devices: data.devices }, wire.to);
  }
  return {
    devices: data.devices,
    wires: data.wires,
    nextDeviceId: data.nextDeviceId ?? data.devices.length + 1,
    nextWireId: data.nextWireId ?? data.wires.length + 1,
  };
}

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
  {
    id: "dormitorio",
    name: "Dormitorio",
    topology: "simple",
    breakerId: "breaker-dormitorio",
    lampId: "lamp-dormitorio",
  },
  {
    id: "estar",
    name: "Estar / comedor",
    topology: "combinacion",
    breakerId: "breaker-estar",
    lampId: "lamp-estar",
  },
  {
    id: "pasillo",
    name: "Pasillo",
    topology: "cruz",
    breakerId: "breaker-pasillo",
    lampId: "lamp-pasillo",
  },
  {
    id: "dormitorio2",
    name: "Dormitorio 2",
    topology: "simple",
    breakerId: "breaker-dormitorio2",
    lampId: "lamp-dormitorio2",
  },
];

function makeDevice(id, type, name, x, y, extra = {}) {
  const device = { id, type, name, x, y, ...extra };
  if (!terminalNames[type]) {
    throw new RangeError(`Componente desconocido: ${type}`);
  }
  return device;
}

function makeWire(id, from, to, circuitId = "general", kind = "phase", via = []) {
  return { id, from, to, circuitId, kind, via, curved: false };
}

function createDemoDevices() {
  return [
    makeDevice("source", "source", "Alimentación", 60, 85),
    makeDevice("main", "breaker", "Interruptor general", 192, 94, {
      closed: true,
    }),
    makeDevice("differential", "differential", "Diferencial general", 318, 84, {
      closed: true,
    }),
    makeDevice("breaker-dormitorio", "breaker", "Protección dormitorio", 460, 220, {
      closed: true,
      circuitId: "dormitorio",
    }),
    makeDevice("switch-dormitorio", "simple", "Llave simple", 650, 221, {
      closed: false,
      circuitId: "dormitorio",
    }),
    makeDevice("lamp-dormitorio", "lamp", "Luz dormitorio", 1075, 204, {
      circuitId: "dormitorio",
    }),
    makeDevice("breaker-estar", "breaker", "Protección estar", 460, 382, {
      closed: true,
      circuitId: "estar",
    }),
    makeDevice("switch-estar-a", "combination", "Combinación A", 620, 368, {
      position: false,
      circuitId: "estar",
    }),
    makeDevice("switch-estar-b", "combination", "Combinación B", 878, 368, {
      position: true,
      flipped: true,
      circuitId: "estar",
    }),
    makeDevice("lamp-estar", "lamp", "Luz estar", 1082, 365, {
      circuitId: "estar",
    }),
    makeDevice("breaker-pasillo", "breaker", "Protección pasillo", 460, 552, {
      closed: true,
      circuitId: "pasillo",
    }),
    makeDevice("switch-pasillo-a", "combination", "Combinación A", 570, 538, {
      position: false,
      circuitId: "pasillo",
    }),
    makeDevice("switch-pasillo-cross", "cross", "Llave de cruz", 760, 534, {
      position: true,
      circuitId: "pasillo",
    }),
    makeDevice("switch-pasillo-b", "combination", "Combinación B", 958, 538, {
      position: false,
      flipped: true,
      circuitId: "pasillo",
    }),
    makeDevice("lamp-pasillo", "lamp", "Luz pasillo", 1160, 532, {
      circuitId: "pasillo",
    }),
    makeDevice("breaker-dormitorio2", "breaker", "Protección dormitorio 2", 460, 724, {
      closed: true,
      circuitId: "dormitorio2",
    }),
    makeDevice("switch-dormitorio2", "simple", "Llave simple", 650, 725, {
      closed: false,
      circuitId: "dormitorio2",
    }),
    makeDevice("lamp-dormitorio2", "lamp", "Luz dormitorio 2", 1075, 708, {
      circuitId: "dormitorio2",
    }),
  ];
}

function createDemoWires() {
  const wires = [];
  let id = 1;
  const add = (from, to, circuitId, kind, via) => {
    wires.push(makeWire(`wire-${id}`, from, to, circuitId, kind, via));
    id += 1;
  };

  add("source:phase", "main:phaseIn", "general", "phase");
  add("main:phaseOut", "differential:phaseIn", "general", "phase");
  add("source:neutral", "main:neutralIn", "general", "neutral");
  add(
    "main:neutralOut",
    "differential:neutralIn",
    "general",
    "neutral",
  );

  for (const circuit of demoCircuits) {
    const rowY = {
      dormitorio: 257,
      estar: 419,
      pasillo: 589,
      dormitorio2: 761,
    }[circuit.id];
    add(
      "differential:phaseOut",
      `${circuit.breakerId}:phaseIn`,
      circuit.id,
      "phase",
      [{ x: 430, y: 130 }, { x: 430, y: rowY }],
    );
    add(
      "differential:neutralOut",
      `${circuit.breakerId}:neutralIn`,
      circuit.id,
      "neutral",
      [
        { x: 440, y: 158 },
        { x: 440, y: rowY + 39 },
      ],
    );
    add(
      `${circuit.breakerId}:neutralOut`,
      `${circuit.lampId}:neutral`,
      circuit.id,
      "neutral",
      [{ x: 1035, y: rowY + 39 }],
    );
  }

  add("breaker-dormitorio:phaseOut", "switch-dormitorio:in", "dormitorio", "phase");
  add("switch-dormitorio:out", "lamp-dormitorio:phase", "dormitorio", "phase");

  add("breaker-estar:phaseOut", "switch-estar-a:common", "estar", "phase");
  add(
    "switch-estar-a:travelerA",
    "switch-estar-b:travelerA",
    "estar",
    "traveler",
  );
  add(
    "switch-estar-a:travelerB",
    "switch-estar-b:travelerB",
    "estar",
    "traveler",
    [{ x: 830, y: 390 }, { x: 830, y: 414 }],
  );
  add("switch-estar-b:common", "lamp-estar:phase", "estar", "phase");

  add("breaker-pasillo:phaseOut", "switch-pasillo-a:common", "pasillo", "phase");
  add(
    "switch-pasillo-a:travelerA",
    "switch-pasillo-cross:leftA",
    "pasillo",
    "traveler",
  );
  add(
    "switch-pasillo-a:travelerB",
    "switch-pasillo-cross:leftB",
    "pasillo",
    "traveler",
    [{ x: 700, y: 560 }, { x: 700, y: 590 }],
  );
  add(
    "switch-pasillo-cross:rightA",
    "switch-pasillo-b:travelerA",
    "pasillo",
    "traveler",
  );
  add(
    "switch-pasillo-cross:rightB",
    "switch-pasillo-b:travelerB",
    "pasillo",
    "traveler",
    [{ x: 930, y: 560 }, { x: 930, y: 590 }],
  );
  add("switch-pasillo-b:common", "lamp-pasillo:phase", "pasillo", "phase");

  add(
    "breaker-dormitorio2:phaseOut",
    "switch-dormitorio2:in",
    "dormitorio2",
    "phase",
  );
  add(
    "switch-dormitorio2:out",
    "lamp-dormitorio2:phase",
    "dormitorio2",
    "phase",
  );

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

function getDevice(state, deviceId) {
  const device = state.devices.find(({ id }) => id === deviceId);
  if (!device) {
    throw new RangeError(`Componente desconocido: ${deviceId}`);
  }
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

function internalConnections(device) {
  if (device.type === "breaker" && device.closed) {
    return [
      ["phaseIn", "phaseOut"],
      ["neutralIn", "neutralOut"],
    ];
  }
  if (device.type === "differential" && device.closed) {
    return [
      ["phaseIn", "phaseOut"],
      ["neutralIn", "neutralOut"],
    ];
  }
  if (device.type === "simple" && device.closed) {
    return [["in", "out"]];
  }
  if (device.type === "combination") {
    return [[
      "common",
      device.position ? "travelerB" : "travelerA",
    ]];
  }
  if (device.type === "cross") {
    return device.position
      ? [
          ["leftA", "rightB"],
          ["leftB", "rightA"],
        ]
      : [
          ["leftA", "rightA"],
          ["leftB", "rightB"],
        ];
  }
  return [];
}

function buildGraph(state) {
  const graph = new Map();
  const addEdge = (first, second) => {
    if (!graph.has(first)) graph.set(first, new Set());
    if (!graph.has(second)) graph.set(second, new Set());
    graph.get(first).add(second);
    graph.get(second).add(first);
  };

  for (const wire of state.wires) {
    addEdge(wire.from, wire.to);
  }
  for (const device of state.devices) {
    for (const [first, second] of internalConnections(device)) {
      addEdge(`${device.id}:${first}`, `${device.id}:${second}`);
    }
  }
  return graph;
}

function isReachable(graph, start, target) {
  const visited = new Set([start]);
  const queue = [start];

  while (queue.length > 0) {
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

export function getLampStates(state) {
  const graph = buildGraph(state);
  const source = getDevice(state, "source");
  const lamps = state.devices.filter(({ type }) => type === "lamp");
  return Object.fromEntries(
    lamps.map((lamp) => [
      lamp.id,
      isReachable(graph, `${source.id}:phase`, `${lamp.id}:phase`) &&
        isReachable(graph, `${source.id}:neutral`, `${lamp.id}:neutral`),
    ]),
  );
}

export function getCircuitView(state, circuitId) {
  const circuit = demoCircuits.find(({ id }) => id === circuitId);
  if (!circuit) {
    throw new RangeError(`Circuito desconocido: ${circuitId}`);
  }

  const lampOn = getLampStates(state)[circuit.lampId] || false;
  const breaker = getDevice(state, circuit.breakerId);
  let explanation = `${circuit.name}: circuito abierto.`;
  if (!getDevice(state, "main").closed) {
    explanation = "El interruptor general está abierto.";
  } else if (!getDevice(state, "differential").closed) {
    explanation = "El diferencial general está abierto.";
  } else if (!breaker.closed) {
    explanation = `La protección del circuito ${circuit.name} está abierta.`;
  } else if (lampOn) {
    explanation = `${circuit.name}: lámpara encendida.`;
  } else {
    explanation = `${circuit.name}: revisá las posiciones de las llaves.`;
  }

  return { lampOn, explanation };
}

export function toggleDevice(state, deviceId) {
  const device = getDevice(state, deviceId);
  let updated;

  if (device.type === "simple" || device.type === "breaker" || device.type === "differential") {
    updated = { ...device, closed: !device.closed };
  } else if (device.type === "combination" || device.type === "cross") {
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

export function connectTerminals(state, from, to) {
  validateTerminal(state, from);
  validateTerminal(state, to);
  if (from === to) {
    throw new RangeError("Elegí dos terminales distintos.");
  }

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
  if (duplicate) {
    throw new RangeError("Esos terminales ya están conectados.");
  }

  const circuitId =
    getDevice(state, firstDeviceId).circuitId ||
    getDevice(state, secondDeviceId).circuitId ||
    "general";
  const firstTerminal = splitTerminalRef(from).terminalName.toLowerCase();
  const secondTerminal = splitTerminalRef(to).terminalName.toLowerCase();
  const kind =
    firstTerminal.includes("neutral") || secondTerminal.includes("neutral")
      ? "neutral"
      : "phase";
  const wire = makeWire(
    `wire-${state.nextWireId}`,
    from,
    to,
    circuitId,
    kind,
  );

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
  if (!names) {
    throw new RangeError(`Componente desconocido: ${type}`);
  }
  return [...names];
}

export function getCircuits() {
  return demoCircuits.map((circuit) => ({ ...circuit }));
}

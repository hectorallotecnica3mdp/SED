import {
  addDevice,
  connectTerminals,
  createInitialState,
  disconnectWire,
  getCircuitView,
  getCircuits,
  getLampStates,
  getTerminalNames,
  moveWireBend,
  moveDevice,
  resetProtections,
  toggleDevice,
  toggleWireCurve,
} from "./simulator.js?v=3";

const svgNamespace = "http://www.w3.org/2000/svg";
const circuits = getCircuits();
const geometry = {
  source: {
    width: 100,
    height: 86,
    terminals: {
      phase: { x: 100, y: 28 },
      neutral: { x: 100, y: 60 },
    },
  },
  breaker: {
    width: 104,
    height: 108,
    terminals: {
      phaseIn: { x: 38, y: 0 },
      neutralIn: { x: 70, y: 0 },
      phaseOut: { x: 38, y: 108 },
      neutralOut: { x: 70, y: 108 },
    },
  },
  differential: {
    width: 112,
    height: 108,
    terminals: {
      phaseIn: { x: 38, y: 0 },
      neutralIn: { x: 70, y: 0 },
      phaseOut: { x: 38, y: 108 },
      neutralOut: { x: 70, y: 108 },
    },
  },
  simple: {
    width: 90,
    height: 86,
    terminals: {
      in: { x: 0, y: 43 },
      out: { x: 90, y: 43 },
    },
  },
  combination: {
    width: 112,
    height: 86,
    terminals: {
      common: { x: 0, y: 43 },
      travelerA: { x: 112, y: 28 },
      travelerB: { x: 112, y: 58 },
    },
  },
  cross: {
    width: 110,
    height: 86,
    terminals: {
      leftA: { x: 0, y: 28 },
      leftB: { x: 0, y: 58 },
      rightA: { x: 110, y: 28 },
      rightB: { x: 110, y: 58 },
    },
  },
  lamp: {
    width: 104,
    height: 150,
    terminals: {
      phase: { x: 52, y: 150 },
      neutral: { x: 30, y: 122 },
    },
  },
};

const shortTerminalNames = {
  phase: "L",
  neutral: "N",
  in: "IN",
  out: "OUT",
  phaseIn: "L",
  neutralIn: "N",
  phaseOut: "L′",
  neutralOut: "N′",
  common: "C",
  travelerA: "1",
  travelerB: "2",
  leftA: "1",
  leftB: "2",
  rightA: "3",
  rightB: "4",
};

const typeNames = {
  source: "Alimentación",
  breaker: "Interruptor termomagnético",
  differential: "Diferencial",
  simple: "Interruptor simple",
  combination: "Combinación",
  cross: "Llave de cruz",
  lamp: "Lámpara",
};

let state = createInitialState();
let selectedTerminal = null;
let selectedWireId = null;
let drag = null;
let hintMessage =
  "Los circuitos del ejemplo están conectados. Accioná una llave o explorá la biblioteca.";

const elements = {
  simulationStatus: document.querySelector("#simulation-status"),
  houseStatus: document.querySelector("#house-status"),
  viewport: document.querySelector(".canvas-viewport"),
  svg: document.querySelector("#schematic"),
  panelLayer: document.querySelector("#panel-layer"),
  wireLayer: document.querySelector("#wire-layer"),
  deviceLayer: document.querySelector("#device-layer"),
  editorHint: document.querySelector("#editor-hint"),
  removeWire: document.querySelector("#remove-wire"),
  resetButton: document.querySelector("#reset-button"),
  curveWire: document.querySelector("#curve-wire"),
};

function svgElement(name, attributes = {}, textContent = "") {
  const element = document.createElementNS(svgNamespace, name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, String(value));
  }
  if (textContent) element.textContent = textContent;
  return element;
}

function addRect(parent, x, y, width, height, className, rx = 4) {
  parent.append(
    svgElement("rect", { x, y, width, height, rx, class: className }),
  );
}

function addLine(parent, x1, y1, x2, y2, className) {
  parent.append(svgElement("line", { x1, y1, x2, y2, class: className }));
}

function addText(parent, x, y, text, className, anchor = "middle") {
  parent.append(
    svgElement(
      "text",
      { x, y, class: className, "text-anchor": anchor },
      text,
    ),
  );
}

function terminalOffsets(device) {
  const points = geometry[device.type].terminals;
  if (device.type !== "combination" || !device.flipped) return points;
  return {
    common: { x: geometry.combination.width, y: 43 },
    travelerA: { x: 0, y: 28 },
    travelerB: { x: 0, y: 58 },
  };
}

function terminalPoint(device, terminalName) {
  const point = terminalOffsets(device)[terminalName];
  if (!point) {
    throw new RangeError(`El terminal ${terminalName} no existe en ${device.id}.`);
  }
  return { x: device.x + point.x, y: device.y + point.y };
}

function terminalReference(deviceId, terminalName) {
  return `${deviceId}:${terminalName}`;
}

function terminalFromReference(reference) {
  const separator = reference.indexOf(":");
  return {
    deviceId: reference.slice(0, separator),
    terminalName: reference.slice(separator + 1),
  };
}

function componentGroup(device, lampStates) {
  const group = svgElement("g", {
    class: "device-group",
    "data-device-id": device.id,
    "data-device-type": device.type,
    transform: `translate(${device.x} ${device.y})`,
    role: "button",
    tabindex: 0,
    "aria-label": `${typeNames[device.type]}: ${device.name}. Arrastrá para mover.`,
  });
  group.append(svgElement("title", {}, `${typeNames[device.type]} · ${device.name}`));

  if (device.type === "source") {
    drawSource(group, device);
  } else if (device.type === "breaker") {
    drawBreaker(group, device);
  } else if (device.type === "differential") {
    drawDifferential(group, device);
  } else if (device.type === "simple" || device.type === "combination") {
    drawWallSwitch(group, device);
  } else if (device.type === "cross") {
    drawCrossSwitch(group, device);
  } else if (device.type === "lamp") {
    drawLamp(group, device, Boolean(lampStates[device.id]));
  }

  drawTerminals(group, device);
  return group;
}

function drawSource(group) {
  addText(group, 50, -9, "ALIMENTACIÓN", "device-label");
  addRect(group, 4, 0, 92, 82, "device-body source-body", 6);
  addRect(group, 12, 9, 76, 17, "device-inset", 3);
  addText(group, 50, 21, "RED", "device-marking");
  addLine(group, 21, 41, 79, 41, "device-detail");
  addText(group, 26, 34, "L", "device-marking");
  addText(group, 26, 69, "N", "device-marking");
  addLine(group, 25, 50, 75, 50, "device-detail");
  addRect(group, 28, 57, 44, 13, "source-neutral", 2);
}

function drawPanel(parent) {
  const group = svgElement("g", {
    class: "panel-assembly",
    "aria-label": "Tablero principal con protecciones sobre riel DIN",
  });
  addRect(group, 24, 24, 950, 246, "panel-cabinet", 9);
  addRect(group, 40, 45, 918, 207, "panel-backplate", 4);
  addText(group, 60, 39, "TABLERO PRINCIPAL", "panel-heading", "start");
  addText(group, 60, 57, "PROTECCIONES · VISTA DIDÁCTICA", "panel-subtitle", "start");
  addRect(group, 72, 130, 870, 24, "din-rail", 3);
  for (let x = 82; x <= 926; x += 24) {
    addRect(group, x, 139, 7, 5, "din-rail-hole", 2);
  }
  addRect(group, 52, 224, 890, 15, "panel-wire-duct", 3);
  for (let x = 66; x <= 920; x += 18) {
    addLine(group, x, 227, x, 236, "panel-duct-slot");
  }
  for (const [x, y] of [[34, 34], [964, 34], [34, 260], [964, 260]]) {
    addCircle(group, x, y, 3, "panel-fastener");
  }
  parent.append(group);
}

function drawBreaker(group, device) {
  const { width, height } = geometry.breaker;
  const handleY = device.closed ? 39 : 56;
  addText(group, width / 2, -9, device.name, "device-label");
  addRect(group, 8, 0, width - 16, height, "breaker-case", 5);
  addRect(group, 17, 8, width - 34, 17, "breaker-window", 2);
  addText(
    group,
    width / 2,
    20,
    device.id === "main" ? "IG · 2P" : "TM · 2P",
    "breaker-marking",
  );
  addLine(group, 15, 29, width - 15, 29, "breaker-seam");
  addRect(group, 22, 34, 26, 51, "breaker-toggle-well", 4);
  addRect(group, 56, 34, 26, 51, "breaker-toggle-well", 4);
  addRect(
    group,
    28,
    handleY,
    14,
    26,
    `breaker-handle${device.closed ? " is-on" : ""}`,
    3,
  );
  addRect(
    group,
    62,
    handleY,
    14,
    26,
    `breaker-handle${device.closed ? " is-on" : ""}`,
    3,
  );
  addRect(group, 42, handleY + 9, 20, 7, "breaker-link", 2);
  addLine(group, 31, handleY + 4, 39, handleY + 4, "handle-highlight");
  addLine(group, 65, handleY + 4, 73, handleY + 4, "handle-highlight");
  addText(group, width / 2, 101, device.closed ? "I · ON" : "O · OFF", "breaker-marking");
}

function drawDifferential(group, device) {
  const { width, height } = geometry.differential;
  const handleY = device.closed ? 39 : 55;
  addText(group, width / 2, -9, device.name, "device-label");
  addRect(group, 5, 0, width - 10, height, "breaker-case", 5);
  addRect(group, 12, 8, width - 24, 18, "breaker-window", 2);
  addText(group, width / 2, 20, "ID · 2P", "breaker-marking");
  addRect(group, 25, 32, 25, 48, "breaker-toggle-well", 3);
  addRect(group, 62, 32, 25, 48, "breaker-toggle-well", 3);
  addRect(
    group,
    30,
    handleY,
    15,
    25,
    `breaker-handle${device.closed ? " is-on" : ""}`,
    3,
  );
  addRect(
    group,
    67,
    handleY,
    15,
    25,
    `breaker-handle${device.closed ? " is-on" : ""}`,
    3,
  );
  addRect(group, 45, handleY + 9, 22, 7, "breaker-link", 2);
  addRect(group, 78, 88, 12, 10, "test-button", 3);
  addText(group, 93, 97, "T", "breaker-marking", "start");
  addText(group, 52, 101, device.closed ? "I · ON" : "O · OFF", "breaker-marking");
}

function drawWallSwitch(group, device) {
  const isCombination = device.type === "combination";
  const width = geometry[device.type].width;
  const height = geometry[device.type].height;
  addText(group, width / 2, -9, device.name, "device-label");
  drawWallPlate(
    group,
    width,
    height,
    isCombination ? "COMB." : device.closed ? "ON" : "OFF",
    Boolean(device.closed || device.position),
  );
}

function drawCrossSwitch(group, device) {
  const { width, height } = geometry.cross;
  addText(group, width / 2, -9, device.name, "device-label");
  drawWallPlate(group, width, height, "CRUZ", device.position);
}

function drawWallPlate(group, width, height, marking, isOn) {
  const rockerX = width / 2 - 15;
  addRect(group, 5, 0, width - 10, height - 5, "switch-plate", 6);
  addCircle(group, width / 2, 8, 1.8, "plate-screw");
  addLine(group, width / 2 - 1, 8, width / 2 + 1, 8, "screw-slot");
  addCircle(group, width / 2, height - 13, 1.8, "plate-screw");
  addLine(
    group,
    width / 2 - 1,
    height - 13,
    width / 2 + 1,
    height - 13,
    "screw-slot",
  );
  addRect(group, rockerX - 3, 17, 36, 44, "rocker-well", 5);
  addRect(
    group,
    rockerX,
    19,
    30,
    40,
    `switch-rocker${isOn ? " is-on" : ""}`,
    5,
  );
  addLine(group, rockerX + 4, 23, rockerX + 26, 23, "rocker-highlight");
  addLine(group, rockerX + 4, 55, rockerX + 26, 55, "rocker-highlight");
  addText(group, width / 2, height - 2, marking, "device-marking");
}

function drawLamp(group, device, isOn) {
  const { width } = geometry.lamp;
  group.classList.toggle("lamp-group", true);
  group.classList.toggle("is-on", isOn);
  addText(group, width / 2, -9, device.name, "device-label");
  group.append(svgElement("circle", { cx: width / 2, cy: 52, r: 52, class: "lamp-glow" }));
  group.append(
    svgElement("path", {
      d: "M52 8c-21 0-36 16-36 38 0 18 9 30 19 41 4 5 6 10 6 16h22c0-6 2-11 6-16 10-11 19-23 19-41C88 24 73 8 52 8Z",
      class: "lamp-bulb",
    }),
  );
  addRect(group, 38, 101, 28, 11, "lamp-neck", 4);
  group.append(
    svgElement("path", {
      d: "M36 108h32l4 10-3 15-6 9H41l-6-9-3-15 4-10Z",
      class: "lamp-screw",
    }),
  );
  for (const y of [114, 120, 126, 132, 138]) {
    addLine(group, 35, y, 69, y, "lamp-thread");
  }
  addRect(group, 27, 118, 9, 8, "lamp-side-contact", 2);
  addCircle(group, 32, 122, 2.5, "lamp-side-rivet");
  addRect(group, 43, 140, 18, 8, "lamp-contact", 3);
  addCircle(group, width / 2, 97, 3, "lamp-state-dot");
}

function addCircle(parent, cx, cy, r, className, extra = {}) {
  parent.append(svgElement("circle", { cx, cy, r, class: className, ...extra }));
}

function terminalLabelPosition(point, terminalName, device) {
  if (device.type === "breaker" || device.type === "differential") {
    return {
      x: point.x,
      y: point.y === 0 ? 14 : point.y - 12,
      anchor: "middle",
    };
  }
  if (device.type === "lamp") {
    if (terminalName === "neutral") {
      return {
        x: point.x - 9,
        y: point.y + 3,
        anchor: "end",
      };
    }
    return {
      x: point.x,
      y: point.y + 15,
      anchor: "middle",
    };
  }
  const isLeft =
    point.x === 0 ||
    (device.type === "combination" && device.flipped && point.x === 0);
  return {
    x: point.x + (isLeft ? -8 : 8),
    y: point.y + 3,
    anchor: isLeft ? "end" : "start",
  };
}

function drawTerminals(group, device) {
  const points = terminalOffsets(device);
  for (const terminalName of getTerminalNames(device.type)) {
    const point = points[terminalName];
    const reference = terminalReference(device.id, terminalName);
    const circle = svgElement("circle", {
      cx: point.x,
      cy: point.y,
      r: 6,
      class: `terminal${selectedTerminal === reference ? " is-selected" : ""}`,
      "data-terminal-ref": reference,
      role: "button",
      tabindex: 0,
      "aria-label": `Terminal ${shortTerminalNames[terminalName]} de ${device.name}`,
    });
    group.append(circle);
    const label = terminalLabelPosition(point, terminalName, device);
    group.append(
      svgElement(
        "text",
        {
          x: label.x,
          y: label.y,
          class: "terminal-label",
          "text-anchor": label.anchor,
        },
        shortTerminalNames[terminalName],
      ),
    );
  }
}

function pathForWire(wire) {
  const first = terminalFromReference(wire.from);
  const second = terminalFromReference(wire.to);
  const firstDevice = state.devices.find(({ id }) => id === first.deviceId);
  const secondDevice = state.devices.find(({ id }) => id === second.deviceId);
  if (!firstDevice || !secondDevice) return "";

  const points = [
    terminalPoint(firstDevice, first.terminalName),
    ...wire.via,
    terminalPoint(secondDevice, second.terminalName),
  ];
  if (wire.curved && points.length === 2) {
    const [start, end] = points;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy);
    if (length === 0) return `M${start.x},${start.y}`;

    let normalX = -dy / length;
    let normalY = dx / length;
    if (
      Math.abs(dx) >= Math.abs(dy)
        ? normalY > 0
        : normalX < 0
    ) {
      normalX *= -1;
      normalY *= -1;
    }

    const offset = Math.min(96, Math.max(42, length * 0.22), length * 0.4);
    const firstControl = {
      x: start.x + dx / 3 + normalX * offset,
      y: start.y + dy / 3 + normalY * offset,
    };
    const secondControl = {
      x: start.x + (dx * 2) / 3 + normalX * offset,
      y: start.y + (dy * 2) / 3 + normalY * offset,
    };
    return `M${start.x},${start.y} C${firstControl.x},${firstControl.y} ${secondControl.x},${secondControl.y} ${end.x},${end.y}`;
  }

  if (wire.curved && points.length > 2) {
    let path = `M${points[0].x},${points[0].y}`;
    for (let index = 1; index < points.length - 1; index += 1) {
      const previous = points[index - 1];
      const corner = points[index];
      const next = points[index + 1];
      const beforeLength = Math.hypot(corner.x - previous.x, corner.y - previous.y);
      const afterLength = Math.hypot(next.x - corner.x, next.y - corner.y);
      const radius = Math.min(34, beforeLength * 0.42, afterLength * 0.42);
      if (radius === 0) {
        path += ` L${corner.x},${corner.y}`;
        continue;
      }

      const before = {
        x: corner.x + ((previous.x - corner.x) * radius) / beforeLength,
        y: corner.y + ((previous.y - corner.y) * radius) / beforeLength,
      };
      const after = {
        x: corner.x + ((next.x - corner.x) * radius) / afterLength,
        y: corner.y + ((next.y - corner.y) * radius) / afterLength,
      };
      path += ` L${before.x},${before.y} Q${corner.x},${corner.y} ${after.x},${after.y}`;
    }
    const end = points[points.length - 1];
    return `${path} L${end.x},${end.y}`;
  }

  return points
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`)
    .join(" ");
}

function renderWires(views = null, lampStates = null) {
  const circuitViews =
    views ||
    Object.fromEntries(
      circuits.map((circuit) => [
        circuit.id,
        getCircuitView(state, circuit.id),
      ]),
    );
  const allLampStates = lampStates || getLampStates(state);
  const anyLampOn = Object.values(allLampStates).some(Boolean);
  elements.wireLayer.replaceChildren();

  for (const wire of state.wires) {
    const first = terminalFromReference(wire.from);
    const second = terminalFromReference(wire.to);
    const firstDevice = state.devices.find(({ id }) => id === first.deviceId);
    const secondDevice = state.devices.find(({ id }) => id === second.deviceId);
    if (!firstDevice || !secondDevice) continue;
    const path = pathForWire(wire);
    const live =
      wire.circuitId === "general"
        ? anyLampOn
        : Boolean(circuitViews[wire.circuitId]?.lampOn);
    const hitArea = svgElement("path", {
      d: path,
      class: "wire-hit-area",
      "data-wire-id": wire.id,
      "aria-label": "Seleccionar conexión para curvarla o quitarla",
    });
    const visible = svgElement("path", {
      d: path,
      class: `wire wire-${wire.kind}${live ? " is-live" : ""}${selectedWireId === wire.id ? " is-selected" : ""}`,
    });
    elements.wireLayer.append(hitArea, visible);
    if (selectedWireId === wire.id) {
      const bends =
        wire.via.length > 0
          ? wire.via.map((point, index) => ({ point, index }))
          : (() => {
              const start = terminalPoint(firstDevice, first.terminalName);
              const end = terminalPoint(secondDevice, second.terminalName);
              return [{
                point: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
                index: 0,
              }];
            })();
      for (const { point, index } of bends) {
        elements.wireLayer.append(
          svgElement("circle", {
            cx: point.x,
            cy: point.y,
            r: 8,
            class: "wire-bend-handle",
            "data-wire-id": wire.id,
            "data-wire-bend": index,
            role: "slider",
            tabindex: 0,
            "aria-label": "Arrastrar para mover la curva del cable",
          }),
        );
      }
    }
  }
}

function renderDevices(lampStates) {
  elements.deviceLayer.replaceChildren();
  for (const device of state.devices) {
    elements.deviceLayer.append(componentGroup(device, lampStates));
  }
}

function render() {
  const views = Object.fromEntries(
    circuits.map((circuit) => [
      circuit.id,
      getCircuitView(state, circuit.id),
    ]),
  );
  const lampStates = getLampStates(state);
  const lightsOn = Object.values(lampStates).filter(Boolean).length;
  const lampCount = Object.keys(lampStates).length;

  elements.simulationStatus.dataset.state = lightsOn > 0 ? "on" : "off";
  elements.houseStatus.textContent =
    lightsOn === 0
      ? "Simulación lista · luces apagadas"
      : `${lightsOn} de ${lampCount} lámparas encendidas`;

  elements.panelLayer.replaceChildren();
  drawPanel(elements.panelLayer);
  renderWires(views, lampStates);
  renderDevices(lampStates);
  elements.editorHint.textContent = hintMessage;
  const selectedWire = state.wires.find(({ id }) => id === selectedWireId);
  elements.curveWire.disabled = !selectedWire;
  elements.curveWire.textContent = selectedWire?.curved
    ? "Enderezar cable"
    : "Curvar cable";
  elements.curveWire.setAttribute("aria-pressed", String(Boolean(selectedWire?.curved)));
  elements.removeWire.disabled = !selectedWire;
}

function setHint(message) {
  hintMessage = message;
  elements.editorHint.textContent = message;
}

function handleTerminalSelection(reference) {
  if (!selectedTerminal) {
    selectedTerminal = reference;
    const { deviceId, terminalName } = terminalFromReference(reference);
    const device = state.devices.find(({ id }) => id === deviceId);
    setHint(
      `Terminal ${shortTerminalNames[terminalName]} de ${device.name} seleccionado. Ahora elegí otro terminal.`,
    );
    render();
    return;
  }

  if (selectedTerminal === reference) {
    selectedTerminal = null;
    setHint("Selección cancelada.");
    render();
    return;
  }

  try {
    state = connectTerminals(state, selectedTerminal, reference);
    selectedTerminal = null;
    selectedWireId = null;
    setHint("Conexión agregada. Probá las llaves para ver cómo responde el circuito.");
    render();
  } catch (error) {
    setHint(error.message);
  }
}

function toSchematicPoint(event) {
  const point = elements.svg.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  return point.matrixTransform(elements.svg.getScreenCTM().inverse());
}

function pointerDown(event) {
  const bendHandle = event.target.closest("[data-wire-bend]");
  if (bendHandle) {
    event.preventDefault();
    selectedWireId = bendHandle.dataset.wireId;
    selectedTerminal = null;
    drag = {
      kind: "wire-bend",
      wireId: selectedWireId,
      bendIndex: Number(bendHandle.dataset.wireBend),
      pointerId: event.pointerId,
    };
    if (event.isTrusted && elements.svg.setPointerCapture) {
      elements.svg.setPointerCapture(event.pointerId);
    }
    return;
  }

  const terminal = event.target.closest("[data-terminal-ref]");
  if (terminal) {
    event.preventDefault();
    handleTerminalSelection(terminal.dataset.terminalRef);
    return;
  }

  const wire = event.target.closest("[data-wire-id]");
  if (wire) {
    selectedWireId = wire.dataset.wireId;
    selectedTerminal = null;
    setHint("Conexión seleccionada. Podés curvarla o quitarla.");
    render();
    return;
  }

  const group = event.target.closest("[data-device-id]");
  if (!group) return;

  const device = state.devices.find(({ id }) => id === group.dataset.deviceId);
  const point = toSchematicPoint(event);
  drag = {
    kind: "device",
    deviceId: device.id,
    group,
    pointerId: event.pointerId,
    startX: point.x,
    startY: point.y,
    originX: device.x,
    originY: device.y,
    moved: false,
  };
  if (event.isTrusted && elements.svg.setPointerCapture) {
    elements.svg.setPointerCapture(event.pointerId);
  }
  event.preventDefault();
}

function pointerMove(event) {
  if (!drag || drag.pointerId !== event.pointerId) return;
  const point = toSchematicPoint(event);
  if (drag.kind === "wire-bend") {
    state = moveWireBend(state, drag.wireId, drag.bendIndex, point.x, point.y);
    renderWires();
    return;
  }
  const dx = point.x - drag.startX;
  const dy = point.y - drag.startY;
  if (!drag.moved && Math.hypot(dx, dy) < 5) return;

  drag.moved = true;
  state = moveDevice(
    state,
    drag.deviceId,
    Math.round((drag.originX + dx) / 12) * 12,
    Math.round((drag.originY + dy) / 12) * 12,
  );
  drag.group.setAttribute(
    "transform",
    `translate(${state.devices.find(({ id }) => id === drag.deviceId).x} ${state.devices.find(({ id }) => id === drag.deviceId).y})`,
  );
  renderWires();
}

function pointerUp(event) {
  if (!drag || drag.pointerId !== event.pointerId) return;
  const dragged = drag;
  drag = null;
  if (dragged.kind === "wire-bend") {
    setHint("Curva del cable actualizada.");
    render();
    return;
  }

  if (!dragged.moved) {
    const device = state.devices.find(({ id }) => id === dragged.deviceId);
    if (
      device.type === "simple" ||
      device.type === "combination" ||
      device.type === "cross" ||
      device.type === "breaker" ||
      device.type === "differential"
    ) {
      state = toggleDevice(state, device.id);
      setHint(`${device.name}: estado actualizado.`);
    }
  } else {
    setHint("Componente movido. Las conexiones acompañan sus terminales.");
  }
  render();
}

function defaultPlacement() {
  const addedCount = state.devices.filter(({ id }) => id.startsWith("component-")).length;
  return {
    x: 640 + (addedCount % 4) * 140,
    y: addedCount < 4 ? 55 : 850 + Math.floor((addedCount - 4) / 4) * 115,
  };
}

function addPaletteDevice(type, x, y) {
  const position =
    Number.isFinite(x) && Number.isFinite(y)
      ? { x, y }
      : defaultPlacement();
  state = addDevice(state, type, position.x, position.y);
  setHint(
    `${typeNames[type]} agregado. Arrastralo a la grilla y conectá sus terminales.`,
  );
  render();
}

let lastPaletteDragAt = 0;
document.querySelectorAll("[data-add-type]").forEach((button) => {
  button.draggable = true;
  button.addEventListener("dragstart", (event) => {
    lastPaletteDragAt = Date.now();
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setData("text/plain", button.dataset.addType);
  });
  button.addEventListener("dragend", () => {
    lastPaletteDragAt = Date.now();
  });
  button.addEventListener("click", () => {
    if (Date.now() - lastPaletteDragAt < 500) return;
    addPaletteDevice(button.dataset.addType);
  });
});

elements.viewport.addEventListener("dragover", (event) => {
  event.preventDefault();
  elements.viewport.classList.add("is-drop-target");
});
elements.viewport.addEventListener("dragleave", (event) => {
  if (!elements.viewport.contains(event.relatedTarget)) {
    elements.viewport.classList.remove("is-drop-target");
  }
});
elements.viewport.addEventListener("drop", (event) => {
  event.preventDefault();
  elements.viewport.classList.remove("is-drop-target");
  const type = event.dataTransfer.getData("text/plain");
  if (!typeNames[type] || type === "source") return;
  const point = toSchematicPoint(event);
  addPaletteDevice(
    type,
    Math.round(point.x / 12) * 12,
    Math.round(point.y / 12) * 12,
  );
});

elements.svg.addEventListener("pointerdown", pointerDown);
elements.svg.addEventListener("pointermove", pointerMove);
elements.svg.addEventListener("pointerup", pointerUp);
elements.svg.addEventListener("pointercancel", () => {
  if (!drag) return;
  drag = null;
  render();
});

elements.svg.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    const terminal = event.target.closest("[data-terminal-ref]");
    if (terminal) {
      event.preventDefault();
      handleTerminalSelection(terminal.dataset.terminalRef);
      return;
    }
    const group = event.target.closest("[data-device-id]");
    if (group) {
      const device = state.devices.find(({ id }) => id === group.dataset.deviceId);
      if (["simple", "combination", "cross", "breaker", "differential"].includes(device.type)) {
        event.preventDefault();
        state = toggleDevice(state, device.id);
        render();
      }
    }
  }

  if (event.key === "Delete" && selectedWireId) {
    state = disconnectWire(state, selectedWireId);
    selectedWireId = null;
    setHint("Conexión eliminada.");
    render();
  }
});

elements.removeWire.addEventListener("click", () => {
  if (!selectedWireId) return;
  state = disconnectWire(state, selectedWireId);
  selectedWireId = null;
  setHint("Conexión eliminada.");
  render();
});

elements.curveWire.addEventListener("click", () => {
  if (!selectedWireId) return;
  state = toggleWireCurve(state, selectedWireId);
  const wire = state.wires.find(({ id }) => id === selectedWireId);
  setHint(wire.curved ? "Curva suave activada para este cable." : "Cable enderezado.");
  render();
});

elements.resetButton.addEventListener("click", () => {
  state = resetProtections(state);
  setHint("Protecciones rearmadas. Las posiciones de las llaves no cambiaron.");
  render();
});

render();

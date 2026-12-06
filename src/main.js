import {
  addDevice,
  connectTerminals,
  createInitialState,
  disconnectWire,
  getCircuitView,
  getCircuits,
  getLampStates,
  getTerminalNames,
  moveDevice,
  resetProtections,
  toggleDevice,
} from "./simulator.js";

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
    width: 78,
    height: 108,
    terminals: {
      in: { x: 0, y: 54 },
      out: { x: 78, y: 54 },
    },
  },
  differential: {
    width: 112,
    height: 108,
    terminals: {
      phaseIn: { x: 0, y: 32 },
      neutralIn: { x: 0, y: 76 },
      phaseOut: { x: 112, y: 32 },
      neutralOut: { x: 112, y: 76 },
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
    height: 110,
    terminals: {
      phase: { x: 0, y: 54 },
      neutral: { x: 104, y: 54 },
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
  wireLayer: document.querySelector("#wire-layer"),
  deviceLayer: document.querySelector("#device-layer"),
  editorHint: document.querySelector("#editor-hint"),
  removeWire: document.querySelector("#remove-wire"),
  resetButton: document.querySelector("#reset-button"),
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

function drawBreaker(group, device) {
  const { width, height } = geometry.breaker;
  const handleY = device.closed ? 39 : 56;
  addText(group, width / 2, -9, device.name, "device-label");
  addRect(group, 11, 0, width - 22, height, "breaker-case", 5);
  addRect(group, 17, 8, width - 34, 17, "breaker-window", 2);
  addText(group, width / 2, 20, device.id === "main" ? "IG" : "TM", "breaker-marking");
  addLine(group, 22, 29, width - 22, 29, "breaker-seam");
  addRect(group, width / 2 - 17, 34, 34, 51, "breaker-toggle-well", 4);
  addRect(
    group,
    width / 2 - 10,
    handleY,
    20,
    26,
    `breaker-handle${device.closed ? " is-on" : ""}`,
    3,
  );
  addLine(group, width / 2 - 6, handleY + 4, width / 2 + 6, handleY + 4, "handle-highlight");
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
  const { width, height } = geometry.lamp;
  group.classList.toggle("lamp-group", true);
  group.classList.toggle("is-on", isOn);
  addText(group, width / 2, -9, device.name, "device-label");
  group.append(svgElement("circle", { cx: width / 2, cy: 52, r: 48, class: "lamp-glow" }));
  group.append(
    svgElement("path", {
      d: "M52 14c-19 0-30 14-30 30 0 12 6 19 14 27 3 3 5 7 5 11h22c0-4 2-8 5-11 8-8 14-15 14-27 0-16-11-30-30-30Z",
      class: "lamp-bulb",
    }),
  );
  addRect(group, 40, 82, 24, 16, "lamp-screw", 3);
  addLine(group, 41, 87, 63, 87, "lamp-thread");
  addLine(group, 41, 92, 63, 92, "lamp-thread");
  addCircle(group, width / 2, 105, 4, "lamp-state-dot");
}

function addCircle(parent, cx, cy, r, className, extra = {}) {
  parent.append(svgElement("circle", { cx, cy, r, class: className, ...extra }));
}

function terminalLabelPosition(point, terminalName, device) {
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
    const path = pathForWire(wire);
    const live =
      wire.circuitId === "general"
        ? anyLampOn
        : Boolean(circuitViews[wire.circuitId]?.lampOn);
    const hitArea = svgElement("path", {
      d: path,
      class: "wire-hit-area",
      "data-wire-id": wire.id,
      "aria-label": "Seleccionar conexión para quitarla",
    });
    const visible = svgElement("path", {
      d: path,
      class: `wire wire-${wire.kind}${live ? " is-live" : ""}${selectedWireId === wire.id ? " is-selected" : ""}`,
    });
    elements.wireLayer.append(hitArea, visible);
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

  renderWires(views, lampStates);
  renderDevices(lampStates);
  elements.editorHint.textContent = hintMessage;
  elements.removeWire.disabled = !selectedWireId;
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
    setHint("Conexión seleccionada. Usá «Quitar cable» o la tecla Supr.");
    render();
    return;
  }

  const group = event.target.closest("[data-device-id]");
  if (!group) return;

  const device = state.devices.find(({ id }) => id === group.dataset.deviceId);
  const point = toSchematicPoint(event);
  drag = {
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

elements.resetButton.addEventListener("click", () => {
  state = resetProtections(state);
  setHint("Protecciones rearmadas. Las posiciones de las llaves no cambiaron.");
  render();
});

render();

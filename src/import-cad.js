// import-cad.js — arma un estado del simulador a partir de un proyecto del CAD
// (https://hectorallotecnica3mdp.github.io/cad-electrico-domiciliario/).
//
// Formato de entrada (descriptor v1):
//   { v: 1, nombre: "Casa", circuitos: [
//       { id, nombre, tipo: "IUG"|"TUG"|"TUE", proteccion: 16,
//         puntos: [{ id, tipo: "luz"|"interruptor"|"combinacion"|"toma1"|"toma2"|"aire"|"cocina", x, y, nombre? }] } ] }
// Se transporta por URL como  #cad=<JSON en base64url>.
import { createInitialState, loadDefaults } from "./simulator.js?v=13";

const BASE_IDS = new Set(["source", "meter", "principal", "main", "differential"]);
const SWITCH_TYPES = new Set(["interruptor", "combinacion"]);

const BREAKER_X0 = 460;
const BREAKER_STEP = 130;
const ROW_X0 = 200;
const ROWS_Y0 = 790;
const MIN_WIDTH = 1400;

export function encodeCad(descriptor) {
  const bytes = new TextEncoder().encode(JSON.stringify(descriptor));
  let bin = "";
  for (const byte of bytes) bin += String.fromCharCode(byte);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeCad(text) {
  const clean = String(text).replace(/-/g, "+").replace(/_/g, "/");
  const padded = clean + "=".repeat((4 - (clean.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (char) => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

export function readCadFromHash(hash) {
  const raw = String(hash || "").replace(/^#/, "");
  if (!raw) return null;
  const encoded = new URLSearchParams(raw).get("cad");
  if (!encoded) return null;
  try {
    const descriptor = decodeCad(encoded);
    return descriptor && Array.isArray(descriptor.circuitos) ? descriptor : null;
  } catch {
    return null;
  }
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Agrupa las llaves con la lámpara más cercana; las lámparas sin llave comparten
// el mando del grupo más próximo y, si no hay llaves, quedan siempre conectadas.
export function agruparIluminacion(puntos, avisos = []) {
  const lamps = puntos.filter((p) => p.tipo === "luz");
  const switches = puntos.filter((p) => SWITCH_TYPES.has(p.tipo));
  if (!lamps.length) return switches.length ? [{ switches, lamps: [] }] : [];
  if (!switches.length) return [{ switches: [], lamps }];

  const byLamp = new Map();
  for (const sw of switches) {
    const near = lamps.reduce((best, l) => (dist(sw, l) < dist(sw, best) ? l : best), lamps[0]);
    if (!byLamp.has(near.id)) byLamp.set(near.id, { switches: [], lamps: [near] });
    byLamp.get(near.id).switches.push(sw);
  }
  const groups = [...byLamp.values()];
  for (const lamp of lamps) {
    if (byLamp.has(lamp.id)) continue;
    const target = groups.reduce((best, g) => (dist(lamp, g.lamps[0]) < dist(lamp, best.lamps[0]) ? g : best), groups[0]);
    target.lamps.push(lamp);
  }
  groups.forEach((g) => {
    const combos = g.switches.filter((s) => s.tipo === "combinacion");
    const simples = g.switches.filter((s) => s.tipo === "interruptor");
    let chain;
    if (combos.length >= 2) {
      chain = combos;
      if (simples.length) avisos.push("Un grupo mezcla interruptor y combinación: se simuló solo la combinación.");
    } else {
      chain = [g.switches[0]];
      if (g.switches.length > 1) avisos.push("Varias llaves sobre la misma luz: se simuló una sola.");
    }
    g.switches = chain;
  });
  groups.sort((a, b) => a.lamps[0].x - b.lamps[0].x || a.lamps[0].y - b.lamps[0].y);
  return groups;
}

export function buildStateFromCad(descriptor) {
  const avisos = [];
  const base = createInitialState();
  const devices = base.devices.filter((d) => BASE_IDS.has(d.id)).map((d) => ({ ...d }));
  const wires = base.wires.filter((w) => BASE_IDS.has(w.from.split(":")[0]) && BASE_IDS.has(w.to.split(":")[0])).map((w) => ({ ...w }));
  let wireId = 1000;
  const wire = (from, to, circuitId, kind, via = []) => {
    wires.push({ id: `wire-${wireId++}`, from, to, circuitId, kind, via, curved: via.length > 0 });
  };

  const circuitos = (descriptor.circuitos || []).filter((c) => (c.puntos || []).length > 0);
  const n = circuitos.length;
  const circuits = [];
  const step = n > 1 ? Math.min(6, 32 / n) : 6;
  let rowY = ROWS_Y0;
  let maxX = 0;

  circuitos.forEach((c, k) => {
    const bx = BREAKER_X0 + BREAKER_STEP * k;
    const breakerId = `breaker-${c.id}`;
    const label = `${c.nombre || c.tipo} · ${c.proteccion || "?"} A`;
    devices.push({ id: breakerId, type: "breaker", name: label.length > 16 ? `${c.tipo} · ${c.proteccion} A` : label, x: bx, y: 420, closed: true, circuitId: c.id });

    // Alimentación desde el diferencial: sube por la izquierda de cada protección.
    const feed = 680 + k * 4;
    wire("differential:phaseOut", `${breakerId}:phaseIn`, "general", "phase",
      [{ x: 405, y: feed }, { x: bx - 20, y: feed }, { x: bx - 20, y: 398 }, { x: bx + 26, y: 398 }]);
    wire("differential:neutralOut", `${breakerId}:neutralIn`, "general", "neutral",
      [{ x: 345, y: feed + 2 }, { x: bx - 8, y: feed + 2 }, { x: bx - 8, y: 389 }, { x: bx + 78, y: 389 }]);

    const laneP = 712 + k * step;
    const laneN = laneP + step / 2;
    const gxP = 70 + 12 * k;
    const gxN = gxP + 6;
    const out = { p: { x: bx + 26 }, n: { x: bx + 78 } };

    const circuit = { id: c.id, name: c.nombre || c.tipo, tipo: c.tipo, breakerId, lampIds: [] };
    circuits.push(circuit);
    const pts = c.puntos;
    let height = 0;

    if (c.tipo === "IUG") {
      const groups = agruparIluminacion(pts, avisos);
      let x0 = ROW_X0;
      groups.forEach((g, gi) => {
        const ys = rowY + 110;
        const yl = rowY + 50;
        const bus = rowY + 225;
        const m = g.switches.length;
        const chain = [];
        g.switches.forEach((sw, j) => {
          const sx = x0 + j * 150;
          const isCombo = m >= 2;
          const id = `sw-${c.id}-${gi}-${j}`;
          if (!isCombo) {
            devices.push({ id, type: "simple", name: "Llave simple", x: sx, y: ys, closed: false, circuitId: c.id });
          } else if (j === 0) {
            devices.push({ id, type: "combination", name: "Combinación A", x: sx, y: ys, position: false, circuitId: c.id });
          } else if (j === m - 1) {
            devices.push({ id, type: "combination", name: "Combinación B", x: sx, y: ys, position: false, flipped: true, circuitId: c.id });
          } else {
            devices.push({ id, type: "cross", name: "Llave de cruz", x: sx, y: ys, position: false, circuitId: c.id });
          }
          chain.push({ id, x: sx });
        });
        const lampX0 = x0 + (m ? m * 150 + 40 : 0);
        const lampList = g.lamps.map((l, li) => {
          const lx = lampX0 + li * 130;
          const id = `lamp-${c.id}-${gi}-${li}`;
          devices.push({ id, type: "lamp", name: l.nombre || "Luz", x: lx, y: yl, powerW: loadDefaults.lamp.powerW, circuitId: c.id });
          circuit.lampIds.push(id);
          return { id, x: lx };
        });

        if (m) {
          const first = chain[0];
          const inTerminal = m >= 2 ? "common" : "in";
          wire(`${breakerId}:phaseOut`, `${first.id}:${inTerminal}`, c.id, "phase",
            [{ x: out.p.x, y: laneP }, { x: gxP, y: laneP }, { x: gxP, y: rowY + 25 }, { x: first.x - 25, y: rowY + 25 }, { x: first.x - 25, y: ys + 43 }]);
          if (m >= 2) {
            for (let j = 0; j < m - 1; j += 1) {
              const a = chain[j].id, b = chain[j + 1].id;
              const aIsFirst = j === 0, bIsLast = j + 1 === m - 1;
              const aOut = aIsFirst ? ["travelerA", "travelerB"] : ["rightA", "rightB"];
              const bIn = bIsLast ? ["travelerA", "travelerB"] : ["leftA", "leftB"];
              wire(`${a}:${aOut[0]}`, `${b}:${bIn[0]}`, c.id, "traveler");
              wire(`${a}:${aOut[1]}`, `${b}:${bIn[1]}`, c.id, "traveler");
            }
          }
          const last = chain[m - 1];
          const outTerminal = m >= 2 ? "common" : "out";
          const outX = m >= 2 ? last.x + 112 : last.x + 90;
          lampList.forEach((l) => {
            wire(`${last.id}:${outTerminal}`, `${l.id}:phase`, c.id, "phase",
              [{ x: outX + 20, y: ys + 43 }, { x: outX + 20, y: bus }, { x: l.x + 52, y: bus }]);
          });
        } else {
          lampList.forEach((l) => {
            wire(`${breakerId}:phaseOut`, `${l.id}:phase`, c.id, "phase",
              [{ x: out.p.x, y: laneP }, { x: gxP, y: laneP }, { x: gxP, y: bus }, { x: l.x + 52, y: bus }]);
          });
        }
        lampList.forEach((l) => {
          wire(`${breakerId}:neutralOut`, `${l.id}:neutral`, c.id, "neutral",
            [{ x: out.n.x, y: laneN }, { x: gxN, y: laneN }, { x: gxN, y: rowY + 10 }, { x: l.x - 18, y: rowY + 10 }, { x: l.x - 18, y: yl + 122 }]);
        });
        x0 = lampX0 + Math.max(lampList.length, 1) * 130 + 60;
        maxX = Math.max(maxX, x0);
      });
      height = 260;
    } else {
      const perRow = 12;
      const items = pts.filter((p) => !SWITCH_TYPES.has(p.tipo) && p.tipo !== "luz");
      const slot = c.tipo === "TUE" ? 330 : 140;
      const rows = Math.max(1, Math.ceil(items.length / (c.tipo === "TUE" ? 4 : perRow)));
      const perThis = Math.ceil(items.length / rows) || 1;
      for (let r = 0; r < rows; r += 1) {
        const Y = rowY + r * 270;
        const chunk = items.slice(r * perThis, (r + 1) * perThis);
        const earthId = `earth-${c.id}-${r}`;
        const earthX = ROW_X0 + chunk.length * slot + 20;
        devices.push({ id: earthId, type: "earth", name: "Tierra", x: earthX, y: Y + 225, circuitId: c.id });
        chunk.forEach((p, i) => {
          const sx = ROW_X0 + i * slot + (c.tipo === "TUE" ? 170 : 0);
          const sy = Y + 50;
          const sid = `socket-${c.id}-${r}-${i}`;
          devices.push({ id: sid, type: "socket", name: p.nombre || (p.tipo === "toma2" ? "Toma doble" : "Toma"), x: sx, y: sy, circuitId: c.id });
          if (c.tipo === "TUE") {
            const type = p.tipo === "cocina" ? "stove" : p.tipo === "aire" ? "airConditioner" : "heater";
            const ax = sx - 170;
            devices.push({
              id: `load-${c.id}-${r}-${i}`, type, name: loadDefaults[type].name, x: ax, y: sy,
              powerW: p.va || loadDefaults[type].powerW, circuitId: c.id,
              plug: { x: sx + 55, y: sy + 35, socketId: sid },
            });
          }
          const yp = Y + 180, ye = Y + 195, yn = Y + 210;
          wire(`${breakerId}:phaseOut`, `${sid}:phase`, c.id, "phase",
            [{ x: out.p.x, y: laneP }, { x: gxP, y: laneP }, { x: gxP, y: yp }, { x: sx + 15, y: yp }]);
          wire(`${breakerId}:neutralOut`, `${sid}:neutral`, c.id, "neutral",
            [{ x: out.n.x, y: laneN }, { x: gxN, y: laneN }, { x: gxN, y: yn }, { x: sx + 95, y: yn }]);
          wire(`${sid}:earth`, `${earthId}:earth`, c.id, "earth",
            [{ x: sx + 55, y: ye }, { x: earthX + 40, y: ye }]);
          maxX = Math.max(maxX, sx + 130);
        });
        maxX = Math.max(maxX, earthX + 100);
      }
      height = rows * 270 - 10;
    }
    rowY += height + 40;
  });

  const lastBreakerEnd = BREAKER_X0 + BREAKER_STEP * Math.max(n - 1, 0) + 104;
  const panelWidth = Math.max(950, lastBreakerEnd + 60 - 24);
  const layout = {
    panelWidth,
    width: Math.max(MIN_WIDTH, maxX + 80, panelWidth + 60, ...devices.map((d) => d.x + 200)),
    height: Math.max(1440, rowY + 40),
  };

  return {
    devices,
    wires,
    nextDeviceId: 1,
    nextWireId: wireId + 1,
    circuits,
    layout,
    meta: { nombre: descriptor.nombre || "Proyecto del CAD", avisos },
  };
}

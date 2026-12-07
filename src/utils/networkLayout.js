/**
 * ClearTrace Transaction Network Layout & Formatting Utilities
 *
 * Deterministic graph layouts for:
 *  - Customer Network (radial ego-network with 2-hop outer arc expansion)
 *  - Suspicious Network (connected-component cluster packing)
 *  - Full Network (component clustering + force-relaxed collision-free layout)
 */

export const NODE_DIMENSIONS = {
  customer: { width: 224, height: 112 },
  merchant: { width: 236, height: 108 },
};

export function formatInr(amount, { decimals = 0 } = {}) {
  const num = Number(amount || 0);
  return (
    '₹' +
    num.toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  );
}

export function formatInrExact(amount) {
  const num = Number(amount || 0);
  const hasDecimals = Math.abs(num - Math.round(num)) > 0.005;
  return formatInr(num, { decimals: hasDecimals ? 2 : 0 });
}

export function formatCompactInr(amount) {
  const num = Number(amount || 0);
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)} Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(2)} L`;
  return formatInr(num, { decimals: 0 });
}

/**
 * Consistent stroke width scale for transaction amounts (1.8px to 5.0px).
 */
export function getEdgeStrokeWidth(amount) {
  const val = Math.max(Number(amount || 0), 100);
  const scaled = 1.8 + Math.log10(val / 100) * 0.92;
  return Math.max(1.8, Math.min(5.0, Math.round(scaled * 100) / 100));
}

/**
 * Pick optimal source and target handle IDs based on relative center positions.
 */
export function pickBestHandles(sourceNode, targetNode) {
  const sDim = NODE_DIMENSIONS[sourceNode.data?.entityType] || NODE_DIMENSIONS.customer;
  const tDim = NODE_DIMENSIONS[targetNode.data?.entityType] || NODE_DIMENSIONS.merchant;

  const sx = sourceNode.position.x + sDim.width / 2;
  const sy = sourceNode.position.y + sDim.height / 2;
  const tx = targetNode.position.x + tDim.width / 2;
  const ty = targetNode.position.y + tDim.height / 2;

  const dx = tx - sx;
  const dy = ty - sy;

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { sourceHandle: 'right', targetHandle: 'left' }
      : { sourceHandle: 'left', targetHandle: 'right' };
  }
  return dy >= 0
    ? { sourceHandle: 'bottom', targetHandle: 'top' }
    : { sourceHandle: 'top', targetHandle: 'bottom' };
}

/**
 * Resolve rectangular overlaps between positioned nodes deterministically.
 */
function resolveCollisions(positions, nodeList, { paddingX = 48, paddingY = 44, iterations = 35 } = {}) {
  for (let iter = 0; iter < iterations; iter++) {
    let moved = false;
    for (let i = 0; i < nodeList.length; i++) {
      for (let j = i + 1; j < nodeList.length; j++) {
        const a = nodeList[i];
        const b = nodeList[j];
        const pa = positions.get(a.id);
        const pb = positions.get(b.id);
        const da = NODE_DIMENSIONS[a.data?.entityType] || NODE_DIMENSIONS.customer;
        const db = NODE_DIMENSIONS[b.data?.entityType] || NODE_DIMENSIONS.merchant;

        const minDx = (da.width + db.width) / 2 + paddingX;
        const minDy = (da.height + db.height) / 2 + paddingY;

        let dx = pb.x - pa.x;
        let dy = pb.y - pa.y;

        if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) {
          dx = (i % 2 === 0 ? 1 : -1) * 12;
          dy = (j % 2 === 0 ? 1 : -1) * 12;
        }

        const overlapX = minDx - Math.abs(dx);
        const overlapY = minDy - Math.abs(dy);

        if (overlapX > 0 && overlapY > 0) {
          moved = true;
          if (overlapX < overlapY) {
            const shift = (overlapX / 2 + 1) * (dx >= 0 ? 1 : -1);
            pa.x -= shift;
            pb.x += shift;
          } else {
            const shift = (overlapY / 2 + 1) * (dy >= 0 ? 1 : -1);
            pa.y -= shift;
            pb.y += shift;
          }
        }
      }
    }
    if (!moved) break;
  }
}

/**
 * Radial ego-network layout for Customer Network mode.
 */
export function layoutCustomerNetwork(centerNodeId, nodes, edges) {
  if (!nodes.length) return nodes;

  const adj = new Map();
  for (const n of nodes) adj.set(n.id, new Set());
  for (const e of edges) {
    if (adj.has(e.source) && adj.has(e.target)) {
      adj.get(e.source).add(e.target);
      adj.get(e.target).add(e.source);
    }
  }

  const centerNode = nodes.find((n) => n.id === centerNodeId) || nodes[0];
  const positions = new Map();
  const cDim = NODE_DIMENSIONS[centerNode.data?.entityType] || NODE_DIMENSIONS.customer;
  positions.set(centerNode.id, { x: -cDim.width / 2, y: -cDim.height / 2 });

  const ring1Ids = Array.from(adj.get(centerNode.id) || []).filter((id) => id !== centerNode.id);
  const ring1Set = new Set(ring1Ids);
  const ring2Nodes = nodes.filter((n) => n.id !== centerNode.id && !ring1Set.has(n.id));

  // Sort ring1 deterministically: suspicious first, then higher total amount, then name
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const ring1Nodes = ring1Ids
    .map((id) => nodeById.get(id))
    .filter(Boolean)
    .sort(
      (a, b) =>
        Number(b.data.flagged) - Number(a.data.flagged) ||
        (b.data.totalVolume || 0) - (a.data.totalVolume || 0) ||
        a.data.name.localeCompare(b.data.name)
    );

  const count1 = ring1Nodes.length;
  const rx = Math.max(360, (count1 * 270) / (2 * Math.PI));
  const ry = Math.max(240, rx * 0.72);
  const angleByNode = new Map();

  ring1Nodes.forEach((node, idx) => {
    // Spread nicely starting from top-right / left-right symmetry
    const angle =
      count1 === 1
        ? 0
        : count1 === 2
          ? idx === 0
            ? 0
            : Math.PI
          : -Math.PI / 2 + (2 * Math.PI * idx) / count1;
    angleByNode.set(node.id, angle);
    const dim = NODE_DIMENSIONS[node.data?.entityType] || NODE_DIMENSIONS.merchant;
    positions.set(node.id, {
      x: Math.cos(angle) * rx - dim.width / 2,
      y: Math.sin(angle) * ry - dim.height / 2,
    });
  });

  // Group ring2 (expanded) nodes by their connected ring1 parent
  if (ring2Nodes.length > 0) {
    const byParent = new Map();
    for (const n of ring2Nodes) {
      const neighbors = Array.from(adj.get(n.id) || []);
      const parentId = neighbors.find((id) => ring1Set.has(id)) || ring1Nodes[0]?.id || centerNode.id;
      if (!byParent.has(parentId)) byParent.set(parentId, []);
      byParent.get(parentId).push(n);
    }

    for (const [parentId, children] of byParent.entries()) {
      const baseAngle = angleByNode.has(parentId) ? angleByNode.get(parentId) : 0;
      const spread = Math.min(Math.PI * 0.75, Math.max(0.45, children.length * 0.32));
      const outerRx = rx + 320;
      const outerRy = ry + 240;

      children.forEach((child, idx) => {
        const offset =
          children.length === 1
            ? 0
            : -spread / 2 + (spread * idx) / (children.length - 1);
        const angle = baseAngle + offset;
        const dim = NODE_DIMENSIONS[child.data?.entityType] || NODE_DIMENSIONS.customer;
        positions.set(child.id, {
          x: Math.cos(angle) * outerRx - dim.width / 2,
          y: Math.sin(angle) * outerRy - dim.height / 2,
        });
      });
    }
  }

  // Light collision resolution while keeping center pinned
  const movable = nodes.filter((n) => n.id !== centerNode.id);
  resolveCollisions(positions, movable, { paddingX: 44, paddingY: 36, iterations: 25 });

  return nodes.map((n) => ({
    ...n,
    position: {
      x: Math.round(positions.get(n.id)?.x ?? 0),
      y: Math.round(positions.get(n.id)?.y ?? 0),
    },
  }));
}

/**
 * Find connected components in an undirected projection of the graph.
 */
export function findConnectedComponents(nodes, edges) {
  const adj = new Map();
  for (const n of nodes) adj.set(n.id, new Set());
  for (const e of edges) {
    if (adj.has(e.source) && adj.has(e.target)) {
      adj.get(e.source).add(e.target);
      adj.get(e.target).add(e.source);
    }
  }

  const visited = new Set();
  const components = [];

  for (const n of nodes) {
    if (visited.has(n.id)) continue;
    const compNodes = [];
    const queue = [n.id];
    visited.add(n.id);

    while (queue.length > 0) {
      const curr = queue.shift();
      compNodes.push(curr);
      for (const next of adj.get(curr) || []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    components.push(compNodes);
  }

  return components;
}

/**
 * Layout a single connected component with hub-and-spoke or force-relaxed spacing.
 */
function layoutSingleComponent(compNodes, compEdges) {
  const positions = new Map();
  const adj = new Map();
  for (const n of compNodes) adj.set(n.id, new Set());
  for (const e of compEdges) {
    if (adj.has(e.source) && adj.has(e.target)) {
      adj.get(e.source).add(e.target);
      adj.get(e.target).add(e.source);
    }
  }

  const count = compNodes.length;
  if (count === 1) {
    positions.set(compNodes[0].id, { x: 0, y: 0 });
    return positions;
  }

  if (count === 2) {
    const sorted = [...compNodes].sort((a, b) =>
      a.data.entityType === 'customer' && b.data.entityType !== 'customer' ? -1 : 1
    );
    positions.set(sorted[0].id, { x: 0, y: 0 });
    positions.set(sorted[1].id, { x: 350, y: 0 });
    return positions;
  }

  // Sort nodes deterministically by degree desc, flagged desc, entityId asc
  const sorted = [...compNodes].sort(
    (a, b) =>
      (adj.get(b.id)?.size || 0) - (adj.get(a.id)?.size || 0) ||
      Number(b.data.flagged) - Number(a.data.flagged) ||
      a.id.localeCompare(b.id)
  );

  if (count <= 9) {
    // Clean radial hub-and-spoke
    const hub = sorted[0];
    positions.set(hub.id, { x: 0, y: 0 });
    const rest = sorted.slice(1);
    const rx = Math.max(330, (rest.length * 255) / (2 * Math.PI));
    const ry = Math.max(220, rx * 0.74);

    rest.forEach((n, idx) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * idx) / rest.length;
      positions.set(n.id, {
        x: Math.cos(angle) * rx,
        y: Math.sin(angle) * ry,
      });
    });

    resolveCollisions(positions, sorted, { paddingX: 46, paddingY: 42, iterations: 30 });
    return positions;
  }

  // Larger component: concentric ring seeding + deterministic spring-repulsion relaxation
  const ringRadiusStep = 310;
  let placed = 0;
  let ring = 0;
  while (placed < sorted.length) {
    if (ring === 0) {
      positions.set(sorted[0].id, { x: 0, y: 0 });
      placed = 1;
      ring = 1;
      continue;
    }
    const capacity = Math.max(6, Math.floor((2 * Math.PI * ring * ringRadiusStep) / 290));
    const slice = sorted.slice(placed, placed + capacity);
    const r = ring * ringRadiusStep;
    slice.forEach((n, idx) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * idx) / slice.length + ring * 0.35;
      positions.set(n.id, {
        x: Math.cos(angle) * r * 1.18,
        y: Math.sin(angle) * r * 0.88,
      });
    });
    placed += slice.length;
    ring += 1;
  }

  // Force-directed relaxation (deterministic, no randomness)
  const idealLen = 320;
  const repulsionK = 165000;
  const attractionK = 0.032;
  const iterations = 80;

  for (let iter = 0; iter < iterations; iter++) {
    const temp = Math.max(12, 95 * (1 - iter / iterations));
    const forces = new Map();
    for (const n of sorted) forces.set(n.id, { fx: 0, fy: 0 });

    // Pairwise repulsion
    for (let i = 0; i < sorted.length; i++) {
      const a = sorted[i];
      const pa = positions.get(a.id);
      const fa = forces.get(a.id);
      for (let j = i + 1; j < sorted.length; j++) {
        const b = sorted[j];
        const pb = positions.get(b.id);
        const fb = forces.get(b.id);

        let dx = pb.x - pa.x;
        let dy = pb.y - pa.y;
        const distSq = dx * dx + dy * dy + 1;
        const dist = Math.sqrt(distSq);
        const force = repulsionK / distSq;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        fa.fx -= fx;
        fa.fy -= fy;
        fb.fx += fx;
        fb.fy += fy;
      }
    }

    // Edge attraction
    for (const e of compEdges) {
      const pa = positions.get(e.source);
      const pb = positions.get(e.target);
      if (!pa || !pb) continue;
      const fa = forces.get(e.source);
      const fb = forces.get(e.target);

      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const displacement = dist - idealLen;
      const fx = (dx / dist) * displacement * attractionK;
      const fy = (dy / dist) * displacement * attractionK;
      fa.fx += fx;
      fa.fy += fy;
      fb.fx -= fx;
      fb.fy -= fy;
    }

    // Gentle gravity toward center
    for (const n of sorted) {
      const p = positions.get(n.id);
      const f = forces.get(n.id);
      f.fx -= p.x * 0.008;
      f.fy -= p.y * 0.008;

      const mag = Math.sqrt(f.fx * f.fx + f.fy * f.fy) || 1;
      const step = Math.min(temp, mag);
      p.x += (f.fx / mag) * step;
      p.y += (f.fy / mag) * step;
    }
  }

  resolveCollisions(positions, sorted, { paddingX: 52, paddingY: 46, iterations: 45 });
  return positions;
}

/**
 * Connected-component clustered layout for Suspicious Network and Full Network modes.
 */
export function layoutClusteredNetwork(nodes, edges, { clusterGap = 150 } = {}) {
  if (!nodes.length) return nodes;

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const rawComponents = findConnectedComponents(nodes, edges);

  const componentInfos = rawComponents.map((ids) => {
    const idSet = new Set(ids);
    const compNodes = ids.map((id) => nodeById.get(id)).filter(Boolean);
    const compEdges = edges.filter((e) => idSet.has(e.source) && idSet.has(e.target));
    const suspiciousEdgeCount = compEdges.filter((e) => e.data?.isSuspicious).length;
    const maxRisk = Math.max(0, ...compNodes.map((n) => n.data?.riskScore || 0));

    const localPos = layoutSingleComponent(compNodes, compEdges);

    // Normalize bounding box to (0, 0)
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const n of compNodes) {
      const p = localPos.get(n.id);
      const dim = NODE_DIMENSIONS[n.data?.entityType] || NODE_DIMENSIONS.customer;
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x + dim.width > maxX) maxX = p.x + dim.width;
      if (p.y + dim.height > maxY) maxY = p.y + dim.height;
    }

    for (const n of compNodes) {
      const p = localPos.get(n.id);
      p.x -= minX;
      p.y -= minY;
    }

    return {
      compNodes,
      compEdges,
      localPos,
      width: Math.max(240, maxX - minX),
      height: Math.max(120, maxY - minY),
      suspiciousEdgeCount,
      maxRisk,
      size: compNodes.length,
    };
  });

  // Sort clusters: most suspicious / highest risk first, then largest
  componentInfos.sort(
    (a, b) =>
      b.suspiciousEdgeCount - a.suspiciousEdgeCount ||
      b.maxRisk - a.maxRisk ||
      b.size - a.size
  );

  // Pack clusters into rows targeting a balanced horizontal aspect ratio
  const totalArea = componentInfos.reduce(
    (sum, c) => sum + (c.width + clusterGap) * (c.height + clusterGap),
    0
  );
  const maxSingleWidth = Math.max(...componentInfos.map((c) => c.width));
  const targetRowWidth = Math.max(maxSingleWidth, Math.sqrt(totalArea * 1.55));

  const finalPositions = new Map();
  let cursorX = 0;
  let cursorY = 0;
  let rowHeight = 0;

  for (const comp of componentInfos) {
    if (cursorX > 0 && cursorX + comp.width > targetRowWidth) {
      cursorX = 0;
      cursorY += rowHeight + clusterGap;
      rowHeight = 0;
    }

    for (const n of comp.compNodes) {
      const lp = comp.localPos.get(n.id);
      finalPositions.set(n.id, {
        x: Math.round(cursorX + lp.x),
        y: Math.round(cursorY + lp.y),
      });
    }

    cursorX += comp.width + clusterGap;
    rowHeight = Math.max(rowHeight, comp.height);
  }

  return nodes.map((n) => ({
    ...n,
    position: finalPositions.get(n.id) || { x: 0, y: 0 },
  }));
}

/**
 * Attach optimal handles and curve offsets (for bidirectional pairs) to edges
 * after node positions have been computed.
 */
export function attachEdgeRouting(nodes, edges) {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  // Detect bidirectional pairs (A->B and B->A both exist)
  const pairSet = new Set(edges.map((e) => `${e.source}->${e.target}`));

  return edges.map((edge) => {
    const src = nodeById.get(edge.source);
    const tgt = nodeById.get(edge.target);
    if (!src || !tgt) return edge;

    const handles = pickBestHandles(src, tgt);
    const hasReverse = pairSet.has(`${edge.target}->${edge.source}`);

    return {
      ...edge,
      sourceHandle: handles.sourceHandle,
      targetHandle: handles.targetHandle,
      data: {
        ...edge.data,
        hasReverse,
        curveOffset: hasReverse ? (edge.source < edge.target ? 38 : -38) : 0,
      },
    };
  });
}

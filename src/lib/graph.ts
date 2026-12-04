"use client";

import { getTenders, getVendorById, getVendors, Tender } from "./data";

// ============================================================
// CYTOSCAPE ELEMENTS TYPES
// ============================================================

export interface CyNode {
  data: {
    id: string;
    label: string;
    type: "vendor" | "director" | "address" | "tender";
    riskBand?: "Low" | "Medium" | "High" | "Critical";
    isSuspicious?: boolean;
    ring?: string | null;
    department?: string;
    category?: string;
    value?: number;
    // For styling
    size?: number;
    color?: string;
  };
  classes?: string;
}

export interface CyEdge {
  data: {
    id: string;
    source: string;
    target: string;
    type: "bids" | "shares_director" | "shares_address" | "co_bids" | "awarded" | "director_of";
    weight?: number;
    label?: string;
    color?: string;
  };
  classes?: string;
}

export interface CyElements {
  nodes: CyNode[];
  edges: CyEdge[];
}

// ============================================================
// COLOR SCHEME (accessible, dark-mode friendly)
// ============================================================

const NODE_COLORS = {
  vendor: {
    Low: "#22c55e",
    Medium: "#eab308",
    High: "#f97316",
    Critical: "#ef4444",
    default: "#6366f1",
  },
  director: "#8b5cf6",
  address: "#06b6d4",
  tender: "#64748b",
};

const EDGE_COLORS = {
  bids: "#94a3b8",
  shares_director: "#ef4444",
  shares_address: "#f97316",
  co_bids: "#8b5cf6",
  awarded: "#22c55e",
  director_of: "#8b5cf6",
};

// ============================================================
// BUILD GRAPH FROM TENDER DATA
// ============================================================

export function buildTenderGraph(tenderId: string): CyElements {
  const tender = getTenders().find((t) => t.id === tenderId);
  if (!tender) return { nodes: [], edges: [] };

  const nodes: CyNode[] = [];
  const edges: CyEdge[] = [];
  const nodeIds = new Set<string>();
  const edgeIds = new Set<string>();

  // Add tender node
  addNode(nodes, nodeIds, {
    id: `tender-${tender.id}`,
    label: tender.id,
    type: "tender",
    department: tender.department,
    category: tender.category,
    value: tender.estimatedValue,
    size: 32,
  });

  // Track directors and addresses for cross-tender linking
  const directorNodes = new Map<string, string>(); // directorId -> nodeId
  const addressNodes = new Map<string, string>(); // address -> nodeId

  // Add vendor nodes and edges
  tender.bids.forEach((bid) => {
    const vendor = getVendorById(bid.supplier.id);
    const vendorNodeId = `vendor-${bid.supplier.id}`;

    if (!nodeIds.has(vendorNodeId)) {
      addNode(nodes, nodeIds, {
        id: vendorNodeId,
        label: vendor ? vendor.name : bid.supplier.name,
        type: "vendor",
        riskBand: tender.riskBand,
        isSuspicious: vendor?.is_suspicious || false,
        ring: vendor?.ring || null,
        size: bid.isWinner ? 40 : 28,
      });
    }

    // Bid edge
    addEdge(edges, {
      id: `bid-${bid.bidId}`,
      source: vendorNodeId,
      target: `tender-${tender.id}`,
      type: bid.isWinner ? "awarded" : "bids",
      weight: bid.value.amount,
      label: bid.isWinner ? "AWARDED" : "BID",
    }, edgeIds);

    // Director nodes
    vendor?.directors.forEach((dirId) => {
      const dirNodeId = `director-${dirId}`;
      if (!nodeIds.has(dirNodeId)) {
        addNode(nodes, nodeIds, {
          id: dirNodeId,
          label: dirId,
          type: "director",
          size: 20,
        });
        directorNodes.set(dirId, dirNodeId);
      }
      // Vendor -> Director
      addEdge(edges, {
        id: `dir-${vendorNodeId}-${dirId}`,
        source: vendorNodeId,
        target: dirNodeId,
        type: "director_of",
      }, edgeIds);
    });

    // Address node
    if (vendor?.registered_address) {
      const addrNodeId = `address-${hashString(vendor.registered_address)}`;
      if (!nodeIds.has(addrNodeId)) {
        addNode(nodes, nodeIds, {
          id: addrNodeId,
          label: truncateAddress(vendor.registered_address),
          type: "address",
          size: 18,
        });
        addressNodes.set(vendor.registered_address, addrNodeId);
      }
      // Vendor -> Address
      addEdge(edges, {
        id: `addr-${vendorNodeId}-${hashString(vendor.registered_address)}`,
        source: vendorNodeId,
        target: addrNodeId,
        type: "shares_address",
      }, edgeIds);
    }
  });

  // Add cross-tender shared director edges (collusion detection)
  addCrossTenderEdges(nodes, edges, nodeIds, edgeIds, directorNodes, addressNodes, tender);

  return { nodes, edges };
}

function addCrossTenderEdges(
  nodes: CyNode[],
  edges: CyEdge[],
  nodeIds: Set<string>,
  edgeIds: Set<string>,
  directorNodes: Map<string, string>,
  addressNodes: Map<string, string>,
  currentTender: Tender
) {
  const allTenders = getTenders();
  const currentVendorIds = new Set(currentTender.bids.map((b) => b.supplier.id));

  // Find other tenders sharing directors/addresses
  allTenders.forEach((t) => {
    if (t.id === currentTender.id) return;

    t.bids.forEach((bid) => {
      if (currentVendorIds.has(bid.supplier.id)) return; // Same vendor, skip

      const vendor = getVendorById(bid.supplier.id);
      if (!vendor) return;

      // Check shared directors
      vendor.directors.forEach((dirId) => {
        if (directorNodes.has(dirId)) {
          const vendorNodeId = `vendor-${bid.supplier.id}`;
          if (!nodeIds.has(vendorNodeId)) {
            addNode(nodes, nodeIds, {
              id: vendorNodeId,
              label: vendor.name,
              type: "vendor",
              riskBand: t.riskBand,
              isSuspicious: vendor.is_suspicious,
              ring: vendor.ring,
              size: 24,
            });
          }
          const dirNodeId = directorNodes.get(dirId)!;
          addNode(nodes, nodeIds, {
            id: `tender-${t.id}`,
            label: t.id,
            type: "tender",
            department: t.department,
            category: t.category,
            value: t.estimatedValue,
            size: 16,
          });
          addEdge(edges, {
            id: `cross-dir-${vendorNodeId}-${dirId}`,
            source: vendorNodeId,
            target: dirNodeId,
            type: "shares_director",
            weight: 1,
            label: "SHARED DIR",
          }, edgeIds);

          // Also connect to tender for context
          addEdge(edges, {
            id: `cross-tender-${vendorNodeId}-${t.id}`,
            source: vendorNodeId,
            target: `tender-${t.id}`,
            type: "bids",
            weight: 0.5,
          }, edgeIds);
        }
      });

      // Check shared addresses
      if (vendor.registered_address && addressNodes.has(vendor.registered_address)) {
        const vendorNodeId = `vendor-${bid.supplier.id}`;
        if (!nodeIds.has(vendorNodeId)) {
          addNode(nodes, nodeIds, {
            id: vendorNodeId,
            label: vendor.name,
            type: "vendor",
            riskBand: t.riskBand,
            isSuspicious: vendor.is_suspicious,
            ring: vendor.ring,
            size: 24,
          });
        }
        const addrNodeId = addressNodes.get(vendor.registered_address)!;
        addEdge(edges, {
          id: `cross-addr-${vendorNodeId}-${hashString(vendor.registered_address)}`,
          source: vendorNodeId,
          target: addrNodeId,
          type: "shares_address",
          weight: 1,
          label: "SHARED ADDR",
        }, edgeIds);
      }
    });
  });
}

// ============================================================
// FULL NETWORK GRAPH (all tenders, for explorer page)
// ============================================================

export interface CollusionRingSummary {
  ring: string;
  vendors: Array<{ id: string; name: string; pan: string; gstin: string }>;
  sharedDirectors: string[];
  sharedAddresses: string[];
  tenderIds: string[];
  totalExposure: number;
  maxRiskScore: number;
}

export function getCollusionRingSummaries(): CollusionRingSummary[] {
  const tenders = getTenders();
  const vendors = getVendors();
  const ringMap = new Map<string, typeof vendors>();

  for (const v of vendors) {
    if (!v.ring) continue;
    ringMap.set(v.ring, [...(ringMap.get(v.ring) || []), v]);
  }

  const summaries: CollusionRingSummary[] = [];
  for (const [ring, members] of ringMap.entries()) {
    const memberIds = new Set(members.map((m) => m.id));
    const dirFreq = new Map<string, number>();
    const addrFreq = new Map<string, number>();
    for (const m of members) {
      m.directors.forEach((d) => dirFreq.set(d, (dirFreq.get(d) || 0) + 1));
      if (m.registered_address) addrFreq.set(m.registered_address, (addrFreq.get(m.registered_address) || 0) + 1);
    }

    const linkedTenders = tenders.filter((t) =>
      t.bids.some((b) => memberIds.has(b.supplier.id))
    );

    summaries.push({
      ring,
      vendors: members.map((m) => ({ id: m.id, name: m.name, pan: m.pan, gstin: m.gstin })),
      sharedDirectors: [...dirFreq.entries()].filter(([, c]) => c > 1).map(([d]) => d),
      sharedAddresses: [...addrFreq.entries()].filter(([, c]) => c > 1).map(([a]) => truncateAddress(a)),
      tenderIds: linkedTenders.map((t) => t.id),
      totalExposure: linkedTenders.reduce((s, t) => s + t.estimatedValue, 0),
      maxRiskScore: linkedTenders.length ? Math.max(...linkedTenders.map((t) => t.riskScore)) : 0,
    });
  }

  return summaries.sort((a, b) => b.maxRiskScore - a.maxRiskScore || b.totalExposure - a.totalExposure);
}

export function buildCleanRingGraph(options?: {
  ring?: string;
  includeTenders?: boolean;
}): CyElements {
  const vendors = getVendors().filter((v) => v.is_suspicious || Boolean(v.ring));
  const tenders = getTenders();
  const targetVendors =
    options?.ring && options.ring !== "all"
      ? vendors.filter((v) => v.ring === options.ring)
      : vendors;

  const nodes: CyNode[] = [];
  const edges: CyEdge[] = [];
  const nodeIds = new Set<string>();
  const edgeIds = new Set<string>();

  for (const v of targetVendors) {
    const vendorNodeId = `vendor-${v.id}`;
    addNode(nodes, nodeIds, {
      id: vendorNodeId,
      label: v.name,
      type: "vendor",
      riskBand: "Critical",
      isSuspicious: true,
      ring: v.ring,
      size: 42,
    });

    for (const dirId of v.directors) {
      const dirNodeId = `director-${dirId}`;
      addNode(nodes, nodeIds, {
        id: dirNodeId,
        label: `Director ${dirId}`,
        type: "director",
        size: 28,
      });
      addEdge(
        edges,
        {
          id: `clean-dir-${vendorNodeId}-${dirId}`,
          source: vendorNodeId,
          target: dirNodeId,
          type: "shares_director",
        },
        edgeIds
      );
    }

    if (v.registered_address) {
      const addrNodeId = `address-${hashString(v.registered_address)}`;
      addNode(nodes, nodeIds, {
        id: addrNodeId,
        label: truncateAddress(v.registered_address),
        type: "address",
        size: 26,
      });
      addEdge(
        edges,
        {
          id: `clean-addr-${vendorNodeId}-${hashString(v.registered_address)}`,
          source: vendorNodeId,
          target: addrNodeId,
          type: "shares_address",
        },
        edgeIds
      );
    }
  }

  if (options?.includeTenders) {
    const memberIds = new Set(targetVendors.map((v) => v.id));
    const linked = tenders
      .filter((t) => t.bids.some((b) => memberIds.has(b.supplier.id)))
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, 6);

    for (const t of linked) {
      addNode(nodes, nodeIds, {
        id: `tender-${t.id}`,
        label: t.id,
        type: "tender",
        riskBand: t.riskBand,
        department: t.department,
        category: t.category,
        value: t.estimatedValue,
        size: 30,
      });
      for (const bid of t.bids) {
        if (!memberIds.has(bid.supplier.id)) continue;
        addEdge(
          edges,
          {
            id: `clean-bid-${bid.bidId}`,
            source: `vendor-${bid.supplier.id}`,
            target: `tender-${t.id}`,
            type: bid.isWinner ? "awarded" : "bids",
            weight: bid.value.amount,
          },
          edgeIds
        );
      }
    }
  }

  return { nodes, edges };
}

export function buildFullNetworkGraph(options?: {
  maxNodes?: number;
  department?: string;
  financialYear?: string;
  riskBands?: ("Low" | "Medium" | "High" | "Critical")[];
  searchQuery?: string;
  ring?: string;
}): CyElements {
  const searchQuery = options?.searchQuery?.trim().toLocaleLowerCase();
  const ringFilter = options?.ring?.trim();

  const tenders = getTenders()
    .filter((t) => {
      if (options?.department && t.department !== options.department) return false;
      if (options?.financialYear && t.financialYear !== options.financialYear) return false;
      if (options?.riskBands && !options.riskBands.includes(t.riskBand)) return false;
      if (ringFilter) {
        const hasRingMember = t.bids.some((bid) => getVendorById(bid.supplier.id)?.ring === ringFilter);
        if (!hasRingMember) return false;
      }
      if (searchQuery) {
        const tenderText = [t.id, t.title, t.department, t.category, t.financialYear]
          .join(" ")
          .toLocaleLowerCase();
        const matchesTender = tenderText.includes(searchQuery);
        const matchesBidder = t.bids.some((bid) => {
          const vendor = getVendorById(bid.supplier.id);
          const vendorText = [
            bid.supplier.id,
            bid.supplier.name,
            vendor?.name,
            vendor?.canonical_name,
            vendor?.registered_address,
            vendor?.ring,
            ...(vendor?.directors ?? []),
          ].filter(Boolean).join(" ").toLocaleLowerCase();
          return vendorText.includes(searchQuery);
        });
        if (!matchesTender && !matchesBidder) return false;
      }
      return true;
    })
    .sort((a, b) => b.riskScore - a.riskScore);

  const nodes: CyNode[] = [];
  const edges: CyEdge[] = [];
  const nodeIds = new Set<string>();
  const edgeIds = new Set<string>();

  const maxNodes = options?.maxNodes || 60;
  let nodeCount = 0;

  tenders.forEach((tender) => {
    if (nodeCount >= maxNodes) return;

    if (!nodeIds.has(`tender-${tender.id}`)) {
      addNode(nodes, nodeIds, {
        id: `tender-${tender.id}`,
        label: tender.id,
        type: "tender",
        riskBand: tender.riskBand,
        department: tender.department,
        category: tender.category,
        value: tender.estimatedValue,
        size: 28,
      });
      nodeCount++;
    }

    tender.bids.forEach((bid) => {
      if (nodeCount >= maxNodes) return;

      const vendor = getVendorById(bid.supplier.id);
      if (ringFilter && vendor?.ring !== ringFilter) return;

      const vendorNodeId = `vendor-${bid.supplier.id}`;

      if (!nodeIds.has(vendorNodeId)) {
        addNode(nodes, nodeIds, {
          id: vendorNodeId,
          label: vendor ? vendor.name : bid.supplier.name,
          type: "vendor",
          riskBand: vendor?.is_suspicious ? "Critical" : tender.riskBand,
          isSuspicious: vendor?.is_suspicious || false,
          ring: vendor?.ring || null,
          size: vendor?.is_suspicious ? 38 : bid.isWinner ? 32 : 24,
        });
        nodeCount++;
      }

      addEdge(edges, {
        id: `bid-${bid.bidId}`,
        source: vendorNodeId,
        target: `tender-${tender.id}`,
        type: bid.isWinner ? "awarded" : "bids",
        weight: bid.value.amount,
      }, edgeIds);

      vendor?.directors.forEach((dirId) => {
        const dirNodeId = `director-${dirId}`;
        if (!nodeIds.has(dirNodeId)) {
          addNode(nodes, nodeIds, {
            id: dirNodeId,
            label: dirId,
            type: "director",
            size: 22,
          });
          nodeCount++;
        }
        addEdge(edges, {
          id: `dir-${vendorNodeId}-${dirId}`,
          source: vendorNodeId,
          target: dirNodeId,
          type: vendor.is_suspicious ? "shares_director" : "director_of",
        }, edgeIds);
      });

      if (vendor?.registered_address) {
        const addrNodeId = `address-${hashString(vendor.registered_address)}`;
        if (!nodeIds.has(addrNodeId)) {
          addNode(nodes, nodeIds, {
            id: addrNodeId,
            label: truncateAddress(vendor.registered_address),
            type: "address",
            size: 20,
          });
          nodeCount++;
        }
        addEdge(edges, {
          id: `addr-${vendorNodeId}-${hashString(vendor.registered_address)}`,
          source: vendorNodeId,
          target: addrNodeId,
          type: "shares_address",
        }, edgeIds);
      }
    });
  });

  return { nodes, edges };
}

// ============================================================
// HELPERS
// ============================================================

function addNode(nodes: CyNode[], nodeIds: Set<string>, data: CyNode["data"]) {
  if (nodeIds.has(data.id)) return;
  nodeIds.add(data.id);

  const color = NODE_COLORS[data.type as keyof typeof NODE_COLORS];
  const nodeColor =
    data.type === "vendor" && data.riskBand
      ? (color as Record<string, string>)[data.riskBand] || (color as string)
      : typeof color === "string"
      ? color
      : "#6366f1";

  nodes.push({
    data: { ...data, color: nodeColor },
    classes: data.type,
  });
}

function addEdge(edges: CyEdge[], data: CyEdge["data"], edgeIds: Set<string>) {
  if (edgeIds.has(data.id)) return;
  edgeIds.add(data.id);
  edges.push({
    data: { ...data, color: EDGE_COLORS[data.type as keyof typeof EDGE_COLORS] || "#94a3b8" },
    classes: data.type,
  });
}

function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}

function truncateAddress(addr: string): string {
  const parts = addr.split(",");
  return parts.slice(0, 2).join(",").slice(0, 30);
}

// ============================================================
// CYTOSCAPE STYLESHEET
// ============================================================

export const cytoscapeStylesheet: cytoscape.StylesheetJson = [
  {
    selector: "node",
    style: {
      "font-family": "Inter, system-ui, sans-serif",
      "color": "#f8fafc",
      "text-outline-width": 3,
      "text-outline-color": "#0b1623",
      "background-color": "data(color)",
      "border-width": 2.5,
      "border-color": "#0b1623",
      "width": "data(size)",
      "height": "data(size)",
      "overlay-padding": "6px",
      "z-index": 10,
    },
  },
  {
    selector: "node.vendor, node.tender",
    style: {
      "label": "data(label)",
      "font-weight": 600,
      "font-size": "11px",
      "text-valign": "bottom",
      "text-margin-y": 6,
      "text-wrap": "ellipsis",
      "text-max-width": "130px",
    },
  },
  {
    selector: "node.vendor",
    style: {
      "shape": "ellipse",
    },
  },
  {
    selector: "node.director",
    style: {
      "shape": "diamond",
      "label": "data(label)",
      "font-size": "10px",
      "text-valign": "bottom",
      "text-margin-y": 4,
    },
  },
  {
    selector: "node.address",
    style: {
      "shape": "round-rectangle",
      "label": "data(label)",
      "font-size": "9px",
      "text-valign": "bottom",
      "text-margin-y": 4,
      "text-wrap": "ellipsis",
      "text-max-width": "110px",
    },
  },
  {
    selector: "node.tender",
    style: {
      "shape": "hexagon",
      "background-color": "#38bdf8",
    },
  },
  {
    selector: "node:selected",
    style: {
      "label": "data(label)",
      "font-size": "12px",
      "font-weight": 700,
      "text-valign": "bottom",
      "text-margin-y": 6,
      "border-width": 4,
      "border-color": "#facc15",
      "z-index": 9999,
    },
  },
  {
    selector: "edge",
    style: {
      "width": 2,
      "line-color": "data(color)",
      "target-arrow-color": "data(color)",
      "target-arrow-shape": "triangle",
      "curve-style": "bezier",
      "opacity": 0.78,
      "label": "",
    },
  },
  {
    selector: "edge.awarded",
    style: {
      "width": 3.5,
      "line-color": "#22c55e",
      "target-arrow-color": "#22c55e",
      "opacity": 1,
    },
  },
  {
    selector: "edge.shares_director",
    style: {
      "width": 3,
      "line-color": "#ef4444",
      "target-arrow-color": "#ef4444",
      "line-style": "dashed",
      "opacity": 0.95,
    },
  },
  {
    selector: "edge.shares_address",
    style: {
      "width": 2.5,
      "line-color": "#f97316",
      "target-arrow-color": "#f97316",
      "line-style": "dotted",
      "opacity": 0.9,
    },
  },
  {
    selector: "edge.co_bids",
    style: {
      "width": 2,
      "line-color": "#8b5cf6",
      "target-arrow-color": "#8b5cf6",
      "line-style": "solid",
      "opacity": 0.7,
    },
  },
  {
    selector: "edge:selected",
    style: {
      "width": 4.5,
      "line-color": "#facc15",
      "target-arrow-color": "#facc15",
      "z-index": 9999,
    },
  },
];

// ============================================================
// LAYOUT OPTIONS
// ============================================================

export const layoutOptions = {
  name: "cose-bilkent" as const,
  animate: false,
  nodeRepulsion: 18000,
  idealEdgeLength: 145,
  edgeElasticity: 0.45,
  nestingFactor: 0.1,
  gravity: 0.25,
  numIter: 2500,
  tile: true,
  fit: true,
  padding: 28,
  randomize: true,
  nodeDimensionsIncludeLabels: true,
};
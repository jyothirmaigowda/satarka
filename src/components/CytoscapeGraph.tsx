"use client";

import { useEffect, useRef, useState } from "react";
import cytoscape from "cytoscape";
import cose from "cytoscape-cose-bilkent";
import { cytoscapeStylesheet, layoutOptions, type CyElements, type CyNode } from "@/lib/graph";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Search,
  Users,
  Diamond,
  Box,
  Hexagon,
  Download,
  Filter,
  X,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

cytoscape.use(cose);

const graphLayouts = ["cose-bilkent", "concentric", "circle", "grid"] as const;
type GraphLayout = (typeof graphLayouts)[number];
type RiskBand = NonNullable<CyNode["data"]["riskBand"]>;

const riskBandStyles: Record<RiskBand, string> = {
  Low: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  Medium: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  High: "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-300",
  Critical: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300",
};

function isGraphLayout(value: string): value is GraphLayout {
  return graphLayouts.some((layout) => layout === value);
}

interface CytoscapeGraphProps {
  elements: CyElements;
  className?: string;
  searchQuery?: string;
  onNodeClick?: (node: cytoscape.NodeSingular) => void;
  onEdgeClick?: (edge: cytoscape.EdgeSingular) => void;
  height?: number;
  simpleToolbar?: boolean;
}

export function CytoscapeGraph({
  elements,
  className,
  searchQuery = "",
  onNodeClick,
  onEdgeClick,
  height = 600,
  simpleToolbar = false,
}: CytoscapeGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);
  const layoutRef = useRef<{ stop: () => void } | null>(null);
  const callbacksRef = useRef({ onNodeClick, onEdgeClick });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [filter, setFilter] = useState<{
    showVendors: boolean;
    showDirectors: boolean;
    showAddresses: boolean;
    showTenders: boolean;
    showEdges: Record<string, boolean>;
  }>({
    showVendors: true,
    showDirectors: true,
    showAddresses: true,
    showTenders: true,
    showEdges: {
      bids: true,
      awarded: true,
      shares_director: true,
      shares_address: true,
      co_bids: true,
      director_of: true,
    },
  });
  const [layoutName, setLayoutName] = useState<GraphLayout>("cose-bilkent");

  useEffect(() => {
    callbacksRef.current = { onNodeClick, onEdgeClick };
  }, [onNodeClick, onEdgeClick]);

  useEffect(() => {
    if (!containerRef.current || cyRef.current) return;

    const cy = cytoscape({
      container: containerRef.current,
      elements: [],
      style: cytoscapeStylesheet,
      layout: { name: "preset" },
      minZoom: 0.2,
      maxZoom: 3.5,
      wheelSensitivity: 0.2,
      boxSelectionEnabled: true,
    });

    cyRef.current = cy;

    cy.on("tap", "node", (event) => {
      const node = event.target;
      setSelectedNodeId(node.id());
      callbacksRef.current.onNodeClick?.(node);
    });

    cy.on("tap", "edge", (event) => {
      callbacksRef.current.onEdgeClick?.(event.target);
    });

    cy.on("tap", (event) => {
      if (event.target === cy) setSelectedNodeId(null);
    });

    const resizeObs = new ResizeObserver(() => {
      cy.resize();
      if (cy.elements().length > 0) {
        cy.fit(cy.elements(), 30);
      }
    });
    resizeObs.observe(containerRef.current);

    return () => {
      resizeObs.disconnect();
      layoutRef.current?.stop();
      layoutRef.current = null;
      cy.destroy();
      cyRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!cyRef.current) return;
    const cy = cyRef.current;
    layoutRef.current?.stop();
    cy.elements().remove();
    cy.add([...elements.nodes, ...elements.edges]);

    const config =
      layoutName === "cose-bilkent"
        ? { ...layoutOptions, name: "cose-bilkent", animate: false }
        : layoutName === "concentric"
        ? {
            name: "concentric",
            fit: true,
            padding: 32,
            minNodeSpacing: 45,
            concentric: (node: cytoscape.NodeSingular) =>
              node.data("type") === "director" ? 4 : node.data("type") === "vendor" ? 3 : 1,
            levelWidth: () => 1,
          }
        : { name: layoutName, fit: true, padding: 32, avoidOverlap: true };

    const layout = cy.layout(config as cytoscape.LayoutOptions);
    layoutRef.current = layout;
    layout.run();
    cy.resize();
    if (cy.elements().length > 0) {
      cy.fit(cy.elements(), 30);
    }
  }, [elements, layoutName]);

  useEffect(() => {
    if (!cyRef.current) return;
    const cy = cyRef.current;

    cy.nodes().forEach((node) => {
      const type = node.data("type");
      const typeVisible =
        type === "vendor" ? filter.showVendors :
        type === "director" ? filter.showDirectors :
        type === "address" ? filter.showAddresses :
        type === "tender" ? filter.showTenders : true;

      node.style("display", typeVisible ? "element" : "none");
    });

    cy.edges().forEach((edge) => {
      const type = edge.data("type");
      const typeVisible = filter.showEdges[type] !== false;
      edge.style("display", typeVisible ? "element" : "none");
    });
  }, [filter]);

  useEffect(() => {
    if (!cyRef.current || !searchQuery.trim()) return;

    const cy = cyRef.current;
    const query = searchQuery.trim().toLocaleLowerCase();
    const matches = cy.nodes().filter((node) =>
      `${node.data("label") ?? ""} ${node.id()}`.toLocaleLowerCase().includes(query)
    );
    cy.fit(matches.length > 0 ? matches.closedNeighborhood() : cy.elements(), 60);
  }, [searchQuery]);

  const zoomIn = () => cyRef.current?.zoom(cyRef.current.zoom() * 1.2);
  const zoomOut = () => cyRef.current?.zoom(cyRef.current.zoom() / 1.2);
  const resetView = () => {
    cyRef.current?.fit(cyRef.current.elements(), 50);
    cyRef.current?.center();
  };
  const fitSelected = () => {
    if (!selectedNodeId || !cyRef.current) return;
    const selectedNode = cyRef.current.getElementById(selectedNodeId);
    if (selectedNode.length > 0) cyRef.current.fit(selectedNode.closedNeighborhood(), 50);
  };
  const exportPNG = () => {
    if (!cyRef.current) return;
    const anchor = document.createElement("a");
    anchor.href = cyRef.current.png({ full: true, scale: 2 });
    anchor.download = "satarka-graph.png";
    anchor.click();
  };

  const nodeCounts = {
    vendor: elements.nodes.filter((node) => node.data.type === "vendor").length,
    director: elements.nodes.filter((node) => node.data.type === "director").length,
    address: elements.nodes.filter((node) => node.data.type === "address").length,
    tender: elements.nodes.filter((node) => node.data.type === "tender").length,
  };
  const edgeCounts = {
    bids: elements.edges.filter((edge) => edge.data.type === "bids").length,
    awarded: elements.edges.filter((edge) => edge.data.type === "awarded").length,
    shares_director: elements.edges.filter((edge) => edge.data.type === "shares_director").length,
    shares_address: elements.edges.filter((edge) => edge.data.type === "shares_address").length,
    co_bids: elements.edges.filter((edge) => edge.data.type === "co_bids").length,
    director_of: elements.edges.filter((edge) => edge.data.type === "director_of").length,
  };
  const selectedNode = selectedNodeId
    ? elements.nodes.find((node) => node.data.id === selectedNodeId)?.data ?? null
    : null;
  const hasSelectedNode = selectedNode !== null;

  return (
    <div className={cn("relative flex h-full flex-col", className)}>
      <div className="space-y-3 border-b border-border/50 bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={zoomIn} aria-label="Zoom in">
              <ZoomIn className="size-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={zoomOut} aria-label="Zoom out">
              <ZoomOut className="size-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={resetView} aria-label="Fit all graph items">
              <RotateCcw className="size-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={fitSelected} aria-label="Focus selected item" disabled={!hasSelectedNode}>
              <Search className="size-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={exportPNG} aria-label="Export graph as PNG">
              <Download className="size-4" />
            </Button>
          </div>

          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Layout
            <select
              value={layoutName}
              onChange={(event) => {
                if (isGraphLayout(event.target.value)) setLayoutName(event.target.value);
              }}
              className="rounded border border-border/50 bg-background px-2 py-1 text-sm text-foreground"
            >
              <option value="cose-bilkent">Force (Ring-Spread)</option>
              <option value="concentric">Concentric Rings</option>
              <option value="circle">Circle</option>
              <option value="grid">Grid</option>
            </select>
          </label>

          <span className="ml-auto text-xs text-muted-foreground">Click any node for details</span>
          {!simpleToolbar && (
            <details className="relative">
              <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm hover:bg-muted">
                <Filter className="size-4" /> Display filters
              </summary>
            <div className="absolute right-0 z-30 mt-2 w-[min(92vw,560px)] rounded-xl border bg-card p-4 shadow-xl">
              <div className="grid gap-4 sm:grid-cols-2">
                <section>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Show nodes</h3>
                  <div className="grid gap-2 text-sm">
                    <Label className="flex items-center gap-2">
                      <Checkbox checked={filter.showVendors} onCheckedChange={(value) => setFilter((current) => ({ ...current, showVendors: Boolean(value) }))} />
                      <Users className="size-3" style={{ color: "#6366f1" }} /> Vendors ({nodeCounts.vendor})
                    </Label>
                    <Label className="flex items-center gap-2">
                      <Checkbox checked={filter.showDirectors} onCheckedChange={(value) => setFilter((current) => ({ ...current, showDirectors: Boolean(value) }))} />
                      <Diamond className="size-3" style={{ color: "#8b5cf6" }} /> Directors ({nodeCounts.director})
                    </Label>
                    <Label className="flex items-center gap-2">
                      <Checkbox checked={filter.showAddresses} onCheckedChange={(value) => setFilter((current) => ({ ...current, showAddresses: Boolean(value) }))} />
                      <Box className="size-3" style={{ color: "#06b6d4" }} /> Addresses ({nodeCounts.address})
                    </Label>
                    <Label className="flex items-center gap-2">
                      <Checkbox checked={filter.showTenders} onCheckedChange={(value) => setFilter((current) => ({ ...current, showTenders: Boolean(value) }))} />
                      <Hexagon className="size-3" style={{ color: "#64748b" }} /> Tenders ({nodeCounts.tender})
                    </Label>
                  </div>
                </section>
                <section>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Show connections</h3>
                  <div className="grid gap-2 text-sm">
                    <Label className="flex items-center gap-2"><Checkbox checked={filter.showEdges.awarded} onCheckedChange={(value) => setFilter((current) => ({ ...current, showEdges: { ...current.showEdges, awarded: Boolean(value) } }))} /> Awarded ({edgeCounts.awarded})</Label>
                    <Label className="flex items-center gap-2"><Checkbox checked={filter.showEdges.bids} onCheckedChange={(value) => setFilter((current) => ({ ...current, showEdges: { ...current.showEdges, bids: Boolean(value) } }))} /> Bids ({edgeCounts.bids})</Label>
                    <Label className="flex items-center gap-2"><Checkbox checked={filter.showEdges.shares_director} onCheckedChange={(value) => setFilter((current) => ({ ...current, showEdges: { ...current.showEdges, shares_director: Boolean(value) } }))} /> Shared director ({edgeCounts.shares_director})</Label>
                    <Label className="flex items-center gap-2"><Checkbox checked={filter.showEdges.shares_address} onCheckedChange={(value) => setFilter((current) => ({ ...current, showEdges: { ...current.showEdges, shares_address: Boolean(value) } }))} /> Shared address ({edgeCounts.shares_address})</Label>
                    <Label className="flex items-center gap-2"><Checkbox checked={filter.showEdges.director_of} onCheckedChange={(value) => setFilter((current) => ({ ...current, showEdges: { ...current.showEdges, director_of: Boolean(value) } }))} /> Director links ({edgeCounts.director_of})</Label>
                    <Label className="flex items-center gap-2"><Checkbox checked={filter.showEdges.co_bids} onCheckedChange={(value) => setFilter((current) => ({ ...current, showEdges: { ...current.showEdges, co_bids: Boolean(value) } }))} /> Co-bids ({edgeCounts.co_bids})</Label>
                  </div>
                </section>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="mt-3"
                onClick={() => setFilter({
                  showVendors: true,
                  showDirectors: true,
                  showAddresses: true,
                  showTenders: true,
                  showEdges: { bids: true, awarded: true, shares_director: true, shares_address: true, co_bids: true, director_of: true },
                })}
              >
                <X className="mr-1 size-4" /> Reset display filters
              </Button>
            </div>
          </details>
          )}
        </div>
      </div>

      <div className="relative flex-1 bg-[#0b1623]" style={{ minHeight: height }}>
        <div
          ref={containerRef}
          className="h-full w-full [background-image:radial-gradient(rgba(148,163,184,0.14)_1px,transparent_1px)] [background-size:24px_24px]"
          style={{ height }}
        />

        {/* Bottom-left visual legend */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-white/10 bg-slate-950/85 px-3.5 py-2 text-[11px] text-slate-200 backdrop-blur">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-red-500" /> Linked Company
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rotate-45 bg-violet-500" /> Shared Director
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-[2px] bg-cyan-500" /> Shared Office
          </span>
          {nodeCounts.tender > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-[2px] bg-sky-400" /> Tender
            </span>
          )}
        </div>
      </div>

      {hasSelectedNode && selectedNode && (
        <div className="absolute bottom-4 right-4 z-10 max-h-64 w-80">
          <Card className="shadow-xl">
            <CardHeader className="p-3 pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="truncate text-sm">{selectedNode.label}</CardTitle>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-6"
                  onClick={() => {
                    setSelectedNodeId(null);
                    cyRef.current?.nodes().unselect();
                  }}
                  aria-label="Close selected item details"
                >
                  <X className="size-3" />
                </Button>
              </div>
              <CardDescription className="text-xs capitalize">{selectedNode.type}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 p-3 pt-0 text-xs">
              {selectedNode.type === "vendor" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Risk band</span>
                    <Badge variant="outline" className={selectedNode.riskBand ? riskBandStyles[selectedNode.riskBand] : ""}>
                      {selectedNode.riskBand || "N/A"}
                    </Badge>
                  </div>
                  {selectedNode.isSuspicious && <Badge variant="destructive">Suspicious</Badge>}
                  {selectedNode.ring && <Badge variant="secondary">Ring: {selectedNode.ring}</Badge>}
                </>
              )}
              {selectedNode.type === "tender" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Department</span>
                    <span>{selectedNode.department}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Category</span>
                    <span>{selectedNode.category}</span>
                  </div>
                </>
              )}
              {selectedNode.type === "director" && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">DIN</span>
                  <span className="font-mono">{selectedNode.id.replace("director-", "")}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { HeatmapCell } from "@/lib/data";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface HeatmapProps {
  data: HeatmapCell[];
  title: string;
  xLabel: string;
  yLabel: string;
  onCellClick?: (cell: HeatmapCell) => void;
  colorScheme?: "risk" | "count" | "critical";
}

export function Heatmap({
  data,
  title,
  xLabel,
  yLabel,
  onCellClick,
  colorScheme: initialColorScheme = "risk",
}: HeatmapProps) {
  const [colorScheme, setColorScheme] = useState<"risk" | "count" | "critical" | null>(initialColorScheme);

  if (!data.length) return null;

  // Get unique sorted axes
  const xValues = [...new Set(data.map((d) => d.x))].sort();
  const yValues = [...new Set(data.map((d) => d.y))].sort();

  // Find max value for normalization
  const maxValue = Math.max(...data.map((d) => d.value), 1);
  const maxCritical = Math.max(...data.map((d) => d.criticalCount), 1);

  const getColor = (cell: HeatmapCell) => {
    const normalized = cell.value / maxValue;
    const criticalNorm = cell.criticalCount / maxCritical;

    if (colorScheme === "critical") {
      const intensity = Math.min(criticalNorm * 2, 1);
      return `rgb(${Math.round(239 * intensity)}, ${Math.round(68 * intensity)}, ${Math.round(68 * intensity)})`;
    }

    if (colorScheme === "count") {
      const intensity = Math.min(normalized, 1);
      return `rgb(${Math.round(99 * intensity)}, ${Math.round(102 * intensity)}, ${Math.round(241 * intensity)})`;
    }

    // Risk color: green -> yellow -> orange -> red
    if (normalized < 0.25) return `rgb(34, 197, 94, ${0.3 + normalized})`; // green
    if (normalized < 0.5) return `rgb(234, 179, 8, ${0.4 + normalized * 0.5})`; // yellow
    if (normalized < 0.75) return `rgb(249, 115, 22, ${0.5 + normalized * 0.3})`; // orange
    return `rgb(239, 68, 68, ${0.6 + normalized * 0.4})`; // red
  };

  const getTextColor = (cell: HeatmapCell) => {
    const normalized = cell.value / maxValue;
    return normalized > 0.5 ? "#f8fafc" : "#0f172a";
  };

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg">{title}</CardTitle>
        <div className="w-[160px]">
          <Select
            value={colorScheme ?? "risk"}
            onValueChange={(v) => setColorScheme(v)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Color by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="risk">Risk Score</SelectItem>
              <SelectItem value="count">Tender Count</SelectItem>
              <SelectItem value="critical">Critical Count</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent className="p-0 overflow-x-auto">
        <div className="grid grid-cols-[auto_1fr] min-w-max">
          {/* Y-axis labels */}
          <div className="flex flex-col">
            <div className="h-10 w-10" />
            {yValues.map((y) => (
              <div
                key={y}
                className="h-24 w-24 flex items-center justify-center text-xs font-medium text-muted-foreground border-b border-border/50"
                style={{ writingMode: "vertical-rl", textOrientation: "mixed" }}
              >
                {y}
              </div>
            ))}
          </div>

          {/* Heatmap grid */}
          <div className="grid" style={{ gridTemplateColumns: `repeat(${xValues.length}, 120px)` }}>
            {/* X-axis labels */}
            <div className="h-10" />
            {xValues.map((x) => (
              <div
                key={x}
                className="h-10 w-24 flex items-end justify-center text-xs font-medium text-muted-foreground border-b border-border/50 px-1"
                style={{ writingMode: "vertical-rl", textOrientation: "mixed" }}
              >
                {x.length > 18 ? x.slice(0, 18) + "…" : x}
              </div>
            ))}

            {/* Data cells */}
            {yValues.map((y) => (
              <React.Fragment key={y}>
                <div className="h-24 w-10 flex items-center justify-center text-xs font-medium text-muted-foreground border-r border-border/50">
                  {y}
                </div>
                {xValues.map((x) => {
                  const cell = data.find((d) => d.x === x && d.y === y);
                  if (!cell) {
                    return (
                      <div
                        key={`${x}-${y}`}
                        className="h-24 w-24 border border-border/50 bg-muted/30"
                      />
                    );
                  }
                  const bgColor = getColor(cell);
                  const textColor = getTextColor(cell);
                  return (
                    <button
                      key={`${x}-${y}`}
                      onClick={() => onCellClick?.(cell)}
                      className="h-24 w-24 relative border border-border/50 transition-all hover:scale-[1.02] hover:z-10"
                      style={{ backgroundColor: bgColor }}
                      title={`${x} | ${y} | Avg Risk: ${cell.value} | Count: ${cell.count} | Critical: ${cell.criticalCount}`}
                    >
                      <div
                        className="absolute inset-0 flex items-center justify-center text-xs font-bold"
                        style={{ color: textColor }}
                      >
                        {cell.value}
                        {cell.criticalCount > 0 && (
                          <span className="ml-1 text-red-400 dark:text-red-300">▲{cell.criticalCount}</span>
                        )}
                      </div>
                      <div className="absolute bottom-1 right-1 text-[9px] text-muted-foreground/70">
                        n={cell.count}
                      </div>
                    </button>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 p-4 border-t border-border/50 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <span>Low</span>
            <div className="w-24 h-4 rounded bg-gradient-to-r from-green-500 to-yellow-500" />
            <span>High</span>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-400" />
              Critical tenders
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
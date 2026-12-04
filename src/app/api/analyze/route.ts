import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { extractTextFromFile, analyzeProcurementPack } from "@/lib/document-analyzer";
import { SAMPLE_DOCUMENT_CASES } from "@/lib/sample-cases";

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") || "";
    const inputFiles: Array<{ fileName: string; fileSize: number; fileType: string; text: string }> = [];
    let category = "general";
    let tenderId = "";
    let bidderId = "";

    if (contentType.includes("application/json")) {
      const body = await request.json();
      category = body.category || "general";
      tenderId = body.tenderId || body.sampleCaseId || "";
      bidderId = body.bidderId || "";

      if (body.sampleCaseId) {
        const sampleCase = SAMPLE_DOCUMENT_CASES.find((c) => c.tenderId === body.sampleCaseId);
        if (!sampleCase) {
          return NextResponse.json({ error: `Unknown sample case: ${body.sampleCaseId}` }, { status: 404 });
        }
        for (const doc of sampleCase.documents) {
          const cleanRel = doc.href.replace(/^\/+/, "");
          const fullPath = path.join(process.cwd(), "public", cleanRel);
          const content = await readFile(fullPath, "utf-8");
          inputFiles.push({
            fileName: path.basename(cleanRel),
            fileSize: Buffer.byteLength(content, "utf-8"),
            fileType: cleanRel.endsWith(".json") ? "application/json" : "text/csv",
            text: content,
          });
        }
      } else if (Array.isArray(body.documents)) {
        for (const doc of body.documents) {
          if (doc && typeof doc.text === "string") {
            inputFiles.push({
              fileName: String(doc.fileName || "document.txt"),
              fileSize: Buffer.byteLength(doc.text, "utf-8"),
              fileType: String(doc.fileType || "text/plain"),
              text: doc.text,
            });
          }
        }
      }
    } else {
      const formData = await request.formData();
      const files = formData.getAll("files") as File[];
      category = (formData.get("category") as string) || "general";
      tenderId = (formData.get("tenderId") as string) || "";
      bidderId = (formData.get("bidderId") as string) || "";

      if (!files.length) {
        return NextResponse.json({ error: "No files uploaded" }, { status: 400 });
      }

      for (const file of files) {
        const text = await extractTextFromFile(file);
        inputFiles.push({
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type || "application/octet-stream",
          text,
        });
      }
    }

    if (inputFiles.length === 0) {
      return NextResponse.json({ error: "No analyzable documents provided" }, { status: 400 });
    }

    const pack = analyzeProcurementPack(inputFiles, category);

    return NextResponse.json({
      success: true,
      category,
      tenderId,
      bidderId,
      files: pack.files,
      auditChecks: pack.auditChecks,
      boqComparisons: pack.boqComparisons,
      benfordAnalysis: pack.benfordAnalysis,
      crossDocumentSignals: pack.crossDocumentSignals,
      benignMitigationApplied: pack.benignMitigationApplied,
      benignReasons: pack.benignReasons,
      summary: {
        overallRiskScore: pack.overallRiskScore,
        riskBand: pack.riskBand,
        totalFiles: pack.files.length,
        criticalIssues: pack.files.reduce((s, f) => s + f.issues.filter((i) => i.severity === "critical").length, 0),
        highIssues: pack.files.reduce((s, f) => s + f.issues.filter((i) => i.severity === "high").length, 0),
        failedChecks: pack.auditChecks.filter((c) => c.status === "FAIL").length,
        warnChecks: pack.auditChecks.filter((c) => c.status === "WARN").length,
        passedChecks: pack.auditChecks.filter((c) => c.status === "PASS").length,
        totalRupeeExposure: pack.totalRupeeExposure,
        totalBilledAmount: pack.totalBilledAmount,
        totalBoqAmount: pack.totalBoqAmount,
        recommendation: pack.recommendation,
        verdictTitle: pack.verdictTitle,
        verdictSummary: pack.verdictSummary,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Analysis error:", error);
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 });
  }
}

"use client";

import { useState, useCallback, useRef } from "react";
import { Upload, FileText, CheckCircle, AlertCircle, X, Loader2, Eye, Download, Trash2, Brain } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface UploadedFile {
  id: string;
  file: File;
  preview: string;
  status: "pending" | "uploading" | "analyzing" | "complete" | "error";
  progress: number;
  analysis?: any;
  error?: string;
}

interface DocumentUploadZoneProps {
  category: string;
  categoryTitle: string;
  acceptedTypes?: string[];
  maxFiles?: number;
  maxSizeMB?: number;
  onFilesChange?: (files: UploadedFile[]) => void;
  onAnalysisComplete?: (results: any[]) => void;
  required?: boolean;
}

export function DocumentUploadZone({
  category,
  categoryTitle,
  acceptedTypes = [".pdf", ".docx", ".xlsx", ".csv", ".json", ".txt"],
  maxFiles = 10,
  maxSizeMB = 50,
  onFilesChange,
  onAnalysisComplete,
  required = false,
}: DocumentUploadZoneProps) {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const acceptString = acceptedTypes.join(",");

  const validateFile = (file: File): string | null => {
    const ext = "." + file.name.split(".").pop()?.toLowerCase();
    if (!acceptedTypes.includes(ext)) {
      return `File type ${ext} not allowed. Accepted: ${acceptedTypes.join(", ")}`;
    }
    if (file.size > maxSizeMB * 1024 * 1024) {
      return `File size exceeds ${maxSizeMB}MB limit`;
    }
    return null;
  };

  const addFiles = useCallback((newFiles: FileList | File[]) => {
    const fileArray = Array.from(newFiles);
    const validFiles: UploadedFile[] = [];

    fileArray.forEach((file) => {
      const error = validateFile(file);
      if (error) {
        alert(`${file.name}: ${error}`);
        return;
      }

      if (files.some(f => f.file.name === file.name && f.file.size === file.size)) {
        alert(`${file.name} already added`);
        return;
      }

      if (files.length + validFiles.length >= maxFiles) {
        alert(`Maximum ${maxFiles} files allowed`);
        return;
      }

      const preview = URL.createObjectURL(file);
      validFiles.push({
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        file,
        preview,
        status: "pending",
        progress: 0,
      });
    });

    if (validFiles.length > 0) {
      const updated = [...files, ...validFiles];
      setFiles(updated);
      onFilesChange?.(updated);
    }
  }, [files, maxFiles, onFilesChange]);

  const removeFile = useCallback((id: string) => {
    const file = files.find(f => f.id === id);
    if (file) URL.revokeObjectURL(file.preview);
    const updated = files.filter(f => f.id !== id);
    setFiles(updated);
    onFilesChange?.(updated);
  }, [files, onFilesChange]);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  }, [addFiles]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFiles(e.target.files);
      e.target.value = "";
    }
  };

  const analyzeFiles = async () => {
    const pendingFiles = files.filter(f => f.status === "pending" || f.status === "error");
    if (pendingFiles.length === 0) return;

    setIsAnalyzing(true);

    for (const file of pendingFiles) {
      setFiles(prev => prev.map(f => f.id === file.id ? { ...f, status: "uploading", progress: 0 } : f));

      // Simulate upload progress
      for (let p = 0; p <= 100; p += 20) {
        await new Promise(r => setTimeout(r, 100));
        setFiles(prev => prev.map(f => f.id === file.id ? { ...f, progress: p } : f));
      }

      setFiles(prev => prev.map(f => f.id === file.id ? { ...f, status: "analyzing", progress: 100 } : f));

      try {
        const formData = new FormData();
        formData.append("files", file.file);
        formData.append("category", category);

        const response = await fetch("/api/analyze", {
          method: "POST",
          body: formData,
        });

        const result = await response.json();

        if (response.ok) {
          setFiles(prev => prev.map(f => f.id === file.id ? {
            ...f,
            status: "complete",
            analysis: result.files?.[0] || result
          } : f));
        } else {
          throw new Error(result.error || "Analysis failed");
        }
      } catch (error) {
        setFiles(prev => prev.map(f => f.id === file.id ? {
          ...f,
          status: "error",
          error: error instanceof Error ? error.message : "Unknown error"
        } : f));
      }
    }

    setIsAnalyzing(false);

    const results = files
      .filter(f => f.status === "complete")
      .map(f => f.analysis);
    onAnalysisComplete?.(results);
  };

  const getStatusIcon = (status: UploadedFile["status"]) => {
    switch (status) {
      case "pending": return <FileText className="w-4 h-4 text-slate-400" />;
      case "uploading": return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
      case "analyzing": return <Brain className="w-4 h-4 text-purple-500 animate-pulse" />;
      case "complete": return <CheckCircle className="w-4 h-4 text-green-500" />;
      case "error": return <AlertCircle className="w-4 h-4 text-red-500" />;
    }
  };

  const getStatusColor = (status: UploadedFile["status"]) => {
    switch (status) {
      case "pending": return "bg-slate-100 text-slate-600";
      case "uploading": return "bg-blue-100 text-blue-600";
      case "analyzing": return "bg-purple-100 text-purple-600";
      case "complete": return "bg-green-100 text-green-600";
      case "error": return "bg-red-100 text-red-600";
    }
  };

  const completedCount = files.filter(f => f.status === "complete").length;
  const errorCount = files.filter(f => f.status === "error").length;
  const totalCount = files.length;

  return (
    <Card className={cn("transition-all", dragActive && "ring-2 ring-primary ring-offset-2")}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <FileText className="w-5 h-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">{categoryTitle}</CardTitle>
              <CardDescription className="text-xs">
                {totalCount}/{maxFiles} files • {acceptedTypes.join(", ")} • Max {maxSizeMB}MB each
                {required && " • Required"}
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className={cn("text-xs", getStatusColor("complete"))}>
              <CheckCircle className="w-3 h-3 mr-1" /> {completedCount}
            </Badge>
            {errorCount > 0 && (
              <Badge variant="outline" className={cn("text-xs", getStatusColor("error"))}>
                <AlertCircle className="w-3 h-3 mr-1" /> {errorCount}
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {/* Drop Zone */}
        <div
          className={cn(
            "relative border-2 border-dashed rounded-xl p-6 text-center transition-colors",
            dragActive
              ? "border-primary bg-primary/5"
              : "border-slate-200 dark:border-slate-700 hover:border-primary/50"
          )}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={acceptString}
            onChange={handleFileSelect}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            disabled={files.length >= maxFiles}
          />

          {files.length === 0 ? (
            <div className="space-y-3">
              <Upload className="w-12 h-12 mx-auto text-slate-400" />
              <div>
                <p className="font-medium text-slate-700 dark:text-slate-300">Drag & drop documents here</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">or click to browse</p>
              </div>
              <p className="text-xs text-slate-400">
                Accepted: {acceptedTypes.join(", ")} • Max {maxSizeMB}MB per file
              </p>
            </div>
          ) : (
            <div className="text-sm text-slate-500 dark:text-slate-400">
              Drop more files or click to add • {files.length}/{maxFiles}
            </div>
          )}
        </div>

        {/* File List */}
        {files.length > 0 && (
          <div className="mt-4 space-y-2 max-h-64 overflow-y-auto">
            {files.map((file) => (
              <div key={file.id} className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-center w-10 h-10 rounded-lg" style={{ backgroundColor: getStatusColor(file.status).replace("bg-", "").replace("text-", "") + "20" }}>
                  {getStatusIcon(file.status)}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{file.file.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {(file.file.size / 1024).toFixed(1)} KB • {file.file.type || "Unknown type"}
                  </p>

                  {file.status === "uploading" || file.status === "analyzing" ? (
                    <Progress value={file.progress} className="mt-2 h-1.5" />
                  ) : file.status === "error" ? (
                    <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {file.error}
                    </p>
                  ) : file.status === "complete" && file.analysis ? (
                    <div className="mt-2 flex items-center gap-2">
                      <Badge variant="outline" className={cn("text-xs",
                        file.analysis.riskScore >= 70 ? "border-red-500 text-red-500" :
                        file.analysis.riskScore >= 50 ? "border-orange-500 text-orange-500" :
                        file.analysis.riskScore >= 30 ? "border-yellow-500 text-yellow-500" :
                        "border-green-500 text-green-500"
                      )}>
                        Risk: {file.analysis.riskScore}/100 ({file.analysis.riskBand})
                      </Badge>
                      {file.analysis.issues && file.analysis.issues.length > 0 && (
                        <Badge variant="secondary" className="text-xs">
                          {file.analysis.issues.length} issue(s)
                        </Badge>
                      )}
                    </div>
                  ) : null}
                </div>

                <div className="flex items-center gap-1">
                  {file.status === "complete" && file.analysis && (
                    <Button variant="ghost" size="icon" className="h-8 w-8" title="View Analysis">
                      <Eye className="w-4 h-4" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => removeFile(file.id)}
                    title="Remove"
                    disabled={file.status === "uploading" || file.status === "analyzing"}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Actions */}
        {(files.length > 0 || isAnalyzing) && (
          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              onClick={analyzeFiles}
              disabled={isAnalyzing || files.every(f => f.status === "complete")}
              className="flex-1 sm:flex-none"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Brain className="w-4 h-4 mr-2" />
                  Run AI Analysis ({files.filter(f => f.status !== "complete").length})
                </>
              )}
            </Button>

            {completedCount > 0 && (
              <Button variant="outline" onClick={() => {
                // Download analysis report
                const report = files.filter(f => f.analysis).map(f => f.analysis);
                const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `${category}-analysis-${Date.now()}.json`;
                a.click();
              }}>
                <Download className="w-4 h-4 mr-2" />
                Export Results
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function MultiCategoryUploadZone({
  categories,
  onAllAnalysisComplete,
}: {
  categories: Array<{
    id: string;
    title: string;
    required?: boolean;
  }>;
  onAllAnalysisComplete?: (results: Record<string, any[]>) => void;
}) {
  const [allFiles, setAllFiles] = useState<Record<string, UploadedFile[]>>({});
  const [allResults, setAllResults] = useState<Record<string, any[]>>({});
  const [activeCategory, setActiveCategory] = useState(categories[0]?.id || "");

  const handleFilesChange = (categoryId: string, files: UploadedFile[]) => {
    setAllFiles(prev => ({ ...prev, [categoryId]: files }));
  };

  const handleAnalysisComplete = (categoryId: string, results: any[]) => {
    setAllResults(prev => ({ ...prev, [categoryId]: results }));
    if (onAllAnalysisComplete) {
      const newResults = { ...allResults, [categoryId]: results };
      // Check if all required categories have results
      const requiredDone = categories
        .filter(c => c.required)
        .every(c => newResults[c.id]?.length > 0);
      if (requiredDone) onAllAnalysisComplete(newResults);
    }
  };

  return (
    <div className="space-y-6">
      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <Button
            key={cat.id}
            variant={activeCategory === cat.id ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveCategory(cat.id)}
            className="flex items-center gap-2"
          >
            {cat.title}
            {cat.required && <span className="text-xs text-red-500">*</span>}
            {allFiles[cat.id]?.length > 0 && (
              <Badge variant="secondary" className="ml-1">
                {allFiles[cat.id].length}
              </Badge>
            )}
            {allResults[cat.id]?.length > 0 && (
              <CheckCircle className="w-4 h-4 text-green-500" />
            )}
          </Button>
        ))}
      </div>

      {/* Upload Zone for Active Category */}
      {categories.find(c => c.id === activeCategory) && (
        <DocumentUploadZone
          category={activeCategory}
          categoryTitle={categories.find(c => c.id === activeCategory)!.title}
          required={categories.find(c => c.id === activeCategory)!.required}
          onFilesChange={(files) => handleFilesChange(activeCategory, files)}
          onAnalysisComplete={(results) => handleAnalysisComplete(activeCategory, results)}
        />
      )}

      {/* Summary */}
      {Object.keys(allResults).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Analysis Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {categories.map((cat) => {
                const results = allResults[cat.id] || [];
                const avgRisk = results.length > 0
                  ? Math.round(results.reduce((sum, r) => sum + (r.riskScore || 0), 0) / results.length)
                  : 0;
                return (
                  <div key={cat.id} className="text-center p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <p className="text-xs text-slate-500">{cat.title}</p>
                    <p className="text-2xl font-bold text-primary">{results.length}</p>
                    <p className="text-xs">files analyzed</p>
                    {results.length > 0 && (
                      <Badge className="mt-1" variant={
                        avgRisk >= 70 ? "destructive" : avgRisk >= 50 ? "default" : "secondary"
                      }>
                        Avg Risk: {avgRisk}
                      </Badge>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
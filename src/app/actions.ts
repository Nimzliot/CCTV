
"use server";

import {
  analyzeMovementPatterns,
  type AnalyzeMovementPatternsOutput,
} from "@/ai/flows/analyze-movement-patterns";
import {
  correlateAccessLogs,
  type CorrelateAccessLogsOutput,
} from "@/ai/flows/correlate-access-logs";
import {
  analyzeTimeBasedBehavior,
  type AnalyzeTimeBasedBehaviorOutput,
} from "@/ai/flows/analyze-time-based-behavior";
import {
  trainAnomalyDetector,
  type TrainAnomalyDetectorOutput,
} from "@/ai/flows/train-anomaly-detector";
import {
  accessLogs,
  campusMovementData,
  normalTimePatterns,
} from "@/lib/mock-data";

export interface Anomaly {
  id: string;
  timestamp: string;
  location?: string;
  description: string;
  severity: "low" | "medium" | "high" | string;
}

const mapMovementAnomalies = (
  output: AnalyzeMovementPatternsOutput
): Anomaly[] => {
  return output.anomalies.map((a, i) => ({
    id: `mov-${i}-${Date.now()}`,
    timestamp: a.timestamp,
    location: a.location,
    description: a.description,
    severity: a.severity,
  }));
};

const mapAccessAnomalies = (output: CorrelateAccessLogsOutput): Anomaly[] => {
  return output.anomalies.map((a, i) => ({
    id: `acc-${i}-${Date.now()}`,
    timestamp: new Date().toISOString(),
    description: a,
    severity: "medium", // Default severity for access log anomalies
    location: "Various",
  }));
};

const mapTimeAnomalies = (
  output: AnalyzeTimeBasedBehaviorOutput
): Anomaly[] => {
  return output.anomalies.map((a, i) => ({
    id: `time-${i}-${Date.now()}`,
    timestamp: a.timestamp,
    description: a.activity,
    severity: a.severity,
    location: "Unknown", // Location is not provided by this flow
  }));
};

export async function runMovementAnalysis(threshold: number): Promise<{
  anomalies?: Anomaly[];
  error?: string;
}> {
  try {
    const result = await analyzeMovementPatterns({
      campusData: campusMovementData,
      normalActivityThreshold: threshold,
    });
    return { anomalies: mapMovementAnomalies(result) };
  } catch (e) {
    console.error(e);
    return { error: "Failed to analyze movement patterns." };
  }
}

export async function runAccessLogCorrelation(): Promise<{
  anomalies?: Anomaly[];
  error?: string;
}> {
  try {
    const result = await correlateAccessLogs({
      accessLogs: accessLogs,
      movementPatterns: campusMovementData,
    });
    return { anomalies: mapAccessAnomalies(result) };
  } catch (e) {
    console.error(e);
    return { error: "Failed to correlate access logs." };
  }
}

export async function runTimeBasedAnalysis(): Promise<{
  anomalies?: Anomaly[];
  error?: string;
}> {
  try {
    const result = await analyzeTimeBasedBehavior({
      activityData: campusMovementData + "\n" + accessLogs,
      normalPatterns: normalTimePatterns,
    });
    return { anomalies: mapTimeAnomalies(result) };
  } catch (e) {
    console.error(e);
    return { error: "Failed to analyze time-based behavior." };
  }
}

export async function runTraining(): Promise<
  TrainAnomalyDetectorOutput | { error: string }
> {
  try {
    const result = await trainAnomalyDetector({
      normalPatterns: normalTimePatterns,
      sampleData: campusMovementData + "\n" + accessLogs,
    });
    return result;
  } catch (e) {
    console.error(e);
    return { error: "Failed to run training simulation." };
  }
}

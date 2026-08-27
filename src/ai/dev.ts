import { config } from 'dotenv';
config();

import '@/ai/flows/correlate-access-logs.ts';
import '@/ai/flows/analyze-movement-patterns.ts';
import '@/ai/flows/analyze-time-based-behavior.ts';
import '@/ai/flows/train-anomaly-detector.ts';

'use server';

/**
 * @fileOverview A flow for analyzing movement patterns from simulated campus data using time-series anomaly detection.
 *
 * - analyzeMovementPatterns - A function that handles the movement pattern analysis process.
 * - AnalyzeMovementPatternsInput - The input type for the analyzeMovementPatterns function.
 * - AnalyzeMovementPatternsOutput - The return type for the analyzeMovementPatterns function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AnalyzeMovementPatternsInputSchema = z.object({
  campusData: z.string().describe('Simulated campus data, including movement patterns, access logs, and timestamps.'),
  normalActivityThreshold: z.number().describe('A number between 0 and 1 that the AI will use to determine normal and abnormal activity. A lower number will increase the number of alerts.'),
});
export type AnalyzeMovementPatternsInput = z.infer<typeof AnalyzeMovementPatternsInputSchema>;

const AnomalySchema = z.object({
  timestamp: z.string().describe('The timestamp of the anomaly.'),
  location: z.string().describe('The location where the anomaly occurred.'),
  description: z.string().describe('A description of the anomaly.'),
  severity: z.enum(['low', 'medium', 'high']).describe('The severity of the anomaly.'),
});

const AnalyzeMovementPatternsOutputSchema = z.object({
  anomalies: z.array(AnomalySchema).describe('An array of detected anomalies in the movement patterns.'),
  summary: z.string().describe('A summary of the analysis, including the number of anomalies detected and overall risk level.'),
});
export type AnalyzeMovementPatternsOutput = z.infer<typeof AnalyzeMovementPatternsOutputSchema>;

export async function analyzeMovementPatterns(input: AnalyzeMovementPatternsInput): Promise<AnalyzeMovementPatternsOutput> {
  return analyzeMovementPatternsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'analyzeMovementPatternsPrompt',
  input: {schema: AnalyzeMovementPatternsInputSchema},
  output: {schema: AnalyzeMovementPatternsOutputSchema},
  prompt: `You are a campus security analyst AI. Your goal is to analyze campus data and identify unusual activity.

You will receive simulated campus data, which includes movement patterns, access logs, and timestamps.

Analyze the data and identify any anomalies. Anomalies are deviations from normal campus behavior.

Consider the provided normalActivityThreshold to reduce the number of alerts. Higher numbers should result in fewer alerts.

Output the anomalies in a structured format, including the timestamp, location, description, and severity of each anomaly.

Also, provide a summary of the analysis, including the number of anomalies detected and the overall risk level.

Campus Data: {{{campusData}}}
Normal Activity Threshold: {{{normalActivityThreshold}}}

Consider these factors when determining severity:
- Time of day: Late-night or early-morning anomalies are generally more severe.
- Location: Anomalies in sensitive areas (e.g., labs, offices) are more severe.
- Frequency: Repeated anomalies are more severe.
- Access logs: Anomalies involving unauthorized access are highly severe.

Example of an Anomaly:
{
  timestamp: "2024-07-22T03:15:00Z",
  location: "Science Lab A",
  description: "Unauthorized access detected in Science Lab A during late night hours.",
  severity: "high"
}

Ensure all anomalies are returned in a single JSON array.


Here is the output schema you must follow:
{{json schema=AnalyzeMovementPatternsOutputSchema}}
`,
});

const analyzeMovementPatternsFlow = ai.defineFlow(
  {
    name: 'analyzeMovementPatternsFlow',
    inputSchema: AnalyzeMovementPatternsInputSchema,
    outputSchema: AnalyzeMovementPatternsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

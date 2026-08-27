'use server';

/**
 * @fileOverview Analyzes time-based behavior to identify anomalies such as unusual late-night activity.
 *
 * - analyzeTimeBasedBehavior - A function that handles the analysis of time-based behavior.
 * - AnalyzeTimeBasedBehaviorInput - The input type for the analyzeTimeBasedBehavior function.
 * - AnalyzeTimeBasedBehaviorOutput - The return type for the analyzeTimeBasedBehavior function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AnalyzeTimeBasedBehaviorInputSchema = z.object({
  activityData: z.string().describe('A string containing time-based activity data, including timestamps and activity descriptions.'),
  normalPatterns: z.string().describe('A description of normal time-based behavior patterns on the campus.'),
});

export type AnalyzeTimeBasedBehaviorInput = z.infer<typeof AnalyzeTimeBasedBehaviorInputSchema>;

const AnalyzeTimeBasedBehaviorOutputSchema = z.object({
  anomalies: z.array(
    z.object({
      timestamp: z.string().describe('The timestamp of the anomaly.'),
      activity: z.string().describe('The description of the unusual activity.'),
      severity: z.string().describe('The severity level of the anomaly (e.g., low, medium, high).'),
      explanation: z.string().describe('An explanation of why the activity is considered anomalous.'),
    })
  ).describe('A list of time-based anomalies detected in the activity data.'),
  summary: z.string().describe('A summary of the time-based behavior analysis, including the number of anomalies detected and overall risk level.'),
});

export type AnalyzeTimeBasedBehaviorOutput = z.infer<typeof AnalyzeTimeBasedBehaviorOutputSchema>;

export async function analyzeTimeBasedBehavior(input: AnalyzeTimeBasedBehaviorInput): Promise<AnalyzeTimeBasedBehaviorOutput> {
  return analyzeTimeBasedBehaviorFlow(input);
}

const prompt = ai.definePrompt({
  name: 'analyzeTimeBasedBehaviorPrompt',
  input: {schema: AnalyzeTimeBasedBehaviorInputSchema},
  output: {schema: AnalyzeTimeBasedBehaviorOutputSchema},
  prompt: `You are a campus security analyst AI, tasked with identifying anomalies in time-based behavior.

  You are provided with activity data and a description of normal patterns.

  Analyze the activity data and identify any deviations from the normal patterns.  Pay close attention to late-night activity, and any unusual entries.

  Present the anomalies in a structured format, including the timestamp, activity description, severity level, and an explanation of why the activity is considered anomalous.  Each anomaly should have all four fields populated.

  Also, provide a summary of the analysis, including the total number of anomalies detected and an overall risk assessment.

  Activity Data:
  {{activityData}}

  Normal Patterns:
  {{normalPatterns}}

  Output the list of anomalies, and the summary, in JSON format. Follow this schema:
  {
    "anomalies": [
      {
        "timestamp": "string",
        "activity": "string",
        "severity": "string",
        "explanation": "string"
      }
    ],
    "summary": "string"
  }
`,
});

const analyzeTimeBasedBehaviorFlow = ai.defineFlow(
  {
    name: 'analyzeTimeBasedBehaviorFlow',
    inputSchema: AnalyzeTimeBasedBehaviorInputSchema,
    outputSchema: AnalyzeTimeBasedBehaviorOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

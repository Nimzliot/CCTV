'use server';

/**
 * @fileOverview Correlates access logs with movement patterns to identify unusual entries or access times.
 *
 * - correlateAccessLogs - A function that handles the correlation of access logs and movement patterns.
 * - CorrelateAccessLogsInput - The input type for the correlateAccessLogs function.
 * - CorrelateAccessLogsOutput - The return type for the correlateAccessLogs function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const CorrelateAccessLogsInputSchema = z.object({
  accessLogs: z
    .string()
    .describe("The access logs from the campus, including entry and exit times."),
  movementPatterns: z
    .string()
    .describe("The movement patterns of individuals on campus."),
});

export type CorrelateAccessLogsInput = z.infer<typeof CorrelateAccessLogsInputSchema>;

const CorrelateAccessLogsOutputSchema = z.object({
  anomalies: z.array(z.string()).describe("A list of identified anomalies based on the correlation of access logs and movement patterns."),
  summary: z.string().describe("A summary of the anomalies found and potential suspicious behavior."),
});

export type CorrelateAccessLogsOutput = z.infer<typeof CorrelateAccessLogsOutputSchema>;

export async function correlateAccessLogs(
  input: CorrelateAccessLogsInput
): Promise<CorrelateAccessLogsOutput> {
  return correlateAccessLogsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'correlateAccessLogsPrompt',
  input: {schema: CorrelateAccessLogsInputSchema},
  output: {schema: CorrelateAccessLogsOutputSchema},
  prompt: `You are a campus security analyst. Correlate the provided access logs with the movement patterns to identify any unusual entries, access times, or suspicious behavior.

Access Logs:
{{accessLogs}}

Movement Patterns:
{{movementPatterns}}

Identify any anomalies and provide a summary of potential suspicious behavior. Return the anomalies as a list of strings, and the summary as a single string.

Output in the following format:
{
  "anomalies": ["Anomaly 1", "Anomaly 2", ...],
  "summary": "A summary of the anomalies found and potential suspicious behavior."
}`,
});

const correlateAccessLogsFlow = ai.defineFlow(
  {
    name: 'correlateAccessLogsFlow',
    inputSchema: CorrelateAccessLogsInputSchema,
    outputSchema: CorrelateAccessLogsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

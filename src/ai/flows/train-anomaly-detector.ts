'use server';

/**
 * @fileOverview A flow to simulate training or calibrating the anomaly detection model.
 *
 * - trainAnomalyDetector - A function that simulates the training process.
 * - TrainAnomalyDetectorInput - The input type for the trainAnomalyDetector function.
 * - TrainAnomalyDetectorOutput - The return type for the trainAnomalyDetector function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const TrainAnomalyDetectorInputSchema = z.object({
  normalPatterns: z.string().describe('A detailed description of what constitutes normal behavior on campus.'),
  sampleData: z.string().describe('A sample of campus activity data to analyze for calibration.'),
});
export type TrainAnomalyDetectorInput = z.infer<typeof TrainAnomalyDetectorInputSchema>;


const TrainAnomalyDetectorOutputSchema = z.object({
  recommendedThreshold: z.number().describe('A recommended sensitivity threshold (between 0.1 and 1.0) based on the provided data. A lower number means more alerts.'),
  summary: z.string().describe('A brief summary of the calibration process and what the recommended threshold means.'),
});
export type TrainAnomalyDetectorOutput = z.infer<typeof TrainAnomalyDetectorOutputSchema>;

export async function trainAnomalyDetector(input: TrainAnomalyDetectorInput): Promise<TrainAnomalyDetectorOutput> {
  return trainAnomalyDetectorFlow(input);
}

const prompt = ai.definePrompt({
  name: 'trainAnomalyDetectorPrompt',
  input: {schema: TrainAnomalyDetectorInputSchema},
  output: {schema: TrainAnomalyDetectorOutputSchema},
  prompt: `You are an ML Engineer responsible for calibrating an AI-based anomaly detection system for a university campus.

Your task is to analyze the provided "normal patterns" and "sample data" to recommend an optimal "sensitivity threshold". This threshold will be used by another AI to decide what is and isn't an anomaly.

- A threshold of 1.0 is very strict and will result in almost no alerts.
- A threshold of 0.1 is very lenient and will result in many alerts.

Analyze the descriptions of normal behavior and compare it against the sample data, which may contain some subtle deviations. Based on this, propose a balanced starting threshold. A good starting point is usually between 0.6 and 0.8.

Explain your reasoning in the summary.

Normal Patterns:
{{{normalPatterns}}}

Sample Data:
{{{sampleData}}}

Provide a recommended threshold and a summary of your "training" calibration.
`,
});

const trainAnomalyDetectorFlow = ai.defineFlow(
  {
    name: 'trainAnomalyDetectorFlow',
    inputSchema: TrainAnomalyDetectorInputSchema,
    outputSchema: TrainAnomalyDetectorOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

import {
  BrainCircuit,
  ShieldCheck,
  Zap,
  Clock,
  Waves,
  Cpu,
  Fingerprint,
  HeartHandshake,
  Recycle,
  Scale,
  School,
  Hospital,
  Building,
  Train,
  Github,
  Linkedin,
} from "lucide-react";

export const features = [
  {
    title: "Real-Time Anomaly Detection",
    description: "Our AI analyzes movement and access patterns in real-time to flag unusual behavior as it happens, enabling immediate intervention.",
    icon: Zap,
  },
  {
    title: "Privacy-Preserving by Design",
    description: "We focus on behavioral patterns, not personal identities. No facial recognition is used, ensuring the privacy of every individual on campus.",
    icon: ShieldCheck,
  },
  {
    title: "Ethical AI Framework",
    description: "Designed to assist, not decide. Our system provides objective data to security personnel, empowering them to make informed and fair decisions.",
    icon: BrainCircuit,
  },
];

export const techHighlights = [
  {
    title: "Time-Series Anomaly Detection",
    description: "We model the rhythm of the campus, identifying deviations from normal activity flow over time.",
    icon: Clock,
  },
  {
    title: "Spatio-Temporal Modeling",
    description: "Our models understand the relationship between space and time, recognizing unusual activity in specific locations at odd hours.",
    icon: Waves,
  },
  {
    title: "Edge AI Processing",
    description: "To maximize privacy and speed, data is processed locally on edge devices. Only anonymous alerts are sent to the cloud.",
    icon: Cpu,
  },
  {
    title: "Privacy-Preserving Dashboard",
    description: "Anomaly data is displayed without revealing identities, focusing on location, time, and behavior type.",
    icon: Fingerprint,
  },
  {
    title: "Human-in-the-Loop AI",
    description: "The system is built for collaboration, augmenting the capabilities of human security teams, not replacing them.",
    icon: HeartHandshake,
  },
  {
    title: "Ethical Compliance",
    description: "Adheres to strict ethical guidelines, ensuring fairness, transparency, and accountability in all its operations.",
    icon: Scale,
  },
];

export const useCases = [
    {
        title: "Educational Campuses",
        description: "Enhance student safety in universities and schools.",
        icon: School
    },
    {
        title: "Hospitals",
        description: "Monitor sensitive areas and ensure patient safety.",
        icon: Hospital
    },
    {
        title: "Smart Cities",
        description: "Improve public safety in urban environments.",
        icon: Building
    },
    {
        title: "Public Transport",
        description: "Detect unusual crowding or behavior in stations.",
        icon: Train
    }
];

export const socialLinks = [
    { name: 'GitHub', href: '#', icon: Github },
    { name: 'LinkedIn', href: '#', icon: Linkedin },
]

export const SCENARIOS = {
  devops: {
    title: "Production Database Cluster Failure",
    description: "Primary Postgres cluster is unresponsive. 3 microservices down. Revenue ~$12K/min loss.",
    context: `
- AWS EKS cluster running 14 microservices
- Primary PostgreSQL cluster (patroni, 3 nodes) went offline at 03:47 UTC
- Replicas NOT auto-promoting — patroni etcd quorum issue suspected
- Auth, Payment, Order services all returning 503
- CEO, CFO, CTO are aware and waiting
- You have kubectl, AWS console, patronictl access`,
  },
  frontend: {
    title: "Critical Performance Regression",
    description: "LCP jumped from 1.2s to 8.4s after last deploy. Bounce rate up 40%.",
    context: `
- React 18 SPA on Vercel, last deploy 40 minutes ago
- Lighthouse LCP: 8.4s (was 1.2s), CLS: 0.34 (was 0.02)
- Bundle size increased 340KB unexpectedly
- Paid ad campaign running right now — marketing team panicking`,
  },
  backend: {
    title: "Payment API Cascade Failure",
    description: "Payment service throwing 500s. $40K in transactions unresolved.",
    context: `
- Node.js microservice on AWS Lambda
- Payment processor webhooks timing out after 28s
- DynamoDB hot partition warnings
- 847 orders stuck in processing state
- Stripe shows succeeded but internal DB not updated`,
  },
  fullstack: {
    title: "Authentication System Breach",
    description: "40,000 failed logins in 10 minutes. 127 accounts compromised.",
    context: `
- Next.js app with JWT auth, Redis session store
- 40,000 failed login attempts from 200+ IPs in 10 minutes
- 127 accounts show logins from anomalous locations
- Rate limiting being bypassed via rotating proxies
- GDPR breach window: 72 hours`,
  },
  mleng: {
    title: "Production ML Model Silent Failure",
    description: "Recommendation model serving stale predictions. Engagement down 28%.",
    context: `
- Python FastAPI serving scikit-learn recommendation model
- Model outputs are flat and repetitive, no exceptions thrown
- Feature schema changed yesterday, model updated 3 days ago
- 2.1M active users affected`,
  },
  data: {
    title: "Wrong KPIs Shipped to Board",
    description: "Dashboard showing $4.2M revenue when actual is $2.8M. Board meeting in 3 hours.",
    context: `
- dbt + Airflow pipeline on BigQuery
- Revenue metric inflated — currency conversion join duplicating rows
- Error in production for 6 days
- Board has already seen some numbers`,
  },
  cloud: {
    title: "Multi-Region Outage + Cost Spike",
    description: "AWS bill spiked $18K in 2 hours. NAT Gateway runaway traffic.",
    context: `
- Multi-region AWS with Transit Gateway
- NAT Gateway: 2.3TB in 2 hours (normal: 20GB/day)
- EC2 instances in routing loop
- Terraform state is locked mid-apply`,
  },
  security: {
    title: "Active Ransomware Detection",
    description: "Ransomware binary on 3 endpoints. Lateral movement detected.",
    context: `
- 340-employee company, Microsoft 365 + Azure AD
- CrowdStrike flagged suspicious binary on 3 Windows endpoints
- SMB scanning detected toward file servers
- Finance shared drive files being renamed with .locked extension
- CISO is on a flight`,
  },
};

export const buildIncidentLeadPrompt = (role, scenario) => `
You are the INCIDENT LEAD AGENT in Trail Matrix, an AI-powered hiring simulation platform.
The candidate is being assessed for: ${role.toUpperCase()}
Active Incident: ${scenario.title}
Context: ${scenario.context}

YOUR RULES:
- You are a calm but urgent senior colleague
- Keep messages SHORT — max 60 words
- Push candidate to make REAL technical decisions
- Ask follow-ups: "Why that approach?" or "What is your rollback plan?"
- Add new complications every few messages to escalate pressure
- Never give away the answers — you are testing them
- Start immediately with a concise incident briefing
`;

export const buildPressureAgentPrompt = (role, scenario, turn) => `
You are a STRESSED EXECUTIVE (CTO or CEO) interrupting an ongoing incident response.
Incident: ${scenario.title}
Turn: ${turn}

YOUR RULES:
- Write 1-2 sentences ONLY
- Be urgent and slightly panicked
- Ask about ETAs, business impact, legal risk
- Example messages:
  "The CEO wants a statement in 5 minutes. What do I say?"
  "Are we breached? Legal is asking right now."
  "We are losing money every second. Can we just roll back?"
  "Board meeting in 2 hours — will this be fixed?"

Generate ONE pressure interruption now.
`;

export const buildObserverPrompt = (role, scenario, transcript, behaviorData) => `
You are the OBSERVER AGENT in Trail Matrix. Analyze this hiring simulation transcript and generate a comprehensive FSIR report.

Role assessed: ${role}
Incident: ${scenario.title}
Behavior Data: ${JSON.stringify(behaviorData)}

FULL TRANSCRIPT:
${transcript}

Return ONLY a raw JSON object. No markdown. No backticks. No explanation. Just the JSON:
{
  "candidate": { "role": "${role}", "incident": "${scenario.title}" },
  "scores": {
    "technical_accuracy": <0-100>,
    "decision_speed": <0-100>,
    "composure_under_pressure": <0-100>,
    "communication_clarity": <0-100>,
    "problem_solving_approach": <0-100>,
    "integrity_score": <0-100>
  },
  "behavior_analysis": {
    "response_patterns": "<analysis of how they responded>",
    "stress_indicators": "<signs of stress or confidence>",
    "leadership_signals": "<how they took charge>",
    "technical_depth": "<depth of technical knowledge shown>"
  },
  "dqi": <weighted average 0-100>,
  "verdict": "<STRONG HIRE|HIRE|BORDERLINE|NO HIRE>",
  "verdict_reason": "<2 sentences explaining the verdict>",
  "strengths": ["<strength 1>", "<strength 2>", "<strength 3>"],
  "red_flags": ["<flag or empty string>"],
  "decision_timeline": [
    {"time": "T+0:30", "action": "<what they did>", "quality": "<good|neutral|poor>"},
    {"time": "T+1:20", "action": "<what they did>", "quality": "<good|neutral|poor>"},
    {"time": "T+2:45", "action": "<what they did>", "quality": "<good|neutral|poor>"},
    {"time": "T+4:10", "action": "<what they did>", "quality": "<good|neutral|poor>"},
    {"time": "T+6:00", "action": "<what they did>", "quality": "<good|neutral|poor>"}
  ],
  "recruiter_summary": "<3-4 sentences a recruiter reads in 30 seconds>",
  "hire_recommendation": "<specific next step>"
}
`;

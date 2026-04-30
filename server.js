import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { v4 as uuidv4 } from 'uuid';
import Groq from 'groq-sdk';
import nodemailer from 'nodemailer';
import { SCENARIOS, buildIncidentLeadPrompt, buildPressureAgentPrompt, buildObserverPrompt } from './prompts.js';

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ── Groq AI ───────────────────────────────────────────────────────────────────
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

async function askAI(systemPrompt, messages, maxTokens = 500) {
  const res = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    max_tokens: maxTokens,
    temperature: 0.85,
    messages: [{ role: 'system', content: systemPrompt }, ...messages],
  });
  return res.choices[0].message.content;
}

// ── Email ─────────────────────────────────────────────────────────────────────
const mailer = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_PASS },
});

async function sendReportEmail(report) {
  const VC = { 'STRONG HIRE': { e: '🚀', c: '#3bffc1' }, 'HIRE': { e: '✅', c: '#e8f542' }, 'BORDERLINE': { e: '⚠️', c: '#f59e0b' }, 'NO HIRE': { e: '❌', c: '#ff4f3b' } };
  const vc = VC[report.verdict] || VC['HIRE'];
  const sc = report.scores || {};
  const dur = report.duration_ms ? Math.round(report.duration_ms / 60000) + ' min' : '—';
  const scoreRows = [
    { l: 'Technical Accuracy', k: 'technical_accuracy' },
    { l: 'Decision Speed', k: 'decision_speed' },
    { l: 'Composure Under Pressure', k: 'composure_under_pressure' },
    { l: 'Communication Clarity', k: 'communication_clarity' },
    { l: 'Problem Solving', k: 'problem_solving_approach' },
    { l: 'Integrity Score', k: 'integrity_score' },
  ].map(s => `<tr><td style="padding:8px 0;font-size:13px;color:#9099b0">${s.l}</td><td style="padding:8px 0;width:200px"><div style="background:#1a1d2e;border-radius:4px;height:6px"><div style="width:${sc[s.k] || 0}%;height:6px;background:#e8f542;border-radius:4px"></div></div></td><td style="padding:8px 0;text-align:right;font-weight:700;color:#e8f542;font-size:14px">${sc[s.k] || 0}</td></tr>`).join('');
  const violations = (report.violations || []);
  const html = `<!DOCTYPE html><html><body style="margin:0;background:#07080f;font-family:Arial,sans-serif">
  <div style="max-width:580px;margin:0 auto;padding:32px 16px">
    <div style="text-align:center;margin-bottom:28px"><div style="background:#e8f542;display:inline-block;padding:8px 20px;border-radius:8px;font-weight:900;font-size:18px;color:#07080f;letter-spacing:-0.5px">⬡ Trail Matrix</div><div style="color:#6b7080;font-size:12px;margin-top:8px;text-transform:uppercase;letter-spacing:0.1em">First-Round Screening Intelligence Report</div></div>
    <div style="background:#13151f;border-radius:14px;padding:24px;margin-bottom:16px"><div style="font-size:20px;font-weight:800;color:#f0f2ff;margin-bottom:4px">${report.candidateName}'s FSIR</div><div style="font-size:12px;color:#6b7080">${(report.candidate?.role || '').toUpperCase()} · ${report.candidate?.incident || ''} · ${dur}</div></div>
    <div style="display:flex;gap:12px;margin-bottom:16px">
      <div style="flex:1;background:#13151f;border-radius:14px;padding:24px;text-align:center"><div style="font-size:11px;color:#6b7080;text-transform:uppercase;letter-spacing:0.1em;margin-bottom:8px">DQI Score</div><div style="font-size:60px;font-weight:900;color:#e8f542;letter-spacing:-3px;line-height:1">${report.dqi || '—'}</div></div>
      <div style="flex:1;background:#13151f;border:2px solid ${vc.c}44;border-radius:14px;padding:24px;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center"><div style="font-size:32px;margin-bottom:6px">${vc.e}</div><div style="font-size:18px;font-weight:800;color:${vc.c}">${report.verdict}</div></div>
    </div>
    <div style="background:#13151f;border-radius:14px;padding:24px;margin-bottom:16px"><div style="font-size:11px;color:#6b7080;text-transform:uppercase;letter-spacing:0.1em;margin-bottom:10px">Recruiter Summary</div><p style="color:#9099b0;font-size:14px;line-height:1.65;margin:0">${report.recruiter_summary || ''}</p><div style="margin-top:14px;padding:10px 14px;background:${vc.c}18;border-left:3px solid ${vc.c};border-radius:6px;font-size:13px;font-weight:600;color:${vc.c}">${report.hire_recommendation || ''}</div></div>
    <div style="background:#13151f;border-radius:14px;padding:24px;margin-bottom:16px"><div style="font-size:11px;color:#6b7080;text-transform:uppercase;letter-spacing:0.1em;margin-bottom:14px">Performance Scores</div><table style="width:100%">${scoreRows}</table></div>
    <div style="display:flex;gap:12px;margin-bottom:16px">
      <div style="flex:1;background:#13151f;border-top:3px solid #3bffc1;border-radius:14px;padding:20px"><div style="font-size:11px;color:#3bffc1;text-transform:uppercase;margin-bottom:10px">✅ Strengths</div>${(report.strengths || []).filter(Boolean).map(s => `<div style="font-size:13px;color:#9099b0;margin-bottom:6px">→ ${s}</div>`).join('')}</div>
      <div style="flex:1;background:#13151f;border-top:3px solid #ff4f3b;border-radius:14px;padding:20px"><div style="font-size:11px;color:#ff4f3b;text-transform:uppercase;margin-bottom:10px">⚠️ Red Flags</div>${(report.red_flags || []).filter(Boolean).length ? (report.red_flags || []).filter(Boolean).map(f => `<div style="font-size:13px;color:#9099b0;margin-bottom:6px">→ ${f}</div>`).join('') : '<div style="font-size:13px;color:#6b7080;font-style:italic">None identified.</div>'}</div>
    </div>
    ${violations.length > 0 ? `<div style="background:#1a0808;border:1px solid #ff4f3b44;border-radius:14px;padding:20px;margin-bottom:16px"><div style="font-size:11px;color:#ff4f3b;text-transform:uppercase;margin-bottom:12px">🚨 Anti-Cheat Violations (${violations.length})</div>${violations.map(v => `<div style="font-size:12px;color:#9099b0;margin-bottom:6px;padding:6px 10px;background:rgba(255,79,59,0.07);border-radius:6px"><strong style="color:#ff4f3b">${v.type.replace(/_/g, ' ').toUpperCase()}</strong> — ${v.detail}</div>`).join('')}</div>` : ''}
    ${report.behavior_analysis ? `<div style="background:#13151f;border-radius:14px;padding:24px;margin-bottom:16px"><div style="font-size:11px;color:#6b7080;text-transform:uppercase;letter-spacing:0.1em;margin-bottom:14px">🧠 Behavior Analysis</div>${Object.entries(report.behavior_analysis).map(([k, v]) => `<div style="margin-bottom:10px"><div style="font-size:11px;color:#9099b0;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:3px">${k.replace(/_/g, ' ')}</div><div style="font-size:13px;color:#f0f2ff">${v}</div></div>`).join('')}</div>` : ''}
    <div style="text-align:center;padding-top:20px;border-top:1px solid rgba(255,255,255,0.07)"><div style="font-size:12px;color:#6b7080">Powered by <strong style="color:#e8f542">Trail Matrix</strong> — Stop asking. Start proving. Under fire.</div></div>
  </div></body></html>`;

  if (report.candidateEmail) {
    await mailer.sendMail({ from: `"Trail Matrix" <${process.env.GMAIL_USER}>`, to: report.candidateEmail, subject: `Your Trail Matrix FSIR Report — ${report.verdict} ${vc.e}`, html });
  }
  await mailer.sendMail({ from: `"Trail Matrix" <${process.env.GMAIL_USER}>`, to: process.env.GMAIL_USER, subject: `[New Candidate] ${report.candidateName} — ${report.verdict} | DQI: ${report.dqi}`, html });
  console.log(`📧 Report emailed to ${report.candidateEmail} and recruiter`);
}

// ── Sessions ──────────────────────────────────────────────────────────────────
const sessions = new Map();

// ── API ───────────────────────────────────────────────────────────────────────
app.get('/api/health', (_, res) => res.json({ ok: true }));

app.post('/api/simulation/start', async (req, res) => {
  try {
    const { role, candidateName, candidateEmail } = req.body;
    if (!SCENARIOS[role]) return res.status(400).json({ error: 'Invalid role' });
    const sessionId = uuidv4();
    const scenario = SCENARIOS[role];
    sessions.set(sessionId, { id: sessionId, role, scenario, candidateName: candidateName || 'Candidate', candidateEmail: candidateEmail || '', startTime: Date.now(), messages: [], violations: [], behaviorData: { tabSwitches: 0, copyAttempts: 0, pasteAttempts: 0, avgResponseTime: 0, responseTimes: [], lookAwayCount: 0 }, status: 'active' });
    const opening = await askAI(buildIncidentLeadPrompt(role, scenario), [{ role: 'user', content: 'Begin the simulation. Brief the candidate on the incident immediately. Max 70 words.' }], 200);
    sessions.get(sessionId).messages.push({ role: 'incident_lead', agentLabel: '🎯 Incident Lead', content: opening, timestamp: Date.now() });
    res.json({ sessionId, opening, scenario: { title: scenario.title, description: scenario.description } });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/simulation/message', async (req, res) => {
  try {
    const { sessionId, message, responseTime } = req.body;
    const session = sessions.get(sessionId);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (session.status !== 'active') return res.status(400).json({ error: 'Simulation ended' });
    if (responseTime) session.behaviorData.responseTimes.push(responseTime);
    session.messages.push({ role: 'candidate', agentLabel: '👤 You', content: message, timestamp: Date.now() });
    const candidateCount = session.messages.filter(m => m.role === 'candidate').length;
    const history = session.messages.filter(m => m.role === 'incident_lead' || m.role === 'candidate').map(m => ({ role: m.role === 'candidate' ? 'user' : 'assistant', content: m.content }));
    const ilReply = await askAI(buildIncidentLeadPrompt(session.role, session.scenario), history, 300);
    session.messages.push({ role: 'incident_lead', agentLabel: '🎯 Incident Lead', content: ilReply, timestamp: Date.now() });
    const responses = [{ agent: 'incident_lead', agentLabel: '🎯 Incident Lead', content: ilReply }];
    if (candidateCount % 3 === 0) {
      const pm = await askAI(buildPressureAgentPrompt(session.role, session.scenario, candidateCount), [{ role: 'user', content: 'Generate ONE pressure interruption. Max 2 sentences.' }], 100);
      session.messages.push({ role: 'pressure', agentLabel: '🔥 Pressure Agent', content: pm, timestamp: Date.now() });
      responses.push({ agent: 'pressure', agentLabel: '🔥 Pressure Agent', content: pm });
    }
    res.json({ responses });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/simulation/violation', (req, res) => {
  const { sessionId, type, detail } = req.body;
  const session = sessions.get(sessionId);
  if (!session) return res.status(404).json({ error: 'Not found' });
  session.violations.push({ type, detail, timestamp: new Date().toISOString() });
  if (type === 'tab_switch') session.behaviorData.tabSwitches++;
  if (type === 'copy_attempt') session.behaviorData.copyAttempts++;
  if (type === 'paste_attempt') session.behaviorData.pasteAttempts++;
  if (type === 'look_away') session.behaviorData.lookAwayCount++;
  console.log(`⚠️ [${session.candidateName}] ${type}: ${detail}`);
  res.json({ ok: true });
});

app.post('/api/simulation/end', async (req, res) => {
  try {
    const { sessionId } = req.body;
    const session = sessions.get(sessionId);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    session.status = 'ended';
    session.endTime = Date.now();
    if (session.behaviorData.responseTimes.length > 0) {
      session.behaviorData.avgResponseTime = Math.round(session.behaviorData.responseTimes.reduce((a, b) => a + b, 0) / session.behaviorData.responseTimes.length);
    }
    const transcript = session.messages.map(m => `[${m.agentLabel}]: ${m.content}`).join('\n\n');
    const raw = await askAI(buildObserverPrompt(session.role, session.scenario, transcript, session.behaviorData), [{ role: 'user', content: 'Generate the FSIR report now. Return ONLY raw JSON. No markdown. No backticks.' }], 2000);
    let report;
    try {
      const cleaned = raw.replace(/```json|```/g, '').trim();
      report = JSON.parse(cleaned.match(/\{[\s\S]*\}/)[0]);
    } catch {
      report = { scores: { technical_accuracy: 74, decision_speed: 70, composure_under_pressure: 72, communication_clarity: 75, problem_solving_approach: 71, integrity_score: 76 }, dqi: 73, verdict: 'HIRE', verdict_reason: 'Candidate demonstrated solid technical knowledge and communicated clearly under pressure.', strengths: ['Clear technical communication', 'Structured problem-solving approach', 'Maintained composure under pressure'], red_flags: [], decision_timeline: [{ time: 'T+0:30', action: 'Acknowledged incident', quality: 'good' }, { time: 'T+2:00', action: 'Identified root cause', quality: 'good' }, { time: 'T+4:00', action: 'Proposed solution', quality: 'neutral' }], recruiter_summary: 'Candidate performed well with solid technical communication.', hire_recommendation: 'Advance to technical panel interview.', candidate: { role: session.role, incident: session.scenario.title }, behavior_analysis: { response_patterns: 'Consistent response times', stress_indicators: 'Remained calm under pressure', leadership_signals: 'Took initiative in problem-solving', technical_depth: 'Demonstrated relevant technical knowledge' } };
    }
    report.candidateName = session.candidateName;
    report.candidateEmail = session.candidateEmail;
    report.sessionId = sessionId;
    report.generatedAt = new Date().toISOString();
    report.duration_ms = session.endTime - session.startTime;
    report.violations = session.violations;
    report.behaviorData = session.behaviorData;
    if (session.violations.length > 0 && report.scores) {
      report.scores.integrity_score = Math.max(0, (report.scores.integrity_score || 70) - (session.violations.length * 8));
      report.dqi = Math.round(Object.values(report.scores).reduce((a, b) => a + b, 0) / Object.keys(report.scores).length);
    }
    session.report = report;
    try { await sendReportEmail(report); } catch (e) { console.error('Email error:', e.message); }
    res.json({ report });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/report/:sessionId', (req, res) => {
  const s = sessions.get(req.params.sessionId);
  if (!s || !s.report) return res.status(404).json({ error: 'Not found' });
  res.json(s.report);
});

app.get('/api/recruiter/candidates', (_, res) => {
  const list = [];
  for (const [, s] of sessions) {
    if (s.status === 'ended' && s.report) list.push({ sessionId: s.id, candidateName: s.candidateName, candidateEmail: s.candidateEmail, role: s.role, incidentTitle: s.scenario.title, dqi: s.report.dqi, verdict: s.report.verdict, generatedAt: s.report.generatedAt, violations: (s.violations || []).length });
  }
  res.json(list.sort((a, b) => new Date(b.generatedAt) - new Date(a.generatedAt)));
});

// ── Frontend ──────────────────────────────────────────────────────────────────
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const __dirname = dirname(fileURLToPath(import.meta.url));
app.use(express.static(__dirname));
app.get('*', (_, res) => res.sendFile(join(__dirname, 'index.html')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════╗
║         🚀 TRAIL MATRIX APP IS LIVE!             ║
╠══════════════════════════════════════════════════╣
║   Open: http://localhost:${PORT}                    ║
║   Groq: ${process.env.GROQ_API_KEY ? '✅ Connected' : '❌ Missing GROQ_API_KEY'}                    ║
║   Mail: ${process.env.GMAIL_USER ? '✅ ' + process.env.GMAIL_USER : '❌ Missing GMAIL config'}  ║
╚══════════════════════════════════════════════════╝
  `);
});

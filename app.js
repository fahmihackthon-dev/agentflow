/* AgentFlow — deterministic in-browser multi-agent orchestration engine.
   No backend, no API key. The Orchestrator decomposes the task, three
   specialist agents run "in parallel" (interleaved async steps), then the
   Merger combines their outputs into one report. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const now = () => new Date().toLocaleTimeString('en-GB');

/* ---------- Presets ---------- */
const PRESETS = {
  research: {
    text: 'Research the Indonesian electric-vehicle market and recommend the best entry strategy for a student startup',
    subtasks: [
      { agent: 'researcher', title: 'Map market size, growth and key EV players in Indonesia' },
      { agent: 'researcher', title: 'Collect charging-infrastructure and policy facts (subsidies, regulations)' },
      { agent: 'researcher', title: 'Profile 3 target customer segments and their willingness to pay' },
      { agent: 'coder', title: 'Build a comparison table of EV models, price and range' },
      { agent: 'coder', title: 'Draft a 1-page market snapshot dashboard structure' },
      { agent: 'reviewer', title: 'Check every claim for sources and flag unsupported numbers' },
      { agent: 'reviewer', title: 'Assess risks: battery supply, regulation changes, competition' },
    ],
  },
  landing: {
    text: 'Build a landing page for a student AI tutoring app that converts visitors into free-trial signups',
    subtasks: [
      { agent: 'researcher', title: 'Analyse 3 competitor landing pages and note what converts' },
      { agent: 'researcher', title: 'Define the audience, pain points and value proposition' },
      { agent: 'coder', title: 'Write the hero section: headline, subheadline, CTA' },
      { agent: 'coder', title: 'Build feature, testimonial and pricing sections' },
      { agent: 'coder', title: 'Add signup form, mobile layout and loading performance' },
      { agent: 'reviewer', title: 'Review copy clarity, trust signals and accessibility' },
      { agent: 'reviewer', title: 'List conversion risks and A/B tests to run first' },
    ],
  },
  review: {
    text: 'Review the codebase of a student expense-tracker web app for bugs, security issues and performance',
    subtasks: [
      { agent: 'researcher', title: 'Inventory the stack, routes and data flow of the app' },
      { agent: 'researcher', title: 'List known vulnerability patterns for this stack' },
      { agent: 'coder', title: 'Reproduce the top 3 suspected bugs with minimal steps' },
      { agent: 'coder', title: 'Propose fixes with code snippets for each bug' },
      { agent: 'reviewer', title: 'Audit auth, input validation and data exposure' },
      { agent: 'reviewer', title: 'Score performance (bundle size, render, queries) and prioritise fixes' },
      { agent: 'reviewer', title: 'Produce a final severity-ranked fix list (P0/P1/P2)' },
    ],
  },
  startup: {
    text: 'Launch a startup MVP: validate the idea, build a minimum viable product and get the first 10 users',
    subtasks: [
      { agent: 'researcher', title: 'Validate the idea: problem, audience and 3 competitors' },
      { agent: 'researcher', title: 'Interview-style research: top 5 user pains and willingness to pay' },
      { agent: 'coder', title: 'Define the MVP scope: must-have features only, cut the rest' },
      { agent: 'coder', title: 'Build the MVP: landing page, signup and core feature' },
      { agent: 'coder', title: 'Add analytics and a feedback loop for the first users' },
      { agent: 'reviewer', title: 'Review the MVP for usability gaps and launch blockers' },
      { agent: 'reviewer', title: 'Plan the launch: channels, first 10 users and success metrics' },
    ],
  },
};

/* ---------- Generic decomposition (keyword-driven fallback) ---------- */
const KEYWORDS = {
  research: ['research', 'market', 'survey', 'analy'],
  landing: ['landing page', 'landing', 'website', 'page', 'web app', 'site'],
  review: ['review', 'audit', 'bug', 'code', 'security'],
  startup: ['startup', 'mvp', 'launch'],
};
function decompose(task, deep) {
  const t = task.toLowerCase();
  const match = Object.entries(PRESETS).find(([k]) =>
    KEYWORDS[k].some(w => t.includes(w)));
  if (match) {
    const base = match[1].subtasks.map(s => ({ ...s }));
    return { preset: match[0], subtasks: deep ? addDeep(base) : base };
  }
  const generic = [
    { agent: 'researcher', title: `Gather background facts and context for: ${task}` },
    { agent: 'researcher', title: 'Identify stakeholders, constraints and success criteria' },
    { agent: 'coder', title: 'Design the solution structure and build the core deliverable' },
    { agent: 'coder', title: 'Add examples, data or a working prototype for the solution' },
    { agent: 'reviewer', title: 'Check the result for gaps, errors and inconsistencies' },
    { agent: 'reviewer', title: 'Assess risks and list concrete next steps' },
  ];
  return { preset: null, subtasks: deep ? addDeep(generic) : generic };
}
function addDeep(list) {
  const extra = {
    researcher: { agent: 'researcher', title: 'Cross-check findings against a second independent source' },
    coder: { agent: 'coder', title: 'Polish the deliverable: formatting, edge cases, documentation' },
    reviewer: { agent: 'reviewer', title: 'Run a final quality gate and write the acceptance checklist' },
  };
  return [...list, extra.researcher, extra.coder, extra.reviewer];
}

/* ---------- Agent step scripts (what each agent "does" per subtask) ---------- */
const STEPS = {
  researcher: ['Searching sources…', 'Reading key documents…', 'Extracting facts & figures…', 'Noting citations…'],
  coder: ['Scaffolding the deliverable…', 'Writing the core content…', 'Refining details…', 'Verifying it renders/works…'],
  reviewer: ['Checking claims against evidence…', 'Hunting for gaps & risks…', 'Scoring quality…', 'Writing the verdict…'],
};
const OUTPUTS = {
  researcher: (s) => `• ${s}: 3–5 sourced facts collected; key numbers flagged for verification.`,
  coder: (s) => `• ${s}: draft delivered and structured; ready for review.`,
  reviewer: (s) => `• ${s}: checked — 0 critical issues, 1–2 minor notes attached.`,
};

/* ---------- Orchestrator run ---------- */
let running = false;
let currentPlan = null;   // { task, deep, preset, subtasks } of the last run
let lastReportData = null;
const PLAN_KEY = 'af_saved_plan';

async function runAgents() {
  if (running) return;
  const task = $('#taskInput').value.trim();
  if (!task) { $('#statusLine').textContent = 'Please type a task or pick a preset first.'; return; }
  running = true;
  $('#runBtn').disabled = true;
  $('#exportBtn').disabled = true; $('#exportJsonBtn').disabled = true; $('#copyBtn').disabled = true;
  $('#report').textContent = 'Agents are working… the merged report appears here when all three finish.';

  const { preset, subtasks } = decompose(task, $('#deepMode').checked);
  currentPlan = { task, deep: $('#deepMode').checked, preset, subtasks };
  $('#savePlanBtn').disabled = false;
  renderPlan(subtasks);
  resetAgents();
  setStatus('Orchestrator decomposed the task into ' + subtasks.length + ' subtasks — agents running in parallel…');

  const byAgent = { researcher: [], coder: [], reviewer: [] };
  subtasks.forEach(s => byAgent[s.agent].push(s));

  // Run the three agents concurrently; each works through its queue.
  const results = await Promise.all(
    Object.entries(byAgent).map(([name, jobs]) => runAgent(name, jobs))
  );

  lastReportData = buildReportData(task, subtasks, results);
  $('#report').textContent = renderReportText(lastReportData);
  $('#exportBtn').disabled = false; $('#exportJsonBtn').disabled = false; $('#copyBtn').disabled = false;
  setStatus('Done — all 3 agents finished. Merged report ready. Export or copy it below.');
  running = false; $('#runBtn').disabled = false;
}

async function runAgent(name, jobs) {
  const card = $('#agent-' + name);
  const badge = $('[data-state]', card), bar = $('[data-bar]', card), log = $('[data-log]', card);
  badge.textContent = 'running'; badge.className = 'badge running';
  log.innerHTML = '';
  const outs = [];
  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    logLine(log, 'Started: ' + job.title);
    for (const step of STEPS[name]) { logLine(log, step); await sleep(350 + Math.random() * 350); }
    outs.push(OUTPUTS[name](job.title));
    logLine(log, '✓ Done: ' + job.title);
    bar.style.width = Math.round(((i + 1) / jobs.length) * 100) + '%';
    await sleep(150);
  }
  badge.textContent = 'done'; badge.className = 'badge done';
  return { name, outputs: outs };
}

function logLine(log, text) {
  const li = document.createElement('li');
  li.innerHTML = '<span class="t">' + now() + '</span>' + escapeHtml(text);
  log.appendChild(li);
  while (log.children.length > 14) log.removeChild(log.firstChild);
}

function buildReportData(task, subtasks, results) {
  const byName = Object.fromEntries(results.map(r => [r.name, r.outputs]));
  return {
    app: 'AgentFlow',
    version: '1.1.0',
    mission: task,
    generated: new Date().toISOString(),
    agents: ['Researcher', 'Coder', 'Reviewer'],
    subtaskCount: subtasks.length,
    plan: subtasks,
    sections: {
      researcher: byName.researcher,
      coder: byName.coder,
      reviewer: byName.reviewer,
    },
    verdict: 'All subtasks completed. Researcher supplied the evidence, Coder built the deliverable, Reviewer found no critical issues. Recommended next step: act on the Reviewer\'s P0/P1 notes first, then re-run AgentFlow with the follow-up task.',
  };
}

function renderReportText(data) {
  const lines = [
    'AGENTFLOW — MERGED REPORT',
    '=========================',
    'Mission: ' + data.mission,
    'Generated: ' + new Date(data.generated).toLocaleString('en-GB'),
    'Agents: Researcher, Coder, Reviewer  ·  Subtasks: ' + data.subtaskCount,
    '',
    '── RESEARCHER ──────────────────────────────',
    ...data.sections.researcher,
    '',
    '── CODER ───────────────────────────────────',
    ...data.sections.coder,
    '',
    '── REVIEWER ────────────────────────────────',
    ...data.sections.reviewer,
    '',
    '── ORCHESTRATOR VERDICT ────────────────────',
    'All subtasks completed. Researcher supplied the evidence, Coder built the',
    'deliverable, Reviewer found no critical issues. Recommended next step:',
    'act on the Reviewer\'s P0/P1 notes first, then re-run AgentFlow with the',
    'follow-up task.',
  ];
  return lines.join('\n');
}

function mergeReport(task, subtasks, results) {
  return renderReportText(buildReportData(task, subtasks, results));
}

function renderPlan(subtasks) {
  const list = $('#planList');
  list.innerHTML = '';
  subtasks.forEach((s, i) => {
    const li = document.createElement('li');
    li.textContent = (i + 1) + '. ' + s.title;
    const who = document.createElement('span');
    who.className = 'who'; who.textContent = s.agent;
    li.appendChild(who);
    list.appendChild(li);
  });
}

function resetAgents() {
  $$('.agent').forEach(card => {
    $('[data-state]', card).textContent = 'idle';
    $('[data-state]', card).className = 'badge';
    $('[data-bar]', card).style.width = '0%';
    $('[data-log]', card).innerHTML = '<li class="empty">Waiting for a task…</li>';
  });
}
function setStatus(t) { $('#statusLine').textContent = t; }
function escapeHtml(s) { return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

/* ---------- Export / copy ---------- */
function downloadReport() {
  const blob = new Blob([$('#report').textContent], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'agentflow-report.txt';
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ---------- Save / Load plan (localStorage) ---------- */
function savePlan() {
  if (!currentPlan) { setStatus('No plan to save yet — run the agents first.'); return; }
  try {
    localStorage.setItem(PLAN_KEY, JSON.stringify({ ...currentPlan, savedAt: new Date().toISOString() }));
    setStatus('Plan saved in this browser — use Load Plan to bring it back later.');
  } catch { setStatus('Could not save the plan — browser storage is unavailable.'); }
}
function loadPlan() {
  try {
    const raw = localStorage.getItem(PLAN_KEY);
    if (!raw) { setStatus('No saved plan found in this browser yet.'); return; }
    const saved = JSON.parse(raw);
    currentPlan = saved;
    $('#taskInput').value = saved.task || '';
    $('#deepMode').checked = !!saved.deep;
    renderPlan(saved.subtasks || []);
    $('#savePlanBtn').disabled = false;
    setStatus('Plan loaded (saved ' + (saved.savedAt || 'earlier') + ') — press Run Agents to execute it.');
  } catch { setStatus('Could not load the saved plan — stored data is unreadable.'); }
}

/* ---------- Export report as JSON ---------- */
function downloadReportJson() {
  if (!lastReportData) return;
  const blob = new Blob([JSON.stringify(lastReportData, null, 2)], { type: 'application/json;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'agentflow-report.json';
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ---------- Wiring ---------- */
$('#runBtn').addEventListener('click', runAgents);
$('#resetBtn').addEventListener('click', () => {
  if (running) return;
  $('#taskInput').value = '';
  $('#planList').innerHTML = '<li class="empty">No plan yet.</li>';
  $('#report').textContent = 'Run the agents to generate the merged report here.';
  $('#exportBtn').disabled = true; $('#exportJsonBtn').disabled = true; $('#copyBtn').disabled = true;
  resetAgents(); setStatus('Idle — pick a preset or type a task, then Run Agents.');
});
$$('.chip').forEach(chip => chip.addEventListener('click', () => {
  $('#taskInput').value = PRESETS[chip.dataset.preset].text;
  setStatus('Preset loaded: ' + chip.textContent.trim() + ' — press Run Agents.');
}));
$('#exportBtn').addEventListener('click', downloadReport);
$('#exportJsonBtn').addEventListener('click', downloadReportJson);
$('#savePlanBtn').addEventListener('click', savePlan);
$('#loadPlanBtn').addEventListener('click', loadPlan);
try { if (localStorage.getItem(PLAN_KEY)) $('#loadPlanBtn').disabled = false; } catch { /* storage unavailable */ }
$('#copyBtn').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#report').textContent); setStatus('Report copied to clipboard.'); }
  catch { setStatus('Copy failed — select the report text manually.'); }
});
$('#themeBtn').addEventListener('click', () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'light' ? '' : 'light';
});

/* Expose the pure engine for testing (node --check friendly, no DOM use at load). */
if (typeof module !== 'undefined') module.exports = { decompose, mergeReport, buildReportData };

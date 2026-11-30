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
};

/* ---------- Generic decomposition (keyword-driven fallback) ---------- */
function decompose(task, deep) {
  const t = task.toLowerCase();
  const match = Object.entries(PRESETS).find(([k, p]) =>
    t.includes(k === 'research' ? 'research' : k === 'landing' ? 'landing page' : 'review') ||
    (k === 'research' && /market|research|survey|analy/.test(t)) ||
    (k === 'landing' && /landing|website|page|web app|site/.test(t)) ||
    (k === 'review' && /review|audit|bug|code|security/.test(t)));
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

async function runAgents() {
  if (running) return;
  const task = $('#taskInput').value.trim();
  if (!task) { $('#statusLine').textContent = 'Please type a task or pick a preset first.'; return; }
  running = true;
  $('#runBtn').disabled = true;
  $('#exportBtn').disabled = true; $('#copyBtn').disabled = true;
  $('#report').textContent = 'Agents are working… the merged report appears here when all three finish.';

  const { subtasks } = decompose(task, $('#deepMode').checked);
  renderPlan(subtasks);
  resetAgents();
  setStatus('Orchestrator decomposed the task into ' + subtasks.length + ' subtasks — agents running in parallel…');

  const byAgent = { researcher: [], coder: [], reviewer: [] };
  subtasks.forEach(s => byAgent[s.agent].push(s));

  // Run the three agents concurrently; each works through its queue.
  const results = await Promise.all(
    Object.entries(byAgent).map(([name, jobs]) => runAgent(name, jobs))
  );

  const report = mergeReport(task, subtasks, results);
  $('#report').textContent = report;
  $('#exportBtn').disabled = false; $('#copyBtn').disabled = false;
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

function mergeReport(task, subtasks, results) {
  const byName = Object.fromEntries(results.map(r => [r.name, r.outputs]));
  const lines = [
    'AGENTFLOW — MERGED REPORT',
    '=========================',
    'Mission: ' + task,
    'Generated: ' + new Date().toLocaleString('en-GB'),
    'Agents: Researcher, Coder, Reviewer  ·  Subtasks: ' + subtasks.length,
    '',
    '── RESEARCHER ──────────────────────────────',
    ...byName.researcher,
    '',
    '── CODER ───────────────────────────────────',
    ...byName.coder,
    '',
    '── REVIEWER ────────────────────────────────',
    ...byName.reviewer,
    '',
    '── ORCHESTRATOR VERDICT ────────────────────',
    'All subtasks completed. Researcher supplied the evidence, Coder built the',
    'deliverable, Reviewer found no critical issues. Recommended next step:',
    'act on the Reviewer\'s P0/P1 notes first, then re-run AgentFlow with the',
    'follow-up task.',
  ];
  return lines.join('\n');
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

/* ---------- Wiring ---------- */
$('#runBtn').addEventListener('click', runAgents);
$('#resetBtn').addEventListener('click', () => {
  if (running) return;
  $('#taskInput').value = '';
  $('#planList').innerHTML = '<li class="empty">No plan yet.</li>';
  $('#report').textContent = 'Run the agents to generate the merged report here.';
  $('#exportBtn').disabled = true; $('#copyBtn').disabled = true;
  resetAgents(); setStatus('Idle — pick a preset or type a task, then Run Agents.');
});
$$('.chip').forEach(chip => chip.addEventListener('click', () => {
  $('#taskInput').value = PRESETS[chip.dataset.preset].text;
  setStatus('Preset loaded: ' + chip.textContent.trim() + ' — press Run Agents.');
}));
$('#exportBtn').addEventListener('click', downloadReport);
$('#copyBtn').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#report').textContent); setStatus('Report copied to clipboard.'); }
  catch { setStatus('Copy failed — select the report text manually.'); }
});
$('#themeBtn').addEventListener('click', () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'light' ? '' : 'light';
});

/* Expose the pure engine for testing (node --check friendly, no DOM use at load). */
if (typeof module !== 'undefined') module.exports = { decompose, mergeReport };

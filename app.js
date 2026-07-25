const APP_CONFIG = {
  BASE_URL: 'https://openrouter.ai/api/v1',
  MODEL: 'inclusionai/ling-3.0-flash:free',
  domainTemplates: {
    marketing: {
      systemPrompt:
        'You are an expert social media marketer specializing in brand voice and audience engagement.',
      taskPromptTemplate:
        'Generate 3 social media captions for a {brand_type} brand. Tone: {tone}. Platform: {platform}. Keep each caption under 280 characters. Return valid JSON as an array of objects with the keys "caption" and "hashtags" and no extra text.',
      outputFormat: 'json',
      variables: ['brand_type', 'tone', 'platform'],
      labels: {
        brand_type: 'Brand Type',
        tone: 'Tone',
        platform: 'Platform'
      }
    },
    legal: {
      systemPrompt:
        'You are a legal writing assistant helping simplify legal concepts for non-lawyers. You do not provide legal advice, only educational explanations.',
      taskPromptTemplate:
        'Explain the concept of "{legal_term}" in plain language, then give 1 real-world example. Return a structured text response with clearly labeled sections: Definition and Example. Do not include extra commentary.',
      outputFormat: 'text',
      variables: ['legal_term'],
      labels: {
        legal_term: 'Legal Term'
      }
    },
    medical: {
      systemPrompt:
        'You are a health information assistant providing general educational content. You do not diagnose or prescribe treatment, and you always recommend consulting a professional for personal advice.',
      taskPromptTemplate:
        'Explain what "{condition_or_topic}" is, its common general symptoms, and general prevention tips. Include a disclaimer to consult a doctor. Return a markdown table with the headers | Aspect | Details | and no extra text.',
      outputFormat: 'table',
      variables: ['condition_or_topic'],
      labels: {
        condition_or_topic: 'Condition or Topic'
      }
    },
    finance: {
      systemPrompt:
        'You are a finance education assistant explaining concepts to beginners. You do not give personalized investment advice.',
      taskPromptTemplate:
        'Explain "{finance_term}" for a beginner, give 1 practical example, and list 2 common misconceptions about it. Return strict JSON with the keys "definition", "example", and "misconceptions" and no extra text.',
      outputFormat: 'json',
      variables: ['finance_term'],
      labels: {
        finance_term: 'Finance Term'
      }
    },
    education: {
      systemPrompt:
        'You are an educational tutor who explains topics in a clear and encouraging way for diverse learners.',
      taskPromptTemplate:
        'Explain the concept of "{topic}" in plain language for a beginner. Include 2 practical study tips and one common mistake to avoid. Return structured text with the labels Summary, Study Tips, and Common Mistake.',
      outputFormat: 'text',
      variables: ['topic'],
      labels: {
        topic: 'Topic'
      }
    }
  }
};

const STORAGE_KEYS = {
  apiKey: 'industryPromptApiKey',
  state: 'industryPromptState'
};

const DEFAULT_INPUTS = {
  marketing: { brand_type: 'fitness', tone: 'playful', platform: 'Instagram' },
  legal: { legal_term: 'contract' },
  medical: { condition_or_topic: 'anxiety' },
  finance: { finance_term: 'compound interest' },
  education: { topic: 'fractions' }
};

let state = {
  activeDomain: 'marketing',
  domainTemplates: APP_CONFIG.domainTemplates,
  generations: [],
  evaluations: [],
  apiKey: '',
  currentGenerationId: null
};

const elements = {};

function initializeApp() {
  loadState();
  bindEvents();
  renderDomainSelector();
  renderDynamicForm();
  renderOutputPanel();
  renderEvaluationPanel();
  renderHistory();
  updateStatus('Ready');
  window.app = {
    state,
    generate,
    runBatch,
    scoreGeneration,
    computeDomainAverages,
    renderDomainSelector,
    renderDynamicForm,
    renderHistory,
    renderEvaluationPanel
  };
}

function bindEvents() {
  elements.domainSelect = document.getElementById('domainSelect');
  elements.inputForm = document.getElementById('inputForm');
  elements.generateButton = document.getElementById('generateButton');
  elements.statusMessage = document.getElementById('statusMessage');
  elements.outputPanel = document.getElementById('outputPanel');
  elements.formatBadge = document.getElementById('formatBadge');
  elements.evaluationPanel = document.getElementById('evaluationPanel');
  elements.historyPanel = document.getElementById('historyPanel');
  elements.historyCount = document.getElementById('historyCount');
  elements.settingsButton = document.getElementById('settingsButton');
  elements.settingsModal = document.getElementById('settingsModal');
  elements.closeModalButton = document.getElementById('closeModalButton');
  elements.apiKeyInput = document.getElementById('apiKeyInput');
  elements.saveApiKeyButton = document.getElementById('saveApiKeyButton');
  elements.settingsStatus = document.getElementById('settingsStatus');

  elements.domainSelect.addEventListener('change', (event) => {
    state.activeDomain = event.target.value;
    saveState();
    renderDynamicForm();
  });

  elements.generateButton.addEventListener('click', handleGenerate);
  elements.settingsButton.addEventListener('click', openSettingsModal);
  elements.closeModalButton.addEventListener('click', closeSettingsModal);
  elements.settingsModal.addEventListener('click', (event) => {
    if (event.target === elements.settingsModal) {
      closeSettingsModal();
    }
  });
  elements.saveApiKeyButton.addEventListener('click', saveApiKey);
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.state) || '{}');
    state.apiKey = localStorage.getItem(STORAGE_KEYS.apiKey) || '';
    state.activeDomain = saved.activeDomain || 'marketing';
    state.generations = Array.isArray(saved.generations) ? saved.generations : [];
    state.evaluations = Array.isArray(saved.evaluations) ? saved.evaluations : [];
    state.currentGenerationId = saved.currentGenerationId || null;
  } catch (error) {
    console.warn('Unable to load state', error);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEYS.apiKey, state.apiKey);
  localStorage.setItem(
    STORAGE_KEYS.state,
    JSON.stringify({
      activeDomain: state.activeDomain,
      generations: state.generations,
      evaluations: state.evaluations,
      currentGenerationId: state.currentGenerationId
    })
  );
}

function getApiKey() {
  return state.apiKey || localStorage.getItem(STORAGE_KEYS.apiKey) || '';
}

function setApiKey(value) {
  state.apiKey = value;
  saveState();
}

function renderDomainSelector() {
  elements.domainSelect.innerHTML = Object.keys(APP_CONFIG.domainTemplates)
    .map((domain) => `<option value="${domain}" ${state.activeDomain === domain ? 'selected' : ''}>${capitalize(domain)}</option>`)
    .join('');
}

function renderDynamicForm() {
  const template = APP_CONFIG.domainTemplates[state.activeDomain];
  elements.inputForm.innerHTML = '';
  const fieldSet = document.createElement('div');
  fieldSet.className = 'input-form';

  template.variables.forEach((field) => {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <label class="field-label" for="${field}">${template.labels[field]}</label>
      <input id="${field}" name="${field}" type="text" value="${(DEFAULT_INPUTS[state.activeDomain] && DEFAULT_INPUTS[state.activeDomain][field]) || ''}" />
    `;
    fieldSet.appendChild(wrapper);
  });

  elements.inputForm.appendChild(fieldSet);
  elements.formatBadge.textContent = template.outputFormat;
}

function handleGenerate() {
  const template = APP_CONFIG.domainTemplates[state.activeDomain];
  const form = elements.inputForm.querySelectorAll('input');
  const vars = {};
  form.forEach((field) => {
    vars[field.name] = field.value.trim();
  });

  if (!vars || Object.values(vars).some((value) => !value)) {
    updateStatus('Please fill in every field.', true);
    return;
  }

  generate(state.activeDomain, vars);
}

async function generate(domain, userVars) {
  const template = APP_CONFIG.domainTemplates[domain];
  const apiKey = getApiKey();

  if (!apiKey) {
    updateStatus('Missing API key. Open Settings and save your key.', true);
    return null;
  }

  updateStatus(`Generating ${capitalize(domain)} prompt...`);
  elements.generateButton.disabled = true;

  try {
    const prompt = buildPrompt(domain, userVars);
    const requestBody = {
      model: APP_CONFIG.MODEL,
      messages: [
        { role: 'system', content: template.systemPrompt },
        { role: 'user', content: prompt }
      ],
      temperature: 0.8
    };

    const response = await fetch(`${APP_CONFIG.BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const errorJson = await response.text();
      throw new Error(`Request failed (${response.status}): ${errorJson}`);
    }

    const data = await response.json();
    const rawOutput = data?.choices?.[0]?.message?.content || '';
    const parsed = parseOutput(template.outputFormat, rawOutput);

    const generation = {
      id: `gen-${Date.now()}`,
      domain,
      inputVars: userVars,
      rawOutput,
      parsedOutput: parsed.value,
      parseFailed: parsed.parseFailed,
      timestamp: new Date().toISOString()
    };

    state.generations.unshift(generation);
    state.currentGenerationId = generation.id;
    saveState();
    renderOutput(generation);
    renderHistory();
    renderEvaluationPanel();
    updateStatus('Generation complete.', false);
    return generation;
  } catch (error) {
    console.error(error);
    updateStatus(`Generation failed: ${error.message}`, true);
    return null;
  } finally {
    elements.generateButton.disabled = false;
  }
}

async function runBatch(domain, variantsList) {
  const results = [];
  for (const variant of variantsList) {
    const result = await generate(domain, variant);
    if (result) {
      results.push(result);
    }
  }
  return results;
}

function buildPrompt(domain, userVars) {
  const template = APP_CONFIG.domainTemplates[domain];
  let prompt = template.taskPromptTemplate;
  Object.entries(userVars).forEach(([key, value]) => {
    prompt = prompt.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
  });
  return prompt;
}

function parseOutput(format, rawOutput) {
  const cleaned = stripCodeFences(rawOutput).trim();

  if (format === 'json') {
    try {
      const parsed = JSON.parse(cleaned);
      return { value: parsed, parseFailed: false };
    } catch (error) {
      return { value: cleaned, parseFailed: true };
    }
  }

  if (format === 'table') {
    return { value: cleaned, parseFailed: false };
  }

  return { value: cleaned, parseFailed: false };
}

function stripCodeFences(rawOutput) {
  return rawOutput.replace(/^```(?:json|txt|markdown)?\s*/i, '').replace(/```$/i, '').trim();
}

function renderOutput(generation) {
  const template = APP_CONFIG.domainTemplates[generation.domain];
  elements.outputPanel.innerHTML = '';

  if (!generation) {
    elements.outputPanel.innerHTML = '<div class="card">No generation yet.</div>';
    return;
  }

  const meta = document.createElement('div');
  meta.className = 'card';
  meta.innerHTML = `
    <div class="metric-row"><span>Domain</span><strong>${capitalize(generation.domain)}</strong></div>
    <div class="metric-row"><span>Time</span><strong>${new Date(generation.timestamp).toLocaleString()}</strong></div>
    <div class="metric-row"><span>Format</span><strong>${template.outputFormat}</strong></div>
  `;
  elements.outputPanel.appendChild(meta);

  if (generation.parseFailed) {
    const errorBox = document.createElement('div');
    errorBox.className = 'card error-text';
    errorBox.innerHTML = `<strong>Parse failed.</strong><pre>${escapeHtml(generation.rawOutput)}</pre>`;
    elements.outputPanel.appendChild(errorBox);
    return;
  }

  if (template.outputFormat === 'json') {
    const resultBox = document.createElement('div');
    resultBox.className = 'card';
    resultBox.innerHTML = `<pre>${escapeHtml(JSON.stringify(generation.parsedOutput, null, 2))}</pre>`;
    elements.outputPanel.appendChild(resultBox);
  } else if (template.outputFormat === 'table') {
    const tableBox = document.createElement('div');
    tableBox.className = 'card';
    tableBox.innerHTML = markdownTableToHtml(generation.parsedOutput || generation.rawOutput);
    elements.outputPanel.appendChild(tableBox);
  } else {
    const textBox = document.createElement('div');
    textBox.className = 'card';
    textBox.innerHTML = formatTextOutput(generation.parsedOutput || generation.rawOutput);
    elements.outputPanel.appendChild(textBox);
  }
}

function renderOutputPanel() {
  const latest = state.generations[0];
  if (latest) {
    renderOutput(latest);
  } else {
    elements.outputPanel.innerHTML = '<div class="card">Select a domain and run a generation.</div>';
  }
}

function renderEvaluationPanel() {
  const generation = state.generations.find((item) => item.id === state.currentGenerationId) || state.generations[0];

  if (!generation) {
    elements.evaluationPanel.innerHTML = '<div class="card">Generate an output to score it.</div>';
    return;
  }

  const existingEvaluation = state.evaluations.find((item) => item.generationId === generation.id);
  const scores = existingEvaluation || { creativity: 3, relevance: 3, clarity: 3, notes: '' };

  elements.evaluationPanel.innerHTML = `
    <div class="card">
      <p class="small">Scoring: ${generation.domain}</p>
      <div class="slider-group">
        <label>Creativity <strong>${scores.creativity}</strong></label>
        <input type="range" min="1" max="5" value="${scores.creativity}" data-field="creativity" />
      </div>
      <div class="slider-group">
        <label>Relevance <strong>${scores.relevance}</strong></label>
        <input type="range" min="1" max="5" value="${scores.relevance}" data-field="relevance" />
      </div>
      <div class="slider-group">
        <label>Clarity <strong>${scores.clarity}</strong></label>
        <input type="range" min="1" max="5" value="${scores.clarity}" data-field="clarity" />
      </div>
      <label class="field-label" for="notesInput">Notes</label>
      <textarea id="notesInput">${scores.notes}</textarea>
      <div class="action-row">
        <button id="saveEvaluationButton" class="primary-btn">Save evaluation</button>
      </div>
    </div>
  `;

  elements.evaluationPanel.querySelector('#saveEvaluationButton').addEventListener('click', () => {
    const sliders = elements.evaluationPanel.querySelectorAll('input[type="range"]');
    const notes = elements.evaluationPanel.querySelector('textarea').value;
    const payload = { creativity: Number(sliders[0].value), relevance: Number(sliders[1].value), clarity: Number(sliders[2].value), notes };
    scoreGeneration(generation.id, payload);
  });
}

function scoreGeneration(generationId, scores) {
  const existingIndex = state.evaluations.findIndex((item) => item.generationId === generationId);
  const evaluation = {
    generationId,
    creativity: scores.creativity,
    relevance: scores.relevance,
    clarity: scores.clarity,
    notes: scores.notes,
    timestamp: new Date().toISOString()
  };

  if (existingIndex >= 0) {
    state.evaluations[existingIndex] = evaluation;
  } else {
    state.evaluations.push(evaluation);
  }

  saveState();
  renderHistory();
  updateStatus('Evaluation saved.', false);
}

function computeDomainAverages(domain) {
  const evaluations = state.evaluations.filter((evaluation) => {
    const generation = state.generations.find((item) => item.id === evaluation.generationId);
    return generation && generation.domain === domain;
  });

  if (!evaluations.length) {
    return { creativity: 0, relevance: 0, clarity: 0, count: 0 };
  }

  const totals = evaluations.reduce(
    (acc, item) => ({
      creativity: acc.creativity + item.creativity,
      relevance: acc.relevance + item.relevance,
      clarity: acc.clarity + item.clarity
    }),
    { creativity: 0, relevance: 0, clarity: 0 }
  );

  return {
    creativity: Number((totals.creativity / evaluations.length).toFixed(2)),
    relevance: Number((totals.relevance / evaluations.length).toFixed(2)),
    clarity: Number((totals.clarity / evaluations.length).toFixed(2)),
    count: evaluations.length
  };
}

function renderHistory() {
  elements.historyCount.textContent = state.generations.length;
  if (!state.generations.length) {
    elements.historyPanel.innerHTML = '<div class="card">No history yet.</div>';
    return;
  }

  elements.historyPanel.innerHTML = state.generations
    .map((generation) => {
      const evaluation = state.evaluations.find((item) => item.generationId === generation.id);
      const averages = computeDomainAverages(generation.domain);
      return `
        <div class="card">
          <div class="metric-row"><span>Domain</span><strong>${capitalize(generation.domain)}</strong></div>
          <div class="metric-row"><span>Input</span><strong>${JSON.stringify(generation.inputVars)}</strong></div>
          <div class="metric-row"><span>Score</span><strong>${evaluation ? `${evaluation.creativity}/${evaluation.relevance}/${evaluation.clarity}` : 'pending'}</strong></div>
          <div class="metric-row"><span>Avg ${capitalize(generation.domain)}</span><strong>${averages.creativity}/${averages.relevance}/${averages.clarity}</strong></div>
          <div class="small">${generation.parseFailed ? 'Parse failed' : 'Parsed successfully'}</div>
        </div>
      `;
    })
    .join('');
}

function markdownTableToHtml(markdown) {
  const cleaned = stripCodeFences(markdown).trim();
  const lines = cleaned.split(/\n/).filter(Boolean);

  if (!lines.length) {
    return '<p>No table content.</p>';
  }

  const rows = lines.map((line) => line.split('|').map((cell) => cell.trim()).filter((_, index, arr) => index !== 0 && index !== arr.length - 1));
  const header = rows[0];
  const body = rows.slice(2);

  return `
    <table>
      <thead><tr>${header.map((cell) => `<th>${escapeHtml(cell)}</th>`).join('')}</tr></thead>
      <tbody>${body.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
  `;
}

function formatTextOutput(content) {
  return content
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join('');
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function updateStatus(message, isError = false) {
  elements.statusMessage.textContent = message;
  elements.statusMessage.className = `status-message ${isError ? 'error-text' : 'success-text'}`;
}

function openSettingsModal() {
  elements.apiKeyInput.value = getApiKey();
  elements.settingsModal.classList.remove('hidden');
  elements.settingsModal.setAttribute('aria-hidden', 'false');
}

function closeSettingsModal() {
  elements.settingsModal.classList.add('hidden');
  elements.settingsModal.setAttribute('aria-hidden', 'true');
}

function saveApiKey() {
  setApiKey(elements.apiKeyInput.value.trim());
  elements.settingsStatus.textContent = 'API key saved locally.';
  elements.settingsStatus.className = 'status-message success-text';
  closeSettingsModal();
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

document.addEventListener('DOMContentLoaded', initializeApp);

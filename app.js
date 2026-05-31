/**
 * AuraQuiz - AI-Powered Quiz Generator
 * Core Application Logic & Gemini API Integration
 */

// --- GLOBAL APPLICATION STATE ---
const state = {
  apiKey: localStorage.getItem('auraquiz_apikey') || '',
  quizHistory: JSON.parse(localStorage.getItem('auraquiz_history')) || [],
  currentQuiz: null,
  currentQuestionIndex: 0,
  userAnswers: [], // Array matching index of questions, holding selected option index
  timerInterval: null,
  timeRemaining: 0,
  timerDuration: 15, // seconds per question
  isTimerEnabled: true,
  currentTopic: '',
  currentDifficulty: ''
};

// --- DOM ELEMENTS REFERENCE ---
const els = {
  // Screens
  screens: {
    dashboard: document.getElementById('screen-dashboard'),
    loading: document.getElementById('screen-loading'),
    player: document.getElementById('screen-quiz-player'),
    results: document.getElementById('screen-results')
  },
  
  // Theme & API status
  themeToggleBtn: document.getElementById('theme-toggle-btn'),
  apiStatusBtn: document.getElementById('api-status-btn'),
  apiStatusText: document.getElementById('api-status-text'),
  apiModal: document.getElementById('api-modal'),
  closeApiModal: document.getElementById('close-api-modal'),
  apiModalForm: document.getElementById('api-modal-form'),
  apiKeyModalInput: document.getElementById('api-key-modal-input'),
  clearKeyBtn: document.getElementById('clear-key-btn'),
  
  // Dashboard Locked / Unlocked Cards
  generatorUnlockedCard: document.getElementById('generator-unlocked-card'),
  generatorLockedCard: document.getElementById('generator-locked-card'),
  dashboardApiKeyForm: document.getElementById('dashboard-api-key-form'),
  dashboardApiKeyInput: document.getElementById('dashboard-api-key-input'),
  toggleDashboardKeyVisibility: document.getElementById('toggle-dashboard-key-visibility'),
  
  // Dashboard / Generator
  generatorForm: document.getElementById('generator-form'),
  topicInput: document.getElementById('topic-input'),
  quickTags: document.querySelectorAll('.tag-btn'),
  numQuestionsSelect: document.getElementById('num-questions'),
  quizLanguageSelect: document.getElementById('quiz-language'),
  timerToggle: document.getElementById('timer-toggle'),
  generateBtn: document.getElementById('generate-btn'),
  
  // Stats
  statsTotalQuizzes: document.getElementById('stats-total-quizzes'),
  statsAvgScore: document.getElementById('stats-avg-score'),
  statsTotalCorrect: document.getElementById('stats-total-correct'),
  
  // History
  historyList: document.getElementById('history-list'),
  historyEmptyState: document.getElementById('history-empty-state'),
  importQuizBtn: document.getElementById('import-quiz-btn'),
  importFileInput: document.getElementById('import-file-input'),
  
  // Player
  quizTitleDisplay: document.getElementById('quiz-title-display'),
  quizPlayerDifficulty: document.getElementById('quiz-player-difficulty'),
  quizPlayerQCount: document.getElementById('quiz-player-q-count'),
  progressBarIndicator: document.getElementById('progress-bar-indicator'),
  timerContainer: document.getElementById('quiz-timer-container'),
  timerText: document.getElementById('timer-text'),
  timerBarFill: document.getElementById('timer-bar-fill'),
  questionIndexBadge: document.getElementById('question-index-badge'),
  questionTextDisplay: document.getElementById('question-text-display'),
  optionsContainer: document.getElementById('options-container'),
  quizPrevBtn: document.getElementById('quiz-prev-btn'),
  quizNextBtn: document.getElementById('quiz-next-btn'),
  
  // Results
  resultsRingProgress: document.getElementById('results-ring-progress'),
  resultsScorePercent: document.getElementById('results-score-percent'),
  resultsScoreFraction: document.getElementById('results-score-fraction'),
  resultsHeadline: document.getElementById('results-headline'),
  resultsDescription: document.getElementById('results-description'),
  resultsRetryBtn: document.getElementById('results-retry-btn'),
  resultsHomeBtn: document.getElementById('results-home-btn'),
  resultsExportBtn: document.getElementById('results-export-btn'),
  resultsReviewContainer: document.getElementById('results-review-container')
};

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
  // Initialize Lucide Icons
  lucide.createIcons();
  
  // Theme setup
  setupTheme();
  
  // Key Initialization & Initial Navigation
  updateApiStatusUI();
  updateGeneratorFormVisibility();
  showScreen('dashboard');
  renderStats();
  renderHistory();
  
  // Setup Event Listeners
  setupEventListeners();
});

// --- NAVIGATION & SCREENS ---
function showScreen(screenKey) {
  // Clear any active screen timers
  clearInterval(state.timerInterval);
  
  // Hide all screens
  Object.keys(els.screens).forEach(key => {
    els.screens[key].classList.remove('active');
    els.screens[key].classList.add('hide');
  });
  
  // Show target screen
  const targetScreen = els.screens[screenKey];
  if (targetScreen) {
    targetScreen.classList.remove('hide');
    // Force reflow for CSS transition
    void targetScreen.offsetWidth;
    targetScreen.classList.add('active');
  }
  
  // Refresh Lucide icons for dynamically showing content
  lucide.createIcons();
}

// --- THEME SETUP ---
function setupTheme() {
  const currentTheme = localStorage.getItem('auraquiz_theme') || 'dark';
  document.body.className = `${currentTheme}-theme`;
  updateThemeToggleIcon(currentTheme);
}

function toggleTheme() {
  const isDark = document.body.classList.contains('dark-theme');
  const newTheme = isDark ? 'light' : 'dark';
  document.body.className = `${newTheme}-theme`;
  localStorage.setItem('auraquiz_theme', newTheme);
  updateThemeToggleIcon(newTheme);
}

function updateThemeToggleIcon(theme) {
  // Wait for the icon update
  setTimeout(() => {
    lucide.createIcons();
  }, 50);
}

// --- API KEY MANAGEMENT & SECURITY ---
function updateApiStatusUI() {
  if (state.apiKey) {
    els.apiStatusBtn.className = 'api-status-badge key-set';
    els.apiStatusText.textContent = 'API Key Active';
  } else {
    els.apiStatusBtn.className = 'api-status-badge key-not-set';
    els.apiStatusText.textContent = 'Set API Key';
  }
}

function updateGeneratorFormVisibility() {
  if (state.apiKey) {
    els.generatorUnlockedCard.classList.remove('hide');
    els.generatorLockedCard.classList.add('hide');
  } else {
    els.generatorUnlockedCard.classList.add('hide');
    els.generatorLockedCard.classList.remove('hide');
  }
}

function cleanApiKey(rawKey) {
  if (!rawKey) return '';
  return rawKey.trim().replace(/^["']|["']$/g, '').trim();
}

function saveAndActivateKey(enteredKey) {
  const cleaned = cleanApiKey(enteredKey);
  if (!cleaned) return false;
  
  state.apiKey = cleaned;
  localStorage.setItem('auraquiz_apikey', cleaned);
  
  updateApiStatusUI();
  updateGeneratorFormVisibility();
  return true;
}

function handleApiKeyFormSubmit(e, isModal = false) {
  e.preventDefault();
  const inputEl = isModal ? els.apiKeyModalInput : els.dashboardApiKeyInput;
  const rawKey = inputEl.value;
  
  if (saveAndActivateKey(rawKey)) {
    inputEl.value = '';
    if (isModal) {
      closeApiModalDialog();
    }
  }
}

function openApiModalDialog() {
  els.apiKeyModalInput.value = state.apiKey;
  els.apiModal.classList.remove('hide');
}

function closeApiModalDialog() {
  els.apiModal.classList.add('hide');
}

function clearApiKey() {
  if (confirm("Are you sure you want to remove your API key? You won't be able to generate new quizzes.")) {
    state.apiKey = '';
    localStorage.removeItem('auraquiz_apikey');
    updateApiStatusUI();
    updateGeneratorFormVisibility();
    closeApiModalDialog();
  }
}

// --- EVENT LISTENERS REGISTRATION ---
function setupEventListeners() {
  // Theme and Modals
  els.themeToggleBtn.addEventListener('click', toggleTheme);
  els.apiStatusBtn.addEventListener('click', openApiModalDialog);
  els.closeApiModal.addEventListener('click', closeApiModalDialog);
  
  // Auth/Key forms
  els.dashboardApiKeyForm.addEventListener('submit', (e) => handleApiKeyFormSubmit(e, false));
  els.apiModalForm.addEventListener('submit', (e) => handleApiKeyFormSubmit(e, true));
  els.clearKeyBtn.addEventListener('click', clearApiKey);
  
  // Show / Hide Key
  els.toggleDashboardKeyVisibility.addEventListener('click', () => {
    const isPassword = els.dashboardApiKeyInput.type === 'password';
    els.dashboardApiKeyInput.type = isPassword ? 'text' : 'password';
    const icon = els.toggleDashboardKeyVisibility.querySelector('i');
    icon.setAttribute('data-lucide', isPassword ? 'eye-off' : 'eye');
    lucide.createIcons();
  });
  
  // Quick tags click handler
  els.quickTags.forEach(tag => {
    tag.addEventListener('click', () => {
      els.topicInput.value = tag.textContent;
      els.topicInput.focus();
    });
  });
  
  // Create Quiz form submission
  els.generatorForm.addEventListener('submit', handleGenerateQuiz);
  
  // Quiz Player Navigation
  els.quizPrevBtn.addEventListener('click', navigatePreviousQuestion);
  els.quizNextBtn.addEventListener('click', navigateNextQuestion);
  
  // Results screen actions
  els.resultsRetryBtn.addEventListener('click', retryQuiz);
  els.resultsHomeBtn.addEventListener('click', () => {
    renderStats();
    renderHistory();
    showScreen('dashboard');
  });
  els.resultsExportBtn.addEventListener('click', exportQuizData);
  
  // Import click trigger
  els.importQuizBtn.addEventListener('click', () => els.importFileInput.click());
  els.importFileInput.addEventListener('change', handleImportQuiz);
  
  // Dashboard API Key management link click handler
  const changeKeyLink = document.getElementById('change-key-link');
  if (changeKeyLink) {
    changeKeyLink.addEventListener('click', openApiModalDialog);
  }
}

// --- GEMINI QUIZ GENERATOR CORE ---
async function handleGenerateQuiz(e) {
  e.preventDefault();
  
  if (!state.apiKey) {
    alert("Please configure your Gemini API Key first.");
    openApiModalDialog();
    return;
  }
  
  const topic = els.topicInput.value.trim();
  const difficulty = document.querySelector('input[name="difficulty"]:checked').value;
  const numQuestions = parseInt(els.numQuestionsSelect.value, 10);
  const language = els.quizLanguageSelect.value;
  
  state.currentTopic = topic;
  state.currentDifficulty = difficulty;
  state.isTimerEnabled = els.timerToggle.checked;
  
  showScreen('loading');
  
  // Build system instruction and schema specifications
  const prompt = `Generate a high-quality interactive quiz on the topic: "${topic}". 
Difficulty level: ${difficulty}. 
Language: ${language}. 
Total number of questions: ${numQuestions}.

Strictly output a valid JSON document matching the requested JSON schema. Make sure options contain exactly 4 choices. Design questions that are educational, fun, and test varied aspects of the topic. The explanation field should clarify why the correct option is right, and explain why the other options are wrong to maximize learning.`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${state.apiKey}`;
  
  // Structured JSON response configuration
  const requestBody = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          description: { type: "STRING" },
          questions: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                questionText: { type: "STRING" },
                options: {
                  type: "ARRAY",
                  items: { type: "STRING" }
                },
                correctAnswerIndex: { type: "INTEGER" },
                explanation: { type: "STRING" }
              },
              required: ["questionText", "options", "correctAnswerIndex", "explanation"]
            }
          }
        },
        required: ["title", "description", "questions"]
      }
    }
  };
  
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody)
    });
    
    if (!response.ok) {
      throw new Error(`Gemini API Error: Status ${response.status}`);
    }
    
    const resultJson = await response.json();
    const quizText = resultJson.candidates[0].content.parts[0].text;
    const parsedQuiz = JSON.parse(quizText);
    
    // Validation of schema responses
    if (!parsedQuiz.title || !Array.isArray(parsedQuiz.questions) || parsedQuiz.questions.length === 0) {
      throw new Error("Generated quiz data does not contain expected structures.");
    }
    
    state.currentQuiz = parsedQuiz;
    
    // Clear generation input
    els.topicInput.value = '';
    
    // Start session
    startQuizSession(parsedQuiz);
  } catch (error) {
    console.error("Quiz generation failed:", error);
    alert(`Could not generate quiz. Error: ${error.message}\n\nPlease try again.`);
    showScreen('dashboard');
  }
}

// --- ACTIVE QUIZ SESSION CONTROLLER ---
function startQuizSession(quiz) {
  state.currentQuiz = quiz;
  state.currentQuestionIndex = 0;
  // Initialize user answers with null
  state.userAnswers = Array(quiz.questions.length).fill(null);
  
  // Set UI elements
  els.quizTitleDisplay.textContent = quiz.title;
  els.quizPlayerDifficulty.textContent = state.currentDifficulty;
  
  // Setup timer display
  if (state.isTimerEnabled) {
    els.timerContainer.classList.remove('hide');
  } else {
    els.timerContainer.classList.add('hide');
  }
  
  renderQuestion();
  showScreen('player');
}

function renderQuestion() {
  const quiz = state.currentQuiz;
  const qIndex = state.currentQuestionIndex;
  const question = quiz.questions[qIndex];
  
  // Progress elements
  els.quizPlayerQCount.textContent = `Question ${qIndex + 1} of ${quiz.questions.length}`;
  const progressPercent = ((qIndex + 1) / quiz.questions.length) * 100;
  els.progressBarIndicator.style.width = `${progressPercent}%`;
  
  // Question text
  els.questionIndexBadge.textContent = `Q${qIndex + 1}`;
  els.questionTextDisplay.textContent = question.questionText;
  
  // Options rendering
  els.optionsContainer.innerHTML = '';
  question.options.forEach((optionText, index) => {
    const isSelected = state.userAnswers[qIndex] === index;
    const optionLetter = String.fromCharCode(65 + index); // A, B, C, D...
    
    const optionBtn = document.createElement('button');
    optionBtn.className = `option-btn ${isSelected ? 'selected' : ''}`;
    optionBtn.innerHTML = `
      <span class="option-letter">${optionLetter}</span>
      <span class="option-content">${escapeHTML(optionText)}</span>
      <i data-lucide="${isSelected ? 'check-circle-2' : 'circle'}" class="option-status-icon"></i>
    `;
    
    optionBtn.addEventListener('click', () => selectOption(index));
    els.optionsContainer.appendChild(optionBtn);
  });
  
  // Navigation buttons
  els.quizPrevBtn.disabled = qIndex === 0;
  
  if (qIndex === quiz.questions.length - 1) {
    els.quizNextBtn.innerHTML = `<span>Submit Quiz</span> <i data-lucide="send"></i>`;
  } else {
    els.quizNextBtn.innerHTML = `<span>Next</span> <i data-lucide="chevron-right"></i>`;
  }
  
  lucide.createIcons();
  
  // Reset and start question timer
  if (state.isTimerEnabled) {
    startTimer();
  }
}

function selectOption(optionIndex) {
  const qIndex = state.currentQuestionIndex;
  state.userAnswers[qIndex] = optionIndex;
  
  // Re-render choices to reflect highlight
  const optionButtons = els.optionsContainer.querySelectorAll('.option-btn');
  optionButtons.forEach((btn, index) => {
    const isSelected = index === optionIndex;
    const letter = String.fromCharCode(65 + index);
    
    btn.className = `option-btn ${isSelected ? 'selected' : ''}`;
    const icon = btn.querySelector('.option-status-icon');
    icon.setAttribute('data-lucide', isSelected ? 'check-circle-2' : 'circle');
  });
  
  lucide.createIcons();
}

// Timer Logic
function startTimer() {
  clearInterval(state.timerInterval);
  
  state.timeRemaining = state.timerDuration;
  updateTimerUI();
  
  state.timerInterval = setInterval(() => {
    state.timeRemaining--;
    updateTimerUI();
    
    if (state.timeRemaining <= 0) {
      clearInterval(state.timerInterval);
      handleTimeOut();
    }
  }, 1000);
}

function updateTimerUI() {
  els.timerText.textContent = `${state.timeRemaining}s`;
  const percent = (state.timeRemaining / state.timerDuration) * 100;
  els.timerBarFill.style.width = `${percent}%`;
  
  if (state.timeRemaining <= 5) {
    els.timerBarFill.classList.add('danger');
  } else {
    els.timerBarFill.classList.remove('danger');
  }
}

function handleTimeOut() {
  // If time runs out, mark current answer as incorrect (-1) if not answered
  const qIndex = state.currentQuestionIndex;
  if (state.userAnswers[qIndex] === null) {
    state.userAnswers[qIndex] = -1; // -1 represents timeout / skipped
  }
  
  alert("Time's up! Let's move to the next question.");
  navigateNextQuestion();
}

function navigatePreviousQuestion() {
  if (state.currentQuestionIndex > 0) {
    state.currentQuestionIndex--;
    renderQuestion();
  }
}

function navigateNextQuestion() {
  clearInterval(state.timerInterval);
  
  const qIndex = state.currentQuestionIndex;
  
  // Warn if no option is selected (and not timed out)
  if (state.userAnswers[qIndex] === null) {
    const proceed = confirm("You haven't selected an option. Do you want to skip this question?");
    if (!proceed) {
      if (state.isTimerEnabled) startTimer();
      return;
    }
    state.userAnswers[qIndex] = -1; // marked skipped
  }
  
  if (state.currentQuestionIndex < state.currentQuiz.questions.length - 1) {
    state.currentQuestionIndex++;
    renderQuestion();
  } else {
    // Last question submitted
    submitQuiz();
  }
}

function submitQuiz() {
  clearInterval(state.timerInterval);
  
  const quiz = state.currentQuiz;
  const answers = state.userAnswers;
  
  // Calculate score
  let correctCount = 0;
  quiz.questions.forEach((q, idx) => {
    if (answers[idx] === q.correctAnswerIndex) {
      correctCount++;
    }
  });
  
  const percentage = Math.round((correctCount / quiz.questions.length) * 100);
  
  // Save to history list
  const historyItem = {
    id: Date.now().toString(),
    title: quiz.title,
    topic: state.currentTopic || quiz.title,
    difficulty: state.currentDifficulty || "Medium",
    numQuestions: quiz.questions.length,
    score: correctCount,
    questions: quiz.questions,
    userAnswers: answers,
    timestamp: new Date().toISOString()
  };
  
  state.quizHistory.unshift(historyItem);
  localStorage.setItem('auraquiz_history', JSON.stringify(state.quizHistory));
  
  // Render results
  renderResultsScreen(historyItem, percentage);
  showScreen('results');
}

// --- RESULTS DISPLAY ---
function renderResultsScreen(quizSession, scorePercent) {
  // Score details
  els.resultsScorePercent.textContent = `${scorePercent}%`;
  els.resultsScoreFraction.textContent = `${quizSession.score} / ${quizSession.numQuestions}`;
  
  // Verdict headlines based on score percentage
  let headline = "";
  let desc = "";
  if (scorePercent === 100) {
    headline = "Perfect Score!";
    desc = `Flawless achievement! You mastered every detail of the "${quizSession.title}" quiz.`;
  } else if (scorePercent >= 80) {
    headline = "Outstanding Job!";
    desc = `Excellent knowledge demonstrated in "${quizSession.title}". You have an impressive grasp of this topic!`;
  } else if (scorePercent >= 50) {
    headline = "Good Effort!";
    desc = `Solid attempt! Review the incorrect answers below to close your knowledge gaps on "${quizSession.title}".`;
  } else {
    headline = "Keep Learning!";
    desc = `Don't give up! Use the detailed review and explanations below to improve your understanding of "${quizSession.title}".`;
  }
  
  els.resultsHeadline.textContent = headline;
  els.resultsDescription.textContent = desc;
  
  // Animate the Radial SVG Progress Circle
  // Stroke perimeter = 2 * pi * r = 2 * 3.14159 * 50 = 314.159
  const dashOffset = 314.159 - (scorePercent / 100) * 314.159;
  els.resultsRingProgress.style.strokeDasharray = "314.159";
  els.resultsRingProgress.style.strokeDashoffset = "314.159";
  
  // Force a tiny timeout to animate
  setTimeout(() => {
    els.resultsRingProgress.style.strokeDashoffset = dashOffset;
  }, 100);
  
  // Render accordion items for detailed review
  renderDetailedReview(quizSession);
}

function renderDetailedReview(session) {
  els.resultsReviewContainer.innerHTML = '';
  
  session.questions.forEach((q, qIdx) => {
    const userAnswerIndex = session.userAnswers[qIdx];
    const isCorrect = userAnswerIndex === q.correctAnswerIndex;
    
    const accordionItem = document.createElement('div');
    accordionItem.className = 'review-item';
    
    const summaryHtml = `
      <div class="review-summary">
        <div class="review-summary-left">
          <div class="review-status-indicator ${isCorrect ? 'correct' : 'incorrect'}">
            <i data-lucide="${isCorrect ? 'check' : 'x'}"></i>
          </div>
          <span class="review-question-title">${escapeHTML(q.questionText)}</span>
        </div>
        <i data-lucide="chevron-down" class="review-toggle-icon"></i>
      </div>
    `;
    
    // Build static list of choices indicating selected/correct choices
    let choicesHtml = '';
    q.options.forEach((optText, optIdx) => {
      const optLetter = String.fromCharCode(65 + optIdx);
      let choiceClass = '';
      
      if (optIdx === q.correctAnswerIndex) {
        choiceClass = 'choice-correct';
      } else if (optIdx === userAnswerIndex) {
        choiceClass = 'choice-user-incorrect';
      }
      
      choicesHtml += `
        <div class="review-choice ${choiceClass}">
          <span class="review-choice-badge">${optLetter}</span>
          <span>${escapeHTML(optText)}</span>
        </div>
      `;
    });
    
    const detailsHtml = `
      <div class="review-details">
        <div class="review-details-inner">
          <div class="review-choices">
            ${choicesHtml}
          </div>
          <div class="review-explanation">
            <div class="explanation-title">
              <i data-lucide="info"></i>
              <span>Gemini Explanation</span>
            </div>
            <div class="explanation-content">${escapeHTML(q.explanation)}</div>
          </div>
        </div>
      </div>
    `;
    
    accordionItem.innerHTML = summaryHtml + detailsHtml;
    
    // Add slide toggle listener
    const summary = accordionItem.querySelector('.review-summary');
    const details = accordionItem.querySelector('.review-details');
    summary.addEventListener('click', () => {
      const isExpanded = accordionItem.classList.toggle('expanded');
      
      if (isExpanded) {
        details.style.maxHeight = `${details.scrollHeight}px`;
      } else {
        details.style.maxHeight = '0px';
      }
    });
    
    els.resultsReviewContainer.appendChild(accordionItem);
  });
  
  lucide.createIcons();
}

function retryQuiz() {
  if (state.currentQuiz) {
    startQuizSession(state.currentQuiz);
  }
}

// --- STATS & HISTORY RENDERERS ---
function renderStats() {
  const history = state.quizHistory;
  const total = history.length;
  
  els.statsTotalQuizzes.textContent = total;
  
  if (total === 0) {
    els.statsAvgScore.textContent = '0%';
    els.statsTotalCorrect.textContent = '0';
    return;
  }
  
  let totalQuestions = 0;
  let correctAnswers = 0;
  
  history.forEach(session => {
    totalQuestions += session.numQuestions;
    correctAnswers += session.score;
  });
  
  els.statsTotalCorrect.textContent = correctAnswers;
  const avg = Math.round((correctAnswers / totalQuestions) * 100);
  els.statsAvgScore.textContent = `${avg}%`;
}

function renderHistory() {
  const history = state.quizHistory;
  
  if (history.length === 0) {
    els.historyEmptyState.classList.remove('hide');
    els.historyList.classList.add('hide');
    return;
  }
  
  els.historyEmptyState.classList.add('hide');
  els.historyList.classList.remove('hide');
  els.historyList.innerHTML = '';
  
  history.forEach((session) => {
    const itemEl = document.createElement('div');
    itemEl.className = 'history-item';
    
    const formattedDate = new Date(session.timestamp).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
    
    const diffClass = session.difficulty.toLowerCase();
    
    itemEl.innerHTML = `
      <div class="history-info">
        <span class="history-topic">${escapeHTML(session.topic)}</span>
        <div class="history-meta">
          <span class="history-badge ${diffClass}">${session.difficulty}</span>
          <span class="dot-separator"></span>
          <span>${formattedDate}</span>
          <span class="dot-separator"></span>
          <span>${session.numQuestions} Qs</span>
        </div>
      </div>
      <div class="history-actions">
        <span class="history-score">${session.score}/${session.numQuestions}</span>
        <button class="icon-btn replay-btn" title="Replay Quiz">
          <i data-lucide="rotate-ccw"></i>
        </button>
        <button class="icon-btn review-btn" title="Review Results">
          <i data-lucide="eye"></i>
        </button>
        <button class="icon-btn delete-btn" title="Delete Quiz" style="color:var(--error);">
          <i data-lucide="trash-2"></i>
        </button>
      </div>
    `;
    
    // Add Event Listeners for actions
    itemEl.querySelector('.replay-btn').addEventListener('click', () => {
      // Re-initialize this quiz
      state.currentTopic = session.topic;
      state.currentDifficulty = session.difficulty;
      startQuizSession({
        title: session.title,
        description: "",
        questions: session.questions
      });
    });
    
    itemEl.querySelector('.review-btn').addEventListener('click', () => {
      state.currentQuiz = {
        title: session.title,
        questions: session.questions
      };
      state.userAnswers = session.userAnswers;
      const pct = Math.round((session.score / session.numQuestions) * 100);
      renderResultsScreen(session, pct);
      showScreen('results');
    });
    
    itemEl.querySelector('.delete-btn').addEventListener('click', () => {
      if (confirm(`Delete quiz history for "${session.topic}"?`)) {
        state.quizHistory = state.quizHistory.filter(item => item.id !== session.id);
        localStorage.setItem('auraquiz_history', JSON.stringify(state.quizHistory));
        renderStats();
        renderHistory();
      }
    });
    
    els.historyList.appendChild(itemEl);
  });
  
  lucide.createIcons();
}

// --- EXPORT & IMPORT UTILITIES ---
function exportQuizData() {
  if (!state.currentQuiz) return;
  
  // Export active result / quiz details
  const payload = {
    auraquiz_export: true,
    version: "1.0",
    title: state.currentQuiz.title,
    topic: state.currentTopic,
    difficulty: state.currentDifficulty,
    questions: state.currentQuiz.questions,
    // Include user answers if exporting from Results Screen
    userAnswers: state.userAnswers,
    score: state.userAnswers.reduce((acc, current, idx) => {
      return acc + (current === state.currentQuiz.questions[idx].correctAnswerIndex ? 1 : 0);
    }, 0),
    timestamp: new Date().toISOString()
  };
  
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(payload, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute("href", dataStr);
  
  const sanitizedTitle = payload.title.toLowerCase().replace(/[^a-z0-9]/g, "_");
  downloadAnchor.setAttribute("download", `auraquiz_${sanitizedTitle}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

function handleImportQuiz(e) {
  const file = e.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = function(event) {
    try {
      const quizData = JSON.parse(event.target.result);
      
      // Validation of quiz import format
      if (!quizData.auraquiz_export || !quizData.title || !Array.isArray(quizData.questions)) {
        throw new Error("Invalid AuraQuiz format. Only valid AuraQuiz export JSON files are accepted.");
      }
      
      // Inject imported quiz session into history
      const historyItem = {
        id: Date.now().toString(),
        title: quizData.title,
        topic: quizData.topic || quizData.title,
        difficulty: quizData.difficulty || "Medium",
        numQuestions: quizData.questions.length,
        score: quizData.score !== undefined ? quizData.score : 0,
        questions: quizData.questions,
        userAnswers: quizData.userAnswers || Array(quizData.questions.length).fill(-1),
        timestamp: quizData.timestamp || new Date().toISOString()
      };
      
      state.quizHistory.unshift(historyItem);
      localStorage.setItem('auraquiz_history', JSON.stringify(state.quizHistory));
      
      // Clear target files so import can trigger again for same file
      els.importFileInput.value = '';
      
      alert(`Imported quiz "${quizData.title}" successfully!`);
      
      renderStats();
      renderHistory();
    } catch (err) {
      alert(`Failed to import: ${err.message}`);
    }
  };
  reader.readAsText(file);
}

// --- HELPER UTILITIES ---
function escapeHTML(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

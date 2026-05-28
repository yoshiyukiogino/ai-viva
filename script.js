const questions = [
  {
    text: "人工知能を医療現場に導入する際の利点と課題を説明してください。",
    timeLimitSeconds: 60
  },
  {
    text: "クラウドコンピューティングの代表的なサービスモデルを3つ挙げて違いを述べてください。",
    timeLimitSeconds: 90
  },
  {
    text: "データベースの正規化が必要となる理由を具体例とともに説明してください。",
    timeLimitSeconds: 75
  }
];

const questionText = document.getElementById("questionText");
const timerText = document.getElementById("timerText");
const answerText = document.getElementById("answerText");
const questionEditor = document.getElementById("questionEditor");
const timeLimitEditor = document.getElementById("timeLimitEditor");
const statusText = document.getElementById("statusText");
const supportText = document.getElementById("supportText");
const submissionResult = document.getElementById("submissionResult");
const startButton = document.getElementById("startButton");
const stopButton = document.getElementById("stopButton");
const submitButton = document.getElementById("submitButton");
const clearButton = document.getElementById("clearButton");
const nextQuestionButton = document.getElementById("nextQuestionButton");
const saveQuestionButton = document.getElementById("saveQuestionButton");

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

let currentQuestionIndex = 0;
let recognition = null;
let isRecording = false;
let finalTranscript = "";
let remainingSeconds = questions[0].timeLimitSeconds;
let timerId = null;
let hasSubmittedCurrentAnswer = false;

function formatSeconds(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function updateTimerDisplay() {
  timerText.textContent = `${formatSeconds(remainingSeconds)} / ${questions[currentQuestionIndex].timeLimitSeconds}秒`;

  if (remainingSeconds <= 10) {
    timerText.style.color = "#be123c";
    return;
  }

  timerText.style.color = "var(--text-main)";
}

function resetTimer() {
  clearInterval(timerId);
  timerId = null;
  remainingSeconds = questions[currentQuestionIndex].timeLimitSeconds;
  updateTimerDisplay();
}

function loadQuestionEditor() {
  questionEditor.value = questions[currentQuestionIndex].text;
  timeLimitEditor.value = questions[currentQuestionIndex].timeLimitSeconds;
}

function resetCurrentAnswerState() {
  finalTranscript = "";
  answerText.value = "";
  submissionResult.textContent = "まだ提出されていません。";
  hasSubmittedCurrentAnswer = false;
}

function buildSubmissionSummary(reason) {
  const answer = answerText.value.trim() || "回答なし";
  return [
    `問題: ${questions[currentQuestionIndex].text}`,
    `制限時間: ${questions[currentQuestionIndex].timeLimitSeconds}秒`,
    `回答: ${answer}`,
    `提出時刻: ${new Date().toLocaleString("ja-JP")}`,
    `残り時間: ${formatSeconds(remainingSeconds)}`,
    `提出種別: ${reason}`
  ].join("\n\n");
}

function submitCurrentAnswer(reason) {
  submissionResult.textContent = buildSubmissionSummary(reason);
  hasSubmittedCurrentAnswer = true;
  setStatus(reason === "自動提出" ? "時間切れで自動提出しました" : "提出済み");
}

function handleTimeUp() {
  clearInterval(timerId);
  timerId = null;
  remainingSeconds = 0;
  updateTimerDisplay();

  if (recognition && isRecording) {
    recognition.stop();
  }

  if (!hasSubmittedCurrentAnswer) {
    submitCurrentAnswer("自動提出");
  }
}

function startTimer() {
  clearInterval(timerId);
  timerId = window.setInterval(() => {
    remainingSeconds -= 1;
    updateTimerDisplay();

    if (remainingSeconds <= 0) {
      handleTimeUp();
    }
  }, 1000);
}

function setQuestion(index) {
  questionText.textContent = questions[index].text;
  resetTimer();
  loadQuestionEditor();
}

function setStatus(message, tone = "idle") {
  statusText.textContent = message;

  if (tone === "recording") {
    statusText.style.background = "#fff1f2";
    statusText.style.color = "#be123c";
    return;
  }

  if (tone === "warning") {
    statusText.style.background = "#fff7ed";
    statusText.style.color = "#c2410c";
    return;
  }

  statusText.style.background = "#e8f7ef";
  statusText.style.color = "#166534";
}

function syncAnswerField(liveTranscript = "") {
  const content = [finalTranscript.trim(), liveTranscript.trim()]
    .filter(Boolean)
    .join(" ");
  answerText.value = content;
}

function setupRecognition() {
  if (!SpeechRecognition) {
    setStatus("音声認識非対応", "warning");
    supportText.textContent =
      "このブラウザは音声認識 API に対応していません。Chrome 最新版などでお試しください。";
    startButton.disabled = true;
    stopButton.disabled = true;
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = "ja-JP";
  recognition.interimResults = true;
  recognition.continuous = true;

  recognition.onstart = () => {
    isRecording = true;
    startButton.disabled = true;
    stopButton.disabled = false;
    setStatus("録音中", "recording");
    startTimer();
  };

  recognition.onresult = (event) => {
    let liveTranscript = "";

    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const transcript = event.results[i][0].transcript;

      if (event.results[i].isFinal) {
        finalTranscript += `${transcript} `;
      } else {
        liveTranscript += transcript;
      }
    }

    syncAnswerField(liveTranscript);
  };

  recognition.onerror = (event) => {
    clearInterval(timerId);
    timerId = null;
    setStatus(`認識エラー: ${event.error}`, "warning");
    isRecording = false;
    startButton.disabled = false;
    stopButton.disabled = true;
  };

  recognition.onend = () => {
    clearInterval(timerId);
    timerId = null;
    isRecording = false;
    startButton.disabled = false;
    stopButton.disabled = true;
    if (remainingSeconds > 0) {
      setStatus("待機中");
    }
    syncAnswerField();
  };
}

startButton.addEventListener("click", () => {
  if (!recognition || isRecording || remainingSeconds <= 0) {
    if (remainingSeconds <= 0) {
      setStatus("次の問題に進むか、問題を切り替えてください", "warning");
    }
    return;
  }

  finalTranscript = answerText.value.trim();
  recognition.start();
});

stopButton.addEventListener("click", () => {
  if (!recognition || !isRecording) {
    return;
  }

  recognition.stop();
});

submitButton.addEventListener("click", () => {
  const answer = answerText.value.trim();

  if (!answer) {
    setStatus("回答を入力してから提出してください", "warning");
    return;
  }

  submitCurrentAnswer("手動提出");
});

clearButton.addEventListener("click", () => {
  resetCurrentAnswerState();
  resetTimer();
  setStatus("待機中");
});

nextQuestionButton.addEventListener("click", () => {
  currentQuestionIndex = (currentQuestionIndex + 1) % questions.length;
  resetCurrentAnswerState();
  setQuestion(currentQuestionIndex);
  setStatus("問題を切り替えました");
});

saveQuestionButton.addEventListener("click", () => {
  const updatedText = questionEditor.value.trim();
  const updatedTimeLimit = Number.parseInt(timeLimitEditor.value, 10);

  if (!updatedText) {
    setStatus("設問文を入力してください", "warning");
    return;
  }

  if (Number.isNaN(updatedTimeLimit) || updatedTimeLimit < 10) {
    setStatus("制限時間は10秒以上で入力してください", "warning");
    return;
  }

  questions[currentQuestionIndex] = {
    text: updatedText,
    timeLimitSeconds: updatedTimeLimit
  };

  questionText.textContent = updatedText;
  resetCurrentAnswerState();
  resetTimer();
  setStatus("問題設定を保存しました");
});

setQuestion(currentQuestionIndex);
setupRecognition();

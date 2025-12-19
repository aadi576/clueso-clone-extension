document.addEventListener('DOMContentLoaded', () => {
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');
  const status = document.getElementById('status');

  chrome.runtime.sendMessage({ action: 'getStatus' }, (response) => {
    updateUI(response?.isRecording || false);
  });

  startBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({
      action: 'startRecording',
      options: { includeAudio: true }
    }, () => {
      updateUI(true);
    });
  });

  stopBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ action: 'stopRecording' }, () => {
      updateUI(false);
      status.textContent = 'Processing recording...';
    });
  });

  function updateUI(isRecording) {
    if (isRecording) {
      startBtn.classList.add('disabled');
      startBtn.disabled = true;
      stopBtn.classList.remove('disabled');
      stopBtn.disabled = false;
      status.textContent = '🔴 Recording in progress';
      status.style.background = '#FEE2E2';
    } else {
      startBtn.classList.remove('disabled');
      startBtn.disabled = false;
      stopBtn.classList.add('disabled');
      stopBtn.disabled = true;
      status.textContent = 'Ready to record';
      status.style.background = '#F3F4F6';
    }
  }
});
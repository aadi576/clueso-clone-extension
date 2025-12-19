let isTracking = false;
let clickOverlay = null;

// Listen for messages from background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'recordingStarted') {
    showRecordingIndicator();
  } else if (request.action === 'recordingStopped') {
    hideRecordingIndicator();
  } else if (request.action === 'startClickTracking') {
    startClickTracking();
  } else if (request.action === 'stopClickTracking') {
    stopClickTracking();
  }
});

function showRecordingIndicator() {
  const indicator = document.createElement('div');
  indicator.id = 'clueso-recording-indicator';
  indicator.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: #EF4444;
    color: white;
    padding: 12px 20px;
    border-radius: 8px;
    z-index: 10000;
    font-family: system-ui;
    font-size: 14px;
    font-weight: 600;
    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
    display: flex;
    align-items: center;
    gap: 8px;
  `;
  indicator.innerHTML = `
    <div style="width: 8px; height: 8px; background: white; border-radius: 50%; animation: pulse 1.5s ease-in-out infinite;"></div>
    Recording...
  `;

  // Add animation
  const style = document.createElement('style');
  style.textContent = `
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }
  `;
  document.head.appendChild(style);

  document.body.appendChild(indicator);
}

function hideRecordingIndicator() {
  const indicator = document.getElementById('clueso-recording-indicator');
  if (indicator) {
    indicator.remove();
  }
}

function startClickTracking() {
  isTracking = true;
  document.addEventListener('click', captureClick, true);
}

function stopClickTracking() {
  isTracking = false;
  document.removeEventListener('click', captureClick, true);
}

function captureClick(e) {
  if (!isTracking) return;

  // Show zoom effect
  showZoomEffect(e.clientX, e.clientY);

  // Notify background to capture screenshot
  chrome.runtime.sendMessage({
    action: 'captureScreenshot',
    position: { x: e.clientX, y: e.clientY }
  });
}

function showZoomEffect(x, y) {
  const zoom = document.createElement('div');
  zoom.style.cssText = `
    position: fixed;
    left: ${x - 50}px;
    top: ${y - 50}px;
    width: 100px;
    height: 100px;
    border: 3px solid #3B82F6;
    border-radius: 50%;
    pointer-events: none;
    z-index: 10000;
    animation: zoomPulse 0.6s ease-out;
  `;

  const style = document.createElement('style');
  style.textContent = `
    @keyframes zoomPulse {
      0% { transform: scale(0.5); opacity: 1; }
      100% { transform: scale(1.5); opacity: 0; }
    }
  `;
  document.head.appendChild(style);

  document.body.appendChild(zoom);
  setTimeout(() => zoom.remove(), 600);
}

let isRecording = false;
let mediaRecorder = null;
let recordedChunks = [];
let screenshots = [];

// Listen for messages from popup/content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'startRecording') {
    startRecording(request.options);
    sendResponse({ status: 'started' });
  } else if (request.action === 'stopRecording') {
    stopRecording();
    sendResponse({ status: 'stopped' });
  } else if (request.action === 'getStatus') {
    sendResponse({ isRecording, screenshotCount: screenshots.length });
  }
  return true;
});

async function startRecording(options) {
  try {
    // Request screen capture
    const streamId = await new Promise((resolve, reject) => {
      chrome.desktopCapture.chooseDesktopMedia(
        ['screen', 'window', 'tab'],
        (id) => id ? resolve(id) : reject('User cancelled')
      );
    });

    // Get media stream
    const constraints = {
      audio: options.includeAudio !== false,
      video: {
        mandatory: {
          chromeMediaSource: 'desktop',
          chromeMediaSourceId: streamId,
          maxWidth: 1920,
          maxHeight: 1080
        }
      }
    };

    const stream = await navigator.mediaDevices.getUserMedia(constraints);

    // Initialize MediaRecorder
    mediaRecorder = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp9'
    });

    recordedChunks = [];
    screenshots = [];

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        recordedChunks.push(e.data);
      }
    };

    mediaRecorder.onstop = async () => {
      const blob = new Blob(recordedChunks, { type: 'video/webm' });
      await processRecording(blob);
    };

    mediaRecorder.start(1000); // Capture every second
    isRecording = true;

    // Start screenshot capture
    startScreenshotCapture();

    // Notify all tabs
    chrome.tabs.query({}, (tabs) => {
      tabs.forEach((tab) => {
        chrome.tabs.sendMessage(tab.id, { action: 'recordingStarted' });
      });
    });
  } catch (err) {
    console.error('Failed to start recording:', err);
  }
}

function stopRecording() {
  if (mediaRecorder && isRecording) {
    mediaRecorder.stop();
    mediaRecorder.stream.getTracks().forEach(track => track.stop());
    isRecording = false;

    // Stop screenshot capture
    stopScreenshotCapture();

    // Notify all tabs
    chrome.tabs.query({}, (tabs) => {
      tabs.forEach((tab) => {
        chrome.tabs.sendMessage(tab.id, { action: 'recordingStopped' });
      });
    });
  }
}

// Screenshot capture on clicks
let screenshotInterval;

function startScreenshotCapture() {
  // Capture on user interactions
  chrome.tabs.query({ active: true }, (tabs) => {
    if (tabs[0]) {
      chrome.tabs.sendMessage(tabs[0].id, { action: 'startClickTracking' });
    }
  });
}

function stopScreenshotCapture() {
  chrome.tabs.query({ active: true }, (tabs) => {
    if (tabs[0]) {
      chrome.tabs.sendMessage(tabs[0].id, { action: 'stopClickTracking' });
    }
  });
}

async function captureScreenshot(clickPosition) {
  try {
    const screenshot = await chrome.tabs.captureVisibleTab(null, {
      format: 'png'
    });

    screenshots.push({
      timestamp: Date.now(),
      dataUrl: screenshot,
      clickPosition
    });
  } catch (err) {
    console.error('Screenshot failed:', err);
  }
}

async function processRecording(videoBlob) {
  // Convert blob to base64 or upload to server
  const reader = new FileReader();
  reader.onloadend = async () => {
    const base64Video = reader.result.split(',')[1];

    // Upload to backend
    try {
      const response = await fetch('https://api.clueso.io/upload/video', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await getAuthToken()}`
        },
        body: JSON.stringify({
          video: base64Video,
          screenshots: screenshots.map(s => s.dataUrl),
          metadata: {
            duration: recordedChunks.length,
            screenshotCount: screenshots.length
          }
        })
      });

      const result = await response.json();

      // Open editor with the new project
      chrome.tabs.create({
        url: `https://web.clueso.io/editor/${result.projectId}`
      });
    } catch (err) {
      console.error('Upload failed:', err);
    }
  };

  reader.readAsDataURL(videoBlob);
}

async function getAuthToken() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['authToken'], (result) => {
      resolve(result.authToken);
    });
  });
}



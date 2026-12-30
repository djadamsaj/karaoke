const canvas = document.getElementById("karaokeCanvas");
const ctx = canvas.getContext("2d");

let audioCtx, audioEl, analyser, dataArray, destNode, mediaRecorder;
let lyrics = [], micStream = null, recordedChunks = [];

document.getElementById("lrcFile").addEventListener("change", async (e) => {
    const text = await e.target.files[0].text();
    lyrics = text.split("\n").map(line => {
        const m = line.match(/\[(\d+):(\d+(?:\.\d+)?)\](.*)/);
        return m ? { time: parseInt(m[1]) * 60 + parseFloat(m[2]), text: m[3].trim() } : null;
    }).filter(Boolean);
});

async function startKaraoke() {
    const file = document.getElementById("audioFile").files[0];
    if (!file) return alert("Select the instrumental audio file first.");

    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    audioEl = new Audio(URL.createObjectURL(file));
    
    const track = audioCtx.createMediaElementSource(audioEl);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128;
    dataArray = new Uint8Array(analyser.frequencyBinCount);

    destNode = audioCtx.createMediaStreamDestination();
    track.connect(analyser);
    analyser.connect(audioCtx.destination);
    analyser.connect(destNode);

    audioEl.play();
    renderFrame();
}

async function enableLiveMic() {
    if (!audioCtx) return alert("Start playback first.");
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const micSource = audioCtx.createMediaStreamSource(micStream);

    // Simple vocal slapback echo
    const delay = audioCtx.createDelay();
    delay.delayTime.value = 0.18;
    const feedback = audioCtx.createGain();
    feedback.gain.value = 0.25;

    delay.connect(feedback);
    feedback.connect(delay);

    micSource.connect(audioCtx.destination);
    micSource.connect(delay);
    delay.connect(audioCtx.destination);
    micSource.connect(destNode);
}

function renderFrame() {
    requestAnimationFrame(renderFrame);
    ctx.fillStyle = "#050508";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw audio frequency bars
    analyser.getByteFrequencyData(dataArray);
    const barW = canvas.width / dataArray.length;
    dataArray.forEach((val, i) => {
        ctx.fillStyle = "#ff2a85";
        ctx.fillRect(i * barW, canvas.height - val * 1.4, barW - 4, val * 1.4);
    });

    // Find & draw active lyric line
    const now = audioEl ? audioEl.currentTime : 0;
    let idx = lyrics.findLastIndex(l => now >= l.time);
    const currentLine = idx >= 0 ? lyrics[idx].text : "♪ Instrumental ♪";
    const nextLine = lyrics[idx + 1] ? lyrics[idx + 1].text : "";

    ctx.textAlign = "center";
    ctx.fillStyle = "#00f5d4";
    ctx.font = "bold 54px sans-serif";
    ctx.fillText(currentLine, canvas.width / 2, canvas.height / 2 - 20);

    ctx.fillStyle = "#888888";
    ctx.font = "34px sans-serif";
    ctx.fillText(nextLine, canvas.width / 2, canvas.height / 2 + 50);
}

function recordVideo() {
    if (!destNode) return alert("Play the track first to capture video + audio.");
    const canvasStream = canvas.captureStream(30);
    const combined = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...destNode.stream.getAudioTracks()
    ]);

    mediaRecorder = new MediaRecorder(combined, { mimeType: "video/webm" });
    mediaRecorder.ondataavailable = e => recordedChunks.push(e.data);
    mediaRecorder.onstop = () => {
        const blob = new Blob(recordedChunks, { type: "video/webm" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "karaoke-video.webm";
        a.click();
    };
    mediaRecorder.start();
    audioEl.onended = () => mediaRecorder.stop();
    alert("Recording started! Video will auto-download when the song ends.");
}

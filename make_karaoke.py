import os
import subprocess
import whisper

def build_karaoke_assets(song_path, output_dir="karaoke_build"):
    os.makedirs(output_dir, exist_ok=True)
    base_name = os.path.splitext(os.path.basename(song_path))[0]

    # 1. Strip vocals using Demucs (--two-stems=vocals creates vocals.wav + no_vocals.wav)
    print("Separating instrumental track with Demucs AI...")
    subprocess.run([
        "demucs", "--two-stems=vocals", "-o", output_dir, song_path
    ], check=True)

    instrumental_path = os.path.join(output_dir, "htdemucs", base_name, "no_vocals.wav")

    # 2. Generate timestamped LRC lyrics using Whisper
    print("Transcribing and syncing lyrics with Whisper AI...")
    model = whisper.load_model("base")
    result = model.transcribe(song_path)

    lrc_path = os.path.join(output_dir, f"{base_name}.lrc")
    with open(lrc_path, "w", encoding="utf-8") as f:
        for seg in result["segments"]:
            mins = int(seg["start"] // 60)
            secs = seg["start"] % 60
            f.write(f"[{mins:02d}:{secs:05.2f}] {seg['text'].strip()}\n")

    print(f"Done!\nInstrumental: {instrumental_path}\nSynced Lyrics: {lrc_path}")

if __name__ == "__main__":
    build_karaoke_assets("song.mp3")

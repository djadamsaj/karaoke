#!/bin/bash
pip install demucs openai-whisper torch torchaudio
python make_karaoke.py
python -m http.server 8000

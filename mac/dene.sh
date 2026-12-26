#!/bin/bash
# Uygulamayı açar, çöküp çökmediğine bakar, ekranı fotoğraflar.
cd "$(dirname "$0")/cikti"
defaults write io.github.melik3kara.kitapligim acildi -bool true
open "dmg/Kitaplığım.app"; sleep 14
pgrep -x Kitapligim || { echo "Uygulama açılmadı"; exit 1; }
screencapture -x raf.png || true
open "dmg/Kitaplığım.app"; sleep 10; screencapture -x kitaplik.png || true
pgrep -x Kitapligim || { echo "Uygulama çöktü"; exit 1; }
ls -la *.png || true

#!/bin/bash
# Uygulamayı açar, fareyle dener, çöküp çökmediğine bakar, ekranı fotoğraflar. Yalnızca derleme makinesi için.
cd "$(dirname "$0")/cikti"; swiftc ../fare.swift -o fare
osascript -e 'tell application "System Events" to tell every desktop to set picture to "/System/Library/CoreServices/DefaultDesktop.heic"' || true
defaults write io.github.melik3kara.kitapligim acildi -bool true
open "dmg/Kitaplığım.app"; sleep 10
pgrep -x Kitapligim || { echo "Uygulama açılmadı"; exit 1; }
./fare 455 460; sleep 1.5; screencapture -x 1-yaklas.png
./fare 830 330 surukle; sleep 1.5; screencapture -x 2-surukle.png
./fare 295 340 tik; sleep 9; screencapture -x 3-ac.png
pgrep -x Kitapligim || { echo "Uygulama çöktü"; exit 1; }

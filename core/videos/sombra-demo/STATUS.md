# sombra-demo - A Sombra Parental, 2-min demo

- Story: "Se o seu pai pedir desculpas pela primeira vez... NÃO ACEITE" (original; rules format modelled on knowledge/references/lullorin)
- Voice: Kokoro pm_alex, pt-BR, speed 0.9 (Whisper transcript matches the script; "nem uma vez" heard as "nenhuma vez")
- Audio: build.py -> public/videos/sombra-demo/mix.wav (-16 LUFS, TP -1.5), SFX from audio-lib/horror on key words
- Picture: src/sombra/SombraDemo.tsx (composition SombraDemo, 1920x1080, 30 fps, ~122.5 s)
- Rebuild: python videos/sombra-demo/build.py && npx tsc --noEmit && npx remotion render src/index.ts SombraDemo out/sombra-demo.mp4

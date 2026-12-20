# Voice Trainer

Desktop voice training app (Electron): live pitch, resonance and vocal weight against your own baseline, guided exercises, recordings, session history, an always-on-top overlay, and a shared room scoreboard.

## Download

Get `Voice.Trainer-win64.zip` from [Releases](../../releases), unzip it, and run `Voice Trainer.exe`. The app isn't code-signed, so the first time Windows shows "Windows protected your PC": click **More info → Run anyway**.

## Scoreboard rooms

On the **Together** tab, create a room and send the code to friends, or join with a code. Scores are encrypted with the room code and sent through public MQTT brokers (HiveMQ and EMQX); audio, recordings and pitch values stay on your computer.

## Build

```
cd app
npm install
npm start          # run from source
npm run package    # writes dist/Voice Trainer-win32-x64
```

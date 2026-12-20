# Voice Trainer

Desktop voice training app (Electron): live pitch, resonance and vocal weight against your own baseline, guided exercises, recordings, session history, an always-on-top overlay, and a shared room scoreboard with live pitch traces.

## Download

Get **Voice-Trainer-Setup-x.y.z.exe** from the [latest release](../../releases/latest) and run it. It installs for your Windows user (no admin needed) and adds Start menu and desktop shortcuts. The app isn't code-signed, so Windows may show "Windows protected your PC" the first time: click **More info → Run anyway**.

Installed copies update themselves: on launch (and every few hours) the app checks GitHub Releases, downloads a newer version in the background, and shows **Restart to update**. History → Version has **Check for updates**.

A portable zip is also attached to each release; it doesn't update itself.

## Scoreboard rooms

On the **Together** tab, create a room and send the code to friends, or join with a code. The Live pitch graph shows everyone's pitch line as they practise; the scoreboard ranks time in target this week. Everything is encrypted with the room code and sent through public MQTT brokers (HiveMQ and EMQX). Pitch is only shared while **Share my live pitch** is on; audio and recordings stay on your computer.

## Build

```
cd app
npm install
npm start          # run from source
npm run dist       # installer, zip and latest.yml in ../dist
```

## Releasing

Bump `version` in app/package.json, run `npm run dist`, then attach these from dist/ to a new GitHub release tagged `v<version>`: the Setup .exe, its .blockmap, latest.yml and the zip. Installed copies pick it up from latest.yml.

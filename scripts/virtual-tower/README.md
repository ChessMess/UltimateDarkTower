# Virtual tower for the Android emulator

Runs the official app against a fake tower, with no tower, phone or Bluetooth hardware. The Android emulator has a
virtual Bluetooth radio, and [Bumble](https://google.github.io/bumble/platforms/android.html) joins it as the tower.

This stands in for the tower only. It is not connected to the digital table or the relay: it answers the app and logs
each command.

## Tested with

Windows 11, Android Emulator 36.6.11, Android 16 (API 36) x86_64 images (`google_apis_playstore`, with the app
installed from the Play Store, and `google_apis`), Pixel 6 profile, app 1.3.9, Python 3.12. The app connected, passed the firmware check, calibrated, started a one-player cooperative game, and a
skull drop was counted once and ended the turn. Seals, battles, dungeons and full games are untested, as are other
operating systems.

## Run

1. Create an Android 16 emulator with a Play Store image, start it, sign in to the Play Store and install
   "Return to Dark Tower". Allow it to find nearby devices when it asks.

       emulator -avd <name> -packet-streamer-endpoint default

2. In this folder:

       python -m venv .venv
       .venv/Scripts/pip install -r requirements.txt    # .venv/bin/pip outside Windows
       .venv/Scripts/python virtual_tower.py

3. Start a new game in the app.

To drop a skull, create a file named `drop-skull` in this folder. The count goes up with each drop, and the app's
state and reset commands can change it.

## Things that took fiddling

- On the Android 14 x86_64 image the app crashes while loading (the ARM translation hits an instruction it can't run).
- Calibration is a one-byte command (`04`). Echoing it is not enough: reply with a state showing all drums calibrated.

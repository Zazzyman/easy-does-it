# Easy Does It

A web app for doing shoulder exercises at home after rotator cuff surgery. It uses the phone or tablet camera to count repeats, watch the angle limit and speak one short tip at a time. It is made to be worked with one hand.

**It is not a medical device, and it does not replace a surgeon or therapist.** Camera angles are estimates.

## What it will not do

- It never picks, suggests or progresses an exercise. Every exercise is locked until someone enters who cleared it and when.
- It never fills in a typical value. Every box in a plan starts blank, and changing a plan wipes its clearance.
- It never asks for a bigger, faster or extra movement. It ends each set at the number that was entered.
- It gives no advice about medicine doses, and it never guesses a milestone date.
- It does not list symptoms or say when to get medical help. The surgeon's own discharge paperwork covers that.

## Rules it follows

- It says "far enough" about 15 degrees before the limit. Passing the limit twice, or staying past it, ends that exercise.
- If it can't see the arm, or the camera slows down or freezes, it says so and stops counting.
- Pain that is sharp, clearly worse than usual, or up 2 points or more stops the session. Exercises then stay paused until someone enters who said they can go on, and when.

[SOURCES.md](SOURCES.md) lists what was read, and which rules were chosen for this app.

## What is in it

- **Today:** sling, exercises and pain as cards, then short rows for medicine, the ice timer, the next appointment and questions to ask.
- **Exercises:** name, numbers and Start on each card. Then a moving figure, a camera count, a warning before the limit, and one spoken tip at a time. Start and pause by voice or a big button.
- **Setup:** the plan for each exercise, entered in five short steps, with who cleared it and when. There is a blank sheet to print and take to an appointment.
- **After an appointment:** the app asks whether anything changed before the next exercise.
- **Progress:** pain, sessions and estimated movement, with a one-page report.
- **More:** camera and voice check, medicine, appointments (with a file for the phone's calendar), questions for the next visit, milestones, text size, backup and restore.
- **Short scenes:** an opening, a rest scene and a finish scene. The opening can be turned off, and it is skipped when the device asks for less motion.

Reminders work only while the app is open on the screen. Use the phone's own alarms for anything that matters.

## Privacy

Everything runs in the browser. The page's security policy blocks it from sending anything to another site. Camera pictures and sound are used and dropped, never recorded. What is typed stays in that browser until it is erased, so there is a backup and restore page. Backup files hold health details: keep them out of this repository.

## Try it on a computer

Serve the folder with any local web server that sends `.mjs` and `.js` as JavaScript, then open it at `http://localhost`. The camera works only on `localhost` or `https`.

The safety checks are at `tests/tests.html`.

## Publishing a change

1. Open `tests/tests.html` and make sure every check passes.
2. Change `VERSION` in `sw.js`. Devices keep the old version until this changes.
3. If a new file was added under `js/`, `css/` or `icons/`, add it to `FILES` in `sw.js`.

A device that is online usually switches to the new version by itself, a few seconds after the app is opened. On a slow connection it switches the next time the app is opened. Saved information is kept.

## Included software

| Folder | What | Licence |
|---|---|---|
| `vendor/pose` | MediaPipe Tasks Vision 0.10.14 and its pose model, Google | Apache 2.0 |
| `vendor/voice` | TensorFlow.js 4.22.0, Speech Commands 0.5.4 and its word model, Google | Apache 2.0 |
| `vendor/font` | Atkinson Hyperlegible, Braille Institute of America | SIL Open Font License 1.1 |

The licence texts are in `licenses/`.

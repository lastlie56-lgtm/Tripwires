/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE — legal texts (single source) ============ */
/* Rendered in-app via the SYSTEM sheet and exported to legal/*.html.
   These are protective templates written for a free, offline, no-data game.
   Have a qualified lawyer review before commercial distribution. */

/* No company, no studio, no address. GHOSTLINE is published by the person who
   made it, and the only channel is the support mailbox below. That is a
   deliberate choice, not an omission: a fake studio name on a free offline
   game is a liability, an empty office address is a worse one, and a player
   with a problem needs a mailbox that answers, not a letterhead. */
const STUDIO = {
  name: 'GHOSTLINE',
  contactEmail: 'ghostlinehr@gmail.com',
  privacyEmail: 'ghostlinehr@gmail.com',
  address: '',
  regNo: '',
  jurisdiction: 'the Republic of the Philippines',
  lastUpdated: '12 December 2026',
  appName: 'GHOSTLINE',
  version: (typeof GVERSION !== 'undefined' ? GVERSION.version : '4.2'),
  build: (typeof GVERSION !== 'undefined' ? GVERSION.code : 41),
};

const LEGAL = {
  privacy: { title: 'PRIVACY POLICY', body: `GHOSTLINE is an offline game. It is designed to know as little about you as possible.

WHAT WE COLLECT
  Nothing is sent to us. Ever. There are no accounts, no analytics, no
  advertising SDKs, no crash reporters, no remote logging, no tracking
  pixels, and no third-party services of any kind.

  The in-game PHONE and WIRE (darknet browser) are simulations. They
  do not dial phone numbers, send SMS, open real websites, or connect
  to any network. Every "contact", "call", and ".onion site" is local
  scripted content written for this game. No real phone, real number,
  or real website is involved at any point.

WHAT IS STORED ON YOUR DEVICE
  · your save file (progress, credits, mail, settings)
  · a flag recording that you accepted these terms and the age check
  · your accessibility and sound preferences
  All of it lives in your browser's or app's local storage. It never
  leaves your device. Uninstalling the app or using "Delete all local
  data" removes it permanently.

CHILDREN
  The game is intended for players aged 13 and over. We do not knowingly
  collect personal information from anyone, including children, because
  we do not collect personal information at all. If you are under 16 and
  in the EU/UK, please ask a parent or guardian before playing.

EMAIL
  We do not send marketing email. If you write to ${STUDIO.contactEmail},
  we receive what you choose to send, and nothing else.

YOUR RIGHTS
  Because we hold no personal data, there is nothing for us to disclose,
  correct, export or erase. You can erase everything the app stores with
  one button: SYSTEM → DATA & PRIVACY → DELETE ALL LOCAL DATA.
  You may also contact ${STUDIO.privacyEmail} with any question.

CONTACT
  ${STUDIO.contactEmail} — the only channel, and a real one. It is read.

Last updated: ${STUDIO.lastUpdated}` },

  terms: { title: 'TERMS OF SERVICE', body: `These terms are a simple agreement between you and ${STUDIO.name} ("we", "us").

1. LICENCE
   We grant you a personal, non-exclusive, non-transferable licence to
   install and play ${STUDIO.appName} on devices you control, for private
   entertainment. The game, its code, its written content and its art
   remain our property or are used with permission.

2. FREE OF CHARGE
   ${STUDIO.appName} is free. There are no in-app purchases, no
   subscriptions, no hidden fees, no loot boxes and no advertising.
   If you ever see a charge presented by a third party in connection with
   this game, it is not authorised by us.

3. ACCEPTABLE USE
   Do not use knowledge from this game to attack systems you do not own or
   have written permission to test. ${STUDIO.appName} is fiction; its
   "networks" are simulated. Unauthorised access to real computers is a
   crime in most countries. Nothing in this game is training or advice for
   illegal activity.

4. NO WARRANTY
   The game is provided "as is", without warranties of any kind. We do not
   guarantee that it will run on every device or be free of defects.

5. PEOPLE, LIKENESSES AND VOICES (added in v6.0)

  The people the game asks you to find are fictional. Every face the game
  shows you is drawn by a generative routine inside your own device from a
  deterministic seed; no photograph of any real person is stored, bundled,
  transmitted, or used to train anything. Every voice you hear is built from
  the device's own speech synthesis, or from recorded lines we made with the
  consent of the people who spoke them. No real person is depicted.

  What the game portrays is a service that locates people. We are stating
  plainly that in the world outside this screen, doing that to a real person
  without lawful authority or their consent is a crime in most jurisdictions,
  including the Philippines (RA 10175 and RA 9995 among others), and is a
  serious harm regardless of legality. GHOSTLINE does not teach it, does not
  provide it, and does not make light of it. The satire is aimed at the
  industry, not at its victims.

  You may not use the game's formats, its case templates, or its interface
  language to build a real people-finding service.

6. UPDATES AND THE SIGNING KEY (added in v6.0)

  GHOSTLINE checks for content updates over the network. It will never
  silently install anything and will never reinstall the application to
  deliver an update: a content update replaces the content pack and nothing
  else, and an application update always goes through Android's own installer
  dialog with your confirmation.

  Every update must carry a signature from the key compiled into the app you
  installed. The app verifies that signature, verifies the payload hash
  against the signed value, refuses any version that is not newer than the
  one installed, and pins the signing key so that a later update signed by a
  different key is refused even if it is otherwise valid. You may also switch
  updates off entirely in OPTIONS, and the game remains fully playable
  offline forever.

  We will never ask you to sideload an unsigned build, and you should refuse
  one if somebody claiming to be us offers it.

7. LIMITATION OF LIABILITY
   To the fullest extent permitted by law, we are not liable for indirect,
   incidental or consequential damages arising from use of the game. Where
   liability cannot be excluded, it is limited to the amount you paid us
   for the game, which is zero.

8. CHANGES
   We may update these terms with future versions. Continued use after an
   update means you accept the updated terms.

9. GOVERNING LAW
   These terms are governed by the laws of ${STUDIO.jurisdiction}.

10. IDLE OPERATIONS
   The game may continue to accrue in-game bounty credits, experience and
   trail reduction while you are not actively playing, up to the caps stated
   in the game. Idle accrual is local only: it is computed on your device
   from the time that has passed, and no background process, service or
   network connection is used. Idle Operations can never cost you credits,
   heat or health, and it never advances the story or the case board on its
   own. You may disable it at any time; disabling it does not remove credits
   already banked.

11. COPYRIGHT AND ORIGINAL AUTHORSHIP  [added v6.1]
   The game, its source, its art, its audio, its text and its name are
   original works owned by GHOSTLINE and protected by copyright. Nothing in
   these terms transfers ownership. Your licence to play does not include a
   licence to copy the work for distribution, to modify it, to repackage it,
   to reskin it, to extract its assets for use elsewhere, or to represent it
   as your own. Sharing an unmodified copy for free, with attribution and
   without charge, is permitted. Every release carries a fingerprint derived
   from its own source and is recorded in the release history; a copy that
   reports a fingerprint absent from that history is a modified copy, and
   distributing it is a breach of these terms and of copyright law.

   Because these terms extend with each update, this grant is the complete
   grant: by accepting this document you accept that no broader permission
   exists, and none is created by silence, by toleration of a past
   infringement, or by the passage of time.

CONTACT
  ${STUDIO.contactEmail} — the only channel, and a real one. It is read.

Last updated: ${STUDIO.lastUpdated}` },

  refund: { title: 'REFUND POLICY', body: `${STUDIO.appName} is free to download and free to play.

There is nothing to refund.
· No purchases exist inside the game.
· No subscription is created when you install it.
· No payment details are ever requested by us.

If a store, website or person asks you to pay for ${STUDIO.appName},
they are not authorised by us. Do not pay them, and please tell us at
${STUDIO.contactEmail}.

If you believe you were charged in error by an app store, contact that
store — refunds for store transactions are handled by the store, not by
us. We will help where we can.

Last updated: ${STUDIO.lastUpdated}` },

  cookies: { title: 'COOKIE POLICY', body: `${STUDIO.appName} sets no cookies.

We use local storage (a similar browser technology) for exactly three
things, all on your device:
  1. your save file, so progress is not lost
  2. your settings (accessibility, audio)
  3. consent flags (age check and terms acceptance)

No cookie, token or identifier is transmitted anywhere. There are no
advertising cookies, no analytics cookies, no third-party cookies and no
fingerprinting.

You can delete everything the app stores at any time:
SYSTEM → DATA & PRIVACY → DELETE ALL LOCAL DATA.

QUESTIONS
  ${STUDIO.contactEmail}

Last updated: ${STUDIO.lastUpdated}` },

  accessibility: { title: 'ACCESSIBILITY STATEMENT', body: `We want ${STUDIO.appName} to be playable by as many people as possible.

WHAT IS IN THE GAME
  · Full keyboard operation: Tab moves between controls, Enter activates,
    Esc closes panels, Space operates the cracking minigames, and the
    terminal history supports Arrow Up / Arrow Down.
  · Screen-reader labels on all interactive controls; decorative images
    are hidden from assistive technology.
  · A high-contrast mode (SYSTEM → DISPLAY) with boosted text contrast.
  · A reduce-motion mode that disables flicker, scanline animation and
    pulsing effects.
  · Text size options (normal / large / extra large).
  · The game does not rely on colour alone: status is also written out.

KNOWN LIMITATIONS
  · The visual themes (CRT flicker, scanning effects) are part of the art.
    If they affect you, enable reduce-motion — it is designed for comfort.
  · The terminal is text-first by nature; screen-reader support is best in
    the sheets (mail, jobs, store) rather than in rapid terminal output.

FEEDBACK
  If something is hard to use, tell us: ${STUDIO.contactEmail}
  We take accessibility reports seriously and will try to fix them.

Last updated: ${STUDIO.lastUpdated}` },

  copyright: { title: 'COPYRIGHT & OWNERSHIP', body: `${STUDIO.appName} ${STUDIO.version} — Copyright © 2026 ${STUDIO.name}. All rights reserved.

WHAT THIS COVERS

  Every part of this game is original work and is owned outright. That
  includes, without limitation:

  · the source code, in every file under js/, and its structure, naming
    and organisation
  · the story, characters, dialogue, chapter text, dossiers, case
    templates, terminal copy, item names and all other written content
  · the visual design: the colour system, the terminal layout, the
    shell, the district map, the case board, the person sheet, the phone
    frame, and the face generator
  · the audio: the soundtrack, the ambient beds, the interface sounds
    and the voice profiles, whether synthesised at runtime or recorded
  · the minigame mechanics as expressed in this code — strike, pulse,
    mirror, layers, hashgrid, wirecut, freq, sequence, portmap, decrypt,
    facematch, duplicate, scan and balance
  · the names GHOSTLINE, THE OPEN DIRECTORY, THE QUIET DISTRICT,
    SABLE STREET, and the character names in this game
  · the compiled application, its package name, and its signing key

WHAT YOU MAY DO

  · play it, on as many of your own devices as you like
  · copy the APK file to your own devices or back it up
  · share the unmodified APK file with other people, for free
  · describe it, review it, record it, stream it, and quote short
    passages with credit
  · make fan art and discuss it

WHAT YOU MAY NOT DO

  · sell it, rent it, or bundle it with anything sold
  · modify it and distribute the modified version
  · repackage it under a different name, icon, or package identifier
  · extract its art, audio, text or code and reuse any of it in
    another project — commercial or not
  · decompile or disassemble it for the purpose of reproducing its
    mechanics, text or assets
  · remove, obscure or alter this notice, the copyright line, or the
    build fingerprint
  · present it as your own work
  · distribute it through a store, launcher or site that wraps it in
    advertising, analytics, or any revenue of any kind

  Sharing the untouched APK for free is allowed and encouraged. Anything
  else needs written permission first.

HOW WE PROVE OWNERSHIP

  Every build carries a fingerprint: a SHA-256 digest of its own source
  tree, printed on the SYSTEM panel and recorded in the release history.
  Two builds that differ by a single character have different
  fingerprints, so a stolen or altered copy can be identified as such by
  comparing its fingerprint against the published record.

  The first publication of this work, and each release after it, is
  recorded in the update channel's signed manifest — a timestamped,
  cryptographically signed record of what existed and when. That record
  is the evidence of authorship.

  Original files also carry a copyright header. Deleting the header does
  not remove the copyright: copyright exists from the moment the work
  was written, not from the moment it was labelled. Registration adds
  remedies, not rights. If you want the extra remedies, register the
  work with the Intellectual Property Office of the Philippines
  (ipophil.gov.ph) and, if you plan to publish internationally, consider
  the Berne Convention's automatic protection, which the Philippines
  and most countries already apply without registration.

IF YOU FIND A STOLEN COPY

  Write to ${STUDIO.contactEmail} with the fingerprint, a link, and a
  screenshot. That mailbox is monitored, and takedown requests sent to it
  are actioned. Takedown notices are sent under the applicable law —
  RA 8293 (Intellectual Property Code of the Philippines), the DMCA
  where a host is in the United States, and the equivalent notice
  process for whichever host is holding it. A signed build fingerprint
  that does not match the published record is the strongest single piece
  of evidence in that notice.

WHAT THIS DOES NOT COVER

  The game discusses surveillance and people-finding as fiction. The
  mechanics in this game are not a description of any real service, and
  nothing in this document grants or implies any right to build one.
  See TERMS OF SERVICE section 5.

Last updated: ${STUDIO.lastUpdated}
OFFICIAL SOURCES AND MALWARE
  The only official copies of GHOSTLINE are distributed from the links on the
  official download page. GHOSTLINE accepts no responsibility for any copy
  obtained anywhere else. Any copy that does not match the published SHA-256
  hash, or that is not signed with the certificate published on that page, is
  not ours, and we did not make it.

  If a copy you obtained asks for permissions GHOSTLINE does not use, performs
  network activity the game does not need, requests payment, or asks you to
  create an account, stop and delete it. GHOSTLINE is free, offline, has no
  accounts, and uses the network only for its optional signed update check.
  Report such a copy to the address below with the link, a screenshot, and the
  fingerprint it reports, if it runs at all.
` },

  licenses: { title: 'LICENCES & THIRD-PARTY AUDIT', body: `THIRD-PARTY SDK AUDIT — RESULT: ZERO
  · No analytics SDKs
  · No advertising SDKs
  · No crash reporting SDKs
  · No social or authentication SDKs
  · No third-party JavaScript libraries or frameworks
  · No external font files, images, or network requests of any kind

CODE
  All game code was written for this project.

FONTS
  The game uses the operating system's monospace font (ui-monospace,
  Menlo, Consolas, Cascadia Mono or similar). No font files are bundled,
  so no font licence is required or redistributed.

IMAGES & ICONS
  Icons and visuals are generated for this project. No stock photography,
  icon packs or third-party illustration is used.

SOUND
  All audio is synthesized at runtime with the Web Audio API. No music or
  sound files are bundled.

DATA
  No telemetry, no remote calls, no embedded identifiers.

If you redistribute this game, keep this page with it.

OFFICIAL SOURCES
  The only official copies of this game are distributed from the links listed
  on the official download page. We take no responsibility for any copy
  obtained anywhere else. A copy that does not match the published SHA-256
  hash, or that is not signed with the certificate stated on that page, is
  not ours. If a copy you downloaded asks for permissions this game does not
  use, for unexplained network access, for money, or for an account, delete
  it and report it to the address at the foot of this document. This
  paragraph is repeated in the terms of service, and it is the answer to
  anyone who asks whether an unofficial build speaks for us. It does not.

REPORTING A LICENSING PROBLEM
  If you believe this game uses your work without permission, write to
  ${STUDIO.contactEmail} with the specific claim. It will be answered, and
  if the claim is correct the material will be removed.

${STUDIO.contactEmail}

Last updated: ${STUDIO.lastUpdated}` },
};

/* generate standalone HTML files (run once at build time; harmless in browser) */
if (typeof window === 'undefined') {
  const fs = require('fs');
  const path = require('path');
  const outDir = path.join(__dirname, '..', 'legal');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
  Object.entries(LEGAL).forEach(([key, doc]) => {
    const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${doc.title} — ${STUDIO.appName}</title>
<style>
body{margin:0;background:#020604;color:#9ff5c0;font:13px/1.7 ui-monospace,Menlo,Consolas,monospace;padding:24px;}
h1{color:#d6ffe8;font-size:15px;letter-spacing:.25em;margin:0 0 18px;}
pre{white-space:pre-wrap;max-width:820px;}
a{color:#5ecfee;}
.note{color:#6a9;border-top:1px solid #14352a;margin-top:24px;padding-top:12px;font-size:11px;}
</style></head><body>
<h1>${doc.title}</h1>
<pre>${doc.body.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</pre>
<div class="note">${STUDIO.name} · ${STUDIO.contactEmail} · ${STUDIO.appName} ${STUDIO.version}<br>
<a href="index.html">All documents</a></div>
</body></html>`;
    fs.writeFileSync(path.join(outDir, key + '.html'), html);
  });
  // index of documents
  const idx = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Legal — ${STUDIO.appName}</title>
<style>body{margin:0;background:#020604;color:#9ff5c0;font:13px/1.8 ui-monospace,monospace;padding:24px}
h1{color:#d6ffe8;font-size:15px;letter-spacing:.25em}a{color:#5ecfee;display:block;margin:10px 0}</style>
</head><body><h1>LEGAL DOCUMENTS</h1>
${Object.entries(LEGAL).map(([k, d]) => `<a href="${k}.html">${d.title}</a>`).join('')}
<p style="color:#6a9;font-size:11px;margin-top:28px">${STUDIO.name} · ${STUDIO.contactEmail}</p>
</body></html>`;
  fs.writeFileSync(path.join(outDir, 'index.html'), idx);
  console.log('legal pages written to', outDir);
}

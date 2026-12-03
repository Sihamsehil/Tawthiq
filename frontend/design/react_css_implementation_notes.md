# CertChain — Notes d'implémentation React & CSS

Ce document résume les points techniques qui demandent une attention particulière pour une équipe de deux étudiant(e)s en React + CSS/Tailwind sur deux jours.

## 1. Empreinte SHA-256 côté navigateur (sans serveur)
- Utilisez l'API native `window.crypto.subtle.digest('SHA-256', arrayBuffer)` après `await file.arrayBuffer()`.
- **Point d'attention** : `crypto.subtle` n'est disponible qu'en contexte sécurisé (`https://` ou `http://localhost`). Si la démo est ouverte via l'adresse IP locale (`http://192.168.x.x`), les navigateurs bloquent `crypto.subtle` — testez donc sur `localhost` ou prévoyez un fallback JS pur léger (ex. `@noble/hashes/sha256`).

## 2. Support RTL (Arabe) et LTR (Français / Anglais)
- Changez dynamiquement `document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'` et `lang={lang}`.
- Utilisez exclusivement les propriétés logiques CSS (`margin-inline-start`, `padding-inline-end`, `text-align: start`) ou les classes Tailwind logiques (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `text-end`) au lieu de `left`/`right`.
- Forcez `dir="ltr"` et `tabular-nums` sur tous les numéros de série, dates ISO, adresses MetaMask et empreintes SHA-256 pour éviter l'inversion des caractères hexadécimaux en contexte arabe.

## 3. Polices hors-ligne (démo locale sans Internet)
- Téléchargez les fichiers `.woff2` d'**Amiri**, **Cairo** et **JetBrains Mono** (ainsi que **Material Symbols Outlined** ou des icônes SVG locales) dans `public/fonts/` et déclarez-les avec `@font-face` dans `index.css`.
- Pour les icônes, un petit fichier `Icons.tsx` contenant 10–12 SVG inline est plus rapide et 100 % fiable hors-ligne qu'une police d'icônes.

## 4. Impression du reçu (`@media print`)
- Cachez la barre de navigation, le pied de page et les boutons d'action avec `print:hidden` (ou `@media print { header, footer, .no-print { display: none; } }`).
- Forcez l'impression des couleurs de bordure et du sceau avec `print-color-adjust: exact`.

## 5. Gestion des erreurs MetaMask en langage humain
- Interceptez les codes d'erreur EIP-1193 courants :
  - `4001` : *« Vous avez annulé la signature dans MetaMask. »*
  - Mauvais `chainId` : affichez la bannière dédiée avec un bouton appelant `wallet_switchEthereumChain`.
  - Contrat `revert` (ex. titre trop long, fichier déjà enregistré, émetteur non autorisé) : mappez la raison du revert vers les messages courts du système de design.

# Estudi Bombers

Aplicació web per estudiar taules, organigrames, números i codis de l'oposició de Bomber/a de la Generalitat de Catalunya. Complementa Test Bombers.

- Tries el tema, la làmina i el nivell: mirar, arrossegar, arrossegar amb trampes o escriure.
- L'apartat «Errors» mostra, per temes, les caselles fallades l'últim cop i enllaça a la làmina.
- Les estadístiques diuen quines làmines i caselles fallen més, i permeten repassar només aquestes.
- El progrés es desa al navegador i, si es connecta, a Google Drive.

## Estructura
- `index.html`, `estil.css`, `app.js`: l'aplicació.
- `data/index.json`: llista de temes i versió.
- `data/tema-XX.json`: làmines de cada tema (`arbre` o `taula`).

A les taules, una casella que comença per `=` és fixa. Als arbres, ho és un node amb `fix`.

En cada versió nova, canvia el número a `data/index.json` i també als `?v=` de `index.html`, perquè el navegador no barregi fitxers vells i nous.

## Imatges
Els pictogrames CLP i les etiquetes ADR (`data/img/t27`) són del paquet `@ghs-hazard-pictograms/assets`, de Karl Norling, amb llicència MIT. La resta de dibuixos són propis.

## Instal·lació (PWA)
Es pot instal·lar al mòbil i funciona sense connexió. `manifest.webmanifest` té el nom i les icones; `sw.js` desa una còpia de tots els fitxers i `pwa.js` l'activa. S'instal·la des del menú del navegador. La còpia es renova sola quan canvia `versio` a `data/index.json`: s'ha de canviar sempre que es publica.

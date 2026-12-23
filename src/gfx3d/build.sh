#!/bin/sh
# Compile le rendu 3D en un seul fichier (à relancer après toute modification de index.js, puis build7.py).
# three.js 0.187.0 (licence MIT) est embarqué : la politique de sécurité de la page interdit tout script distant.
cd "$(dirname "$0")" && npm ci --silent && npx esbuild index.js --bundle --minify --format=iife --global-name=PF3D --target=es2020 --legal-comments=inline --outfile=../parts/gfx3d.min.js

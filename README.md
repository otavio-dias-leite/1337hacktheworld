# 1337: Hack The World

MMO urbano 3D para navegador, otimizado para desktop e Android.

## Stack
- Three.js + TypeScript + Vite
- Vercel para frontend
- Firebase Authentication com Google e Firestore para perfil
- Firebase Realtime Database e servidor autoritativo (Cloud Run/WebSocket) planejados para multiplayer persistente

## Executar
```bash
npm install
npm run dev
npm run build
```

## Firebase Google Auth
1. Crie um projeto no Firebase e registre um app Web.
2. Ative Authentication > Sign-in method > Google.
3. Crie `.env.local` baseado em `.env.example` e informe API key, Auth Domain, Project ID e App ID.
4. Adicione o domínio local e o domínio Vercel em Authentication > Settings > Authorized domains.

O login cria/atualiza um documento `profiles/{uid}` com reputação inicial `GREEN_HAT`. Configure regras Firestore restritivas antes de publicar.

## Controles
- WASD/setas: mover
- Mouse: orientar
- R: escanear dispositivos
- E: interagir
- Android: direcional virtual e SCAN

## Protótipo incluído
Cidade 3D low-poly procedural, fog e iluminação local, CCTV, nó de rede, veículo, drone e celular simulados, puzzle de sequência, expansão de visão ao comprometer a câmera e HUD responsivo.

## Roadmap MMO
- Servidor autoritativo, sincronização multiplayer e missões cooperativas.
- Reputação: Green Hat, Script Kiddie, Grey Hat, Black Hat e White Hat.
- Quartos visitáveis, economia, equipamentos e progressão.
- Sistemas de câmeras, veículos, dispositivos pessoais e rede urbana com puzzles ficcionais.

Não confie ao cliente moeda, reputação, recompensas ou resultados de hacking. Esses valores devem ser validados no backend. Nunca exponha service-account keys ou segredos administrativos no frontend.

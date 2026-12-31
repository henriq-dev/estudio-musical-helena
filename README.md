# O Estúdio Musical da Helena Sophia

Jogo musical infantil em HTML, CSS e JavaScript puro. Funciona sem internet.

## Como abrir
Dê dois cliques em `index.html`. Para instalar como aplicativo, publique a pasta em um
endereço `https://` (Vercel, Netlify, GitHub Pages).

## Arquivos
| Arquivo | O que faz |
|---|---|
| `index.html` / `style.css` | Estrutura e aparência |
| `script.js` | Telas, modos de jogo, gravação |
| `notes.js` | Notas, oitavas, sustenidos e bemóis |
| `songs.js` | Repertório |
| `storage.js` | Dados salvos no aparelho |
| `audio.js` / `backing.js` | Instrumentos e música de fundo |
| `sw.js` / `pwa.js` | Offline e instalação |

## Adicionar uma música
Copie um bloco em `songs.js`. Exemplo: `"C4 C4 G4:2 | F#4:.5 - Bb4"`
(`:2` = dois tempos, `-` = pausa, `|` = separa pedacinhos).
Cada pedacinho precisa caber em 8 teclas brancas; os testes conferem.

## Publicar uma versão nova
Aumente o número em `CACHE` dentro de `sw.js`. Se criar um arquivo novo, inclua-o em `CORE`.

## Testar
`node tests/test.js`

# tzz

**[Descarregar para Windows](https://github.com/torizzon/tzz/releases/latest)** · Projeto de [João Taveira](https://joao-taveira.netlify.app/work/tzz)

Um assistente para o computador que junta numa só janela a música do Spotify, as colunas Google Cast, a TV e o próprio Windows.

## O que faz

- Procura os dispositivos na rede de casa.
- Controla o volume das colunas Google Cast e de TVs Hisense VIDAA (experimental: precisa de certificado e do PIN mostrado na TV).
- Controla o Spotify com a tua própria chave gratuita de programador.
- Executa rotinas quando escreves uma frase, como "hora do filme".

Os dados ficam só no teu computador. As sessões do Spotify são cifradas pelo Windows, e o recetor de comandos só aceita pedidos deste computador, com um código diferente em cada instalação.

O Windows pode avisar que não conhece o programa, porque o instalador não tem assinatura paga.

## Correr a partir do código

Precisas de Windows 10 ou 11 e de Node.js 22 ou mais recente.

```
npm install
npm run dev
```

Para gerar o instalador: `npm run dist`.

## Ainda por fazer

Comandos por voz, impressoras 3D, iluminação e fornecedores de IA.

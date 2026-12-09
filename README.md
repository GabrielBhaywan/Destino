# Destino

Jogo 3D de navegador feito com HTML, CSS, JavaScript e Babylon.js.

## Estrutura

- index.html: menu, escolha da plataforma e canvas do jogo.
- css/style.css: estilos do menu e controles de jogo.
- js/main.js: mapa procedural, câmera em primeira pessoa, iluminação e controles.

## Executar

O Babylon.js e a textura de pedra são carregados por links externos, então é necessário acesso à internet. Para servir os arquivos localmente, abra um terminal nesta pasta e execute:

    python -m http.server 8000

Acesse http://localhost:8000 em um navegador moderno.

## Controles

- Celular: joystick virtual no canto inferior esquerdo; arraste a cena para olhar.
- Computador: WASD para andar e mouse para olhar.
- Esc: no computador, libera o cursor; clique na cena para retomar.
- Botão Sair: volta ao menu principal.

O mapa contém uma arena circular ampliada, muralhas e colunas maiores, um teto abobadado, tochas e luzes ambientais. As pedras soltas do piso foram removidas.

- Textura das muralhas: https://assets.babylonjs.com/textures/stoneso.png

- Textura do piso: https://assets.babylonjs.com/environments/rockyGround.jpg


## Modelos 3D

Os arquivos `.glb` da pasta `3D/` são carregados pelo Babylon.js. O piso da arena usa copias do modelo `chao.gbl.glb`; as seis colunas usam copias de `coluna.glb`. O caminho e o piso usam a textura atual do chao; as pedras e colunas usam a textura atual das muralhas. Os detalhes verdes dos modelos com musgo são preservados, e o portão mantém as texturas PBR embutidas no próprio arquivo.

O modelo `portao.glb` tem aproximadamente 48 MB, então pode levar mais tempo para carregar dependendo da conexão.

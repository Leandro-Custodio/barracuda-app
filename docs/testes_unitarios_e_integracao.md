# Cenários de testes automatizados

## Como executar

```bash
npm test
npm run test:unit
npm run test:integration
npm run test:watch
```

`npm test` executa a suíte completa uma vez. Os comandos `test:unit` e `test:integration` executam cada grupo separadamente. `npm run test:watch` mantém o Vitest aberto e reexecuta os testes afetados por alterações.

## Testes unitários

- Normalização de links do Instagram, incluindo rejeição de domínios parecidos e URLs inválidas.
- Geração dos destinos para Google Maps e Waze.
- Carregamento de centróides, identificação de município dentro e fora de polígonos e resposta do GPS, incluindo permissão negada.
- Conversão de caminhos de foto em URLs públicas e preservação de URLs do Cloudinary.

## Testes de integração

- **Registro completo:** cria viagem, escolhe município, salva relato e parada, associa recursos do local e persiste as coordenadas exatas escolhidas pelo GPS.
- **Modo Estrada:** exige escolha da viagem existente, salva a parada nela ou cria uma nova expedição quando não há viagens; restaura e descarta rascunhos; oculta gravação para visitantes.
- **Viagens, passagens e paradas:** exige autenticação para criar, normaliza campos, define a ordem da passagem, grava coordenadas e estrutura, e cobre edição de viagem, passagem, parada e capa.
- **Mapa:** agrega municípios, estados, visitas, noites e pontos de parada e enriquece os pins com os dados relacionados.
- **Diário e guia de paradas:** combina filtros de ano, estado, viagem, município e estrutura; verifica busca por texto, avaliações e links de navegação.
- **Fotos:** exercita assinatura, envio, gravação dos metadados e ordem de exclusão entre banco e Cloudinary, incluindo respostas de erro.
- **Acesso:** cobre mensagens de erro no login, restrição de gravação para visitantes e recusa de assinatura de upload sem sessão autenticada.

## Limites desta suíte

Os testes de integração executam os componentes, serviços e rotas da aplicação com respostas simuladas de Supabase e Cloudinary. Não fazem alterações no banco real nem confirmam políticas RLS, credenciais, conectividade externa ou comportamento real do navegador. Esses pontos exigem um ambiente de teste dedicado; testes de ponta a ponta com o servidor Next.js podem ser adicionados separadamente.

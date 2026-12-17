# Contexto do Projeto e Propósito

Este projeto nasceu como um **presente de Natal pessoal e cheio de significado** para os pais do criador — feito sob medida para celebrar a paixão por viajar com o motorhome Agrale **"Barracuda"**, com base em **São Francisco do Sul (SC)**.

## Pilares do Desenvolvimento

Ao longo de toda a construção, o foco foi unir **afeto familiar e rigor técnico**:

### 1. Experiência para a Família
Transformar cada cidade visitada, camping, foto e história da estrada em uma memória visual viva — com mapa colorido interativo, painel de conquistas e diário imprimível para guardar de recordação ou compartilhar com amigos e familiares no WhatsApp.

### 2. Praticidade Real na Estrada
Pensar em quem realmente vai usar a aplicação no dia a dia, criando o modo mobile `/na-estrada` para registros rápidos na cabine e atalhos diretos para abrir rotas no **Waze** e no **Google Maps**.

### 3. Acabamento de Produção
Tratar cada detalhe com qualidade profissional:
- **Segurança:** Políticas de *Row-Level Security* (RLS) no Supabase para impedir gravações não autorizadas e ocultação de botões na interface para visitantes.
- **Performance e Custo Zero:** Migração do armazenamento de fotos para **Cloudinary** com upload assinado via rota de servidor (`/api/cloudinary/sign`).
- **Estabilidade:** Correção de *race conditions* de autenticação após o login e fronteiras `<Suspense>` para compatibilidade com o build do Next.js.
- **Compartilhamento:** Metadados OpenGraph apontando para `https://barracudamapa.vercel.app/` para deixar os links bonitos ao enviar para a família.
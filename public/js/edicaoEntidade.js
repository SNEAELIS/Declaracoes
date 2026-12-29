// =====================================================================
// Edição protegida por senha dos dados preenchidos pelo CNPJ
// Usado em: Atestado_Capacidade_Tecnica.ejs e Formulario_Documentacoes.ejs
//
// Sem clicar no botão, nada muda: os dados seguem como vieram da Receita.
// A senha é conferida na própria página, pelo código SHA-256 dela.
// Para trocar: gere o SHA-256 da nova senha e substitua HASH_SENHA.
// =====================================================================
(function () {
    const HASH_SENHA = '90820002f5c968b1c429039597edc0374a268ce02ec1a716753fd0bfaf1530b7';

    async function sha256(texto) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
        return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    }

    const CSS = `
        #edicaoEntidade { grid-column: 1 / -1; margin-top: 12px; }
        #edicaoEntidade .ee-aviso {
            display: none; margin-top: 10px; padding: 10px 14px; border-radius: 4px;
            border-left: 4px solid #B38600; background: #FFF5C2; color: #333;
            font-size: 13px; line-height: 1.5;
        }
        #edicaoEntidade.liberada .ee-aviso { display: block; }
        button.ee-btn, button.ee-btn:hover {
            width: auto; margin: 0; padding: 9px 18px; border-radius: 6px; cursor: pointer;
            font-family: inherit; font-size: 14px; font-weight: 600;
            border: 1px solid #1351B4; background: #fff; color: #1351B4;
            box-shadow: none; transform: none;
        }
        button.ee-btn:hover { background: #EDF2FF; }
        button.ee-btn.ee-principal { background: #1351B4; color: #fff; }
        button.ee-btn.ee-principal:hover { background: #0C326F; }
        button.ee-btn:disabled { opacity: .6; cursor: wait; }
        #eeModal {
            display: none; position: fixed; inset: 0; z-index: 5000; padding: 16px;
            background: rgba(0,0,0,.55); align-items: center; justify-content: center;
        }
        #eeModal.aberto { display: flex; }
        #eeModal .ee-caixa {
            width: 100%; max-width: 400px; padding: 24px; border-radius: 8px;
            background: #fff; color: #333; text-align: left; box-shadow: 0 10px 40px rgba(0,0,0,.3);
        }
        #eeModal h3 { margin: 0 0 8px; font-size: 18px; color: #1351B4; }
        #eeModal label { display: block; margin: 0 0 6px; font-size: 14px; color: #333; }
        #eeModal input {
            width: 100%; padding: 10px 12px; font-size: 15px; border: 1px solid #888;
            border-radius: 4px; background: #fff; color: #333; box-sizing: border-box;
        }
        #eeModal .ee-erro { min-height: 20px; margin: 6px 0 10px; font-size: 13px; color: #C92300; }
        #eeModal .ee-acoes { display: flex; gap: 10px; justify-content: flex-end; }
    `;

    const el = id => document.getElementById(id);
    const digitos = v => (v || '').replace(/\D/g, '').slice(0, 14);

    let cfg = null;
    let cnpjLiberado = null;   // CNPJ para o qual a edição foi liberada
    let originais = {};        // valores antes da edição

    const api = window.EdicaoEntidade = {
        get liberada() { return cnpjLiberado !== null; },

        // Verdadeiro se a edição está liberada para este CNPJ (não consultar de novo)
        liberadaPara(cnpj) {
            return cnpjLiberado !== null && digitos(cnpj) === cnpjLiberado;
        },

        // Consulta de CEP durante a edição: só se o CEP mudou e o endereço não foi digitado
        podeBuscarCep(cep) {
            if (cnpjLiberado === null) return true;
            if (el('endereco').dataset.eeDigitado) return false;
            if (digitos(cep).length !== 8 || digitos(cep) === api._ultimoCep) return false;
            api._ultimoCep = digitos(cep);
            return true;
        },

        // campos: liberados pela senha | extras: já editáveis, só entram no "voltar"
        iniciar(opcoes) {
            cfg = { extras: [], ...opcoes };
            const area = el('edicaoEntidade');
            if (!area) return;

            const estilo = document.createElement('style');
            estilo.textContent = CSS;
            document.head.appendChild(estilo);

            area.innerHTML = `
                <button type="button" class="ee-btn" id="eeAbrir">Editar nome e endereço</button>
                <button type="button" class="ee-btn" id="eeVoltar" style="display:none;">Voltar aos dados automáticos</button>
                <div class="ee-aviso">Edição liberada. Informe o nome e o endereço atuais da entidade.
                    <br>Nome vindo do CNPJ: <strong id="eeNomeOriginal"></strong></div>`;

            const modal = document.createElement('div');
            modal.id = 'eeModal';
            modal.innerHTML = `
                <div class="ee-caixa" role="dialog" aria-modal="true" aria-labelledby="eeTitulo">
                    <h3 id="eeTitulo">Editar nome e endereço</h3>
                    <label for="eeSenha">Digite a senha para liberar a edição</label>
                    <input type="password" id="eeSenha" autocomplete="off">
                    <div class="ee-erro" id="eeErro" role="alert"></div>
                    <div class="ee-acoes">
                        <button type="button" class="ee-btn" id="eeCancelar">Cancelar</button>
                        <button type="button" class="ee-btn ee-principal" id="eeConfirmar">Liberar edição</button>
                    </div>
                </div>`;
            document.body.appendChild(modal);

            el('eeAbrir').addEventListener('click', abrir);
            el('eeVoltar').addEventListener('click', () => { restaurar(); bloquear(); });
            el('eeCancelar').addEventListener('click', fechar);
            el('eeConfirmar').addEventListener('click', confirmar);
            modal.addEventListener('keydown', e => {
                if (e.key === 'Escape') fechar();
                if (e.key === 'Enter' && e.target.id === 'eeSenha') { e.preventDefault(); confirmar(); }
            });

            cfg.campos.forEach(id => el(id).addEventListener('input', () => {
                if (api.liberada) el(id).dataset.eeDigitado = '1';
            }));

            // Trocou o CNPJ: bloqueia de novo, pois os dados serão de outra entidade
            el('cnpj').addEventListener('input', () => {
                if (api.liberada && !api.liberadaPara(el('cnpj').value)) bloquear();
            });
        }
    };

    const buscando = () => cfg.campos.some(id => el(id).value.startsWith('Buscando'));

    function abrir() {
        if (digitos(el('cnpj').value).length !== 14) {
            alert('Informe o CNPJ completo antes de editar.');
            el('cnpj').focus();
            return;
        }
        el('eeSenha').value = '';
        el('eeErro').textContent = '';
        el('eeModal').classList.add('aberto');
        el('eeSenha').focus();
    }

    function fechar() {
        el('eeModal').classList.remove('aberto');
        el('eeSenha').value = '';
        el('eeAbrir').focus();
    }

    async function confirmar() {
        const botao = el('eeConfirmar');
        const erro = el('eeErro');
        if (botao.disabled) return;
        const senha = el('eeSenha').value.trim();
        if (!senha) { erro.textContent = 'Digite a senha.'; return; }

        erro.textContent = '';
        botao.disabled = true;
        try {
            if (await sha256(senha) !== HASH_SENHA) {
                erro.textContent = 'Senha incorreta.';
                el('eeSenha').select();
                return;
            }
            if (buscando()) {
                erro.textContent = 'Aguarde a consulta do CNPJ terminar e tente de novo.';
                return;
            }
            fechar();
            liberar();
        } catch (e) {
            console.error('Erro ao validar senha:', e);
            erro.textContent = 'Não foi possível validar a senha. Tente novamente.';
        } finally {
            botao.disabled = false;
        }
    }

    function liberar() {
        originais = {};
        [...cfg.campos, ...cfg.extras].forEach(id => { originais[id] = el(id).value; });
        cnpjLiberado = digitos(el('cnpj').value);
        api._ultimoCep = el('cep') ? digitos(el('cep').value) : '';
        cfg.campos.forEach(id => { el(id).readOnly = false; });
        el('eeNomeOriginal').textContent = originais[cfg.campos[0]] || 'não encontrado';
        el('edicaoEntidade').classList.add('liberada');
        el('eeAbrir').style.display = 'none';
        el('eeVoltar').style.display = '';
        el(cfg.campos[0]).focus();
    }

    function restaurar() {
        Object.keys(originais).forEach(id => { el(id).value = originais[id]; });
    }

    function bloquear() {
        cnpjLiberado = null;
        cfg.campos.forEach(id => {
            el(id).readOnly = true;
            delete el(id).dataset.eeDigitado;
        });
        el('edicaoEntidade').classList.remove('liberada');
        el('eeAbrir').style.display = '';
        el('eeVoltar').style.display = 'none';
    }
})();